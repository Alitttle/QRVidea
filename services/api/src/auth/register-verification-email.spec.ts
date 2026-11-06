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
