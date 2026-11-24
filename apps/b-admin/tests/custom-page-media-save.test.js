import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

const hooks = registerHooks({ resolve(name, context, next) {
  const modules = {
    '@/apis/material': 'export const getMaterialCredentialApi = async () => globalThis.__pageMedia.credential;',
    '@/utils/utils': 'export const md5 = () => "fixture-hash";',
    '@/tools/cos-client': 'export const buildCosPublicUrl = (_c,k) => "https://storage.test/"+k; export const createCosClient = () => ({}); export const cosPutObject = async () => {globalThis.__pageMedia.cloud++}; export const cosUploadFile = cosPutObject;',
    '@/tools/material-upload-credential': 'export const isRustfsMaterialUploadCredential = c => c.provider === "rustfs";',
    '@/components/upload-video/rustfs-upload': 'export const createRustfsUploader = file => ({start: async () => {globalThis.__pageMedia.uploads.push(await file.text())}});',
    '@/request': 'export const request = {post: async (path,body) => {globalThis.__pageMedia.requests.push({path,body}); if(globalThis.__pageMedia.denied)throw Error("Expired grant"); return {text:body.text.replaceAll("https://watch.test/backend-api/media/stream/ticket/file.png","https://storage.test/vod-material/owner/file.png")}}};'
  };
  if (modules[name]) return { url: 'data:text/javascript,' + encodeURIComponent(modules[name]), shortCircuit: true };
  return next(name, context);
} });
const { uploadDraftToOss, uploadDraftPreviewToOss, uploadPublishedHtmlToOss } = await import('../src/pages/custom-page/tools/custom-page-oss.ts');
hooks.deregister();
const ticket = 'https://watch.test/backend-api/media/stream/ticket/file.png';
const stable = 'https://storage.test/vod-material/owner/file.png';
const fixture = provider => globalThis.__pageMedia = { credential: { provider, dir: 'owner/' }, requests: [], uploads: [], cloud: 0 };

test('draft JSON, preview HTML and published HTML persist stable owned references', async () => {
  const state = fixture('rustfs');
  await uploadDraftToOss('p1', JSON.stringify({ src: ticket }), '');
  await uploadDraftPreviewToOss('p1', `<img src="${ticket}">`);
  await uploadPublishedHtmlToOss('p1', `<img src="${ticket}">`);
  assert.deepEqual(state.uploads, [JSON.stringify({ src: stable }), `<img src="${stable}">`, `<img src="${stable}">`]);
  assert.equal(state.requests.length, 3);
  assert.ok(state.requests.every(r => r.path === '/media/restore-urls'));
});
test('an expired or foreign grant prevents writing a broken page', async () => {
  const state = fixture('rustfs'); state.denied = true;
  await assert.rejects(uploadPublishedHtmlToOss('p1', ticket), /Expired grant/);
  assert.equal(state.uploads.length, 0);
});
test('cloud uploads retain their existing storage path', async () => {
  const state = fixture('cos'); await uploadPublishedHtmlToOss('p1', 'cloud html');
  assert.equal(state.requests.length, 0); assert.equal(state.cloud, 1);
});
