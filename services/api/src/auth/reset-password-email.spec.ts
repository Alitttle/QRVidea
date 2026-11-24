import {
  buildResetPasswordEmail,
  normalizeResetPasswordEmailLocale,
  RESET_PASSWORD_BRAND_NAME,
} from './reset-password-email';

describe('reset-password-email', () => {
  it('normalizes cuplayer admin locale codes', () => {
    expect(normalizeResetPasswordEmailLocale('es_ES')).toBe('es_ES');
    expect(normalizeResetPasswordEmailLocale('zh-TW')).toBe('zh_TW');
    expect(normalizeResetPasswordEmailLocale('en')).toBe('en_US');
    expect(normalizeResetPasswordEmailLocale(undefined)).toBe('es_ES');
  });

  it('builds Spanish email with QRVidea branding', () => {
    const { subject, html } = buildResetPasswordEmail({
      name: 'Ana',
      url: 'https://admin.example.com/#/reset-password?user=a%40b.com',
      locale: 'es_ES',
    });

    expect(subject).toContain(RESET_PASSWORD_BRAND_NAME);
    expect(html).toContain('QRVidea');
    expect(html).not.toContain('酷播');
    expect(html).toContain('Ana');
    expect(html).toContain('https://admin.example.com/#/reset-password?user=a%40b.com');
  });

  it('escapes html in recipient name', () => {
    const { html } = buildResetPasswordEmail({
      name: '<script>alert(1)</script>',
      url: 'https://example.com',
      locale: 'en_US',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
