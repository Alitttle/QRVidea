import { request } from '@/request';

export interface UserChildrenItem {
  childuserid: string;
  childusername: string | null;
  childemail: string | null;
  childPhone?: string | null;
  userlevel: number | null;
  expiredate: string | null;
  createdTime?: string;
  viewAllVideosEnabled?: string;
  updatePasswdEnabled?: string;
  downloadSourceFileEnabled?: string;
  alertNotificationEnabled?: string;
  cataid?: number | null;
  appId?: string | null;
  secretKey?: string | null;
}

export interface UserChildrenListResult {
  list: UserChildrenItem[];
  total: number;
  page: number;
  pageSize: number;
  used: number;
  max: number;
}

export interface CreateUserChildrenParams {
  email: string;
  password: string;
  childusername: string;
  childPhone?: string;
  userlevel: number;
  expiredate: string;
  viewAllVideosEnabled?: 'Y' | 'N';
  updatePasswdEnabled?: 'Y' | 'N';
  downloadSourceFileEnabled?: 'Y' | 'N';
  downloadSourceFileCataIds?: string;
  cataid?: number;
  alertNotificationEnabled?: 'Y' | 'N';
}

export type UpdateUserChildrenParams = Omit<
  CreateUserChildrenParams,
  'email' | 'password'
> & {
  password?: string;
};

export const getUserChildrenListApi = (params: {
  page?: number;
  pageSize?: number;
  keyword?: string;
}) =>
  request.get<UserChildrenListResult, typeof params>(
    '/user-children/list',
    params
  );

export const getUserChildrenQuotaApi = () =>
  request.get<{ used: number; max: number }, void>('/user-children/quota');

export const checkUserChildrenEmailApi = (email: string) =>
  request.get<{ available: boolean }, { email: string }>(
    '/user-children/check-email',
    { email }
  );

export const createUserChildrenApi = (data: CreateUserChildrenParams) =>
  request.post('/user-children/create', data);

export const getUserChildrenDetailApi = (childUserId: string) =>
  request.get<
    UserChildrenItem & {
      downloadSourceFileCataIds?: string | null;
      application?: Record<string, unknown> | null;
    },
    void
  >(`/user-children/${childUserId}`);

export const updateUserChildrenApi = (
  childUserId: string,
  data: UpdateUserChildrenParams
) => request.post(`/user-children/${childUserId}/update`, data);

export const deleteUserChildrenApi = (childUserId: string) =>
  request.post(`/user-children/${childUserId}/delete`, undefined);

export const changeUserChildrenSecretApi = (childUserId: string) =>
  request.post<{ secretKey: string }, void>(
    `/user-children/${childUserId}/secret/change`,
    undefined
  );

export const getUserChildrenAccessApi = (childUserId: string) =>
  request.get(`/user-children/${childUserId}/access`);

export const updateUserChildrenAccessApi = (
  childUserId: string,
  data: {
    type: number;
    denyCatalog?: string;
    allowCatalog?: string;
    permissions?: string;
    enabled?: string;
  }
) => request.post(`/user-children/${childUserId}/access`, data);
