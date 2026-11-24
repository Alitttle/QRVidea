import { buildRegisterVerificationEmail } from './register-verification-email';
import { RESET_PASSWORD_BRAND_NAME } from './reset-password-email';

describe('register-verification-email', () => {
  it('builds English verification email when UI locale is en_US', () => {
    const { subject, html, locale } = buildRegisterVerificationEmail({
      code: '5678',
      locale: 'en_US',
    });

    expect(locale).toBe('en_US');
    expect(subject).toContain('registration code');
    expect(html).toContain('5678');
    expect(html).not.toContain('Código de verificación');
    expect(html).not.toContain('验证码');
  });
});

describe('QRVidea email identity', () => {
  it.each(['es_ES', 'en_US', 'zh_CN', 'zh_TW', 'ja_JP', 'ko_KR'])('keeps the current brand throughout %s', locale => {
    const {subject, html} = buildRegisterVerificationEmail({ code: '123456', locale });
    expect(subject).toContain('QRVidea');
    expect(html).toContain('QRVidea');
    expect(html).not.toMatch(/QRVeo|QR Videa/);
  });
});
