import { ChildUserLevel } from '@/utils/sub-account-nav';

export const SUB_ACCOUNT_ROLE_OPTIONS = [
  { value: ChildUserLevel.ADMINISTRATOR, labelKey: 'sub_accounts.role_admin' },
  { value: ChildUserLevel.OPERATOR, labelKey: 'sub_accounts.role_operator' },
  { value: ChildUserLevel.EDITOR, labelKey: 'sub_accounts.role_editor' },
  { value: ChildUserLevel.UPLOADER, labelKey: 'sub_accounts.role_uploader' },
  { value: ChildUserLevel.CLASSFIER, labelKey: 'sub_accounts.role_classifier' },
  {
    value: ChildUserLevel.MAINTAINER,
    labelKey: 'sub_accounts.role_maintainer'
  },
  {
    value: ChildUserLevel.DISTRIBUTOR,
    labelKey: 'sub_accounts.role_distributor'
  }
] as const;

export function subAccountRoleLabelKey(
  level: number | null | undefined
): string {
  const hit = SUB_ACCOUNT_ROLE_OPTIONS.find((o) => o.value === level);
  if (hit) return hit.labelKey;
  if (level === ChildUserLevel.LIVE_ADMINISTRATOR) {
    return 'sub_accounts.role_live_admin';
  }
  return 'sub_accounts.role_unknown';
}
