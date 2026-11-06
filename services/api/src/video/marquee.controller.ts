import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { alarm } from '../common/alarm';
import { MarqueeService } from './marquee.service';

/** JSONP callback 参数名校验，避免 XSS */
const CALLBACK_REGEX = /^[A-Za-z0-9_$.]+$/;

/**
 * 防录屏（跑马灯/水印）接口
 *
 * 播放器原生跑马灯激活链路：
 *   secure/{vid}.json 输出 validUrl(账户级) + playauth(视频级=Y)
 *   → 播放器创建跑马灯实例 → 以 {t, vid, verificationcode?} 请求本 validUrl 接口
 *   → 返回 marqueeData → 播放器按 setting 渲染
 */
@Controller('video')
export class MarqueeController {
  constructor(private readonly marqueeService: MarqueeService) {}

  /**
   * 防录屏 validUrl 验证接口（JSONP 兼容，跨域可用）
   * 始终返回 status:1（无条件放行），是否显示由 show 字段决定
   */
  @Get('marquee/validate')
  async validate(
    @Query('vid') vid: string,
    @Query('verificationcode') verificationcode?: string,
    @Query('code') code?: string,
    @Query('callback') callback?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const data = await this.marqueeService.getMarqueeData(
      vid,
      verificationcode,
      code,
    );
    if (callback && CALLBACK_REGEX.test(callback) && res) {
      // JSONP 响应（播放器 authPlayRequestType 默认 jsonp）
      res.type('application/javascript');
      res.send(`${callback}(${JSON.stringify(data)});`);
      return;
    }
    return data;
  }

  /**
   * 防篡改检测上报接口
   * 播放器 marqueeCheck 检测到跑马灯 DOM 被篡改（如被脚本删除/样式被改）时触发，
   * 上报后发钉钉告警（复用 src/common/alarm.ts）
   */
  @Post('marquee/report')
  report(@Body() body: Record<string, unknown>) {
    alarm({
      msg: `跑马灯防篡改检测触发：${JSON.stringify(body)}`,
      tag: '酷播云-跑马灯防篡改告警',
    });
    return { statusCode: 200 };
  }
}
