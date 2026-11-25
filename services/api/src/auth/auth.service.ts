import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { createHash, randomInt } from 'crypto';
import svgCaptcha from 'svg-captcha';
import {
  LoginDto,
  RegisterDto,
  EmailRegisterDto,
  ResetPasswordDto,
  SendCodeDto,
  SendEmailCodeDto,
  SendResetPasswordEmailDto,
  ChangePasswordDto,
  ValidateEmailDto,
  CompleteInformationDto,
  TrialUpgradeDto,
  GetTokenBySuperDto,
} from './dto/auth.dto';
import { portResult, PortResultType } from '../common/common';
import { authLogger, outputLogger } from '../common/initLogger';
import {
  BANNED_MOBILE,
  SMS_SEND_COUNT,
  SMS_SEND_TIME,
  EMAIL_SEND_COUNT,
  EMAIL_SEND_TIME,
  MEMCACHE_ERROR_KEY,
} from '../common/redisStaticVal';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import {
  generateCode,
  getLittleSHA1,
  getMD5String,
  sha1,
  getRandStr,
  parseJson,
} from '../common/utils';
import { UserService } from '../user/user.service';
import * as crypto from 'crypto';
import apollo from '../config/runtime-settings';
import {
  getUserStatusByValue,
  UserStatus,
} from '../common/enums/user-status.enum';
import {
  getDomainStatusByValue,
  DomainStatus,
} from '../common/enums/domain-status.enum';
import { sendMsgToEmail } from '../common/email';
import { buildResetPasswordEmail } from './reset-password-email';
import { buildRegisterVerificationEmail } from './register-verification-email';
import config from '../config';
import { User } from '../user/entity/user.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import {
  CHILD_ADMIN_LOGIN_DENIED_MESSAGE,
  isChildLevelDeniedAdminLogin,
} from '../user-children/child-login-acl';
import { RegisterTypeEnum } from '../common/enums/register-type.enum';
import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { JwtService } from '@nestjs/jwt';
import { RequestWithUser, UserForToken } from '../types/request';
import type { GoogleOauthRequest, GoogleOauthSessionUser } from './google-oauth.types';
import { googleLoginResultUrl } from './google-oauth-state';
import { UserPackageService } from '../user/user-package.service';
import { generateResetPassword, isValidNewPassword, NEW_PASSWORD_MESSAGE } from './password-policy';
import { captchaError } from './captcha-error';
import { TrialService } from '../trial/trial.service';

const TRIAL_ACCOUNT_NOTE = 'QRVEO_FREE_TRIAL';
const TRIAL_CREATE_LIMIT = 10;
const TRIAL_CREATE_WINDOW_SECONDS = 60 * 60;
const TRIAL_SESSION_SECONDS = 14 * 24 * 60 * 60;
const TRIAL_USER_KEY_PREFIX = 'qrveo:trial:user:';
const TRIAL_CREATE_LOCK_PREFIX = 'qrveo:trial:lock:';
const LOGIN_CAPTCHA_KEY = 'qrveo:auth:login-captcha:';
const LOGIN_CAPTCHA_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
// The package implements this renderer but its types only declare the generators.
const renderCaptcha = svgCaptcha as unknown as (
  answer: string,
  options: Parameters<typeof svgCaptcha.create>[0],
) => string;

