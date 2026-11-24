/**
 * Vod player must not call kingswayvideo.com statistical-data / qos APIs.
 *
 * Run: node --test --test-timeout=10000 tests/data-report-disable.test.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = process.cwd();
const optionsFile = path.join(root, 'packages/vod/src/core/options.ts');
const coreFile = path.join(root, 'packages/vod/src/core/vod-player-core.ts');
const dataReportFile = path.join(
  root,
  'packages/vod/src/plugins/data-report/data-report.ts'
);
const qosFile = path.join(root, 'packages/utils/js/qos.ts');

test('vod player options expose disableDataReport defaulting to true', () => {
  const options = fs.readFileSync(optionsFile, 'utf8');
  assert.match(options, /disableDataReport\?:\s*boolean/);
  assert.match(options, /disableDataReport:\s*true/);
});

test('vod player skips DataReportPlugin when disableDataReport is enabled', () => {
  const core = fs.readFileSync(coreFile, 'utf8');
  assert.match(
    core,
    /if\s*\(this\.playerOptions\?\.disableDataReport\)\s*\{\s*delete this\.plugins\[DataReportPlugin\.name\]/
  );
});

test('data-report plugin does not POST statistical-data', () => {
  const source = fs.readFileSync(dataReportFile, 'utf8');
  assert.doesNotMatch(source, /statistical-data/);
  assert.doesNotMatch(source, /request\.post/);
  assert.doesNotMatch(source, /VITE_API_DOMAIN/);
  assert.doesNotMatch(source, /kingswayvideo\.com/);
});

test('qos helper does not request rtas.kingswayvideo.com', () => {
  const source = fs.readFileSync(qosFile, 'utf8');
  assert.doesNotMatch(source, /rtas\.kingswayvideo\.com/);
  assert.doesNotMatch(source, /request\.(get|post)/);
  assert.match(source, /no-op|\/\/ no-op/i);
});

test('player API domain follows build/runtime configuration without a vendor fallback', () => {
  const session = fs.readFileSync(path.join(root, 'packages/vod/src/core/session.ts'), 'utf8');
  assert.match(session, /import\.meta\.env\.VITE_API_DOMAIN/);
  assert.match(session, /typeof options\?\.apiDomain === 'string'/);
  assert.match(session, /domain = options\.apiDomain/);
  assert.doesNotMatch(session, /(?:pre-api|api)\.kingswayvideo\.com/);
});
