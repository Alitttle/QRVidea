import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  IsArray,
  ArrayMinSize,
} from 'class-validator';

export class AddTagToViewerDto {
  @ApiProperty({
    description: '观众ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsNotEmpty({ message: '观众ID不能为空' })
  @IsUUID('4', { message: '观众ID必须是有效的UUID' })
  viewerId: string;

  @ApiProperty({
    description: '标签ID列表',
    example: [
      '550e8400-e29b-41d4-a716-446655440001',
      '550e8400-e29b-41d4-a716-446655440002',
    ],
    type: String,
    isArray: true,
  })
  @IsNotEmpty({ message: '标签ID列表不能为空' })
  @IsArray({ message: '标签ID必须是数组' })
  @ArrayMinSize(1, { message: '至少需要一个标签ID' })
  @IsUUID('4', { each: true, message: '每个标签ID必须是有效的UUID' })
  tagIds: string[];

  @ApiProperty({
    description: '备注',
    example: '手动添加VIP标签',
    required: false,
  })
  @IsOptional()
  @IsString({ message: '备注必须是字符串' })
  remark?: string;
}
