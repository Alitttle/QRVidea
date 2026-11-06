type TranslateFn = (
  key: string,
  params?: Record<string, string | number>
) => string;

/** 与 polyv-cuplayer-node `CustomDomainErrorCode` 一致 */
export const CUSTOM_DOMAIN_ERROR_CODE_TO_I18N_KEY: Record<string, string> = {
  CUSTOM_DOMAIN_EO_NOT_CONFIGURED: 'custom_domain.eo_error.not_configured',
  CUSTOM_DOMAIN_OCCUPIED: 'custom_domain.eo_error.occupied',
  CUSTOM_DOMAIN_ONE_DOMAIN: 'custom_domain.eo_error.one_domain',
  CUSTOM_DOMAIN_CERT_UPLOAD_FAILED: 'custom_domain.eo_error.cert_upload_failed',
  CUSTOM_DOMAIN_EO_FAILED_OPERATION: 'custom_domain.eo_error.failed_operation',
  CUSTOM_DOMAIN_EO_CERT_NOT_FOUND: 'custom_domain.eo_error.cert_not_found',
  CUSTOM_DOMAIN_EO_INTERNAL_ERROR: 'custom_domain.eo_error.internal_error',
  CUSTOM_DOMAIN_EO_CONFIG_LOCKED: 'custom_domain.eo_error.config_locked',
  CUSTOM_DOMAIN_EO_ALIAS_SM_CERT: 'custom_domain.eo_error.alias_sm_cert',
  CUSTOM_DOMAIN_EO_CERT_NOT_MATCH: 'custom_domain.eo_error.cert_not_match',
  CUSTOM_DOMAIN_EO_INVALID_CERT: 'custom_domain.eo_error.invalid_cert',
  CUSTOM_DOMAIN_EO_INVALID_PARAMETER:
    'custom_domain.eo_error.invalid_parameter',
  CUSTOM_DOMAIN_EO_INVALID_HEADER: 'custom_domain.eo_error.invalid_header',
  CUSTOM_DOMAIN_EO_INVALID_PARAMETER_VALUE:
    'custom_domain.eo_error.invalid_parameter_value',
  CUSTOM_DOMAIN_EO_INVALID_ALIAS_NAME:
    'custom_domain.eo_error.invalid_alias_name',
  CUSTOM_DOMAIN_EO_INVALID_ALIAS_SUFFIX:
    'custom_domain.eo_error.invalid_alias_suffix',
  CUSTOM_DOMAIN_EO_LIMIT_EXCEEDED: 'custom_domain.eo_error.limit_exceeded',
  CUSTOM_DOMAIN_EO_OPERATION_DENIED: 'custom_domain.eo_error.operation_denied',
  CUSTOM_DOMAIN_EO_DOMAIN_BLOCKED: 'custom_domain.eo_error.domain_blocked',
  CUSTOM_DOMAIN_EO_DOMAIN_NO_ICP: 'custom_domain.eo_error.domain_no_icp',
  CUSTOM_DOMAIN_EO_VERSION_LOCKED: 'custom_domain.eo_error.version_locked',
  CUSTOM_DOMAIN_EO_ALIAS_IN_USE: 'custom_domain.eo_error.alias_in_use',
  CUSTOM_DOMAIN_EO_ALREADY_ACCEL_DOMAIN:
    'custom_domain.eo_error.already_accel_domain',
  CUSTOM_DOMAIN_EO_DUPLICATE_NAME: 'custom_domain.eo_error.duplicate_name',
  CUSTOM_DOMAIN_EO_ZONE_IN_USE: 'custom_domain.eo_error.zone_in_use',
  CUSTOM_DOMAIN_EO_RESOURCE_NOT_FOUND:
    'custom_domain.eo_error.resource_not_found',
  CUSTOM_DOMAIN_EO_DOMAIN_ALREADY_EXISTS:
    'custom_domain.eo_error.domain_already_exists',
  CUSTOM_DOMAIN_EO_UNAUTHORIZED: 'custom_domain.eo_error.unauthorized',
  CUSTOM_DOMAIN_EO_CAM_UNAUTHORIZED: 'custom_domain.eo_error.cam_unauthorized',
  CUSTOM_DOMAIN_EO_TARGET_COS: 'custom_domain.eo_error.target_cos',
  CUSTOM_DOMAIN_EO_GENERIC: 'custom_domain.eo_error.generic'
};

export function customDomainSubmitErrorMessage(
  error: unknown,
  t: TranslateFn
): string {
  const err = error as { code?: string | number; message?: string };
  const code = err?.code;
  if (typeof code === 'string') {
    const i18nKey = CUSTOM_DOMAIN_ERROR_CODE_TO_I18N_KEY[code];
    if (i18nKey) {
      const localized = t(i18nKey);
      if (localized !== i18nKey) {
        return localized;
      }
    }
  }
  const fallback = err?.message;
  if (typeof fallback === 'string' && fallback.trim()) {
    return fallback;
  }
  return t('custom_domain.toast_submit_fail');
}
