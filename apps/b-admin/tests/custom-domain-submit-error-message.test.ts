import assert from 'node:assert/strict';
import test from 'node:test';
import { customDomainSubmitErrorMessage } from '../src/utils/customDomainSubmitErrorMessage.ts';

test('customDomainSubmitErrorMessage maps stable code to i18n key', () => {
  const t = (key: string) =>
    key === 'custom_domain.eo_error.duplicate_name'
      ? 'Domain already in use'
      : key;
  const message = customDomainSubmitErrorMessage(
    { code: 'CUSTOM_DOMAIN_EO_DUPLICATE_NAME', message: '中文兜底' },
    t
  );
  assert.equal(message, 'Domain already in use');
});

test('customDomainSubmitErrorMessage falls back to server message', () => {
  const t = (key: string) => key;
  const message = customDomainSubmitErrorMessage(
    { code: 'UNKNOWN', message: 'server fallback' },
    t
  );
  assert.equal(message, 'server fallback');
});
