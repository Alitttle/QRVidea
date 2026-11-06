/** EdgeOne CheckCnameStatus 返回的 Status，见 https://cloud.tencent.com/document/api/1552/80721#CnameStatus */
export type CnameCheckStatus = 'active' | 'moved' | 'invalid';

export function resolveCnameCheckHintKey(
  status: string | null | undefined
): string | null {
  if (!status) {
    return null;
  }
  if (status === 'active' || status === 'moved' || status === 'invalid') {
    return `custom_domain.cname_status_${status}`;
  }
  return 'custom_domain.cname_status_unknown';
}

export function resolveCnameCheckHintTone(
  status: string | null | undefined
): 'success' | 'warning' | 'error' | 'info' {
  if (status === 'active') {
    return 'success';
  }
  if (status === 'invalid') {
    return 'error';
  }
  if (status === 'moved') {
    return 'warning';
  }
  return 'info';
}
