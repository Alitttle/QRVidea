#!/usr/bin/env node
/**
 * 将 cuplayer-admin 自定义页/预设模板引用的 system/uploadmaterial 资源
 * 从 cuplayer 素材 CDN 下载，并上传到 Kingsway 静态 COS 桶（kingsway-static-1304028096）。
 *
 * 背景：代码里域名已改为 static.kingswayvideo.com，但桶内尚无对应对象。
 *
 * 用法：
 *   node scripts/migrate-material-assets-to-kingsway-cos.mjs --dry-run
 *   node scripts/migrate-material-assets-to-kingsway-cos.mjs
 *   node scripts/migrate-material-assets-to-kingsway-cos.mjs --skip-existing
 *   node scripts/migrate-material-assets-to-kingsway-cos.mjs --limit 5
 *
 * 环境变量（可选，默认与 polyv-cuplayer-node kingswayIntegration.cosConfig 一致）：
 *   COS_SECRET_ID, COS_SECRET_KEY, COS_BUCKET, COS_REGION
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSourceDownloadUrls,
  collectMaterialAssetEntries,
  cosHeadObject,
  cosPutObject,
  createCosClient,
  downloadFirstAvailable,
  getDefaultCosConfig,
  guessContentType,
  resolveCosSdk,
} from './lib/material-asset-migration.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, '.cache', 'material-migration');

function parseArgs(argv) {
  return {
    dryRun: argv.includes('--dry-run'),
    skipExisting: argv.includes('--skip-existing'),
    limit: (() => {
      const idx = argv.indexOf('--limit');
      if (idx === -1) return Infinity;
      const n = Number(argv[idx + 1]);
      return Number.isFinite(n) && n > 0 ? n : Infinity;
    })(),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cosConfig = getDefaultCosConfig();
  const entries = [...collectMaterialAssetEntries(PROJECT_ROOT).values()].sort(
    (a, b) => a.key.localeCompare(b.key),
  );

  console.log(`Found ${entries.length} unique object key(s) under system/uploadmaterial/`);

  if (args.dryRun) {
    for (const entry of entries.slice(0, args.limit === Infinity ? undefined : args.limit)) {
      const sources = buildSourceDownloadUrls(entry.key, entry.sampleUrl);
      console.log(`[dry-run] ${entry.key}`);
      console.log(`  sample: ${entry.sampleUrl}`);
      console.log(`  download: ${sources[0]}`);
      console.log(
        `  upload:   https://${cosConfig.host}/${entry.key}`,
      );
    }
    if (args.limit < entries.length) {
      console.log(`... truncated, use --limit to see more (total ${entries.length})`);
    }
    return;
  }

  if (!cosConfig.secretId || !cosConfig.secretKey) {
    console.error('COS_SECRET_ID / COS_SECRET_KEY required');
    process.exit(1);
  }

  fs.mkdirSync(CACHE_DIR, { recursive: true });

  const COS = resolveCosSdk();
  const cos = createCosClient(COS, cosConfig);

  let uploaded = 0;
  let skipped = 0;
  let failed = 0;
  const failures = [];

  const workList =
    args.limit === Infinity ? entries : entries.slice(0, args.limit);

  for (const entry of workList) {
    const { key, sampleUrl } = entry;
    const targetUrl = `https://${cosConfig.host}/${key}`;

    if (args.skipExisting) {
      const head = await cosHeadObject(cos, cosConfig, key);
      if (head) {
        skipped += 1;
        console.log(`SKIP exists ${key}`);
        continue;
      }
    }

    try {
      const sources = buildSourceDownloadUrls(key, sampleUrl);
      const downloaded = await downloadFirstAvailable(sources);
      const contentType =
        downloaded.contentType.split(';')[0].trim() || guessContentType(key);

      const cachePath = path.join(CACHE_DIR, key);
      fs.mkdirSync(path.dirname(cachePath), { recursive: true });
      fs.writeFileSync(cachePath, downloaded.buffer);

      await cosPutObject(cos, cosConfig, key, downloaded.buffer, contentType);
      uploaded += 1;
      console.log(`OK ${key}`);
      console.log(`  from ${downloaded.url}`);
      console.log(`  to   ${targetUrl}`);
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ key, message });
      console.error(`FAIL ${key}: ${message}`);
    }
  }

  console.log('\nSummary');
  console.log(`  uploaded: ${uploaded}`);
  console.log(`  skipped:  ${skipped}`);
  console.log(`  failed:   ${failed}`);
  console.log(`  cache:    ${CACHE_DIR}`);

  if (failures.length) {
    console.log('\nFailures:');
    for (const item of failures) {
      console.log(`  - ${item.key}: ${item.message}`);
    }
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
