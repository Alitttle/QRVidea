import { Test, TestingModule } from '@nestjs/testing';
import { CataService } from './cata.service';
import { BadRequestException } from '@nestjs/common';
import { Cata, CataEntityFactory } from './entity/cata.entity';
import { portResult } from '../common/common';
import { Redis } from 'ioredis';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CataProfile } from './entity/cata_profile.entity';
import { VideoService } from '../video/video.service';
import { CataItemDto, CataTreeSort } from './dto/create-cata.dto';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { CataType } from '../common/type';
import { CataContentItemService } from '../cata-content-item/cata-content-item.service';

// Mock CataEntityFactory and its chained methods
jest.mock('./entity/cata.entity', () => ({
  CataEntityFactory: {
    getRepository: jest.fn().mockReturnValue({
      exists: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
    }),
  },
  Cata: jest.fn(),
}));

jest.mock('../video/video.service');

/** 模拟 TypeORM stream() 返回的 Readable：通过 data/end 事件推送数据 */
function createMockReadableStream<T>(chunks: T[]) {
  const listeners: { data: ((chunk: T) => void)[]; end: (() => void)[]; error: ((err: Error) => void)[] } = {
    data: [],
    end: [],
    error: [],
  };
  let emitted = false;
  const maybeEmit = () => {
    if (emitted) return;
    emitted = true;
    setImmediate(() => {
      chunks.forEach((v) => listeners.data.forEach((fn) => fn(v)));
      listeners.end.forEach((fn) => fn());
    });
  };
  return {
    on(event: 'data' | 'end' | 'error', fn: (arg?: T | Error) => void) {
      if (listeners[event]) {
        listeners[event].push(fn as any);
        if (event === 'data' || event === 'end') maybeEmit();
      }
      return this;
    },
    pause: jest.fn(),
    resume: jest.fn(),
    destroy: jest.fn(),
  };
}

