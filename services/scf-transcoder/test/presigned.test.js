'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { transferUrl, PresignedStorage } = require('../lib/presigned');
const { configuration } = require('../index');
const { Readable } = require('node:stream');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const config = configuration({ QRVIDEA_STORAGE_MODE: 'presigned', QRVIDEA_CALLBACK_BASE_URL: 'https://videa.qrveo.com', QRVIDEA_CALLBACK_SECRET: 'fixture-only-business-key-32-characters' });
test('presigned mode requires no storage keys and rejects foreign hosts or task paths', () => {
  assert.equal(config.accessKey, undefined);
  assert.equal(config.secretKey, undefined);
  assert.equal(config.storageMode, 'presigned');
  assert.equal(transferUrl('https://videa.qrveo.com/vod-upload/source?X-Amz-Signature=fixture', config, 'vod-upload', 'source').protocol, 'https:');
  for (const raw of ['https://other.com/vod-upload/source?X-Amz-Signature=x', 'http://videa.qrveo.com/vod-upload/source?X-Amz-Signature=x', 'https://videa.qrveo.com/vod-upload/other?X-Amz-Signature=x', 'https://videa.qrveo.com/vod-upload/source'])
    assert.throws(() => transferUrl(raw, config, 'vod-upload', 'source'), /INVALID_TRANSFER_URL/);
});
test('presigned streaming preserves exact PUT length and enforces download limits', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qrvidea-presign-'));
  const calls = [];
  const storage = new PresignedStorage(config, async (type, data) => {
    assert.equal(type, 'transfer'); calls.push(data);
    return { url: `https://videa.qrveo.com/${data.operation === 'download' ? 'vod-upload/source' : 'vod-mp4/' + data.key}?X-Amz-Signature=fixture` };
  }, async (_url, options) => {
    if (!options) { const res = Readable.from([Buffer.from('source')]); res.headers = {}; return res; }
    assert.equal(options.method, 'PUT');
    assert.equal(options.headers['content-length'], 6);
    let size = 0; for await (const chunk of options.body) size += chunk.length;
    assert.equal(size, 6);
    return Readable.from([]);
  });
  try {
    const source = path.join(dir, 'source');
    await storage.download('vod-upload', 'source', source, 6);
    await storage.upload('vod-mp4', 'output.mp4', source, 'video/mp4');
    assert.deepEqual(calls[1], { operation: 'upload', key: 'output.mp4', size: 6 });
    await assert.rejects(storage.download('vod-upload', 'source', path.join(dir, 'too-big'), 5), /FILE_TOO_LARGE/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
