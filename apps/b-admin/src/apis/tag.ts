import { request } from '@/request';
import type {
  Tag,
  GetTagsParams,
  TagListResponse,
  CreateTagParams,
  ViewerTagsResponse,
  AddTagsParams,
  RemoveTagsParams
} from '@/types/tag';

// 获取标签列表
export const getTagsApi = async (params: GetTagsParams) => {
  return await request.get<TagListResponse, GetTagsParams>(
    '/vtag/list',
    params
  );
};

// 创建标签
export const createTagApi = async (data: CreateTagParams) => {
  return await request.post<Tag, CreateTagParams>('/vtag/create', data);
};

// 更新标签
export const updateTagApi = async (
  id: string,
  data: Partial<CreateTagParams>
) => {
  return await request.post<Tag, Partial<CreateTagParams>>(
    `/vtag/update/${id}`,
    data
  );
};

// 删除标签
export const deleteTagApi = async (id: string) => {
  return await request.post<void, void>(`/vtag/delete/${id}`, undefined);
};

// 获取观众的标签列表
export const getViewerTagsApi = async (viewerId: string) => {
  return await request.get<ViewerTagsResponse>(
    `/vtag/viewer/${viewerId}/tags`,
    {}
  );
};

// 给观众添加标签
export const addTagsToViewerApi = async (data: AddTagsParams) => {
  return await request.post<void, AddTagsParams>('/vtag/add-to-viewer', data);
};

// 移除观众标签
export const removeTagsFromViewerApi = async (data: RemoveTagsParams) => {
  return await request.post<void, RemoveTagsParams>(
    '/vtag/remove-from-viewer',
    data
  );
};
