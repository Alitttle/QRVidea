import { resolveApiHost } from '@/utils/vod-private-runtime';
import type { ContentType } from '@/apis/content';
import {
  clearSuperAdminSession,
  getSuperAdminToken,
  persistSuperAdminSession
} from '@/utils/super-admin-auth';

export type SuperVideoReviewFilter =
  | 'pending'
  | 'reviewing'
  | 'approved'
  | 'rejected'
  | 'forbidden'
  | 'all';

export type SuperVideoReviewItem = {
  videoPoolId: string;
  userid: string;
  accountName: string;
  uploader: string;
  title: string;
  status: number;
  submittedAt: number | null;
  lastModifiedAt: number | null;
  reviewedAt: number | null;
  reviewAction: 'approve' | 'reject' | null;
  reviewReason: string | null;
  duration: string;
  size: number;
  coverUrl: string;
  playbackUrl: string;
  watchUrl?: string;
  moderation?: { state: string; reason?: string; taskId?: string; updatedAt?: number };
};

export type SuperVideoReviewHistoryItem = {
  action: 'approve' | 'reject';
  statusBefore: number | null;
  statusAfter: number;
  reason: string | null;
  reviewerName: string | null;
  createdAt: string | number | null;
};

export type SuperVideoReviewList = {
  page: number;
  pageSize: number;
  total: number;
  counts: Record<SuperVideoReviewFilter, number>;
  list: SuperVideoReviewItem[];
};

export type SuperContentReviewItem = {
  id: string;
  type: ContentType;
  name: string;
  accountId: string;
  accountName: string;
  accountType: 'registered' | 'trial' | null;
  size: number;
  url: string | null;
  createdAt: number;
};

export function getSuperContentReviewListApi(query: {
  page: number;
  pageSize: number;
  keyword?: string;
  type?: ContentType;
}) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize)
  });
  if (query.keyword) params.set('keyword', query.keyword);
  if (query.type) params.set('type', query.type);
  return requestSuperAdmin<{
    list: SuperContentReviewItem[];
    total: number;
  }>(`/super-manager/content-review/list?${params.toString()}`);
}

export type PlatformAccountItem = {
  userid: string;
  company: string | null;
  owner: string | null;
  planName: string | null;
  storageUsed: number;
  storageLimit: number | null;
  storageUsagePercent: number | null;
  trafficUsed: number;
  trafficLimit: number | null;
  trafficUsagePercent: number | null;
  daysUntilExpire: number | null;
  isExpired: boolean;
  columnCount: number;
  customPageCount: number;
  videoCount: number;
  health: string;
  advice: string;
  isInternal: boolean;
};

export type PlatformAccountList = {
  page: number;
  pageSize: number;
  total: number;
  list: PlatformAccountItem[];
};

export type PlatformViewerItem = {
  id: string;
  nickname: string;
  avatar: string;
  email: string;
  phone: string;
  realName: string;
  created_at: string;
  updated_at: string;
  tags: Array<{ id: string; name: string }>;
  isBlocked: boolean;
  isActivated: boolean;
};

export type PlatformViewerList = {
  contents: PlatformViewerItem[];
  pageSize: number;
  page: number;
  totalItems: number;
  totalPages: number;
};

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  auth?: boolean;
};

function apiUrl(path: string): string {
  const host = resolveApiHost();
  if (!host) throw new Error('API 地址未配置');
  return `${host.replace(/\/+$/, '')}${path}`;
}

async function requestSuperAdmin<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const token = getSuperAdminToken();
  if (options.auth !== false && !token) {
    throw new Error('超管登录已过期，请重新登录');
  }
  const response = await fetch(apiUrl(path), {
    method: options.method || 'GET',
    headers: {
      ...(options.body === undefined
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...(token ? { 'x-auth-token': token } : {})
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        statusCode?: number;
        message?: string;
        msg?: string;
        data?: unknown;
      }
    | null;
  if (
    !response.ok ||
    payload?.success === false ||
    (payload?.statusCode !== undefined &&
      ![0, 200].includes(payload.statusCode))
  ) {
    if (response.status === 401) {
      clearSuperAdminSession();
    }
    throw new Error(
      payload?.message || payload?.msg || `请求失败（${response.status}）`
    );
  }
  return (payload?.data ?? payload) as T;
}

export async function loginSuperAdmin(data: {
  username: string;
  password: string;
}): Promise<void> {
  const result = await requestSuperAdmin<{ accessToken: string }>(
    '/super-manager/auth/login',
    {
      method: 'POST',
      body: data,
      auth: false
    }
  );
  if (!result?.accessToken) {
    throw new Error('超管登录未返回有效会话');
  }
  persistSuperAdminSession(result.accessToken, data.username);
}

export async function logoutSuperAdmin(): Promise<void> {
  try {
    await requestSuperAdmin('/super-manager/auth/logout', {
      method: 'POST'
    });
  } finally {
    clearSuperAdminSession();
  }
}

export function getPlatformDashboardApi() {
  return requestSuperAdmin<Record<string, any>>(
    '/super-manager/platform/dashboard'
  );
}

export function getPlatformAccountsApi(query: {
  page: number;
  pageSize: number;
  keyword?: string;
}) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize)
  });
  if (query.keyword?.trim()) params.set('keyword', query.keyword.trim());
  return requestSuperAdmin<PlatformAccountList>(
    `/super-manager/platform/accounts?${params.toString()}`
  );
}

