export type SubAccountFormMode = 'create' | 'edit';

export type SubAccountFormField =
  | 'email'
  | 'username'
  | 'password'
  | 'phone'
  | 'role'
  | 'expire'
  | 'videoScope'
  | 'cata'
  | 'updatePasswd';

/** Fields the user must provide; phone and edit-password are optional. */
export function isSubAccountFieldRequired(
  field: SubAccountFormField,
  mode: SubAccountFormMode
): boolean {
  switch (field) {
    case 'email':
    case 'password':
      return mode === 'create';
    case 'phone':
    case 'updatePasswd':
      return false;
    case 'username':
    case 'role':
    case 'expire':
    case 'videoScope':
    case 'cata':
      return true;
    default:
      return false;
  }
}

/** 子账号登录密码上限，交给 `PwcInput` 的 `maxlength` / `show-word-limit` 展示。 */
export const SUB_ACCOUNT_PASSWORD_MAX_LENGTH = 20;
