import { resolveCuplayerRegisterUser } from './purchase-account';

describe('resolveCuplayerRegisterUser', () => {
  it('allows the main account to purchase', () => {
    expect(resolveCuplayerRegisterUser(null)).toBe(true);
    expect(resolveCuplayerRegisterUser(undefined)).toBe(true);
    expect(resolveCuplayerRegisterUser('')).toBe(true);
  });

  it('keeps child accounts blocked', () => {
    expect(resolveCuplayerRegisterUser('child-1')).toBe(false);
  });
});
