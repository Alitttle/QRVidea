import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import {
  REAL_NAME_MAX_LENGTH,
  REAL_NAME_TOO_LONG_MSG,
} from '../viewer-real-name.helper';

export class UpdateViewerDto {
  @ApiProperty({
    description: '观众ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsNotEmpty({ message: '观众ID不能为空' })
  @IsString({ message: '观众ID必须是字符串' })
  viewerId: string;

  @ApiProperty({
    description: '用户姓名（可传空字符串清空）',
    example: '张三',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: '用户姓名必须是字符串' })
  @MaxLength(REAL_NAME_MAX_LENGTH, { message: REAL_NAME_TOO_LONG_MSG })
  realName: string;
}
