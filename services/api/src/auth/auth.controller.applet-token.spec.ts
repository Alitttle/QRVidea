/**
 * WS1 路由契约测试 —— `POST /auth/login/weixin/applet-token`（D5 / D6）
 *
 * 对应 docs/execution-plan.md §1.1 / §1.4：
 *  - 接口必须存在，且是 POST auth/login/weixin/applet-token；
 *  - **无守卫**（计划明确：接口无守卫且能换管理端 token → 靠 Redis 锁防重放，安全断言在
 *    auth.service.applet-token.spec.ts 里）；
 *  - controller 只做透传：把 { dto, req, ip, referer, ua } 交给 authService.appletToken，
 *    不在 controller 里重写业务分支；
 *  - 响应体只透传 service 结果（不额外拼 openId / 手机号）。
 */
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { RequestMethod } from '@nestjs/common';
import { Request } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AppletTokenDto } from './dto/applet-token.dto';
import { portResult } from '../common/common';

/** Nest 装饰器写进 Reflect 的元数据 key（@nestjs/common/constants） */
const PATH_METADATA = 'path';
const METHOD_METADATA = 'method';
const GUARDS_METADATA = '__guards__';

describe('AuthController applet-token 路由（WS1）', () => {
  let controller: AuthController;
  let authServiceMock: { appletToken: jest.Mock };

  beforeEach(async () => {
    authServiceMock = { appletToken: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authServiceMock }],
    }).compile();

    controller = module.get(AuthController);
    jest.clearAllMocks();
  });

  it('注册为 POST auth/login/weixin/applet-token', () => {
    const handler = AuthController.prototype.appletToken;

    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      'login/weixin/applet-token',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.POST,
    );
    // 类级前缀 = auth → 完整路径 /auth/login/weixin/applet-token
    expect(Reflect.getMetadata(PATH_METADATA, AuthController)).toBe('auth');
  });

  it('方法级与类级都没有守卫（小程序冷启动时还没有 token，必须可直接调用）', () => {
    const handler = AuthController.prototype.appletToken;

    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toBeUndefined();
    expect(Reflect.getMetadata(GUARDS_METADATA, AuthController)).toBeUndefined();
  });

  it('透传 { dto, req, ip, referer, ua } 给 authService.appletToken，并原样返回结果', async () => {
    const dto = { jsCode: 'js-code-1' } as AppletTokenDto;
    const req = { headers: {} } as unknown as Request;
    const serviceResult = portResult.success('', { token: 'token-1' });
    authServiceMock.appletToken.mockResolvedValue(serviceResult);

    const result = await controller.appletToken(
      dto,
      '1.2.3.4',
      'https://servicewechat.com/',
      'MicroMessenger/8.0',
      req,
    );

    expect(authServiceMock.appletToken).toHaveBeenCalledWith({
      dto,
      req,
      ip: '1.2.3.4',
      referer: 'https://servicewechat.com/',
      ua: 'MicroMessenger/8.0',
    });
    expect(result).toBe(serviceResult);
  });

  it('504 语义原样返回给小程序（小程序据此弹「微信快捷登录」按钮，D6）', async () => {
    const serviceResult = portResult.info('需要授权手机号', 504);
    authServiceMock.appletToken.mockResolvedValue(serviceResult);

    const result = await controller.appletToken(
      { jsCode: 'js-code-1' } as AppletTokenDto,
      '1.2.3.4',
      '',
      '',
      { headers: {} } as unknown as Request,
    );

    expect(result).toEqual(serviceResult);
    expect(JSON.stringify(result)).not.toMatch(/1[3-9]\d{9}/);
    expect(JSON.stringify(result)).not.toMatch(/openId/i);
  });
});
