import { Test, TestingModule } from '@nestjs/testing';
import { MarqueeController } from './marquee.controller';
import { MarqueeService } from './marquee.service';
import type { Response } from 'express';

describe('MarqueeController', () => {
  let controller: MarqueeController;
  let marqueeService: { getMarqueeData: jest.Mock };

  beforeEach(async () => {
    marqueeService = {
      getMarqueeData: jest.fn().mockResolvedValue({
        show: 'on',
        status: 1,
        username: 'demo',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MarqueeController],
      providers: [{ provide: MarqueeService, useValue: marqueeService }],
    }).compile();

    controller = module.get(MarqueeController);
  });

  it('returns JSON when callback is absent (passthrough Res)', async () => {
    const res = {
      type: jest.fn().mockReturnThis(),
      send: jest.fn(),
    } as unknown as Response;

    const result = await controller.validate(
      'vid_p',
      undefined,
      undefined,
      undefined,
      res,
    );

    expect(marqueeService.getMarqueeData).toHaveBeenCalledWith(
      'vid_p',
      undefined,
      undefined,
    );
    expect(res.send).not.toHaveBeenCalled();
    expect(result).toEqual({ show: 'on', status: 1, username: 'demo' });
  });

  it('writes JSONP when callback is a safe identifier', async () => {
    const res = {
      type: jest.fn().mockReturnThis(),
      send: jest.fn(),
    } as unknown as Response;

    const result = await controller.validate(
      'vid_p',
      'nick',
      undefined,
      'polyv_cb',
      res,
    );

    expect(res.type).toHaveBeenCalledWith('application/javascript');
    expect(res.send).toHaveBeenCalledWith(
      'polyv_cb({"show":"on","status":1,"username":"demo"});',
    );
    expect(result).toBeUndefined();
  });
});
