export interface Viewer {
  id: string;
  nickname: string;
  avatar: string;
  email: string;
  phone: string;
  realName?: string;
  gender?: string;
  tags?: string[];
  firstLoginTime?: string;
  created_at: string;
  updated_at: string;
  weixinUnionId?: string;
  weixinOpenId?: string;
  isBlocked?: boolean;
  isActivated: boolean;
}

export interface CreateViewerParams {
  phone: string;
  realName?: string;
}

export interface RemoveViewerParams {
  viewerId: string;
}

export interface BatchAccessResult {
  success: number;
  failed: number;
  failedIds: string[];
}

export interface GetViewerListParams {
  page: number;
  pageSize: number;
  nickname?: string;
  tagIds?: string;
}

export interface ViewerListResponse {
  contents: Viewer[];
  total: number;
}

export interface ViewerStat {
  watchedVideoCount: number;
  subscribedColumnCount: number;
  /** 信息采集次数 */
  formRecordCount: number;
  watchedDuration?: number; // Based on UI "累计观看总时长(分钟)"
}

export interface SubscribedColumn {
  columnId: number;
  columnName: string;
  columnIntro: string;
  coverUrl: string;
  shelfAt: string; // 上架时间
  subscriptionCount: number;
  videoCount: number; // 更新期数? UI says "更新期数", API says "videoCount" which fits.
  isShelf: boolean;
  subscribedAt: string;
}

export interface GetSubscribedColumnsParams {
  page: number;
  pageSize: number;
  keyword?: string;
}

export interface SubscribedColumnsResponse {
  list: SubscribedColumn[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OAuthAccount {
  id: string;
  provider: string;
  openid: string;
  unionid: string;
  nickname: string;
  avatar: string;
  created_at: string;
  updated_at: string;
}

export interface ViewerInfoData {
  id: string;
  nickname: string;
  avatar: string;
  email: string;
  phone: string;
  realName?: string;
  created_at: string;
  updated_at: string;
  tags?: string[];
  oauthAccounts?: OAuthAccount[];
  isActivated: boolean;
}

export interface UpdateViewerParams {
  viewerId: string;
  realName: string;
}

export interface ExportViewerParams {
  nickname?: string;
  tagIds?: string;
}
