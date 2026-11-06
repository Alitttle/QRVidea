import Vue from 'vue';
import { createPinia, PiniaVuePlugin } from 'pinia';
import router from './router';
import App from './App.vue';
import {
  DatePicker,
  Button,
  Confirm,
  Loading,
  Toast
} from '@polyv/polyv-ui/lib-admin';
import ImageUpload from '@polyv/polyv-ui/lib-admin/image-upload';
import { uploadImageApi } from '@/apis/secure-video';
import '@polyv/polyv-ui/lib-admin/theme';
import '@/styles/reset.scss';
import '@/styles/main.scss';
import '@/styles/polyv-ui-overrides.scss';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate';
import { createTFunction, ensureAppLocalesReady } from '@/intl/i18n';
import '@/assets/style/index.scss';
/* 组件库配色接管：必须放在最后，覆盖 @polyv/polyv-ui 自带品牌蓝 */
import '@/styles/ui-kit-theme.scss';
import { useDeployInfoStore } from '@/store/deploy-info';
import { consumeGoogleOAuthCallback } from '@/utils/oauth-callback';

Vue.use(PiniaVuePlugin);
Vue.use(Loading);
Vue.component('PlvConfirm', Confirm);
Vue.component('PlvButton', Button);
Vue.use(ImageUpload, {
  uploadAction: uploadImageApi
});

// 注册全局 $t 方法
Vue.prototype.$t = createTFunction();
// 注册全局 $toast 方法
Vue.prototype.$toast = Toast;

const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);

function redirectLegacyAuthPaths() {
  if (typeof window === 'undefined') {
    return;
  }
  const { pathname, search, origin } = window.location;
  if (pathname === '/resetPassword') {
    window.location.replace(`${origin}/#/reset-password${search}`);
  }
}

redirectLegacyAuthPaths();

async function bootstrap() {
  // Must run before the router mounts so `/secure/*` guards can see the new
  // Google session on the same page load as the OAuth callback.
  consumeGoogleOAuthCallback();
  const deployInfoStore = useDeployInfoStore(pinia);
  await deployInfoStore.fetchDeployInfo();
  // 按需加载当前语种（+ 默认回退语），避免 6 语全文案打进主包
  await ensureAppLocalesReady();

  new Vue({
    router,
    pinia,
    setup() {
      // eslint-disable-next-line no-console
      console.info(
        '%cPolyv CuplayerAdmin Build Info%c ' +
          import.meta.env.APP_GIT_INFO_NAME +
          ', ' +
          DatePicker.formatDate(
            new Date(import.meta.env.APP_BUILD_DATE),
            'yyyy-MM-dd HH:mm:ss'
          ),
        'color: white; background: #0070ed; font-size: 12px; padding: 1px 2px',
        ''
      );
      // eslint-disable-next-line no-console
      console.info(
        '%cPolyv cli now running%c v' +
          import.meta.env.CLI_VER +
          'color: white; background: #0070ed; font-size: 12px; padding: 1px 2px',
        ''
      );
    },
    render: (h) => h(App)
  }).$mount('#app');
}

void bootstrap();
