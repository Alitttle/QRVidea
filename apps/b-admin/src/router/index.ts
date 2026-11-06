import VueRouter, { RouteConfig } from 'vue-router';
import Vue from 'vue';
import { useDeployInfoStore } from '@/store/deploy-info';
import { getStoredAuthToken } from '@/utils/auth-session';
import { resolveGuestDemoPath } from '@/utils/guest-demo-route';
import { getSuperAdminToken } from '@/utils/super-admin-auth';

Vue.use(VueRouter);

const resolveAuthEntryRedirect = (
  mode: 'login' | 'register',
  query: Record<string, unknown>
) => {
  if (getStoredAuthToken()) {
    return { path: '/secure/dashboard', replace: true as const };
  }
  return {
    path: resolveGuestDemoPath('/secure/dashboard') || '/solutions/demo/dashboard',
    query: {
      ...query,
      auth: mode
    },
    replace: true as const
  };
};

export const routes: RouteConfig[] = [
  {
    path: '/',
    component: () => import('@/pages/home/index.vue')
  },
  {
    path: '/login',
    redirect: (to) => resolveAuthEntryRedirect('login', to.query)
  },
  {
    path: '/platform-admin/login',
    component: () => import('@/pages/platform-admin/login.vue')
  },
  {
    path: '/platform-admin',
    component: () => import('@/layout/platform-admin-shell.vue'),
    redirect: '/platform-admin/dashboard',
    children: [
      {
        path: 'dashboard',
        component: () => import('@/pages/platform-admin/dashboard.vue'),
        meta: { titleKey: '平台概览' }
      },
      {
        path: 'video-review',
        component: () => import('@/pages/platform-admin/video-review.vue'),
        meta: { titleKey: '视频审核' }
      },
      {
        path: 'accounts',
        component: () => import('@/pages/platform-admin/accounts.vue'),
        meta: { titleKey: '账号管理' }
      },
      {
        path: 'plan-usage',
        component: () => import('@/pages/platform-admin/plan-usage.vue'),
        meta: { titleKey: '套餐与用量' }
      },
      {
        path: 'assets',
        component: () => import('@/pages/platform-admin/assets.vue'),
        meta: { titleKey: '内容资产' }
      },
      {
        path: 'content',
        component: () => import('@/pages/platform-admin/content.vue'),
        meta: { titleKey: '内容管理' }
      },
      {
        path: 'risk',
        component: () => import('@/pages/platform-admin/risk.vue'),
        meta: { titleKey: '风险与告警' }
      },
      {
        path: 'audit-log',
        component: () => import('@/pages/platform-admin/audit-log.vue'),
        meta: { titleKey: '审核日志' }
      },
      {
        path: 'viewers',
        component: () => import('@/pages/platform-admin/viewers.vue'),
        meta: { titleKey: '观众管理' }
      }
    ]
  },
  {
    path: '/tools/share/:id',
    component: () => import('@/pages/tools/share-view.vue')
  },
  {
    path: '/forget',
    component: () => import('@/pages/auth/forget-password.vue')
  },
  {
    path: '/reset-password',
    component: () => import('@/pages/auth/reset-password.vue')
  },
  {
    path: '/resetPassword',
    redirect: (to) => ({
      path: '/reset-password',
      query: to.query
    })
  },
  {
    path: '/custom-page-public/create',
    component: () => import('@/pages/custom-page/editor.vue'),
    props: () => ({ guestMode: true })
  },
  {
    path: '/register',
    redirect: (to) => resolveAuthEntryRedirect('register', to.query)
  },
  {
    path: '/solutions',
    component: () => import('@/layout/solution-view.vue'),
    redirect: '/solutions/plans',
    children: [
      {
        path: 'plans',
        component: () => import('@/pages/solutions/plans.vue'),
        meta: { titleKey: 'common_nav.solutions_plans' }
      },
      {
        path: 'cases',
        component: () => import('@/pages/solutions/cases.vue'),
        meta: { titleKey: 'common_nav.solutions_cases' }
      },
      {
        path: 'qr-guide',
        component: () => import('@/pages/solutions/qr-guide.vue'),
        meta: { titleKey: 'common_nav.solutions_guide' }
      },
      {
        path: 'acceptance',
        component: () => import('@/pages/solutions/acceptance.vue'),
        meta: { titleKey: 'common_nav.solutions_acceptance' }
      },
      {
        path: 'resources',
        component: () => import('@/pages/solutions/resources.vue'),
        meta: { titleKey: 'common_nav.solutions_resources' }
      },
      {
        path: 'trial',
        component: () => import('@/pages/solutions/trial.vue'),
        meta: { titleKey: 'common_nav.trial_cta' }
      },
      {
        path: 'demo',
        redirect: '/solutions/demo/overview'
      },
      {
        path: 'demo/dashboard',
        component: () => import('@/pages/overview/index.vue'),
        props: { dashboardOnly: true },
        meta: { titleKey: 'nav_sidebar.dashboard' }
      },
      {
        path: 'demo/overview',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'overview' },
        meta: { titleKey: 'nav_sidebar.overview' }
      },
      {
        path: 'demo/videos',
        redirect: '/solutions/demo/videos/library'
      },
      {
        path: 'demo/videos/library',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'videos', initialView: 'library' },
        meta: { titleKey: 'nav_sidebar.video' }
      },
      {
        path: 'demo/videos/columns',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'videos', initialView: 'columns' },
        meta: { titleKey: 'nav_sidebar.column' }
      },
      {
        path: 'demo/videos/albums',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'videos', initialView: 'albums' },
        meta: { titleKey: 'nav_sidebar.album' }
      },
      {
        path: 'demo/videos/categories',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'videos', initialView: 'categories' },
        meta: { titleKey: 'nav_sidebar.content_category' }
      },
      {
        path: 'demo/videos/recycle-bin',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'videos', initialView: 'recycle-bin' },
        meta: { titleKey: 'nav_sidebar.recycle_bin' }
      },
      {
        path: 'demo/qr',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'qr' },
        meta: { titleKey: 'home_page.module_video_title' }
      },
      {
        path: 'demo/pages',
        redirect: '/solutions/demo/pages/manage'
      },
      {
        path: 'demo/pages/manage',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'pages', initialView: 'manage' },
        meta: { titleKey: 'nav_sidebar.custom_page_manage' }
      },
      {
        path: 'demo/pages/templates',
        component: () => import('@/pages/custom-page/create.vue'),
        props: () => ({ guestMode: true }),
        meta: { titleKey: 'nav_sidebar.custom_page_create' }
      },
      {
        path: 'demo/pages/create',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'pages', initialView: 'create' },
        meta: { titleKey: 'nav_sidebar.custom_page_create' }
      },
      {
        path: 'demo/users',
        redirect: '/solutions/demo/users/list'
      },
      {
        path: 'demo/users/list',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'audience', initialView: 'list' },
        meta: { titleKey: 'nav_sidebar.user_list' }
      },
      {
        path: 'demo/users/messages',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'audience', initialView: 'messages' },
        meta: { titleKey: 'nav_sidebar.info_collection' }
      },
      {
        path: 'demo/users/tags',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'audience', initialView: 'tags' },
        meta: { titleKey: 'nav_sidebar.user_tags' }
      },
      {
        path: 'demo/materials',
        redirect: '/solutions/demo/materials/assets'
      },
      {
        path: 'demo/materials/assets',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'materials', initialView: 'assets' },
        meta: { titleKey: 'nav_sidebar.material_manage' }
      },
      {
        path: 'demo/materials/categories',
        component: () => import('@/pages/solutions/demo.vue'),
        props: {
          initialTab: 'materials',
          initialView: 'material-categories'
        },
        meta: { titleKey: 'nav_sidebar.material_categories' }
      },
      {
        path: 'demo/settings',
        redirect: '/solutions/demo/account/profile'
      },
      {
        path: 'demo/account/profile',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'settings', initialView: 'profile' },
        meta: { titleKey: 'nav_sidebar.account_info' }
      },
      {
        path: 'demo/account/members',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'settings', initialView: 'members' },
        meta: { titleKey: 'nav_sidebar.sub_accounts' }
      },
      {
        path: 'demo/account/password',
        component: () => import('@/pages/solutions/demo.vue'),
        props: { initialTab: 'settings', initialView: 'password' },
        meta: { titleKey: 'nav_sidebar.change_password' }
      }
    ]
  },
  {
    path: '/secure',
    component: () => import('@/layout/main-view.vue'),
    redirect: '/secure/video',
    children: [
      {
        path: 'dashboard',
        component: () => import('@/pages/overview/index.vue'),
        props: { dashboardOnly: true },
        meta: { titleKey: 'nav_sidebar.dashboard' }
      },
      {
        path: 'overview',
        component: () => import('@/pages/overview/index.vue'),
        props: { dashboardOnly: false }
      },
      {
        path: 'video',
        component: () => import('@/pages/secure-video/index.vue')
      },
      {
        path: 'video-review',
        redirect: '/secure/video'
      },
      {
        path: 'column-album',
        component: () => import('@/pages/secure-content/column-album.vue'),
        meta: { titleKey: 'nav_sidebar.column_album' }
      },
      {
        path: 'team-collaboration',
        component: () => import('@/pages/team-collaboration/index.vue'),
        meta: { titleKey: 'nav_sidebar.team_collaboration' }
      },
      {
        path: 'user-video-category',
        component: () => import('@/pages/user-video-category/index.vue'),
        meta: { titleKey: 'nav_sidebar.content_category' }
      },
      {
        path: 'video-column',
        component: () => import('@/pages/video-column/index.vue'),
        meta: { titleKey: 'nav_sidebar.column' }
      },
      {
        path: 'video-column/create',
        component: () => import('@/pages/video-column/create.vue'),
        meta: {
          titleKey: 'video_column_create.route_new',
          breadcrumbPrefixs: [
            { textKey: 'nav_sidebar.column', to: '/secure/video-column' }
          ]
        }
      },
      {
        path: 'video-column/create/:id',
        component: () => import('@/pages/video-column/create.vue'),
        meta: {
          titleKey: 'video_column_create.route_edit',
          breadcrumbPrefixs: [
            { textKey: 'nav_sidebar.column', to: '/secure/video-column' }
          ]
        }
      },
      {
        path: 'video-column/edit/:id',
        component: () => import('@/pages/video-column/edit.vue'),
        meta: {
          titleKey: 'video_column_edit.route_title',
          breadcrumbPrefixs: [
            { textKey: 'nav_sidebar.column', to: '/secure/video-column' }
          ]
        }
      },
      {
        path: 'video-recycle-bin',
        component: () =>
          import('@/pages/secure-video/video-recycle-bin/index.vue')
      },
      {
        path: 'category',
        component: () => import('@/pages/secure-category/index.vue')
      },
      {
        path: 'video/edit/:id',
        component: () => import('@/pages/secure-video/video-edit.vue')
      },
      {
        path: 'album',
        component: () => import('@/pages/secure-album/album-collection.vue')
      },
      {
        path: 'album/:id/content-setting',
        component: () =>
          import('@/pages/secure-album/album-content-setting.vue')
      },
      {
        path: 'upload',
        component: () => import('@/pages/secure-video/upload-video/index.vue'),
        meta: { titleKey: 'video_upload.page_title' }
      },
      {
        path: 'category-manage',
        component: () =>
          import('@/pages/secure-video/video-category-manage.vue')
      },
      {
        path: 'account-info',
        component: () => import('@/pages/account/account-info.vue'),
        meta: { titleKey: 'nav_sidebar.account_info' }
      },
      {
        path: 'sub-accounts',
        component: () => import('@/pages/account/sub-accounts.vue'),
        meta: { titleKey: 'nav_sidebar.sub_accounts' }
      },
      {
        path: 'change-password',
        component: () => import('@/pages/account/change-password.vue'),
        meta: { titleKey: 'nav_sidebar.change_password' }
      },
      {
        path: 'custom-domain',
        component: () => import('@/pages/account/custom-domain.vue'),
        meta: { titleKey: 'custom_domain.page_title' }
      },
      {
        // 套餐升级页已下线：保留地址做重定向，历史链接与支付回跳不报错
        path: 'upgrade',
        redirect: (to) => ({
          path: '/solutions/plans',
          query: to.query,
        }),
        meta: { titleKey: 'common_nav.solutions_plans' },
      },
      {
        path: 'statistics',
        component: () => import('@/pages/statistics/index.vue')
      },
      {
        path: 'global-setting',
        component: () => import('@/pages/global-setting/layout.vue'),
        redirect: '/secure/global-setting/footer',
        children: [
          {
            path: 'footer',
            component: () => import('@/pages/global-setting/foolter.vue')
          },
          {
            path: 'host',
            component: () => import('@/pages/global-setting/host.vue')
          },
          {
            path: 'video',
            component: () => import('@/pages/global-setting/video-setting.vue')
          }
        ]
      },
      {
        path: 'user-messages',
        component: () => import('@/pages/user-messages/index.vue'),
        meta: {
          titleKey: 'nav_sidebar.info_collection',
          breadcrumbPrefixs: [
            { textKey: 'breadcrumb.users_short', to: '/secure/user-list' }
          ]
        }
      },
      {
        path: 'user-messages/create',
        component: () => import('@/pages/user-messages/create.vue'),
        meta: {
          titleKey: 'user_messages.route_create',
          breadcrumbPrefixs: [
            { textKey: 'breadcrumb.users_short', to: '/secure/user-list' },
            {
              textKey: 'nav_sidebar.info_collection',
              to: '/secure/user-messages'
            }
          ]
        }
      },
      {
        path: 'user-messages/create/:id',
        component: () => import('@/pages/user-messages/create.vue'),
        meta: {
          titleKey: 'user_messages.route_edit',
          breadcrumbPrefixs: [
            { textKey: 'breadcrumb.users_short', to: '/secure/user-list' },
            {
              textKey: 'nav_sidebar.info_collection',
              to: '/secure/user-messages'
            }
          ]
        }
      },
      {
        path: 'user-messages/detail/:id',
        component: () => import('@/pages/user-messages/detail.vue'),
        meta: {
          titleKey: 'user_messages.route_detail',
          breadcrumbPrefixs: [
            { textKey: 'breadcrumb.users_short', to: '/secure/user-list' },
            {
              textKey: 'nav_sidebar.info_collection',
              to: '/secure/user-messages'
            }
          ]
        }
      },
      {
        path: 'user-messages/review/:columnId',
        component: () => import('@/pages/user-messages/review.vue'),
        meta: {
          titleKey: 'user_messages.route_review',
          useDynamicBreadcrumb: true
        }
      },
      {
        path: 'user-messages/collection-detail/:id',
        component: () => import('@/pages/user-messages/collection-detail.vue'),
        meta: {
          titleKey: 'user_messages.route_collection_detail',
          useDynamicBreadcrumb: true,
          breadcrumbPrefixs: [
            { textKey: 'breadcrumb.users_short', to: '/secure/user-list' },
            {
              textKey: 'nav_sidebar.info_collection',
              to: '/secure/user-messages'
            }
          ]
        }
      },
      {
        path: 'user',
        redirect: '/secure/user-list'
      },
      {
        path: 'user-list',
        component: () => import('@/pages/user/user-list.vue'),
        meta: { titleKey: 'nav_sidebar.user_list' }
      },
      {
        path: 'user-tags',
        component: () => import('@/pages/user/user-tags.vue'),
        meta: { titleKey: 'nav_sidebar.user_tags' }
      },
      {
        path: 'user/detail/:id',
        component: () => import('@/pages/user/user-detail.vue'),
        meta: { title: '用户详情' }
      },
      {
        path: 'material',
        component: () => import('@/pages/material/index.vue'),
        meta: { titleKey: 'nav_sidebar.material' }
      },
      {
        path: 'custom-page',
        component: () =>
          import(
            /* webpackChunkName: "custom-page-list" */
            '@/pages/custom-page/index.vue'
          ),
        meta: { title: '聚合页' }
      },
      {
        path: 'custom-page/create',
        component: () => import('@/pages/custom-page/create.vue'),
        meta: {
          title: '创建聚合页',
          breadcrumbPrefixs: [{ text: '聚合页', to: '/secure/custom-page' }]
        }
      },
      {
        path: 'custom-page/create/editor',
        component: () => import('@/pages/custom-page/editor.vue'),
        meta: {
          title: '创建聚合页',
          breadcrumbPrefixs: [{ text: '聚合页', to: '/secure/custom-page' }]
        }
      },
      {
        path: 'custom-page/edit/:id',
        component: () => import('@/pages/custom-page/editor.vue'),
        meta: {
          title: '编辑页面',
          breadcrumbPrefixs: [{ text: '聚合页', to: '/secure/custom-page' }]
        }
      }
    ]
  }
];

