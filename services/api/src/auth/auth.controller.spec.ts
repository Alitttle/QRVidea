import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CodeAuthGuard } from './guards/code.guard';
import { ManageAuthGuard } from './guards/manage.guard';
import { RegisterTypeEnum } from '../common/enums/register-type.enum';
import { portResult, PortResultType } from '../common/common';
import {
  SendCodeDto,
  SendEmailCodeDto,
  RegisterDto,
  EmailRegisterDto,
  LoginDto,
  SendResetPasswordEmailDto,
  ResetPasswordDto,
  ChangePasswordDto,
  ValidateEmailDto,
} from './dto/auth.dto';
import { HttpException, HttpStatus, ValidationPipe } from '@nestjs/common';

// Mock the guards
jest.mock('./guards/code.guard');
jest.mock('./guards/manage.guard');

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

describe('AuthController', () => {
  let testModule: TestingModule;
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;

  // Mock objects for testing
  const mockSession = {
    userid: 'test-user-id',
  };

  const mockRequest = {
    headers: {
      'user-agent': 'test-user-agent',
      referer: 'https://test.com',
    },
    ip: '127.0.0.1',
    connection: { remoteAddress: '127.0.0.1' },
  } as any;

  // Create mock for AuthService
  const createMockAuthService = () => ({
    createCaptcha: jest.fn(),
    createLoginCaptcha: jest.fn(),
    consumeLoginCaptcha: jest.fn(),
    validateCaptcha: jest.fn(),
    sendPhoneCode: jest.fn(),
    sendEmailCode: jest.fn(),
    register: jest.fn(),
    registerByEmail: jest.fn(),
    login: jest.fn(),
    sendResetPasswordEmailForApi: jest.fn(),
    resetPassword: jest.fn(),
    changePassword: jest.fn(),
    validateEmail: jest.fn(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: createMockAuthService(),
        },
      ],
    })
      .overrideGuard(CodeAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(ManageAuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<AuthController>(AuthController);
    testModule = module;
    authService = module.get(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns Spanish validation errors from the email registration endpoints', async () => {
    const app = testModule.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }));
    try {
      await app.init();
      const server = request(app.getHttpServer());
      const register = await server.post('/auth/register/email')
        .set('Accept-Language', 'es-MX')
        .send({})
        .expect(400);
      expect(register.body.message).toEqual(expect.arrayContaining([
        'Introduce tu correo electrónico.',
        'Introduce un correo electrónico válido.',
        'Introduce tu contraseña.',
      ]));
      expect(register.body.message.join(' ')).not.toMatch(/\p{Script=Han}/u);

      for (const [path, body] of [
        ['/auth/register/email', { email: 'invalido', password: 'ExamplePass1' }],
        ['/auth/send-email-code', { email: 'invalido' }],
      ] as const) {
        const invalid = await server.post(path)
          .set('Accept-Language', 'es-MX')
          .send(body)
          .expect(400);
        expect(invalid.body.message).toEqual(['Introduce un correo electrónico válido.']);
      }
      expect(authService.registerByEmail).not.toHaveBeenCalled();
      expect(authService.sendEmailCode).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  describe('getCaptcha', () => {
    it('should get captcha from auth service', async () => {
      const mockCaptcha = portResult.success('获取验证码成功', {
        captchaId: 'ABCD',
        imgBase64: '<svg>...</svg>',
      });
      authService.createCaptcha.mockResolvedValue(mockCaptcha);

      const result = await controller.getCaptcha();

      expect(authService.createCaptcha).toHaveBeenCalled();
      expect(result).toEqual(mockCaptcha);
    });
  });

  describe('getSign', () => {
    it('should get sign data successfully', () => {
      const mockSignData = { t: 1234567890, h: 'test-hash' };
      authService.validateCaptcha.mockReturnValue(mockSignData);

      const result = controller.getSign();

      expect(authService.validateCaptcha).toHaveBeenCalled();
      expect(result).toEqual(portResult.success('获取签名成功', mockSignData));
    });
  });

  describe('sendCode', () => {
    const sendCodeDto: SendCodeDto = {
      mobile: '13800138000',
      t: 1234567890,
      code: '1234',
      h: 'test-hash',
    };

    it('should send SMS code successfully', async () => {
      const mockResult = portResult.success('验证码发送成功');
      authService.sendPhoneCode.mockResolvedValue(mockResult);

      const result = await controller.sendCode(sendCodeDto, 'https://test.com');

      expect(authService.sendPhoneCode).toHaveBeenCalledWith({
        sendCodeDto,
        referer: 'https://test.com',
      });
      expect(result).toEqual(mockResult);
    });

    it('should handle send code failure', async () => {
      const mockResult = portResult.fail('发送失败');
      authService.sendPhoneCode.mockResolvedValue(mockResult);

      const result = await controller.sendCode(sendCodeDto, 'https://test.com');

      expect(result).toEqual(mockResult);
    });
  });

  describe('register', () => {
    const registerDto: RegisterDto = {
      email: 'test@example.com',
      password: 'password123',
      mobile: '13800138000',
      code: '1234',
    };

    it('should register user successfully', async () => {
      const mockResult = portResult.success('注册成功');
      authService.register.mockResolvedValue(mockResult);

      const result = await controller.register(
        registerDto,
        '127.0.0.1',
        'https://test.com',
        'test-user-agent',
        mockRequest,
      );

      expect(authService.register).toHaveBeenCalledWith({
        registerDto,
        ip: '127.0.0.1',
        referer: 'https://test.com',
        registerUa: 'test-user-agent',
        registerType: RegisterTypeEnum.WEBSITE,
        req: mockRequest,
      });
      expect(result).toEqual(mockResult);
    });

    it('should handle registration failure', async () => {
      const mockResult = portResult.fail('注册失败');
      authService.register.mockResolvedValue(mockResult);

      const result = await controller.register(
        registerDto,
        '127.0.0.1',
        'https://test.com',
        'test-user-agent',
        mockRequest,
      );

      expect(result).toEqual(mockResult);
    });
  });

  describe('sendEmailCode', () => {
    const sendEmailCodeDto: SendEmailCodeDto = {
      email: 'new@example.com',
    };

    it('should send email code successfully', async () => {
      const mockResult = portResult.success('验证码已发送，请查收邮件');
      authService.sendEmailCode.mockResolvedValue(mockResult);

      const result = await controller.sendEmailCode(
        sendEmailCodeDto,
        'https://test.com',
        'es_ES',
      );

      expect(authService.sendEmailCode).toHaveBeenCalledWith({
        sendEmailCodeDto,
        referer: 'https://test.com',
        locale: 'es_ES',
      });
      expect(result).toEqual(mockResult);
    });

    it('prefers body locale over Accept-Language', async () => {
      const mockResult = portResult.success('验证码已发送，请查收邮件');
      authService.sendEmailCode.mockResolvedValue(mockResult);
      const dto = { ...sendEmailCodeDto, locale: 'en_US' };

      await controller.sendEmailCode(dto, 'https://test.com', 'zh-CN,zh;q=0.9');

      expect(authService.sendEmailCode).toHaveBeenCalledWith({
        sendEmailCodeDto: dto,
        referer: 'https://test.com',
        locale: 'en_US',
      });
    });
  });

  describe('registerByEmail', () => {
    const dto: EmailRegisterDto = {
      email: 'new@example.com',
      code: '1234',
      password: 'pass123',
      name: 'New User',
    };

    it('should register by email successfully', async () => {
      const mockResult = portResult.success('注册成功', {
        userId: 'u-new',
        token: 'mock-token',
      });
      authService.registerByEmail.mockResolvedValue(mockResult);

      const result = await controller.registerByEmail(
        dto,
        '127.0.0.1',
        'https://test.com',
        'test-user-agent',
        mockRequest,
      );

      expect(authService.registerByEmail).toHaveBeenCalledWith({
        dto,
        ip: '127.0.0.1',
        referer: 'https://test.com',
        registerUa: 'test-user-agent',
        registerType: RegisterTypeEnum.EMAIL,
        req: mockRequest,
      });
      expect(result).toEqual(mockResult);
    });
  });

  describe('login', () => {
    const loginDto: LoginDto = {
      email: 'test@example.com',
      password: 'password123',
      captchaId: '00000000-0000-0000-0000-000000000000',
      captchaAnswer: 'AB23',
    };

    it('should login user successfully', async () => {
      const mockResult = portResult.success('登录成功');
      authService.login.mockResolvedValue(mockResult);

      const result = await controller.login(loginDto);

      expect(authService.login).toHaveBeenCalledWith(loginDto);
      expect(authService.consumeLoginCaptcha).toHaveBeenCalledWith(loginDto.captchaId, loginDto.captchaAnswer);
      expect(result).toEqual(mockResult);
    });

    it('does not attempt credential login when the challenge is rejected', async () => {
      authService.consumeLoginCaptcha.mockRejectedValue(new HttpException('Invalid challenge', HttpStatus.BAD_REQUEST));
      await expect(controller.login(loginDto)).rejects.toThrow('Invalid challenge');
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('should handle login failure', async () => {
      const mockResult = portResult.fail('登录失败');
      authService.login.mockResolvedValue(mockResult);

      const result = await controller.login(loginDto);

      expect(result).toEqual(mockResult);
    });
  });

  describe('getLoginStatus', () => {
    it('should return login status successfully', () => {
      const result = controller.getLoginStatus();

      expect(result).toEqual(
        portResult.success('获取登录状态成功', { logged: true }),
      );
    });
  });


  describe('sendResetPasswordEmail', () => {
    const sendResetPasswordEmailDto: SendResetPasswordEmailDto = {
      email: 'test@example.com',
    };

    it('should send reset password email successfully', async () => {
      const mockResult = portResult.success('重置密码邮件发送成功');
      authService.sendResetPasswordEmailForApi.mockResolvedValue(mockResult);

      const result = await controller.sendResetPasswordEmail(
        sendResetPasswordEmailDto,
      );

      expect(authService.sendResetPasswordEmailForApi).toHaveBeenCalledWith(
        sendResetPasswordEmailDto,
      );
      expect(result).toEqual(mockResult);
    });

    it('should handle send email failure', async () => {
      const mockResult = portResult.fail('邮件发送失败');
      authService.sendResetPasswordEmailForApi.mockResolvedValue(mockResult);

      const result = await controller.sendResetPasswordEmail(
        sendResetPasswordEmailDto,
      );

      expect(result).toEqual(mockResult);
    });
  });

  describe('resetPassword', () => {
    const resetPasswordDto: ResetPasswordDto = {
      email: 'test@example.com',
      lip: 'test-token',
      ts: '1234567890',
    };

    it('should reset password successfully', async () => {
      const mockResult = portResult.success('密码重置成功', {
        password: 'newPassword123',
      });
      authService.resetPassword.mockResolvedValue(mockResult);

      const result = await controller.resetPassword(resetPasswordDto);

      expect(authService.resetPassword).toHaveBeenCalledWith(resetPasswordDto);
      expect(result).toEqual(mockResult);
    });

    it('should handle reset password failure', async () => {
      const mockResult = portResult.fail<{ password: string }>('密码重置失败');
      authService.resetPassword.mockResolvedValue(mockResult);

      const result = await controller.resetPassword(resetPasswordDto);

      expect(result).toEqual(mockResult);
    });
  });

  describe('changePassword', () => {
    const changePasswordDto: ChangePasswordDto = {
      oldPassword: 'oldPassword123',
      password: 'newPassword123',
      confirmPassword: 'newPassword123',
    };

    it('should change password successfully', async () => {
      const mockResult = portResult.success('密码修改成功');
      authService.changePassword.mockResolvedValue(mockResult);

      const result = await controller.changePassword(changePasswordDto, {
        user: { userid: mockSession.userid },
      } as any);

      expect(authService.changePassword).toHaveBeenCalledWith(
        changePasswordDto,
        mockSession.userid,
      );
      expect(result).toEqual(mockResult);
    });

    it('should handle change password failure', async () => {
      const mockResult = portResult.fail('密码修改失败');
      authService.changePassword.mockResolvedValue(mockResult);

      const result = await controller.changePassword(changePasswordDto, {
        user: { userid: mockSession.userid },
      } as any);

      expect(result).toEqual(mockResult);
    });
  });

  describe('validateEmail', () => {
    const validateEmailDto: ValidateEmailDto = {
      email: 'test@example.com',
    };

    it('should validate email successfully', async () => {
      authService.validateEmail.mockResolvedValue(undefined);
      const result = await controller.validateEmail(validateEmailDto);
      expect(authService.validateEmail).toHaveBeenCalledWith(validateEmailDto);
      expect(result).toBeUndefined();
    });

    it('should handle email validation failure', async () => {
      const error = new HttpException('邮箱验证失败', HttpStatus.BAD_REQUEST);
      authService.validateEmail.mockRejectedValue(error);
      await expect(controller.validateEmail(validateEmailDto)).rejects.toThrow(
        error,
      );
    });
  });
});
