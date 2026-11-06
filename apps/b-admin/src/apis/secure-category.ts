import { request } from '@/request';
import {
  CategoryProfile,
  ChangeCataDto,
  CreateCataDto,
  CreateCataResDto,
  VideoCategory
} from '@/types/secure-video';

/**
 * 新增视频分类
 * @param data
 * @returns
 */
export const addSecureVideoCataApi = async (data: CreateCataDto) => {
  return await request.post<CreateCataResDto, CreateCataDto>('/cata/add', data);
};

/**
 * 获取视频分类列表
 * @param data
 * @returns
 */
export const getSecureVideoCataListApi = async () => {
  return await request.get<
    VideoCategory,
    {
      catatree?: string;
      showProfile?: 'Y' | 'N';
      countVideo?: 'Y' | 'N';
    }
  >('/cata/root', {
    countVideo: 'Y',
    showProfile: 'Y'
  });
};

/**
 * 批量移动视频到指定分类
 */
export const moveVideosToCataApi = async (data: ChangeCataDto) => {
  return await request.post<null, ChangeCataDto>('/cata/change-cata', data);
};

/**
 * 删除分类
 * @param cataid 分类id
 * @returns
 */
export const deleteCataApi = async (cataid: string) => {
  return await request.delete(`/cata/${cataid}/delete`, {});
};

/**
 * 修改分类
 * @param cataid 分类id
 * @param body
 * @returns
 */
export const updateCataApi = async (
  cataid: string,
  body: {
    cataname: string;
  }
) => {
  return await request.post(`/cata/${cataid}/update`, body);
};

/**
 * 移动分类
 * @param cataid 分类id
 * @param body
 * @returns
 */
export const moveCataApi = async (
  cataid: string,
  body: {
    destCataid: string;
  }
) => {
  return await request.post(`/cata/${cataid}/change`, body);
};

/**
 * 修改分类属性
 * @param cataid 分类id
 * @param body
 * @returns
 */
export const changeCataSettingApi = async (
  cataid: string,
  body: {
    isSettings: boolean;
    keepSource: boolean;
  }
) => {
  return await request.post(`/cata/${cataid}/settings`, {
    isSettings: body.isSettings ? 'Y' : 'N',
    keepSource: body.keepSource ? 1 : 0
  });
};

/**
 * 获取分类属性配置
 * @param cataid 分类id
 * @returns
 */
export const getCataSettingApi = async (cataid: string) => {
  return await request.get<CategoryProfile | null, undefined>(
    `/cata/${cataid}/profile`,
    undefined
  );
};
