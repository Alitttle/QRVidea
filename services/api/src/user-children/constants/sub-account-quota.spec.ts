import {
  getSubAccountMaxByPackageTypeId,
  isKnownCuplayerPackageTypeId,
} from './sub-account-quota';

describe('sub-account-quota', () => {
  it('maps known packages', () => {
    expect(getSubAccountMaxByPackageTypeId(49)).toBe(1);
    expect(getSubAccountMaxByPackageTypeId(117)).toBe(2);
    expect(getSubAccountMaxByPackageTypeId(123)).toBe(6);
    expect(getSubAccountMaxByPackageTypeId(124)).toBe(10);
    expect(getSubAccountMaxByPackageTypeId(125)).toBe(20);
    expect(getSubAccountMaxByPackageTypeId(118)).toBe(30);
  });

  it('falls back to 30 for unknown / null', () => {
    expect(getSubAccountMaxByPackageTypeId(null)).toBe(30);
    expect(getSubAccountMaxByPackageTypeId(undefined)).toBe(30);
    expect(getSubAccountMaxByPackageTypeId(999)).toBe(30);
  });

  it('detects known package ids', () => {
    expect(isKnownCuplayerPackageTypeId(49)).toBe(true);
    expect(isKnownCuplayerPackageTypeId(999)).toBe(false);
  });
});
