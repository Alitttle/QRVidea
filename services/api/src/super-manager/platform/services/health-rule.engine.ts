import {
  HealthRuleEngineResult,
  HealthRuleName,
  HealthRuleSeverity,
  HealthSignalInput,
} from './health-rule.types';
export { HealthRuleSeverity, HealthSignalInput } from './health-rule.types';

const DEFAULT_THRESHOLDS = {
  storageBad: 90,
  storageWarn: 70,
  expireWarnDays: 15,
} as const;

export class HealthRuleEngine {
  evaluate(signal: HealthSignalInput): HealthRuleEngineResult {
    const triggeredRules: HealthRuleName[] = [];

    if (signal.storageUsagePercent > DEFAULT_THRESHOLDS.storageBad) {
      triggeredRules.push('storage-bad');
    } else if (signal.storageUsagePercent > DEFAULT_THRESHOLDS.storageWarn) {
      triggeredRules.push('storage-warn');
    }

    if (signal.isExpired || this.isNegativeExpiry(signal.daysUntilExpire)) {
      triggeredRules.push('expired-bad');
    } else if (
      signal.daysUntilExpire !== null &&
      signal.daysUntilExpire <= DEFAULT_THRESHOLDS.expireWarnDays
    ) {
      triggeredRules.push('expire-soon-warn');
    }

    if (signal.tempConvertFailed) {
      triggeredRules.push('temp-convert-fail-bad');
    }

    return {
      level: this.resolveLevel(triggeredRules),
      triggeredRules,
      advice: this.resolveAdvice(signal, triggeredRules),
    };
  }

  private resolveLevel(triggeredRules: HealthRuleName[]): HealthRuleSeverity {
    if (
      triggeredRules.some((rule) =>
        ['storage-bad', 'expired-bad', 'temp-convert-fail-bad'].includes(rule),
      )
    ) {
      return HealthRuleSeverity.BAD;
    }

    if (triggeredRules.length > 0) {
      return HealthRuleSeverity.WARN;
    }

    return HealthRuleSeverity.GOOD;
  }

  private isNegativeExpiry(daysUntilExpire: number | null): boolean {
    return daysUntilExpire !== null && daysUntilExpire < 0;
  }

  private resolveAdvice(
    signal: HealthSignalInput,
    triggeredRules: HealthRuleName[],
  ): string {
    if (triggeredRules.includes('temp-convert-fail-bad')) {
      return '临时素材转正失败，请优先处理素材认领与转正流程。';
    }
    if (triggeredRules.includes('expired-bad')) {
      return '套餐或流量已过期，请尽快续费或升级。';
    }
    if (triggeredRules.includes('storage-bad')) {
      return `素材库容量 ${signal.storageUsagePercent.toFixed(1)}% 已超过风险阈值，请清理或升级套餐。`;
    }
    if (triggeredRules.includes('expire-soon-warn')) {
      return `套餐或流量将在 ${signal.daysUntilExpire ?? '-'} 天内到期，请提前续费。`;
    }
    if (triggeredRules.includes('storage-warn')) {
      return `素材库容量 ${signal.storageUsagePercent.toFixed(1)}% 进入观察区，建议提前治理。`;
    }
    return '资源健康状态正常。';
  }
}
