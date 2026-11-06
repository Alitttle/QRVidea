import {
  DEFAULT_PLAYER_DOMAIN_LIMIT,
  resolvePlayerDomainLimit,
} from './player-domain-limit';

describe('resolvePlayerDomainLimit', () => {
  it('uses configured munber when positive', () => {
    expect(resolvePlayerDomainLimit(10)).toBe(10);
  });

  it('falls back to 5 when quota item is missing', () => {
    expect(resolvePlayerDomainLimit(null)).toBe(DEFAULT_PLAYER_DOMAIN_LIMIT);
    expect(resolvePlayerDomainLimit(undefined)).toBe(
      DEFAULT_PLAYER_DOMAIN_LIMIT,
    );
    expect(resolvePlayerDomainLimit(0)).toBe(DEFAULT_PLAYER_DOMAIN_LIMIT);
  });
});
