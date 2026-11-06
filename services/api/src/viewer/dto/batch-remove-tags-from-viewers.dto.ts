import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class BatchRemoveTagsFromViewersDto {
  @ApiProperty({
    description: '观众ID列表',
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '550e8400-e29b-41d4-a716-446655440001',
    ],
    type: String,
    isArray: true,
  })
  @IsNotEmpty({ message: '观众ID列表不能为空' })
  @IsArray({ message: '观众ID列表必须是数组' })
  @IsUUID('4', { each: true, message: '每个观众ID必须是有效的UUID' })
  viewerIds: string[];

  @ApiProperty({
    description: '标签ID',
    example: '550e8400-e29b-41d4-a716-446655440002',
  })
  @IsNotEmpty({ message: '标签ID不能为空' })
  @IsUUID('4', { message: '标签ID必须是有效的UUID' })
  tagId: string;
}
