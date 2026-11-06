import { ChildUserLevel } from '../common/type';

/** 对齐点播后台：这些角色不能登录酷播管理后台 */
export const CHILD_ADMIN_LOGIN_DENIED_MESSAGE =
  '上传者，分类者，内容分发或者维护员的子账户不能用来登录';

const DENIED_LEVELS = new Set<number>([
  ChildUserLevel.UPLOADER,
  ChildUserLevel.CLASSFIER,
  ChildUserLevel.MAINTAINER,
  ChildUserLevel.DISTRIBUTOR,
]);

export function isChildLevelDeniedAdminLogin(
  level: string | number | null | undefined,
): boolean {
  if (level === undefined || level === null || level === '') {
    return false;
  }
  const n = Number(level);
  return Number.isFinite(n) && DENIED_LEVELS.has(n);
}

/** 只认角色字段，不解析上游文案。 */
export function childLevelFromLoginPayload(
  data:
    | {
        userlevel?: string | number | boolean | string[];
        grade?: string | number | boolean | string[];
      }
    | null
    | undefined,
): string | number | undefined {
  const level = data?.userlevel ?? data?.grade;
  if (typeof level === 'string' || typeof level === 'number') {
    return level;
  }
  return undefined;
}

/** 子账号「视频列表」选「仅自己上传」时为 true */
export function isChildRestrictedToOwnVideos(
  viewAllVideosEnabled?: string | null,
): boolean {
  return viewAllVideosEnabled === 'N';
}
