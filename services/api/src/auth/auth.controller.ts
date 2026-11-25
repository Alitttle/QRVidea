import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Headers,
  Header,
  Ip,
  Req,
} from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiBearerAuth,
  ApiSecurity,
} from '@nestjs/swagger';
import { portResult, PortResultType } from '../common/common';
import { ApiPortResult } from '../common/apiPortResult';
import {
  SignDto,
  SendCodeDto,
  SendEmailCodeDto,
  RegisterDto,
  LoginDto,
  LoginStatusDto,
  SendResetPasswordEmailDto,
  ResetPasswordDto,
  ChangePasswordDto,
  ValidateEmailDto,
  GetCaptchaResDto,
  LoginResDto,
  EmailRegisterDto,
  EmailRegisterResDto,
  CompleteInformationDto,
  TrialUpgradeDto,
  TrialStartDto,
  TrialStartResDto,
  GetTokenBySuperDto,
} from './dto/auth.dto';
import { AuthService } from './auth.service';
import { CodeAuthGuard } from './guards/code.guard';
import { RegisterTypeEnum } from '../common/enums/register-type.enum';
import { Request } from 'express';
import { ManageAuthGuard } from './guards/manage.guard';
import { GoogleAuthGuard } from './google-auth.guard';
import { RequestWithUser } from '../types/request';
import config from '../config';

const USER_AGENT_HEADER = 'user-agent';

