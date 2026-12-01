import { request } from '@/request/index';
import { toPublicImageUrl } from '@/tools/common';
import { i18n } from '@/intl/i18n';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import type { PageData, serviceList } from '@/types';
import type {
  SecureVideoItem,
  SecureVideoParams,
  UploadCredential,
  UploadVideoDto,
  UploadVideoSuccessDto,
  UploadVideoFailDto,
  CancelUploadDto,
  UploadHeartBeatDto,
  GetVideoListDto,
  GetVideoListRes,
  DeleteVideoDto,
  SaveVideoConfigDto,
  GetVideoListItem,
  EditPoolFImageDto,
  SaveVideoBasicSettingsDto,
  SharePageFoolterSettingResult,
  UpdateSharePageFooterDto,
  getHostSettingResult,
  UpdateHostSettingResult,
  RestoreVideoDto,
  DeleteVideosPermanentDto,
  ReviewVideoDto,
  ReviewVideoResult
} from '@/types/secure-video';
import { ApiResult } from './type';

/**
 * 获取视频信息
 * @param params
 * @returns
 */
export const getSecureVideoInfoApi = async (
  params: SecureVideoParams & PageData
) => {
  return await request.get<
    serviceList<SecureVideoItem>,
    SecureVideoParams & PageData
  >('/v3/video/list', { ...params });
};

/**
 * 获取OSS凭证
 * @returns
 */
export const getOssCredentialApi = async () => {
  return await request.get<UploadCredential, undefined>(
    '/cos/get-upload-credential',
    undefined
  );
};

/**
 * 上传视频
 * @param data
 * @returns
 */
export const uploadVideoApi = async (data: UploadVideoDto) => {
  return await request.post<(string | null)[], UploadVideoDto>(
    '/video/upload',
    data
  );
};

/**
 * 上传视频成功
 * @param data
 * @returns
 */
export const uploadVideoSuccessApi = async (data: UploadVideoSuccessDto) => {
  return await request.post<null, UploadVideoSuccessDto>(
    '/video/upload-success',
    data
  );
};

/**
 * 上传视频失败
 * @param data
 * @returns
 */
export const uploadVideoFailApi = async (data: UploadVideoFailDto) => {
  return await request.post<null, UploadVideoFailDto>(
    '/video/upload-fail',
    data
  );
};

/**
 * 取消上传
 * @param data
 * @returns
 */
export const cancelUploadApi = async (data: CancelUploadDto) => {
  return await request.post<null, CancelUploadDto>(
    '/video/cancel-upload',
    data
  );
};

/**
 * 上传心跳
 * @param data
 * @returns
 */
export const uploadHeartBeatApi = async (data: UploadHeartBeatDto) => {
  return await request.post<null, UploadHeartBeatDto>(
    '/video/upload-heartbeat',
    data
  );
};

/**
 * 获取视频列表
 */
export const getVideoListApi = async (
  params: GetVideoListDto,
  options?: { suppressErrorToast?: boolean }
) => {
  return await request.get<GetVideoListRes, GetVideoListDto>(
    '/video/get-video-list',
    params,
    options
  );
};

/**
 * 删除视频
 */
export const deleteVideoApi = async (data: DeleteVideoDto) => {
  return await request.post<null, DeleteVideoDto>('/video/delete-video', data);
};

/**
 * 恢复视频
 */
export const restoreVideoApi = async (data: RestoreVideoDto) => {
  return await request.post<null, RestoreVideoDto>(
    '/video/recover-video',
    data
  );
};

/** 回收站彻底删除视频 */
export const deleteVideosPermanentApi = async (
  data: DeleteVideosPermanentDto
) => {
  return await request.post<null, DeleteVideosPermanentDto>(
    '/video/delete_videos',
    data
  );
};

/**
 * 保存视频配置
 */
export const saveVideoConfigApi = async (data: SaveVideoConfigDto) => {
  return await request.post<null, SaveVideoConfigDto>(
    '/video/save-video-config',
    data
  );
};

// 修改视频播放设置
export const savePlayProfileApi = async (data: {
  vid: string;
  definition: string;
}) => {
  return await request.post('/video/save-play-profile', data);
};

