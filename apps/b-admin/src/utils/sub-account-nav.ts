import type { MenuItem } from '../layout/components/app-nav-bar/nav-item';
import { ynToBool } from './yn-to-bool.ts';

/** 与 Node ChildUserLevel 对齐 */
export const ChildUserLevel = {
  EDITOR: 0,
  OPERATOR: 1,
  ADMINISTRATOR: 2,
  UPLOADER: 3,
  CLASSFIER: 4,
  LIVE_ADMINISTRATOR: 5,
  MAINTAINER: 6,
  DISTRIBUTOR: 7
} as const;

const ACCOUNT_PATHS = new Set([
  '/secure/account-info',
  '/secure/custom-domain',
  '/secure/sub-accounts',
  '/secure/account-identity'
]);

const CUSTOM_PAGE_PREFIXES = ['/secure/custom-page'];
const COLUMN_PREFIXES = ['/secure/video-column'];
const RECYCLE_PATHS = ['/secure/video-recycle-bin'];

function pathMatches(prefixes: string[], path: string): boolean {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

export function parseChildUserLevel(
  userlevel: string | number | undefined | null
): number | null {
  if (userlevel === undefined || userlevel === null || userlevel === '') {
    return null;
  }
  const n = Number(userlevel);
  return Number.isFinite(n) ? n : null;
}

/**
 * 按子账号角色过滤侧栏（对齐旧拦截器 + 产品增量规则）
 */
export function filterSidebarNavForChild(
  items: MenuItem[],
  opts: {
    isChild?: string | boolean;
    userlevel?: string | number | null;
  }
): MenuItem[] {
  if (!ynToBool(opts.isChild)) {
    return items;
  }
  const level = parseChildUserLevel(opts.userlevel);

  const filterItem = (item: MenuItem): MenuItem | null => {
    if (item.children?.length) {
      const children = item.children
        .map((c) => filterItem(c))
        .filter(Boolean) as MenuItem[];
      if (!children.length) {
        return null;
      }
      return { ...item, children };
    }
    return isPathAllowedForChild(item.path, level) ? item : null;
  };

  return items.map(filterItem).filter(Boolean) as MenuItem[];
}

export function isPathAllowedForChild(
  path: string,
  level: number | null
): boolean {
  if (level == null) {
    return false;
  }

  // 改密始终允许
  if (path === '/secure/change-password') {
    return true;
  }

  // 团队协作的角色由工作区成员表单独校验；能登录后台的子账号均可进入页面，
  // 未加入工作区时由服务端返回明确的邀请提示。
  if (path === '/secure/team-collaboration') {
    return true;
  }

  // 超级二维码 / 专栏：仅操作员
  if (
    pathMatches(CUSTOM_PAGE_PREFIXES, path) ||
    pathMatches(COLUMN_PREFIXES, path)
  ) {
    return level === ChildUserLevel.OPERATOR;
  }

  // 账号管理（除改密）禁止
  if (ACCOUNT_PATHS.has(path) || path.startsWith('/secure/account-identity')) {
    return false;
  }

  // 回收站：编辑员/操作员/管理员均禁（对齐旧 trash 限制）
  if (RECYCLE_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    return false;
  }

  // 上传者/分类者/维护员/内容分发：几乎只能改密
  if (
    level === ChildUserLevel.UPLOADER ||
    level === ChildUserLevel.CLASSFIER ||
    level === ChildUserLevel.MAINTAINER ||
    level === ChildUserLevel.DISTRIBUTOR ||
    level === ChildUserLevel.LIVE_ADMINISTRATOR
  ) {
    return false;
  }

  // 编辑员：仅视频相关（不含专栏、超级二维码，已在上面处理）
  // /secure/upload、/secure/category 与视频列表同级，不在 /secure/video/ 下
  if (level === ChildUserLevel.EDITOR) {
    const editorAllow = [
      '/secure/video',
      '/secure/upload',
      '/secure/category',
      '/secure/category-manage',
      '/secure/user-video-category',
      '/secure/album'
    ];
    return editorAllow.some((p) => path === p || path.startsWith(`${p}/`));
  }

  // 操作员 / 管理员：其余默认放开（黑名单制）
  if (
    level === ChildUserLevel.OPERATOR ||
    level === ChildUserLevel.ADMINISTRATOR
  ) {
    return true;
  }

  return false;
}

export function getDefaultChildLandingPath(level: number | null): string {
  if (
    level === ChildUserLevel.OPERATOR ||
    level === ChildUserLevel.ADMINISTRATOR
  ) {
    return '/secure/overview';
  }
  if (level === ChildUserLevel.EDITOR) {
    return '/secure/video';
  }
  return '/secure/change-password';
}

export function canChildLoginToAdmin(level: number | null): boolean {
  if (level == null) {
    return false;
  }
  return (
    level !== ChildUserLevel.UPLOADER &&
    level !== ChildUserLevel.CLASSFIER &&
    level !== ChildUserLevel.MAINTAINER &&
    level !== ChildUserLevel.DISTRIBUTOR
  );
}

/** 主账号可删；子账号（含操作员）不可删超级二维码/专栏实体 */
export function canDeleteCustomPageOrColumn(opts: {
  isChild?: string | boolean;
}): boolean {
  return !ynToBool(opts.isChild);
}

export function showStatisticsEntry(opts: {
  isChild?: string | boolean;
  userlevel?: string | number | null;
}): boolean {
  if (!ynToBool(opts.isChild)) {
    return true;
  }
  return isPathAllowedForChild(
    '/secure/overview',
    parseChildUserLevel(opts.userlevel)
  );
}
