import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
const hooks = registerHooks({ resolve(name, context, next) {
  if (name === '@/request') return { url: 'data:text/javascript,' + encodeURIComponent('export const request = {get: async () => globalThis.__trialResponse};'), shortCircuit: true };
  return next(name, context);
} });
const { getTrialStatusApi } = await import('../src/apis/trial.ts'); hooks.deregister();
const state = { startedAt: null, expiresAt: null, expired: false, limits: { fileBytes: 104857600, storageBytes: 524288000, videoSeconds: 180 } };
test('upload limits accept direct and wrapped trial status, including a non-trial account', async () => {
  for (const value of [state, { data: state }]) { globalThis.__trialResponse = value; assert.deepEqual(await getTrialStatusApi(), state); }
  for (const value of [null, { data: null }]) { globalThis.__trialResponse = value; assert.equal(await getTrialStatusApi(), null); }
});
test('unavailable or malformed trial status keeps the page on its neutral limit message', async () => {
  for (const value of [undefined, {}, { limits: { fileBytes: 0, storageBytes: 1, videoSeconds: 180 } }, { data: { limits: {} } }]) {
    globalThis.__trialResponse = value; await assert.rejects(getTrialStatusApi(), /Invalid trial/);
  }
});
