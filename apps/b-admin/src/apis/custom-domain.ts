import { request } from '@/request/index';
import { canFetchCustomDomainCurrent } from '@/utils/customDomainAuth';

export type CustomDomainStatus =
  | 'draft'
  | 'pending_cname'
  | 'cname_verified'
  | 'cert_deploying'
  | 'enabled'
  | 'failed';

export type CustomDomainCertType = 'platform' | 'custom';

export type CustomDomainFailedStage = 'cname' | 'cert' | 'icp';

export interface CustomDomainCurrent {
  id: string;
  aliasName: string;
  targetName: string;
  status: CustomDomainStatus;
  certType: CustomDomainCertType;
  failedReason?: string | null;
  failedStage?: CustomDomainFailedStage | null;
  cnameRecordType: string;
  cnameHostRecord: string;
  cnameTarget: string;
  /** CheckCnameStatus 结果，仅 sync 响应携带 */
  cnameCheckStatus?: string | null;
  updatedAt: string;
}

export interface SubmitCustomDomainParams {
  aliasName: string;
  certType?: CustomDomainCertType;
  certificatePem?: string;
  privateKeyPem?: string;
}

export interface RetryCustomDomainParams {
  certType?: CustomDomainCertType;
  certificatePem?: string;
  privateKeyPem?: string;
}

export const getCustomDomainCurrentApi =
  async (): Promise<CustomDomainCurrent | null> => {
    if (!canFetchCustomDomainCurrent()) {
      return null;
    }
    return await request.get<CustomDomainCurrent | null, undefined>(
      '/custom-domain/current',
      undefined
    );
  };

export const submitCustomDomainApi = async (
  data: SubmitCustomDomainParams
): Promise<CustomDomainCurrent> => {
  return await request.post<CustomDomainCurrent, SubmitCustomDomainParams>(
    '/custom-domain/submit',
    data
  );
};

export const updateCustomDomainApi = async (
  data: SubmitCustomDomainParams
): Promise<CustomDomainCurrent> => {
  return await request.post<CustomDomainCurrent, SubmitCustomDomainParams>(
    '/custom-domain/update',
    data
  );
};

export const syncCustomDomainApi =
  async (): Promise<CustomDomainCurrent | null> => {
    return await request.post<CustomDomainCurrent | null, undefined>(
      '/custom-domain/sync',
      undefined
    );
  };

export const retryCustomDomainApi = async (
  data?: RetryCustomDomainParams
): Promise<CustomDomainCurrent> => {
  return await request.post<
    CustomDomainCurrent,
    RetryCustomDomainParams | undefined
  >('/custom-domain/retry', data);
};

export const deleteCustomDomainApi = async (): Promise<void> => {
  await request.post<void, undefined>('/custom-domain/delete', undefined);
};
