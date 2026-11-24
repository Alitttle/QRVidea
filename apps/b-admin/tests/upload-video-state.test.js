import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { watchEffect } from 'vue';

const root = fileURLToPath(new URL('../', import.meta.url));
const apiNames = ['getOssCredentialApi', 'uploadVideoApi', 'uploadVideoSuccessApi', 'uploadVideoFailApi', 'uploadHeartBeatApi', 'cancelUploadApi'];
const hooks = registerHooks({ resolve(name, context, next) {
  let contents;
  if (name === '@/apis/secure-video') contents = apiNames.map(key => 'export const ' + key + ' = (...args) => globalThis.__uploadTest.' + key + '(...args);').join('\n');
  else if (name === '@/components/upload-video/ali-upload') contents = 'export const isRustfsUploadCredential = () => true; export const createRustfsUploader = (...args) => globalThis.__uploadTest.createUploader(...args); export const createAliOssUploader = createRustfsUploader;';
  else if (name === '@polyv/polyv-ui/lib-admin') contents = 'export const Toast = { error() {} };';
  if (contents) return { url: 'data:text/javascript,' + encodeURIComponent(contents), shortCircuit: true };
  if (name.startsWith('@/')) return next(new URL('../src/' + name.slice(2) + '.ts', import.meta.url).href, context);
  return next(name, context);
} });
const { useUploadVideo } = await import('../src/components/upload-video/use-upload-video.ts');
hooks.deregister();
const defer = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve)); };

function fixture() {
  const uploaded = defer(), finalized = defer();
  const calls = { accepted: [], failed: [], selected: [], cancelled: [], starts: 0, pauses: 0 };
  let progress;
  globalThis.__uploadTest = {
    getOssCredentialApi: async () => ({ dir: 'grant/', provider: 'rustfs', endpoint: 'https://media.test', bucket: 'vod-upload' }),
    uploadVideoApi: async body => { calls.selected = body.videos; return body.videos.map((_, i) => 'video-' + i); },
    uploadVideoSuccessApi: body => { calls.accepted.push(body); return finalized.promise; },
    uploadVideoFailApi: async body => { calls.failed.push(body); throw Error('reporting unavailable'); },
    uploadHeartBeatApi: async () => {},
    cancelUploadApi: async body => { calls.cancelled.push(body); },
    createUploader: () => ({ start: callback => { calls.starts++; progress = callback; return uploaded.promise; }, pause() { calls.pauses++; }, resume() {}, cancel() {} })
  };
  const hook = useUploadVideo({ canUploadMore: true });
  return { hook, calls, uploaded, finalized, progress: value => progress(value),
    select: async (files = [new File(['test'], 'clip.mp4', { type: 'video/mp4' })]) => { await hook.handlerFile({ cataId: '1', categoryName: 'Default', files }); await settle(); },
    cleanup: () => hook.stopHeartbeat() };
}

test('sent bytes stay at 99% until storage and API both confirm, with reactive updates', async () => {
  const f = fixture(); const observed = [];
  const runner = watchEffect(() => observed.push([f.hook.totalProgress.value, f.hook.uploadStatus.value]), { flush: 'sync' });
  try {
    await f.select(); f.progress(1);
    assert.equal(f.hook.totalProgress.value, 99); assert.equal(f.hook.uploadStatus.value, 'uploading');
    f.uploaded.resolve({}); await settle();
    assert.equal(f.calls.accepted.length, 1); assert.equal(f.hook.totalProgress.value, 99);
    f.finalized.resolve(); await settle();
    assert.equal(f.hook.totalProgress.value, 100); assert.equal(f.hook.uploadStatus.value, 'done');
    assert.ok(observed.some(([n]) => n === 99)); assert.deepEqual(observed.at(-1), [100, 'done']);
  } finally { runner(); f.cleanup(); }
});

