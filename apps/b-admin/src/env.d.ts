// / <reference types="vite/client" />

declare module '@/tools/user-video-category-sidebar.js' {
  export function isSelectedInDeletedSubtree(
    selectedId: number,
    deletedId: number,
    rows: Array<{
      categoryId: number;
      parentId: number | null;
      categoryName: string;
    }>
  ): boolean;
  export function breadcrumbChain(
    selectedId: number,
    rows: Array<{
      categoryId: number;
      parentId: number | null;
      categoryName: string;
    }>
  ): string[];
}

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string;
  readonly API_HOST: string;
  readonly WEB_DOMAIN: string;
  readonly WATCH_DOMAIN: string;
  readonly VITE_WATCH_DOMAIN: string;
  readonly VITE_PLAYER_WATCH_DOMAIN: string;
  readonly VITE_PLAYER_DOMAIN: string;
  readonly VITE_PLAYER_SCRIPT_URL: string;
  readonly VITE_MATERIAL_CDN_DOMAIN: string;
  readonly VITE_DEPLOY_MODE?: string;
  /** 预发可覆盖为 Mexico-Test 1 MXN；未设置时前端用标准版默认价 */
  readonly VITE_ACCOUNT_UPGRADE_STANDARD_PRICE?: string;
  readonly VITE_ACCOUNT_UPGRADE_STANDARD_ORIGINAL_PRICE?: string;
  readonly VITE_ACCOUNT_UPGRADE_STANDARD_TITLE_KEY?: string;
  readonly VUE_APP_HOST_PLV_LIVE: string;
  readonly IDENTIRY_CALLBACK_DOMAIN: string;
  readonly QR_DOMAIN: string;
  readonly IS_DEV: boolean;
  readonly APP_GIT_INFO_NAME: string;
  readonly APP_BUILD_DATE: string;
  readonly CLI_VER: string;
  // 更多环境变量...
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
