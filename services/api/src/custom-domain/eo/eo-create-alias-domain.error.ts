import { HttpException, HttpStatus } from '@nestjs/common';
import { EoApiError } from './eo-client.service';

/**
 * 稳定错误码，供管理端多语言映射（与 cuplayer-admin `custom_domain.eo_error.*` 对应）。
 * CreateAliasDomain 错误码见：https://cloud.tencent.com/document/api/1552/81247
 */
export const CustomDomainErrorCode = {
  EO_NOT_CONFIGURED: 'CUSTOM_DOMAIN_EO_NOT_CONFIGURED',
  OCCUPIED: 'CUSTOM_DOMAIN_OCCUPIED',
  ONE_DOMAIN: 'CUSTOM_DOMAIN_ONE_DOMAIN',
  CERT_UPLOAD_FAILED: 'CUSTOM_DOMAIN_CERT_UPLOAD_FAILED',
  EO_FAILED_OPERATION: 'CUSTOM_DOMAIN_EO_FAILED_OPERATION',
  EO_CERT_NOT_FOUND: 'CUSTOM_DOMAIN_EO_CERT_NOT_FOUND',
  EO_INTERNAL_ERROR: 'CUSTOM_DOMAIN_EO_INTERNAL_ERROR',
  EO_CONFIG_LOCKED: 'CUSTOM_DOMAIN_EO_CONFIG_LOCKED',
  EO_ALIAS_SM_CERT: 'CUSTOM_DOMAIN_EO_ALIAS_SM_CERT',
  EO_CERT_NOT_MATCH: 'CUSTOM_DOMAIN_EO_CERT_NOT_MATCH',
  EO_INVALID_CERT: 'CUSTOM_DOMAIN_EO_INVALID_CERT',
  EO_INVALID_PARAMETER: 'CUSTOM_DOMAIN_EO_INVALID_PARAMETER',
  EO_INVALID_HEADER: 'CUSTOM_DOMAIN_EO_INVALID_HEADER',
  EO_INVALID_PARAMETER_VALUE: 'CUSTOM_DOMAIN_EO_INVALID_PARAMETER_VALUE',
  EO_INVALID_ALIAS_NAME: 'CUSTOM_DOMAIN_EO_INVALID_ALIAS_NAME',
  EO_INVALID_ALIAS_SUFFIX: 'CUSTOM_DOMAIN_EO_INVALID_ALIAS_SUFFIX',
  EO_LIMIT_EXCEEDED: 'CUSTOM_DOMAIN_EO_LIMIT_EXCEEDED',
  EO_OPERATION_DENIED: 'CUSTOM_DOMAIN_EO_OPERATION_DENIED',
  EO_DOMAIN_BLOCKED: 'CUSTOM_DOMAIN_EO_DOMAIN_BLOCKED',
  EO_DOMAIN_NO_ICP: 'CUSTOM_DOMAIN_EO_DOMAIN_NO_ICP',
  EO_VERSION_LOCKED: 'CUSTOM_DOMAIN_EO_VERSION_LOCKED',
  EO_ALIAS_IN_USE: 'CUSTOM_DOMAIN_EO_ALIAS_IN_USE',
  EO_ALREADY_ACCEL_DOMAIN: 'CUSTOM_DOMAIN_EO_ALREADY_ACCEL_DOMAIN',
  EO_DUPLICATE_NAME: 'CUSTOM_DOMAIN_EO_DUPLICATE_NAME',
  EO_ZONE_IN_USE: 'CUSTOM_DOMAIN_EO_ZONE_IN_USE',
  EO_RESOURCE_NOT_FOUND: 'CUSTOM_DOMAIN_EO_RESOURCE_NOT_FOUND',
  EO_DOMAIN_ALREADY_EXISTS: 'CUSTOM_DOMAIN_EO_DOMAIN_ALREADY_EXISTS',
  EO_UNAUTHORIZED: 'CUSTOM_DOMAIN_EO_UNAUTHORIZED',
  EO_CAM_UNAUTHORIZED: 'CUSTOM_DOMAIN_EO_CAM_UNAUTHORIZED',
  EO_TARGET_COS: 'CUSTOM_DOMAIN_EO_TARGET_COS',
  EO_GENERIC: 'CUSTOM_DOMAIN_EO_GENERIC',
} as const;