@Injectable()
export class AuthService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly aliyunSmsService: AliyunSmsService,
    private readonly userService: UserService,
    private readonly userPackageService: UserPackageService,
    private jwtService: JwtService,
    private readonly trialService: TrialService,
  ) {}

  async createCaptcha() {
    const captcha = svgCaptcha.create({
      size: 4, // 验证码长度
      noise: 2, // 干扰线条数
      color: true, // 验证码字符颜色
      background: '#f0f0f0', // 背景颜色
    });

    const captchaId = await this.getCaptchaId(captcha.text);

    return portResult.success('Código de verificación generado.', {
      captchaId,
      imgBase64: captcha.data,
    });
  }

  async createLoginCaptcha(ip: string) {
    const count = await this.redis.incrementWithExpiry(`${LOGIN_CAPTCHA_KEY}issue:${ip}`, 60);
    if (count > 60) {
      throw new HttpException(captchaError('CAPTCHA_TOO_MANY_REQUESTS', 429), HttpStatus.TOO_MANY_REQUESTS);
    }
    const answer = Array.from(
      { length: 4 },
      () => LOGIN_CAPTCHA_ALPHABET[randomInt(LOGIN_CAPTCHA_ALPHABET.length)],
    ).join('');
    const image = renderCaptcha(answer, {
      width: 124,
      height: 40,
      fontSize: 34,
      noise: 1,
      color: false,
    });
    const captchaId = uuid();
    await this.redis.set(LOGIN_CAPTCHA_KEY + captchaId, answer, 'EX', 180);
    return portResult.success('Código de verificación generado.', {
      captchaId,
      imgBase64: image,
    });
  }

  async consumeLoginCaptcha(id?: string, answer?: string): Promise<void> {
    if (!id || !answer) throw new BadRequestException(captchaError('CAPTCHA_REQUIRED'));
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[A-Z0-9]{4}$/i.test(answer)) {
      throw new BadRequestException(captchaError('CAPTCHA_INVALID'));
    }

    // Reading and deleting together prevents concurrent reuse across API replicas.
    const expected = await this.redis.getdel(LOGIN_CAPTCHA_KEY + id);
    if (!expected) throw new BadRequestException(captchaError('CAPTCHA_EXPIRED'));
    if (expected.toUpperCase() !== answer.toUpperCase()) {
      throw new BadRequestException(captchaError('CAPTCHA_INVALID'));
    }
  }

  async getCaptchaId(captcha: string) {
    const captchaId = uuid();
    await this.redis.set(captchaId, captcha, 'EX', 180);
    return captchaId;
  }

  async verifyCaptcha(captchaId: string, captcha: string): Promise<boolean> {
    const captchaOrigin = await this.redis.get(captchaId);
    if (!captchaOrigin || !captcha) {
      return false;
    }
    return captchaOrigin.toLowerCase() === captcha.toLowerCase();
  }

  validateCaptcha() {
    const t = Date.now();
    const h = createHash('md5').update(`cuplayersms_${t}`).digest('hex');

    return { t, h };
  }

  async sendPhoneCode(options: { sendCodeDto: SendCodeDto; referer: string }) {
    if (config.deployMode === 'private') {
      return portResult.info('La verificación por SMS no está habilitada.', 404);
    }
    const {
      sendCodeDto: { t, mobile },
      referer,
    } = options;
    if (!referer) {
      return portResult.error('referer不能为空');
    }
    // 确认允许的REFERER头
    if (
      !config.allowReferer.some((allowReferer) =>
        referer.includes(allowReferer),
      )
    ) {
      authLogger.info('sendsms referer illegal:', options);
      return portResult.info('referer非法', 500);
    }
    const diff = Date.now() - t;
    if (diff < 0 || diff > 1200000) {
      return portResult.info('时间已过期', 501);
    }

    const code = generateCode(4);
    const lock = await this.redis.set(
      `${SMS_SEND_TIME}_${mobile}`,
      code,
      'EX',
      180,
      'NX',
    );
    if (lock !== 'OK') {
      return captchaError('CAPTCHA_TOO_MANY_REQUESTS', 502);
    }

    // 使用 Lua 脚本原子性地递增计数并设置过期时间
    const times = await this.redis.incrementWithExpiry(
      `${SMS_SEND_COUNT}_${mobile}`,
      3600, // 1小时过期
    );
    if (times > 20) {
      return captchaError('CAPTCHA_TOO_MANY_REQUESTS', 503);
    }

    // 发送验证码
    return await this.aliyunSmsService.sendSingleSms({
      phoneNumber: mobile,
      templateParam: JSON.stringify({ code }),
    });
  }

  async sendEmailCode(options: {
    sendEmailCodeDto: SendEmailCodeDto;
    referer: string;
    locale?: string;
  }) {
    if (config.deployMode === 'private' && !config.emailVerificationRequired) {
      return portResult.info('La verificación por correo no está habilitada. Puedes registrarte directamente.', 501);
    }
    const {
      sendEmailCodeDto: { email },
      referer,
      locale,
    } = options;
    const normalizedEmail = email.trim().toLowerCase();
    if (!referer) {
      return portResult.error('referer不能为空');
    }
    if (
      !config.allowReferer.some((allowReferer) =>
        referer.includes(allowReferer),
      )
    ) {
      authLogger.info('sendEmailCode referer illegal:', options);
      return portResult.info('referer非法', 500);
    }

    const existing = await this.userService.findUserByEmail(normalizedEmail);
    if (existing) {
      return portResult.info('Este correo ya está registrado. Inicia sesión.', 409);
    }

    const code = generateCode(4);
    const lock = await this.redis.set(
      `${EMAIL_SEND_TIME}_${normalizedEmail}`,
      code,
      'EX',
      180,
      'NX',
    );
    if (lock !== 'OK') {
      return captchaError('CAPTCHA_TOO_MANY_REQUESTS', 502);
    }

    const times = await this.redis.incrementWithExpiry(
      `${EMAIL_SEND_COUNT}_${normalizedEmail}`,
      3600,
    );
    if (times > 20) {
      return captchaError('CAPTCHA_TOO_MANY_REQUESTS', 503);
    }

    const { subject, html } = buildRegisterVerificationEmail({ code, locale });
    try {
      await sendMsgToEmail({
        email: normalizedEmail,
        subject,
        html,
        type: 'html',
      });
      return portResult.success('Código enviado. Revisa tu correo.');
    } catch (error: unknown) {
      authLogger.error({
        type: 'sendEmailCode',
        error: error instanceof Error ? error.message : String(error),
        email: normalizedEmail,
      });
      await this.redis.del(`${EMAIL_SEND_TIME}_${normalizedEmail}`);
      return captchaError('CAPTCHA_SEND_FAILED', 504);
    }
  }

  private getEmailCode(email: string) {
    return this.redis.get(`${EMAIL_SEND_TIME}_${email.trim().toLowerCase()}`);
  }

  private async isBanned(mobile: string) {
    const banned = await this.redis.zscore(BANNED_MOBILE, mobile);
    return banned !== null;
  }

  private getMobileCode(mobile: string) {
    return this.redis.get(`${SMS_SEND_TIME}_${mobile}`);
  }

  async register(options: {
    registerDto: RegisterDto;
    ip: string;
    referer: string;
    openId?: string;
    registerUa: string;
    registerType: RegisterTypeEnum;
    loginId?: string;
    req: Request;
  }) {
    if (config.deployMode === 'private') {
      return portResult.info('私有化部署仅支持邮箱注册', 404);
    }
    const { registerDto } = options;
    const code = await this.getMobileCode(registerDto.mobile);
    if (!code) {
      return captchaError('CAPTCHA_EXPIRED', 500);
    }
    if (code !== registerDto.code) {
      return captchaError('CAPTCHA_INVALID', 501);
    }
    const isBanned = await this.isBanned(registerDto.mobile);
    if (isBanned) {
      return portResult.info('手机号已被禁止', 502);
    }
    return this.saveRegister(options);
  }

  async registerByEmail(options: {
    dto: EmailRegisterDto;
    ip: string;
    referer: string;
    registerUa: string;
    registerType: RegisterTypeEnum;
    req: Request;
  }): Promise<PortResultType<{ userId: string; token: string }>> {
    const { dto, referer } = options;
    const email = dto.email.trim().toLowerCase();
    const skipEmailCode =
      config.deployMode === 'private' && !config.emailVerificationRequired;
    if (!skipEmailCode) {
      if (!dto.code?.trim()) return captchaError('CAPTCHA_REQUIRED');
      const code = await this.getEmailCode(email);
      if (!code) {
        return captchaError('CAPTCHA_EXPIRED', 500);
      }
      if (code !== dto.code) {
        return captchaError('CAPTCHA_INVALID', 501);
      }
    }

    const existing = await this.userService.findUserByEmail(email);
    if (existing) {
      return portResult.info('Este correo ya está registrado. Inicia sesión.', 409);
    }

    const user = await this.createLocalUser({
      email,
      password: dto.password,
      name: dto.name,
      referer,
    });
    if (!skipEmailCode) {
      await this.redis.del(`${EMAIL_SEND_TIME}_${email}`);
    }
    const saleId = this.getSaleId({ referer });
    void this.registerPostProcess({
      email: user.email || email,
      mobile: '',
      saleId,
    });
    const token = await this.setLoginToken(user);
    return portResult.success('注册成功', { userId: user.userId, token });
  }

  async startTrial(options: {
    clientId?: string;
    ip: string;
    referer?: string;
    token?: string;
  }) {
    const clientKey =
      options.clientId?.trim().slice(0, 100) || options.ip || 'unknown';
    const trialUserKey = `${TRIAL_USER_KEY_PREFIX}${clientKey}`;
    const reusable = await this.getReusableTrialUser(
      clientKey,
      options.token,
    );
    if (reusable) {
      const token = await this.setLoginToken(
        reusable.user,
        true,
        reusable.remainingSeconds,
      );
      return portResult.success('Se ha restaurado tu prueba.', {
        userId: reusable.user.userId,
        token,
      });
    }

    const lockKey = `${TRIAL_CREATE_LOCK_PREFIX}${clientKey}`;
    const lockToken = uuid();
    const lockAcquired = await this.redis.set(
      lockKey,
      lockToken,
      'EX',
      10,
      'NX',
    );
    if (lockAcquired !== 'OK') {
      const concurrentReuse = await this.getReusableTrialUser(clientKey);
      if (concurrentReuse) {
        const token = await this.setLoginToken(
          concurrentReuse.user,
          true,
          concurrentReuse.remainingSeconds,
        );
        return portResult.success('Se ha restaurado tu prueba.', {
          userId: concurrentReuse.user.userId,
          token,
        });
      }
      return portResult.info('Se está creando tu espacio de prueba. Inténtalo de nuevo.', 429);
    }

    try {
      const creationReuse = await this.getReusableTrialUser(clientKey);
      if (creationReuse) {
        const token = await this.setLoginToken(
          creationReuse.user,
          true,
          creationReuse.remainingSeconds,
        );
        return portResult.success('Se ha restaurado tu prueba.', {
          userId: creationReuse.user.userId,
          token,
        });
      }

      const rateKey = `qrveo:trial:create:${clientKey}`;
      const created = await this.redis.incrementWithExpiry(
        rateKey,
        TRIAL_CREATE_WINDOW_SECONDS,
      );
      if (created > TRIAL_CREATE_LIMIT) {
        return portResult.info('Demasiados intentos de crear una prueba. Inténtalo más tarde.', 429);
      }

      const user = await this.createLocalUser({
        name: 'Cuenta de prueba',
        referer: options.referer,
        trial: true,
      });
      await this.trialService.bindClient(user.userId, clientKey);
      await this.redis.set(
        trialUserKey,
        user.userId,
        'EX',
        TRIAL_SESSION_SECONDS,
      );
      const token = await this.setLoginToken(user, true);
      return portResult.success('Tu espacio de prueba está listo.', {
        userId: user.userId,
        token,
      });
    } finally {
      await this.redis.del(lockKey);
    }
  }

  /**
   * A trial belongs to one browser client, not to every click of the trial CTA.
   * Redis keeps the client-to-user association, while an existing trial token
   * also lets an already signed-in browser recover its account if the mapping
   * is missing after an upgrade.
   */
  private async getReusableTrialUser(
    clientKey: string,
    token?: string,
  ): Promise<{ user: User; remainingSeconds: number } | null> {
    const trialUserKey = `${TRIAL_USER_KEY_PREFIX}${clientKey}`;
    const mappedUserId = await this.redis.get(trialUserKey) || await this.trialService.findByClientKey(clientKey);
    if (mappedUserId) {
      const user = await this.userService.selectUserByUserId(mappedUserId);
      if (this.isReusableTrialUser(user)) {
        const ttl = await this.redis.ttl(trialUserKey);
        return {
          user,
          remainingSeconds:
            ttl > 0
              ? Math.min(ttl, TRIAL_SESSION_SECONDS)
              : TRIAL_SESSION_SECONDS,
        };
      }
      await this.redis.del(trialUserKey);
    }

    if (!token) {
      return null;
    }
    const tokenPayload = parseJson(await this.redis.get(token)) as {
      userid?: string;
      isTrial?: boolean;
    } | null;
    if (
      !tokenPayload?.isTrial ||
      !tokenPayload.userid ||
      typeof tokenPayload.userid !== 'string'
    ) {
      return null;
    }
    const user = await this.userService.selectUserByUserId(tokenPayload.userid);
    if (!this.isReusableTrialUser(user)) {
      return null;
    }
    const tokenTtl = await this.redis.ttl(token);
    const remainingSeconds =
      tokenTtl > 0
        ? Math.min(tokenTtl, TRIAL_SESSION_SECONDS)
        : TRIAL_SESSION_SECONDS;
    await this.redis.set(
      trialUserKey,
      user.userId,
      'EX',
      remainingSeconds,
    );
    return { user, remainingSeconds };
  }

  private isReusableTrialUser(user: User | null): user is User {
    return Boolean(
      user &&
        user.status === UserStatus.TRIAL &&
        user.note === TRIAL_ACCOUNT_NOTE,
    );
  }

  async saveRegister(options: {
    registerDto: Omit<RegisterDto, 'code'>;
    ip: string;
    referer: string;
    openId?: string;
    registerUa: string;
    registerType: RegisterTypeEnum;
    loginId?: string;
    req: Request;
  }): Promise<PortResultType<{ userId: string }>> {
    const { registerDto, referer, openId } = options;
    if (registerDto.mobile) {
      const telephoneCount = await this.userService.getTelephoneCount(
        registerDto.mobile,
      );
      if (telephoneCount >= 3) {
        return portResult.info('手机号码注册超过3次了，请换个号码再注册', 503);
      }
    }
    const user = await this.createLocalUser({
      email: registerDto.email,
      name: registerDto.name,
      mobile: registerDto.mobile,
      password: registerDto.password,
      openId,
      referer,
      qq: registerDto.qq,
      industry: registerDto.industry,
      business: registerDto.business,
      teamScale: registerDto.teamScale,
    });
    const saleId = this.getSaleId({ saleId: registerDto.saleId, referer });
    this.registerPostProcess({
      email: user.email || '',
      mobile: registerDto.mobile,
      saleId,
    });
    return portResult.success('注册成功', { userId: user.userId });
  }

  /** 私有化部署：仅在本地 user 表创建用户，不依赖 union_user / Polyv API */
  private async createLocalUser(options: {
    email?: string;
    name?: string;
    mobile?: string;
    password?: string;
    openId?: string;
    referer?: string;
    qq?: string;
    industry?: string;
    business?: string;
    teamScale?: string;
    trial?: boolean;
  }): Promise<User> {
    const userId = await this.getUniqueUserId();
    const now = new Date();
    const email = options.email?.trim() || this.generateDefaultEmail(userId);
    const password = options.password
      ? getLittleSHA1(options.password)
      : options.openId
        ? undefined
        : getLittleSHA1(getRandStr(6));

    const user = await this.userService.createUser({
      userId,
      email,
      password,
      webDomain: options.referer,
      domainStatus: getDomainStatusByValue(DomainStatus.UNAUDITED),
      createdTime: now,
      lastModified: now,
      name: options.name || '',
      openId: options.openId,
      telephone: options.mobile,
      qq: options.qq || '',
      company: options.industry || '',
      business: options.business || '',
      teamScale: options.teamScale || '',
      status: getUserStatusByValue(
        options.trial ? UserStatus.TRIAL : UserStatus.NORMAL,
      ),
      note: options.trial ? TRIAL_ACCOUNT_NOTE : '',
    });
    await this.userPackageService.provisionDefaultPackage(user.userId);
    await this.trialService.initialize(user.userId);
    return user;
  }

  private getSaleId(options: { saleId?: number; referer?: string }) {
    const { saleId, referer } = options;
    if (saleId) {
      return saleId;
    }
    if (referer && referer.includes('live')) {
      // 直播
      return 900;
    }
    // 酷播
    return 901;
  }

  async registerPostProcess(options: {
    email: string;
    mobile: string;
    saleId: number;
  }): Promise<void> {
    const { email, mobile } = options;
    try {
      // Send email notification
      const content = `最新注册用户:登录名是:${email} 手机号码：${mobile} 来自于酷播`;
      sendMsgToEmail({
        email: config.polyvInfo.email,
        subject: '新用户注册!',
        html: content,
        type: 'text',
      });

      // Send SMS notifications
      if (mobile) {
        const source = '酷播注册';

        // Send SMS to user
        const userSmsResult = await this.aliyunSmsService.sendSingleSms({
          phoneNumber: mobile,
          templateParam: JSON.stringify({
            account: email,
            telephone: config.polyvInfo.telephone,
          }),
          templateCode: config.AliyunSms.registerMessageTemplateId,
        });

        // Send SMS to sales
        const salesSmsResult = await this.aliyunSmsService.sendSingleSms({
          phoneNumber: config.polyvInfo.mobile,
          templateParam: JSON.stringify({
            account: email,
            telephone: mobile,
            system: source,
          }),
          templateCode: config.AliyunSms.saleMessageTemplateId,
        });

        outputLogger.info(`用户注册成功发送短信`, {
          userSmsResult,
          salesSmsResult,
        });
      }
    } catch (error) {
      outputLogger.error('注册后处理失败', error);
    }
  }

  private readonly userIdPrefixes = 'abcdefghijklmnopqrstuvwxyz';

  private async getUniqueUserId(): Promise<string> {
    let userId: string;
    let isExist: boolean;

    do {
      userId = this.getRandomUserId();
      isExist = await this.userService.userExist(userId);
    } while (isExist);

    return userId;
  }

  getRandomUserId(): string {
    // 从 a-z 中随机选择一个字符作为前缀
    const randomPrefix = this.userIdPrefixes.charAt(
      Math.floor(Math.random() * this.userIdPrefixes.length),
    );

    // 生成9位随机字符串（因为前缀占1位，总共需要10位）
    const randomStr = crypto.randomUUID().replace(/-/g, '').substring(0, 9);

    // 组合前缀和随机字符串，确保总长度为10位
    return randomPrefix + randomStr;
  }

  private generateDefaultEmail(userId: string) {
    const template = apollo.getRegisterEmailDefaultGenerateTemplate();
    return template.replace('%s', userId);
  }

  // 登录流程集中处理 Union 用户同步与多种密码格式，复杂度较高；此处忽略 sonar 认知复杂度检查

  async login(loginDto: LoginDto): Promise<PortResultType<{ token: string }>> {
    const { email, password } = loginDto;

    // 获取登录错误次数
    const loginErrorCount = parseInt(
      String(await this.redis.get(MEMCACHE_ERROR_KEY + email)),
    );

    if (loginErrorCount && loginErrorCount >= 5) {
      throw new UnauthorizedException({
        message: '帐号已经被锁定，等待24小时后方可重新登录',
        data: 'errorCount',
      });
    }

    const user = await this.userService.findUserByEmail(email);

    // 验证密码
    if (user && this.passwordMatches(user.password, password)) {
      if (user.status === UserStatus.NORMAL || user.status === UserStatus.TRIAL) {
        // 清除错误记录
        if (loginErrorCount) {
          await this.redis.del(MEMCACHE_ERROR_KEY + email);
        }

        // 设置 session
        const token = await this.setLoginToken(user);

        return portResult.success('登录成功', { token });
      } else {
        return portResult.info('用户状态异常', 500);
      }
    }

    if (!user) {
      const childLogin = await this.loginAsChild(email, password);
      if (childLogin) {
        if (loginErrorCount) {
          await this.redis.del(MEMCACHE_ERROR_KEY + email);
        }
        return childLogin;
      }
    }

    // 记录登录错误
    const newErrorCount = (loginErrorCount || 0) + 1;
    await this.redis.incrementWithExpiry(
      MEMCACHE_ERROR_KEY + email,
      24 * 60 * 60, // 24小时过期
    );

    if (newErrorCount >= 5) {
      throw new UnauthorizedException({
        message: '帐号已经被锁定，等待24小时后方可重新登录',
        data: 'errorCount',
      });
    }

    throw new UnauthorizedException({
      message: `用户名或者密码错误,您还可以输入${5 - newErrorCount}次`,
      data: 'fail',
    });
  }

  async getToken(options: {
    user: UserForToken & {
      [key: string]: unknown;
    };
    rememberMe?: boolean;
    expireTime?: number;
  }) {
    const { user, rememberMe = false } = options;
    const payload = { ...user, jwtType: 'manage' };
    const token = this.jwtService.sign(payload, {
      secret: config.jwtConfig.secret,
    });
    const expireTime = rememberMe
      ? config.rememberMeTime
      : options.expireTime || config.jwtConfig.expireTime;
    await this.redis.set(token, JSON.stringify(payload), 'EX', expireTime);
    return token;
  }

  // private async setLoginSession(user: User) {
  //   return {
  //     email: user.email || '',
  //     userid: user.userId,
  //     name: user.name || '',
  //     isAdministrator: false,
  //     webDomain: user.webDomain || '',
  //   };
  // }

  private passwordMatches(
    stored: string | null | undefined,
    plain: string,
  ): boolean {
    if (!stored) {
      return false;
    }
    const little = getLittleSHA1(plain);
    const full = sha1(plain);
    return (
      stored === little ||
      stored === full ||
      stored === little.toUpperCase() ||
      stored === full.toUpperCase() ||
      stored.toUpperCase() === little.toUpperCase()
    );
  }

  private isChildExpired(expiredate: string | null | undefined): boolean {
    if (!expiredate) {
      return false;
    }
    const matched = expiredate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (!matched) {
      return false;
    }
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return matched[1] < today;
  }

  /**
   * 子账号不在 cuplayer.user，凭 cc_user_children 的邮箱和密码登录。
   * 会话里的账号 id 用父账号，资源仍归主账号。
   * 找不到子账号或密码不对时返回 null，交给主登录去记错误次数。
   */
  private async loginAsChild(
    email: string,
    password: string,
  ): Promise<PortResultType<{ token: string }> | null> {
    const child = await this.userService.findChildByEmail(email);
    if (!child || !this.passwordMatches(child.password, password)) {
      return null;
    }
    if (isChildLevelDeniedAdminLogin(child.userlevel)) {
      throw new UnauthorizedException({
        message: CHILD_ADMIN_LOGIN_DENIED_MESSAGE,
        data: 'fail',
      });
    }
    if (this.isChildExpired(child.expiredate)) {
      throw new UnauthorizedException({
        message: '子账号已过期',
        data: 'fail',
      });
    }

    const parent =
      (child.userEmail
        ? await this.userService.findUserByEmail(child.userEmail)
        : null) ||
      (child.userid
        ? await this.userService.selectUserByUserId(child.userid)
        : null);
    if (!parent) {
      throw new UnauthorizedException({
        message: '主账号不存在',
        data: 'fail',
      });
    }
    if (parent.status && parent.status !== String(UserStatus.NORMAL)) {
      return portResult.info('用户状态异常', 500);
    }

    const token = await this.setChildLoginToken(parent, child);
    return portResult.success('登录成功', { token });
  }

  async upgradeTrial(options: {
    body: TrialUpgradeDto;
    userid: string;
    token: string;
  }) {
    const { body, userid, token } = options;
    const currentUser = await this.userService.selectUserByUserId(userid);
    if (
      !currentUser ||
      (currentUser.status !== UserStatus.TRIAL &&
        currentUser.note !== TRIAL_ACCOUNT_NOTE)
    ) {
      return portResult.fail('当前会话不是免注册试用账号');
    }

    const email = body.email.trim().toLowerCase();
    const emailRegex =
      /^(?=.{1,50}$)[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email) || apollo.isDefaultEmail(userid, email)) {
      return portResult.fail('请输入有效的正式登录邮箱');
    }
    const existingUser = await this.userService.findUserByEmail(email);
    if (existingUser && existingUser.userId !== userid) {
      return portResult.fail('该邮箱已被其他账号使用');
    }
    if (body.password !== body.confirmPassword) {
      return portResult.fail('两次输入的密码不一致');
    }
    if (!isValidNewPassword(body.password)) {
      return portResult.fail(NEW_PASSWORD_MESSAGE);
    }

    await this.userService.updateUser(userid, {
      email,
      password: getLittleSHA1(body.password),
      name: body.name.trim(),
      company: body.company?.trim() || '',
      status: getUserStatusByValue(UserStatus.NORMAL),
      note: '',
      lastModified: new Date(),
    });
    await this.redis.del(token);
    const upgradedUser = await this.userService.selectUserByUserId(userid);
    if (!upgradedUser) {
      return portResult.error('正式账号创建后无法读取用户记录');
    }
    const nextToken = await this.setLoginToken(upgradedUser);
    return portResult.success('正式账号已创建，后续请使用该邮箱登录', {
      token: nextToken,
      email,
    });
  }

  private async setLoginToken(
    user: User,
    isTrial = false,
    expireTime?: number,
  ) {
    const state = isTrial ? await this.trialService.status(user.userId) : null;
    const trialExpiresAt = state?.expiresAt ? new Date(state.expiresAt).toISOString() : undefined;
    const token = await this.getToken({
      user: {
        userid: user.userId,
        ccUserId: user.userId,
        username: user.name || '',
        email: user.email || '',
        name: user.name || '',
        isAdministrator: false,
        webDomain: user.webDomain || '',
        jwtType: 'manage',
        isTrial,
        trialExpiresAt,
      },
      rememberMe: false,
      // Session lifetime is independent of the business deadline; expired users can upgrade.
      expireTime: isTrial ? TRIAL_SESSION_SECONDS : undefined,
    });

    await this.userService.updateUserLoginTime(user.userId);
    return token;
  }

  private async setChildLoginToken(parent: User, child: CcUserChildren) {
    return this.getToken({
      user: {
        userid: parent.userId,
        ccUserId: parent.userId,
        username: child.childusername || parent.name || '',
        email: parent.email || child.userEmail || '',
        name: child.childusername || parent.name || '',
        isAdministrator: false,
        webDomain: parent.webDomain || '',
        jwtType: 'manage',
        childuserid: child.childuserid,
        childEmail: child.childemail || '',
        childusername: child.childusername || '',
        userlevel:
          child.userlevel == null ? undefined : String(child.userlevel),
      },
      rememberMe: false,
    });
  }

  /**
   * Passport validate：Google 登录/注册（与 overseas-vod 一致）
   */
  async googleSignin(options: {
    username?: string;
    email?: string;
    googleSub: string;
    req: Request;
    ip: string;
    referer: string;
    ua: string;
  }): Promise<GoogleOauthSessionUser> {
    const email = options.email?.trim();
    if (!email) {
      throw new UnauthorizedException('Google 账号未返回邮箱，无法登录');
    }
    if (!options.googleSub) {
      throw new UnauthorizedException('Google 账号标识缺失，无法登录');
    }

    let user = await this.userService.findUserByEmail(email);
    let isNew = false;

    if (!user) {
      user = await this.createLocalUser({
        email,
        name: options.username || email.split('@')[0] || 'Google',
        openId: options.googleSub,
        referer: options.referer,
      });
      isNew = true;
    }

    if (!user) {
      throw new UnauthorizedException('无法加载用户');
    }
    if (user.status !== UserStatus.NORMAL) {
      throw new UnauthorizedException('账号状态异常，无法登录');
    }

    if (!user.openId && options.googleSub) {
      await this.userService.updateUserOpenId(user.userId, options.googleSub);
    }

    return { user, isNew };
  }

  async oauth2ForGoogle(
    req: GoogleOauthRequest,
    res: Response,
  ): Promise<void> {
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    if (!req.googleOAuthReturnUrl) {
      res.status(400).send('invalid Google sign-in state');
      return;
    }

    const sessionUser = req.user;
    if (!sessionUser?.user) {
      res.status(401).send('login failed');
      return;
    }

    const token = await this.setLoginToken(sessionUser.user);
    const target = googleLoginResultUrl(
      req.googleOAuthReturnUrl,
      token,
      sessionUser.isNew,
    );
    res.redirect(307, target);
  }

  async sendResetPasswordEmailForApi(dto: SendResetPasswordEmailDto) {
    const user = await this.userService.findUserByEmail(dto.email);
    if (!user) {
      throw new HttpException('该邮箱为非系统用户', HttpStatus.BAD_REQUEST);
    }

    const now = Date.now();
    const psw = getMD5String(String(user.password) + now);

    const frontEndBase = config.frontEndUrl.replace(/\/$/, '');
    const resetQuery = new URLSearchParams({
      user: dto.email,
      lip: psw,
      ts: String(now),
    });
    const resetUrl = `${frontEndBase}/#/reset-password?${resetQuery.toString()}`;
    const sendResult = await this.sendResetPasswordEmail({
      url: resetUrl,
      toEmail: dto.email,
      name: user.name || '',
      locale: dto.locale,
    });

    if (sendResult) {
      return portResult.success('发送成功，请注意查收');
    } else {
      throw new HttpException('发送失败', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async sendResetPasswordEmail(options: {
    url: string;
    toEmail: string;
    name: string;
    locale?: string;
  }): Promise<boolean> {
    const { url, toEmail, name, locale } = options;
    const { subject, html } = buildResetPasswordEmail({ name, url, locale });
    const testOptions = {
      email: toEmail,
      subject,
      html,
      type: 'html' as const,
    };

    try {
      await sendMsgToEmail(testOptions);
      return true;
    } catch (error) {
      console.error('发送重置密码邮件失败:', error);
      return false;
    }
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.userService.findUserByEmail(dto.email);
    if (!user) {
      throw new HttpException('用户不存在', HttpStatus.BAD_REQUEST);
    }

    if (getMD5String(user.password + dto.ts) !== dto.lip) {
      throw new HttpException('重置链接无效', HttpStatus.BAD_REQUEST);
    }

    const now = Date.now();
    const timestamp = parseInt(dto.ts);
    if (now > timestamp + 24 * 60 * 60 * 1000) {
      throw new HttpException(
        '页面已经过时，请重新提交重置密码请求',
        HttpStatus.BAD_REQUEST,
      );
    }

    const newPassword = generateResetPassword();
    const hashedPassword = getLittleSHA1(newPassword);
    const updateResult = await this.userService.resetPassword(
      user.userId,
      hashedPassword,
    );

    if (updateResult) {
      return portResult.success(`更新成功，请使用新密码登录`, {
        password: newPassword,
      });
    }
    throw new HttpException('密码重置失败', HttpStatus.BAD_REQUEST);
  }

  async changePassword(dto: ChangePasswordDto, userId: string) {
    const { oldPassword, password, confirmPassword } = dto;

    // 验证两次密码是否一致
    if (password !== confirmPassword) {
      throw new HttpException('两次密码不一致', HttpStatus.BAD_REQUEST);
    }

    const user = await this.userService.selectUserByUserId(userId);
    if (!user) {
      throw new HttpException('用户不存在', HttpStatus.BAD_REQUEST);
    }

    if (user.password !== getLittleSHA1(oldPassword)) {
      throw new HttpException('旧密码错误', HttpStatus.BAD_REQUEST);
    }

    const newPasswordHash = getLittleSHA1(password);
    const resetResult = await this.userService.resetPassword(
      user.userId,
      newPasswordHash,
    );
    if (resetResult) {
      return portResult.success('success');
    }
    throw new HttpException('出错了,请重新修改密码', HttpStatus.BAD_REQUEST);
  }

  async validateEmail(dto: ValidateEmailDto) {
    const { email } = dto;
    const user = await this.userService.findUserByEmail(email);
    if (!user) {
      throw new HttpException('用户不存在', HttpStatus.BAD_REQUEST);
    }
  }

  async logout(token: string) {
    await this.redis.del(token);
    return portResult.success('退出登录成功');
  }

  async completeInformation(options: {
    body: CompleteInformationDto;
    userid: string;
    token: string;
  }) {
    const { body, userid, token } = options;
    // 使用Redis锁防止重复提交
    const lockKey = `lock:perfect-user-node:${userid}`;
    const lockVal = getRandStr(32);
    let acquire = false;

    try {
      // 尝试获取锁，30秒过期
      const result = await this.redis.set(lockKey, lockVal, 'EX', 30, 'NX');
      acquire = result === 'OK';

      if (!acquire) {
        return portResult.error('请勿重复提交');
      }

      return await this.doPerfectUser(body, userid, token);
    } finally {
      // 释放锁
      if (acquire) {
        await this.redis.del(lockKey);
      }
    }
  }

  private async doPerfectUser(
    body: CompleteInformationDto,
    userid: string,
    token: string,
  ) {
    const { email } = body;
    let requireResetSessionEmail = false;

    const currentUser = await this.userService.selectUserByUserId(userid);
    if (!currentUser) {
      return portResult.error('用户不存在');
    }

    console.log(
      'isDefaultEmail=>',
      apollo.isDefaultEmail(userid, currentUser.email ?? ''),
    );
    if (apollo.isDefaultEmail(userid, currentUser.email ?? '')) {
      if (!email) {
        return portResult.error('邮箱不能为空');
      }

      if (apollo.isDefaultEmail(userid, email)) {
        return portResult.error('邮箱不符合规则，请重新填写');
      }

      // 邮箱格式验证
      const emailRegex =
        /^(?=.{1,50}$)[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!emailRegex.test(email)) {
        return portResult.error('邮箱不符合规则，请重新填写');
      }

      // 检查邮箱是否已被使用
      const existingUser = await this.userService.findUserByEmail(email);

      if (existingUser && existingUser.userId !== userid) {
        return portResult.error('该邮箱已被使用，请更换');
      }

      requireResetSessionEmail = true;
    } else {
      // 已经绑定过邮箱的，不允许再改邮箱
      body.email = undefined;
    }

    try {
      if (requireResetSessionEmail) {
        const tokenResult = await this.redis.get(token);
        if (tokenResult) {
          const tokenPayload = parseJson(tokenResult);
          if (tokenPayload && tokenPayload.email) {
            tokenPayload.email = email;
          }
          await this.redis.set(
            token,
            JSON.stringify(tokenPayload),
            'EX',
            config.rememberMeTime,
          );
        }
      }

      await this.userService.updateUser(userid, {
        email,
        company: body.company,
        name: body.name,
        lastModified: new Date(),
      });

      return portResult.success('完善信息成功');
    } catch (error) {
      return portResult.error('完善信息失败');
    }
  }

  async bindCuplayerUserEmail(body: CompleteInformationDto, userId: string) {
    const { email } = body;

    if (!email) {
      return {
        success: false,
        message: '邮箱不能为空',
      };
    }

    try {
      await this.userService.updateUser(userId, {
        email,
        lastModified: new Date(),
      });

      outputLogger.info(`用户邮箱更新成功: userId=${userId}, email=${email}`);

      return {
        success: true,
        message: '邮箱更新成功',
      };
    } catch (error) {
      outputLogger.error(`更新用户邮箱失败: userId=${userId}`, error);
      return {
        success: false,
        message: '邮箱更新失败',
      };
    }
  }

  async getTokenBySuper(body: GetTokenBySuperDto) {
    const { userid, username } = body;
    if (!userid || !username) {
      return portResult.error('用户id和用户名不能为空');
    }
    if (username !== 'insider-cuplayer') {
      return portResult.error('权限不足');
    }

    const user = await this.userService.selectUserByUserId(userid);

    if (!user) {
      return portResult.fail('用户不存在');
    }

    const token = await this.getToken({
      user: {
        userid: user.userId,
        ccUserId: user.userId,
        username: user.name || '',
        email: user.email || '',
        name: user.name || '',
        isAdministrator: false,
        webDomain: user.webDomain || '',
        jwtType: 'manage',
      },
      rememberMe: false,
    });

    return portResult.success('获取token成功', { token });
  }
}
