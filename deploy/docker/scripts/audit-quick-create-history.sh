#!/usr/bin/env bash
# Run on the QRVidea server. Optional argument is the exclusive cutoff in ISO 8601.
set -euo pipefail

if (( $# > 1 )); then
  echo 'Usage: sudo bash audit-quick-create-history.sh [cutoff-ISO-8601]' >&2
  exit 2
fi

api=$(docker ps -q --filter 'label=com.docker.compose.project=qrvidea_monorepo' \
  --filter 'label=com.docker.compose.service=api')
if [[ -z "$api" || "$api" == *$'\n'* ]]; then
  echo 'Expected one running QRVidea API container' >&2
  exit 1
fi

docker exec -i -w /data/cuplayer-mexico-server "$api" node - "${1:-}" <<'NODE'
const mysql = require('mysql2/promise');
const Redis = require('ioredis');
const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const config = require('./dist/config').default;

const prefix = 'overview-video-share/';
const redisPrefix = 'qrveo:{overview-video-share}:';
const objectIdPattern = /^v-[a-f0-9]{32}$/;
const cutoffInput = process.argv[2];
const cutoff = cutoffInput ? Date.parse(cutoffInput) : Infinity;

async function contentRows() {
  const { cuplayer, primary } = config.dataSource.mysql;
  const databaseUrl = new URL(cuplayer.url.replace(/^jdbc:/, ''));
  const db = await mysql.createConnection({
    host: databaseUrl.hostname,
    port: Number(databaseUrl.port || 3306),
    user: cuplayer.username,
    password: cuplayer.password,
    database: cuplayer.database,
    connectTimeout: 5000,
  });
  try {
    await db.query('SET TRANSACTION READ ONLY');
    await db.beginTransaction();
    const [[{ present }]] = await db.execute(
      'SELECT COUNT(*) AS present FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [cuplayer.database, 'user_content'],
    );
    if (!Number(present)) return { present: false, rows: [] };
    const [[{ hasReceipts }]] = await db.execute(
      'SELECT COUNT(*) AS hasReceipts FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
      [primary.database, 'user_config_item'],
    );
    const [users] = await db.query("SELECT userId FROM `user` WHERE note = 'QRVEO_FREE_TRIAL'");
    const [receipts] = Number(hasReceipts) ? await db.query(`
      SELECT DISTINCT userId FROM ${mysql.escapeId(primary.database)}.user_config_item
      WHERE configKey LIKE 'qrveo.trial.client.%'
    `) : [[]];
    const [rows] = await db.query('SELECT accountId, type, status, createdAt, size, storageId FROM user_content');
    const guests = new Set(users.map((row) => row.userId));
    const browserAccounts = new Set(receipts.map((row) => row.userId));
    return { present: true, rows: rows.map((row) => ({
      ...row,
      accountKind: guests.has(row.accountId) ? 'guest' : browserAccounts.has(row.accountId) ? 'former_guest' : 'other',
    })) };
  } finally {
    await db.end();
  }
}

async function storedObjects() {
  const rustfs = config.rustfsConfig;
  const s3 = new S3Client({
    endpoint: rustfs.internalEndpoint,
    region: rustfs.region || 'us-east-1',
    forcePathStyle: true,
    credentials: { accessKeyId: rustfs.accessKey, secretAccessKey: rustfs.secretKey },
    maxAttempts: 2,
  });
  const objects = new Map();
  let continuation;
  try {
    do {
      const page = await s3.send(new ListObjectsV2Command({
        Bucket: rustfs.buckets.video,
        Prefix: prefix,
        ContinuationToken: continuation,
      }), { abortSignal: AbortSignal.timeout(15000) });
      for (const { Key, Size, LastModified } of page.Contents || []) {
        const id = Key?.slice(prefix.length) || '';
        if (objectIdPattern.test(id)) objects.set(id, { size: Size, modified: LastModified?.getTime() });
      }
      if (page.IsTruncated && !page.NextContinuationToken) throw new Error('INCOMPLETE_STORAGE_INVENTORY');
      continuation = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuation);
    return objects;
  } finally {
    s3.destroy();
  }
}

async function countTemporaryShares(objects) {
  if (objects.length === 0) return 0;
  const { host, port, password, sentinels, masterName } = config.dataSource.redis.singlepoint;
  const options = { password, lazyConnect: true, connectTimeout: 5000, commandTimeout: 10000, maxRetriesPerRequest: 1 };
  const redis = sentinels?.length
    ? new Redis({ ...options, sentinels, name: masterName || 'mymaster' })
    : new Redis({ ...options, host, port });
  let matches = 0;
  try {
    await redis.connect();
    for (let offset = 0; offset < objects.length; offset += 100) {
      const batch = objects.slice(offset, offset + 100);
      const metadata = await redis.mget(...batch.map(([id]) => redisPrefix + id));
      metadata.forEach((raw, index) => {
        if (!raw) return;
        try {
          const row = JSON.parse(raw);
          if (typeof row.name === 'string' && typeof row.mime === 'string' && row.size === batch[index][1].size) matches++;
        } catch {
          // Invalid metadata does not describe a usable temporary share.
        }
      });
    }
    return matches;
  } finally {
    redis.disconnect();
  }
}

function errorCode(error) {
  return [error?.code, error?.name, error?.message]
    .findLast((value) => typeof value === 'string' && /^[A-Z][A-Z0-9_]+$/.test(value)) || 'ERROR';
}

async function main() {
  if (config.deployMode !== 'private' || !config.rustfsConfig) throw new Error('PRIVATE_RUSTFS_REQUIRED');
  if (cutoffInput && (!Number.isFinite(cutoff) || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(cutoffInput))) {
    throw new Error('CUTOFF_REQUIRES_ISO_TIMESTAMP_WITH_TIMEZONE');
  }
  const [database, storage] = await Promise.allSettled([contentRows(), storedObjects()]);
  const rows = database.status === 'fulfilled' ? database.value.rows : null;
  const objects = storage.status === 'fulfilled' ? storage.value : null;
  const unavailable = {};
  if (database.status === 'rejected') unavailable.database = errorCode(database.reason);
  if (storage.status === 'rejected') unavailable.storage = errorCode(storage.reason);

  const byTypeAndStatus = new Map();
  const owned = rows && new Set(rows.map((row) => row.storageId).filter(Boolean));
  for (const row of rows || []) {
    if (row.accountKind === 'other' || Number(row.createdAt) >= cutoff) continue;
    const key = `${row.accountKind}:${row.status}:${row.type}`;
    const counts = byTypeAndStatus.get(key) || { account: row.accountKind, status: row.status, type: row.type, records: 0, filesPresent: objects ? 0 : null };
    counts.records++;
    if (row.storageId && objects?.get(row.storageId)?.size === Number(row.size)) counts.filesPresent++;
    byTypeAndStatus.set(key, counts);
  }
  const unowned = owned && objects && [...objects].filter(([id, item]) => !owned.has(id) && (cutoff === Infinity || item.modified < cutoff));
  let temporarySharesWithLiveMetadata = null;
  if (unowned) {
    try {
      temporarySharesWithLiveMetadata = await countTemporaryShares(unowned);
    } catch (error) {
      unavailable.redis = errorCode(error);
    }
  }
  console.log(JSON.stringify({
    cutoff: cutoffInput || null,
    userContentTablePresent: database.status === 'fulfilled' ? database.value.present : null,
    trialAccountContent: rows ? [...byTypeAndStatus.values()] : null,
    objectsWithoutContentRecord: unowned?.length ?? null,
    temporarySharesWithLiveMetadata,
    otherObjectsWithoutContentRecord: temporarySharesWithLiveMetadata === null ? null : unowned.length - temporarySharesWithLiveMetadata,
    unavailable,
  }, null, 2));
  if (Object.keys(unavailable).length) process.exitCode = 1;
}

main().catch((error) => {
  console.error('QUICK_CREATE_AUDIT_FAILED', errorCode(error));
  process.exitCode = 1;
});
NODE
