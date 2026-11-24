'use strict';
const https = require('node:https');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');

function endpoint(raw) {
  const url = new URL(raw);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error('A credential-free HTTPS endpoint is required');
  return url;
}
function request(
  url,
  { method = 'GET', headers = {}, body, timeout = 60000 } = {},
) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method, headers }, (res) => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        reject(Error(`HTTP_${res.statusCode}`)); // Never include URL, response body or signed headers in errors.
      } else resolve(res);
    });
    req.setTimeout(timeout, () => req.destroy(Error('HTTP_TIMEOUT')));
    req.once('error', reject);
    if (body && typeof body.pipe === 'function')
      pipeline(body, req).catch(reject);
    else req.end(body);
  });
}
async function json(url, data, headers) {
  const body = Buffer.from(JSON.stringify(data));
  const res = await request(url, {
    method: 'POST',
    body,
    headers: {
      ...headers,
      'content-type': 'application/json',
      'content-length': body.length,
    },
    timeout: 20000,
  });
  const chunks = [];
  let size = 0;
  for await (const chunk of res) {
    size += chunk.length;
    if (size > 128 * 1024) {
      res.destroy();
      throw Error('RESPONSE_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
function limitBytes(max) {
  let size = 0;
  return new Transform({
    transform(chunk, encoding, callback) {
      size += chunk.length;
      callback(size > max ? Error('FILE_TOO_LARGE') : null, chunk);
    },
  });
}
module.exports = { endpoint, request, json, limitBytes };
