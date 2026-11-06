import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  buildCustomPageWatchEoPrefix,
  buildCustomPageWatchUrl,
  buildMaterialWatchEoUrls,
  buildMaterialWatchUrl,
  WatchCdnPurgeService,
} from './watch-cdn-purge.service';
import { CdnService } from './cdn.service';
import { EoClientService } from '../custom-domain/eo/eo-client.service';
import { EoConfigService } from '../custom-domain/eo/eo-config.service';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { CustomDomainStatus } from '../custom-domain/enum/custom-domain-status.enum';
import { UnionUserManager } from '../resource-check/union-user-manager.service';
import { EO_WATCH_PURGE_QUEUE } from '../common/redisStaticVal';
import { outputLogger } from '../common/initLogger';

const mockRpush = jest.fn().mockResolvedValue(1);
const mockLrange = jest.fn().mockResolvedValue([]);
const mockLtrim = jest.fn().mockResolvedValue('OK');

const mockLrem = jest.fn().mockResolvedValue(1);

const redisMock = {
  rpush: mockRpush,
  lrange: mockLrange,
  ltrim: mockLtrim,
  lrem: mockLrem,
};

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    watchDomain: 'https://test-watch.cuplayer.com',
  },
  env: 'production',
}));

describe('WatchCdnPurgeService', () => {
  let service: WatchCdnPurgeService;
  const cdnService = { del: jest.fn().mockResolvedValue({}) };
  const eoClient = {
    createPurgeTask: jest.fn().mockResolvedValue({ JobId: 'job-1' }),
  };
  const eoConfigService = {
    isZoneConfigured: jest.fn().mockReturnValue(true),
    getConfig: jest.fn().mockReturnValue({ zoneId: 'zone-test' }),
  };
  const customDomainRepository = { find: jest.fn() };
  const unionUserManager = {
    getUnionIdByVodUserId: jest.fn().mockResolvedValue('union-1'),
  };

  const collectPurgeCalls = () =>
    eoClient.createPurgeTask.mock.calls.map(
      (call) =>
        call[0] as {
          zoneId: string;
          type: string;
          method: string;
          targets: string[];
        },
    );
  const purgeCallsOfType = (type: string) =>
    collectPurgeCalls().filter((call) => call.type === type);

  const collectSubmittedEoPurgeTargets = () =>
    collectPurgeCalls().flatMap((call) => call.targets);

  const materialPayload = (materialId: string) =>
    JSON.stringify({ kind: 'material', userId: 'user-1', materialId });

  const enableCustomDomain = () =>
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

  beforeEach(async () => {
    jest.clearAllMocks();
    // clearAllMocks 不清除 implementation，显式复位默认值，避免用例间实现泄漏
    mockRpush.mockResolvedValue(1);
    mockLrange.mockResolvedValue([]);
    mockLtrim.mockResolvedValue('OK');
    mockLrem.mockResolvedValue(1);
    cdnService.del.mockResolvedValue({});
    eoClient.createPurgeTask.mockResolvedValue({ JobId: 'job-1' });
    eoConfigService.isZoneConfigured.mockReturnValue(true);
    eoConfigService.getConfig.mockReturnValue({ zoneId: 'zone-test' });
    customDomainRepository.find.mockResolvedValue([]);
    unionUserManager.getUnionIdByVodUserId.mockResolvedValue('union-1');
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchCdnPurgeService,
        { provide: CdnService, useValue: cdnService },
        { provide: EoClientService, useValue: eoClient },
        { provide: EoConfigService, useValue: eoConfigService },
        {
          provide: getRepositoryToken(CustomDomain, 'polyv'),
          useValue: customDomainRepository,
        },
        { provide: UnionUserManager, useValue: unionUserManager },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redisMock,
        },
      ],
    }).compile();
    service = module.get(WatchCdnPurgeService);
  });

  it('enqueues EO column purge instead of calling EO API immediately', async () => {
    await service.purgeColumnPages([{ rid: 'abcd1234', userId: 'user-1' }]);

    expect(cdnService.del).toHaveBeenCalledWith([
      'https://test-watch.cuplayer.com/column/abcd1234',
    ]);
    expect(mockRpush).toHaveBeenCalledWith(
      EO_WATCH_PURGE_QUEUE,
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
    );
    expect(eoClient.createPurgeTask).not.toHaveBeenCalled();
  });

  it('enqueues EO custom-page purge instead of calling EO API immediately', async () => {
    await service.purgeCustomPages([
      {
        userId: 'user-1',
        materialPath:
          'https://test-material.cuplayer.net/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
      },
    ]);

    expect(cdnService.del).toHaveBeenCalledWith([
      'https://test-watch.cuplayer.com/custom-page/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
    ]);
    expect(mockRpush).toHaveBeenCalledWith(
      EO_WATCH_PURGE_QUEUE,
      JSON.stringify({
        kind: 'custom_page',
        userId: 'user-1',
        materialPath:
          'https://test-material.cuplayer.net/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
      }),
    );
    expect(eoClient.createPurgeTask).not.toHaveBeenCalled();
  });

  it('flush merges queued items into one EO purge request', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
      JSON.stringify({
        kind: 'custom_page',
        userId: 'user-1',
        materialPath:
          '/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
      }),
    ]);
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

    await service.flushEoPurgeQueue();

    expect(mockLtrim).not.toHaveBeenCalled();
    expect(mockLrem).toHaveBeenCalledWith(
      EO_WATCH_PURGE_QUEUE,
      1,
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
    );
    expect(mockLrem).toHaveBeenCalledWith(
      EO_WATCH_PURGE_QUEUE,
      1,
      JSON.stringify({
        kind: 'custom_page',
        userId: 'user-1',
        materialPath:
          '/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
      }),
    );
    expect(eoClient.createPurgeTask).toHaveBeenCalledTimes(1);
    expect(eoClient.createPurgeTask).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      type: 'purge_prefix',
      method: 'delete',
      targets: [
        'https://video.example.com/column/abcd1234/',
        'https://video.example.com/custom-page/user-1/uploadmaterial/20250612/custom-page/page-id/',
      ],
    });
  });

  it('flush skips EO API when account has no enabled custom domain', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
    ]);
    customDomainRepository.find.mockResolvedValue([]);

    await service.flushEoPurgeQueue();

    expect(eoClient.createPurgeTask).not.toHaveBeenCalled();
  });

  it('flush splits targets into batches of 10 with at most 20 EO requests', async () => {
    const queueItems = Array.from({ length: 25 }, (_, index) =>
      JSON.stringify({
        kind: 'column',
        userId: 'user-1',
        rid: `rid-${index}`,
      }),
    );
    mockLrange.mockResolvedValue(queueItems);
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

    await service.flushEoPurgeQueue();

    expect(eoClient.createPurgeTask).toHaveBeenCalledTimes(3);
    expect(eoClient.createPurgeTask.mock.calls[0][0].targets).toHaveLength(10);
    expect(eoClient.createPurgeTask.mock.calls[1][0].targets).toHaveLength(10);
    expect(eoClient.createPurgeTask.mock.calls[2][0].targets).toHaveLength(5);
  });

  it('enqueues EO material purge instead of calling EO API immediately（只刷 1 条，不带 entry=qrcode）', async () => {
    await service.purgeMaterialPages([
      {
        materialId: '6547b8cf-cb78-43a7-9700-5636f1199afe',
        ccUserId: 'cc-user-1',
      },
    ]);

    // 平台默认观看域：网宿按 URL 刷新；`entry=qrcode` 只是统计用来源参数，不参与缓存键，不单独刷
    expect(cdnService.del).toHaveBeenCalledWith([
      'https://test-watch.cuplayer.com/material/6547b8cf-cb78-43a7-9700-5636f1199afe',
    ]);
    expect(
      (cdnService.del.mock.calls[0][0] as string[]).some((url) =>
        url.includes('entry=qrcode'),
      ),
    ).toBe(false);
    // 自定义域名：ccUserId → unionid 后入队，EO 目录刷新由 worker 批量执行
    expect(unionUserManager.getUnionIdByVodUserId).toHaveBeenCalledWith(
      'cc-user-1',
    );
    expect(mockRpush).toHaveBeenCalledWith(
      EO_WATCH_PURGE_QUEUE,
      JSON.stringify({
        kind: 'material',
        userId: 'union-1',
        materialId: '6547b8cf-cb78-43a7-9700-5636f1199afe',
      }),
    );
    expect(eoClient.createPurgeTask).not.toHaveBeenCalled();
  });

  it('material purge：映射不到 unionid 时只刷平台默认域，不入 EO 队列', async () => {
    unionUserManager.getUnionIdByVodUserId.mockResolvedValue(null);

    await service.purgeMaterialPages([
      { materialId: 'mid-1', ccUserId: 'cc-user-x' },
    ]);

    expect(cdnService.del).toHaveBeenCalledWith([
      'https://test-watch.cuplayer.com/material/mid-1',
    ]);
    expect(mockRpush).not.toHaveBeenCalled();
  });

  it('material purge：materialId 为空不入队（不刷出坏 URL）', async () => {
    await service.purgeMaterialPages([{ materialId: '  ', ccUserId: 'cc-1' }]);

    expect(cdnService.del).not.toHaveBeenCalled();
    expect(mockRpush).not.toHaveBeenCalled();
  });

  it('flush 把 material 队列项刷成自定义域名的素材页精确 URL（purge_url 只 1 条，且不出现 purge_prefix）', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({
        kind: 'material',
        userId: 'user-1',
        materialId: 'mid-1',
      }),
    ]);
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

    await service.flushEoPurgeQueue();

    // 素材预览页是 SSR（非目录式产物），必须用 purge_url 精确刷；
    // 目录前缀 purge_prefix 命中不了该页（R-F1）；`entry=qrcode` 只是统计参数，不参与缓存键，不单独刷（R-F1 修订）
    expect(eoClient.createPurgeTask).toHaveBeenCalledTimes(1);
    expect(eoClient.createPurgeTask).toHaveBeenCalledWith({
      zoneId: 'zone-test',
      type: 'purge_url',
      method: 'delete',
      targets: ['https://video.example.com/material/mid-1'],
    });
    expect(purgeCallsOfType('purge_prefix')).toHaveLength(0);
  });

  it('flush 分组提交：column（purge_prefix）与 material（purge_url）不混批', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
      JSON.stringify({
        kind: 'material',
        userId: 'user-1',
        materialId: 'mid-1',
      }),
    ]);
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

    await service.flushEoPurgeQueue();

    // 不同 Type 不能混在一个 CreatePurgeTask 请求里
    const prefixCalls = purgeCallsOfType('purge_prefix');
    const urlCalls = purgeCallsOfType('purge_url');
    expect(eoClient.createPurgeTask).toHaveBeenCalledTimes(2);
    expect(prefixCalls).toHaveLength(1);
    expect(prefixCalls[0]).toEqual({
      zoneId: 'zone-test',
      type: 'purge_prefix',
      method: 'delete',
      targets: ['https://video.example.com/column/abcd1234/'],
    });
    expect(urlCalls).toHaveLength(1);
    expect(urlCalls[0]).toEqual({
      zoneId: 'zone-test',
      type: 'purge_url',
      method: 'delete',
      targets: ['https://video.example.com/material/mid-1'],
    });
  });

  it('flush 分组提交：custom_page（purge_prefix）与 material（purge_url）不混批', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({
        kind: 'custom_page',
        userId: 'user-1',
        materialPath:
          '/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
      }),
      JSON.stringify({
        kind: 'material',
        userId: 'user-1',
        materialId: 'mid-1',
      }),
    ]);
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

    await service.flushEoPurgeQueue();

    const prefixCalls = purgeCallsOfType('purge_prefix');
    const urlCalls = purgeCallsOfType('purge_url');
    expect(eoClient.createPurgeTask).toHaveBeenCalledTimes(2);
    expect(prefixCalls).toHaveLength(1);
    expect(prefixCalls[0].targets).toEqual([
      'https://video.example.com/custom-page/user-1/uploadmaterial/20250612/custom-page/page-id/',
    ]);
    expect(urlCalls).toHaveLength(1);
    expect(urlCalls[0].targets).toEqual([
      'https://video.example.com/material/mid-1',
    ]);
  });

  it('flush 素材 URL 目标仍按每请求 ≤10 个 target 分片', async () => {
    // 每个素材只产出 1 条 URL → 12 个素材得到 12 个 target
    const queueItems = Array.from({ length: 12 }, (_, index) =>
      JSON.stringify({
        kind: 'material',
        userId: 'user-1',
        materialId: `mid-${index}`,
      }),
    );
    mockLrange.mockResolvedValue(queueItems);
    customDomainRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        aliasNameNormalized: 'video.example.com',
        status: CustomDomainStatus.ENABLED,
      },
    ]);

    await service.flushEoPurgeQueue();

    // 12 个素材 × 1 条 URL = 12 个 target → 10 + 2 两个请求
    const urlCalls = purgeCallsOfType('purge_url');
    expect(eoClient.createPurgeTask).toHaveBeenCalledTimes(2);
    expect(urlCalls).toHaveLength(2);
    expect(urlCalls[0].targets).toHaveLength(10);
    expect(urlCalls[1].targets).toHaveLength(2);
  });

  it('buildMaterialWatchUrl 映射平台默认观看域的素材预览页地址', () => {
    expect(buildMaterialWatchUrl('mid-1')).toBe(
      'https://test-watch.cuplayer.com/material/mid-1',
    );
    expect(buildMaterialWatchUrl('')).toBeNull();
  });

  it('buildMaterialWatchEoUrls 自定义域名只产出 1 条精确 URL（不带 ?entry=qrcode）', () => {
    expect(buildMaterialWatchEoUrls('video.example.com', 'mid-1')).toEqual([
      'https://video.example.com/material/mid-1',
    ]);
    expect(buildMaterialWatchEoUrls('video.example.com', '')).toEqual([]);
  });

  it('buildCustomPageWatchEoPrefix maps material path to watch proxy prefix', () => {
    expect(
      buildCustomPageWatchEoPrefix(
        'video.example.com',
        '/user-1/uploadmaterial/20250612/custom-page/page-id/index.html',
      ),
    ).toBe(
      'https://video.example.com/custom-page/user-1/uploadmaterial/20250612/custom-page/page-id/',
    );
  });

  it('buildCustomPageWatchUrl maps material path to default watch domain url', () => {
    expect(
      buildCustomPageWatchUrl(
        'p7db5b91c3/uploadmaterial/custom-page/page-id/index.html',
      ),
    ).toBe(
      'https://test-watch.cuplayer.com/custom-page/p7db5b91c3/uploadmaterial/custom-page/page-id/index.html',
    );
  });

  // -------------------------------------------------------------------------
  // R-N1（最小版）：提交成功的项才出队（精确 LREM）；预算不足 / 抛错 / FailedList 的项留在队列
  // -------------------------------------------------------------------------
  it('flush：成功提交的项按原始 payload 精确 LREM，不再整窗 ltrim', async () => {
    const payloads = [
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
      materialPayload('mid-1'),
    ];
    mockLrange.mockResolvedValue(payloads);
    enableCustomDomain();

    await service.flushEoPurgeQueue();

    expect(mockLtrim).not.toHaveBeenCalled();
    expect(mockLrem).toHaveBeenCalledTimes(2);
    for (const payload of payloads) {
      expect(mockLrem).toHaveBeenCalledWith(EO_WATCH_PURGE_QUEUE, 1, payload);
    }
  });

  it('flush：同一 payload 多次出现时用 LREM count=1 各删一个', async () => {
    const payload = JSON.stringify({
      kind: 'column',
      userId: 'user-1',
      rid: 'abcd1234',
    });
    mockLrange.mockResolvedValue([payload, payload]);
    enableCustomDomain();

    await service.flushEoPurgeQueue();

    const removed = mockLrem.mock.calls.filter((call) => call[2] === payload);
    expect(removed).toHaveLength(2);
    expect(mockLrem.mock.calls.every((call) => call[1] === 1)).toBe(true);
  });

  it('flush：请求预算被 prefix 组吃满时未提交项不出队，第二次 flush 仍能提交并出队（不丢）', async () => {
    const columnPayloads = Array.from({ length: 191 }, (_, index) =>
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: `rid-${index}` }),
    );
    const materialPayloads = [materialPayload('mid-1'), materialPayload('mid-2')];
    mockLrange.mockResolvedValue([...columnPayloads, ...materialPayloads]);
    enableCustomDomain();

    await service.flushEoPurgeQueue();

    // prefix 组 191 个 target → 20 个请求把整轮预算用尽 → material 组一个请求都发不出
    expect(purgeCallsOfType('purge_url')).toHaveLength(0);
    for (const payload of materialPayloads) {
      expect(mockLrem).not.toHaveBeenCalledWith(
        EO_WATCH_PURGE_QUEUE,
        1,
        payload,
      );
    }

    // 下一次 flush：未提交的 material 项仍在队列 → 提交并出队（只延后不丢）
    mockLrem.mockClear();
    mockLrange.mockResolvedValue(materialPayloads);

    await service.flushEoPurgeQueue();

    expect(purgeCallsOfType('purge_url')).toHaveLength(1);
    for (const payload of materialPayloads) {
      expect(mockLrem).toHaveBeenCalledWith(EO_WATCH_PURGE_QUEUE, 1, payload);
    }
  });

  it('flush：EO 批次抛错时对应队列项不出队', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
    ]);
    enableCustomDomain();
    eoClient.createPurgeTask.mockRejectedValue(new Error('EO boom'));

    await service.flushEoPurgeQueue();

    expect(mockLrem).not.toHaveBeenCalled();
    expect(mockLtrim).not.toHaveBeenCalled();
  });

  it('flush：EO 返回 FailedList 的 target 不算成功，对应项不出队', async () => {
    mockLrange.mockResolvedValue([
      JSON.stringify({ kind: 'column', userId: 'user-1', rid: 'abcd1234' }),
    ]);
    enableCustomDomain();
    eoClient.createPurgeTask.mockResolvedValue({
      JobId: 'job-1',
      FailedList: [{ Target: 'https://video.example.com/column/abcd1234/' }],
    });

    await service.flushEoPurgeQueue();

    expect(mockLrem).not.toHaveBeenCalled();
  });
});
