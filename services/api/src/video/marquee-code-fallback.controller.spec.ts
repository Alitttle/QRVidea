import { Test, TestingModule } from '@nestjs/testing';
import { MarqueeController } from './marquee.controller';
import { MarqueeService } from './marquee.service';
import type { Response } from 'express';

/**
 * PQYO-22900：controller 将官方 code 参数透传给 service（ADR 0001、D4）
 * 兜底优先级逻辑在 service，controller 只负责参数透传，禁止位置参数兼容分支。
 */
describe('MarqueeController code 透传（PQYO-22900）', () => {
  let controller: MarqueeController;
  let marqueeService: { getMarqueeData: jest.Mock };

  beforeEach(async () => {
    marqueeService = {
      getMarqueeData: jest.fn().mockResolvedValue({
        show: 'on',
        status: 1,
        username: '张三',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MarqueeController],
      providers: [{ provide: MarqueeService, useValue: marqueeService }],
    }).compile();

    controller = module.get(MarqueeController);
  });

  it('无 verificationcode 时 code 原样透传给 service', async () => {
    const encoded = encodeURIComponent('张三');
    const result = await controller.validate('vid_c', undefined, encoded);

    expect(marqueeService.getMarqueeData).toHaveBeenCalledWith(
      'vid_c',
      undefined,
      encoded,
    );
    expect(result).toEqual({ show: 'on', status: 1, username: '张三' });
  });

  it('JSONP（带 callback）路径同样透传 code', async () => {
    const res = {
      type: jest.fn().mockReturnThis(),
      send: jest.fn(),
    } as unknown as Response;
    const encoded = encodeURIComponent('张三');

    const result = await controller.validate(
      'vid_c',
      undefined,
      encoded,
      'polyv_cb',
      res,
    );

    expect(marqueeService.getMarqueeData).toHaveBeenCalledWith(
      'vid_c',
      undefined,
      encoded,
    );
    expect(res.type).toHaveBeenCalledWith('application/javascript');
    expect(res.send).toHaveBeenCalledWith(
      'polyv_cb({"show":"on","status":1,"username":"张三"});',
    );
    expect(result).toBeUndefined();
  });
});
