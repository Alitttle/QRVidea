'use strict';
const fs = require('node:fs');
const { pipeline } = require('node:stream/promises');
const { request, limitBytes } = require('./http');

function transferUrl(raw, config, bucket, key) {
  let url;
  try { url = new URL(raw); } catch { throw Error('INVALID_TRANSFER_URL'); }
  const base = new URL(config.callbackUrl);
  if (url.protocol !== 'https:' || url.origin !== base.origin || url.username || url.password || url.hash ||
      decodeURIComponent(url.pathname) !== '/' + bucket + '/' + key || !url.searchParams.has('X-Amz-Signature'))
    throw Error('INVALID_TRANSFER_URL');
  return url;
}
class PresignedStorage {
  constructor(config, callback, send = request) {
    this.config = config; this.callback = callback; this.send = send;
  }
  async download(bucket, key, target, maxBytes) {
    const result = await this.callback('transfer', { operation: 'download' });
    const url = transferUrl(result.url, this.config, bucket, key);
    const res = await this.send(url);
    if (Number(res.headers['content-length']) > maxBytes) { res.destroy(); throw Error('FILE_TOO_LARGE'); }
    await pipeline(res, limitBytes(maxBytes), fs.createWriteStream(target, { flags: 'wx' }));
  }
  async upload(bucket, key, file, type) {
    const size = fs.statSync(file).size;
    const result = await this.callback('transfer', { operation: 'upload', key, size });
    const url = transferUrl(result.url, this.config, bucket, key);
    const res = await this.send(url, { method: 'PUT', headers: { 'content-length': size, 'content-type': type }, body: fs.createReadStream(file) });
    for await (const chunk of res) { /* drain acknowledgement */ }
  }
}
module.exports = { PresignedStorage, transferUrl };
