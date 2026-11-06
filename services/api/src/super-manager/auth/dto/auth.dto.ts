import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';

export class SuperAdminLoginDto {
  @ApiProperty({
    description: '帐号名称',
    required: true,
    example: 'admin',
  })
  @IsString()
  @IsNotEmpty({ message: '帐号名称不能为空' })
  @MaxLength(64, { message: '帐号名称长度不能超过64个字符' })
  username: string;

  @ApiProperty({
    description: '登录密码',
    required: true,
    example: 'password123',
  })
  @IsString()
  @IsNotEmpty({ message: '密码不能为空' })
  @MinLength(6, { message: '密码长度不能少于6个字符' })
  password: string;
}

export class SuperAdminLoginResDto {
  @ApiProperty({
    description: '访问令牌',
    required: true,
  })
  accessToken: string;
}

export class SuperAdminTokenPayload {
  @ApiProperty({
    description: '超级管理员ID',
  })
  adminId: string;

  @ApiProperty({
    description: '帐号名称',
  })
  username: string;

  @ApiProperty({
    description: '角色',
  })
  role: 'superAdmin';

  @ApiProperty({
    description: 'JWT类型',
  })
  jwtType: 'superAdmin';

  @ApiProperty({
    description: '是否为超级管理员',
  })
  isSuperAdmin: boolean;
}

export class SuperAdminRegisterDto {
  @ApiProperty({
    description: '超级管理员用户名',
    required: true,
  })
  @IsNotEmpty({ message: '密码不能为空' })
  @IsString()
  @IsNotEmpty({ message: '用户名不能为空' })
  username: string;

  @ApiProperty({
    description: '超级管理员密码',
    required: true,
  })
  @IsNotEmpty({ message: '密码不能为空' })
  @IsString({ message: '密码必须是字符串' })
  @MinLength(6, { message: '密码长度不能少于6位' })
  password: string;
}
