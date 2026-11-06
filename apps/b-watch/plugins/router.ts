import { routes } from '~/router/routes';

export default defineNuxtPlugin((nuxtApp) => {
  const router = nuxtApp.vueApp.config.globalProperties.$router;

  // 注册路由
  routes.forEach(route => {
    if (!router.hasRoute(route.name as string)) {
      router.addRoute(route);
    }
  });
});
