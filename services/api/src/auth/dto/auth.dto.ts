import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsPhoneNumber,
  IsNumber,
  IsNotEmpty,
  IsOptional,
  MaxLength,
  IsEmail,
  Length,
  Matches,
} from 'class-validator';
import { NEW_PASSWORD_PATTERN, NEW_PASSWORD_MESSAGE } from '../password-policy';

export class SignDto {
  @ApiProperty({
    description: '时间戳',
  })
  t: string;

  @ApiProperty({
    description: '签名',
  })
  @IsString()
  h: string;
}

class UserBaseInfo {
  @ApiProperty({
    description: '手机号',
  })
  @IsPhoneNumber('CN', { message: '手机号格式不正确' })
  mobile: string;

  @ApiProperty({
    description: '验证码',
  })
  @IsString()
  code: string;
}

export class SendCodeDto extends UserBaseInfo {
  @ApiProperty({
    description: '时间戳',
  })
  @IsNumber()
  t: number;

  @ApiProperty({
    description: '签名',
  })
  @IsString()
  h: string;
}

const REGISTRATION_EMAIL_REQUIRED = 'Introduce tu correo electrónico.';
const REGISTRATION_EMAIL_INVALID = 'Introduce un correo electrónico válido.';

export class SendEmailCodeDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail({}, { message: REGISTRATION_EMAIL_INVALID })
  @IsNotEmpty({ message: REGISTRATION_EMAIL_REQUIRED })
  email: string;

  @ApiProperty({
    description: '邮件语言（与 cuplayer-admin systemSetting.language 一致）',
    required: false,
    example: 'es_ES',
  })
  @IsOptional()
  @IsString()
  locale?: string;
}

export class EmailRegisterDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail({}, { message: REGISTRATION_EMAIL_INVALID })
  @IsNotEmpty({ message: REGISTRATION_EMAIL_REQUIRED })
  email: string;

  @ApiProperty({
    description: '邮箱验证码（私有化未启用 SMTP 时可传空字符串）',
    required: true,
  })
  @IsString()
  @IsOptional()
  code?: string;

  @ApiProperty({
    description: '密码',
    required: true,
  })
  @IsString()
  @IsNotEmpty({ message: 'Introduce tu contraseña.' })
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({
    description: '用户名',
    required: false,
  })
  @IsString()
  @IsOptional()
  name?: string;
}

