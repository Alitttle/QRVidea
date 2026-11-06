import { HealthRuleName, HealthRuleSeverity } from './health-rule.types';

/** B 端账号资源快照（T02 核心输出类型） */
export interface AccountResourceSnapshot {
  userid: string;
  company: string | null;
  owner: string | null;
  planName: string | null;
  storageUsed: number;
  storageLimit: number | null;
  storageUsagePercent: number | null;
  trafficUsed: number;
  trafficLimit: number | null;
  trafficUsagePercent: number | null;
  daysUntilExpire: number | null;
  isExpired: boolean;
  columnCount: number;
  customPageCount: number;
  videoCount: number;
  health: HealthRuleSeverity;
  triggeredRules: HealthRuleName[];
  advice: string;
  isInternal: boolean;
}

/** @deprecated 使用 AccountResourceSnapshot */
export type PlatformAccountSnapshot = AccountResourceSnapshot;

export interface PlatformAccountSnapshotPageResult {
  page: number;
  pageSize: number;
  total: number;
  list: AccountResourceSnapshot[];
}

export type AccountResourceSnapshotPageResult =
  PlatformAccountSnapshotPageResult;

export interface PlatformAccountHealthCounts {
  good: number;
  warn: number;
  bad: number;
  total: number;
}
