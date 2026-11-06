import { Injectable, Logger } from '@nestjs/common';
import * as $OpenApi from '@alicloud/openapi-client';
import * as $Util from '@alicloud/tea-util';
import Dysmsapi20170525, * as $Dysmsapi20170525 from '@alicloud/dysmsapi20170525';
import config from '../config';
import { portResult, PortResultType } from '../common/common';

interface SendSmsOptions {
  phoneNumber: string;
  templateParam: string;
  templateCode?: string;
  signName?: string;
}

@Injectable()
export class AliyunSmsService {
  private readonly logger = new Logger(AliyunSmsService.name);
  private readonly client: Dysmsapi20170525;

  constructor() {
    // Initialize the Aliyun client
    const clientConfig = new $OpenApi.Config({
      accessKeyId: config.AliyunSms.accessKeyId,
      accessKeySecret: config.AliyunSms.accessKeySecret,
    });
    clientConfig.endpoint = 'dysmsapi.aliyuncs.com';
    this.client = new Dysmsapi20170525(clientConfig);
  }

  /**
   * Send a single SMS message using Aliyun SMS service
   * @param options - SMS sending options
   * @param options.phoneNumber - The recipient's phone number
   * @param options.templateParam - The template parameters in JSON string format
   * @param options.templateCode - The SMS template code (optional, defaults to codeTemplateId from config)
   * @param options.signName - The SMS signature (optional, defaults to signName from config)
   */
  async sendSingleSms(
    options: SendSmsOptions,
  ): Promise<PortResultType<unknown>> {
    const {
      phoneNumber,
      templateParam,
      templateCode = config.AliyunSms.codeTemplateId,
      signName = config.AliyunSms.signName,
    } = options;

    const sendSmsRequest = new $Dysmsapi20170525.SendSmsRequest({
      phoneNumbers: phoneNumber,
      signName: signName,
      templateCode: templateCode,
      templateParam: templateParam,
    });

    try {
      const runtime = new $Util.RuntimeOptions({});
      const result = await this.client.sendSmsWithOptions(
        sendSmsRequest,
        runtime,
      );

      if (!result.body) {
        return portResult.error('No response body received from SMS service');
      }

      this.logger.log(
        `Send SMS to ${phoneNumber}, message: ${result.body.message}`,
      );

      if (result.body.code === 'OK') {
        return portResult.success();
      }
      return portResult.error(result.body.message, result.body.code);
    } catch (error) {
      this.logger.error('Failed to send SMS:', error);
      return portResult.error('Failed to send SMS');
    }
  }
}
