/**
 * PQYO-22908 需求3：validUrl（GET /video/marquee/validate）专栏上下文兼容矩阵验收测试。
 *
 * 契约来源：docs/execution-plan.md §2.4（载荷升级向后兼容）+ 根 CONTEXT.md D1
 * （专栏配置只在专栏观看页上下文生效；非专栏上下文永远走 video_pool.ext）。
 *
 * 载荷：verificationcode / code 既支持旧值 encodeURIComponent(nickname)，
 * 也支持新值 encodeURIComponent(JSON.stringify({ v: 1, rid, id }))。
 * 解码策略：try JSON.parse → v:1 走新逻辑；失败回落旧昵称串（PQYO-22917/22900 零回归）。
 *
 * 矩阵（本文件逐条锁死）：
 *  1 旧昵称串 + 视频 ext 昵称开 → on，username=昵称（回归）
 *  2 非法百分号串 → 兜底原串（回归）
 *  3 v:1 有 rid + 专栏开 + vid 属专栏 + marquee fixed → on，username=配置内容，
 *    setting/fontSize/alpha/fontColor/speed 与 ext 分支同映射
 *  4 v:1 有 rid + 专栏开 + marquee nickname → username=id（仅姓名，忽略 p，D21）
 *  5 v:1 有 rid + 专栏开 + marquee nicknamePhone → username=id-p 后四位（D21）
 *  6 v:1 有 rid + 专栏开 + nickname* 但 id 空 → off
 *  7 v:1 有 rid + 专栏开 + watermark → setting 8 + 水印映射
 *  8 v:1 rid 但 vid 不属专栏 → 忽略 rid，走视频 ext 路径
 *  9 v:1 rid 但专栏关 → 走视频 ext 路径
 * 10 v:1 无 rid → 走视频 ext 路径
 * 11 旧昵称串 + 专栏开（非专栏观看页上下文，D1）→ 走视频 ext 路径
 * 12 无 rid 无身份 + 视频 ext 开 → 现状
 *
 * 若 MarqueeService 因本需求新增其他 DI 依赖，请在 providers 中补齐 mock
 * （测试文件归 TestSpec 所有，改动需同步主代理）。
 * 实现落地前为红。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MarqueeService } from './marquee.service';
import { ColumnAntiRecordContextService } from './column-anti-record-context.service';
import { VideoPoolEntityFactory } from './entity/video_pool.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import {
  Classify,
  ClassifyVideo,
} from './entity/video_setting.entity';

const RID = 'abcd1234';
const COLUMN_CONFIG = {
  enabled: true,
  type: 'marquee',
  marqueeType: 'fixed',
  marquee: '专栏固定文案',
  marqueeFontSize: 24,
  marqueeFontColor: '#ff0000',
  marqueeOpacity: 80,
  marqueeShowMode: 'roll',
  marqueeSpeed: '270',
  marqueeDoubleEnabled: 'N',
};

const v1Payload = (over: Record<string, unknown> = {}) =>
  encodeURIComponent(
    JSON.stringify({ v: 1, rid: RID, id: '张三', p: '5678', ...over }),
  );

describe('MarqueeService 专栏上下文兼容矩阵 (PQYO-22908 需求3 / D1)', () => {
  let service: MarqueeService;
  let mockVideoRepo: { findOne: jest.Mock };
  let mockColumnRepo: { findOne: jest.Mock };
  let mockClassifyVideoRepo: {
    findOne: jest.Mock;
    exists: jest.Mock;
    count: jest.Mock;
  };

  beforeEach(async () => {
    mockVideoRepo = { findOne: jest.fn() };
    (VideoPoolEntityFactory.getRepository as jest.Mock) = jest
      .fn()
      .mockReturnValue(mockVideoRepo);
    mockColumnRepo = { findOne: jest.fn() };
    mockClassifyVideoRepo = {
      findOne: jest.fn(),
      exists: jest.fn().mockResolvedValue(true),
      count: jest.fn().mockResolvedValue(1),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarqueeService,
        ColumnAntiRecordContextService,
        {
          provide: getRepositoryToken(VideoColumn, 'default'),
          useValue: mockColumnRepo,
        },
        {
          provide: getRepositoryToken(Classify, 'default'),
          useValue: { findOne: jest.fn() },
        },
        {
          provide: getRepositoryToken(ClassifyVideo, 'default'),
          useValue: mockClassifyVideoRepo,
        },
      ],
    }).compile();

    service = module.get<MarqueeService>(MarqueeService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockPool = (ext: Record<string, unknown> | null) =>
    mockVideoRepo.findOne.mockResolvedValue(
      ext === null
        ? null
        : { video_pool_id: 'v1234567890', ext: JSON.stringify(ext) },
    );

  const mockColumn = (config: unknown, columnId = 7) =>
    mockColumnRepo.findOne.mockResolvedValue(
      config === null
        ? null
        : { columnId, rid: RID, antiRecordConfig: config },
    );

  const inColumn = (yes: boolean) => {
    mockClassifyVideoRepo.exists.mockResolvedValue(yes);
    mockClassifyVideoRepo.findOne.mockResolvedValue(yes ? { relationId: 1 } : null);
    mockClassifyVideoRepo.count.mockResolvedValue(yes ? 1 : 0);
  };

  describe('旧载荷零回归（PQYO-22917 / 22900）', () => {
    it('1 旧昵称串 + 视频 ext 昵称开 → on，username=昵称', async () => {
      mockColumn(null);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'nickname', marqueeShowMode: 'roll' });
      const res = await service.getMarqueeData(
        'v1234567890_a',
        encodeURIComponent('张三'),
        encodeURIComponent('张三'),
      );
      expect(res.show).toBe('on');
      expect(res.username).toBe('张三');
    });

    it('2 非法百分号串 → 兜底原串不抛异常', async () => {
      mockColumn(null);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'nickname' });
      const res = await service.getMarqueeData('v1234567890_a', undefined, '50%');
      expect(res.show).toBe('on');
      expect(res.username).toBe('50%');
    });
  });

  describe('v:1 新载荷 + 专栏开启', () => {
    it('3 marquee fixed → 配置内容 + 与 ext 分支同映射', async () => {
      mockColumn(COLUMN_CONFIG);
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData('v1234567890_a', v1Payload(), v1Payload());
      expect(res.show).toBe('on');
      expect(res.status).toBe(1);
      expect(res.setting).toBe(1);
      expect(res.username).toBe('专栏固定文案');
      expect(res.fontSize).toBe(24);
      expect(res.alpha).toBe(0.8);
      expect(res.fontColor).toBe('0xff0000');
      expect(res.speed).toBe(270);
    });

    it('3b marquee flicker+double → setting 7 带 lifeTime/interval（映射复用 ext 分支）', async () => {
      mockColumn({
        ...COLUMN_CONFIG,
        marqueeShowMode: 'flicker',
        marqueeDoubleEnabled: 'Y',
      });
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res.setting).toBe(7);
      expect(res.lifeTime).toBeDefined();
      expect(res.interval).toBeDefined();
    });

    it('4 marquee nickname → username=id（昵称快照）', async () => {
      mockColumn({ ...COLUMN_CONFIG, marqueeType: 'nickname', marquee: '' });
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData(
        'v1234567890_a',
        v1Payload({ id: '张三' }),
      );
      expect(res.show).toBe('on');
      expect(res.username).toBe('张三');
    });

    it('5 marquee nicknamePhone → username=姓名-后四位（D21）', async () => {
      mockColumn({ ...COLUMN_CONFIG, marqueeType: 'nicknamePhone', marquee: '' });
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res.show).toBe('on');
      expect(res.username).toBe('张三-5678');
      expect(res.username).not.toContain('13812345678');
    });

    it('5b watermark nicknamePhone → username=姓名-后四位 且 setting 8', async () => {
      mockColumn({
        enabled: true,
        type: 'watermark',
        watermarkType: 'nicknamePhone',
        watermarkFontSize: 'middle',
        watermarkOpacity: 30,
      });
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res.show).toBe('on');
      expect(res.setting).toBe(8);
      expect(res.username).toBe('张三-5678');
      expect(res.fontSize).toBe(24);
      expect(res.alpha).toBe('0.70');
    });

    it('5c nickname 模式即使带 p 也不含手机数字（D21）', async () => {
      mockColumn({ ...COLUMN_CONFIG, marqueeType: 'nickname', marquee: '' });
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData(
        'v1234567890_a',
        v1Payload({ id: '张三', p: '5678' }),
      );
      expect(res.username).toBe('张三');
      expect(res.username).not.toMatch(/\d/);
    });

    it('5d 同载荷：marquee=nickname vs watermark=nicknamePhone 各取所需（D21）', async () => {
      // 跑马灯分支
      mockColumn({
        ...COLUMN_CONFIG,
        type: 'marquee',
        marqueeType: 'nickname',
        marquee: '',
      });
      inColumn(true);
      mockPool({});
      const marqueeRes = await service.getMarqueeData(
        'v1234567890_a',
        v1Payload(),
      );
      expect(marqueeRes.username).toBe('张三');

      // 水印分支（同 id/p，不同类型）
      mockColumn({
        enabled: true,
        type: 'watermark',
        watermarkType: 'nicknamePhone',
        watermarkFontSize: 'middle',
        watermarkOpacity: 30,
      });
      inColumn(true);
      const wmRes = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(wmRes.username).toBe('张三-5678');
      expect(wmRes.setting).toBe(8);
    });

    it('6 nickname* 但 id 空 → off（与现状一致，正常播放）', async () => {
      mockColumn({ ...COLUMN_CONFIG, marqueeType: 'nicknamePhone', marquee: '' });
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData(
        'v1234567890_a',
        v1Payload({ id: '' }),
      );
      expect(res).toEqual({ show: 'off', status: 1 });
    });
  });

  describe('rid 信号失效 → 回落视频 ext 路径（D1）', () => {
    it('8 vid 不属该专栏 → 忽略 rid，走视频 ext', async () => {
      mockColumn(COLUMN_CONFIG);
      inColumn(false);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'fixed', marquee: '视频自身文案' });
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res.show).toBe('on');
      expect(res.username).toBe('视频自身文案');
    });

    it('8b vid 不属专栏且视频 ext 关 → off', async () => {
      mockColumn(COLUMN_CONFIG);
      inColumn(false);
      mockPool({});
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res).toEqual({ show: 'off', status: 1 });
    });

    it('9 专栏关（enabled=false）→ 走视频 ext', async () => {
      mockColumn({ ...COLUMN_CONFIG, enabled: false });
      inColumn(true);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'fixed', marquee: '视频自身文案' });
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res.username).toBe('视频自身文案');
    });

    it('9b 专栏配置 NULL → 走视频 ext', async () => {
      mockColumn(null);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'fixed', marquee: '视频自身文案' });
      const res = await service.getMarqueeData('v1234567890_a', v1Payload());
      expect(res.username).toBe('视频自身文案');
    });

    it('10 v:1 无 rid → 走视频 ext', async () => {
      mockColumn(COLUMN_CONFIG);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'fixed', marquee: '视频自身文案' });
      const res = await service.getMarqueeData(
        'v1234567890_a',
        v1Payload({ rid: undefined }),
      );
      expect(res.username).toBe('视频自身文案');
    });

    it('11 旧昵称串 + 专栏开（非专栏观看页上下文）→ 仍走视频 ext（D1）', async () => {
      mockColumn(COLUMN_CONFIG);
      inColumn(true);
      mockPool({});
      const res = await service.getMarqueeData(
        'v1234567890_a',
        encodeURIComponent('张三'),
      );
      expect(res).toEqual({ show: 'off', status: 1 });
    });

    it('12 无 rid 无身份 + 视频 ext 昵称开 → off（现状）', async () => {
      mockColumn(null);
      mockPool({ marqueeEnabled: 'Y', marqueeType: 'nickname' });
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res).toEqual({ show: 'off', status: 1 });
    });
  });
});
