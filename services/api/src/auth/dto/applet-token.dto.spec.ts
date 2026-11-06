/**
 * WS1 DTO 契约测试 —— `AppletTokenDto`（D5 / D6）
 *
 * 对应 docs/execution-plan.md §1.1：
 *  - DTO = `{ jsCode: string; code?: string }`，沿用现有 `@HasCodeOrJsCode()` 校验语义；
 *  - **不含 loginId**（这是与扫码登录 `WxAppletLoginDto` 的关键区别）；
 *  - 只接受 jsCode / code：全局 ValidationPipe 是 whitelist + forbidNonWhitelisted
 *    （src/main.ts:189-196），所以多传字段（如 loginId）会被直接拒掉；
 *  - 成功响应 DTO 只有 token（响应体不得含 openId / 手机号）。
 *
 * 注（上一轮踩坑）：本仓装的 class-validator 0.14.4 **只导出 `getMetadataStorage`**，
 * 没有 `getMetadataArgsStorage`（那是旧版 / typeorm 的 API）。
 * 而且 `getMetadataStorage()` 的 `getTargetValidationMetadatas(...)` 属于内部实现（参数随版本变），
 * 不适合当契约——所以「不含 loginId」改用**公开校验函数**（whitelist + forbidNonWhitelisted）来断言：
 * 未声明的字段一定会被当成「非白名单属性」报错，声明过的不会。
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AppletTokenDto, AppletTokenResDto } from './applet-token.dto';
import { WxAppletLoginDto } from './wx-applet-qr-code.dto';

const PIPE_OPTIONS = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
};

describe('AppletTokenDto（WS1）', () => {
  it('阶段1：只传 jsCode 合法', async () => {
    const dto = plainToInstance(AppletTokenDto, { jsCode: 'js-code-1' });

    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
  });

  it('阶段2：jsCode + code 合法', async () => {
    const dto = plainToInstance(AppletTokenDto, {
      jsCode: 'js-code-1',
      code: 'getPhoneNumber-code',
    });

    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
  });

  it('什么都不传 → 校验失败（jsCode 必填 + HasCodeOrJsCode 语义）', async () => {
    const dto = plainToInstance(AppletTokenDto, {});

    const errors = await validate(dto, PIPE_OPTIONS);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.map((e) => e.property)).toContain('jsCode');
  });

  it('jsCode 非字符串 → 校验失败', async () => {
    const dto = plainToInstance(AppletTokenDto, { jsCode: 12345 });

    const errors = await validate(dto, PIPE_OPTIONS);
    expect(errors.map((e) => e.property)).toContain('jsCode');
  });

  it('不含 loginId：多传 loginId 被白名单拒掉（与 WxAppletLoginDto 的关键区别）', async () => {
    const dto = plainToInstance(AppletTokenDto, {
      jsCode: 'js-code-1',
      loginId: 'abcdef123456',
    });

    const errors = await validate(dto, PIPE_OPTIONS);
    expect(errors.map((e) => e.property)).toContain('loginId');
  });

  it('对照扫码登录 DTO：loginId 在 WxAppletLoginDto 里是声明过的合法字段（所以只有 applet-token 会拒它）', async () => {
    const scanDto = plainToInstance(WxAppletLoginDto, {
      loginId: 'abcdef123456',
      jsCode: 'js-code-1',
    });

    const scanErrors = await validate(scanDto, PIPE_OPTIONS);

    // loginId 不是「非白名单属性」→ 说明它是扫码登录 DTO 声明过的字段
    expect(scanErrors.map((e) => e.property)).not.toContain('loginId');
    expect(scanErrors).toHaveLength(0);
  });

  it('AppletTokenDto 声明的字段只有 jsCode / code（+ 自定义校验占位 _validate），没有 loginId', async () => {
    // 用公开校验函数反推「DTO 声明了哪些字段」：
    // 逐个候选字段传进去，只有被声明过的不会报 whitelist 错。
    const candidates = ['jsCode', 'code', 'loginId', 'openid', 'telephone'];
    const declared: string[] = [];
    for (const property of candidates) {
      const dto = plainToInstance(AppletTokenDto, {
        jsCode: 'js-code-1',
        [property]: 'probe-value',
      });
      const errors = await validate(dto, PIPE_OPTIONS);
      const rejected = errors.some(
        (e) =>
          e.property === property &&
          Object.keys(e.constraints ?? {}).some((k) =>
            k.startsWith('whitelistValidation'),
          ),
      );
      if (!rejected) {
        declared.push(property);
      }
    }

    expect(declared).toEqual(['jsCode', 'code']);
    expect(declared).not.toContain('loginId');
  });
});

describe('AppletTokenResDto（WS1 安全要求：响应体只有 token）', () => {
  it('只声明 token 字段，不含 openId / 手机号 / appSecret', () => {
    const source = new AppletTokenResDto() as Record<string, unknown>;
    // DTO 只有 token；即使被赋值也不允许出现敏感字段
    const sensitive = ['openId', 'openid', 'telephone', 'mobile', 'phone', 'appSecret'];
    for (const key of sensitive) {
      expect(key in source).toBe(false);
    }
    expect(Object.getOwnPropertyNames(source).filter((k) => k !== 'token')).toEqual([]);
  });
});
