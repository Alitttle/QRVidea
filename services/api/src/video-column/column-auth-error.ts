import { HttpException, HttpStatus } from '@nestjs/common';
import { AccessPermissionType } from './enums/access-permission-type.enum';

/** 专栏观看权限错误码（与 cuplayer-watch `columnAuthZ*` i18n 键对应；wire 格式与展示码一致） */
export const ColumnAuthErrorCode = {
  /** 观众 ID 未在白名单 */
  Z001: '#z001',
  /** 手机号未在白名单 */
  Z002: '#z002',
  /** 标签未命中白名单 */
  Z003: '#z003',
  /** 白名单失败兜底 */
  Z005: '#z005',
  /** 已绑定手机号，无法重复绑定 */
  Z008: '#z008',
  /** 手机号码相同，无法重复绑定 */
  Z009: '#z009',
  /** 手机号已被其他用户使用 */
  Z010: '#z010',
} as const;

export type ColumnAuthErrorCodeType =
  (typeof ColumnAuthErrorCode)[keyof typeof ColumnAuthErrorCode];

const COLUMN_AUTH_REASON_ZH: Record<ColumnAuthErrorCodeType, string> = {
  [ColumnAuthErrorCode.Z001]: '您没有订阅该专栏的权限（观众ID未在白名单）',
  [ColumnAuthErrorCode.Z002]: '您没有订阅该专栏的权限（手机号未在白名单）',
  [ColumnAuthErrorCode.Z003]: '您没有订阅该专栏的权限（标签未命中白名单）',
  [ColumnAuthErrorCode.Z005]: '您没有订阅该专栏的权限（未命中观看权限）',
  [ColumnAuthErrorCode.Z008]: '您已经绑定了手机号码，无法重复绑定',
  [ColumnAuthErrorCode.Z009]: '手机号码相同，无法重复绑定',
  [ColumnAuthErrorCode.Z010]: '该手机号码已被其他用户使用',
};

/** 多类型同时未命中优先级：phone > viewer_id > tag */
export function resolveColumnAuthNoPermissionCode(
  configuredTypes: Iterable<AccessPermissionType | string>,
): ColumnAuthErrorCodeType {
  const types = new Set(configuredTypes);
  if (types.has(AccessPermissionType.PHONE)) {
    return ColumnAuthErrorCode.Z002;
  }
  if (types.has(AccessPermissionType.VIEWER_ID)) {
    return ColumnAuthErrorCode.Z001;
  }
  if (types.has(AccessPermissionType.TAG)) {
    return ColumnAuthErrorCode.Z003;
  }
  return ColumnAuthErrorCode.Z005;
}

export function formatColumnAuthMessage(code: ColumnAuthErrorCodeType): string {
  return `${COLUMN_AUTH_REASON_ZH[code]} ${code}`;
}

/**
 * 抛出带稳定 `code` 的异常；`message` 为已含 `#z00x` 的中文兜底文案。
 */
export function throwColumnAuthError(
  code: ColumnAuthErrorCodeType,
  status: HttpStatus = HttpStatus.FORBIDDEN,
): never {
  const message = formatColumnAuthMessage(code);
  throw new HttpException(
    {
      statusCode: status,
      message,
      code,
    },
    status,
  );
}
