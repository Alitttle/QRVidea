import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveCnameCheckHintKey,
  resolveCnameCheckHintTone
} from '../src/utils/resolveCnameCheckHint.ts';

test('resolveCnameCheckHintKey maps CheckCnameStatus values', () => {
  assert.equal(
    resolveCnameCheckHintKey('active'),
    'custom_domain.cname_status_active'
  );
  assert.equal(
    resolveCnameCheckHintKey('moved'),
    'custom_domain.cname_status_moved'
  );
  assert.equal(
    resolveCnameCheckHintKey('invalid'),
    'custom_domain.cname_status_invalid'
  );
  assert.equal(resolveCnameCheckHintKey(null), null);
  assert.equal(
    resolveCnameCheckHintKey('unexpected'),
    'custom_domain.cname_status_unknown'
  );
});

test('resolveCnameCheckHintTone maps CheckCnameStatus values', () => {
  assert.equal(resolveCnameCheckHintTone('active'), 'success');
  assert.equal(resolveCnameCheckHintTone('moved'), 'warning');
  assert.equal(resolveCnameCheckHintTone('invalid'), 'error');
  assert.equal(resolveCnameCheckHintTone(undefined), 'info');
});
