import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  IsInternationalPhone,
  normalizeInternationalPhone,
} from '../../common/is-international-phone';
import {
  REAL_NAME_MAX_LENGTH,
  REAL_NAME_TOO_LONG_MSG,
} from '../viewer-real-name.helper';

export class CreateViewerDto {
  @ApiProperty({
    description: '手机号（支持国际号码，7–15 位数字，可带 +）',
    example: '5512345678',
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeInternationalPhone(value) : value,
  )
  @IsInternationalPhone({ message: '手机号格式不正确' })
  @MaxLength(16, { message: '手机号过长' })
  phone: string;

  @ApiProperty({
    description: '用户姓名（非必填，仅主账号可设置）',
    example: '张三',
    required: false,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(REAL_NAME_MAX_LENGTH, { message: REAL_NAME_TOO_LONG_MSG })
  realName?: string;
}
