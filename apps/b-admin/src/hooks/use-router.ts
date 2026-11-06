import { getCurrentInstance } from 'vue';

export const useRouter = () => {
  const instance = getCurrentInstance();
  if (!instance) {
    throw new Error('useRouter must be called within a setup function');
  }
  const router = instance.proxy.$router;
  if (!router) {
    throw new Error('No router found');
  }
  return router;
};

export const useRoute = () => {
  const instance = getCurrentInstance();
  if (!instance) {
    throw new Error('useRoute must be called within a setup function');
  }
  const route = instance.proxy.$route;
  if (!route) {
    throw new Error('No route found');
  }
  return route;
};
