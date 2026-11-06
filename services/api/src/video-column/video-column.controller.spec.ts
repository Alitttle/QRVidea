import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, getDataSourceToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { VideoColumnController } from './video-column.controller';
import { VideoColumnService } from './video-column.service';
import { VideoColumn, VideoColumnToViewer, VideoColumnViewerStat } from './entities/video-column.entity';
import { VideoColumnAccessPermission } from './entities/video-column-access-permission.entity';
import { Classify } from '../video/entity/video_setting.entity';
import { ClassifyService } from '../video/classify.service';
import { RedisManager } from '../common/initRedis';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerOAuth } from '../viewer/entity/viewer-oauth.entity';
import { ViewerService } from '../viewer/viewer.service';
import { portResult } from '../common/common';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { CdnService } from '../cdn/cdn.service';
import { CcUser } from '../user/entity/cc-user.entity';
import { PCSApiClient } from '../resource-check/pcs-api-client.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { WhitelistService } from './whitelist.service';
import { ColumnAntiRecordContextService } from '../video/column-anti-record-context.service';
import { ColumnFormTemplateService } from './column-form-template.service';
import { ViewerFormRecord } from './entities/column-form-template.entity';

jest.mock('os', () => ({
  ...(jest.requireActual('os') as object),
  networkInterfaces: jest.fn(() => ({
    eth0: [{ address: '127.0.0.1' }],
    lo: [{ address: '127.0.0.1' }],
  })),
}));

describe('VideoColumnController', () => {
  let controller: VideoColumnController;
  let service: VideoColumnService;
  let videoColumnRepository: jest.Mocked<Repository<VideoColumn>>;
  let videoColumnToViewerRepository: jest.Mocked<Repository<VideoColumnToViewer>>;

  beforeEach(async () => {
    // Create mock DataSource with transaction
    const mockDataSource = {
      transaction: jest.fn().mockImplementation(async (callback) => {
        const mockManager = {
          create: jest.fn(),
          save: jest.fn(),
          findOne: jest.fn(),
          createQueryBuilder: jest.fn().mockReturnValue({
            insert: jest.fn().mockReturnThis(),
            into: jest.fn().mockReturnThis(),
            values: jest.fn().mockReturnThis(),
            execute: jest.fn(),
          }),
        };
        return callback(mockManager);
      }),
    } as unknown as DataSource;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VideoColumnController],
      providers: [
        {
          provide: ColumnAntiRecordContextService,
          useValue: {
            getEnabledColumnConfig: jest.fn().mockResolvedValue(null),
          },
        },
        VideoColumnService,
        {
          provide: ColumnFormTemplateService,
          useValue: {
            getViewerFormStatus: jest.fn(),
            submitViewerForm: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: {
            findOne: jest.fn(),
            findAndCount: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            remove: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(VideoColumnToViewer, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            exists: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Classify, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSource,
        },
        {
          provide: ClassifyService,
          useValue: {
            addVideoToClassify: jest.fn(),
            createClassify: jest.fn(),
            changeVideoOrder: jest.fn(),
          },
        },
        // Redis mock
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
            pipeline: jest.fn().mockReturnValue({
              incr: jest.fn().mockReturnThis(),
              sadd: jest.fn().mockReturnThis(),
              exec: jest.fn(),
            }),
          },
        },
        // VideoColumnViewerStat repository mock
        {
          provide: getRepositoryToken(VideoColumnViewerStat, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        // Viewer repository mock
        {
          provide: getRepositoryToken(Viewer, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        // ViewerOAuth repository mock
        {
          provide: getRepositoryToken(ViewerOAuth, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
          },
        },
        // ViewerService mock
        {
          provide: ViewerService,
          useValue: {
            associateViewerToUser: jest.fn(),
          },
        },
        {
          provide: PackageEntitlementService,
          useValue: {
            getEntitlementsForUser: jest.fn().mockResolvedValue({
              albumMaxNum: 10,
              videoColumnMaxNum: 100,
              videoEncryptEnabled: true,
              isFreeTier: false,
            }),
          },
        },
        {
          provide: UserResourceAvailableService,
          useValue: {
            getSpaceItemStateByUserId: jest.fn().mockResolvedValue({
              isNoAmountAndServiceExpired: () => false,
              getPackageExpireDate: () => new Date(Date.now() + 86400000),
            }),
          },
        },
        // WatchCdnPurgeService mock
        {
          provide: WatchCdnPurgeService,
          useValue: {
            purgeColumnPages: jest.fn().mockResolvedValue(undefined),
          },
        },
        // WhitelistService mock
        {
          provide: WhitelistService,
          useValue: {
            checkSubscriptionEligibility: jest.fn(),
            subscribeWithPhone: jest.fn(),
          },
        },
        // VideoColumnAccessPermission repository mock
        {
          provide: getRepositoryToken(VideoColumnAccessPermission, 'default'),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
            create: jest.fn(),
            find: jest.fn(),
            exists: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(ViewerFormRecord, 'default'),
          useValue: {
            count: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<VideoColumnController>(VideoColumnController);
    service = module.get<VideoColumnService>(VideoColumnService);
    videoColumnRepository = module.get(
      getRepositoryToken(VideoColumn, 'default'),
    );
    videoColumnToViewerRepository = module.get(
      getRepositoryToken(VideoColumnToViewer, 'default'),
    );
  });

  afterAll(async () => {
    // 关闭 Redis 连接，避免 Jest 无法退出
    RedisManager.getInstance().reset();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should call service.changeVideoOrder with params', async () => {
    const dto = { videoId: 'video123', currentIndex: 1, newIndex: 2 } as any;
    const param = { id: 1 } as any;
    const mockResult = portResult.success('调整视频顺序成功');
    jest
      .spyOn(service, 'changeVideoOrder')
      .mockResolvedValue(mockResult as any);

    const result = await controller.changeVideoOrder(param, dto);

    expect(service.changeVideoOrder).toHaveBeenCalledWith(param.id, dto);
    expect(result).toEqual(mockResult);
  });

  describe('subscribe', () => {
    it('should call service.subscribe with correct parameters', async () => {
      const paramDto = { rid: 'test1234' } as any;
      const bodyDto = { password: 'test123' } as any;
      const req = { user: { id: 'viewer-1' } } as any;
      const mockResult = portResult.success('订阅专栏成功');

      jest.spyOn(service, 'subscribe').mockResolvedValue(mockResult as any);

      const result = await controller.subscribe(paramDto, bodyDto, req);

      expect(service.subscribe).toHaveBeenCalledWith({
        rid: paramDto.rid,
        viewer: req.user,
        bodyDto,
      });
      expect(result).toEqual(mockResult);
    });

    it('should call service.subscribe with phone when provided', async () => {
      const paramDto = { rid: 'test1234' } as any;
      const bodyDto = { password: 'test123', phone: '13800138000' } as any;
      const req = { user: { id: 'viewer-1' } } as any;
      const mockResult = portResult.success('订阅专栏成功');

      jest.spyOn(service, 'subscribe').mockResolvedValue(mockResult as any);

      const result = await controller.subscribe(paramDto, bodyDto, req);

      expect(service.subscribe).toHaveBeenCalledWith({
        rid: paramDto.rid,
        viewer: req.user,
        bodyDto,
      });
      expect(result).toEqual(mockResult);
    });
  });
});
