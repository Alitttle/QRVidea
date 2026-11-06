export enum CustomDomainStatus {
  DRAFT = 'draft',
  PENDING_CNAME = 'pending_cname',
  CNAME_VERIFIED = 'cname_verified',
  CERT_DEPLOYING = 'cert_deploying',
  ENABLED = 'enabled',
  FAILED = 'failed',
}

export enum CustomDomainCertType {
  PLATFORM = 'platform',
  CUSTOM = 'custom',
}

export enum CustomDomainFailedStage {
  CNAME = 'cname',
  CERT = 'cert',
  ICP = 'icp',
}