export class EmailRegisterResDto {
  @ApiProperty({
    description: '用户 ID',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    description: '登录 token',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class RegisterDto extends UserBaseInfo {
  @ApiProperty({
    description: '密码',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password?: string;

  @ApiProperty({
    description: '邮箱',
    required: false,
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({
    description: '用户名',
    required: false,
  })
  @IsString()
  @IsOptional()
  name?: string = '未知';

  @ApiProperty({
    description: '来源',
    required: false,
  })
  @IsString()
  @IsOptional()
  fromWhere?: string = '6';

  @ApiProperty({
    description: 'QQ',
    required: false,
  })
  @IsString()
  @IsOptional()
  qq?: string;

  @ApiProperty({
    description: '行业',
    required: false,
  })
  @IsString()
  @IsOptional()
  industry?: string;

  @ApiProperty({
    description: '业务',
    required: false,
  })
  @IsString()
  @IsOptional()
  business?: string;

  @ApiProperty({
    description: '域名',
    required: false,
  })
  @IsString()
  @IsOptional()
  teamScale?: string;

  @ApiProperty({
    description: '销售ID',
    required: false,
  })
  @IsNumber()
  @IsOptional()
  saleId?: number;

  @ApiProperty({
    description: '域名',
    required: false,
  })
  @IsString()
  @IsOptional()
  domain?: string;

  @ApiProperty({
    description: '邀请人',
    required: false,
  })
  @IsString()
  @IsOptional()
  inviter?: string;

  @ApiProperty({
    description: '职位',
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  job?: string;
}

export class LoginDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: '密码',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({ required: true, description: 'Login image challenge ID' })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  captchaId?: string;

  @ApiProperty({ required: true, description: 'Four letters or digits from the login image' })
  @IsOptional()
  @IsString()
  @MaxLength(4)
  captchaAnswer?: string;
}

export class LoginResDto {
  @ApiProperty({
    description: 'token',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class LoginStatusDto {
  @ApiProperty({
    description: '用户是否登录',
    example: true,
    required: true,
  })
  logged: boolean = false;
}

export class SendResetPasswordEmailDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail({}, { message: '请输入有效的邮箱地址' })
  @IsNotEmpty({ message: '邮箱地址不能为空' })
  email: string;

  @ApiProperty({
    description: '邮件语言（与 cuplayer-admin systemSetting.language 一致）',
    required: false,
    example: 'es_ES',
  })
  @IsOptional()
  @IsString()
  locale?: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail({}, { message: '请输入有效的邮箱地址' })
  @IsNotEmpty({ message: '邮箱地址不能为空' })
  email: string;

  @ApiProperty({
    description: '重置链接',
    required: true,
  })
  @IsNotEmpty({ message: '重置链接无效' })
  lip: string;

  @ApiProperty({
    description: '重置链接已过期',
    required: true,
  })
  @IsNotEmpty({ message: '重置链接已过期' })
  ts: string;
}

export class ChangePasswordDto {
  @ApiProperty({
    description: '旧密码',
    required: true,
  })
  @IsNotEmpty({ message: '旧密码不能为空' })
  @IsString()
  oldPassword: string;

  @ApiProperty({
    description: '新密码',
    required: true,
  })
  @IsNotEmpty({ message: '新密码不能为空' })
  @IsString()
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({
    description: '确认密码',
    required: true,
  })
  @IsNotEmpty({ message: '确认密码不能为空' })
  @IsString()
  confirmPassword: string;
}

export class ValidateEmailDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail({}, { message: '请输入有效的邮箱地址' })
  @IsNotEmpty({ message: '邮箱地址不能为空' })
  email: string;
}

export class GetCaptchaResDto {
  @ApiProperty({
    description: '验证码id',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  captchaId: string;

  @ApiProperty({
    description: '验证码图片',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  imgBase64: string;
}

export class CompleteInformationDto {
  @ApiProperty({
    description: '邮箱',
    required: true,
  })
  @IsEmail({}, { message: '请输入有效的邮箱地址' })
  @IsNotEmpty({ message: '邮箱地址不能为空' })
  email?: string;

  @ApiProperty({
    description: '公司名称',
    required: true,
  })
  @IsString()
  @IsNotEmpty({ message: '组织机构/公司名称不能为空' })
  company: string;

  @ApiProperty({
    description: '联系人',
    required: true,
  })
  @IsString()
  @IsNotEmpty({ message: '联系人姓名不能为空' })
  name: string;
}

/**
 * 免注册试用在 b 后台内补登为正式账号。
 * 只更新当前试用用户记录，不创建第二套账号，因此已有内容与 token 归属保持不变。
 */
export class TrialUpgradeDto {
  @ApiProperty({
    description: '正式登录邮箱',
    required: true,
  })
  @IsEmail({}, { message: '请输入有效的邮箱地址' })
  @IsNotEmpty({ message: '邮箱地址不能为空' })
  email: string;

  @ApiProperty({
    description: '联系人姓名',
    required: true,
  })
  @IsString()
  @IsNotEmpty({ message: '联系人姓名不能为空' })
  @MaxLength(64, { message: '联系人姓名不能超过64个字符' })
  name: string;

  @ApiProperty({
    description: '组织机构/公司名称',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: '组织机构名称不能超过255个字符' })
  company?: string;

  @ApiProperty({
    description: '正式登录密码',
    required: true,
  })
  @IsString()
  @IsNotEmpty({ message: '密码不能为空' })
  @Matches(NEW_PASSWORD_PATTERN, { message: NEW_PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({
    description: '确认密码',
    required: true,
  })
  @IsString()
  @IsNotEmpty({ message: '确认密码不能为空' })
  confirmPassword: string;
}

export class TrialStartResDto {
  @ApiProperty({
    description: '试用用户 ID',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({
    description: '试用会话 token',
    required: true,
  })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class TrialStartDto {
  @ApiProperty({
    description: '浏览器本地试用标识，用于避免同一局域网出口共用一个限流计数',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  clientId?: string;
}

export class GetTokenBySuperDto {
  @ApiProperty({
    description: '用户id',
  })
  @IsString()
  @IsNotEmpty()
  userid: string;

  @ApiProperty({
    description: 'username',
  })
  @IsString()
  username: string;
}
