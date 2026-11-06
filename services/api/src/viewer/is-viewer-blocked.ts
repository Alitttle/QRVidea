import { EntityManager, In } from 'typeorm';
import { Viewer } from './entity/viewer.entity';
import { ViewerToUser } from './entity/viewer-to-user.entity';

/** 与 ViewerAuthGuard 拦截文案一致，观看端据此跳转 /forbidden */
export const VIEWER_BLOCKED_MESSAGE = '您已被拉黑，无法访问';

/**
 * 当前观众、或同商户下同一手机号的其他观众被限制访问时，视为已限制。
 * 避免后台限制的导入用户与观看端游客/微信账号 ID 不一致时绕过拦截。
 */
export async function isViewerBlockedForMerchant(
  manager: Pick<EntityManager, 'findOne' | 'find'>,
  options: { userId: string; viewerId: string; phone?: string | null },
): Promise<boolean> {
  const { userId, viewerId } = options;
  if (!userId || !viewerId) {
    return false;
  }

  const direct = await manager.findOne(ViewerToUser, {
    where: { viewerId, userId },
  });
  if (direct?.isBlocked) {
    return true;
  }

  let phone = options.phone?.trim() || '';
  if (!phone) {
    const viewer = await manager.findOne(Viewer, {
      where: { id: viewerId },
      select: { id: true, phone: true },
    });
    phone = viewer?.phone?.trim() || '';
  }
  if (!phone) {
    return false;
  }

  const samePhoneViewers = await manager.find(Viewer, {
    where: { phone },
    select: { id: true },
  });
  const otherIds = samePhoneViewers
    .map((item) => item.id)
    .filter((id) => id && id !== viewerId);
  if (otherIds.length === 0) {
    return false;
  }

  const blockedOther = await manager.findOne(ViewerToUser, {
    where: {
      userId,
      viewerId: In(otherIds),
      isBlocked: true,
    },
  });
  return Boolean(blockedOther);
}
