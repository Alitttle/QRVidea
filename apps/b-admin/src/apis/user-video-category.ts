import { request } from '@/request';
import { useUserInfoStore } from '@/store/user-info';
import type { GetVideoListItem } from '@/types/secure-video';
import type { VideoColumnItem } from '@/apis/video-column';

/** 分类树节点（接口返回） */
export interface UserVideoCategoryTreeItem {
  categoryId: number;
  parentId: number | null;
  categoryName: string;
  sortOrder: number;
  level: number;
  hasChildren: boolean;
  /** 封面图地址（树接口可能返回） */
  coverImageUrl?: string | null;
  /** 分类说明（树接口可能返回） */
  description?: string | null;
}

/** 分类下条目：视频（与 GET .../items 一致，含 get-video-info 风格的 detail） */
export interface UserCategoryItemVideo {
  relationId: number;
  itemType: 'video';
  sortOrder: number;
  videoPoolId: string;
  detail?: GetVideoListItem | null;
}

/** 分类下条目：专栏（含专栏 findOne 风格的 detail） */
export interface UserCategoryItemColumn {
  relationId: number;
  itemType: 'column';
  sortOrder: number;
  columnId: number;
  detail?: VideoColumnItem | null;
}

export type UserCategoryItem = UserCategoryItemVideo | UserCategoryItemColumn;

/** GET .../items 分页结果 */
export interface UserCategoryItemsPageResult {
  list: UserCategoryItem[];
  total: number;
  page: number;
  pageSize: number;
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    const d = (res as { data?: T }).data;
    if (d !== undefined) {
      return d;
    }
  }
  return res as T;
}

/** 与 GET /user/get-user 的 `userId` 一致，作公开分类接口的 `polyvUserId` */
async function resolvePolyvUserId(explicit?: string): Promise<string> {
  const trimmed = explicit?.trim();
  if (trimmed) {
    return trimmed;
  }
  const store = useUserInfoStore();
  const u = await store.getUserInfo();
  const id = String(u?.userId ?? '').trim();
  if (!id) {
    throw new Error('缺少 polyvUserId：请先登录或传入 polyvUserId');
  }
  return id;
}

/** 懒加载分类树：不传 parentId 仅根；传 parentId 为直接子级 */
export async function getUserVideoCategoryTreeApi(params?: {
  /** 不传则从 `/user/get-user` 同步的 Pinia `userInfo.userId` 读取 */
  polyvUserId?: string;
  parentId?: number;
}): Promise<UserVideoCategoryTreeItem[]> {
  const polyvUserId = await resolvePolyvUserId(params?.polyvUserId);
  const query: { polyvUserId: string; parentId?: number } = { polyvUserId };
  if (params?.parentId != null) {
    query.parentId = params.parentId;
  }
  const res = await request.get<unknown, typeof query>(
    '/user-video-category/tree',
    query
  );
  const data = unwrap<UserVideoCategoryTreeItem[] | undefined>(res);
  return Array.isArray(data) ? data : [];
}

export async function createUserVideoCategoryApi(body: {
  categoryName: string;
  parentId?: number | null;
  sortOrder?: number;
  /** 分类封面图地址，最长 500 */
  coverImageUrl?: string;
  /** 分类说明，最长 5000 */
  description?: string;
}): Promise<{ category: UserVideoCategoryTreeItem & Record<string, unknown> }> {
  const payload = {
    ...body,
    parentId: body.parentId ?? 1
  };
  const res = await request.post<unknown, typeof body>(
    '/user-video-category/create',
    payload
  );
  return unwrap(res);
}

export async function updateUserVideoCategoryApi(body: {
  categoryId: number;
  categoryName?: string;
  sortOrder?: number;
  parentId?: number | null;
  /** 不传不改；`null` 或空字符串表示清空 */
  coverImageUrl?: string | null;
  /** 不传不改；`null` 或空字符串表示清空 */
  description?: string | null;
}): Promise<void> {
  await request.post('/user-video-category/update', body);
}

export async function deleteUserVideoCategoryApi(
  categoryId: number
): Promise<void> {
  await request.delete(`/user-video-category/${categoryId}`, {});
}

export async function getUserCategoryItemsApi(
  categoryId: number,
  params?: { page?: number; pageSize?: number }
): Promise<UserCategoryItemsPageResult> {
  const query: { page?: number; pageSize?: number } = {};
  if (params?.page != null) {
    query.page = params.page;
  }
  if (params?.pageSize != null) {
    query.pageSize = params.pageSize;
  }
  const res = await request.get<unknown, typeof query>(
    `/user-video-category/${categoryId}/items`,
    query
  );
  const data = unwrap<
    UserCategoryItemsPageResult | UserCategoryItem[] | undefined
  >(res);
  if (Array.isArray(data)) {
    return {
      list: data,
      total: data.length,
      page: 1,
      pageSize: data.length || 10
    };
  }
  if (data && typeof data === 'object' && 'list' in data) {
    const d = data as UserCategoryItemsPageResult;
    return {
      list: Array.isArray(d.list) ? d.list : [],
      total: typeof d.total === 'number' ? d.total : 0,
      page: typeof d.page === 'number' ? d.page : 1,
      pageSize: typeof d.pageSize === 'number' ? d.pageSize : 10
    };
  }
  return { list: [], total: 0, page: 1, pageSize: params?.pageSize ?? 10 };
}

