import { request } from '@/request';
import { resolveApiHost } from '@/utils/vod-private-runtime';
import { TOKEN_KEY } from '@/utils/const';
import type { FormSetting } from '@/types/column-form-template';
import type { ColumnAntiRecordConfig } from '@/tools/column-anti-record';

export type AccessTypeString = 'free' | 'password' | 'premission';

export interface AccessPermissionSettingDto {
  type: 'phone' | 'tag' | 'viewer_id';
  value: string;
  vtag?: { name: string };
  viewerInfo?: {
    nickname: string;
    phone: string;
    avatar: string;
    realName?: string;
  };
}

export interface VideoColumnItem {
  columnId: string;
  columnName: string;
  columnIntro: string;
  columnUrl: string;
  columnDesc: string;
  publishChannel: string;
  shelfStatus: number;
  shelfAt: string | null;
  accessType: AccessTypeString;
  accessPassword?: string;
  accessPermissions?: AccessPermissionSettingDto[];
  created_at: string;
  updated_at: string;
  coverUrl?: string;
  updateCount?: number;
  viewCount: number; // 浏览总数
  viewerCount: number; // 浏览总人数 (去重后的观众数)
  subscriptionCount: number; // 订阅量
  videoCount: number; // 视频数量
  rid: string; // 8位字符串id
  appearanceStyle?: string; // 外观风格：white/deepBlue/red/gold/whiteSlide，服务端已归一
  /** 专栏级防录屏配置（PQYO-22908 需求3）：管理端详情回显完整对象；NULL/未配置为 null */
  antiRecord?: ColumnAntiRecordConfig | null;
  formNeedReview: 0 | 1; // 0-否 1-是
  formShowBeforeSubscribe: 0 | 1; // 0-订阅后 1-订阅前
  formTemplate?: {
    id: number;
    name: string;
  };
}

export interface GetVideoColumnListParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
}

export interface GetVideoColumnListResponse {
  list: VideoColumnItem[];
  total: number;
  page: number;
  pageSize: number;
}

// 分页获取专栏列表
export const getVideoColumnListApi = async (
  params: GetVideoColumnListParams
): Promise<GetVideoColumnListResponse> => {
  const api = request as any;
  return (await api.get(
    '/video-column/list',
    params
  )) as GetVideoColumnListResponse;
};

export interface CreateVideoColumnParams {
  columnName: string;
  columnIntro?: string;
  coverUrl?: string;
  columnDesc?: string;
  publishChannel?: string;
  shelfStatus?: number;
  shelfAt?: string | null;
  accessType: AccessTypeString;
  accessPassword?: string;
  appearanceStyle?: string;
  /** 专栏级防录屏配置（§2.2 契约）；缺省 = 不配置（默认关闭，D5） */
  antiRecord?: ColumnAntiRecordConfig;
  accessPermissions?: AccessPermissionSettingDto[];
  formSetting?: FormSetting;
}

export const createVideoColumnApi = async (
  data: CreateVideoColumnParams
): Promise<any> => {
  const api = request as any;
  return await api.post('/video-column/create', data);
};

export interface UpdateVideoColumnParams {
  columnName?: string;
  columnIntro?: string;
  coverUrl?: string;
  columnDesc?: string;
  publishChannel?: string;
  shelfStatus?: number;
  shelfAt?: string | null;
  accessType?: AccessTypeString;
  accessPassword?: string;
  appearanceStyle?: string;
  /** 专栏级防录屏配置（§2.2 契约）；缺省 = 不改动，显式 {enabled:false} = 关闭 */
  antiRecord?: ColumnAntiRecordConfig;
  accessPermissions?: AccessPermissionSettingDto[];
  formSetting?: FormSetting;
}

export const updateVideoColumnApi = async (
  id: string,
  data: UpdateVideoColumnParams
): Promise<any> => {
  const api = request as any;
  return await api.post(`/video-column/${id}/update`, data);
};

// 获取专栏详情
export const getVideoColumnDetailApi = async (
  id: string
): Promise<VideoColumnItem> => {
  const api = request as any;
  return (await api.get(`/video-column/${id}`)) as VideoColumnItem;
};

// 专栏统计信息
export interface VideoColumnStatistics {
  viewCount: number;
  viewerCount: number;
  subscriptionCount: number;
  formRecordCount: number;
}

export const getVideoColumnStatisticsApi = async (
  id: string
): Promise<VideoColumnStatistics> => {
  const api = request as any;
  const res = await api.get(`/video-column/${id}/statistics`);
  return res.data || res; // Handle potential data wrapper
};

// 专栏视频列表（含浏览数）
export interface VideoColumnVideoItem {
  videoPoolId: string;
  title: string;
  describ: string;
  coverImage: string;
  coverImageBig?: string;
  duration: number;
  durationFormatted: string;
  playCount: number;
  status: number;
  viewCount: number;
  viewerCount: number;
  updateTime?: string;
  order: number;
}

export interface GetVideoColumnVideosParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
}

export interface GetVideoColumnVideosResponse {
  list: VideoColumnVideoItem[];
  total: number;
  page: number;
  pageSize: number;
}

export const getVideoColumnVideosApi = async (
  id: string,
  params: GetVideoColumnVideosParams
): Promise<GetVideoColumnVideosResponse> => {
  const api = request as any;
  const res = await api.get(
    `/video-column/${id}/videos-with-viewer-count`,
    params
  );
  return res.data || res;
};

