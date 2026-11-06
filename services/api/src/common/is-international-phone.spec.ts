import {
  isInternationalPhone,
  normalizeInternationalPhone,
} from './is-international-phone';

describe('isInternationalPhone', () => {
  it('accepts CN 11-digit mobile numbers', () => {
    expect(isInternationalPhone('13800138000')).toBe(true);
  });

  it('accepts Mexico 10-digit numbers and +52', () => {
    expect(isInternationalPhone('5512345678')).toBe(true);
    expect(isInternationalPhone('+52 55 1234 5678')).toBe(true);
    expect(isInternationalPhone('+525512345678')).toBe(true);
  });

  it('rejects CN-only 11-digit rule leftovers that are too short or start with 0', () => {
    expect(isInternationalPhone('123456')).toBe(false);
    expect(isInternationalPhone('0123456789')).toBe(false);
    expect(isInternationalPhone('abc')).toBe(false);
    expect(isInternationalPhone('')).toBe(false);
  });

  it('normalizes spaces and dashes', () => {
    expect(normalizeInternationalPhone('+52-55-1234-5678')).toBe(
      '+525512345678',
    );
    expect(isInternationalPhone('+52-55-1234-5678')).toBe(true);
  });
});
