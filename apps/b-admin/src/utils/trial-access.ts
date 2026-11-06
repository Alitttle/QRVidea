/**
 * 14 天免费试用的统一版本判断入口。
 *
 * 规则（唯一口径，页面入口、试用页与提交动作都必须走这里）：
 * - 未登录 / 未开通套餐 / 免费包：允许，试用内容固定为「专业版」；
 * - 当前已是专业版：允许（续用同一档权益）；
 * - 当前是经典版 / 卓越版 / 企业版：不允许，入口隐藏且提交被拒。
 */
import {
  PLAN_TRIAL_DAYS,
  PLAN_TRIAL_TIER_ID,
  getTrialTier,
  resolvePlanTierIdByProductId,
} from '../constants/plan-mx.ts';
import type { PlanTierId } from '../constants/plan-mx.ts';
import { resolveLegacyProductIdFromPackageType } from './cuplayer-package-helper.ts';
import type { PackageTypeLike } from './cuplayer-package-helper.ts';

export type TrialAccessCode = 'prospect' | 'pro' | 'higher_plan';

export interface TrialAccess {
  allowed: boolean;
  code: TrialAccessCode;
  /** 试用固定面向的档位 */
  tierId: PlanTierId;
  trialDays: number;
  /** 不允许时的提示文案 key（plan_mx.*） */
  titleKey: string;
  descKey: string;
}

const HIGHER_TIER_IDS: PlanTierId[] = ['classic', 'excellent', 'enterprise'];

export function resolveTrialAccess(
  packageType?: PackageTypeLike | null,
): TrialAccess {
  const base = {
    tierId: PLAN_TRIAL_TIER_ID,
    trialDays: PLAN_TRIAL_DAYS,
  } as const;
  const legacy = resolveLegacyProductIdFromPackageType(packageType ?? null);

  if (legacy === 'free' || legacy === null) {
    return { ...base, allowed: true, code: 'prospect', titleKey: '', descKey: '' };
  }

  const tierId = resolvePlanTierIdByProductId(legacy);
  if (tierId === PLAN_TRIAL_TIER_ID) {
    return { ...base, allowed: true, code: 'pro', titleKey: '', descKey: '' };
  }
  if (tierId && HIGHER_TIER_IDS.includes(tierId)) {
    return {
      ...base,
      allowed: false,
      code: 'higher_plan',
      titleKey: 'trial_blocked_title',
      descKey: 'trial_blocked_desc',
    };
  }

  // 未知包类型：保守放行到专业版试用，但记录来源便于排查
  return { ...base, allowed: true, code: 'prospect', titleKey: '', descKey: '' };
}

export function canStartTrial(packageType?: PackageTypeLike | null): boolean {
  return resolveTrialAccess(packageType).allowed;
}

export { getTrialTier };