@ApiTags('账号系统相关接口')
@ApiExtraModels(
  PortResultType,
  LoginStatusDto,
  LoginDto,
  SignDto,
  RegisterDto,
  SendCodeDto,
  SendEmailCodeDto,
  SendResetPasswordEmailDto,
  ResetPasswordDto,
  ChangePasswordDto,
  ValidateEmailDto,
  GetCaptchaResDto,
  LoginResDto,
  EmailRegisterDto,
  EmailRegisterResDto,
)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('kaptcha')
  @ApiOperation({
    summary: '获取验证码图片',
    description: '获取验证码图片, 返回SVG图片',
  })
  @ApiPortResult(GetCaptchaResDto)
  getCaptcha() {
    return this.authService.createCaptcha();
  }

  @Get('login-captcha')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Generate an image challenge for email login' })
  @ApiPortResult(GetCaptchaResDto)
  getLoginCaptcha(@Ip() ip: string) {
    return this.authService.createLoginCaptcha(ip);
  }

  @ApiOperation({ summary: '获取注册签名接口，用于手机获取短信验证码' })
  @ApiResponse({ status: 200, description: '获取签名成功' })
  @ApiResponse({ status: 400, description: '验证码错误' })
  @Post('reg-sign')
  @UseGuards(CodeAuthGuard)
  @ApiPortResult(SignDto)
  getSign() {
    const { t, h } = this.authService.validateCaptcha();
    return portResult.success('获取签名成功', { t, h });
  }

  @Post('send-code')
  @ApiOperation({
    summary: '发送验证码',
    description: '发送验证码, 返回验证码',
  })
  @UseGuards(CodeAuthGuard)
  @ApiPortResult()
  async sendCode(
    @Body() sendCodeDto: SendCodeDto,
    @Headers('referer') referer: string,
  ) {
    return this.authService.sendPhoneCode({ sendCodeDto, referer });
  }

  @Post('send-email-code')
  @ApiOperation({
    summary: '发送邮箱注册验证码',
    description: '向指定邮箱发送注册验证码',
  })
  @ApiPortResult()
  async sendEmailCode(
    @Body() sendEmailCodeDto: SendEmailCodeDto,
    @Headers('referer') referer: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    return this.authService.sendEmailCode({
      sendEmailCodeDto,
      referer,
      locale: sendEmailCodeDto.locale || acceptLanguage,
    });
  }

  @Post('register')
  @ApiOperation({
    summary: '注册',
    description: '注册',
  })
  @ApiPortResult()
  register(
    @Body() registerDto: RegisterDto,
    @Ip() ip: string,
    @Headers('referer') referer: string,
    @Headers(USER_AGENT_HEADER) registerUa: string,
    @Req() req: Request,
  ) {
    return this.authService.register({
      registerDto,
      ip,
      referer,
      registerUa,
      registerType: RegisterTypeEnum.WEBSITE,
      req,
    });
  }

  @Post('register/email')
  @ApiOperation({
    summary: '邮箱注册',
    description: '使用邮箱、验证码与密码注册，注册成功后返回登录 token',
  })
  @ApiPortResult(EmailRegisterResDto)
  registerByEmail(
    @Body() dto: EmailRegisterDto,
    @Ip() ip: string,
    @Headers('referer') referer: string,
    @Headers(USER_AGENT_HEADER) registerUa: string,
    @Req() req: Request,
  ) {
    return this.authService.registerByEmail({
      dto,
      ip,
      referer,
      registerUa,
      registerType: RegisterTypeEnum.EMAIL,
      req,
    });
  }

  @Post('trial')
  @ApiOperation({
    summary: '创建免注册试用会话',
    description: '在 b 后台创建统一的试用用户记录并直接返回后台 token',
  })
  @ApiPortResult(TrialStartResDto)
  startTrial(
    @Body() body: TrialStartDto,
    @Ip() ip: string,
    @Headers('referer') referer: string,
    @Headers('x-auth-token') token?: string,
  ) {
    return this.authService.startTrial({
      clientId: body?.clientId,
      ip,
      referer,
      token,
    });
  }

  // login
  @Post('login')
  @ApiOperation({
    summary: '登录',
    description: '登录',
  })
  @ApiPortResult(LoginResDto)
  async login(@Body() loginDto: LoginDto) {
    await this.authService.consumeLoginCaptcha(loginDto.captchaId, loginDto.captchaAnswer);
    return this.authService.login(loginDto);
  }

  @Get('login/login-status')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '获取登录状态' })
  @ApiPortResult(LoginStatusDto)
  getLoginStatus() {
    return portResult.success('获取登录状态成功', { logged: true });
  }

  @Get('login/google')
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({
    summary: '使用 Google 登录',
    description:
      '浏览器访问此地址跳转 Google 授权；query 需传 redirectUrl（登录成功后的前端地址）',
  })
  @ApiPortResult()
  loginGoogle() {
    return portResult.success('');
  }

  @Post('send-reset-password-email')
  @ApiOperation({ summary: '发送重置密码邮件' })
  @ApiPortResult()
  async sendResetPasswordEmail(@Body() dto: SendResetPasswordEmailDto) {
    return this.authService.sendResetPasswordEmailForApi(dto);
  }

  @Post('reset-password')
  @ApiOperation({ summary: '重置密码' })
  @ApiPortResult()
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  // 修改密码
  @Post('change-password')
  @ApiOperation({ summary: '修改密码' })
  @ApiBearerAuth()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Req() req: Request & { user: { userid: string } },
  ) {
    return this.authService.changePassword(dto, req.user.userid);
  }

  // /validate-email
  @Post('validate-email')
  @ApiOperation({ summary: '验证邮箱' })
  @ApiPortResult()
  async validateEmail(@Body() dto: ValidateEmailDto) {
    return this.authService.validateEmail(dto);
  }

  @Post('logout')
  @ApiOperation({ summary: '退出登录' })
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async logout(@Req() req: RequestWithUser) {
    return this.authService.logout(req.token);
  }

  @Post('complete-information')
  @ApiOperation({ summary: '完善用户信息' })
  @ApiBearerAuth()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async completeInformation(
    @Body() body: CompleteInformationDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.completeInformation({
      body,
      userid: req.user.userid,
      token: req.token,
    });
  }

  @Post('trial/upgrade')
  @ApiOperation({
    summary: '将当前免注册试用补登为正式账号',
    description:
      '只更新当前试用用户记录的登录凭据，保留已有内容，并轮换管理端 token',
  })
  @ApiBearerAuth()
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async upgradeTrial(
    @Body() body: TrialUpgradeDto,
    @Req() req: RequestWithUser,
  ) {
    return this.authService.upgradeTrial({
      body,
      userid: req.user.userid,
      token: req.token,
    });
  }

  @Post('get-token-by-super')
  @ApiOperation({ summary: '获取token' })
  @ApiBearerAuth()
  @ApiSecurity('manage-token')
  @ApiPortResult()
  async getTokenBySuper(@Body() body: GetTokenBySuperDto) {
    return await this.authService.getTokenBySuper(body);
  }
}
