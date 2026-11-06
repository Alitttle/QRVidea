/**
 * PQYO-23196：防录屏身份按主账号 real_name 解析（D3/D4/D13/D14/D20/D21）。
 * 行为测试：mock DataSource，调用 service 方法。
 */
jest.mock('../common/initRedis', () => {
  const store = new Map<string, string>();
  const mockRedis = {
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    setex: jest.fn(async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
      return 'OK';
    }),
    del: jest.fn(async (key: string) => {
      const existed = store.delete(key);
      return existed ? 1 : 0;
    }),
    __store: store,
    __reset: () => store.clear(),
  };
  return {
    __esModule: true,
    default: jest.fn().mockResolvedValue(mockRedis),
    __mockRedis: mockRedis,
  };
});

import { VideoColumnService } from './video-column.service';
import { resolveDisplayName } from '../viewer/utils/resolve-display-name';
import { buildColumnAntiRecordIdentity } from './anti-record-config';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const initRedisModule = require('../common/initRedis') as {
  __mockRedis: {
    get: jest.Mock;
    setex: jest.Mock;
    del: jest.Mock;
    __store: Map<string, string>;
    __reset: () => void;
  };
};

/**
 * VideoColumnService 构造依赖多；对 getAntiRecordIdentity 用轻量 stub：
 * 直接基于 prototype 挂上 defaultDataSource.manager mock。
 */
function makeServiceWithManager(manager: any): VideoColumnService {
  const svc = Object.create(VideoColumnService.prototype) as VideoColumnService;
  (svc as any).defaultDataSource = { manager };
  return svc;
}

describe('getAntiRecordIdentity behavioral (D13/D14)', () => {
  beforeEach(() => {
    initRedisModule.__mockRedis.__reset();
    jest.clearAllMocks();
  });

  it('有 realName → identity 用 resolveDisplayName 优先真名', async () => {
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'v1',
          nickname: '昵称',
          phone: '13812345678',
        })
        .mockResolvedValueOnce({ id: 'link', realName: '真名' }),
    };
    const svc = makeServiceWithManager(manager);
    const parts = await svc.getAntiRecordIdentity('v1', 'owner-u1');
    expect(parts).toEqual({
      displayName: resolveDisplayName('真名', '昵称'),
      phoneLast4: '5678',
    });
    expect(
      buildColumnAntiRecordIdentity(parts.displayName, parts.phoneLast4),
    ).toBe('真名-5678');
  });

  it('D4：realName 空 → 回退 nickname；phoneLast4 仅后四位', async () => {
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'v1',
          nickname: '昵称',
          phone: '13812345678',
        })
        .mockResolvedValueOnce({ id: 'link', realName: '' }),
    };
    const svc = makeServiceWithManager(manager);
    const parts = await svc.getAntiRecordIdentity('v1', 'owner-u1');
    expect(parts).toEqual({ displayName: '昵称', phoneLast4: '5678' });
  });

  it('D13：查 ViewerToUser 时传 ownerUserId', async () => {
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({ id: 'v1', nickname: 'n', phone: '' })
        .mockResolvedValueOnce({ id: 'link', realName: '名' }),
    };
    const svc = makeServiceWithManager(manager);
    await svc.getAntiRecordIdentity('viewer-1', 'owner-99');
    expect(manager.findOne.mock.calls[1][1].where).toEqual({
      viewerId: 'viewer-1',
      userId: 'owner-99',
    });
  });

  it('同参第二次调用走缓存，不再查库', async () => {
    const manager = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'v1',
          nickname: '昵称',
          phone: '13812345678',
        })
        .mockResolvedValueOnce({ id: 'link', realName: '真名' }),
    };
    const svc = makeServiceWithManager(manager);
    const first = await svc.getAntiRecordIdentity('v1', 'owner-u1');
    const second = await svc.getAntiRecordIdentity('v1', 'owner-u1');
    expect(first).toEqual({ displayName: '真名', phoneLast4: '5678' });
    expect(second).toEqual(first);
    expect(manager.findOne).toHaveBeenCalledTimes(2);
  });


});

describe('anti-record controller wiring (compile + call)', () => {
  it('import controller 必须可编译；无 vid 走 ForColumn(viewer, rid, undefined)', async () => {
    const { VideoColumnController } = await import('./video-column.controller');
    const videoColumnService = {
      getAntiRecordIdentityForColumn: jest
        .fn()
        .mockResolvedValue({ displayName: '真名', phoneLast4: '' }),
    };
    const ctrl = new VideoColumnController(
      videoColumnService as any,
      {} as any,
    );
    const req = { user: { id: 'viewer-1' } } as any;
    await ctrl.getAntiRecordIdentity(
      { rid: 'rid-abc' } as any,
      {} as any,
      req,
    );
    expect(videoColumnService.getAntiRecordIdentityForColumn).toHaveBeenCalledWith(
      'viewer-1',
      'rid-abc',
      undefined,
    );
  });

  it('带 vid 的 Query DTO 传入 ForColumn 第三参', async () => {
    const { VideoColumnController } = await import('./video-column.controller');
    const videoColumnService = {
      getAntiRecordIdentityForColumn: jest
        .fn()
        .mockResolvedValue({ displayName: '真名', phoneLast4: '5678' }),
    };
    const ctrl = new VideoColumnController(
      videoColumnService as any,
      {} as any,
    );
    const req = { user: { id: 'viewer-1' } } as any;
    await ctrl.getAntiRecordIdentity(
      { rid: 'rid-abc' } as any,
      { vid: 'abcdefghij1234567890' } as any,
      req,
    );
    expect(videoColumnService.getAntiRecordIdentityForColumn).toHaveBeenCalledWith(
      'viewer-1',
      'rid-abc',
      'abcdefghij1234567890',
    );
  });
});

describe('D20 marquee 不查库 — 行为：模块无 ViewerToUser 依赖', () => {
  it('marquee.service 模块导出可加载且不依赖 ViewerToUser 符号', async () => {
    const marquee = await import('../video/marquee.service');
    expect(marquee.MarqueeService).toBeDefined();
    const proto = marquee.MarqueeService.prototype;
    const names = Object.getOwnPropertyNames(proto).join(',');
    expect(names).not.toMatch(/ViewerToUser|realName/i);
  });
});
