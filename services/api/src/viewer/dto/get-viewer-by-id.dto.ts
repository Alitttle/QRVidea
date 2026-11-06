import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class GetViewerByIdDto {
  @ApiProperty({
    description: '观众ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsNotEmpty({ message: '观众ID不能为空' })
  @IsString({ message: '观众ID必须是字符串' })
  viewerId: string;
}
