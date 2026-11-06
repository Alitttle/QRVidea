import { addPackagetypeValidity } from './packagetype-validity';

describe('addPackagetypeValidity', () => {
  const base = new Date('2026-07-29T02:05:39.750Z');

  it('adds years when datetype is 3', () => {
    const expiry = addPackagetypeValidity(base, {
      addvalidity: 5,
      datetype: 3,
    });
    expect(expiry.toISOString()).toBe('2031-07-29T02:05:39.750Z');
  });

  it('adds months when datetype is 2', () => {
    const expiry = addPackagetypeValidity(base, {
      addvalidity: 1,
      datetype: 2,
    });
    expect(expiry.toISOString()).toBe('2026-08-29T02:05:39.750Z');
  });

  it('adds days when datetype is 1', () => {
    const expiry = addPackagetypeValidity(base, {
      addvalidity: 30,
      datetype: 1,
    });
    expect(expiry.toISOString()).toBe('2026-08-28T02:05:39.750Z');
  });

  it('adds 7 days for cuplayer-aligned free package', () => {
    const expiry = addPackagetypeValidity(base, {
      addvalidity: 7,
      datetype: 1,
    });
    expect(expiry.toISOString()).toBe('2026-08-05T02:05:39.750Z');
  });

  it('falls back to 1 year when addvalidity is missing', () => {
    const expiry = addPackagetypeValidity(base, {
      addvalidity: 0,
      datetype: 3,
    });
    expect(expiry.toISOString()).toBe('2027-07-29T02:05:39.750Z');
  });
});
