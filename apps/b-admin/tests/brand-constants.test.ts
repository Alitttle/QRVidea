/**
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/brand-constants.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

const hooks = registerHooks({ resolve(name, context, next) {
  if (name === '@/utils/vod-private-runtime') return { url: 'data:text/javascript,export const resolveOfficialSiteUrl = value => value;', shortCircuit: true };
  return next(name, context);
} });
const {
  BRAND_FOOTER_TEXT,
  BRAND_LOGO_URL,
  BRAND_NAME
} = await import('../src/constants/brand.ts');
hooks.deregister();

test('brand constants expose QRVidea identity', () => {
  assert.equal(BRAND_NAME, 'QRVidea');
  assert.equal(BRAND_LOGO_URL, '/images/qrvidea.svg');
  assert.equal(BRAND_FOOTER_TEXT, 'Tecnología de QRVidea');
});
