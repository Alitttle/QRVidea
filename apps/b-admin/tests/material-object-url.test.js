import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === 'cos-js-sdk-v5') {
      return { url: 'data:text/javascript,export default class COS {}', shortCircuit: true };
    }
    return next(name, context);
  }
});
const { buildCosPublicUrl } = await import('../src/tools/cos-client.ts');
hooks.deregister();

test('private material addresses preserve Unicode and literal percent, hash and question marks', () => {
  const key = 'owner/uploadmaterial/guía 中文 100% #1?.pdf';
  const credential = { provider: 'rustfs', endpoint: 'https://storage.test/', bucket: 'vod-material' };
  const url = new URL(buildCosPublicUrl(credential, key));
  assert.equal(url.pathname, '/vod-material/' + key.split('/').map(encodeURIComponent).join('/'));
  assert.equal(url.hash, '');
  assert.equal(url.search, '');
  assert.match(buildCosPublicUrl(credential, 'owner/literal%2F.pdf'), /literal%252F\.pdf$/);
});

test('cloud material addresses retain the configured CDN', () => {
  assert.equal(buildCosPublicUrl({ domain: 'cdn.example.test/' }, 'owner/a.pdf'), 'https://cdn.example.test/owner/a.pdf');
});
