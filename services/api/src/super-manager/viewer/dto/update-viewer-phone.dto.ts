import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  IsInternationalPhone,
  normalizeInternationalPhone,
} from '../../../common/is-international-phone';

export class UpdateViewerPhoneDto {
  @ApiProperty({
    description: '新手机号码（支持国际号码）',
    example: '5512345678',
  })
  @IsNotEmpty({ message: '手机号不能为空' })
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeInternationalPhone(value) : value,
  )
  @IsInternationalPhone({ message: '手机号格式不正确' })
  @MaxLength(16)
  phone: string;
}
