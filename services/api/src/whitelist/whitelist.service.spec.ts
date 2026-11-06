import { Test, TestingModule } from '@nestjs/testing';
import { WhitelistService } from './whitelist.service';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ViewerService } from '../viewer/viewer.service';
import { VTagService } from '../viewer/vtag.service';
import Redis from 'ioredis';
import { JwtService } from '@nestjs/jwt';
import { RedisManager } from '../common/initRedis';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { CensorService } from '../censor/censor.service';

describe('WhitelistService', () => {
  let service: WhitelistService;
  let module: TestingModule;

  const mockManager = {
    findOne: jest.fn(),
    // F1：预检按手机号批量解析 viewerId 时会调用 find
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    save: jest.fn(),
  } as unknown as jest.Mocked<EntityManager>;

  const mockDataSource = {
    manager: mockManager,
  } as unknown as jest.Mocked<DataSource>;

  const mockViewerService = {
    associateViewerToUser: jest.fn(),
  } as unknown as jest.Mocked<ViewerService>;

  const mockVTagService = {
    addTagToViewer: jest.fn(),
  } as unknown as jest.Mocked<VTagService>;

  const mockRedis = {
    set: jest.fn(),
    get: jest.fn(),
    del: jest.fn(),
    disconnect: jest.fn(),
    quit: jest.fn(),
  } as unknown as jest.Mocked<Redis>;

  const mockJwtService = {
    sign: jest.fn(),
  } as unknown as jest.Mocked<JwtService>;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        WhitelistService,
        {
          provide: getDataSourceToken('default'),
          useValue: mockDataSource,
        },
        {
          provide: ViewerService,
          useValue: mockViewerService,
        },
        {
          provide: VTagService,
          useValue: mockVTagService,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: CensorService,
          useValue: { checkDefaultBadword: jest.fn().mockResolvedValue({ ok: true }) },
        },
      ],
    }).compile();

    service = module.get<WhitelistService>(WhitelistService);
  });

  afterEach(async () => {
    jest.clearAllMocks();
    // 关闭每个测试后的模块，释放资源
    if (module) {
      await module.close();
    }
  });

  afterAll(async () => {
    // 关闭 Redis 连接，避免 Jest 无法退出
    RedisManager.getInstance().reset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('importWhitelist', () => {
    it('creates a new viewer when import phone does not exist', async () => {
      const createdViewer = {
        id: 'viewer-1',
        phone: '13800138000',
        nickname: '新用户',
      } as Viewer;

      mockManager.findOne.mockResolvedValueOnce(null);
      mockManager.create.mockReturnValueOnce(createdViewer);
      mockManager.save.mockResolvedValueOnce(createdViewer);
      mockViewerService.associateViewerToUser.mockResolvedValue({
        viewerId: 'viewer-1',
        userId: 'test-user-id',
      } as ViewerToUser);

      const result = await service.importWhitelist(
        {
          items: [{ phone: '13800138000', nickname: '新用户' }],
        },
        'test-user-id',
      );

      expect(mockManager.create).toHaveBeenCalledWith(Viewer, {
        phone: '13800138000',
        nickname: '新用户',
        avatar: '',
        email: '',
        password: '',
      });
      expect(result.data.successCount).toBe(1);
    });

    it('reuses an existing viewer and updates nickname when import phone exists', async () => {
      const existingViewer = {
        id: 'viewer-1',
        phone: '13800138000',
        nickname: '已有用户',
      } as Viewer;

      mockManager.findOne.mockResolvedValueOnce(existingViewer);
      mockManager.save.mockResolvedValueOnce(existingViewer);
      mockViewerService.associateViewerToUser.mockResolvedValue({
        viewerId: 'viewer-1',
        userId: 'test-user-id',
      } as ViewerToUser);

      await service.importWhitelist(
        {
          items: [{ phone: '13800138000', nickname: '导入昵称' }],
        },
        'test-user-id',
      );

      expect(mockManager.create).not.toHaveBeenCalled();
      expect(mockManager.save).toHaveBeenCalledWith(Viewer, {
        ...existingViewer,
        nickname: '导入昵称',
      });
    });
  });
});