export type CustomDomainErrorCodeType =
  (typeof CustomDomainErrorCode)[keyof typeof CustomDomainErrorCode];

type MappedCustomDomainError = {
  httpStatus: HttpStatus;
  code: CustomDomainErrorCodeType;
  messageZh: string;
};

const EO_CREATE_ALIAS_DOMAIN_ERROR_MAP: Record<
  string,
  MappedCustomDomainError
> = {
  FailedOperation: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_FAILED_OPERATION,
    messageZh: '创建别称域失败，请稍后重试',
  },
  'FailedOperation.CertificateNotFound': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_CERT_NOT_FOUND,
    messageZh: '边缘 HTTPS 证书不存在，请检查证书配置',
  },
  InternalError: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INTERNAL_ERROR,
    messageZh: 'EdgeOne 服务内部错误，请稍后重试',
  },
  'InternalError.ConfigLocked': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_CONFIG_LOCKED,
    messageZh: 'EdgeOne 配置已锁定，请解除锁定后重试',
  },
  'InvalidParameter.AliasDomainNotSupportSMCert': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_ALIAS_SM_CERT,
    messageZh: '别称域名不支持配置国密证书',
  },
  'InvalidParameter.CertNotMatchDomain': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_CERT_NOT_MATCH,
    messageZh: '证书与域名不匹配，请重新上传',
  },
  'InvalidParameter.InvalidHttpsCertInfo': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_CERT,
    messageZh: '证书内容无效，请重新上传',
  },
  InvalidParameter: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_PARAMETER,
    messageZh: '请求参数错误，请检查域名与证书信息',
  },
  'InvalidParameter.InvalidParameter': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_PARAMETER,
    messageZh: '请求参数错误，请检查域名与证书信息',
  },
  'InvalidParameter.InvalidRequestHeaderName': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_HEADER,
    messageZh: '请求参数错误，请稍后重试',
  },
  InvalidParameterValue: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_PARAMETER_VALUE,
    messageZh: '参数取值错误，请检查域名格式',
  },
  'InvalidParameterValue.InvalidAliasDomainName': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_ALIAS_NAME,
    messageZh: '别称域名格式不合法，请使用数字、英文字母和连词符组成的子域',
  },
  'InvalidParameterValue.InvalidAliasNameSuffix': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_INVALID_ALIAS_SUFFIX,
    messageZh: '该域名后缀不支持作为别称域名接入',
  },
  LimitExceeded: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_LIMIT_EXCEEDED,
    messageZh: '已超过别称域名配额限制，请联系客服',
  },
  OperationDenied: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_OPERATION_DENIED,
    messageZh: '操作被拒绝，请稍后重试',
  },
  'OperationDenied.ConfigLocked': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_CONFIG_LOCKED,
    messageZh: 'EdgeOne 配置已锁定，请解除锁定后重试',
  },
  'OperationDenied.DomainIsBlocked': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_DOMAIN_BLOCKED,
    messageZh: '域名已被封禁，暂时无法操作',
  },
  'OperationDenied.DomainNoICP': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_DOMAIN_NO_ICP,
    messageZh: '域名尚未完成 ICP 备案，请备案后再试',
  },
  'OperationDenied.VersionControlLocked': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_VERSION_LOCKED,
    messageZh: 'EdgeOne 处于版本管理模式，当前操作不允许',
  },
  'ResourceInUse.AliasName': {
    httpStatus: HttpStatus.CONFLICT,
    code: CustomDomainErrorCode.EO_ALIAS_IN_USE,
    messageZh: '该域名已被占用，请更换域名',
  },
  'ResourceInUse.AlreadyExistsAsAnAccelerationDomain': {
    httpStatus: HttpStatus.CONFLICT,
    code: CustomDomainErrorCode.EO_ALREADY_ACCEL_DOMAIN,
    messageZh: '该域名已作为加速域名存在，不支持重复接入',
  },
  'ResourceInUse.DuplicateName': {
    httpStatus: HttpStatus.CONFLICT,
    code: CustomDomainErrorCode.EO_DUPLICATE_NAME,
    messageZh: '该域名已被占用，请更换域名',
  },
  'ResourceInUse.Zone': {
    httpStatus: HttpStatus.CONFLICT,
    code: CustomDomainErrorCode.EO_ZONE_IN_USE,
    messageZh: '该域名已在其他站点接入',
  },
  ResourceNotFound: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_RESOURCE_NOT_FOUND,
    messageZh: 'EdgeOne 资源不存在，请稍后重试',
  },
  'ResourceUnavailable.DomainAlreadyExists': {
    httpStatus: HttpStatus.CONFLICT,
    code: CustomDomainErrorCode.EO_DOMAIN_ALREADY_EXISTS,
    messageZh: '该域名已接入 EdgeOne，如需接入当前账号请联系客服',
  },
  UnauthorizedOperation: {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_UNAUTHORIZED,
    messageZh: 'EdgeOne 未授权操作，请联系管理员',
  },
  'UnauthorizedOperation.CamUnauthorized': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_CAM_UNAUTHORIZED,
    messageZh: 'EdgeOne CAM 未授权，请联系管理员',
  },
  'UnsupportedOperation.TargetNameOriginTypeCos': {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_TARGET_COS,
    messageZh: '目标域名源站类型不支持别称域名，请联系管理员',
  },
};

