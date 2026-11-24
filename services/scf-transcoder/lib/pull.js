'use strict';
const { randomUUID } = require('node:crypto');
const { json } = require('./http');
const { signature } = require('./protocol');

async function pull(config, request = json) {
  // One reservation per invocation. Reuse its identity after a lost HTTP response.
  const body = { type: 'pull', requestId: randomUUID() };
  const url = new URL('/backend-api/vod/encoder/scf-pull', config.callbackUrl).href;
  for (let attempt = 0; attempt < 2; attempt++) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    let result;
    try {
      result = await request(url, body, {
        'x-qrvidea-timestamp': timestamp,
        'x-qrvidea-signature': signature(config.callbackSecret, timestamp, body),
      });
    } catch {
      if (attempt === 0) continue;
      throw Error('SCF_PULL_UNAVAILABLE');
    }
    if (result?.status === 'idle') return null;
    if (result?.status !== 'task' || !result.event ||
        ![result.event.jobId, result.event.dispatchId].every(id => typeof id === 'string' && /^[\w-]{1,100}$/.test(id)))
      throw Error('INVALID_PULL_RESPONSE');
    return { jobId: result.event.jobId, dispatchId: result.event.dispatchId };
  }
}
module.exports = { pull };
