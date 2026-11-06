import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

/** `/cos/get-meterial-credential` 可选 `type` 允许的取值（只对素材三类下发大小上限） */
export const MATERIAL_CREDENTIAL_SIZE_TYPES = [
  'image',
  'audio',
  'pdf',
] as const;
export type MaterialCredentialSizeType =
  (typeof MATERIAL_CREDENTIAL_SIZE_TYPES)[number];

/** Y：上传目录包含日期分段；N：不包含日期分段 */
export class GetMeterialCredentialQueryDto {
  @ApiPropertyOptional({
    description: '上传目录是否包含日期路径。Y：包含；N：不包含。不传时默认 Y',
    enum: ['Y', 'N'],
    example: 'Y',
  })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'], { message: 'hasDate 必须为 Y 或 N' })
  hasDate?: 'Y' | 'N';

  /**
   * 可选素材类型（R-F2）。传 image/audio/pdf 时响应额外带 `maxFileSize`（与上传/替换同一真源），
   * 供前端原生校验；不传时响应形状保持不变（向后兼容）。
   */
  @ApiPropertyOptional({
    description:
      '素材类型：image | audio | pdf。传了返回该类型的大小上限 maxFileSize（字节）；不传响应不变',
    enum: MATERIAL_CREDENTIAL_SIZE_TYPES,
    example: 'image',
  })
  @IsOptional()
  @IsString()
  @IsIn(MATERIAL_CREDENTIAL_SIZE_TYPES, {
    message: 'type 仅支持 image、audio、pdf',
  })
  type?: MaterialCredentialSizeType;
}
