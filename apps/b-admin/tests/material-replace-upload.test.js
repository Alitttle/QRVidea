import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const hooks = registerHooks({ resolve(name, context, next) {
  if (name === '@/tools/cos-client') return { url: 'data:text/javascript,' + encodeURIComponent('export const createCosClient = c => c; export const cosUploadFile = async (client, args) => {globalThis.__replaceTest.cloud.push({client,args}); args.onProgress(1)};'), shortCircuit: true };
  if (name === '@/components/upload-video/rustfs-upload') return next(new URL('../src/components/upload-video/rustfs-upload.ts', import.meta.url).href, context);
  return next(name, context);
} });
const { uploadMaterialReplacement } = await import('../src/tools/material-replace-upload.ts');
hooks.deregister();

const grant = { targetKey: 'owner/original.pdf', tempKey: 'owner/replace-tmp/file1/replacement.pdf', maxFileSize: 100,
  upload: { provider: 'rustfs', bucket: 'vod-material', dir: 'owner/replace-tmp/file1/', endpoint: 'https://storage.test', postPolicy: { url: 'https://storage.test/vod-material', fields: { policy: 'scoped-policy', 'x-amz-signature': 'signature' } } } };

test('private replacement uses the actual bounded POST uploader without cloud credentials', async () => {
  const original = globalThis.XMLHttpRequest;
  let body;
  globalThis.__replaceTest = { cloud: [] };
  globalThis.XMLHttpRequest = class {
    upload = {};
    open(method, url) { assert.equal(method, 'POST'); assert.equal(url, grant.upload.postPolicy.url); }
    send(form) { body = form; this.status = 204; queueMicrotask(() => this.onload()); }
  };
  try {
    const progress = [];
    await uploadMaterialReplacement(new File(['replacement bytes'], 'guía.pdf'), grant, p => progress.push(p));
    assert.equal(body.get('key'), grant.tempKey);
    assert.equal(body.get('policy'), 'scoped-policy');
    assert.equal([...body.keys()].at(-1), 'file');
    assert.equal(await body.get('file').text(), 'replacement bytes');
    assert.deepEqual(progress, [1]);
    assert.deepEqual(globalThis.__replaceTest.cloud, []);
  } finally { globalThis.XMLHttpRequest = original; }
});

test('storage refusal rejects so the dialog cannot run a successful finalization', async () => {
  const original = globalThis.XMLHttpRequest;
  globalThis.XMLHttpRequest = class { upload = {}; open() {} send() { this.status = 403; queueMicrotask(() => this.onload()); } };
  try { await assert.rejects(uploadMaterialReplacement(new File(['bytes'], 'a.pdf'), grant, () => {}), /HTTP 403/); }
  finally { globalThis.XMLHttpRequest = original; }
});

test('cloud replacement keeps its STS upload path and unchanged target key', async () => {
  globalThis.__replaceTest = { cloud: [] };
  const upload = { AccessKeyId: 'temporary-id', AccessKeySecret: 'temporary-secret', SecurityToken: 'session-token', bucket: 'cloud-123', region: 'region', endpoint: 'region', domain: 'cloud.test' };
  const progress = [];
  await uploadMaterialReplacement(new File(['bytes'], 'a.pdf'), { ...grant, upload }, p => progress.push(p));
  assert.equal(globalThis.__replaceTest.cloud.length, 1);
  assert.equal(globalThis.__replaceTest.cloud[0].args.key, grant.tempKey);
  assert.equal(globalThis.__replaceTest.cloud[0].client.securityToken, 'session-token');
  assert.deepEqual(progress, [1]);
});
