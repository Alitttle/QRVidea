'use strict';
// Run the existing behavior suite against an isolated, single-file console edition.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'qrvidea-console-'));
try {
  const entry = path.join(temp, 'index.js');
  fs.copyFileSync(path.join(root, 'artifacts/index.single.js'), entry);
  fs.writeFileSync(path.join(temp, 'package.json'), '{"type":"commonjs"}\n');
  const preload = path.join(temp, 'preload.cjs');
  fs.writeFileSync(preload,
    `require(${JSON.stringify(path.join(root, 'index.js'))});\n` +
    `require.cache[require.resolve(${JSON.stringify(path.join(root, 'index.js'))})].exports = require(${JSON.stringify(entry)});\n`);
  const result = spawnSync(process.execPath, ['--require', preload, '--test', path.join(root, 'test/transcoder.test.js'), path.join(root, 'test/pull.test.js'), path.join(root, 'test/presigned.test.js')], { stdio: 'inherit' });
  process.exitCode = result.status === null ? 1 : result.status;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
