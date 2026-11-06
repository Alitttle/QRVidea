/**
 * Ticket 23438 D1b — pure decision contract for when get-cookie must mint.
 * Coding should mirror this in AuthService.redirectToOldUrl (and may extract
 * shouldMintNewOvpSession into a util). This file stays green as the oracle.
 */
export function shouldMintNewOvpSession(input: {
  sessionId?: string | null;
  sessionExists: boolean;
  forceRefresh?: boolean | string | number | null;
  manageTokenEmail?: string | null;
  sessionEmail?: string | null;
}): boolean {
  const force =
    input.forceRefresh === true ||
    input.forceRefresh === 1 ||
    input.forceRefresh === '1';
  if (force) {
    return true;
  }
  if (!input.sessionId || !input.sessionExists) {
    return true;
  }
  if (
    input.manageTokenEmail &&
    input.sessionEmail &&
    input.manageTokenEmail !== input.sessionEmail
  ) {
    return true;
  }
  return false;
}

describe('shouldMintNewOvpSession (23438 D1b oracle)', () => {
  it('mints when sessionId cleared', () => {
    expect(
      shouldMintNewOvpSession({
        sessionId: undefined,
        sessionExists: true,
        manageTokenEmail: 'a@x.com',
        sessionEmail: 'polyv-default-u@polyv.net',
      }),
    ).toBe(true);
  });

  it('mints when Redis session missing', () => {
    expect(
      shouldMintNewOvpSession({
        sessionId: 'sid',
        sessionExists: false,
      }),
    ).toBe(true);
  });

  it('mints when forceRefresh=1', () => {
    expect(
      shouldMintNewOvpSession({
        sessionId: 'sid',
        sessionExists: true,
        forceRefresh: '1',
        manageTokenEmail: 'a@x.com',
        sessionEmail: 'a@x.com',
      }),
    ).toBe(true);
  });

  it('mints when manage-token email ≠ session email', () => {
    expect(
      shouldMintNewOvpSession({
        sessionId: 'sid',
        sessionExists: true,
        manageTokenEmail: 'buyer@example.com',
        sessionEmail: 'polyv-default-g2f5341d3f@polyv.net',
      }),
    ).toBe(true);
  });

  it('reuses when session exists and emails match', () => {
    expect(
      shouldMintNewOvpSession({
        sessionId: 'sid',
        sessionExists: true,
        manageTokenEmail: 'buyer@example.com',
        sessionEmail: 'buyer@example.com',
      }),
    ).toBe(false);
  });
});
