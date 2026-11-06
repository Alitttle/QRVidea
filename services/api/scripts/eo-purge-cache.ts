/**
 * 快速清除 EO（EdgeOne）观看页缓存。
 *
 * 示例：
 *   npm run eo:purge -- --column 92e86814
 *   npm run eo:purge -- --host test-watch.cuplayer.com
 *   npm run eo:purge -- --prefix https://test-watch.cuplayer.com/column/92e86814/
 */
import config from '../src/config';
import {
  buildEoPurgeUsage,
  parseEoPurgeCliArgs,
  submitEoPurgeTasks,
  type EoCredentials,
} from './eo-purge-cache.lib';

function resolveCredentials(): EoCredentials {
  const fromConfig = config.eoConfig;
  return {
    zoneId: process.env.EO_ZONE_ID?.trim() || fromConfig.zoneId,
    secretId:
      process.env.EO_SECRET_ID?.trim() ||
      process.env.TENCENT_SECRET_ID?.trim() ||
      fromConfig.secretId,
    secretKey:
      process.env.EO_SECRET_KEY?.trim() ||
      process.env.TENCENT_SECRET_KEY?.trim() ||
      fromConfig.secretKey,
  };
}

async function main(): Promise<void> {
  const options = parseEoPurgeCliArgs(process.argv);
  if (options.targets.includes('__help__')) {
    console.log(buildEoPurgeUsage());
    return;
  }

  const watchDomain =
    options.watchDomain ||
    process.env.EO_TARGET_NAME?.trim() ||
    config.eoConfig.targetName ||
    'test-watch.cuplayer.com';

  if (options.targets.length === 0) {
    throw new Error('未指定清除目标。使用 --column / --prefix / --host / --url');
  }

  const credentials = resolveCredentials();
  console.info('[eo-purge] zoneId=%s type=%s method=%s', credentials.zoneId, options.type, options.method);
  console.info('[eo-purge] targets=%j', options.targets);
  console.info('[eo-purge] watchDomain=%s', watchDomain);

  const results = await submitEoPurgeTasks({
    credentials,
    type: options.type,
    method: options.method,
    targets: options.targets,
  });

  for (const [index, result] of results.entries()) {
    console.info('[eo-purge] batch=%d jobId=%s', index + 1, result.JobId || '(none)');
    if (result.FailedList?.length) {
      console.warn('[eo-purge] failedList=%j', result.FailedList);
    }
  }

  console.info('[eo-purge] done');
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error('[eo-purge] failed: %s', message);
  console.error(buildEoPurgeUsage());
  process.exitCode = 1;
});