// 专栏订阅观众信息
export interface VideoColumnViewerItem {
  avatar: string;
  nickname: string;
  realName?: string;
  wechatOpenId: string;
  phone?: string;
  email?: string;
  subscribeAt: string;
  videoCount: number;
  totalWatchDuration?: number;
  viewerId: string;
}

export interface GetVideoColumnViewersParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
}

export interface GetVideoColumnViewersResponse {
  list: VideoColumnViewerItem[];
  total: number;
  page: number;
  pageSize: number;
}

export const getVideoColumnViewersApi = async (
  id: string,
  params: GetVideoColumnViewersParams
): Promise<GetVideoColumnViewersResponse> => {
  const api = request as any;
  const res = await api.get(`/video-column/${id}/subscribed-viewers`, params);
  return res.data || res;
};

// 彻底删除专栏
export const deleteVideoColumnApi = async (
  id: string | number
): Promise<any> => {
  const api = request as any;
  return await api.post(`/video-column/${id}/delete`);
};

// 添加视频到专栏
export interface AddVideosToColumnParams {
  columnId: string;
  vids: string[]; // 视频ID数组
}

export const addVideosToColumnApi = async (
  data: AddVideosToColumnParams
): Promise<any> => {
  const api = request as any;
  return await api.post(`/video-column/${data.columnId}/add-videos`, {
    vids: data.vids // 直接传递字符串数组
  });
};

// 移除专栏中的视频
export interface RemoveVideosFromColumnParams {
  vids: string[]; // 视频ID数组
}

export const removeVideosFromColumnApi = async (
  columnId: string | number,
  data: RemoveVideosFromColumnParams
): Promise<any> => {
  const api = request as any;
  return await api.post(`/video-column/${columnId}/remove-videos`, {
    vids: data.vids
  });
};

export interface ChangeVideoOrderParams {
  currentIndex: number;
  newIndex: number;
}

// 调整专栏内单个视频的排序
export const changeVideoOrderApi = async (
  columnId: string | number,
  data: ChangeVideoOrderParams
): Promise<any> => {
  const api = request as any;
  return await api.post(`/video-column/${columnId}/change-video-order`, {
    currentIndex: data.currentIndex,
    newIndex: data.newIndex
  });
};

// ==================== 专栏学习资料（PQYO-23574） ====================

/** 专栏学习资料项（管理端结构，含失效标记） */
export interface ColumnLearningMaterialItem {
  materialId: string;
  title: string;
  originalFilename: string;
  fileSize: number;
  fileUrl: string;
  sortOrder: number;
  /** 素材已软删/丢失：后台置灰不可下载，仍可删除该行 */
  invalid: boolean;
}

export interface ColumnLearningMaterialsData {
  enabled: boolean;
  list: ColumnLearningMaterialItem[];
}

// 读取专栏学习资料（含展示开关）
export const getColumnLearningMaterialsApi = async (
  id: string | number
): Promise<ColumnLearningMaterialsData> => {
  const api = request as any;
  const res = await api.get(`/video-column/${id}/learning-materials`);
  return (res.data || res) as ColumnLearningMaterialsData;
};

// 全量替换专栏学习资料（数组顺序即展示顺序）
export const saveColumnLearningMaterialsApi = async (
  id: string | number,
  materialIds: string[]
): Promise<ColumnLearningMaterialsData> => {
  const api = request as any;
  const res = await api.post(`/video-column/${id}/learning-materials`, {
    materialIds
  });
  return (res.data || res) as ColumnLearningMaterialsData;
};

// 设置专栏学习资料展示开关
export const setColumnLearningMaterialEnabledApi = async (
  id: string | number,
  enabled: boolean
): Promise<{ enabled: boolean }> => {
  const api = request as any;
  const res = await api.post(`/video-column/${id}/learning-material-enabled`, {
    enabled
  });
  return (res.data || res) as { enabled: boolean };
};

export interface BatchShelfVideoColumnParams {
  ids: (string | number)[];
  shelfStatus: number; // 1: 上架, 0: 下架
}

// 批量上下架专栏
export const batchShelfVideoColumnApi = async (
  data: BatchShelfVideoColumnParams
): Promise<any> => {
  const api = request as any;
  return await api.post('/video-column/batch-shelf', data);
};

// 导入白名单
export const importWhitelistApi = async (file: File): Promise<any> => {
  const api = request as any;
  return await api.post(
    '/whitelist/import',
    { file },
    {
      // 设置 requestType 为 'form'，让 PolyvRequest 自动处理 FormData
      requestType: 'form' as any,
      // 强制使用 FormData
      useFormData: true,
      // F2：导入预检需分批调严禁词接口，大文件耗时可超默认 10s，单独放宽到 60s
      timeout: 60000
    }
  );
};

// 下载失败数据
export const downloadFailedDataApi = async (
  downloadId: string
): Promise<Blob> => {
  const token = localStorage.getItem(TOKEN_KEY);
  const baseUrl = resolveApiHost();
  const url = `${baseUrl}/whitelist/download-failed/${downloadId}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      [TOKEN_KEY]: token || ''
    },
    credentials: 'include'
  });

  if (!response.ok) {
    throw new Error('下载失败');
  }

  return await response.blob();
};
