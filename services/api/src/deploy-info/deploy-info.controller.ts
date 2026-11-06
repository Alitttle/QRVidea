import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import config from '../config';
import { portResult, PortResultType } from '../common/common';
import { ApiPortResult } from '../common/apiPortResult';

export type DeployInfoDto = {
  deployMode: 'cloud' | 'private';
  cdnEnabled: boolean;
  billingEnabled: boolean;
  authProviders: Array<'password' | 'google' | 'wechat' | 'sms'>;
  emailVerificationRequired: boolean;
  llmEnabled: boolean;
};

@ApiTags('部署信息')
@Controller('deploy-info')
export class DeployInfoController {
  @Get()
  @ApiOperation({
    summary: '获取当前部署模式与功能开关（公开只读）',
  })
  @ApiPortResult()
  getDeployInfo(): PortResultType<DeployInfoDto> {
    const isPrivate = config.deployMode === 'private';
    const google = config.googleConfig;
    const googleEnabled = Boolean(
      google?.clientId && google.clientSecret && google.redirectUri,
    );
    const cloudProviders: DeployInfoDto['authProviders'] = [
      'password',
      'google',
      'wechat',
      'sms',
    ];
    const authProviders: DeployInfoDto['authProviders'] = googleEnabled
      ? cloudProviders
      : cloudProviders.filter((provider) => provider !== 'google');
    const info: DeployInfoDto = {
      deployMode: config.deployMode ?? 'cloud',
      cdnEnabled: isPrivate
        ? Boolean(config.cdnEnabled)
        : config.cdnEnabled !== false,
      billingEnabled: isPrivate ? false : config.billingEnabled !== false,
      authProviders: isPrivate
        ? googleEnabled
          ? ['password', 'google']
          : ['password']
        : authProviders,
      emailVerificationRequired: isPrivate
        ? Boolean(config.emailVerificationRequired)
        : true,
      llmEnabled: !isPrivate,
    };
    return portResult.success('', info);
  }
}
