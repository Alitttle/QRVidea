import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  IsInt,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  IsInternationalPhone,
  normalizeInternationalPhone,
} from '../../common/is-international-phone';

export class VideoColumnDelParamDto {
  @ApiProperty({
    description: '专栏ID',
    type: Number,
    example: 1,
    minimum: 1,
  })
  @IsNotEmpty({ message: '专栏ID不能为空' })
  @Transform(({ value }) => parseInt(String(value), 10))
  @IsInt({ message: '专栏ID必须是整数' })
  @Min(1, { message: '专栏ID必须大于0' })
  id: number;
}

export class VideoColumnParamDto {
  @ApiProperty({
    description: '专栏8位字符串ID',
    type: String,
    example: 'a1b2c3d4',
    minLength: 8,
    maxLength: 8,
  })
  @IsNotEmpty({ message: '专栏8位字符串ID不能为空' })
  @IsString({ message: '专栏8位字符串ID必须是字符串' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : String(value),
  )
  @MaxLength(8, { message: '专栏8位字符串ID不能超过8位' })
  rid: string;
}

export class VideoColumnSubscribeParamDto {
  @ApiProperty({
    description: '如果专栏订阅类型为 password，订阅时需要传递的密码',
    type: String,
    required: false,
  })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiProperty({
    description: '如果专栏订阅类型为 phone，订阅时需要传递的手机号码',
    type: String,
    required: false,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeInternationalPhone(value) : value,
  )
  @ValidateIf((_, value) => value != null && String(value).trim() !== '')
  @IsInternationalPhone({ message: '手机号格式不正确' })
  phone?: string;
}

export class RecordVideoViewParamDto extends VideoColumnParamDto {
  @ApiProperty({
    description: '视频ID',
    type: String,
    example: '1a2b3c4d5e',
  })
  @IsNotEmpty({ message: '视频ID不能为空' })
  @IsString({ message: '视频ID必须是字符串' })
  videoId: string;
}

export class RecordVideoViewQueryDto {
  @ApiProperty({
    description: '观众Token',
    type: String,
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsNotEmpty({ message: '观众Token不能为空' })
  @IsString({ message: '观众Token必须是字符串' })
  token: string;
}
