import { request } from '@/request';

export type DeployMode = 'cloud' | 'private';

export type AuthProvider = 'password' | 'google' | 'wechat' | 'sms';

export type DeployInfo = {
  deployMode: DeployMode;
  cdnEnabled: boolean;
  billingEnabled: boolean;
  authProviders: AuthProvider[];
  emailVerificationRequired: boolean;
  llmEnabled: boolean;
};

/** 公开只读：当前部署模式与功能开关（API_HOST 已含前缀，路径为 /deploy-info） */
export function getDeployInfoApi() {
  return request.get<DeployInfo, Record<string, never>>(
    '/deploy-info',
    {},
    { useToken: false }
  );
}
