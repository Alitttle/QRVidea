import { DeployInfoController } from './deploy-info.controller';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'cloud',
    cdnEnabled: true,
    billingEnabled: true,
    emailVerificationRequired: true,
    googleConfig: {
      clientId: 'google-client-id',
      clientSecret: 'google-client-secret',
      redirectUri: 'http://127.0.0.1:30015/oauth2/redirect/google',
    },
  },
}));

import config from '../config';

describe('DeployInfoController', () => {
  const controller = new DeployInfoController();

  it('returns cloud defaults', () => {
    (config as { deployMode: string }).deployMode = 'cloud';
    (config as { cdnEnabled: boolean }).cdnEnabled = true;
    (config as { billingEnabled: boolean }).billingEnabled = true;

    const result = controller.getDeployInfo();
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      deployMode: 'cloud',
      billingEnabled: true,
      authProviders: ['password', 'google', 'wechat', 'sms'],
      llmEnabled: true,
    });
  });

  it('returns private hard-disabled flags', () => {
    (config as { deployMode: string }).deployMode = 'private';
    (config as { googleConfig: { clientId: string } }).googleConfig.clientId =
      '';
    (config as { cdnEnabled: boolean }).cdnEnabled = false;
    (config as { emailVerificationRequired: boolean }).emailVerificationRequired =
      false;

    const result = controller.getDeployInfo();
    expect(result.data).toMatchObject({
      deployMode: 'private',
      billingEnabled: false,
      cdnEnabled: false,
      authProviders: ['password'],
      emailVerificationRequired: false,
      llmEnabled: false,
    });
  });

  it('enables Google sign-in in private mode when credentials are complete', () => {
    (config as { deployMode: string }).deployMode = 'private';
    (
      config as {
        googleConfig: {
          clientId: string;
          clientSecret: string;
          redirectUri: string;
        };
      }
    ).googleConfig = {
      clientId: 'google-client-id',
      clientSecret: 'google-client-secret',
      redirectUri: 'http://127.0.0.1:30015/oauth2/redirect/google',
    };

    const result = controller.getDeployInfo();
    expect(result.data).toMatchObject({
      deployMode: 'private',
      authProviders: ['password', 'google'],
    });
  });
});
