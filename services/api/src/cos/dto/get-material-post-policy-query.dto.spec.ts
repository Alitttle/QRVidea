/**
 * 素材 PostObject query DTO —— type 白名单在 ValidationPipe，不在 CosService。
 * type=video / 非法值由 @IsIn(MATERIAL_POST_POLICY_TYPES) 拦截。
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  GetMaterialPostPolicyQueryDto,
  MATERIAL_POST_POLICY_TYPES,
} from './get-material-post-policy-query.dto';

const PIPE_OPTIONS = {
  whitelist: true,
  forbidNonWhitelisted: true,
};

describe('GetMaterialPostPolicyQueryDto', () => {
  it.each(MATERIAL_POST_POLICY_TYPES)('type=%s 合法', async (type) => {
    const dto = plainToInstance(GetMaterialPostPolicyQueryDto, { type });
    await expect(validate(dto, PIPE_OPTIONS)).resolves.toHaveLength(0);
    expect(dto.type).toBe(type);
  });

  it.each(['video', '', 'doc', 'IMAGE', 'mp4', 'unknown'] as const)(
    'type=%j → 校验失败（含禁止 video）',
    async (type) => {
      const dto = plainToInstance(GetMaterialPostPolicyQueryDto, { type });
      const errors = await validate(dto, PIPE_OPTIONS);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.map((e) => e.property)).toContain('type');
    },
  );

  it('缺 type → 校验失败', async () => {
    const dto = plainToInstance(GetMaterialPostPolicyQueryDto, {});
    const errors = await validate(dto, PIPE_OPTIONS);
    expect(errors.map((e) => e.property)).toContain('type');
  });

  it('白名单不含 video', () => {
    expect(MATERIAL_POST_POLICY_TYPES).not.toContain('video');
  });
});
