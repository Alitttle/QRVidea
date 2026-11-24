export const NEW_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])[\s\S]{8,20}$/u;

export function isValidNewPassword(password: unknown): password is string {
  return typeof password === 'string' && NEW_PASSWORD_PATTERN.test(password);
}
