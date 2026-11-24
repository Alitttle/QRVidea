'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pull } = require('../lib/pull');
const { signature } = require('../lib/protocol');
const { createHandler } = require('../index');
const config = { callbackUrl: 'https://example.com/backend-api/vod/encoder/scf-callback', callbackSecret: 'fixture-business-secret-32-characters' };
test('pull is authenticated and an idle timer performs no FFmpeg work', async () => {
  let calls = 0;
  const handler = createHandler({ env: {
    QRVIDEA_CALLBACK_BASE_URL: 'https://example.com', QRVIDEA_CALLBACK_SECRET: config.callbackSecret,
    QRVIDEA_S3_ENDPOINT: 'https://example.com', QRVIDEA_S3_ACCESS_KEY: 'fixture', QRVIDEA_S3_SECRET_KEY: 'fixture',
    QRVIDEA_S3_INPUT_BUCKET: 'upload', QRVIDEA_S3_OUTPUT_BUCKET: 'mp4',
  }, run: () => assert.fail('idle must not start FFmpeg'), json: async (url, body, headers) => {
    calls++;
    assert.equal(url, 'https://example.com/backend-api/vod/encoder/scf-pull');
    assert.equal(headers['x-qrvidea-signature'], signature(config.callbackSecret, headers['x-qrvidea-timestamp'], body));
    return { status: 'idle' };
  }});
  assert.deepEqual(await handler({ Type: 'Timer' }), { status: 'idle' });
  assert.equal(calls, 1);
});
test('a lost pull response retries the same reservation identity', async () => {
  const bodies = [];
  const event = await pull(config, async (_url, body) => {
    bodies.push({ ...body });
    if (bodies.length === 1) throw Error('lost response');
    return { status: 'task', event: { jobId: 'job', dispatchId: 'dispatch' } };
  });
  assert.deepEqual(bodies[0], bodies[1]);
  assert.deepEqual(event, { jobId: 'job', dispatchId: 'dispatch' });
});
test('pull rejects malformed responses and hides network details', async () => {
  await assert.rejects(pull(config, async () => ({ status: 'task', event: { jobId: '../bad' } })), /INVALID_PULL_RESPONSE/);
  await assert.rejects(pull(config, async () => { throw Error('sensitive network detail'); }), /SCF_PULL_UNAVAILABLE/);
});
test('a timer task delegates to the existing claim fence before encoding', async () => {
  let claimed = false;
  const handler = createHandler({ env: {
    QRVIDEA_CALLBACK_BASE_URL: 'https://example.com', QRVIDEA_CALLBACK_SECRET: config.callbackSecret,
    QRVIDEA_S3_ENDPOINT: 'https://example.com', QRVIDEA_S3_ACCESS_KEY: 'fixture', QRVIDEA_S3_SECRET_KEY: 'fixture',
    QRVIDEA_S3_INPUT_BUCKET: 'upload', QRVIDEA_S3_OUTPUT_BUCKET: 'mp4',
  }, json: async () => ({ status: 'task', event: { jobId: 'job', dispatchId: 'dispatch' } }),
  callback: async body => {
    assert.equal(body.type, 'claim');
    assert.equal(body.jobId, 'job');
    assert.equal(body.dispatchId, 'dispatch');
    claimed = true;
    return { status: 'busy' };
  }, run: () => assert.fail('duplicate task must not encode') });
  assert.deepEqual(await handler({ Type: 'Timer' }), { jobId: 'job', status: 'busy' });
  assert.equal(claimed, true);
});
