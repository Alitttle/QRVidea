import { validate } from 'class-validator';
import { CreateUserChildrenDto, UpdateUserChildrenDto } from './user-children.dto';

describe.each([CreateUserChildrenDto, UpdateUserChildrenDto])('%p new password policy', Dto => {
  it.each(['Aa123456', 'Aa1' + 'x'.repeat(17), 'Aa1!中文xxxx'])('accepts a compliant password: %s', async password => {
    const dto = Object.assign(new Dto(), { password });
    expect((await validate(dto)).filter(error => error.property === 'password')).toEqual([]);
  });
  it.each(['Aa12345', 'Aa1' + 'x'.repeat(18), 'abcdefgh1', 'ABCDEFGH1', 'Abcdefgh', ''])('rejects a noncompliant password: %s', async password => {
    const dto = Object.assign(new Dto(), { password });
    expect((await validate(dto)).some(error => error.property === 'password')).toBe(true);
  });
});

it('requires a password on creation but keeps editing without a password compatible', async () => {
  expect((await validate(new CreateUserChildrenDto())).some(error => error.property === 'password')).toBe(true);
  expect((await validate(new UpdateUserChildrenDto())).some(error => error.property === 'password')).toBe(false);
});
