import {
  HealthRuleEngine,
  HealthRuleSeverity,
  HealthSignalInput,
} from './health-rule.engine';

describe('HealthRuleEngine', () => {
  let engine: HealthRuleEngine;

  beforeEach(() => {
    engine = new HealthRuleEngine();
  });

  const buildInput = (
    patch: Partial<HealthSignalInput> = {},
  ): HealthSignalInput => ({
    storageUsagePercent: 0,
    daysUntilExpire: null,
    isExpired: false,
    tempConvertFailed: false,
    ...patch,
  });

  it('marks good when capacity is 70% or lower and no other issues', () => {
    const result = engine.evaluate(buildInput({ storageUsagePercent: 70 }));

    expect(result.level).toBe(HealthRuleSeverity.GOOD);
    expect(result.triggeredRules).toHaveLength(0);
  });

  it('marks warn when capacity is between 70% and 90% (exclusive upper)', () => {
    const result = engine.evaluate(buildInput({ storageUsagePercent: 85 }));

    expect(result.level).toBe(HealthRuleSeverity.WARN);
    expect(result.triggeredRules).toContain('storage-warn');
  });

  it('marks bad when capacity is above 90%', () => {
    const result = engine.evaluate(buildInput({ storageUsagePercent: 90.01 }));

    expect(result.level).toBe(HealthRuleSeverity.BAD);
    expect(result.triggeredRules).toContain('storage-bad');
  });

  it('marks bad when flow or package is expired', () => {
    const result = engine.evaluate(buildInput({ isExpired: true }));

    expect(result.level).toBe(HealthRuleSeverity.BAD);
    expect(result.triggeredRules).toContain('expired-bad');
  });

  it('marks warn when expiry is within 15 days', () => {
    const result = engine.evaluate(buildInput({ daysUntilExpire: 15 }));

    expect(result.level).toBe(HealthRuleSeverity.WARN);
    expect(result.triggeredRules).toContain('expire-soon-warn');
  });

  it('marks good when expiry is more than 15 days away', () => {
    const result = engine.evaluate(buildInput({ daysUntilExpire: 16 }));

    expect(result.level).toBe(HealthRuleSeverity.GOOD);
    expect(result.triggeredRules).toHaveLength(0);
  });

  it('marks bad when temporary material conversion fails', () => {
    const result = engine.evaluate(buildInput({ tempConvertFailed: true }));

    expect(result.level).toBe(HealthRuleSeverity.BAD);
    expect(result.triggeredRules).toContain('temp-convert-fail-bad');
  });

  it('prefers bad over warn when multiple rules trigger', () => {
    const result = engine.evaluate(
      buildInput({
        storageUsagePercent: 85,
        tempConvertFailed: true,
      }),
    );

    expect(result.level).toBe(HealthRuleSeverity.BAD);
    expect(result.triggeredRules).toContain('storage-warn');
    expect(result.triggeredRules).toContain('temp-convert-fail-bad');
  });
});
