import { Test, TestingModule } from '@nestjs/testing';
import { MarqueeService, toPlayerFontColor, toPlayerSpeed } from './marquee.service';
import { VideoPoolEntityFactory } from './entity/video_pool.entity';

describe('MarqueeService', () => {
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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getMarqueeData - 未开启防录屏', () => {
    it('video not found -> off', async () => {
      mockVideoRepo.findOne.mockResolvedValue(null);
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res).toEqual({ show: 'off', status: 1 });
    });

    it('no anti-record config -> off', async () => {
      mockPool({});
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res).toEqual({ show: 'off', status: 1 });
    });
  });

  describe('getMarqueeData - 跑马灯', () => {
    it('fixed + roll -> setting 1 with username/alpha/fontColor', async () => {
      mockPool({
        marqueeEnabled: 'Y',
        marqueeType: 'fixed',
        marquee: '我的课程',
        marqueeShowMode: 'roll',
        marqueeOpacity: 80,
        marqueeFontColor: '#ff0000',
        marqueeFontSize: 22,
        marqueeSpeed: '270',
      });
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res.show).toBe('on');
      expect(res.status).toBe(1);
      expect(res.setting).toBe(1);
      expect(res.username).toBe('我的课程');
      expect(res.alpha).toBe(0.8);
      expect(res.fontColor).toBe('0xff0000');
      expect(res.speed).toBe(270);
    });

    it('flicker + double -> setting 7 with lifeTime/interval', async () => {
      mockPool({
        marqueeEnabled: 'Y',
        marqueeType: 'fixed',
        marquee: 'x',
        marqueeShowMode: 'flicker',
        marqueeDoubleEnabled: 'Y',
      });
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res.setting).toBe(7);
      expect(res.lifeTime).toBeDefined();
      expect(res.interval).toBeDefined();
    });

    it('nickname + no verificationcode -> off (正常播放)', async () => {
      mockPool({
        marqueeEnabled: 'Y',
        marqueeType: 'nickname',
      });
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res).toEqual({ show: 'off', status: 1 });
    });

    it('nickname + verificationcode -> username decoded', async () => {
      mockPool({
        marqueeEnabled: 'Y',
        marqueeType: 'nickname',
        marqueeShowMode: 'roll',
      });
      const res = await service.getMarqueeData(
        'v1234567890_a',
        encodeURIComponent('张三'),
      );
      expect(res.show).toBe('on');
      expect(res.username).toBe('张三');
    });
  });

  describe('getMarqueeData - 水印', () => {
    it('fixed watermark -> setting 8 tiled', async () => {
      mockPool({
        watermarkEnabled: 'Y',
        watermarkType: 'fixed',
        watermarkContent: '酷播云',
        watermarkFontSize: 'middle',
        watermarkOpacity: 30,
      });
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res.show).toBe('on');
      expect(res.setting).toBe(8);
      expect(res.username).toBe('酷播云');
      expect(res.fontSize).toBe(24); // middle -> 24
      expect(res.alpha).toBe('0.70'); // 1 - 30/100
      expect(res.fontColor).toBe('0x000000');
    });

    it('nickname watermark without viewer -> off', async () => {
      mockPool({
        watermarkEnabled: 'Y',
        watermarkType: 'nickname',
      });
      const res = await service.getMarqueeData('v1234567890_a');
      expect(res).toEqual({ show: 'off', status: 1 });
    });
  });
});

describe('toPlayerFontColor', () => {
  it('converts #rrggbb to 0xrrggbb for PC parseColor', () => {
    expect(toPlayerFontColor('#ff0000')).toBe('0xff0000');
    expect(toPlayerFontColor('00FF00')).toBe('0x00ff00');
    expect(toPlayerFontColor('0x000000')).toBe('0x000000');
  });

  it('falls back to black on invalid color', () => {
    expect(toPlayerFontColor('red')).toBe('0x000000');
    expect(toPlayerFontColor(undefined)).toBe('0x000000');
  });
});

describe('toPlayerSpeed', () => {
  it('passes raw gear values so player can divide by 10', () => {
    expect(toPlayerSpeed('60')).toBe(60);
    expect(toPlayerSpeed('340')).toBe(340);
    expect(toPlayerSpeed(undefined)).toBe(270);
  });
});
