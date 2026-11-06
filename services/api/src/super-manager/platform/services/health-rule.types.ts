export enum HealthRuleSeverity {
  GOOD = 'good',
  WARN = 'warn',
  BAD = 'bad',
}

export interface HealthSignalInput {
  storageUsagePercent: number;
  daysUntilExpire: number | null;
  isExpired: boolean;
  tempConvertFailed: boolean;
}

export type HealthRuleName =
  | 'storage-bad'
  | 'storage-warn'
  | 'expired-bad'
  | 'expire-soon-warn'
  | 'temp-convert-fail-bad';

export interface HealthRuleEngineResult {
  level: HealthRuleSeverity;
  triggeredRules: HealthRuleName[];
  advice: string;
}
