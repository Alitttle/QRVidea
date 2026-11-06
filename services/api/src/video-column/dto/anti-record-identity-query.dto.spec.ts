/**
 * AntiRecordIdentityQueryDto 契约测试（D20/D21 合并接口 Query）
 * 对齐全局 ValidationPipe：whitelist + forbidNonWhitelisted + transform
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AntiRecordIdentityQueryDto } from './query-video-column.dto';

const PIPE_OPTIONS = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
};

describe('AntiRecordIdentityQueryDto', () => {
  it('无任何 query 合法（旧客户端兼容）', async () => {
    const dto = plainToInstance(AntiRecordIdentityQueryDto, {});
    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
    expect(dto.vid).toBeUndefined();
  });

  it('传 vid 合法并 trim', async () => {
    const dto = plainToInstance(AntiRecordIdentityQueryDto, {
      vid: '  abcdefghij1234567890  ',
    });
    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
    expect(dto.vid).toBe('abcdefghij1234567890');
  });

  it('vid 空白串 → undefined', async () => {
    const dto = plainToInstance(AntiRecordIdentityQueryDto, { vid: '   ' });
    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
    expect(dto.vid).toBeUndefined();
  });

  it('多传未声明字段被白名单拒绝', async () => {
    const dto = plainToInstance(AntiRecordIdentityQueryDto, {
      vid: 'abcdefghij1234567890',
      evil: 'x',
    });
    const errors = await validate(dto, PIPE_OPTIONS);
    expect(errors.map((e) => e.property)).toContain('evil');
  });

  it('vid 超长 → 校验失败', async () => {
    const dto = plainToInstance(AntiRecordIdentityQueryDto, {
      vid: 'x'.repeat(65),
    });
    const errors = await validate(dto, PIPE_OPTIONS);
    expect(errors.map((e) => e.property)).toContain('vid');
  });

  it('声明字段仅 vid', async () => {
    const candidates = ['vid', 'ownerUserId', 'rid', 'token'];
    const declared: string[] = [];
    for (const property of candidates) {
      const dto = plainToInstance(AntiRecordIdentityQueryDto, {
        [property]: property === 'vid' ? 'abcdefghij1234567890' : 'probe',
      });
      const errors = await validate(dto, PIPE_OPTIONS);
      const rejected = errors.some(
        (e) =>
          e.property === property &&
          Object.keys(e.constraints ?? {}).some((k) =>
            k.startsWith('whitelistValidation'),
          ),
      );
      if (!rejected) declared.push(property);
    }
    expect(declared).toEqual(['vid']);
  });
});
