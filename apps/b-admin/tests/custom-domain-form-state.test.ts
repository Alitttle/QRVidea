import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canProceedCustomDomainForm,
  hasCustomDomainFormChanges,
  resolveUploadStateFromCurrent
} from '../src/utils/customDomainFormState.ts';

const baseCurrent = {
  id: '1',
  aliasName: 'live.example.com',
  targetName: 'watch.52player.net',
  status: 'pending_cname' as const,
  certType: 'platform' as const,
  cnameRecordType: 'CNAME',
  cnameHostRecord: 'live',
  cnameTarget: 'watch.52player.net',
  updatedAt: '2026-06-17T00:00:00.000Z'
};

test('canProceed requires both cert uploads for custom cert', () => {
  const form = {
    aliasName: 'live.example.com',
    certType: 'custom' as const,
    certificatePem: '',
    privateKeyPem: ''
  };
  assert.equal(
    canProceedCustomDomainForm(
      form,
      { certReady: false, keyReady: false },
      true
    ),
    false
  );
  assert.equal(
    canProceedCustomDomainForm(
      form,
      { certReady: true, keyReady: false },
      true
    ),
    false
  );
  assert.equal(
    canProceedCustomDomainForm(form, { certReady: true, keyReady: true }, true),
    true
  );
});

test('canProceed allows platform cert without uploads', () => {
  assert.equal(
    canProceedCustomDomainForm(
      {
        aliasName: 'live.example.com',
        certType: 'platform',
        certificatePem: '',
        privateKeyPem: ''
      },
      { certReady: false, keyReady: false },
      true
    ),
    true
  );
});

test('hasCustomDomainFormChanges detects alias and cert type changes', () => {
  const form = {
    aliasName: 'video.example.com',
    certType: 'platform' as const,
    certificatePem: '',
    privateKeyPem: ''
  };
  assert.equal(hasCustomDomainFormChanges(form, baseCurrent), true);

  assert.equal(
    hasCustomDomainFormChanges(
      {
        aliasName: 'live.example.com',
        certType: 'custom',
        certificatePem: '',
        privateKeyPem: ''
      },
      baseCurrent
    ),
    true
  );

  assert.equal(
    hasCustomDomainFormChanges(
      {
        aliasName: 'live.example.com',
        certType: 'platform',
        certificatePem: '',
        privateKeyPem: ''
      },
      baseCurrent
    ),
    false
  );
});

test('resolveUploadStateFromCurrent marks custom cert as ready on server', () => {
  assert.deepEqual(
    resolveUploadStateFromCurrent({ ...baseCurrent, certType: 'custom' }, true),
    { certReady: true, keyReady: true }
  );
  assert.deepEqual(resolveUploadStateFromCurrent(baseCurrent, true), {
    certReady: false,
    keyReady: false
  });
});
