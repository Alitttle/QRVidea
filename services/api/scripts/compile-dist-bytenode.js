#!/usr/bin/env node
// Compile selected dist .js files to bytenode .jsc and replace each with a stub.
// Run only in Dockerfile.private (same Node/V8 as runtime).
//
// Default scope "entry": dist/license/** + dist/main.js + dist/worker.js
// Full-dist ("all") breaks NestJS reflect-metadata / circular requires — do not use in prod.
'use strict';

const fs = require('fs');
const path = require('path');
const bytenode = require('bytenode');

const DIST = path.resolve(__dirname, '..', 'dist');
// entry | license | all
const SCOPE = (process.env.BYTENODE_SCOPE || 'entry').trim().toLowerCase();

// Object.assign keeps the same exports object (safer for any circular require)
const STUB = `'use strict';
require('bytenode');
Object.assign(module.exports, require(__filename.replace(/\\.js$/, '.jsc')));
`;

function walkJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) {
    return out;
  }
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      walkJsFiles(full, out);
    } else if (st.isFile() && name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

function removeMapsUnder(dir) {
  if (!fs.existsSync(dir)) {
    return;
  }
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      removeMapsUnder(full);
    } else if (name.endsWith('.js.map')) {
      fs.unlinkSync(full);
    }
  }
}

function collectFiles() {
  if (SCOPE === 'all') {
    console.error(
      '[compile-dist-bytenode] WARN: BYTENODE_SCOPE=all 可能导致 Nest Reflect/DI 失败',
    );
    return walkJsFiles(DIST);
  }

  if (SCOPE === 'license') {
    return walkJsFiles(path.join(DIST, 'license'));
  }

  if (SCOPE === 'entry') {
    const files = walkJsFiles(path.join(DIST, 'license'));
    for (const name of ['main.js', 'worker.js']) {
      const p = path.join(DIST, name);
      if (fs.existsSync(p)) {
        files.push(p);
      } else {
        console.error(`[compile-dist-bytenode] WARN: missing ${p}`);
      }
    }
    return files;
  }

  console.error(
    `[compile-dist-bytenode] 未知 BYTENODE_SCOPE=${SCOPE}（支持 entry|license|all）`,
  );
  process.exit(1);
}

function main() {
  if (!fs.existsSync(DIST)) {
    console.error(`[compile-dist-bytenode] dist 不存在: ${DIST}`);
    process.exit(1);
  }

  const files = [...new Set(collectFiles())];
  if (files.length === 0) {
    console.error('[compile-dist-bytenode] 无 .js 可编译');
    process.exit(1);
  }

  let compiled = 0;
  for (const jsPath of files) {
    const jscPath = jsPath.replace(/\.js$/, '.jsc');
    bytenode.compileFile({ filename: jsPath, output: jscPath });
    fs.writeFileSync(jsPath, STUB, 'utf8');
    compiled += 1;
  }

  removeMapsUnder(path.join(DIST, 'license'));
  for (const name of ['main.js.map', 'worker.js.map']) {
    const mapPath = path.join(DIST, name);
    if (fs.existsSync(mapPath)) {
      fs.unlinkSync(mapPath);
    }
  }

  console.error(
    `[compile-dist-bytenode] scope=${SCOPE} compiled ${compiled} files`,
  );
}

main();
