import { ChildUserLevel } from '../common/type';
import { UserForToken } from '../types/request';

/** 是否为子账号登录 */
export function isChildAccount(user?: UserForToken | null): boolean {
  return Boolean(user?.childuserid);
}

export function getChildUserLevel(user?: UserForToken | null): number | null {
  if (
    !isChildAccount(user) ||
    user?.userlevel == null ||
    user.userlevel === ''
  ) {
    return null;
  }
  const n = Number(user.userlevel);
  return Number.isFinite(n) ? n : null;
}

/**
 * 超级二维码 / 专栏：主账号完整；操作员可建改；子账号一律不可删实体。
 */
export function canManageCustomPageOrColumn(user?: UserForToken | null): {
  allowWrite: boolean;
  allowDelete: boolean;
  reason?: string;
} {
  if (!user) {
    return { allowWrite: false, allowDelete: false, reason: '未登录' };
  }
  if (!isChildAccount(user)) {
    return { allowWrite: true, allowDelete: true };
  }
  const level = getChildUserLevel(user);
  if (level === ChildUserLevel.OPERATOR) {
    return { allowWrite: true, allowDelete: false };
  }
  return {
    allowWrite: false,
    allowDelete: false,
    reason: '当前子账号无超级二维码/专栏权限',
  };
}

export function assertMainAccountForSubAccountAdmin(
  user?: UserForToken | null,
): string | null {
  if (!user) {
    return '未登录';
  }
  if (isChildAccount(user)) {
    return '子账号无权管理子账号';
  }
  return null;
}
