import { onBeforeUnmount, onMounted, ref } from 'vue';
import { AUTH_TOKEN_CHANGE_EVENT, getStoredAuthToken } from '@/utils/auth-session';

export function useStoredAuthToken() {
  const token = ref(getStoredAuthToken());
  const refresh = () => { token.value = getStoredAuthToken(); };

  onMounted(() => {
    window.addEventListener(AUTH_TOKEN_CHANGE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    refresh();
  });
  onBeforeUnmount(() => {
    window.removeEventListener(AUTH_TOKEN_CHANGE_EVENT, refresh);
    window.removeEventListener('storage', refresh);
  });
  return token;
}
