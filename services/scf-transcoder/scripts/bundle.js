'use strict';
// The console edition embeds the same allowlisted sources as the ZIP edition.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const files = ['index.js', 'lib/http.js', 'lib/process.js', 'lib/pull.js', 'lib/presigned.js', 'lib/protocol.js', 'lib/s3.js'];
const factories = files.map(file => {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  return `${JSON.stringify(file)}: function(module, exports, require) {\n${source}\n}`;
}).join(',\n');
const bundle = `'use strict';
// QRVidea console edition: paste this complete file into index.js.
// Handler: index.main_handler. Configure credentials in environment variables only.
const bundledModules = {\n${factories}\n};
const bundledCache = Object.create(null);
function loadBundled(id) {
  if (bundledCache[id]) return bundledCache[id].exports;
  const factory = bundledModules[id];
  if (!factory) throw new Error('Unknown bundled module: ' + id);
  const item = { exports: {} };
  bundledCache[id] = item;
  factory(item, item.exports, request => {
    if (request.startsWith('node:')) return require(request);
    if (!request.startsWith('.')) throw new Error('Unsupported module');
    const resolved = require('node:path').posix.normalize(
      require('node:path').posix.join(require('node:path').posix.dirname(id), request)
    );
    return loadBundled(resolved.endsWith('.js') ? resolved : resolved + '.js');
  });
  return item.exports;
}
module.exports = loadBundled('index.js');
`;
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
const target = path.join(root, 'artifacts/index.single.js');
fs.writeFileSync(target, bundle);
const original = require(path.join(root, 'index.js'));
const standalone = require(target);
assert.deepEqual(Object.keys(standalone).sort(), Object.keys(original).sort());
assert.equal(typeof standalone.main_handler, 'function');
assert.throws(() => standalone.configuration({}), /MISSING_QRVIDEA_/);
console.log(`Console edition verified: ${Buffer.byteLength(bundle)} bytes`);
