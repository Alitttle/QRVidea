import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SmsService } from './sms.service';
import { AuthService } from '../auth/auth.service';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import { portResult } from '../common/common';

describe('SmsService', () => {
  let service: SmsService;
  let authService: { verifyCaptcha: jest.Mock };
  let aliyunSmsService: { sendSingleSms: jest.Mock };
  let redis: { set: jest.Mock };

  beforeEach(async () => {
    authService = {
      verifyCaptcha: jest.fn(),
    };
    aliyunSmsService = {
      sendSingleSms: jest.fn(),
    };
    redis = {
      set: jest.fn().mockResolvedValue('OK'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsService,
        {
          provide: AuthService,
          useValue: authService,
        },
        {
          provide: AliyunSmsService,
          useValue: aliyunSmsService,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redis,
        },
      ],
    }).compile();

    service = module.get<SmsService>(SmsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('sendGeneric 应在验证码错误时抛出 BadRequestException', async () => {
    authService.verifyCaptcha.mockResolvedValue(false);

    await expect(
      service.sendGeneric(
        {
          captchaId: 'captcha-1',
          kaptcha: '1234',
          phoneNumber: '13800138000',
          areaCode: '+86',
        },
        'user-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(redis.set).not.toHaveBeenCalled();
    expect(aliyunSmsService.sendSingleSms).not.toHaveBeenCalled();
  });

  it('sendGeneric 应通过阿里云发送短信并写入 Redis 验证码', async () => {
    authService.verifyCaptcha.mockResolvedValue(true);
    aliyunSmsService.sendSingleSms.mockResolvedValue(portResult.success());

    const dto = {
      captchaId: 'captcha-1',
      kaptcha: '1234',
      phoneNumber: '13800138000',
      areaCode: '+86',
    };

    const result = await service.sendGeneric(dto, 'user-1');

    expect(authService.verifyCaptcha).toHaveBeenCalledWith('captcha-1', '1234');
    expect(redis.set).toHaveBeenCalledWith(
      'sms:generic:+8613800138000',
      expect.stringMatching(/^\d{6}$/),
      'EX',
      180,
    );
    expect(aliyunSmsService.sendSingleSms).toHaveBeenCalledWith({
      phoneNumber: '+8613800138000',
      templateParam: expect.stringMatching(/"code":"\d{6}"/),
    });
    expect(result.success).toBe(true);
  });
});
