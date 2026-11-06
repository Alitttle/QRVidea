import { EntityManager } from 'typeorm';
import { ViewerToUser } from './entity/viewer-to-user.entity';
import { portResult, PortResultType } from '../common/common';

export const REAL_NAME_MAX_LENGTH = 32;
export const REAL_NAME_ONLY_MAIN_ACCOUNT_MSG = '仅主账号可设置姓名';
export const REAL_NAME_ONLY_MAIN_EXPORT_MSG = '仅主账号可导出用户列表';
export const REAL_NAME_DUPLICATE_MSG = '用户姓名重复，请更换后重试';
export const REAL_NAME_TOO_LONG_MSG = '用户姓名不能超过32个字符';

/** trim；空串表示未设置（不参与唯一性） */
export function normalizeRealName(input?: string | null): string {
  return (input ?? '').trim();
}

export function assertRealNameLength(realName: string): string | null {
  if (realName.length > REAL_NAME_MAX_LENGTH) {
    return REAL_NAME_TOO_LONG_MSG;
  }
  return null;
}

/**
 * 同一主账号下 real_name 不可重复（空值不参与）。
 * excludeViewerId：更新时排除自身。
 */
export async function findDuplicateRealName(
  manager: EntityManager,
  userId: string,
  realName: string,
  excludeViewerId?: string,
): Promise<ViewerToUser | null> {
  // 调用方已 trim（DTO Transform 或 whitelist normalizeRealName）
  if (!realName) {
    return null;
  }
  const qb = manager
    .createQueryBuilder(ViewerToUser, 'vtu')
    .where('vtu.userId = :userId', { userId })
    .andWhere('vtu.realName = :realName', { realName });
  if (excludeViewerId) {
    qb.andWhere('vtu.viewerId != :excludeViewerId', { excludeViewerId });
  }
  return qb.getOne();
}

/**
 * 追加数字后缀且不超姓名上限：`momo` + 1 → `momo1`；基名过长时截断基名。
 */
export function withNumericSuffix(base: string, n: number): string {
  const suffix = String(n);
  const maxBase = Math.max(0, REAL_NAME_MAX_LENGTH - suffix.length);
  return `${base.slice(0, maxBase)}${suffix}`;
}

/**
 * 账号内唯一姓名（D8 仍不可重复，但重名不再报错，而是在后面加数字）：
 * 以「real_name = desired」的 base 行上的 `name_index` 为水位，从 +1 起找第一个空号，
 * 并把新水位回写到该 base 行；没有 base 行（没人和它重名）则直接用 desired。
 */
export async function resolveUniqueRealName(
  manager: EntityManager,
  userId: string,
  desired: string,
  excludeViewerId?: string,
): Promise<string> {
  if (!desired) {
    return desired;
  }
  const notSelf = excludeViewerId ?? '';

  const baseRow = await manager
    .createQueryBuilder(ViewerToUser, 'vtu')
    .select(['vtu.id', 'vtu.nameIndex'])
    .where('vtu.userId = :userId', { userId })
    .andWhere('vtu.realName = :desired', { desired })
    .andWhere('vtu.viewerId != :excludeViewerId', {
      excludeViewerId: notSelf,
    })
    .getOne();

  if (!baseRow) {
    return desired;
  }

  // 从 base 行记录的水位 +1 开始找空号（正常情况下第一次即命中）
  let n = Math.max(1, baseRow.nameIndex || 1) + 1;
  for (;;) {
    const candidate = withNumericSuffix(desired, n);
    const taken = await manager
      .createQueryBuilder(ViewerToUser, 'vtu')
      .where('vtu.userId = :userId', { userId })
      .andWhere('vtu.realName = :candidate', { candidate })
      .andWhere('vtu.viewerId != :excludeViewerId', {
        excludeViewerId: notSelf,
      })
      .getOne();
    if (!taken) {
      break;
    }
    n += 1;
  }

  // 回写 base 行计数器，供下次从水位继续
  await manager.update(ViewerToUser, { id: baseRow.id }, { nameIndex: n });
  return withNumericSuffix(desired, n);
}

export function checkRealNameBadwords(
  _realName: string,
): Promise<PortResultType<{ badwords?: string[] }> | null> {
  return Promise.resolve(null);
}
