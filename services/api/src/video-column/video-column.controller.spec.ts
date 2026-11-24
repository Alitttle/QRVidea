import { VideoColumnController } from './video-column.controller';
import { VideoColumnService } from './video-column.service';
import { ColumnFormTemplateService } from './column-form-template.service';
import { portResult } from '../common/common';

describe('VideoColumnController', () => {
  let controller: VideoColumnController;
  let service: VideoColumnService;
  beforeEach(() => {
    service = { changeVideoOrder: jest.fn(), subscribe: jest.fn() } as unknown as VideoColumnService;
    controller = new VideoColumnController(service, {} as ColumnFormTemplateService);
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
