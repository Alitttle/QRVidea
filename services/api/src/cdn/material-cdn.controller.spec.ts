import { Test, TestingModule } from '@nestjs/testing';
import { MaterialCdnController } from './material-cdn.controller';
import { MaterialCdnService } from './material-cdn.service';

const mockMaterialCdnService = {
  refreshUserDirectories: jest.fn(),
};

describe('MaterialCdnController', () => {
  let controller: MaterialCdnController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaterialCdnController],
      providers: [
        { provide: MaterialCdnService, useValue: mockMaterialCdnService },
      ],
    }).compile();

    controller = module.get<MaterialCdnController>(MaterialCdnController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('refreshUserDirs', () => {
    it('should call refreshUserDirectories and return success', async () => {
      mockMaterialCdnService.refreshUserDirectories.mockResolvedValue(undefined);
      const dto = { userIds: ['user1', 'user2'] };

      const result = await controller.refreshUserDirs(dto);

      expect(mockMaterialCdnService.refreshUserDirectories).toHaveBeenCalledWith(
        ['user1', 'user2'],
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual({ count: 2 });
      expect(result.message).toBe('已提交刷新任务');
    });

    it('should pass single userId to service', async () => {
      mockMaterialCdnService.refreshUserDirectories.mockResolvedValue(undefined);
      const dto = { userIds: ['only-user'] };

      const result = await controller.refreshUserDirs(dto);

      expect(mockMaterialCdnService.refreshUserDirectories).toHaveBeenCalledWith(
        ['only-user'],
      );
      expect(result.data).toEqual({ count: 1 });
    });
  });
});
