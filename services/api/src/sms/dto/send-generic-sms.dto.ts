import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsPhoneNumber,
  IsNotEmpty,
  MinLength,
} from 'class-validator';

export class SendGenericSmsDto {
  @ApiProperty({
    description: '验证码ID',
    required: true,
  })
  @IsString()
  @MinLength(1, { message: '验证码ID不能为空' })
  @IsNotEmpty()
  captchaId: string;

  @ApiProperty({
    description: '验证码',
    required: true,
  })
  @IsString()
  @MinLength(1, { message: '验证码不能为空' })
  @IsNotEmpty()
  kaptcha: string;

  @ApiProperty({
    description: '手机号',
    required: true,
  })
  @IsPhoneNumber('CN', { message: '手机号格式不正确' })
  @IsNotEmpty()
  phoneNumber: string;

  @ApiProperty({
    description: '手机号区号',
    required: true,
    example: '+86',
  })
  @IsString({ message: '区号必须为字符串' })
  @MinLength(1, { message: '区号不能为空' })
  @IsNotEmpty()
  areaCode: string;
}
