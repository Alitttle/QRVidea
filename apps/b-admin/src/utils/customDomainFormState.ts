import type {
  CustomDomainCertType,
  CustomDomainCurrent
} from '@/apis/custom-domain';

export interface CustomDomainFormValues {
  aliasName: string;
  certType: CustomDomainCertType;
  certificatePem: string;
  privateKeyPem: string;
}

export interface CustomDomainUploadState {
  certReady: boolean;
  keyReady: boolean;
}

export function normalizeCustomDomainAlias(aliasName: string): string {
  return aliasName.trim().toLowerCase();
}

/** 域名信息步是否可点「下一步」 */
export function canProceedCustomDomainForm(
  form: CustomDomainFormValues,
  uploadState: CustomDomainUploadState,
  showCustomCertOption: boolean
): boolean {
  if (!form.aliasName.trim()) {
    return false;
  }
  if (!showCustomCertOption || form.certType !== 'custom') {
    return true;
  }
  return uploadState.certReady && uploadState.keyReady;
}

/** 相对当前配置是否有变更（用于 CNAME 步返回后再次提交） */
export function hasCustomDomainFormChanges(
  form: CustomDomainFormValues,
  current: CustomDomainCurrent | null
): boolean {
  if (!current) {
    return true;
  }
  if (
    normalizeCustomDomainAlias(form.aliasName) !==
    normalizeCustomDomainAlias(current.aliasName)
  ) {
    return true;
  }
  if (form.certType !== current.certType) {
    return true;
  }
  if (
    form.certType === 'custom' &&
    (form.certificatePem.trim() || form.privateKeyPem.trim())
  ) {
    return true;
  }
  return false;
}

/** 从服务端记录恢复上传就绪状态（证书 PEM 不下发，仅标记已配置） */
export function resolveUploadStateFromCurrent(
  current: CustomDomainCurrent | null,
  showCustomCertOption: boolean
): CustomDomainUploadState {
  if (!current || !showCustomCertOption || current.certType !== 'custom') {
    return { certReady: false, keyReady: false };
  }
  return { certReady: true, keyReady: true };
}
