import { TOKEN_KEY } from '@/utils/const';
import { request } from '@/request';
import { resolveApiHost } from '@/utils/vod-private-runtime';
import {
  BatchAccessResult,
  CreateViewerParams,
  UpdateViewerParams,
  ExportViewerParams,
  GetViewerListParams,
  RemoveViewerParams,
  Viewer,
  ViewerStat,
  GetSubscribedColumnsParams,
  SubscribedColumnsResponse,
  ViewerInfoData
} from '@/types/viewer';

// 获取观众列表
export const getViewerListApi = async (params: GetViewerListParams) => {
  return await request.get<
    { contents: Viewer[]; totalItems: number },
    GetViewerListParams
  >('/viewer/list', params);
};

// 获取观众统计信息
export const getViewerStatApi = async (viewerId: string) => {
  return await request.get<ViewerStat>(
    `/video-column/viewer/${viewerId}/stat`,
    {}
  );
};

// 获取观众订阅的专栏列表
export const getSubscribedColumnsApi = async (
  viewerId: string,
  params: GetSubscribedColumnsParams
) => {
  return await request.get<
    SubscribedColumnsResponse,
    GetSubscribedColumnsParams
  >(`/video-column/viewer/${viewerId}/subscribed-columns`, params);
};

// 获取观众详情信息
export const getViewerInfoApi = async (viewerId: string) => {
  return await request.get<ViewerInfoData>('/viewer/info', { viewerId });
};

// 拉黑观众
export const blockViewerApi = async (viewerIds: string[]) => {
  return await request.post<BatchAccessResult | undefined, { viewerIds: string[] }>(
    '/viewer/block',
    { viewerIds }
  );
};

// 取消拉黑观众
export const unblockViewerApi = async (viewerIds: string[]) => {
  return await request.post<BatchAccessResult | undefined, { viewerIds: string[] }>(
    '/viewer/unblock',
    { viewerIds }
  );
};

/** create 可带 realName */
export const createViewerApi = async (data: CreateViewerParams) => {
  return await request.post<Viewer, CreateViewerParams>('/viewer/create', data);
};

export const removeViewerApi = async (data: RemoveViewerParams) => {
  return await request.post<null, RemoveViewerParams>('/viewer/remove', data);
};

export const updateViewerApi = async (data: UpdateViewerParams) => {
  return await request.post<{ realName: string }, UpdateViewerParams>(
    '/viewer/update',
    data
  );
};

/** 流式导出用户列表 CSV（主账号） */
export const exportViewerListApi = async (
  params: ExportViewerParams = {}
): Promise<void> => {
  const token = localStorage.getItem(TOKEN_KEY);
  const baseUrl = resolveApiHost();
  const searchParams = new URLSearchParams();
  if (params.nickname) searchParams.set('nickname', params.nickname);
  if (params.tagIds) searchParams.set('tagIds', params.tagIds);
  const qs = searchParams.toString();
  const url = `${baseUrl}/viewer/export${qs ? `?${qs}` : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { [TOKEN_KEY]: token || '' },
    credentials: 'include'
  });
  if (!response.ok) throw new Error('导出失败');
  const blob = await response.blob();
  const contentDisposition = response.headers.get('Content-Disposition');
  let filename = 'QRVidea_usuarios.csv';
  if (contentDisposition) {
    const match = contentDisposition.match(
      /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i
    );
    const raw = match?.[1] || match?.[2];
    if (raw) filename = decodeURIComponent(raw);
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
};
