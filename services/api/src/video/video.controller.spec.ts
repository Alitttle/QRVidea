import { Test, TestingModule } from '@nestjs/testing';
import { VideoController } from './video.controller';
import { VideoService } from './video.service';
import { SharePageFooterService } from './share-page-footer.service';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { Request } from 'express';
import { RequestWithUser } from '../types/request';
import { portResult } from '../common/common';
import {
  UploadVideoDto,
  UploadVideoSuccessDto,
  UploadVideoFailDto,
  UploadHeartBeatDto,
} from './dto/video.dto';

describe('VideoController', () => {
  let controller: VideoController;
  let videoService: jest.Mocked<VideoService>;

  beforeEach(async () => {
    const mockVideoService = {
      uploadVideo: jest.fn(),
      uploadVideoSuccess: jest.fn(),
      uploadVideoFail: jest.fn(),
      uploadHeartBeat: jest.fn(),
      getVideoList: jest.fn(),
      getDeletedVideoList: jest.fn(),
      cancelUpload: jest.fn(),
      getReviewHistory: jest.fn(),
      getSharePageFoolterSetting: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VideoController],
      providers: [
        {
          provide: VideoService,
          useValue: mockVideoService,
        },
        {
          provide: SharePageFooterService,
          useValue: {
            resolveForWatch: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(ManageAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<VideoController>(VideoController);
    videoService = module.get(VideoService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadVideo', () => {
    it('should extract IP from cdn-src-ip header', async () => {
      const mockRequest = {
        headers: { 'cdn-src-ip': '203.0.113.1' },
        socket: { remoteAddress: '127.0.0.1' },
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadVideoDto = {
        videos: [{ title: 'Test Video', filename: 'file.mp4', size: 100 }],
      };
      const expectedResult = portResult.success('', 'success');

      videoService.uploadVideo.mockResolvedValue(expectedResult);

      const result = await controller.uploadVideo(mockRequest, mockBody);
      expect(videoService.uploadVideo).toHaveBeenCalledWith({
        user: { userid: 'test-user' },
        body: mockBody,
        ip: '203.0.113.1',
      });
      expect(result).toEqual(expectedResult);
    });

    it('should extract IP from x-forwarded-for header when cdn-src-ip not available', async () => {
      const mockRequest = {
        headers: { 'x-forwarded-for': '192.168.1.1' },
        socket: { remoteAddress: '127.0.0.1' },
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadVideoDto = {
        videos: [{ title: 'Test Video', filename: 'file.mp4', size: 100 }],
      };
      const expectedResult = portResult.success('', 'success');

      videoService.uploadVideo.mockResolvedValue(expectedResult);
      await controller.uploadVideo(mockRequest, mockBody);
      expect(videoService.uploadVideo).toHaveBeenCalledWith({
        user: { userid: 'test-user' },
        body: mockBody,
        ip: '192.168.1.1',
      });
    });

    it('should use socket remoteAddress when no forwarded headers', async () => {
      const mockRequest = {
        headers: {},
        socket: { remoteAddress: '10.0.0.1' },
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadVideoDto = {
        videos: [{ title: 'Test Video', filename: 'file.mp4', size: 100 }],
      };
      const expectedResult = portResult.success('', 'success');

      videoService.uploadVideo.mockResolvedValue(expectedResult);
      await controller.uploadVideo(mockRequest, mockBody);
      expect(videoService.uploadVideo).toHaveBeenCalledWith({
        user: { userid: 'test-user' },
        body: mockBody,
        ip: '10.0.0.1',
      });
    });

    it('should handle array IP addresses', async () => {
      const mockRequest = {
        headers: { 'x-forwarded-for': ['192.168.1.1', '10.0.0.1'] },
        socket: { remoteAddress: '127.0.0.1' },
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadVideoDto = {
        videos: [{ title: 'Test Video', filename: 'file.mp4', size: 100 }],
      };
      const expectedResult = portResult.success('', 'success');

      videoService.uploadVideo.mockResolvedValue(expectedResult);
      await controller.uploadVideo(mockRequest, mockBody);
      expect(videoService.uploadVideo).toHaveBeenCalledWith({
        user: {  userid: 'test-user' },
        body: mockBody,
        ip: '192.168.1.1',
      });
    });
  });

  describe('uploadVideoSuccess', () => {
    it('should call videoService.uploadVideoSuccess', async () => {
      const mockRequest = {
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadVideoSuccessDto = {
        videoPoolId: 'video123',
        videoUrl: 'video-url',
      };
      const expectedResult = portResult.success(
        '',
        'video uploaded successfully',
      );

      videoService.uploadVideoSuccess.mockResolvedValue(expectedResult);
      const result = await controller.uploadVideoSuccess(mockBody, mockRequest);
      expect(videoService.uploadVideoSuccess).toHaveBeenCalledWith(
        'test-user',
        mockBody,
      );
      expect(result).toEqual(expectedResult);
    });
  });

  describe('uploadVideoFail', () => {
    it('should call videoService.uploadVideoFail', async () => {
      const mockRequest = {
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadVideoFailDto = { videoPoolId: 'video123' };
      const expectedResult = portResult.success('', 'video failure recorded');

      videoService.uploadVideoFail.mockResolvedValue(expectedResult);
      const result = await controller.uploadVideoFail(mockBody, mockRequest);
      expect(videoService.uploadVideoFail).toHaveBeenCalledWith(
        'test-user',
        mockBody,
      );
      expect(result).toEqual(expectedResult);
    });
  });

  describe('uploadHeartBeat', () => {
    it('should call videoService.uploadHeartBeat', async () => {
      const mockRequest = {
        user: { userid: 'test-user' },
      } as unknown as RequestWithUser;
      const mockBody: UploadHeartBeatDto = {
        videos: [{ videoPoolId: 'video123' }],
      };
      const expectedResult = portResult.success('', 'heartbeat received');

      videoService.uploadHeartBeat.mockResolvedValue(expectedResult);
      const result = await controller.uploadHeartBeat(mockRequest, mockBody);
      expect(videoService.uploadHeartBeat).toHaveBeenCalledWith(
        'test-user',
        mockBody,
      );
      expect(result).toEqual(expectedResult);
    });
  });

  describe('current video operations (legacy outline endpoints are retired)', () => {
    it('cancels uploads for the authenticated user', async () => {
      const req = { user: { userid: 'owner' } } as RequestWithUser;
      const body = { videoPoolIds: ['v1'] };
      const expected = portResult.success('');
      videoService.cancelUpload.mockResolvedValue(expected);
      expect(await controller.cancelUpload(req, body as any)).toBe(expected);
      expect(videoService.cancelUpload).toHaveBeenCalledWith('owner', body);
    });

    it('forwards review-history queries with owner and child account scope', async () => {
      const expected = portResult.success('', []);
      videoService.getReviewHistory.mockResolvedValue(expected);
      expect(await controller.getReviewHistory({ user: { ccUserId: 'owner', childuserid: 'child' } } as RequestWithUser, 'v1')).toBe(expected);
      expect(videoService.getReviewHistory).toHaveBeenCalledWith('owner', 'v1', 'child');
    });

    it('resolves the public watch footer without a management login', async () => {
      const footer = { brandName: 'QRVidea' };
      const service = controller['sharePageFooterService'];
      (service.resolveForWatch as jest.Mock).mockResolvedValue(footer);
      expect(await controller.getSharePageFooterForWatch('owner')).toEqual(portResult.success('', footer));
      expect(service.resolveForWatch).toHaveBeenCalledWith('owner');
      expect(Reflect.getMetadata('__guards__', VideoController.prototype.getSharePageFooterForWatch)).toBeUndefined();
    });

    it('reads the management footer settings for the authenticated user', async () => {
      const expected = portResult.success('', {});
      videoService.getSharePageFoolterSetting.mockResolvedValue(expected);
      expect(await controller.getSharePageFoolterSetting({ user: { userid: 'owner' } } as RequestWithUser)).toBe(expected);
      expect(videoService.getSharePageFoolterSetting).toHaveBeenCalledWith('owner');
    });
  });

  describe('getVideoList', () => {
    it('passes childuserid so own-video scope can be applied', async () => {
      const query = { page: 1, size: 20 };
      videoService.getVideoList.mockResolvedValue(
        portResult.success('', { total: 0, list: [] }),
      );

      await controller.getVideoList(
        {
          user: { ccUserId: 'u1', childuserid: 'c1' },
        } as RequestWithUser,
        query as any,
      );

      expect(videoService.getVideoList).toHaveBeenCalledWith(
        'u1',
        query,
        'c1',
      );
    });
  });

  describe('getDeletedVideoList', () => {
    it('passes childuserid so own-video scope can be applied', async () => {
      const query = { page: 1, size: 20 };
      videoService.getDeletedVideoList.mockResolvedValue(
        portResult.success('', { total: 0, list: [] }),
      );

      await controller.getDeletedVideoList(
        {
          user: { ccUserId: 'u1', childuserid: 'c1' },
        } as RequestWithUser,
        query as any,
      );

      expect(videoService.getDeletedVideoList).toHaveBeenCalledWith(
        'u1',
        query,
        'c1',
      );
    });
  });
});
