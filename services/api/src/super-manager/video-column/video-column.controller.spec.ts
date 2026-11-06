import { Test, TestingModule } from '@nestjs/testing';
import { VideoColumnController } from './video-column.controller';
import { VideoColumnService } from '../../video-column/video-column.service';
import { SuperAdminGuard } from '../guards/super-admin.guard';

describe('VideoColumnController', () => {
  let controller: VideoColumnController;
  let videoColumnService: jest.Mocked<VideoColumnService>;

  const createMockVideoColumnService = () => ({
    findAll: jest.fn(),
  });

  const createMockRedis = () => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    expire: jest.fn(),
    quit: jest.fn(),
    disconnect: jest.fn(),
  });

  beforeEach(async () => {
    const mockRedis = createMockRedis();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VideoColumnController],
      providers: [
        {
          provide: VideoColumnService,
          useValue: createMockVideoColumnService(),
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
        SuperAdminGuard,
      ],
    }).compile();

    controller = module.get<VideoColumnController>(VideoColumnController);
    videoColumnService = module.get(VideoColumnService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
