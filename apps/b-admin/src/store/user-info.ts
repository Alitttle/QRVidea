import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getUserApi } from '@/apis/user';
import { UserInfo } from '@/types/user';
import { logoutApi } from '@/apis/auth';
import router from '@/router';
import { clearStoredAuthToken, getStoredAuthToken } from '@/utils/auth-session';

export const useUserInfoStore = defineStore('user-info', () => {
  const userInfo = ref<UserInfo>();

  const getUserInfo = async (force = false) => {
    if (userInfo.value && !force) {
      return userInfo.value;
    }
    const token = getStoredAuthToken();
    const result = await getUserApi();
    if (getStoredAuthToken() !== token) return userInfo.value;
    userInfo.value =
      result &&
      typeof result === 'object' &&
      'data' in result &&
      result.data &&
      typeof result.data === 'object'
        ? (result.data as UserInfo)
        : result;
    return userInfo.value;
  };

  const patchUserInfo = (patch: Partial<UserInfo>) => {
    if (!userInfo.value) {
      return;
    }
    userInfo.value = {
      ...userInfo.value,
      ...patch
    };
  };

  const logout = async () => {
    try {
      await logoutApi();
    } catch {
      // An expired token or a temporarily unavailable logout endpoint must
      // not prevent the browser from clearing its local session.
    } finally {
      clearStoredAuthToken();
      userInfo.value = undefined;
      await router.replace('/');
    }
  };

  const clearUserInfo = () => {
    userInfo.value = undefined;
  };

  return {
    userInfo,
    getUserInfo,
    patchUserInfo,
    logout,
    clearUserInfo
  };
});
