import { request } from '@/request';
import type { ApiResult } from './type';
import {
  CreateAlbumDto,
  CreateAlbumResDto,
  CreateAlbumGroupDto,
  CreateAlbumGroupResDto,
  GetAlbumGroupsResDto,
  AlbumVideoListParams,
  AlbumVideoListResponse,
  AddVideosToGroupDto,
  AddVideosToGroupResDto,
  RemoveVideoFromGroupDto,
  RemoveVideoFromGroupResDto,
  UpdateAlbumDto,
  MoveVideoDto
} from '@/types/secure-video';

// 专辑相关类型定义
export interface Album {
  albumId: string;
  userId: string;
  title: string;
  status: string;
  ext: any;
  createdTime: string;
  lastModified: string;
  videoCount: string;
}

export interface AlbumListResponse {
  albums: Album[];
}

// 获取专辑列表
export const getAlbumList = (): Promise<AlbumListResponse> => {
  return request.get('/album/list', {});
};

/**
 * 创建专辑
 * @param data
 * @returns
 */
export const createAlbumApi = async (data: CreateAlbumDto) => {
  return await request.post<CreateAlbumResDto, CreateAlbumDto>(
    '/album/create',
    data
  );
};

/**
 * 删除专辑
 * @param albumId 专辑ID
 * @returns
 */
export const deleteAlbumApi = async (albumId: string) => {
  return await request.delete<ApiResult<any>>(`/album/${albumId}`, {});
};

/**
 * 创建专辑分组
 * @param data 创建专辑分组参数
 * @returns
 */
export const createAlbumGroupApi = async (data: CreateAlbumGroupDto) => {
  return await request.post<CreateAlbumGroupResDto, CreateAlbumGroupDto>(
    '/album/create-group',
    data
  );
};

/**
 * 获取专辑分组列表
 * @param albumId 专辑ID
 * @returns
 */
export const getAlbumGroupsApi = async (
  albumId: string
): Promise<GetAlbumGroupsResDto> => {
  return await request.get<GetAlbumGroupsResDto>(
    `/album/${albumId}/groups`,
    {}
  );
};

/**
 * 获取可添加到分组的视频列表
 * @param params 查询参数
 * @returns
 */
export const getAlbumListVideoApi = async (
  params: AlbumVideoListParams
): Promise<AlbumVideoListResponse> => {
  return await request.get<AlbumVideoListResponse, AlbumVideoListParams>(
    '/album/list-video',
    params
  );
};

/**
 * 给专辑分组添加视频
 * @param data 添加视频到分组参数
 * @returns
 */
export const addVideosToGroupApi = async (
  data: AddVideosToGroupDto
): Promise<AddVideosToGroupResDto> => {
  return await request.post<AddVideosToGroupResDto, AddVideosToGroupDto>(
    '/album/add-videos',
    data
  );
};

/**
 * 获取分组视频列表
 * @param groupId 分组ID
 * @returns
 */
export const getGroupVideosApi = async (groupId: number) => {
  return await request.get<{
    videos: Array<{
      videoPoolId: string;
      title: string;
      coverImage: string;
      coverImageBig: string;
      duration: number;
      durationFormatted: string;
      playCount: number;
      status: number;
    }>;
  }>(`/album/${groupId}/videos`, {});
};

/**
 * 删除专辑分组
 * @param groupId 分组ID
 * @returns
 */
export const deleteAlbumGroupApi = async (groupId: number) => {
  return await request.delete<ApiResult<any>>(`/album/group/${groupId}`, {});
};

/**
 * 从专辑分组中移除视频
 * @param data 移除视频参数
 * @returns
 */
export const removeVideoFromGroupApi = async (
  data: RemoveVideoFromGroupDto
): Promise<RemoveVideoFromGroupResDto> => {
  return await request.post<
    RemoveVideoFromGroupResDto,
    RemoveVideoFromGroupDto
  >('/album/remove-video', data);
};

/**
 * 修改专辑设置
 */
export const updateAlbumApi = async (data: UpdateAlbumDto) => {
  return await request.post<undefined, UpdateAlbumDto>('/album/update', data);
};

/**
 * 移动视频
 * @param data 移动视频参数
 * @returns
 */
export const moveVideoApi = async (data: MoveVideoDto) => {
  return await request.post<undefined, MoveVideoDto>('/album/move-video', data);
};
