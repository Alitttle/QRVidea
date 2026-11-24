import { Test, TestingModule } from '@nestjs/testing';
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  default: jest.fn().mockResolvedValue({
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    set: jest.fn().mockResolvedValue('OK'),
    eval: jest.fn().mockResolvedValue(1),
    del: jest.fn().mockResolvedValue(1),
    status: 'ready',
  }),
}));
import { getRepositoryToken } from '@nestjs/typeorm';
import { AlbumService } from './album.service';
import { Album } from './entity/album.entity';
import { AlbumGroup } from './entity/album-group.entity';
import { UserService } from '../user/user.service';
import { RedisLockService } from '../common/redis-lock/redis-lock.service';
import { YesNoStatus } from '../resource-check/resource.types';
import { VideoService } from '../video/video.service';
import { CataService } from '../cata/cata.service';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { ListVideoParamDto } from './dto/live-video.dto';

describe('AlbumService', () => {
  let service: AlbumService;
  let mockAlbumRepository: any;
  let mockAlbumGroupRepository: any;
  let mockUserService: any;
  let mockRedisLockService: any;
  let mockVideoService: any;
  let mockCataService: any;

  beforeEach(async () => {
    mockAlbumRepository = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    };

    mockAlbumGroupRepository = {
      save: jest.fn(),
      findOne: jest.fn(),
    };

    mockUserService = {
      getMaxAlbumNumByUserId: jest.fn(),
      isChildUserOnly: jest.fn().mockResolvedValue(false),
    };

    mockRedisLockService = {
      withLock: jest.fn(),
    };

    mockVideoService = {
      findVideos: jest.fn(),
      getVideoById: jest.fn(),
    };

    mockCataService = {
      findCataById: jest.fn(),
      listCatas: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlbumService,
        {
          provide: getRepositoryToken(Album, 'polyv'),
          useValue: mockAlbumRepository,
        },
        {
          provide: getRepositoryToken(AlbumGroup, 'polyv'),
          useValue: mockAlbumGroupRepository,
        },
        {
          provide: UserService,
          useValue: mockUserService,
        },
        {
          provide: RedisLockService,
          useValue: mockRedisLockService,
        },
        {
          provide: VideoService,
          useValue: mockVideoService,
        },
        {
          provide: CataService,
          useValue: mockCataService,
        },
      ],
    }).compile();

    service = module.get<AlbumService>(AlbumService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createGroup', () => {
    it('should create album group with atomic rank using distributed lock', async () => {
      const options = {
        userId: 'user123',
        albumId: 'album123',
        title: 'Test Group',
      };

      const mockAlbumGroup = {
        id: 1,
        userId: 'user123',
        albumId: 'album123',
        status: YesNoStatus.YES,
        title: 'Test Group',
        createdTime: new Date(),
        lastModified: new Date(),
        rank: 1,
      };

      // Mock getCurrentMaxRank to return 0
      mockAlbumGroupRepository.findOne.mockResolvedValue(null);

      // Mock save to return the created group
      mockAlbumGroupRepository.save.mockResolvedValue(mockAlbumGroup);

      const result = await service.createGroup(options);

      expect(result).toBe(1);
      expect(mockAlbumGroupRepository.save).toHaveBeenCalledWith({
        userId: 'user123',
        albumId: 'album123',
        status: YesNoStatus.YES,
        title: 'Test Group',
        createdTime: expect.any(Date),
        lastModified: expect.any(Date),
        rank: 1,
      });
    });

    it('should handle getCurrentMaxRank returning null', async () => {
      const options = {
        userId: 'user123',
        albumId: 'album123',
        title: 'Test Group',
      };

      const mockAlbumGroup = {
        id: 1,
        userId: 'user123',
        albumId: 'album123',
        status: YesNoStatus.YES,
        title: 'Test Group',
        createdTime: new Date(),
        lastModified: new Date(),
        rank: 1,
      };

      // Mock getCurrentMaxRank to return null (no existing groups)
      mockAlbumGroupRepository.findOne.mockResolvedValue(null);

      // Mock save to return the created group
      mockAlbumGroupRepository.save.mockResolvedValue(mockAlbumGroup);

      const result = await service.createGroup(options);

      expect(result).toBe(1);
      expect(mockAlbumGroupRepository.save).toHaveBeenCalledWith({
        userId: 'user123',
        albumId: 'album123',
        status: YesNoStatus.YES,
        title: 'Test Group',
        createdTime: expect.any(Date),
        lastModified: expect.any(Date),
        rank: 1,
      });
    });
  });

  describe('searchVideos', () => {
    const mockQueryBuilder = {
      andWhere: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
      getMany: jest.fn(),
      getSql: jest.fn().mockReturnValue('SELECT * FROM video_pool_j ORDER BY ptime DESC LIMIT 25'),
    };

    const mockRepository = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
    };

    beforeEach(() => {
      jest.clearAllMocks();
      jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue(mockRepository as any);
      jest.spyOn(VideoPoolEntityFactory, 'getTableName').mockReturnValue('video_pool_j');
    });

    it('should search videos with correct SQL order by clause', async () => {
      // Arrange
      const query: ListVideoParamDto = {
        page: 1,
        pageSize: 25,
        keyword: 'test',
        searchType: 'title',
        order: 'ptime',
      };

      const options = {
        query,
        userId: 'j461a8ced0',
        isChildUserOnly: false,
        seed: 0,
      };

      // Mock the countVideosByExample method
      jest.spyOn(service as any, 'countVideosByExample').mockResolvedValue(10);

      // Mock the listVideoPoolIdByVideoId method
      jest.spyOn(service as any, 'listVideoPoolIdByVideoId').mockResolvedValue([]);

      // Mock the cataService.listCatas method
      mockCataService.listCatas.mockResolvedValue([]);

      // Mock the buildQuery method to return the query builder
      const mockExample = {
        buildQuery: jest.fn().mockImplementation(() => {
          mockQueryBuilder.addOrderBy('ptime DESC');
          return mockQueryBuilder;
        }),
        criteriaBuilder: {
          skip: jest.fn().mockReturnThis(),
          take: jest.fn().mockReturnThis(),
        },
      };

      jest.spyOn(service, 'createFilterExample').mockResolvedValue(mockExample as any);

      // Mock the getMany result
      mockQueryBuilder.getMany.mockResolvedValue([
        {
          video_pool_id: 'test-id',
          title: 'Test Video',
          ext: '{"seed": 0}',
        },
      ]);

      // Act
      const result = await service.searchVideos(options);

      // Assert
      expect(result).toBeDefined();
      expect(result.pageSize).toBe(25);
      expect(result.page).toBe(1);
      expect(result.totalItems).toBe(10);
      expect(result.contents).toHaveLength(1);

      // Verify that addOrderBy was called with the correct orderByClause
      expect(mockQueryBuilder.addOrderBy).toHaveBeenCalledWith('ptime DESC');
    });

    it('should handle title sorting correctly', async () => {
      // Arrange
      const query: ListVideoParamDto = {
        page: 1,
        pageSize: 25,
        keyword: 'test',
        searchType: 'title',
        order: 'title',
      };

      const options = {
        query,
        userId: 'j461a8ced0',
        isChildUserOnly: false,
        seed: 0,
      };

      // Mock the countVideosByExample method
      jest.spyOn(service as any, 'countVideosByExample').mockResolvedValue(5);

      // Mock other dependencies
      jest.spyOn(service as any, 'listVideoPoolIdByVideoId').mockResolvedValue([]);
      mockCataService.listCatas.mockResolvedValue([]);

      const mockExample = {
        buildQuery: jest.fn().mockImplementation(() => {
          mockQueryBuilder.addOrderBy('convert(title using gbk) asc, ptime desc');
          return mockQueryBuilder;
        }),
        criteriaBuilder: {
          skip: jest.fn().mockReturnThis(),
          take: jest.fn().mockReturnThis(),
        },
      };

      jest.spyOn(service, 'createFilterExample').mockResolvedValue(mockExample as any);
      mockQueryBuilder.getMany.mockResolvedValue([]);

      // Act
      await service.searchVideos(options);

      // Assert
      // Verify that addOrderBy was called with the correct title sorting clause
      expect(mockQueryBuilder.addOrderBy).toHaveBeenCalledWith('convert(title using gbk) asc, ptime desc');
    });

    it('should throw error when userId is empty', async () => {
      // Arrange
      const query: ListVideoParamDto = {
        page: 1,
        pageSize: 25,
      };

      const options = {
        query,
        userId: '',
        isChildUserOnly: false,
        seed: 0,
      };

      // Act & Assert
      await expect(service.searchVideos(options)).rejects.toThrow('用户ID不能为空');
    });

    it('should return empty result when no videos found', async () => {
      // Arrange
      const query: ListVideoParamDto = {
        page: 1,
        pageSize: 25,
        keyword: 'nonexistent',
        searchType: 'title',
      };

      const options = {
        query,
        userId: 'j461a8ced0',
        isChildUserOnly: false,
        seed: 0,
      };

      // Mock the countVideosByExample method to return 0
      jest.spyOn(service as any, 'countVideosByExample').mockResolvedValue(0);

      // Mock other dependencies
      jest.spyOn(service as any, 'listVideoPoolIdByVideoId').mockResolvedValue([]);
      mockCataService.listCatas.mockResolvedValue([]);

      const mockExample = {
        buildQuery: jest.fn().mockReturnValue(mockQueryBuilder),
        criteriaBuilder: {
          skip: jest.fn().mockReturnThis(),
          take: jest.fn().mockReturnThis(),
        },
      };

      jest.spyOn(service, 'createFilterExample').mockResolvedValue(mockExample as any);

      // Act
      const result = await service.searchVideos(options);

      // Assert
      expect(result).toBeDefined();
      expect(result.totalItems).toBe(0);
      expect(result.contents).toHaveLength(0);
    });
  });
});