const EO_CODE_MATCH_ORDER = [
  'FailedOperation.CertificateNotFound',
  'InternalError.ConfigLocked',
  'InvalidParameter.AliasDomainNotSupportSMCert',
  'InvalidParameter.CertNotMatchDomain',
  'InvalidParameter.InvalidHttpsCertInfo',
  'InvalidParameter.InvalidRequestHeaderName',
  'InvalidParameter.InvalidParameter',
  'InvalidParameterValue.InvalidAliasDomainName',
  'InvalidParameterValue.InvalidAliasNameSuffix',
  'OperationDenied.ConfigLocked',
  'OperationDenied.DomainIsBlocked',
  'OperationDenied.DomainNoICP',
  'OperationDenied.VersionControlLocked',
  'ResourceInUse.AliasName',
  'ResourceInUse.AlreadyExistsAsAnAccelerationDomain',
  'ResourceInUse.DuplicateName',
  'ResourceInUse.Zone',
  'ResourceUnavailable.DomainAlreadyExists',
  'UnauthorizedOperation.CamUnauthorized',
  'UnsupportedOperation.TargetNameOriginTypeCos',
  'FailedOperation',
  'InternalError',
  'InvalidParameter',
  'InvalidParameterValue',
  'LimitExceeded',
  'OperationDenied',
  'ResourceNotFound',
  'UnauthorizedOperation',
] as const;

export function mapEoCreateAliasDomainError(
  error: EoApiError,
): MappedCustomDomainError {
  const eoCode = error.Code || '';
  for (const key of EO_CODE_MATCH_ORDER) {
    if (eoCode === key || eoCode.includes(key)) {
      return EO_CREATE_ALIAS_DOMAIN_ERROR_MAP[key];
    }
  }
  return {
    httpStatus: HttpStatus.BAD_REQUEST,
    code: CustomDomainErrorCode.EO_GENERIC,
    messageZh: error.Message || '创建别称域失败，请稍后重试',
  };
}

export function throwCustomDomainError(
  httpStatus: HttpStatus,
  code: CustomDomainErrorCodeType,
  fallbackMessageZh: string,
): never {
  throw new HttpException(
    {
      statusCode: httpStatus,
      message: fallbackMessageZh,
      code,
    },
    httpStatus,
  );
}

export function throwEoCreateAliasDomainError(error: EoApiError): never {
  const mapped = mapEoCreateAliasDomainError(error);
  throwCustomDomainError(mapped.httpStatus, mapped.code, mapped.messageZh);
}
