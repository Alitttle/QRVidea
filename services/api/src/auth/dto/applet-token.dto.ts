import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { HasCodeOrJsCode } from './wx-applet-qr-code.dto';

/**
 * 小程序（手机版）静默登录 / 微信快捷登录入参。
 *
 * 与扫码登录的 `WxAppletLoginDto` 的唯一区别是**不含 loginId**（D5/D6）：
 * - 阶段1 只传 `{ jsCode }`：openId 命中已绑定账号 → 直接返回管理端 token；
 *   未命中 → 504「需要授权手机号」。
 * - 阶段2 传 `{ jsCode, code }`：code 是 `<button open-type="getPhoneNumber">` 回调里的动态令牌，
 *   走 getWxBindPhone → getUsersByPhone → 一键注册 / 自动补绑 openId → 返回 token。
 *
 * statusCode 口径完全沿用既有 `preHandleWxAppletLogin`（503/504/505/506/507/508）。
 */
export class AppletTokenDto {
  @ApiProperty({
    description: 'wx.login() 返回的临时登录凭证 jsCode',
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  jsCode: string;

  @ApiPropertyOptional({
    description:
      'getPhoneNumber 回调返回的动态令牌 code，仅在 openId 未绑定账号（504）后的第二阶段传',
  })
  @IsString()
  @IsOptional()
  code?: string;

  @HasCodeOrJsCode()
  _validate: boolean;
}

/** applet-token 成功时返回的数据（**不得**包含 openId / 手机号等敏感字段，D5 安全要求） */
export class AppletTokenResDto {
  @ApiProperty({ description: '管理端 token，后续请求放在 x-auth-token 头' })
  token: string;
}
