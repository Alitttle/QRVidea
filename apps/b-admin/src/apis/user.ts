import { request } from '@/request';
import { MainInfoData, UpdateUserInfoDto, UserInfo } from '@/types/user';

// 获取用户信息
export const getUserApi = async () => {
  return await request.get<UserInfo, undefined>('/user/get-user', undefined);
};

// 修改用户信息
export const updateUserInfoApi = async (data: UpdateUserInfoDto) => {
  return await request.post<undefined, UpdateUserInfoDto>(
    '/user/update-profile',
    data
  );
};

// 修改用户密码
export const updatePasswordApi = async (data: {
  oldpassword: string;
  password: string;
  confirmPassword: string;
}) => {
  return await request.post<
    undefined,
    { oldpassword: string; password: string; confirmPassword: string }
  >('/user/change-password', data);
};

/** 墨西哥版不走 Polyv cookie 重签，保留调用点避免页面初始化抛错。 */
export const getCookieApi = async () => undefined;

// 获取用户主要信息（空间、流量、视频总数等）
export const getUserMainInfoApi = async () => {
  return await request.get<MainInfoData, undefined>(
    '/secure/uploadvideo_v2/main-info',
    undefined
  );
};

// 设置用户密码
export const setPasswordApi = async (data: {
  password: string;
  confirmPassword: string;
}) => {
  return await request.post<
    undefined,
    { password: string; confirmPassword: string }
  >('/user/set-password', data);
};
