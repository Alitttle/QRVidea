'use strict';
// Small deterministic ZIP writer. Only this allowlist is packaged; no .env, credentials, tests or binaries.
const fs = require('node:fs');
const path = require('node:path');
const { deflateRawSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const files = [
  'index.js',
  'package.json',
  'lib/http.js',
  'lib/process.js',
  'lib/pull.js',
  'lib/presigned.js',
  'lib/protocol.js',
  'lib/s3.js',
];
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const local = [],
  central = [],
  manifest = {};
let offset = 0;
for (const file of files) {
  const name = Buffer.from(file),
    data = Buffer.from(fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')),
    compressed = deflateRawSync(data),
    crc = crc32(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(8, 8);
  header.writeUInt16LE(33, 12);
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(name.length, 26);
  local.push(header, name, compressed);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50);
  directory.writeUInt16LE(20, 4);
  directory.writeUInt16LE(20, 6);
  directory.writeUInt16LE(8, 10);
  directory.writeUInt16LE(33, 14);
  directory.writeUInt32LE(crc, 16);
  directory.writeUInt32LE(compressed.length, 20);
  directory.writeUInt32LE(data.length, 24);
  directory.writeUInt16LE(name.length, 28);
  directory.writeUInt32LE(offset, 42);
  central.push(directory, name);
  offset += header.length + name.length + compressed.length;
  manifest[file] = createHash('sha256').update(data).digest('hex');
}
const end = Buffer.alloc(22),
  directory = Buffer.concat(central);
end.writeUInt32LE(0x06054b50);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...local, directory, end]);
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
fs.writeFileSync(path.join(root, 'artifacts/qrvidea-scf-transcoder.zip'), zip);
fs.writeFileSync(
  path.join(root, 'artifacts/manifest.json'),
  JSON.stringify(
    {
      handler: 'index.main_handler',
      runtime: 'Nodejs18.15',
      bytes: zip.length,
      sha256: createHash('sha256').update(zip).digest('hex'),
      files: manifest,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `Packaged ${files.length} files, ${zip.length} bytes; handler index.main_handler`,
);
