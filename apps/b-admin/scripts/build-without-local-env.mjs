#!/usr/bin/env node
/**
 * Run polyv build without env/.env.local override.
 * Usage: node scripts/build-without-local-env.mjs <mode> [ASSETS_ENV]
 * Example: node scripts/build-without-local-env.mjs pre pages
 */
import { spawnSync } from 'node:child_process';
import { existsSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const localEnv = join(root, 'env', '.env.local');
const localBak = join(root, 'env', '.env.local.__build_bak__');

const mode = process.argv[2];
const assetsEnv = process.argv[3];

if (!mode) {
  console.error('Usage: node scripts/build-without-local-env.mjs <mode> [ASSETS_ENV]');
  process.exit(1);
}

const hadLocal = existsSync(localEnv);
if (hadLocal) {
  renameSync(localEnv, localBak);
  console.info('[build] temporarily moved env/.env.local aside (avoids local API_HOST override)');
}

const env = { ...process.env };
if (assetsEnv) {
  env.ASSETS_ENV = assetsEnv;
}

let status = 1;
try {
  const result = spawnSync('polyv', ['build', '-m', mode], {
    cwd: root,
    env,
    stdio: 'inherit',
    shell: true
  });
  status = result.status ?? 1;
} finally {
  if (hadLocal && existsSync(localBak)) {
    renameSync(localBak, localEnv);
    console.info('[build] restored env/.env.local');
  }
}

process.exit(status);
