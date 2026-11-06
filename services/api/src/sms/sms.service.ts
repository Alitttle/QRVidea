import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AuthService } from '../auth/auth.service';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import { SendGenericSmsDto } from './dto/send-generic-sms.dto';
import { outputLogger } from '../common/initLogger';
import config from '../config';

@Injectable()
export class SmsService {
  constructor(
    private readonly authService: AuthService,
    private readonly aliyunSmsService: AliyunSmsService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async sendGeneric(dto: SendGenericSmsDto, _userId: string) {
    if (config.deployMode === 'private') {
      throw new NotFoundException('私有化部署未启用短信');
    }
    const { captchaId, kaptcha, phoneNumber, areaCode } = dto;

    const isValidCaptcha = await this.authService.verifyCaptcha(
      captchaId,
      kaptcha,
    );
    if (!isValidCaptcha) {
      throw new BadRequestException('验证码错误或已过期');
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const phone = `${areaCode}${phoneNumber}`;
    await this.redis.set(`sms:generic:${phone}`, code, 'EX', 180);

    const result = await this.aliyunSmsService.sendSingleSms({
      phoneNumber: phone,
      templateParam: JSON.stringify({ code }),
    });
    outputLogger.info('发送短信成功', { result });
    return result;
  }
}
