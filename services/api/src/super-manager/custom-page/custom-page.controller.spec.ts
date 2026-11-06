import { Test, TestingModule } from '@nestjs/testing';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { portResult } from '../../common/common';
import { CustomPageService } from '../../custom-page/custom-page.service';
import { SuperManagerCustomPageController } from './custom-page.controller';

describe('SuperManagerCustomPageController', () => {
  let controller: SuperManagerCustomPageController;
  let customPageService: jest.Mocked<CustomPageService>;

  const createMockCustomPageService = () => ({
    getGlobalList: jest.fn(),
    deleteGlobalById: jest.fn(),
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
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SuperManagerCustomPageController],
      providers: [
        {
          provide: CustomPageService,
          useValue: createMockCustomPageService(),
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: createMockRedis(),
        },
        SuperAdminGuard,
      ],
    }).compile();

    controller = module.get<SuperManagerCustomPageController>(
      SuperManagerCustomPageController,
    );
    customPageService = module.get(CustomPageService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return paginated global custom pages', async () => {
    const query = { page: 2, pageSize: 5, keyword: 'home' };
    const listResult = {
      list: [
        {
          id: '1',
          pageName: 'home page',
          status: 'draft',
        },
      ],
      total: 1,
    };
    customPageService.getGlobalList.mockResolvedValue(listResult as any);

    const result = await controller.getGlobalCustomPageList(query);

    expect(customPageService.getGlobalList).toHaveBeenCalledWith(query);
    expect(result).toEqual(portResult.success('', listResult));
  });

  it('should delete custom page by id for super admin', async () => {
    const id = 'custom-page-id';
    customPageService.deleteGlobalById.mockResolvedValue(portResult.success(''));

    const result = await controller.deleteCustomPageBySuperAdmin(id);

    expect(customPageService.deleteGlobalById).toHaveBeenCalledWith(id);
    expect(result).toEqual(portResult.success(''));
  });
});
