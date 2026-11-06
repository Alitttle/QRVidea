import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID, IsArray, ArrayMinSize } from 'class-validator';

export class BlockViewerDto {
  @ApiProperty({
    description: '观众ID列表',
    example: ['550e8400-e29b-41d4-a716-446655440000'],
    type: String,
    isArray: true,
  })
  @IsNotEmpty({ message: '观众ID列表不能为空' })
  @IsArray({ message: '观众ID列表必须是数组' })
  @ArrayMinSize(1, { message: '观众ID列表至少包含一个ID' })
  @IsUUID('4', { each: true, message: '观众ID格式不正确' })
  viewerIds: string[];
}