/**
 * 上传图片接口
 * 只支持jpeg、jpg、png
 * @param {object} payload The payload from ImageUpload component.
 * @param {File} payload.image The image file.
 * @param {object} payload.data Additional data.
 * @returns {Promise<string>}
 */
export async function uploadImageApi({
  image,
  data
}: {
  image: File;
  data: Record<string, any>;
}) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
  if (!allowedTypes.includes(image.type)) {
    throw new Error('只支持jpeg、jpg、png格式的图片');
  }
  if (data?.imgType === 'watermark' && image.type !== 'image/png') {
    const msg = i18n.t('global_video_setting.toast_watermark_png_only');
    Toast.error(msg);
    throw new Error(msg);
  }

  const uploadData = {
    file: image,
    format: image.type.split('/')[1],
    ...data
  };

  const result = await request.post<{ url: string }, typeof uploadData>(
    '/video/cover-upload',
    uploadData,
    {
      requestType: 'form' as any,
      useFormData: true
    }
  );

  return toPublicImageUrl(result.url).split('?')[0];
}

export const getVideoInfoApi = async (vid: string) => {
  // 请求后端接口
  const videoInfo = await request.get<GetVideoListItem, { vid: string }>(
    '/video/get-video-info',
    { vid }
  );
  // 拼接外部js地址
  // const jsUrl = `https://player.polyv.net/secure/${vid}_${vid[0]}.js`;
  // 用原生fetch请求外部js，不带header
  // const secureJs = await fetch(jsUrl).then(res => res.json());
  // 返回合并结果
  return { videoInfo };
};

export const checkChangeVideoApi = async (vid: string) => {
  return await request.get<ApiResult<null>, { vid: string }>(
    '/video/check-change-video',
    { vid }
  );
};

// editpool_fimage
export const editPoolFImageApi = async (data: EditPoolFImageDto) => {
  return await request.post<null, EditPoolFImageDto>(
    '/video/editpool_fimage',
    data
  );
};

/** 审核视频：通过后发布，不通过时记录原因 */
export const reviewVideoApi = async (data: ReviewVideoDto) => {
  return await request.post<ReviewVideoResult, ReviewVideoDto>(
    '/video/review',
    data
  );
};

export const getVideoReviewHistoryApi = async (videoPoolId: string) => {
  return await request.get<
    {
      videoPoolId: string;
      status: number;
      history: Array<{
        action: 'approve' | 'reject';
        statusBefore: number | null;
        statusAfter: number;
        reason: string | null;
        reviewerName: string | null;
        createdAt: string | number | null;
      }>;
    },
    undefined
  >(`/video/review-history/${encodeURIComponent(videoPoolId)}`, undefined);
};

export const test = async () => {
  return await request.get('/secure/uploadvideo_v2/space-check', {
    size: 4017202
  });
};

/** 保存视频基本设置 */
export const saveVideoBasicSettingsApi = async (
  data: SaveVideoBasicSettingsDto
) => {
  return await request.post<null, SaveVideoBasicSettingsDto>(
    '/video/modify-video-base',
    data
  );
};

/** 获取页脚设置 */
export const getSharePageFoolterSettingApi = async () => {
  return await request.get<SharePageFoolterSettingResult, undefined>(
    '/video/get-share-page-foolter',
    undefined
  );
};

/** 更新页脚设置 */
export const updateSharePageFooterApi = async (
  body: UpdateSharePageFooterDto
) => {
  return await request.post<null, UpdateSharePageFooterDto>(
    '/video/share-page/update',
    body
  );
};

/** 获取域名设置 */
export const getHostSettingApi = async () => {
  return await request.get<getHostSettingResult, undefined>(
    '/video/get-host-setting',
    undefined
  );
};

/** 更新域名设置 */
export const updateHostSettingApi = async (body: UpdateHostSettingResult) => {
  return await request.post<null, UpdateHostSettingResult>(
    '/video/secure/setting/host_setting_save',
    body
  );
};

// 获取视频设置（全局设置页）
export const getGlobalVideoSettingApi = async () => {
  return await request.get<any, undefined>(
    '/video/secure/setting/video',
    undefined
  );
};

// 保存视频设置（全局设置页）
export const saveGlobalVideoSettingApi = async (body: Record<string, any>) => {
  return await request.post<any, Record<string, any>>(
    '/video/secure/setting/video',
    body
  );
};
