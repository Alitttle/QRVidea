import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';

/**
 * 管理端全量替换专栏学习资料（PQYO-23574 §4.3.1 / D2）。
 * 数组顺序即 `sort_order`（1..n）；`[]` 表示清空。
 */
export class SaveColumnLearningMaterialsDto {
  @ApiProperty({
    description: '素材ID列表（按展示顺序），空数组表示清空',
    type: String,
    isArray: true,
    example: ['0d3cf14a-1f2b-4c5d-8e9f-0123456789ab'],
  })
  @IsArray({ message: '素材ID列表必须为数组' })
  @IsString({ each: true, message: '素材ID必须为字符串' })
  materialIds: string[];
}

/** 管理端切换专栏学习资料展示开关（§4.3.1 / D1 / D10） */
export class SetColumnLearningMaterialEnabledDto {
  @ApiProperty({
    description: '是否在观看页展示专栏学习资料',
    example: true,
  })
  @IsBoolean({ message: 'enabled 必须为布尔值' })
  enabled: boolean;
}

/** 观看端查询参数：可选 vid（视频级 PDF 合并，§4.3.2） */
export class QueryColumnLearningMaterialsDto {
  @ApiPropertyOptional({
    description: '当前视频 ID；缺省时只返回专栏级学习资料',
    example: '88083abbf5bcf1356e05d39666be527a_8',
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString({ message: 'vid 必须为字符串' })
  vid?: string;
}
