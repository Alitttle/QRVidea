import { registerDecorator, ValidationOptions } from 'class-validator';

/** E.164: optional +, then 7–15 digits, first digit 1–9. CN 11 位与墨西哥 10 位均可。 */
export const INTERNATIONAL_PHONE_PATTERN = /^\+?[1-9]\d{6,14}$/;

export function normalizeInternationalPhone(value: string): string {
  return String(value || '').replace(/[\s\-()]/g, '');
}

export function isInternationalPhone(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  return INTERNATIONAL_PHONE_PATTERN.test(normalizeInternationalPhone(value));
}

export function IsInternationalPhone(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'isInternationalPhone',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          return isInternationalPhone(value);
        },
        defaultMessage() {
          return '手机号格式不正确';
        },
      },
    });
  };
}
