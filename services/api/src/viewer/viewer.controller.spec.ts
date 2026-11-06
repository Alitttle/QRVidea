import { Test, TestingModule } from '@nestjs/testing';
import { ViewerController } from './viewer.controller';
import { ViewerService } from './viewer.service';
import { ViewerVideoLikeService } from './viewer-video-like.service';
import { GetViewerListDto } from './dto/get-viewer-list.dto';
import { ViewerListResponseDto } from './dto/viewer-list-response.dto';
import { GetViewerByIdDto } from './dto/get-viewer-by-id.dto';
import { ViewerResponseDto } from './dto/viewer-response.dto';
import { ViewerOAuthResponseDto } from './dto/viewer-oauth-response.dto';
import { LikeVideoDto } from './dto/like-video.dto';
import { GetLikedVideosDto } from './dto/get-liked-videos.dto';
import { portResult } from '../common/common';
import { Viewer } from './entity/viewer.entity';
import { ViewerOAuth, OAuthProvider } from './entity/viewer-oauth.entity';
import { NotFoundException } from '@nestjs/common';
import { CreateViewerDto } from './dto/create-viewer.dto';
import { RemoveViewerDto } from './dto/remove-viewer.dto';
import { RequestWithUser } from '../types/request';

describe('ViewerController', () => {
  let controller: ViewerController;
  let viewerService: jest.Mocked<ViewerService>;
  let viewerVideoLikeService: jest.Mocked<ViewerVideoLikeService>;

  const mockRequest = {
    user: {
      userid: 'test-user-id',
    },
    token: 'test-token',
  } as RequestWithUser;

  const mockViewerRequest = {
    user: {
      id: 'viewer-uuid-123',
    },
  } as any;

  beforeEach(async () => {
    const mockViewerService = {
      getViewerList: jest.fn(),
      getViewerById: jest.fn(),
      createViewer: jest.fn(),
      removeViewer: jest.fn(),
    };

    const mockViewerVideoLikeService = {
      like: jest.fn(),
      getLikedVideos: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ViewerController],
      providers: [
        {
          provide: ViewerService,
          useValue: mockViewerService,
        },
        {
          provide: ViewerVideoLikeService,
          useValue: mockViewerVideoLikeService,
        },
      ],
    }).compile();

    controller = module.get<ViewerController>(ViewerController);
    viewerService = module.get(ViewerService);
    viewerVideoLikeService = module.get(ViewerVideoLikeService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getViewerList', () => {
    const mockViewers: Viewer[] = [
      {
        id: '1',
        nickname: '张三',
        avatar: 'avatar1.jpg',
        email: 'zhangsan@example.com',
        phone: '13800138001',
        password: '',
        created_at: new Date('2024-01-01'),
        updated_at: new Date('2024-01-01'),
      } as Viewer,
      {
        id: '2',
        nickname: '李四',
        avatar: 'avatar2.jpg',
        email: 'lisi@example.com',
        phone: '13800138002',
        password: '',
        created_at: new Date('2024-01-02'),
        updated_at: new Date('2024-01-02'),
      } as Viewer,
    ];

    it('should return success response with viewer list', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      const mockResponse = new ViewerListResponseDto({
        pageSize: 20,
        page: 1,
        totalItems: 2,
        contents: mockViewers.map(viewer => ({ viewer, isBlocked: false })),
      });
      viewerService.getViewerList.mockResolvedValue(mockResponse);

      // Act
      const result = await controller.getViewerList(query, mockRequest);

      // Assert
      expect(viewerService.getViewerList).toHaveBeenCalledWith(query, mockRequest.user.userid);
      expect(result.success).toBe(true);
      expect(result.status).toBe('success');
      expect(result.statusCode).toBe(200);
      expect(result.message).toBe('获取观众列表成功');
      expect(result.data).toEqual(mockResponse);
    });

    it('should handle service error gracefully', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 1, pageSize: 20 };
      viewerService.getViewerList.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await controller.getViewerList(query, mockRequest);

      // Assert
      expect(viewerService.getViewerList).toHaveBeenCalledWith(query, mockRequest.user.userid);
      expect(result.success).toBe(false);
      expect(result.status).toBe('error');
      expect(result.statusCode).toBe(500);
      expect(result.message).toBe('获取观众列表失败');
    });

    it('should handle nickname filter', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 1, pageSize: 20, nickname: '张' };
      const mockResponse = new ViewerListResponseDto({
        pageSize: 20,
        page: 1,
        totalItems: 1,
        contents: [{ viewer: mockViewers[0], isBlocked: false }],
      });
      viewerService.getViewerList.mockResolvedValue(mockResponse);

      // Act
      const result = await controller.getViewerList(query, mockRequest);

      // Assert
      expect(viewerService.getViewerList).toHaveBeenCalledWith(query, mockRequest.user.userid);
      expect(result.success).toBe(true);
      expect(result.data?.contents).toHaveLength(1);
      expect(result.data?.contents[0].nickname).toBe('张三');
    });

    it('should handle pagination parameters', async () => {
      // Arrange
      const query: GetViewerListDto = { page: 2, pageSize: 10 };
      const mockResponse = new ViewerListResponseDto({
        pageSize: 10,
        page: 2,
        totalItems: 25,
        contents: [],
      });
      viewerService.getViewerList.mockResolvedValue(mockResponse);

      // Act
      const result = await controller.getViewerList(query, mockRequest);

      // Assert
      expect(viewerService.getViewerList).toHaveBeenCalledWith(query, mockRequest.user.userid);
      expect(result.success).toBe(true);
      expect(result.data?.page).toBe(2);
      expect(result.data?.pageSize).toBe(10);
      expect(result.data?.totalItems).toBe(25);
      expect(result.data?.totalPages).toBe(3);
    });
  });

  describe('getViewerInfo', () => {
    const mockViewer: Viewer = {
      id: 'test-viewer-id',
      nickname: '张三',
      avatar: 'avatar.jpg',
      email: 'zhangsan@example.com',
      phone: '13800138000',
      password: '',
      created_at: new Date('2024-01-01'),
      updated_at: new Date('2024-01-01'),
      oauthAccounts: [
        {
          id: 'oauth-id-1',
          viewer_id: 'test-viewer-id',
          provider: OAuthProvider.WEIXIN,
          openid: 'o6_bmjrPTlm6_2sgVt7hMZOPfL2M',
          unionid: 'o6_bmasdasdsad6_2sgVt7hMZOPfL2M',
          access_token: 'access_token_123',
          refresh_token: 'refresh_token_123',
          expires_at: new Date('2024-12-31'),
          scope: 'snsapi_userinfo',
          nickname: '微信用户',
          avatar: 'https://thirdwx.qlogo.cn/mmopen/vi_32/xxx',
          ext: { city: '北京', province: '北京' },
          created_at: new Date('2024-01-01'),
          updated_at: new Date('2024-01-01'),
          viewer: {} as Viewer,
        } as ViewerOAuth,
      ],
    } as Viewer;

    it('should return success response with viewer info', async () => {
      // Arrange
      const query: GetViewerByIdDto = { viewerId: 'test-viewer-id' };
      const mockResponse = new ViewerResponseDto(
        mockViewer,
        [],
        false,
        true, // mockViewer 有 oauthAccounts，所以 isActivated 为 true
      );
      viewerService.getViewerById.mockResolvedValue(mockResponse);

      // Act
      const result = await controller.getViewerInfo(query, mockRequest);

      // Assert
      expect(viewerService.getViewerById).toHaveBeenCalledWith(
        query.viewerId,
        mockRequest.user.userid,
      );
      expect(result.success).toBe(true);
      expect(result.status).toBe('success');
      expect(result.statusCode).toBe(200);
      expect(result.message).toBe('获取观众信息成功');
      expect(result.data).toEqual(mockResponse);
      // 验证 OAuth 信息是否正确
      expect(result.data?.oauthAccounts).toBeDefined();
      expect(result.data?.oauthAccounts).toHaveLength(1);
      expect(result.data?.oauthAccounts?.[0].provider).toBe(OAuthProvider.WEIXIN);
      expect(result.data?.oauthAccounts?.[0].openid).toBe('o6_bmjrPTlm6_2sgVt7hMZOPfL2M');
    });

    it('should handle viewer not found error', async () => {
      // Arrange
      const query: GetViewerByIdDto = { viewerId: 'non-existent-id' };
      viewerService.getViewerById.mockRejectedValue(
        new NotFoundException('观众不存在'),
      );

      // Act
      const result = await controller.getViewerInfo(query, mockRequest);

      // Assert
      expect(viewerService.getViewerById).toHaveBeenCalledWith(
        query.viewerId,
        mockRequest.user.userid,
      );
      expect(result.success).toBe(false);
      expect(result.status).toBe('fail');
      expect(result.statusCode).toBe(400);
      expect(result.message).toBe('观众不存在');
    });

    it('should handle service error gracefully', async () => {
      // Arrange
      const query: GetViewerByIdDto = { viewerId: 'test-viewer-id' };
      viewerService.getViewerById.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await controller.getViewerInfo(query, mockRequest);

      // Assert
      expect(viewerService.getViewerById).toHaveBeenCalledWith(
        query.viewerId,
        mockRequest.user.userid,
      );
      expect(result.success).toBe(false);
      expect(result.status).toBe('error');
      expect(result.statusCode).toBe(500);
      expect(result.message).toBe('获取观众信息失败');
    });

    it('should handle viewer not associated with user', async () => {
      // Arrange
      const query: GetViewerByIdDto = { viewerId: 'unauthorized-viewer-id' };
      viewerService.getViewerById.mockRejectedValue(
        new NotFoundException('观众不存在或无权访问'),
      );

      // Act
      const result = await controller.getViewerInfo(query, mockRequest);

      // Assert
      expect(viewerService.getViewerById).toHaveBeenCalledWith(
        query.viewerId,
        mockRequest.user.userid,
      );
      expect(result.success).toBe(false);
      expect(result.status).toBe('fail');
      expect(result.statusCode).toBe(400);
      expect(result.message).toBe('观众不存在');
    });
  });

  describe('likeVideo', () => {
    it('should return success and like result when video exists', async () => {
      const body: LikeVideoDto = { video_pool_id: 'video-123' };
      const mockLikeResult = {
        video_pool_id: 'video-123',
        like_count: 1,
        total_like_count: 1,
      };
      viewerVideoLikeService.like.mockResolvedValue(mockLikeResult);

      const result = await controller.likeVideo(body, mockViewerRequest);

      expect(viewerVideoLikeService.like).toHaveBeenCalledWith(
        mockViewerRequest.user.id,
        body.video_pool_id,
        1,
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('点赞成功');
      expect(result.data).toEqual(mockLikeResult);
    });

    it('should return fail when video not found', async () => {
      const body: LikeVideoDto = { video_pool_id: 'non-existent' };
      viewerVideoLikeService.like.mockRejectedValue(
        new NotFoundException('视频不存在'),
      );

      const result = await controller.likeVideo(body, mockViewerRequest);

      expect(viewerVideoLikeService.like).toHaveBeenCalledWith(
        mockViewerRequest.user.id,
        body.video_pool_id,
        1,
      );
      expect(result.success).toBe(false);
      expect(result.message).toBe('视频不存在');
    });

    it('should pass body.count to service when provided', async () => {
      const body: LikeVideoDto = { video_pool_id: 'video-123', count: 5 };
      const mockLikeResult = {
        video_pool_id: 'video-123',
        like_count: 5,
        total_like_count: 5,
      };
      viewerVideoLikeService.like.mockResolvedValue(mockLikeResult);

      const result = await controller.likeVideo(body, mockViewerRequest);

      expect(viewerVideoLikeService.like).toHaveBeenCalledWith(
        mockViewerRequest.user.id,
        body.video_pool_id,
        5,
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockLikeResult);
    });

    it('should rethrow non-NotFoundException', async () => {
      const body: LikeVideoDto = { video_pool_id: 'video-123' };
      viewerVideoLikeService.like.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.likeVideo(body, mockViewerRequest),
      ).rejects.toThrow('DB error');
    });
  });

  describe('getLikedVideos', () => {
    it('should return success with liked videos list', async () => {
      const query: GetLikedVideosDto = { page: 1, pageSize: 10 };
      const mockResult = {
        list: [
          {
            video_pool_id: 'v1',
            title: '视频1',
            like_count: 2,
            updated_at: new Date(),
          },
        ],
        total: 1,
        page: 1,
        pageSize: 10,
      };
      viewerVideoLikeService.getLikedVideos.mockResolvedValue(mockResult);

      const result = await controller.getLikedVideos(query, mockViewerRequest);

      expect(viewerVideoLikeService.getLikedVideos).toHaveBeenCalledWith(
        mockViewerRequest.user.id,
        1,
        10,
      );
      expect(result.success).toBe(true);
      expect(result.message).toBe('获取点赞视频列表成功');
      expect(result.data).toEqual(mockResult);
    });

    it('should return error on service failure', async () => {
      const query: GetLikedVideosDto = { page: 1, pageSize: 10 };
      viewerVideoLikeService.getLikedVideos.mockRejectedValue(
        new Error('Database error'),
      );

      const result = await controller.getLikedVideos(query, mockViewerRequest);

      expect(result.success).toBe(false);
      expect(result.message).toBe('获取点赞视频列表失败');
    });
  });

  describe('createViewer', () => {
    it('should call createViewer with phone only', async () => {
      const body: CreateViewerDto = { phone: '13800138000' };
      const mockResponse = portResult.success('添加用户成功', {
        id: 'viewer-1',
      } as Viewer);
      viewerService.createViewer.mockResolvedValue(mockResponse);

      const result = await controller.createViewer(body, mockRequest);

      expect(viewerService.createViewer).toHaveBeenCalledWith(
        body,
        mockRequest.user.userid,
      );
      expect(result).toEqual(mockResponse);
    });
  });

  describe('removeViewer', () => {
    it('should call removeViewer with viewerId', async () => {
      const body: RemoveViewerDto = { viewerId: 'viewer-1' };
      const mockResponse = portResult.success('移除用户成功', null);
      viewerService.removeViewer.mockResolvedValue(mockResponse);

      const result = await controller.removeViewer(body, mockRequest);

      expect(viewerService.removeViewer).toHaveBeenCalledWith(
        body.viewerId,
        mockRequest.user.userid,
      );
      expect(result).toEqual(mockResponse);
    });
  });
});
