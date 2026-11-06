import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

/**
 * 素材 PostObject 允许的类型（禁止 video，视频走 get-post-policy）。
 * html = 超级二维码草稿/发布页（D40），仍走素材桶。
 */
export const MATERIAL_POST_POLICY_TYPES = [
  'image',
  'audio',
  'pdf',
  'html',
] as const;
export type MaterialPostPolicyType =
  (typeof MATERIAL_POST_POLICY_TYPES)[number];

export class GetMaterialPostPolicyQueryDto {
  @ApiProperty({
    description:
      '素材类型：image | audio | pdf | html（禁止 video）。html 用于超级二维码草稿/发布 HTML',
    enum: MATERIAL_POST_POLICY_TYPES,
  })
  @IsIn(MATERIAL_POST_POLICY_TYPES, {
    message: 'type 仅支持 image、audio、pdf、html',
  })
  type: MaterialPostPolicyType;

  /**
   * 仅 type=html 生效（对齐 PC getMeterialCredential(hasDate)）。
   * Y（默认）= 草稿，dir 含 YYYYMMDD；N = 发布，dir 无日期段。
   * image/audio/pdf 忽略本字段，始终带日期（禁止改变既有素材 dir）。
   */
  @ApiPropertyOptional({
    description:
      '上传目录是否包含日期。Y：含日期（默认，草稿）；N：不含（发布 index.html）。仅 type=html 使用',
    enum: ['Y', 'N'],
    example: 'Y',
  })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'], { message: 'hasDate 必须为 Y 或 N' })
  hasDate?: 'Y' | 'N';
}
