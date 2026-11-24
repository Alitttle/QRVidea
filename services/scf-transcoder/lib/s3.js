'use strict';
const { createHash, createHmac } = require('node:crypto');
const fs = require('node:fs');
const { pipeline } = require('node:stream/promises');
const { endpoint, request, limitBytes } = require('./http');
const { objectKey, segment } = require('./protocol');
const sha = (data) => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
const encode = (text) =>
  encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  );

// S3 SigV4, path-style, signed payload; no redirects and no SDK/runtime dependency.
function signedRequest({
  endpointUrl,
  region,
  accessKey,
  secretKey,
  bucket,
  key,
  method,
  hash,
  now = new Date(),
}) {
  const url = endpoint(endpointUrl);
  if (url.pathname !== '/') throw Error('S3 endpoint must have no path');
  segment(bucket);
  objectKey(key);
  const path = '/' + [bucket, ...key.split('/')].map(encode).join('/');
  url.pathname = path;
  const time = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = time.slice(0, 8),
    scope = `${day}/${region}/s3/aws4_request`;
  const headers = {
    host: url.host,
    'x-amz-content-sha256': hash,
    'x-amz-date': time,
  };
  const names = Object.keys(headers).sort();
  const canonicalHeaders = names.map((k) => `${k}:${headers[k]}\n`).join('');
  const canonicalRequest = `${method}\n${path}\n\n${canonicalHeaders}\n${names.join(';')}\n${hash}`;
  const signingKey = hmac(
    hmac(hmac(hmac('AWS4' + secretKey, day), region), 's3'),
    'aws4_request',
  );
  const sig = createHmac('sha256', signingKey)
    .update(`AWS4-HMAC-SHA256\n${time}\n${scope}\n${sha(canonicalRequest)}`)
    .digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${names.join(';')}, Signature=${sig}`;
  return { url, headers };
}
class S3 {
  constructor(config) {
    this.config = config;
  }
  sign(method, bucket, key, hash) {
    return signedRequest({ ...this.config, method, bucket, key, hash });
  }
  async download(bucket, key, target, maxBytes) {
    const { url, headers } = this.sign('GET', bucket, key, sha(''));
    const res = await request(url, { headers });
    if (Number(res.headers['content-length']) > maxBytes) {
      res.destroy();
      throw Error('FILE_TOO_LARGE');
    }
    await pipeline(
      res,
      limitBytes(maxBytes),
      fs.createWriteStream(target, { flags: 'wx' }),
    );
  }
  async upload(bucket, key, file, type) {
    const hasher = createHash('sha256');
    for await (const chunk of fs.createReadStream(file)) hasher.update(chunk);
    const { url, headers } = this.sign(
      'PUT',
      bucket,
      key,
      hasher.digest('hex'),
    );
    const res = await request(url, {
      method: 'PUT',
      headers: {
        ...headers,
        'content-type': type,
        'content-length': fs.statSync(file).size,
      },
      body: fs.createReadStream(file),
    });
    for await (const chunk of res) {
      /* drain acknowledgement */
    }
  }
}
module.exports = { S3, signedRequest };
