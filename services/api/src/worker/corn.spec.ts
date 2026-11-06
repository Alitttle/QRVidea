jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'cloud',
    cdnEnabled: true,
  },
}));

import 'reflect-metadata';
import config from '../config';
import { TasksService } from './corn';
import { PlatformAuditService } from '../super-manager/platform/services/platform-audit.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { WangsuTrafficService } from '../wangsu/wangsu-traffic.service';

/**
 * TasksService 的构造参数按 `design:paramtypes` 定位，避免手写位置在合并后错位。
 * 私有化 CDN 跳过用例一次注入多个依赖；墨西哥审计用例只替换一个依赖。
 */
const paramTypes = (Reflect.getMetadata('design:paramtypes', TasksService) ??
  []) as unknown[];

const buildTasksService = (
  dependency: unknown,
  type: unknown,
  extra: ReadonlyArray<readonly [unknown, unknown]> = [],
): TasksService => {
  const overrides = new Map<unknown, unknown>([[type, dependency], ...extra]);
  if (paramTypes.length === 0) {
    throw new Error(
      'TasksService 的 design:paramtypes 未生成，无法定位注入位置',
    );
  }
  const missing = [...overrides.keys()].filter(
    (token) => paramTypes.indexOf(token) < 0,
  );
  if (missing.length > 0) {
    throw new Error(
      `TasksService 的构造参数里找不到 ${missing
        .map((token) => String((token as { name?: string })?.name))
        .join(', ')}`,
    );
  }
  const args = paramTypes.map((token) =>
    overrides.has(token) ? overrides.get(token) : ({} as any),
  ) as unknown as ConstructorParameters<typeof TasksService>;
  return new TasksService(...args);
};

describe('TasksService', () => {
  const wangsuTrafficService = {
    syncTrafficFromAccessLogs: jest.fn(),
  };
  const userResourceAvailableService = {
    delZeroTrafficUserCdnCache: jest.fn(),
  };
  const materialCdnService = {
    refreshUserDirectories: jest.fn(),
  };

  function createService() {
    return buildTasksService(wangsuTrafficService, WangsuTrafficService, [
      [UserResourceAvailableService, userResourceAvailableService],
      [MaterialCdnService, materialCdnService],
    ]);
  }

  beforeEach(() => {
    (config as { deployMode: string }).deployMode = 'cloud';
    (config as { cdnEnabled: boolean }).cdnEnabled = true;
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(createService()).toBeDefined();
  });

  it('syncWangsuVodTraffic skips when private && !cdnEnabled', async () => {
    (config as { deployMode: string }).deployMode = 'private';
    (config as { cdnEnabled: boolean }).cdnEnabled = false;
    const service = createService();
    await service.syncWangsuVodTraffic();
    expect(
      wangsuTrafficService.syncTrafficFromAccessLogs,
    ).not.toHaveBeenCalled();
  });

  it('syncWangsuVodTraffic runs when cloud', async () => {
    wangsuTrafficService.syncTrafficFromAccessLogs.mockResolvedValue({
      userCount: 0,
    });
    const service = createService();
    await service.syncWangsuVodTraffic();
    expect(wangsuTrafficService.syncTrafficFromAccessLogs).toHaveBeenCalledWith(
      'mp4',
    );
    expect(wangsuTrafficService.syncTrafficFromAccessLogs).toHaveBeenCalledWith(
      'm3u8',
    );
  });

  it('refreshZeroTrafficUserCdn skips when private && !cdnEnabled', async () => {
    (config as { deployMode: string }).deployMode = 'private';
    (config as { cdnEnabled: boolean }).cdnEnabled = false;
    const service = createService();
    await service.refreshZeroTrafficUserCdn();
    expect(
      userResourceAvailableService.delZeroTrafficUserCdnCache,
    ).not.toHaveBeenCalled();
  });

  it('should sync platform audit alerts via platform audit service', async () => {
    const platformAuditService = {
      syncDailyAlerts: jest.fn().mockResolvedValue(undefined),
    };

    const service = buildTasksService(
      platformAuditService,
      PlatformAuditService,
    );

    await service.syncPlatformAuditAlerts();
    expect(platformAuditService.syncDailyAlerts).toHaveBeenCalled();
  });
});