describe('CataService', () => {
  let service: CataService;
  let redisMock: Partial<Record<keyof Redis, jest.Mock>>;
  let mockVideoService: jest.Mocked<VideoService>;
  let mockCataContentItemService: {
    syncVideosMovedToCata: jest.Mock;
    deleteByCataids: jest.Mock;
  };

  const mockCataRepository = {
    exists: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    update: jest.fn(),
  };

  const mockProfileRepo = {
    find: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepository);

    redisMock = {
      incrementWithExpiry: jest.fn(),
      hincrbyWithExpiry: jest.fn(),
    };

    mockCataContentItemService = {
      syncVideosMovedToCata: jest.fn().mockResolvedValue(undefined),
      deleteByCataids: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CataService,
        VideoService,
        {
          provide: CataContentItemService,
          useValue: mockCataContentItemService,
        },
        {
          provide: getRepositoryToken(CataProfile, 'polyv'),
          useValue: mockProfileRepo,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redisMock,
        },
      ],
    }).compile();

    service = module.get<CataService>(CataService);
    mockVideoService = module.get(VideoService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('addCata', () => {
    const userid = 'testuser';
    const cataname = 'new cata';
    const parentid = 1;
    const options = { userid, cataname, parentid };

    it('should throw BadRequestException if cataname already exists', async () => {
      mockCataRepository.exists.mockResolvedValue(true);

      await expect(service.addCata(options)).rejects.toThrow(
        new BadRequestException('分类名称重复'),
      );

      expect(CataEntityFactory.getRepository).toHaveBeenCalledWith(userid);
      expect(mockCataRepository.exists).toHaveBeenCalledWith({
        where: { parentid, cataname },
      });
    });

    it('should create a new category and return success if the name is unique', async () => {
      mockCataRepository.exists.mockResolvedValue(false);

      const parentCata = { cataid: 1, catatree: '1', catatype: 0 };
      mockCataRepository.findOne.mockResolvedValue(parentCata);
      redisMock.hincrbyWithExpiry!.mockResolvedValue(1);
      mockCataRepository.save.mockResolvedValue({} as Cata);

      const now = new Date('2023-10-27T10:00:00Z');
      jest.useFakeTimers().setSystemTime(now);
      const expectedTimestamp = Math.floor(now.getTime() / 1000);
      const expectedCataId = Number(`${expectedTimestamp}001`);

      const result = await service.addCata(options);

      expect(result).toEqual(portResult.success('创建分类成功', { cataid: expectedCataId }));
      expect(mockCataRepository.exists).toHaveBeenCalledTimes(1);
      expect(redisMock.hincrbyWithExpiry).toHaveBeenCalledTimes(1);
      expect(mockCataRepository.findOne).toHaveBeenCalledWith({
        select: {
          cataid: true,
          catatree: true,
          catatype: true,
          userid: true,
          parentid: true,
          articles: true,
          size: true,
          cataname: true,
          ext: true,
        },
        where: { cataid: parentid },
      });
      expect(mockCataRepository.save).toHaveBeenCalledTimes(1);

      const savedCata = mockCataRepository.save.mock.calls[0][0];
      expect(savedCata).toMatchObject({
        cataid: expectedCataId,
        cataname: options.cataname,
        userid: options.userid,
        parentid: options.parentid,
        catatree: `${parentCata.catatree},${expectedCataId}`,
      });
    });

    it('should use default parentid if not provided', async () => {
      mockCataRepository.exists.mockResolvedValue(false);
      const parentCata = { cataid: 1, catatree: '1', catatype: 0 };
      mockCataRepository.findOne.mockResolvedValue(parentCata);
      redisMock.hincrbyWithExpiry!.mockResolvedValue(1);
      mockCataRepository.save.mockResolvedValue({} as Cata);
      jest.useFakeTimers().setSystemTime(new Date());

      await service.addCata({ userid, cataname });

      expect(mockCataRepository.exists).toHaveBeenCalledWith({
        where: { parentid: 1, cataname },
      });
      expect(mockCataRepository.findOne).toHaveBeenCalledWith({
        select: {
          cataid: true,
          catatree: true,
          catatype: true,
          userid: true,
          parentid: true,
          articles: true,
          size: true,
          cataname: true,
          ext: true,
        },
        where: { cataid: 1 },
      });
    });

    it('should persist ext when provided', async () => {
      mockCataRepository.exists.mockResolvedValue(false);
      const parentCata = { cataid: 1, catatree: '1', catatype: 0 };
      mockCataRepository.findOne.mockResolvedValue(parentCata);
      redisMock.hincrbyWithExpiry!.mockResolvedValue(1);
      mockCataRepository.save.mockResolvedValue({} as Cata);
      jest.useFakeTimers().setSystemTime(new Date('2023-10-27T10:00:00Z'));
      const expectedTimestamp = Math.floor(
        new Date('2023-10-27T10:00:00Z').getTime() / 1000,
      );
      const expectedCataId = Number(`${expectedTimestamp}001`);
      const extJson = '{"cuplayerCategory":{"coverImageUrl":"https://x/img.png"}}';

      await service.addCata({
        userid,
        cataname,
        parentid,
        ext: extJson,
      });

      const savedCata = mockCataRepository.save.mock.calls[0][0];
      expect(savedCata).toMatchObject({
        cataid: expectedCataId,
        ext: extJson,
      });
    });

    it('should use virtual root catatree when parentid is 1 and parent row is missing', async () => {
      mockCataRepository.exists.mockResolvedValue(false);
      mockCataRepository.findOne.mockResolvedValue(null);
      redisMock.hincrbyWithExpiry!.mockResolvedValue(1);
      mockCataRepository.save.mockResolvedValue({} as Cata);
      const now = new Date('2023-10-27T10:00:00Z');
      jest.useFakeTimers().setSystemTime(now);
      const expectedTimestamp = Math.floor(now.getTime() / 1000);
      const expectedCataId = Number(`${expectedTimestamp}001`);

      const result = await service.addCata(options);

      expect(result).toEqual(
        portResult.success('创建分类成功', { cataid: expectedCataId }),
      );
      const savedCata = mockCataRepository.save.mock.calls[0][0];
      expect(savedCata).toMatchObject({
        cataid: expectedCataId,
        parentid: 1,
        catatree: `1,${expectedCataId}`,
      });
    });

    it('should throw BadRequestException if non-root parent category does not exist', async () => {
      mockCataRepository.exists.mockResolvedValue(false);
      mockCataRepository.findOne.mockResolvedValue(null);
      redisMock.hincrbyWithExpiry!.mockResolvedValue(1);
      jest.useFakeTimers().setSystemTime(new Date());

      await expect(
        service.addCata({ ...options, parentid: 999 }),
      ).rejects.toThrow(
        new BadRequestException('parentCatatree cannot be null.'),
      );
    });
  });

  describe('getAllCata', () => {
    const userid = 'testuser';
    const mockCatas: Cata[] = [
      { cataid: 101, parentid: 1, cataname: 'cata-B', catatree: '1,101', articles: 5, catatype: 0, userid, hostid: 't', isdel: 0, extype: 0 },
      { cataid: 102, parentid: 1, cataname: 'cata-A', catatree: '1,102', articles: 3, catatype: 0, userid, hostid: 't', isdel: 0, extype: 0 },
      { cataid: 103, parentid: 101, cataname: 'cata-B-1', catatree: '1,101,103', articles: 2, catatype: 0, userid, hostid: 't', isdel: 0, extype: 0 },
    ];

    it('should return default cata tree structure', async () => {
      mockCataRepository.find.mockResolvedValue(mockCatas);
      const result = await service.getAllCata({ userid });

      expect(result.cataname).toBe('默认分类');
      expect(result.children).toHaveLength(2);
      expect(result.children![0].cataname).toBe('cata-A');
      expect(result.children![1].cataname).toBe('cata-B');
      expect(result.children![1].children![0].cataname).toBe('cata-B-1');
      expect(mockCataRepository.find).toHaveBeenCalledWith({
        select: ['cataid', 'parentid', 'cataname', 'catatree', 'catatype', 'articles'],
        where: { userid },
        order: { catatree: 'ASC' },
      });
    });

    it('should show profiles when showProfile is true', async () => {
      const mockProfiles = [{ cataid: '101', name: 'profile B' }];
      mockCataRepository.find.mockResolvedValue(mockCatas);
      mockProfileRepo.find.mockResolvedValue(mockProfiles);

      const result = await service.getAllCata({ userid, showProfile: true });

      expect(result.children![1].cataProfile).toBeDefined();
      expect(result.children![1].cataProfile!.name).toBe('profile B');
      expect(mockProfileRepo.find).toHaveBeenCalledWith({
        where: { userid },
        order: { createtime: 'DESC' },
      });
    });

    it('should return a subtree when catatree is provided', async () => {
      const subCatas = [
        { cataid: 101, parentid: 1, cataname: 'cata-B', catatree: '1,101', articles: 5, catatype: 0, userid, hostid: 't', isdel: 0, extype: 0 },
        { cataid: 103, parentid: 101, cataname: 'cata-B-1', catatree: '1,101,103', articles: 2, catatype: 0, userid, hostid: 't', isdel: 0, extype: 0 },
      ];
      mockCataRepository.find.mockResolvedValue(subCatas);

      const result = await service.getAllCata({ userid, catatree: '1,101' });

      expect(result.cataname).toBe('cata-B');
      expect(result.children).toHaveLength(1);
      expect(result.children![0].cataname).toBe('cata-B-1');
    });

    it('should sort by name', async () => {
      mockCataRepository.find.mockResolvedValue(mockCatas);
      const result = await service.getAllCata({ userid, sort: CataTreeSort.NAME });
      expect(result.children![0].cataname).toBe('cata-A');
      expect(result.children![1].cataname).toBe('cata-B');
    });

    it('should sort by date ascending', async () => {
      mockCataRepository.find.mockResolvedValue(mockCatas);
      const result = await service.getAllCata({ userid, sort: CataTreeSort.DATE_ASC });
      expect(result.children![0].cataname).toBe('cata-B'); // 1,101
      expect(result.children![1].cataname).toBe('cata-A'); // 1,102
    });

    it('should sort by date descending by default', async () => {
      mockCataRepository.find.mockResolvedValue(mockCatas);
      const result = await service.getAllCata({ userid, sort: CataTreeSort.DATE_DESC });
      expect(result.children![0].cataname).toBe('cata-A'); // 1,102
      expect(result.children![1].cataname).toBe('cata-B'); // 1,101
    });

    it('filters category video counts by field1 when child can only view own videos', async () => {
      mockCataRepository.find.mockResolvedValue(mockCatas);
      mockVideoService.isChildUserOnly.mockResolvedValue(true);
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
      };
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(qb),
      } as any);

      const result = await service.getAllCata({
        userid,
        childUserid: 'child1',
        countVideo: true,
      });

      expect(mockVideoService.isChildUserOnly).toHaveBeenCalledWith('child1');
      expect(qb.andWhere).toHaveBeenCalledWith('video.field1 = :childUserid', {
        childUserid: 'child1',
      });
      expect(result.articles).toBe(0);
      expect(result.children![0].articles).toBe(0);
    });

    it('does not filter category video counts for parent account', async () => {
      mockCataRepository.find.mockResolvedValue(mockCatas);
      mockVideoService.isChildUserOnly.mockResolvedValue(false);
      const qb = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(33),
      };
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(qb),
      } as any);

      const result = await service.getAllCata({ userid, countVideo: true });

      expect(qb.andWhere).not.toHaveBeenCalledWith(
        'video.field1 = :childUserid',
        expect.anything(),
      );
      expect(result.articles).toBe(33);
    });
  });

  describe('moveVideosToCata', () => {
    const userid = 'u123';
    const targetCataid = 2;
    const body = {
      targetCataid,
      isAll: false,
      vids: ['v1', 'v2'],
    };
    const targetCata = { cataid: targetCataid, catatree: '1,2', catatype: 0, userid };
    let mockVideoRepo: any;
    let mockCataRepo: any;
    let mockQb: any;

    beforeEach(() => {
      mockVideoRepo = {
        update: jest.fn().mockResolvedValue(undefined),
        createQueryBuilder: jest.fn(),
      };
      mockCataRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          update: jest.fn().mockReturnThis(),
          set: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          execute: jest.fn().mockResolvedValue(undefined),
        }),
      };
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(mockVideoRepo);
      (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepo);
      jest.spyOn(service, 'increaseCataStats').mockResolvedValue(undefined);
      jest.spyOn(service, 'decreaseCataStatsByVideos').mockResolvedValue(undefined);
      jest.spyOn(service as any, 'isProtectedCata').mockImplementation(() => false);
      jest.spyOn(service, 'getCata').mockResolvedValue(targetCata as any);
    });

    it('should fail if target cata does not exist', async () => {
      (service.getCata as jest.Mock).mockResolvedValueOnce(null);
      const result = await service.moveVideosToCata(userid, body as any);
      expect(result).toEqual(portResult.fail('目标分类不存在'));
    });

    it('should fail if target cata not belong to user', async () => {
      (service.getCata as jest.Mock).mockResolvedValueOnce({ ...targetCata, userid: 'other' });
      const result = await service.moveVideosToCata(userid, body as any);
      expect(result).toEqual(portResult.fail('目标分类不属于当前用户'));
    });

    it('should fail if target cata is protected', async () => {
      (service.getCata as jest.Mock).mockResolvedValueOnce({ ...targetCata, catatype: 101 });
      (service.isProtectedCata as any).mockImplementationOnce(() => true);
      const result = await service.moveVideosToCata(userid, body as any);
      expect(result).toEqual(portResult.fail('目标分类为受保护分类'));
    });

    it('should fail if getQueryBuilder returns undefined', async () => {
      jest.spyOn(service, 'getQueryBuilder').mockReturnValue(undefined);
      const result = await service.moveVideosToCata(userid, body as any);
      expect(result).toEqual(portResult.fail('请选择要移动的视频'));
    });

    it('should move videos and update stats (single batch)', async () => {
      // TypeORM stream() 返回 Node Readable，用 data/end 事件 mock
      const videos = [
        { video_pool_id: 'v1', cataid: '1', catatree: '1,1', size: '10' },
        { video_pool_id: 'v2', cataid: '1', catatree: '1,1', size: '20' },
      ];
      const mockStream = createMockReadableStream(videos);
      mockQb = {
        select: jest.fn().mockReturnThis(),
        stream: jest.fn().mockResolvedValue(mockStream),
      };
      jest.spyOn(service, 'getQueryBuilder').mockReturnValue(mockQb);
      (service.getCata as jest.Mock).mockResolvedValue(targetCata as any);
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(mockVideoRepo);
      (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepo);

      const result = await service.moveVideosToCata(userid, body as any);
      expect(result).toEqual(portResult.success('移动视频成功'));
      expect(mockVideoRepo.update).toHaveBeenCalledWith(
        { video_pool_id: expect.anything() },
        expect.objectContaining({ cataid: String(targetCataid), catatree: targetCata.catatree })
      );
      expect(service.increaseCataStats).toHaveBeenCalled();
      expect(service.decreaseCataStatsByVideos).toHaveBeenCalled();
    });

    it('should sync cata_content_item when cuplayerUserId is provided', async () => {
      const videos = [
        { video_pool_id: 'v1', cataid: '1', catatree: '1,1', size: '10' },
      ];
      const mockStream = createMockReadableStream(videos);
      mockQb = {
        select: jest.fn().mockReturnThis(),
        stream: jest.fn().mockResolvedValue(mockStream),
      };
      jest.spyOn(service, 'getQueryBuilder').mockReturnValue(mockQb);
      (service.getCata as jest.Mock).mockResolvedValue(targetCata as any);
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(mockVideoRepo);

      await service.moveVideosToCata(userid, body as any, 'cuplayer-1');
      expect(mockCataContentItemService.syncVideosMovedToCata).toHaveBeenCalledWith(
        'cuplayer-1',
        targetCataid,
        ['v1'],
      );
    });

    it('should catch error and return fail', async () => {
      const videos = [
        { video_pool_id: 'v1', cataid: '1', catatree: '1,1', size: '10' },
      ];
      const mockStream = createMockReadableStream(videos);
      mockQb = {
        select: jest.fn().mockReturnThis(),
        stream: jest.fn().mockResolvedValue(mockStream),
      };
      jest.spyOn(service, 'getQueryBuilder').mockReturnValue(mockQb);
      (mockVideoRepo.update as jest.Mock).mockRejectedValueOnce(new Error('fail'));
      const result = await service.moveVideosToCata(userid, body as any);
      expect(result).toEqual(portResult.fail('移动分类失败'));
    });
  });

  describe('isProtectedCata', () => {
    it('should return true for DISK_VIDEOS or AI_CLIP', () => {
      expect(service.isProtectedCata(101)).toBe(true);
      expect(service.isProtectedCata(102)).toBe(true);
    });
    it('should return false for other types', () => {
      expect(service.isProtectedCata(0)).toBe(false);
      expect(service.isProtectedCata(100)).toBe(false);
    });
  });

  describe('getQueryBuilder', () => {
    it('should return undefined if vids is empty and isAll is false', () => {
      // mock完整的链式QueryBuilder
      const mockQb = {
        andWhere: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        stream: jest.fn(),
      };
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      } as any);
      const result = service.getQueryBuilder('u1', { isAll: false, vids: [] } as any);
      expect(result).toBeUndefined();
    });
    it('should build query for isAll true', () => {
      const mockQb = {
        andWhere: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        stream: jest.fn(),
      };
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      } as any);
      const body = { isAll: true, vids: ['v1'], keyword: 'k', searchType: 'title', currentCataid: 1, containSubCata: false };
      const result = service.getQueryBuilder('u1', body as any);
      expect(result).toBe(mockQb);
    });
    it('should build query for vids', () => {
      const mockQb = {
        andWhere: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        stream: jest.fn(),
      };
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(mockQb),
      } as any);
      const body = { isAll: false, vids: ['v1', 'v2'] };
      const result = service.getQueryBuilder('u1', body as any);
      expect(result).toBe(mockQb);
    });
  });

  describe('increaseCataStats', () => {
    it('should update articles and size for each cataid in catatree', async () => {
      const mockCataRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          update: jest.fn().mockReturnThis(),
          set: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          execute: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepo);
      const targetCata = { cataid: 2, catatree: '1,2,3' };
      const videos = [
        { size: '10' },
        { size: '20' },
      ];
      await service.increaseCataStats('u1', targetCata as any, videos as any);
      expect(mockCataRepo.createQueryBuilder).toHaveBeenCalled();
    });
  });

  describe('decreaseCataStatsByVideos', () => {
    it('should update articles and size for each cataid in videos', async () => {
      const mockCataRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          update: jest.fn().mockReturnThis(),
          set: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          execute: jest.fn().mockResolvedValue(undefined),
        }),
      };
      (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepo);
      const videos = [
        { catatree: '1,2', size: '10' },
        { catatree: '1,3', size: '20' },
      ];
      await service.decreaseCataStatsByVideos('u1', videos as any);
      expect(mockCataRepo.createQueryBuilder).toHaveBeenCalled();
    });
  });

  describe('getCata', () => {
    it('should call findOne with correct params', async () => {
      const mockCataRepo = { findOne: jest.fn().mockResolvedValue({ cataid: 1 }) };
      (CataEntityFactory.getRepository as jest.Mock).mockReturnValue(mockCataRepo);
      const result = await service.getCata({ userid: 'u1', cataid: 1 });
      expect(mockCataRepo.findOne).toHaveBeenCalledWith({
        select: {
          cataid: true,
          catatree: true,
          catatype: true,
          userid: true,
          parentid: true,
          articles: true,
          size: true,
          cataname: true,
          ext: true,
        },
        where: { cataid: 1 },
      });
      expect(result).toEqual({ cataid: 1 });
    });
  });

  describe('updateCataExt', () => {
    it('should update ext when cata exists and is owned', async () => {
      mockCataRepository.findOne.mockResolvedValue({
        cataid: 5,
        userid: 'u1',
        catatype: 0,
        ext: '{}',
      });
      mockCataRepository.update.mockResolvedValue({ affected: 1 } as any);

      const r = await service.updateCataExt(
        'u1',
        5,
        '{"cuplayerCategory":{"description":"d"}}',
      );

      expect(r.success).toBe(true);
      expect(mockCataRepository.update).toHaveBeenCalledWith(
        { cataid: 5 },
        expect.objectContaining({
          ext: '{"cuplayerCategory":{"description":"d"}}',
        }),
      );
    });

    it('should clear ext when null passed', async () => {
      mockCataRepository.findOne.mockResolvedValue({
        cataid: 5,
        userid: 'u1',
        catatype: 0,
      });
      mockCataRepository.update.mockResolvedValue({ affected: 1 } as any);

      const r = await service.updateCataExt('u1', 5, null);

      expect(r.success).toBe(true);
      expect(mockCataRepository.update).toHaveBeenCalledWith(
        { cataid: 5 },
        expect.objectContaining({ ext: null }),
      );
    });
  });
});
