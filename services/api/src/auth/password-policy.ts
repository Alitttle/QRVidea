import { randomInt } from 'node:crypto';

export const NEW_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])[\s\S]{8,20}$/u;
export const NEW_PASSWORD_MESSAGE = 'Usa entre 8 y 20 caracteres con al menos una mayúscula, una minúscula y un número.';

export function isValidNewPassword(password: unknown): password is string {
  return typeof password === 'string' && NEW_PASSWORD_PATTERN.test(password);
}

/** Reset passwords follow the same policy and use a cryptographic source. */
export function generateResetPassword(): string {
  const groups = ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789'];
  const alphabet = groups.join('');
  const chars = groups.map(group => group[randomInt(group.length)]);
  while (chars.length < 16) chars.push(alphabet[randomInt(alphabet.length)]);
  for (let index = chars.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    [chars[index], chars[other]] = [chars[other], chars[index]];
  }
  return chars.join('');
}
