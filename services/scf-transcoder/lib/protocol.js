'use strict';
const { createHmac } = require('node:crypto');

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(value[k]))
        .join(',') +
      '}'
    );
  }
  if (
    value === undefined ||
    (typeof value === 'number' && !Number.isFinite(value))
  )
    throw Error('Invalid JSON');
  return JSON.stringify(value);
}
function signature(secret, timestamp, body) {
  return createHmac('sha256', secret)
    .update(`qrvidea-scf-v1\n${timestamp}\n${canonical(body)}`)
    .digest('hex');
}
function segment(value) {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 200 ||
    /[\\/\x00-\x1f]/.test(value) ||
    value === '.' ||
    value === '..'
  )
    throw Error('Invalid path segment');
  return value;
}
function objectKey(value) {
  if (typeof value !== 'string' || value.length > 1024)
    throw Error('Invalid object key');
  value.split('/').forEach(segment);
  return value;
}
function outputPrefix(job, executionId) {
  return [job.owner, job.videoId, 'scf', job.jobId, executionId]
    .map(segment)
    .join('/');
}
module.exports = { canonical, signature, segment, objectKey, outputPrefix };
