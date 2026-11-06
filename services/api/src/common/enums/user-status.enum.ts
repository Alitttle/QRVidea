/**
 * 用户状态枚举
 */
export enum UserStatus {
  /**
   * 试用
   */
  TRIAL = 'TRIAL',

  /**
   * 账户没有通过Email激活验证
   */
  UNVERIFIED = 'UNVERIFIED',

  /**
   * 账户正常
   */
  NORMAL = 'NORMAL',

  /**
   * 账户被屏蔽
   */
  SHIELDED = 'SHIELDED',

  /**
   * 账户已被冻结
   */
  FROZEN = 'FROZEN',

  /**
   * 账户被封
   */
  CLOSED = 'CLOSED',
}

/**
 * 用户状态描述映射
 */
export const UserStatusText: Record<UserStatus, string> = {
  [UserStatus.TRIAL]: '试用',
  [UserStatus.UNVERIFIED]: '未验证',
  [UserStatus.NORMAL]: '正常',
  [UserStatus.SHIELDED]: '屏蔽',
  [UserStatus.FROZEN]: '冻结',
  [UserStatus.CLOSED]: '已封号',
};

/**
 * 根据状态值获取用户状态枚举
 * @param status 用户状态值
 * @returns 用户状态枚举
 */
export function getUserStatusByValue(status: string): UserStatus {
  const statusValue = status.toUpperCase();
  if (Object.values(UserStatus).includes(statusValue as UserStatus)) {
    return statusValue as UserStatus;
  }
  throw new Error('Invalid user status value');
}
