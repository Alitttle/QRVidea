/**
 * D21：合并后的 ForColumn(viewerId, rid, vid?) 按生效配置裁剪 phoneLast4（缓存之后）。
 */
import { HttpException, HttpStatus } from '@nestjs/common';
import { VideoColumnService } from './video-column.service';
import {
  toAntiRecordExtLike,
  type ColumnAntiRecordConfig,
} from './anti-record-config';

function makeSvc(overrides: Record<string, unknown> = {}): VideoColumnService {
  const svc = Object.create(VideoColumnService.prototype) as VideoColumnService;
  Object.assign(svc, overrides);
  return svc;
}

describe('getAntiRecordIdentityForColumn phone filter (D21 merged)', () => {
  const cachedParts = { displayName: '真名', phoneLast4: '5678' };
  const owner = 'abcdefghij';
  const vidInColumn = `${owner}1234567890`;

  it('无 vid：专栏开启 + marquee nicknamePhone → 下发 phoneLast4（旧客户端兼容）', async () => {
    const config: ColumnAntiRecordConfig = {
      enabled: true,
      type: 'marquee',
      marqueeType: 'nicknamePhone',
    };
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity: jest.fn().mockResolvedValue({ ...cachedParts }),
      videoColumnRepository: {
        findOne: jest.fn().mockResolvedValue({
          columnId: 1,
          antiRecordConfig: JSON.stringify(config),
        }),
      },
    });
    const out = await svc.getAntiRecordIdentityForColumn('v1', 'rid-1');
    expect(out).toEqual({ displayName: '真名', phoneLast4: '5678' });
    expect(svc.getAntiRecordIdentity).toHaveBeenCalledWith('v1', owner);
  });

  it('无 vid：专栏开启 + 仅 nickname → phoneLast4 空串', async () => {
    const config: ColumnAntiRecordConfig = {
      enabled: true,
      type: 'marquee',
      marqueeType: 'nickname',
    };
    const getAntiRecordIdentity = jest
      .fn()
      .mockResolvedValue({ ...cachedParts });
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity,
      videoColumnRepository: {
        findOne: jest.fn().mockResolvedValue({
          columnId: 1,
          antiRecordConfig: JSON.stringify(config),
        }),
      },
    });
    const out = await svc.getAntiRecordIdentityForColumn('v1', 'rid-1');
    expect(out).toEqual({ displayName: '真名', phoneLast4: '' });
    await expect(getAntiRecordIdentity.mock.results[0].value).resolves.toEqual(
      cachedParts,
    );
  });

  it('有 vid + 专栏配置命中 → 按专栏配置裁剪', async () => {
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity: jest.fn().mockResolvedValue({ ...cachedParts }),
      resolveEffectiveAntiRecordExt: jest.fn().mockResolvedValue(
        toAntiRecordExtLike({
          enabled: true,
          type: 'marquee',
          marqueeType: 'nicknamePhone',
        }),
      ),
    });
    const out = await svc.getAntiRecordIdentityForColumn(
      'v1',
      'rid-1',
      vidInColumn,
    );
    expect(out).toEqual({ displayName: '真名', phoneLast4: '5678' });
    expect((svc as any).resolveEffectiveAntiRecordExt).toHaveBeenCalledWith(
      vidInColumn,
      'rid-1',
    );
  });

  it('有 vid + 专栏未命中 → 回落视频 ext（nickname → 空 phoneLast4）', async () => {
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity: jest.fn().mockResolvedValue({ ...cachedParts }),
      resolveEffectiveAntiRecordExt: jest.fn().mockResolvedValue({
        marqueeEnabled: 'Y',
        marqueeType: 'nickname',
        watermarkEnabled: 'N',
      }),
    });
    const out = await svc.getAntiRecordIdentityForColumn(
      'v1',
      'rid-1',
      vidInColumn,
    );
    expect(out).toEqual({ displayName: '真名', phoneLast4: '' });
  });

  it('有 vid + 专栏未命中 + 视频 watermark nicknamePhone → 下发', async () => {
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity: jest.fn().mockResolvedValue({ ...cachedParts }),
      resolveEffectiveAntiRecordExt: jest.fn().mockResolvedValue({
        marqueeEnabled: 'N',
        watermarkEnabled: 'Y',
        watermarkType: 'nicknamePhone',
      }),
    });
    const out = await svc.getAntiRecordIdentityForColumn(
      'v1',
      'rid-1',
      vidInColumn,
    );
    expect(out).toEqual({ displayName: '真名', phoneLast4: '5678' });
  });

  it('vid 前 10 位与专栏 owner 不一致 → 400', async () => {
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity: jest.fn(),
    });
    try {
      await svc.getAntiRecordIdentityForColumn('v1', 'rid-1', 'wrongownerXXXX');
      fail('expected HttpException');
    } catch (e) {
      expect(e).toBeInstanceOf(HttpException);
      expect((e as HttpException).getStatus()).toBe(HttpStatus.BAD_REQUEST);
    }
    expect(svc.getAntiRecordIdentity).not.toHaveBeenCalled();
  });

  it('同缓存：第二次 ForColumn 仍调用 getAntiRecordIdentity（由 @RedisCache 去重）', async () => {
    const getAntiRecordIdentity = jest
      .fn()
      .mockResolvedValue({ ...cachedParts });
    const config: ColumnAntiRecordConfig = {
      enabled: true,
      type: 'watermark',
      watermarkType: 'nickname',
    };
    const svc = makeSvc({
      getUserIdByColumnRid: jest.fn().mockResolvedValue(owner),
      getAntiRecordIdentity,
      videoColumnRepository: {
        findOne: jest.fn().mockResolvedValue({
          antiRecordConfig: JSON.stringify(config),
        }),
      },
    });
    await svc.getAntiRecordIdentityForColumn('v1', 'rid-1');
    await svc.getAntiRecordIdentityForColumn('v1', 'rid-1');
    expect(getAntiRecordIdentity).toHaveBeenCalledTimes(2);
  });
});
