import { validate } from 'class-validator';
import { generateResetPassword, isValidNewPassword } from './password-policy';
import { EmailRegisterDto, RegisterDto, ChangePasswordDto, TrialUpgradeDto } from './dto/auth.dto';
import { ChangeUserPasswordDto, SetPasswordDto } from '../user/dto/user.dto';

describe('new password policy', () => {
  it.each(['Aa123456', 'Aa1' + 'x'.repeat(17), 'Aa1!中文xxxx'])('accepts %s', password => {
    expect(isValidNewPassword(password)).toBe(true);
  });
  it.each(['Aa12345', 'Aa1' + 'x'.repeat(18), 'abcdefgh1', 'ABCDEFGH1', 'Abcdefgh', null, 12345678])('rejects %s', password => {
    expect(isValidNewPassword(password)).toBe(false);
  });
  it.each([EmailRegisterDto, RegisterDto, ChangePasswordDto, TrialUpgradeDto, ChangeUserPasswordDto, SetPasswordDto])('enforces the policy in %p', async Dto => {
    const dto = new Dto();
    dto.password = 'abcdefgh1';
    expect((await validate(dto)).some(e => e.property === 'password')).toBe(true);
    dto.password = 'Abcdefg1';
    expect((await validate(dto)).some(e => e.property === 'password')).toBe(false);
  });
  it('generates compliant, distinct reset passwords', () => {
    const passwords = Array.from({ length: 100 }, generateResetPassword);
    expect(passwords.every(isValidNewPassword)).toBe(true);
    expect(new Set(passwords).size).toBe(passwords.length);
  });
});