/** 拉取分类下全部条目（分页聚合，用于弹窗展示、排除已选等） */
export async function getAllUserCategoryItemsApi(
  categoryId: number,
  pageSize = 100
): Promise<UserCategoryItem[]> {
  const all: UserCategoryItem[] = [];
  let page = 1;
  const maxIterations = 500;
  for (let i = 0; i < maxIterations; i++) {
    const res = await getUserCategoryItemsApi(categoryId, { page, pageSize });
    all.push(...res.list);
    if (all.length >= res.total || res.list.length === 0) {
      break;
    }
    page++;
  }
  return all;
}

/** 视频详细信息 */
export interface VideoDetail {
  videoPoolId: string;
  title: string;
  coverImage: string;
  coverImageBig: string;
  duration: number;
  durationFormatted: string;
  playCount: number;
  status: number;
  describ: string;
  intro: string;
  relationId: number;
  order: number;
  totalLikeCount: number;
  viewCount: number;
  viewerCount: number;
  createdAt?: string;
  likeCount?: number;
}

/** 专栏详细信息 */
export interface ColumnVideo {
  videoPoolId: string;
  title: string;
  coverImage: string;
  duration: number;
  durationFormatted: string;
  playCount: number;
  status: number;
  describ: string;
  intro: string;
  updateTime: string;
  order: number;
  relationId: number;
  totalLikeCount: number;
  viewCount: number;
  viewerCount: number;
}

export interface ColumnDetail {
  list: ColumnVideo[];
  total: number;
  page: number;
  pageSize: number;
}

/** 分类下条目（带详细信息） */
export interface UserCategoryItemWithDetail {
  relationId: number;
  itemType: 'video' | 'column';
  sortOrder: number;
  videoPoolId?: string;
  columnId?: number;
  detail: VideoDetail | ColumnDetail;
}

export interface UserCategoryItemsDetailedResponse {
  list: UserCategoryItemWithDetail[];
  total: number;
  page: number;
  pageSize: number;
}

/** 获取分类下视频与专栏的详细分页列表 */
export async function getUserCategoryItemsDetailedApi(
  categoryId: number,
  params?: {
    /** 不传则从 `/user/get-user` 同步的 Pinia `userInfo.userId` 读取 */
    polyvUserId?: string;
    page?: number;
    pageSize?: number;
  }
): Promise<UserCategoryItemsDetailedResponse> {
  const polyvUserId = await resolvePolyvUserId(params?.polyvUserId);
  const query: {
    polyvUserId: string;
    page?: number;
    pageSize?: number;
  } = { polyvUserId };
  if (params?.page != null) {
    query.page = params.page;
  }
  if (params?.pageSize != null) {
    query.pageSize = params.pageSize;
  }
  const res = await request.get<unknown, typeof query>(
    `/user-video-category/${categoryId}/items/detailed`,
    query
  );
  const data = unwrap<UserCategoryItemsDetailedResponse | undefined>(res);
  return data || { list: [], total: 0, page: 1, pageSize: 10 };
}

/** POST /user-video-category/item/video 批量添加视频 */
export interface AddUserCategoryVideosBatchResult {
  items: { relationId: number; videoPoolId: string }[];
  failed?: { videoPoolId: string; message: string }[];
}

export async function addUserCategoryVideosBatchApi(body: {
  categoryId: number;
  videoPoolIds: string[];
}): Promise<AddUserCategoryVideosBatchResult> {
  const res = await request.post<unknown, typeof body>(
    '/user-video-category/item/video',
    body
  );
  return unwrap(res);
}

/** POST /user-video-category/item/column 批量添加专栏 */
export interface AddUserCategoryColumnsBatchResult {
  items: { relationId: number; columnId: number }[];
  failed?: { columnId?: number; message: string }[];
}

export async function addUserCategoryColumnsBatchApi(body: {
  categoryId: number;
  columnIds: number[];
}): Promise<AddUserCategoryColumnsBatchResult> {
  const res = await request.post<unknown, typeof body>(
    '/user-video-category/item/column',
    body
  );
  return unwrap(res);
}

export async function removeUserCategoryItemApi(
  relationId: number
): Promise<void> {
  await request.delete(`/user-video-category/item/${relationId}`, {});
}

export async function changeUserCategoryItemOrderApi(
  categoryId: number,
  body: { currentIndex: number; newIndex: number }
): Promise<void> {
  await request.post(
    `/user-video-category/${categoryId}/change-item-order`,
    body
  );
}
