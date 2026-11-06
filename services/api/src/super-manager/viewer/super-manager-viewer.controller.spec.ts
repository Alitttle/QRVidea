jest.mock('../../common/initLogger');
jest.mock('../../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn().mockResolvedValue({
    incrementWithExpiry: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
    zscore: jest.fn(),
    del: jest.fn(),
  }),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SuperManagerViewerController } from './super-manager-viewer.controller';
import { ViewerService } from '../../viewer/viewer.service';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { ViewerListResponseDto } from '../../viewer/dto/viewer-list-response.dto';
import { GetViewerListDto } from '../../viewer/dto/get-viewer-list.dto';

describe('SuperManagerViewerController', () => {
  let controller: SuperManagerViewerController;
  let viewerService: jest.Mocked<ViewerService>;

  const createMockViewerService = () => ({
    getAllViewerListForSuperAdmin: jest.fn(),
    updateViewerPhone: jest.fn(),
  });

  const createMockRedis = () => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    expire: jest.fn(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SuperManagerViewerController],
      providers: [
        {
          provide: ViewerService,
          useValue: createMockViewerService(),
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: createMockRedis(),
        },
        SuperAdminGuard,
      ],
    }).compile();

    controller = module.get<SuperManagerViewerController>(
      SuperManagerViewerController,
    );
    viewerService = module.get(ViewerService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getViewerList', () => {
    it('should return viewer list for super admin', async () => {
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      const mockResponse = new ViewerListResponseDto({
        page: 1,
        pageSize: 20,
        totalItems: 0,
        contents: [],
      });
      viewerService.getAllViewerListForSuperAdmin.mockResolvedValue(
        mockResponse,
      );

      const result = await controller.getViewerList(query);

      expect(viewerService.getAllViewerListForSuperAdmin).toHaveBeenCalledWith(
        query,
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResponse);
    });
  });

  describe('updateViewerPhone', () => {
    it('should update viewer phone and return success', async () => {
      const viewerId = 'viewer-uuid-1';
      const dto = { phone: '13900139000' };
      viewerService.updateViewerPhone.mockResolvedValue({
        viewer: {
          id: viewerId,
          phone: '13900139000',
          nickname: '',
          avatar: '',
          email: '',
          created_at: new Date(),
          updated_at: new Date(),
        } as any,
      });

      const result = await controller.updateViewerPhone(viewerId, dto);

      expect(viewerService.updateViewerPhone).toHaveBeenCalledWith({
        viewerId,
        phone: dto.phone,
      });
      expect(result.success).toBe(true);
      expect(result.data?.viewer.id).toBe(viewerId);
      expect(result.data?.viewer.phone).toBe('13900139000');
    });

    it('should return fail when viewer not found', async () => {
      const viewerId = 'non-existent';
      const dto = { phone: '13900139000' };
      viewerService.updateViewerPhone.mockRejectedValue(
        new NotFoundException('观众不存在'),
      );

      const result = await controller.updateViewerPhone(viewerId, dto);

      expect(result.success).toBe(false);
      expect(result.message).toBe('观众不存在');
    });
  });
});