export function getPlatformAssetsApi(userid?: string) {
  const params = new URLSearchParams();
  if (userid?.trim()) params.set('userid', userid.trim());
  const query = params.toString();
  return requestSuperAdmin<Record<string, any>>(
    `/super-manager/platform/assets${query ? `?${query}` : ''}`
  );
}

export function getPlatformPlanUsageApi(userid?: string) {
  const params = new URLSearchParams();
  if (userid?.trim()) params.set('userid', userid.trim());
  const query = params.toString();
  return requestSuperAdmin<Record<string, any>>(
    `/super-manager/platform/plan-usage${query ? `?${query}` : ''}`
  );
}

export function getPlatformHealthApi() {
  return requestSuperAdmin<Record<string, any>>(
    '/super-manager/platform/health'
  );
}

export function getPlatformRiskSignalsApi(page: number, pageSize = 20) {
  return requestSuperAdmin<Record<string, any>>(
    `/super-manager/platform/risk-signals?page=${page}&pageSize=${pageSize}`
  );
}

export function getPlatformAuditAlertsApi(page: number, pageSize = 20) {
  return requestSuperAdmin<Record<string, any>>(
    `/super-manager/platform/audit-alerts?page=${page}&pageSize=${pageSize}`
  );
}

export function updatePlatformAuditAlertStatusApi(
  id: number,
  status: string
) {
  return requestSuperAdmin(
    `/super-manager/platform/audit-alerts/${id}/status`,
    {
      method: 'PATCH',
      body: { status }
    }
  );
}

export function getPlatformColumnsApi(page = 1, pageSize = 50) {
  return requestSuperAdmin<{
    list: Array<Record<string, any>>;
    total: number;
    page: number;
    pageSize: number;
  }>(
    `/super-manager/video-column/list?page=${page}&pageSize=${pageSize}`
  );
}

export function getPlatformCustomPagesApi(page = 1, pageSize = 50) {
  return requestSuperAdmin<{
    list: Array<Record<string, any>>;
    total: number;
  }>(
    `/super-manager/custom-page/list?page=${page}&pageSize=${pageSize}`
  );
}

export function getPlatformViewersApi(query: {
  page: number;
  pageSize: number;
  nickname?: string;
  userId?: string;
}) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize)
  });
  if (query.nickname?.trim()) params.set('nickname', query.nickname.trim());
  if (query.userId?.trim()) params.set('userId', query.userId.trim());
  return requestSuperAdmin<PlatformViewerList>(
    `/super-manager/viewer/list?${params.toString()}`
  );
}

export function getSuperVideoAuditLogsApi(query: {
  page: number;
  pageSize: number;
  keyword?: string;
  action?: 'approve' | 'reject' | '';
}) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize)
  });
  if (query.keyword?.trim()) params.set('keyword', query.keyword.trim());
  if (query.action) params.set('action', query.action);
  return requestSuperAdmin<{
    page: number;
    pageSize: number;
    total: number;
    list: Array<Record<string, any>>;
  }>(`/super-manager/video-review/audit-log?${params.toString()}`);
}

export function getSuperVideoReviewListApi(query: {
  page: number;
  pageSize: number;
  status: SuperVideoReviewFilter;
  keyword?: string;
  userid?: string;
}) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
    status: query.status
  });
  if (query.keyword?.trim()) params.set('keyword', query.keyword.trim());
  if (query.userid?.trim()) params.set('userid', query.userid.trim());
  return requestSuperAdmin<SuperVideoReviewList>(
    `/super-manager/video-review/list?${params.toString()}`
  );
}

export function getSuperVideoReviewDetailApi(videoPoolId: string) {
  return requestSuperAdmin<
    SuperVideoReviewItem & {
      history: SuperVideoReviewHistoryItem[];
    }
  >(`/super-manager/video-review/${encodeURIComponent(videoPoolId)}`);
}

export function reviewSuperVideoApi(
  videoPoolId: string,
  data: {
    action: 'approve' | 'reject';
    reason?: string;
  }
) {
  return requestSuperAdmin<{
    videoPoolId: string;
    status: number;
    action: 'approve' | 'reject';
    reason: string | null;
    reviewedAt: number;
  }>(
    `/super-manager/video-review/${encodeURIComponent(videoPoolId)}/review`,
    {
      method: 'POST',
      body: data
    }
  );
}
