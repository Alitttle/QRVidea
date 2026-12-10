import type { MenuItem } from './nav-item';

export type SidebarTranslate = (key: string) => string;

/** Map route path to PwcMenu active index (edit → manage). */
export function resolveMenuActiveKey(path: string): string {
  if (path.startsWith('/secure/custom-page/edit/')) {
    return '/secure/custom-page';
  }
  return path;
}

export function buildSidebarNavItems(t: SidebarTranslate): MenuItem[] {
  return [
    {
      icon: 'home',
      activeIcon: '',
      path: '/secure/overview',
      title: t('nav_sidebar.quick_create')
    },
    {
      icon: 'statistics',
      activeIcon: '',
      path: '/secure/dashboard',
      title: t('nav_sidebar.dashboard')
    },
    {
      icon: 'layout',
      activeIcon: '',
      path: '/secure/custom-page',
      title: t('nav_sidebar.custom_page'),
      isBeta: true,
      children: [
        {
          icon: '',
          activeIcon: '',
          path: '/secure/custom-page/create',
          title: t('nav_sidebar.custom_page_create')
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/custom-page',
          title: t('nav_sidebar.custom_page_manage')
        }
      ]
    },
    {
      icon: 'video',
      activeIcon: '',
      path: '/secure',
      title: t('nav_sidebar.video_group'),
      children: [
        {
          icon: '',
          activeIcon: '',
          path: '/secure/video',
          title: t('nav_sidebar.video')
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/user-video-category',
          title: t('nav_sidebar.content_category')
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/video-recycle-bin',
          title: t('nav_sidebar.recycle_bin')
        }
      ]
    },
    {
      icon: 'grid',
      activeIcon: '',
      path: '/secure/column-album',
      title: t('nav_sidebar.column_album'),
      isNew: true
    },
    {
      icon: 'peoples',
      activeIcon: '',
      path: '/secure/team-collaboration',
      title: t('nav_sidebar.team_collaboration'),
      isNew: true
    },
    {
      icon: 'user',
      activeIcon: '',
      path: '/secure/user',
      title: t('nav_sidebar.user_system'),
      children: [
        {
          icon: '',
          activeIcon: '',
          path: '/secure/user-list',
          title: t('nav_sidebar.user_list')
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/user-messages',
          title: t('nav_sidebar.info_collection'),
          isNew: true
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/user-tags',
          title: t('nav_sidebar.user_tags')
        }
      ]
    },
    {
      icon: 'image',
      activeIcon: '',
      path: '/secure/material',
      title: t('nav_sidebar.material')
    },
    {
      icon: 'id-card',
      activeIcon: '',
      path: '/account',
      title: t('nav_sidebar.account'),
      children: [
        {
          icon: '',
          activeIcon: '',
          path: '/secure/account-info',
          title: t('nav_sidebar.account_info')
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/sub-accounts',
          title: t('nav_sidebar.sub_accounts')
        },
        {
          icon: '',
          activeIcon: '',
          path: '/secure/change-password',
          title: t('nav_sidebar.change_password')
        }
        // 墨西哥版本先不做自定义域名：侧栏不展示入口。
        // 路由 /secure/custom-domain、页面与接口仍保留，直链可打开。
      ]
    }
  ];
}
