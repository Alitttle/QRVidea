import { Test, TestingModule } from '@nestjs/testing';
import { MarqueeService } from './marquee.service';
import { VideoPoolEntityFactory } from './entity/video_pool.entity';

/**
 * PQYO-22900：昵称类跑马灯/水印的 code 兜底通道（ADR 0001）
 * 移动端播放器只发 {vid, code, t}，verificationcode 缺失时后端回退解码 code。
 */
describe('MarqueeService getMarqueeData - code 兜底（PQYO-22900）', () => {
  let service: MarqueeService;
  let mockVideoRepo: { findOne: jest.Mock };

  beforeEach(async () => {
    mockVideoRepo = { findOne: jest.fn() };
    (VideoPoolEntityFactory.getRepository as jest.Mock) = jest
      .fn()
      .mockReturnValue(mockVideoRepo);

    const module: TestingModule = await Test.createTestingModule({
      providers: [MarqueeService],
    }).compile();

    service = module.get<MarqueeService>(MarqueeService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockPool = (ext: Record<string, unknown>) =>
    mockVideoRepo.findOne.mockResolvedValue({
      video_pool_id: 'v1234567890',
      ext: JSON.stringify(ext),
    });

  it('昵称跑马灯 + 仅 code -> on 且 username 为解码昵称', async () => {
    mockPool({
      marqueeEnabled: 'Y',
      marqueeType: 'nickname',
      marqueeShowMode: 'roll',
    });
    const res = await service.getMarqueeData(
      'v1234567890_a',
      undefined,
      encodeURIComponent('张三'),
    );
    expect(res.show).toBe('on');
    expect(res.status).toBe(1);
    expect(res.username).toBe('张三');
  });

  it('两参同传且值不同 -> 优先取 verificationcode', async () => {
    mockPool({
      marqueeEnabled: 'Y',
      marqueeType: 'nickname',
      marqueeShowMode: 'roll',
    });
    const res = await service.getMarqueeData(
      'v1234567890_a',
      encodeURIComponent('李四'),
      encodeURIComponent('张三'),
    );
    expect(res.show).toBe('on');
    expect(res.username).toBe('李四');
  });

  it('verificationcode 与 code 都不传 -> off（正常播放）', async () => {
    mockPool({
      marqueeEnabled: 'Y',
      marqueeType: 'nickname',
      marqueeShowMode: 'roll',
    });
    const res = await service.getMarqueeData('v1234567890_a', undefined, undefined);
    expect(res).toEqual({ show: 'off', status: 1 });
  });

  it('昵称水印 + 仅 code -> on、setting 8、username 解码值', async () => {
    mockPool({
      watermarkEnabled: 'Y',
      watermarkType: 'nickname',
      watermarkFontSize: 'middle',
      watermarkOpacity: 30,
    });
    const res = await service.getMarqueeData(
      'v1234567890_a',
      undefined,
      encodeURIComponent('王五'),
    );
    expect(res.show).toBe('on');
    expect(res.setting).toBe(8);
    expect(res.username).toBe('王五');
  });

  it('固定值跑马灯 + 仅 code -> username 仍为固定值', async () => {
    mockPool({
      marqueeEnabled: 'Y',
      marqueeType: 'fixed',
      marquee: '固定课程文案',
      marqueeShowMode: 'roll',
    });
    const res = await service.getMarqueeData(
      'v1234567890_a',
      undefined,
      encodeURIComponent('张三'),
    );
    expect(res.show).toBe('on');
    expect(res.username).toBe('固定课程文案');
  });

  it('code 为非法百分号编码 -> 兜底返回原串不抛异常', async () => {
    mockPool({
      marqueeEnabled: 'Y',
      marqueeType: 'nickname',
      marqueeShowMode: 'roll',
    });
    const res = await service.getMarqueeData('v1234567890_a', undefined, '50%');
    expect(res.show).toBe('on');
    expect(res.username).toBe('50%');
  });
});