const router = new VueRouter({
  mode: 'hash',
  routes
});

/** 私有化关闭计费时拦截升级页直链，统一转到套餐与额度页 */
router.beforeEach((to, _from, next) => {
  if (to.path.startsWith('/platform-admin')) {
    if (to.path === '/platform-admin/login') {
      next();
      return;
    }
    if (!getSuperAdminToken()) {
      next({
        path: '/platform-admin/login',
        query: { redirect: to.fullPath },
        replace: true
      });
      return;
    }
    next();
    return;
  }
  // The former root home gateway duplicated the overview route. Keep `/`
  // as a compatibility entry, but make signed-in users land on the canonical
  // overview URL so the top navigation and browser history agree.
  if (to.path === '/' && getStoredAuthToken()) {
    next({ path: '/secure/overview', query: to.query, replace: true });
    return;
  }
  if (to.path === '/secure/upgrade') {
    try {
      const deployInfo = useDeployInfoStore();
      if (deployInfo.loaded && !deployInfo.billingEnabled) {
        next({ path: '/solutions/plans', replace: true });
        return;
      }
    } catch {
      // pinia 尚未挂载时放行，由导航/页面侧再隐藏
    }
  }
  next();
});

router.beforeEach(async (to, _from, next) => {
  if (!to.path.startsWith('/secure')) {
    next();
    return;
  }
  if (!getStoredAuthToken()) {
    if (to.path.startsWith('/secure/team-collaboration')) {
      next();
      return;
    }
    const demoPath = resolveGuestDemoPath(to.path, to.query);
    next({ path: demoPath || '/login', replace: true });
    return;
  }
  try {
    const { useUserInfoStore } = await import('@/store/user-info');
    const {
      isPathAllowedForChild,
      parseChildUserLevel,
      getDefaultChildLandingPath
    } = await import('@/utils/sub-account-nav');
    const { ynToBool } = await import('@/utils/yn-to-bool');
    const store = useUserInfoStore();
    if (!store.userInfo) {
      await store.getUserInfo();
    }
    const info = store.userInfo;
    if (!ynToBool(info?.isChild)) {
      next();
      return;
    }
    const level = parseChildUserLevel(info?.userlevel);
    if (isPathAllowedForChild(to.path, level)) {
      next();
      return;
    }
    next(getDefaultChildLandingPath(level));
  } catch {
    if (!getStoredAuthToken()) {
      next({ path: '/login', replace: true });
      return;
    }
    next();
  }
});

export default router;