test('storage 403 never finalizes or displays completion even when failure reporting also fails', async () => {
  const f = fixture(); try {
    await f.select(); f.progress(1); f.uploaded.reject(Error('HTTP 403')); await settle();
    assert.equal(f.hook.uploadStatus.value, 'error'); assert.equal(f.hook.totalProgress.value, 99);
    assert.equal(f.calls.accepted.length, 0); assert.equal(f.calls.failed.length, 1);
  } finally { f.cleanup(); }
});

test('failed server finalization remains an error at 99%', async () => {
  const f = fixture(); try {
    await f.select(); f.progress(1); f.uploaded.resolve({}); await settle();
    f.finalized.reject(Error('quota exceeded')); await settle();
    assert.equal(f.hook.uploadStatus.value, 'error'); assert.equal(f.hook.totalProgress.value, 99);
    assert.equal(f.calls.failed.length, 1);
  } finally { f.cleanup(); }
});

test('mixed file selections keep the registered video ID paired with the actual video', async () => {
  const f = fixture(); try {
    await f.select([new File(['image'], 'image.png', { type: 'image/png' }), new File(['video'], 'correct.mp4', { type: 'video/mp4' })]);
    assert.equal(f.calls.selected.length, 1); assert.equal(f.hook.uploadFiles.value.length, 1);
    assert.equal(f.hook.uploadFiles.value[0].raw.name, 'correct.mp4');
    assert.equal(f.hook.uploadFiles.value[0].videoPoolId, 'video-0');
    f.uploaded.reject(Error('stop')); await settle();
  } finally { f.cleanup(); }
});

test('cancelling while credentials are pending never starts storage and releases the reservation', async () => {
  const f = fixture(), credential = defer();
  globalThis.__uploadTest.getOssCredentialApi = () => credential.promise;
  try {
    await f.select(); f.hook.cancel('video-0');
    credential.resolve({ dir: 'grant/', provider: 'rustfs' }); await settle();
    assert.equal(f.calls.starts, 0); assert.equal(f.calls.accepted.length, 0);
    assert.equal(f.hook.uploadStatus.value, 'cancelled');
    assert.deepEqual(f.calls.cancelled, [{ videoPoolIdList: ['video-0'] }]);
  } finally { f.cleanup(); }
});

test('pausing while credentials are pending reaches the uploader before it starts', async () => {
  const f = fixture(), credential = defer();
  globalThis.__uploadTest.getOssCredentialApi = () => credential.promise;
  try {
    await f.select(); f.hook.pause('video-0');
    credential.resolve({ dir: 'grant/', provider: 'rustfs' }); await settle();
    assert.equal(f.calls.pauses, 1); assert.equal(f.hook.uploadStatus.value, 'paused');
    f.hook.cancel('video-0'); f.uploaded.reject(Error('cancelled')); await settle();
    assert.equal(f.calls.failed.length, 0);
  } finally { f.cleanup(); }
});

test('cancellation before finalization cannot turn into completion', async () => {
  const f = fixture(); try {
    await f.select(); f.uploaded.resolve({}); f.hook.cancel('video-0'); await settle();
    assert.equal(f.calls.accepted.length, 0); assert.equal(f.hook.uploadStatus.value, 'cancelled');
  } finally { f.cleanup(); }
});

test('the progress component renders explicit failure state and both video callers supply it', () => {
  const component = readFileSync(root + 'src/components/base-components/cuplayer-progress.vue', 'utf8');
  assert.match(component, /progress_' \+ status/);
  for (const caller of ['upload-video', 'replace-video']) assert.match(readFileSync(root + `src/pages/secure-video/${caller}/index.vue`, 'utf8'), /:status="uploadStatus"/);
  for (const locale of ['es_ES','en_US','zh_CN','zh_TW','ja_JP','ko_KR']) {
    const messages = JSON.parse(readFileSync(root + `src/intl/locales/${locale}.json`, 'utf8')).video_upload;
    for (const key of ['progress_error','progress_paused','progress_cancelled']) assert.ok(messages[key]);
  }
});
