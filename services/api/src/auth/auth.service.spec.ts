import config from '../config';
import { captchaError } from './captcha-error';
import { isValidNewPassword } from './password-policy';
import { TrialService } from '../trial/trial.service';
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn().mockResolvedValue({
    incrementWithExpiry: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
    zscore: jest.fn(),
    del: jest.fn(),
  }),
}));

jest.mock('../config/runtime-settings', () => ({
  on: jest.fn(),
  getRegisterEmailDefaultGenerateTemplate: jest.fn(),
  getRedisSetting: jest.fn().mockReturnValue({ host: '127.0.0.1', port: 6379 }),
  getVodRedisSetting: jest
    .fn()
    .mockReturnValue({ host: '127.0.0.1', port: 6379 }),
  getPrimaryMysqlDatabase: jest.fn().mockReturnValue('polyv'),
  getCuplayerMysqlDatabase: jest.fn().mockReturnValue('cuplayer'),
  isDefaultEmail: jest.fn(),
}));

jest.mock('../common/email', () => ({
  sendMsgToEmail: jest.fn(),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import { Redis } from 'ioredis';
import { SendCodeDto, SendEmailCodeDto } from './dto/auth.dto';
import { portResult } from '../common/common';
import { SMS_SEND_COUNT, SMS_SEND_TIME, EMAIL_SEND_COUNT, EMAIL_SEND_TIME } from '../common/redisStaticVal';
import { createHash } from 'crypto';
import { UserService } from '../user/user.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserPackageService } from '../user/user-package.service';
import apollo from '../config/runtime-settings';
import { RegisterDto } from './dto/auth.dto';
import {
  UserStatus,
  getUserStatusByValue,
} from '../common/enums/user-status.enum';
import {
  DomainStatus,
  getDomainStatusByValue,
} from '../common/enums/domain-status.enum';
import { User } from '../user/entity/user.entity';
import { getName } from '../common/enums/get-user-from.enum';
import { UnauthorizedException } from '@nestjs/common';
import { getLittleSHA1, sha1, getMD5String } from '../common/utils';
import { RegisterTypeEnum } from '../common/enums/register-type.enum';
import { Request, type Response } from 'express';
import { HttpException, HttpStatus } from '@nestjs/common';
import { ResetPasswordDto } from './dto/auth.dto';
import { ChangePasswordDto } from './dto/auth.dto';
import { JwtService } from '@nestjs/jwt';
import { sendMsgToEmail } from '../common/email';

describe('AuthService', () => {
  let service: AuthService;
  let redisMock: jest.Mocked<Redis>;
  let vodRedisMock: jest.Mocked<Redis>;
  let aliyunSmsServiceMock: jest.Mocked<AliyunSmsService>;
  let userServiceMock: jest.Mocked<UserService>;
  beforeEach(async () => {
    redisMock = {
      incrementWithExpiry: jest.fn(),
      set: jest.fn(),
      get: jest.fn(),
      ttl: jest.fn(),
      zscore: jest.fn(),
      del: jest.fn(),
      getdel: jest.fn(),
    } as any;

    aliyunSmsServiceMock = {
      sendSingleSms: jest.fn(),
    } as any;

    userServiceMock = {
      getTelephoneCount: jest.fn(),
      createUser: jest.fn(),
      userExist: jest.fn(),
      findUserByEmail: jest.fn(),
      findChildByEmail: jest.fn().mockResolvedValue(null),
      findUnionUserByEmail: jest.fn(),
      syncUserFromSaas: jest.fn(),
      updateUserLoginTime: jest.fn(),
      getByOpenId: jest.fn(),
      getUsersByPhone: jest.fn(),
      updateUserOpenId: jest.fn(),
      selectUserByUserId: jest.fn(),
      resetPassword: jest.fn(),
      updateUser: jest.fn(),
      setPasswordNull: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: TrialService, useValue: { initialize: jest.fn(), status: jest.fn().mockResolvedValue(null), assertPublic: jest.fn(), findByClientKey: jest.fn(), bindClient: jest.fn() } },
        AuthService,
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('mock-token') },
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redisMock,
        },
        {
          provide: AliyunSmsService,
          useValue: aliyunSmsServiceMock,
        },
        {
          provide: UserService,
          useValue: userServiceMock,
        },
        {
          provide: UserPackageService,
          useValue: {
            provisionDefaultPackage: jest.fn(),
            resolvePackagetypeIdForUser: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    redisMock = module.get('default_IORedisModuleConnectionToken');
    aliyunSmsServiceMock = module.get(AliyunSmsService);
    userServiceMock = module.get(UserService);
  });

  it('issues a short-lived login image and consumes its answer only once', async () => {
    redisMock.incrementWithExpiry.mockResolvedValue(1);
    const challenge = await service.createLoginCaptcha('127.0.0.1');
    const { captchaId, imgBase64 } = challenge.data;
    expect(imgBase64).toContain('<svg');
    const [key, answer, expiry, ttl] = redisMock.set.mock.calls[0];
    expect(key).toBe(`qrveo:auth:login-captcha:${captchaId}`);
    expect(expiry).toBe('EX');
    expect(ttl).toBe(180);
    redisMock.getdel.mockResolvedValueOnce(String(answer)).mockResolvedValueOnce(null);
    await expect(service.consumeLoginCaptcha(captchaId, String(answer).toLowerCase())).resolves.toBeUndefined();
    await expect(service.consumeLoginCaptcha(captchaId, String(answer))).rejects.toMatchObject({
      response: { code: 'CAPTCHA_EXPIRED' },
    });
  });

  it('rejects absent and incorrect login answers', async () => {
    await expect(service.consumeLoginCaptcha()).rejects.toMatchObject({
      response: { code: 'CAPTCHA_REQUIRED' },
    });
    redisMock.getdel.mockResolvedValueOnce('AB23');
    await expect(service.consumeLoginCaptcha('00000000-0000-0000-0000-000000000000', 'XY89')).rejects.toMatchObject({
      response: { code: 'CAPTCHA_INVALID' },
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    // Mock sendMsgToEmail to prevent actual email sending during tests
    (sendMsgToEmail as jest.Mock).mockResolvedValue({
      messageId: 'test-message-id',
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('startTrial', () => {
    const existingTrial = {
      userId: 'trial-user',
      email: 'polyv-default-trial-user@polyv.net',
      name: 'Cuenta de prueba',
      status: UserStatus.TRIAL,
      note: 'QRVEO_FREE_TRIAL',
    } as User;

    it('reuses the trial user mapped to the same browser client', async () => {
      redisMock.get.mockResolvedValue(existingTrial.userId);
      redisMock.ttl.mockResolvedValue(3600);
      userServiceMock.selectUserByUserId.mockResolvedValue(existingTrial);

      const result = await service.startTrial({
        clientId: 'browser-client',
        ip: '127.0.0.1',
      });

      expect(result.data?.userId).toBe(existingTrial.userId);
      expect(result.data?.token).toBe('mock-token');
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
      expect(redisMock.incrementWithExpiry).not.toHaveBeenCalled();
    });

    it('recovers a trial account from the shared token and seeds its mapping', async () => {
      redisMock.get.mockImplementation((key: string) =>
        Promise.resolve(
          key === 'shared-trial-token'
            ? JSON.stringify({
                userid: existingTrial.userId,
                isTrial: true,
              })
            : null,
        ),
      );
      redisMock.ttl.mockResolvedValue(7200);
      userServiceMock.selectUserByUserId.mockResolvedValue(existingTrial);
      redisMock.set.mockResolvedValue('OK');

      const result = await service.startTrial({
        clientId: 'browser-client',
        ip: '127.0.0.1',
        token: 'shared-trial-token',
      });

      expect(result.data?.userId).toBe(existingTrial.userId);
      expect(redisMock.set).toHaveBeenCalledWith(
        'qrveo:trial:user:browser-client',
        existingTrial.userId,
        'EX',
        7200,
      );
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
    });

    it('checks for a reusable account before applying the creation limit', async () => {
      redisMock.get.mockResolvedValue(null);
      redisMock.set.mockResolvedValue('OK');
      redisMock.incrementWithExpiry.mockResolvedValue(11);

      const result = await service.startTrial({
        clientId: 'new-browser-client',
        ip: '127.0.0.1',
      });

      expect(result).toEqual(
        portResult.info('Demasiados intentos de crear una prueba. Inténtalo más tarde.', 429),
      );
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendPhoneCode', () => {
    beforeEach(() => { jest.replaceProperty(config, 'allowReferer', ['https://qrveo.com']); jest.replaceProperty(config, 'deployMode', 'cloud'); });
    const mockSendCodeDto: SendCodeDto = {
      mobile: '13800138000',
      t: Date.now(),
      code: '1234',
      h: 'mock-hash',
    };

    it('should return error when referer is empty', async () => {
      const result = await service.sendPhoneCode({
        sendCodeDto: mockSendCodeDto,
        referer: '',
      });
      expect(result).toEqual(portResult.error('referer不能为空'));
    });

    it('should return error when referer is invalid', async () => {
      const result = await service.sendPhoneCode({
        sendCodeDto: mockSendCodeDto,
        referer: 'invalid-referer.com',
      });
      expect(result).toEqual(portResult.info('referer非法', 500));
    });

    it('should return error when time is expired', async () => {
      const expiredDto = {
        ...mockSendCodeDto,
        t: Date.now() - 1200001, // 超过20分钟
      };
      const result = await service.sendPhoneCode({
        sendCodeDto: expiredDto,
        referer: 'https://qrveo.com',
      });
      expect(result).toEqual(portResult.info('时间已过期', 501));
    });

    it('should return error when sending too frequently', async () => {
      redisMock.set.mockResolvedValue(null);
      const result = await service.sendPhoneCode({
        sendCodeDto: mockSendCodeDto,
        referer: 'https://qrveo.com',
      });
      expect(result).toEqual(captchaError('CAPTCHA_TOO_MANY_REQUESTS', 502));
      expect(redisMock.set).toHaveBeenCalledWith(
        `${SMS_SEND_TIME}_${mockSendCodeDto.mobile}`,
        expect.any(String),
        'EX',
        180,
        'NX',
      );
    });

    it('should return error when send count exceeds limit', async () => {
      redisMock.set.mockResolvedValue('OK');
      redisMock.incrementWithExpiry.mockResolvedValue(21);
      const result = await service.sendPhoneCode({
        sendCodeDto: mockSendCodeDto,
        referer: 'https://qrveo.com',
      });
      expect(result).toEqual(captchaError('CAPTCHA_TOO_MANY_REQUESTS', 503));
    });

    it('should successfully send verification code', async () => {
      redisMock.set.mockResolvedValue('OK');
      redisMock.incrementWithExpiry.mockResolvedValue(1);
      aliyunSmsServiceMock.sendSingleSms.mockResolvedValue(
        portResult.success(),
      );

      const result = await service.sendPhoneCode({
        sendCodeDto: mockSendCodeDto,
        referer: 'https://qrveo.com',
      });

      expect(result).toEqual(portResult.success());
      expect(redisMock.set).toHaveBeenCalledWith(
        `${SMS_SEND_TIME}_${mockSendCodeDto.mobile}`,
        expect.any(String),
        'EX',
        180,
        'NX',
      );
      expect(redisMock.incrementWithExpiry).toHaveBeenCalledWith(
        `${SMS_SEND_COUNT}_${mockSendCodeDto.mobile}`,
        3600,
      );
      expect(aliyunSmsServiceMock.sendSingleSms).toHaveBeenCalledWith({
        phoneNumber: mockSendCodeDto.mobile,
        templateParam: expect.any(String),
      });
    });
  });

  describe('sendEmailCode', () => {
    beforeEach(() => { jest.replaceProperty(config, 'allowReferer', ['https://qrveo.com']); jest.replaceProperty(config, 'deployMode', 'cloud'); });
    const mockSendEmailCodeDto: SendEmailCodeDto = {
      email: 'new@example.com',
    };

    it('should return error when referer is empty', async () => {
      const result = await service.sendEmailCode({
        sendEmailCodeDto: mockSendEmailCodeDto,
        referer: '',
      });
      expect(result).toEqual(portResult.error('referer不能为空'));
    });

    it('should return error when email already registered', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue({ userId: 'u1' });

      const result = await service.sendEmailCode({
        sendEmailCodeDto: mockSendEmailCodeDto,
        referer: 'https://qrveo.com',
      });

      expect(result).toEqual(
        portResult.info('Este correo ya está registrado. Inicia sesión.', 409),
      );
    });

    it('should successfully send email verification code', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      redisMock.set.mockResolvedValue('OK');
      redisMock.incrementWithExpiry.mockResolvedValue(1);
      (sendMsgToEmail as jest.Mock).mockResolvedValue({});

      const result = await service.sendEmailCode({
        sendEmailCodeDto: mockSendEmailCodeDto,
        referer: 'https://qrveo.com',
        locale: 'es_ES',
      });

      expect(result).toEqual(portResult.success('Código enviado. Revisa tu correo.'));
      expect(redisMock.set).toHaveBeenCalledWith(
        `${EMAIL_SEND_TIME}_${mockSendEmailCodeDto.email}`,
        expect.any(String),
        'EX',
        180,
        'NX',
      );
      expect(sendMsgToEmail).toHaveBeenCalled();
    });

    it('sends English verification email when locale is en_US', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      redisMock.set.mockResolvedValue('OK');
      redisMock.incrementWithExpiry.mockResolvedValue(1);
      (sendMsgToEmail as jest.Mock).mockResolvedValue({});

      await service.sendEmailCode({
        sendEmailCodeDto: mockSendEmailCodeDto,
        referer: 'https://qrveo.com',
        locale: 'en_US',
      });

      expect(sendMsgToEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringMatching(/registration code/i),
        }),
      );
    });
  });

  describe('validateCaptcha', () => {
    it('should return timestamp and hash', () => {
      // Act
      const result = service.validateCaptcha();

      // Assert
      expect(result).toHaveProperty('t');
      expect(result).toHaveProperty('h');
      expect(typeof result.t).toBe('number');
      expect(typeof result.h).toBe('string');
    });

    it('should generate correct hash based on timestamp', () => {
      // Arrange
      const mockTimestamp = 1234567890;
      jest.spyOn(Date, 'now').mockReturnValue(mockTimestamp);
      const expectedHash = createHash('md5')
        .update(`cuplayersms_${mockTimestamp}`)
        .digest('hex');

      // Act
      const result = service.validateCaptcha();

      // Assert
      expect(result.t).toBe(mockTimestamp);
      expect(result.h).toBe(expectedHash);
    });

    it('should generate different hashes for different timestamps', () => {
      // Arrange
      const mockTimestamp1 = 1234567890;
      const mockTimestamp2 = 1234567891;

      // Mock Date.now to return different values for each call
      let callCount = 0;
      jest.spyOn(Date, 'now').mockImplementation(() => {
        callCount++;
        return callCount === 1 ? mockTimestamp1 : mockTimestamp2;
      });

      // Act
      const result1 = service.validateCaptcha();
      const result2 = service.validateCaptcha();

      // Assert
      expect(result1.t).toBe(mockTimestamp1);
      expect(result2.t).toBe(mockTimestamp2);
      expect(result1.h).not.toBe(result2.h);
    });
  });

  describe('getRandomUserId', () => {
    it('should generate a valid user ID with correct format', () => {
      const userId = service.getRandomUserId();

      // 验证用户ID格式
      expect(userId).toBeDefined();
      expect(typeof userId).toBe('string');
      expect(userId.length).toBe(10); // 总长度应该是10位

      // 验证前缀是字母
      const prefix = userId[0];
      expect(/[a-z]/.test(prefix)).toBe(true);

      // 验证剩余部分是有效的UUID子串
      const remainingPart = userId.substring(1);
      expect(remainingPart.length).toBe(9);
      console.log(remainingPart);
      expect(/^[0-9a-f]{9}$/.test(remainingPart)).toBe(true);
    });

    it('should generate different user IDs on multiple calls', () => {
      const userId1 = service.getRandomUserId();
      const userId2 = service.getRandomUserId();
      const userId3 = service.getRandomUserId();

      // 验证多次调用生成不同的ID
      expect(userId1).not.toBe(userId2);
      expect(userId2).not.toBe(userId3);
      expect(userId1).not.toBe(userId3);
    });

    it('should generate user IDs with valid characters only', () => {
      const userId = service.getRandomUserId();

      // 验证所有字符都是有效的（小写字母和十六进制数字）
      expect(/^[a-z][0-9a-f]{9}$/.test(userId)).toBe(true);
    });
  });

  describe('generateDefaultEmail', () => {
    it('should generate email using template and userId', () => {
      // Arrange
      const userId = 'a123456789';
      const template = 'user_%s@example.com';
      (
        apollo.getRegisterEmailDefaultGenerateTemplate as jest.Mock
      ).mockReturnValue(template);

      // Act
      const result = (service as any).generateDefaultEmail(userId);

      // Assert
      expect(result).toBe('user_a123456789@example.com');
      expect(apollo.getRegisterEmailDefaultGenerateTemplate).toHaveBeenCalled();
    });

    it('should handle empty userId', () => {
      // Arrange
      const userId = '';
      const template = 'user_%s@example.com';
      (
        apollo.getRegisterEmailDefaultGenerateTemplate as jest.Mock
      ).mockReturnValue(template);

      // Act
      const result = (service as any).generateDefaultEmail(userId);

      // Assert
      expect(result).toBe('user_@example.com');
      expect(apollo.getRegisterEmailDefaultGenerateTemplate).toHaveBeenCalled();
    });

    it('should handle template without placeholder', () => {
      // Arrange
      const userId = 'a123456789';
      const template = 'user@example.com';
      (
        apollo.getRegisterEmailDefaultGenerateTemplate as jest.Mock
      ).mockReturnValue(template);

      // Act
      const result = (service as any).generateDefaultEmail(userId);

      // Assert
      expect(result).toBe('user@example.com');
      expect(apollo.getRegisterEmailDefaultGenerateTemplate).toHaveBeenCalled();
    });
  });

  describe('register', () => {
    const mockRegisterDto: RegisterDto = {
      mobile: '13800138000',
      code: '1234',
      password: 'testPassword',
      email: 'test@example.com',
      name: 'Test User',
      fromWhere: '6',
      industry: 'IT',
      qq: '123456',
      job: 'Developer',
      inviter: '',
      business: '',
      teamScale: '',
      saleId: 901,
    };

    const mockOptions = {
      registerDto: mockRegisterDto,
      ip: '127.0.0.1',
      referer: 'https://qrveo.com',
      openId: 'test-open-id',
      registerUa: 'test-ua',
      registerType: RegisterTypeEnum.WEBSITE,
      req: {} as Request,
    };

    const mockUser: User = {
      userId: 'test-union-id',
      email: mockRegisterDto.email,
      password: 'encrypted-password',
      webDomain: mockOptions.referer,
      domainStatus: getDomainStatusByValue(DomainStatus.UNAUDITED),
      createdTime: new Date(),
      lastModified: new Date(),
      name: mockRegisterDto.name,
      openId: mockOptions.openId,
      telephone: mockRegisterDto.mobile,
      qq: mockRegisterDto.qq,
      company: mockRegisterDto.industry,
      business: mockRegisterDto.business,
      teamScale: mockRegisterDto.teamScale,
      status: getUserStatusByValue(UserStatus.NORMAL),
      note: '',
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('should return error when verification code is expired', async () => {
      redisMock.get.mockResolvedValue(null);

      const result = await service.register(mockOptions);

      expect(result).toEqual(captchaError('CAPTCHA_EXPIRED', 500));
      expect(redisMock.get).toHaveBeenCalledWith(
        `test-sms_send_time_${mockRegisterDto.mobile}`,
      );
    });

    it('should return error when verification code is incorrect', async () => {
      redisMock.get.mockResolvedValue('5678');

      const result = await service.register(mockOptions);

      expect(result).toEqual(captchaError('CAPTCHA_INVALID', 501));
    });

    it('should return error when mobile is banned', async () => {
      redisMock.get.mockResolvedValue(mockRegisterDto.code);
      redisMock.zscore.mockResolvedValue('1');

      const result = await service.register(mockOptions);

      expect(result).toEqual(portResult.info('手机号已被禁止', 502));
    });

    it('should return error when mobile number is registered more than 3 times', async () => {
      redisMock.get.mockResolvedValue(mockRegisterDto.code);
      redisMock.zscore.mockResolvedValue(null);
      userServiceMock.getTelephoneCount.mockResolvedValue(3);

      const result = await service.register(mockOptions);

      expect(result).toEqual(
        portResult.info('手机号码注册超过3次了，请换个号码再注册', 503),
      );
    });

    it('should successfully register a new user', async () => {
      redisMock.get.mockResolvedValue(mockRegisterDto.code);
      redisMock.zscore.mockResolvedValue(null);
      userServiceMock.getTelephoneCount.mockResolvedValue(0);
      userServiceMock.userExist.mockResolvedValue(false);
      userServiceMock.createUser.mockResolvedValue(mockUser);

      const result = await service.register(mockOptions);

      expect(result).toEqual(
        portResult.success('注册成功', { userId: mockUser.userId }),
      );
      expect(userServiceMock.createUser).toHaveBeenCalled();
      // Verify that email notification was sent
      expect(sendMsgToEmail).toHaveBeenCalledWith({
        email: expect.any(String),
        subject: '新用户注册!',
        html: expect.stringContaining('最新注册用户'),
        type: 'text',
      });
    });

    it('should create a WeChat user without a default password', async () => {
      redisMock.get.mockResolvedValue(mockRegisterDto.code);
      redisMock.zscore.mockResolvedValue(null);
      userServiceMock.getTelephoneCount.mockResolvedValue(0);
      userServiceMock.userExist.mockResolvedValue(false);
      userServiceMock.createUser.mockResolvedValue(mockUser);

      const weixinOptions = {
        ...mockOptions,
        registerType: RegisterTypeEnum.WX_APPLET,
        registerDto: {
          mobile: '13800138000',
          name: '未知',
          fromWhere: '6',
          saleId: 901,
        },
      };

      await service.saveRegister(weixinOptions as any);

      expect(userServiceMock.createUser).toHaveBeenCalledWith(
        expect.objectContaining({ password: undefined }),
      );
    });

    // 测试环境请求点播那边响应比较久，所以先不测试点播那边的注册情况
    it.skip('should return error when polyv user creation fails', async () => {
      // Polyv API removed — test retained as skip for historical reference
      expect(true).toBe(true);
    });

    it('should generate default email when not provided', async () => {
      const registerDtoWithoutEmail = { ...mockRegisterDto, email: undefined };
      const optionsWithoutEmail = {
        ...mockOptions,
        registerDto: registerDtoWithoutEmail,
      };

      // Mock the apollo function to return a valid template
      (
        apollo.getRegisterEmailDefaultGenerateTemplate as jest.Mock
      ).mockReturnValue('user_%s@cuplayer.com');

      redisMock.get.mockResolvedValue(mockRegisterDto.code);
      redisMock.zscore.mockResolvedValue(null);
      userServiceMock.getTelephoneCount.mockResolvedValue(0);
      userServiceMock.userExist.mockResolvedValue(false);
      userServiceMock.createUser.mockResolvedValue({
        ...mockUser,
        email: 'user_abc@cuplayer.com',
      });

      await service.register(optionsWithoutEmail);

      expect(userServiceMock.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          email: expect.stringContaining('@cuplayer.com'),
        }),
      );
      // Verify that email notification was sent even with generated email
      expect(sendMsgToEmail).toHaveBeenCalledWith({
        email: expect.any(String),
        subject: '新用户注册!',
        html: expect.stringContaining('最新注册用户'),
        type: 'text',
      });
    });

    it('should not send real emails during testing', async () => {
      // This test verifies that our mock prevents real email sending
      redisMock.get.mockResolvedValue(mockRegisterDto.code);
      redisMock.zscore.mockResolvedValue(null);
      userServiceMock.getTelephoneCount.mockResolvedValue(0);
      userServiceMock.userExist.mockResolvedValue(false);
      userServiceMock.createUser.mockResolvedValue(mockUser);

      await service.register(mockOptions);

      // Verify that sendMsgToEmail was called with mock implementation
      expect(sendMsgToEmail).toHaveBeenCalled();
      // Verify that it was called with the correct parameters
      expect(sendMsgToEmail).toHaveBeenCalledWith({
        email: expect.any(String),
        subject: '新用户注册!',
        html: expect.stringContaining('最新注册用户'),
        type: 'text',
      });
    });
  });

  describe('registerByEmail', () => {
    const emailOptions = {
      dto: {
        email: 'new@example.com',
        code: '1234',
        password: 'pass123',
        name: 'New User',
      },
      ip: '127.0.0.1',
      referer: 'https://qrveo.com',
      registerUa: 'test-ua',
      registerType: RegisterTypeEnum.EMAIL,
      req: {} as Request,
    };

    it('should return error when verification code is expired', async () => {
      redisMock.get.mockResolvedValue(null);

      const result = await service.registerByEmail(emailOptions);

      expect(result).toEqual(captchaError('CAPTCHA_EXPIRED', 500));
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
    });

    it('should return error when verification code is incorrect', async () => {
      redisMock.get.mockResolvedValue('5678');

      const result = await service.registerByEmail(emailOptions);

      expect(result).toEqual(captchaError('CAPTCHA_INVALID', 501));
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
    });

    it('should reject when email already exists', async () => {
      redisMock.get.mockResolvedValue(emailOptions.dto.code);
      userServiceMock.findUserByEmail.mockResolvedValue({ userId: 'u1' });

      const result = await service.registerByEmail(emailOptions);

      expect(result).toEqual(
        portResult.info('Este correo ya está registrado. Inicia sesión.', 409),
      );
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
    });

    it('should register and return token', async () => {
      redisMock.get.mockResolvedValue(emailOptions.dto.code);
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.userExist.mockResolvedValue(false);
      userServiceMock.createUser.mockResolvedValue({
        userId: 'u-new',
        email: 'new@example.com',
        password: 'encrypted',
        status: getUserStatusByValue(UserStatus.NORMAL),
        name: 'New User',
        webDomain: emailOptions.referer,
        createdTime: new Date(),
        lastModified: new Date(),
      });

      const result = await service.registerByEmail(emailOptions);

      expect(result).toEqual(
        portResult.success('注册成功', {
          userId: 'u-new',
          token: 'mock-token',
        }),
      );
      expect(userServiceMock.createUser).toHaveBeenCalled();
      expect(redisMock.del).toHaveBeenCalledWith(
        `${EMAIL_SEND_TIME}_${emailOptions.dto.email}`,
      );
    });
  });

  describe('login', () => {
    const mockLoginDto = {
      email: 'test@example.com',
      password: 'password123',
    };

    it('should successfully login with valid credentials', async () => {
      const mockUser = {
        email: 'test@example.com',
        userId: 'user123',
        password: getLittleSHA1('password123'),
        status: UserStatus.NORMAL,
        name: 'Test User',
        webDomain: 'example.com',
        createdTime: new Date(),
        lastModified: new Date(),
      };

      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);
      redisMock.get.mockResolvedValue(null);

      const result = await service.login(mockLoginDto);

      expect(result).toEqual(
        portResult.success('登录成功', { token: 'mock-token' }),
      );
      expect(userServiceMock.updateUserLoginTime).toHaveBeenCalledWith(
        'user123',
      );
    });

    it('should throw UnauthorizedException for invalid credentials', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.findChildByEmail.mockResolvedValue(null);
      redisMock.get.mockResolvedValue(null);

      await expect(service.login(mockLoginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should allow a retry after a failed login', async () => {
      const mockUser = {
        email: 'test@example.com',
        userId: 'user123',
        password: getLittleSHA1('password123'),
        status: UserStatus.NORMAL,
        name: 'Test User',
        webDomain: 'example.com',
        createdTime: new Date(),
        lastModified: new Date(),
      };
      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);
      redisMock.get.mockResolvedValue('1');

      const result = await service.login(mockLoginDto);

      expect(result).toEqual(
        portResult.success('登录成功', { token: 'mock-token' }),
      );
      expect(redisMock.del).toHaveBeenCalledWith(
        expect.stringContaining(mockLoginDto.email),
      );
    });

    it('should login local child and keep the parent account id', async () => {
      userServiceMock.findUserByEmail.mockImplementation(async (email: string) =>
        email === 'main@test.com'
          ? {
              userId: 'parent-1',
              email: 'main@test.com',
              name: 'Main',
              status: UserStatus.NORMAL,
              webDomain: 'example.com',
            }
          : null,
      );
      userServiceMock.findChildByEmail.mockResolvedValue({
        childuserid: 'c1',
        childemail: mockLoginDto.email,
        childusername: 'Op',
        userid: 'parent-1',
        userEmail: 'main@test.com',
        password: getLittleSHA1(mockLoginDto.password),
        userlevel: 1,
      });
      redisMock.get.mockResolvedValue(null);
      const jwt = (service as unknown as { jwtService: { sign: jest.Mock } })
        .jwtService;

      const result = await service.login(mockLoginDto);

      expect(result).toEqual(
        portResult.success('登录成功', { token: 'mock-token' }),
      );
      expect(jwt.sign).toHaveBeenCalledWith(
        expect.objectContaining({
          userid: 'parent-1',
          ccUserId: 'parent-1',
          childuserid: 'c1',
          childEmail: mockLoginDto.email,
          userlevel: '1',
          jwtType: 'manage',
        }),
        expect.any(Object),
      );
    });

    it('should reject child login for uploader', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.findChildByEmail.mockResolvedValue({
        childuserid: 'child123',
        childemail: mockLoginDto.email,
        childusername: 'Uploader',
        userid: 'parent1',
        password: getLittleSHA1(mockLoginDto.password),
        userlevel: 3,
      });
      redisMock.get.mockResolvedValue(null);

      await expect(service.login(mockLoginDto)).rejects.toThrow(
        new UnauthorizedException({
          message: '上传者，分类者，内容分发或者维护员的子账户不能用来登录',
          data: 'fail',
        }),
      );
    });

    it('should reject local child login for classifier', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.findChildByEmail.mockResolvedValue({
        childuserid: 'c1',
        childemail: mockLoginDto.email,
        childusername: 'cls',
        userid: 'cc1',
        userEmail: 'main@test.com',
        password: getLittleSHA1(mockLoginDto.password),
        userlevel: 4,
      });
      redisMock.get.mockResolvedValue(null);

      await expect(service.login(mockLoginDto)).rejects.toThrow(
        new UnauthorizedException({
          message: '上传者，分类者，内容分发或者维护员的子账户不能用来登录',
          data: 'fail',
        }),
      );
    });

    it('should reject expired child account', async () => {
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.findChildByEmail.mockResolvedValue({
        childuserid: 'c1',
        childemail: mockLoginDto.email,
        childusername: 'op',
        userid: 'parent-1',
        userEmail: 'main@test.com',
        password: getLittleSHA1(mockLoginDto.password),
        userlevel: 1,
        expiredate: '2000-01-01',
      });
      redisMock.get.mockResolvedValue(null);

      await expect(service.login(mockLoginDto)).rejects.toThrow(
        new UnauthorizedException({
          message: '子账号已过期',
          data: 'fail',
        }),
      );
    });

    it('should throw UnauthorizedException after 5 failed attempts', async () => {
      redisMock.get.mockResolvedValue('5');
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.findChildByEmail.mockResolvedValue(null);

      await expect(service.login(mockLoginDto)).rejects.toThrow(
        new UnauthorizedException({
          message: '帐号已经被锁定，等待24小时后方可重新登录',
          data: 'errorCount',
        }),
      );
    });
  });

  describe('password hashing', () => {
    it('should use getLittleSHA1 for password hashing', async () => {
      const mockUser = {
        email: 'test@example.com',
        userId: 'user123',
        password: getLittleSHA1('password123'),
        status: UserStatus.NORMAL,
        name: 'Test User',
        webDomain: 'example.com',
        createdTime: new Date(),
        lastModified: new Date(),
      };

      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);
      redisMock.get.mockResolvedValue(null);

      const result = await service.login({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result).toEqual(
        portResult.success('登录成功', { token: 'mock-token' }),
      );
    });

    it('should also accept SHA1 hashed passwords', async () => {
      const mockUser = {
        email: 'test@example.com',
        userId: 'user123',
        password: sha1('password123'),
        status: UserStatus.NORMAL,
        name: 'Test User',
        webDomain: 'example.com',
        createdTime: new Date(),
        lastModified: new Date(),
      };

      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);
      redisMock.get.mockResolvedValue(null);

      const result = await service.login({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result).toEqual(
        portResult.success('登录成功', { token: 'mock-token' }),
      );
    });
  });

  describe('googleSignin', () => {
    const baseOptions = {
      email: 'google@example.com',
      username: 'Google User',
      googleSub: 'google-sub-123',
      req: {} as Request,
      ip: '127.0.0.1',
      referer: 'https://example.com',
      ua: 'test-ua',
    };

    it('should return existing user without creating a new one', async () => {
      const existingUser = {
        userId: 'u1',
        email: 'google@example.com',
        status: UserStatus.NORMAL,
        openId: 'google-sub-123',
      } as User;
      userServiceMock.findUserByEmail.mockResolvedValue(existingUser);

      const result = await service.googleSignin(baseOptions);

      expect(result).toEqual({ user: existingUser, isNew: false });
      expect(userServiceMock.createUser).not.toHaveBeenCalled();
    });

    it('should create local user when email is new', async () => {
      const newUser = {
        userId: 'u2',
        email: 'google@example.com',
        status: UserStatus.NORMAL,
        openId: 'google-sub-123',
      } as User;
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      userServiceMock.userExist.mockResolvedValue(false);
      userServiceMock.createUser.mockResolvedValue(newUser);

      const result = await service.googleSignin(baseOptions);

      expect(result).toEqual({ user: newUser, isNew: true });
      expect(userServiceMock.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'google@example.com',
          openId: 'google-sub-123',
          status: getUserStatusByValue(UserStatus.NORMAL),
        }),
      );
    });

    it('should throw when email is missing', async () => {
      await expect(
        service.googleSignin({ ...baseOptions, email: undefined }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('issues the existing session only after Passport verifies the return state', async () => {
      const response = { set: jest.fn(), status: jest.fn().mockReturnThis(), send: jest.fn(), redirect: jest.fn() };
      await service.oauth2ForGoogle({} as Request, response as unknown as Response);
      expect(response.status).toHaveBeenCalledWith(400);
      expect(response.redirect).not.toHaveBeenCalled();

      const user = { userId: 'google-user', status: UserStatus.NORMAL } as User;
      await service.oauth2ForGoogle({
        user: { user, isNew: true },
        googleOAuthReturnUrl: 'https://videa.example.test/app/#/login?from=home',
      } as unknown as Request & { googleOAuthReturnUrl: string }, response as unknown as Response);
      expect(response.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
      expect(response.redirect).toHaveBeenCalledWith(307,
        'https://videa.example.test/app/#/login?from=home&token=mock-token&isNew=true');
    });
  });


  describe('sendResetPasswordEmailForApi', () => {
    let authService: AuthService;
    let userServiceMock: jest.Mocked<UserService>;
    let redisMock: jest.Mocked<Redis>;
    let aliyunSmsServiceMock: jest.Mocked<AliyunSmsService>;

    beforeEach(async () => {
      userServiceMock = {
        findUserByEmail: jest.fn(),
      } as any;

      redisMock = {
        set: jest.fn(),
        get: jest.fn(),
        del: jest.fn(),
      } as any;

      aliyunSmsServiceMock = {
        sendSingleSms: jest.fn(),
      } as any;

      const module: TestingModule = await Test.createTestingModule({
        providers: [
        { provide: TrialService, useValue: { initialize: jest.fn(), status: jest.fn().mockResolvedValue(null), findByClientKey: jest.fn(), bindClient: jest.fn() } },
          AuthService,
          {
            provide: JwtService,
            useValue: { sign: jest.fn().mockReturnValue('mock-token') },
          },
          {
            provide: UserService,
            useValue: userServiceMock,
          },
          {
            provide: 'default_IORedisModuleConnectionToken',
            useValue: redisMock,
          },
          {
            provide: AliyunSmsService,
            useValue: aliyunSmsServiceMock,
          },
          {
            provide: UserPackageService,
            useValue: { provisionDefaultPackage: jest.fn() },
          },
        ],
      }).compile();

      authService = module.get<AuthService>(AuthService);
    });

    it('should throw HttpException when user does not exist', async () => {
      // Arrange
      const dto = { email: 'nonexistent@example.com' };
      userServiceMock.findUserByEmail.mockResolvedValue(null);

      // Act & Assert
      await expect(
        authService.sendResetPasswordEmailForApi(dto),
      ).rejects.toThrow(
        new HttpException('该邮箱为非系统用户', HttpStatus.BAD_REQUEST),
      );
    });

    it('should successfully send reset password email', async () => {
      // Arrange
      const dto = { email: 'test@example.com' };
      const mockUser = {
        userId: 'test123',
        email: 'test@example.com',
        password: 'hashedPassword123',
        name: 'Test User',
        createdTime: new Date(),
        lastModified: new Date(),
        webDomain: '',
        domainStatus: 'UNAUDITED',
        status: 'NORMAL',
      };
      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);

      // Mock the sendResetPasswordEmail method
      jest
        .spyOn(authService as any, 'sendResetPasswordEmail')
        .mockResolvedValue(true);

      // Act
      const result = await authService.sendResetPasswordEmailForApi(dto);

      // Assert
      expect(result).toEqual(portResult.success('发送成功，请注意查收'));
      expect(userServiceMock.findUserByEmail).toHaveBeenCalledWith(dto.email);
      expect(authService['sendResetPasswordEmail']).toHaveBeenCalled();
    });

    it('should throw HttpException when email sending fails', async () => {
      // Arrange
      const dto = { email: 'test@example.com' };
      const mockUser = {
        userId: 'test123',
        email: 'test@example.com',
        password: 'hashedPassword123',
        name: 'Test User',
        createdTime: new Date(),
        lastModified: new Date(),
        webDomain: '',
        domainStatus: 'UNAUDITED',
        status: 'NORMAL',
      };
      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);

      // Mock the sendResetPasswordEmail method to return false
      jest
        .spyOn(authService as any, 'sendResetPasswordEmail')
        .mockResolvedValue(false);

      // Act & Assert
      await expect(
        authService.sendResetPasswordEmailForApi(dto),
      ).rejects.toThrow(
        new HttpException('发送失败', HttpStatus.INTERNAL_SERVER_ERROR),
      );
    });

    it('should generate correct reset URL with timestamp and password hash', async () => {
      // Arrange
      const dto = { email: 'test@example.com' };
      const mockUser = {
        userId: 'test123',
        email: 'test@example.com',
        password: 'hashedPassword123',
        name: 'Test User',
        createdTime: new Date(),
        lastModified: new Date(),
        webDomain: '',
        domainStatus: 'UNAUDITED',
        status: 'NORMAL',
      };
      userServiceMock.findUserByEmail.mockResolvedValue(mockUser);

      // Mock Date.now() to return a fixed timestamp
      const mockTimestamp = 1234567890;
      jest.spyOn(Date, 'now').mockReturnValue(mockTimestamp);

      // Mock the sendResetPasswordEmail method
      jest
        .spyOn(authService as any, 'sendResetPasswordEmail')
        .mockResolvedValue(true);

      // Act
      await authService.sendResetPasswordEmailForApi(dto);

      // Assert
      expect(authService['sendResetPasswordEmail']).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining(`ts=${mockTimestamp}`),
          toEmail: dto.email,
          name: mockUser.name,
        }),
      );
    });
  });

  describe('resetPassword', () => {
    const mockUser: User = {
      userId: 'test123',
      email: 'test@example.com',
      password: 'oldPassword',
      name: 'Test User',
      status: UserStatus.NORMAL,
      createdTime: new Date(),
      lastModified: new Date(),
    } as User;

    const mockResetPasswordDto: ResetPasswordDto = {
      email: 'test@example.com',
      lip: 'mockLip',
      ts: Date.now().toString(),
    };

    it('should throw HttpException when user does not exist', async () => {
      jest.spyOn(userServiceMock, 'findUserByEmail').mockResolvedValue(null);

      await expect(service.resetPassword(mockResetPasswordDto)).rejects.toThrow(
        new HttpException('用户不存在', HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when reset link is invalid', async () => {
      jest
        .spyOn(userServiceMock, 'findUserByEmail')
        .mockResolvedValue(mockUser);
      const invalidLip = 'invalidLip';

      await expect(
        service.resetPassword({ ...mockResetPasswordDto, lip: invalidLip }),
      ).rejects.toThrow(
        new HttpException('重置链接无效', HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when reset link is expired', async () => {
      jest
        .spyOn(userServiceMock, 'findUserByEmail')
        .mockResolvedValue(mockUser);
      const expiredTs = (Date.now() - 25 * 60 * 60 * 1000).toString(); // 25 hours ago
      const validLip = getMD5String(mockUser.password + expiredTs);

      await expect(
        service.resetPassword({
          ...mockResetPasswordDto,
          ts: expiredTs,
          lip: validLip,
        }),
      ).rejects.toThrow(
        new HttpException(
          '页面已经过时，请重新提交重置密码请求',
          HttpStatus.BAD_REQUEST,
        ),
      );
    });

    it('should successfully reset password locally', async () => {
      jest
        .spyOn(userServiceMock, 'findUserByEmail')
        .mockResolvedValue(mockUser);
      const validLip = getMD5String(
        mockUser.password + mockResetPasswordDto.ts,
      );

      jest.spyOn(userServiceMock, 'resetPassword').mockResolvedValue(true);

      const result = await service.resetPassword({
        ...mockResetPasswordDto,
        lip: validLip,
      });

      expect(result.status).toBe('success');
      expect(result.data?.password).toBeDefined();
      expect(userServiceMock.resetPassword).toHaveBeenCalledWith(
        mockUser.userId,
        getLittleSHA1(result.data.password),
      );
    });

    it('should throw HttpException when local password update fails', async () => {
      jest
        .spyOn(userServiceMock, 'findUserByEmail')
        .mockResolvedValue(mockUser);
      const validLip = getMD5String(
        mockUser.password + mockResetPasswordDto.ts,
      );

      jest.spyOn(userServiceMock, 'resetPassword').mockResolvedValue(false);

      await expect(
        service.resetPassword({
          ...mockResetPasswordDto,
          lip: validLip,
        }),
      ).rejects.toThrow(
        new HttpException('密码重置失败', HttpStatus.BAD_REQUEST),
      );
    });
  });

  describe('changePassword', () => {
    const userId = 'test-user-id';
    const oldPassword = 'oldPassword123';
    const newPassword = 'newPassword123';
    const confirmPassword = 'newPassword123';
    const hashedOldPassword = getLittleSHA1(oldPassword);
    const hashedNewPassword = getLittleSHA1(newPassword);

    const mockUser = {
      userId,
      email: 'test@example.com',
      password: hashedOldPassword,
      createdTime: new Date(),
      lastModified: new Date(),
    };

    const changePasswordDto: ChangePasswordDto = {
      oldPassword,
      password: newPassword,
      confirmPassword,
    };

    it('should successfully change password when all validations pass', async () => {
      userServiceMock.selectUserByUserId.mockResolvedValue(mockUser);
      userServiceMock.resetPassword.mockResolvedValue(true);

      const result = await service.changePassword(changePasswordDto, userId);

      expect(result).toEqual(portResult.success('success'));
      expect(userServiceMock.selectUserByUserId).toHaveBeenCalledWith(userId);
      expect(userServiceMock.resetPassword).toHaveBeenCalledWith(
        userId,
        hashedNewPassword,
      );
    });

    it('should throw HttpException when passwords do not match', async () => {
      // Arrange
      const invalidDto: ChangePasswordDto = {
        ...changePasswordDto,
        confirmPassword: 'differentPassword',
      };

      // Act & Assert
      await expect(service.changePassword(invalidDto, userId)).rejects.toThrow(
        new HttpException('两次密码不一致', HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when user does not exist', async () => {
      // Arrange
      userServiceMock.selectUserByUserId.mockResolvedValue(null);

      // Act & Assert
      await expect(
        service.changePassword(changePasswordDto, userId),
      ).rejects.toThrow(
        new HttpException('用户不存在', HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when old password is incorrect', async () => {
      // Arrange
      userServiceMock.selectUserByUserId.mockResolvedValue({
        ...mockUser,
        password: 'differentHashedPassword',
      });

      // Act & Assert
      await expect(
        service.changePassword(changePasswordDto, userId),
      ).rejects.toThrow(
        new HttpException('旧密码错误', HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when local password reset fails', async () => {
      userServiceMock.selectUserByUserId.mockResolvedValue(mockUser);
      userServiceMock.resetPassword.mockResolvedValue(false);

      await expect(
        service.changePassword(changePasswordDto, userId),
      ).rejects.toThrow(
        new HttpException('出错了,请重新修改密码', HttpStatus.BAD_REQUEST),
      );
    });
  });

  describe('completeInformation', () => {
    const userid = 'abc1234567';
    const token = 'manage-token';
    const body = {
      email: 'real@example.com',
      company: 'Test Co',
      name: 'Test User',
    };

    beforeEach(() => {
      redisMock.set.mockResolvedValue('OK');
      redisMock.del.mockResolvedValue(1);
      userServiceMock.updateUser.mockResolvedValue(true);
    });

    it('should update local user without CRM sync or setPasswordNull', async () => {
      const currentUser = {
        userId: userid,
        email: 'user_abc1234567@cuplayer.com',
        name: '',
        createdTime: new Date(),
        lastModified: new Date(),
      };
      userServiceMock.selectUserByUserId.mockResolvedValue(currentUser);
      (apollo.isDefaultEmail as jest.Mock).mockImplementation(
        (uid: string, email: string) =>
          uid === userid && email.includes('@cuplayer.com'),
      );
      userServiceMock.findUserByEmail.mockResolvedValue(null);
      redisMock.get.mockResolvedValue(
        JSON.stringify({ email: currentUser.email, userid }),
      );

      const result = await service.completeInformation({ body, userid, token });

      expect(result).toEqual(portResult.success('完善信息成功'));
      expect(userServiceMock.updateUser).toHaveBeenCalledWith(userid, {
        email: body.email,
        company: body.company,
        name: body.name,
        lastModified: expect.any(Date),
      });
      expect(userServiceMock.setPasswordNull).not.toHaveBeenCalled();
      expect(redisMock.set).toHaveBeenCalledWith(
        token,
        JSON.stringify({ email: body.email, userid }),
        'EX',
        expect.any(Number),
      );
    });

    it('should reject duplicate email for default-email users', async () => {
      userServiceMock.selectUserByUserId.mockResolvedValue({
        userId: userid,
        email: 'user_abc1234567@cuplayer.com',
        createdTime: new Date(),
        lastModified: new Date(),
      });
      (apollo.isDefaultEmail as jest.Mock).mockImplementation(
        (_uid: string, email: string) =>
          email === 'user_abc1234567@cuplayer.com',
      );
      userServiceMock.findUserByEmail.mockResolvedValue({
        userId: 'other-user',
        email: body.email,
        createdTime: new Date(),
        lastModified: new Date(),
      });

      const result = await service.completeInformation({ body, userid, token });

      expect(result).toEqual(portResult.error('该邮箱已被使用，请更换'));
      expect(userServiceMock.updateUser).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('should delete only the auth token from redis', async () => {
      const token = 'manage-token-abc';
      redisMock.del.mockResolvedValue(1);

      const result = await service.logout(token);

      expect(redisMock.del).toHaveBeenCalledTimes(1);
      expect(redisMock.del).toHaveBeenCalledWith(token);
      expect(result).toEqual(portResult.success('退出登录成功'));
    });
  });
});
