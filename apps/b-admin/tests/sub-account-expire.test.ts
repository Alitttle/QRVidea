import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toExpireDateValue } from '../src/utils/sub-account-expire.ts';

describe('toExpireDateValue', () => {
  it('returns empty for empty input', () => {
    assert.equal(toExpireDateValue(''), '');
    assert.equal(toExpireDateValue(null), '');
    assert.equal(toExpireDateValue(undefined), '');
  });

  it('keeps YYYY-MM-DD strings', () => {
    assert.equal(toExpireDateValue('2099-01-01'), '2099-01-01');
  });

  it('strips time suffix from datetime strings', () => {
    assert.equal(toExpireDateValue('2099-01-01 00:00:00'), '2099-01-01');
    assert.equal(toExpireDateValue('2099-01-01T00:00:00.000Z'), '2099-01-01');
  });

  it('formats Date to local YYYY-MM-DD', () => {
    assert.equal(toExpireDateValue(new Date(2099, 0, 1)), '2099-01-01');
  });
});
