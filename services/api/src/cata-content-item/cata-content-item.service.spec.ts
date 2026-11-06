import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CataContentItemService, CATA_CONTENT_ORDER_INTERVAL } from './cata-content-item.service';
import { CataContentItem } from './entities/cata-content-item.entity';
import { UserCategoryItemType } from '../user-video-category/enums/user-category-item-type.enum';
import { VideoSetting } from '../video/entity/video_setting.entity';

describe('CataContentItemService', () => {
  let service: CataContentItemService;
  let repo: jest.Mocked<
    Pick<
      Repository<CataContentItem>,
      | 'findOne'
      | 'find'
      | 'save'
      | 'remove'
      | 'maximum'
      | 'count'
      | 'update'
      | 'increment'
      | 'create'
      | 'createQueryBuilder'
      | 'manager'
      | 'metadata'
    >
  >;
  let videoSettingRepo: {
    find: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn((x) => Promise.resolve(x)),
      remove: jest.fn(),
      maximum: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      increment: jest.fn(),
      create: jest.fn((x) => x),
      metadata: { tableName: 'cata_content_item' },
      manager: {
        query: jest.fn().mockResolvedValue(undefined),
      },
      createQueryBuilder: jest.fn(() => ({
        delete: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({}),
      })),
    } as any;
    videoSettingRepo = {
      find: jest.fn().mockResolvedValue([]),
      createQueryBuilder: jest.fn(() => ({
        insert: jest.fn().mockReturnThis(),
        into: jest.fn().mockReturnThis(),
        values: jest.fn().mockReturnThis(),
        orIgnore: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({}),
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CataContentItemService,
        {
          provide: getRepositoryToken(CataContentItem, 'default'),
          useValue: repo,
        },
        {
          provide: getRepositoryToken(VideoSetting, 'default'),
          useValue: videoSettingRepo,
        },
      ],
    }).compile();

    service = module.get(CataContentItemService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getNextSortOrderForCata', () => {
    it('should return INTERVAL when no rows', async () => {
      repo.maximum.mockResolvedValue(null);
      const n = await service.getNextSortOrderForCata('u1', 2);
      expect(n).toBe(CATA_CONTENT_ORDER_INTERVAL);
      expect(repo.maximum).toHaveBeenCalledWith('sortOrder', {
        userId: 'u1',
        cataid: '2',
      });
    });

    it('should return max + INTERVAL', async () => {
      repo.maximum.mockResolvedValue(5000);
      const n = await service.getNextSortOrderForCata('u1', 2);
      expect(n).toBe(5000 + CATA_CONTENT_ORDER_INTERVAL);
    });
  });

  describe('syncVideosMovedToCata', () => {
    it('should batch delete then one multi-row insert with increasing sort', async () => {
      repo.maximum.mockResolvedValueOnce(1000);
      await service.syncVideosMovedToCata('u1', 3, ['a', 'b']);
      expect(videoSettingRepo.find).toHaveBeenCalled();
      expect(videoSettingRepo.createQueryBuilder).toHaveBeenCalledTimes(1);
      expect(repo.createQueryBuilder).toHaveBeenCalled();
      const qb = repo.createQueryBuilder.mock.results[0].value;
      expect(qb.andWhere).toHaveBeenCalledWith(
        'video_pool_id IN (:...vpids)',
        { vpids: ['a', 'b'] },
      );
      expect(repo.manager.query).toHaveBeenCalledTimes(1);
      const [sql, params] = (repo.manager.query as jest.Mock).mock.calls[0];
      expect(sql).toContain('INSERT INTO `cata_content_item`');
      expect(params).toEqual([
        'u1',
        '3',
        UserCategoryItemType.VIDEO,
        'a',
        2000,
        'u1',
        '3',
        UserCategoryItemType.VIDEO,
        'b',
        3000,
      ]);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('should no-op when ids empty', async () => {
      await service.syncVideosMovedToCata('u1', 3, []);
      expect(videoSettingRepo.find).not.toHaveBeenCalled();
      expect(repo.save).not.toHaveBeenCalled();
      expect(repo.manager.query).not.toHaveBeenCalled();
    });
  });

  describe('moveOrderIncrementFrom', () => {
    it('should increment sort_order from target', async () => {
      await service.moveOrderIncrementFrom('u1', 2, 2000);
      expect(repo.increment).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u1',
          cataid: '2',
        }),
        'sortOrder',
        CATA_CONTENT_ORDER_INTERVAL,
      );
    });
  });
});
