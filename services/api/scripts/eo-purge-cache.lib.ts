import { createHash, createHmac } from 'crypto';

export type EoPurgeTaskType =
  | 'purge_url'
  | 'purge_prefix'
  | 'purge_host'
  | 'purge_all';

export type EoPurgeMethod = 'invalidate' | 'delete';

export interface EoCredentials {
  zoneId: string;
  secretId: string;
  secretKey: string;
}

export interface EoPurgeCliOptions {
  type: EoPurgeTaskType;
  method: EoPurgeMethod;
  targets: string[];
  zoneId?: string;
  watchDomain?: string;
}

const EO_ENDPOINT = 'https://teo.tencentcloudapi.com';
const EO_SERVICE = 'teo';
const EO_VERSION = '2022-09-01';
export const MAX_TARGETS_PER_REQUEST = 10;

function sha256Hex(payload: string): string {
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

function hmacSha256(key: Buffer | string, msg: string): Buffer {
  return createHmac('sha256', key).update(msg, 'utf8').digest();
}

function buildAuthorization(
  secretId: string,
  secretKey: string,
  timestamp: number,
  payload: string,
): string {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const credentialScope = `${date}/${EO_SERVICE}/tc3_request`;
  const hashedPayload = sha256Hex(payload);
  const canonicalRequest = [
    'POST',
    '/',
    '',
    'content-type:application/json; charset=utf-8',
    `host:${EO_SERVICE}.tencentcloudapi.com`,
    '',
    'content-type;host',
    hashedPayload,
  ].join('\n');
  const stringToSign = [
    'TC3-HMAC-SHA256',
    String(timestamp),
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');
  const secretDate = hmacSha256(`TC3${secretKey}`, date);
  const secretService = hmacSha256(secretDate, EO_SERVICE);
  const secretSigning = hmacSha256(secretService, 'tc3_request');
  const signature = hmacSha256(secretSigning, stringToSign).toString('hex');
  return `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=content-type;host, Signature=${signature}`;
}

export function normalizeWatchHost(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return '';
  }
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).host;
    }
  } catch {
    return trimmed.replace(/\/+$/, '').split('/')[0] || '';
  }
  return trimmed.replace(/\/+$/, '').split('/')[0] || '';
}

export function buildColumnPurgePrefix(host: string, rid: string): string {
  const normalizedHost = normalizeWatchHost(host);
  const normalizedRid = rid.trim().replace(/^\/+|\/+$/g, '');
  return `https://${normalizedHost}/column/${normalizedRid}/`;
}

export function normalizePurgePrefix(target: string): string {
  const trimmed = target.trim();
  if (!trimmed) {
    return '';
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error(`purge_prefix 必须以 http(s):// 开头: ${target}`);
  }
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

export function chunkTargets<T>(items: T[], size = MAX_TARGETS_PER_REQUEST): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

export function parseEoPurgeCliArgs(argv: string[]): EoPurgeCliOptions {
  const args = argv.slice(2);
  const options: EoPurgeCliOptions = {
    type: 'purge_prefix',
    method: 'delete',
    targets: [],
  };
  const columnRids: string[] = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    switch (arg) {
      case '--help':
      case '-h':
        options.targets = ['__help__'];
        return options;
      case '--prefix':
        options.type = 'purge_prefix';
        options.targets.push(normalizePurgePrefix(readValue(args, ++i, arg)));
        break;
      case '--url':
        options.type = 'purge_url';
        options.targets.push(readValue(args, ++i, arg));
        break;
      case '--host':
        options.type = 'purge_host';
        options.targets.push(normalizeWatchHost(readValue(args, ++i, arg)));
        break;
      case '--column':
        columnRids.push(readValue(args, ++i, arg));
        options.type = 'purge_prefix';
        break;
      case '--watch-domain':
        options.watchDomain = normalizeWatchHost(readValue(args, ++i, arg));
        break;
      case '--method':
        options.method = readValue(args, ++i, arg) as EoPurgeMethod;
        if (options.method !== 'invalidate' && options.method !== 'delete') {
          throw new Error('--method 仅支持 invalidate 或 delete');
        }
        break;
      case '--zone':
        options.zoneId = readValue(args, ++i, arg);
        break;
      case '--type':
        options.type = readValue(args, ++i, arg) as EoPurgeTaskType;
        break;
      default:
        throw new Error(`未知参数: ${arg}`);
    }
  }

  if (columnRids.length > 0) {
    const host = options.watchDomain || 'test-watch.cuplayer.com';
    for (const rid of columnRids) {
      options.targets.push(buildColumnPurgePrefix(host, rid));
    }
  }

  options.targets = Array.from(new Set(options.targets.filter(Boolean)));
  return options;
}

function readValue(args: string[], index: number, flag: string): string {
  const value = args[index];
  if (!value || value.startsWith('--')) {
    throw new Error(`${flag} 需要传入值`);
  }
  return value;
}

export function buildEoPurgeUsage(): string {
  return [
    '用法:',
    '  npm run eo:purge -- --column <rid>',
    '  npm run eo:purge -- --prefix https://test-watch.cuplayer.com/column/<rid>/',
    '  npm run eo:purge -- --host test-watch.cuplayer.com',
    '  npm run eo:purge -- --url https://test-watch.cuplayer.com/column/<rid>',
    '',
    '参数:',
    '  --column <rid>           按专栏 rid 清除观看页前缀缓存（默认域 test-watch.cuplayer.com）',
    '  --prefix <url>           purge_prefix，可重复传入',
    '  --url <url>              purge_url，可重复传入',
    '  --host <hostname>        purge_host，可重复传入',
    '  --watch-domain <host>    配合 --column 指定观看域',
    '  --method <delete|invalidate>  默认 delete',
    '  --zone <zoneId>          覆盖 EO_ZONE_ID',
    '  --type <purge_prefix|purge_url|purge_host>  显式指定任务类型',
    '',
    '环境变量:',
    '  NODE_ENV=development|local  读取项目 config.eoConfig',
    '  EO_ZONE_ID / EO_SECRET_ID / EO_SECRET_KEY  可覆盖配置',
    '',
    '示例:',
    '  npm run eo:purge -- --column 92e86814',
    '  npm run eo:purge -- --host test-watch.cuplayer.com',
  ].join('\n');
}

export interface CreatePurgeTaskResult {
  JobId?: string;
  FailedList?: Array<{ Target?: string; Reason?: string }>;
}

export async function createEoPurgeTask(params: {
  credentials: EoCredentials;
  type: EoPurgeTaskType;
  method?: EoPurgeMethod;
  targets?: string[];
}): Promise<CreatePurgeTaskResult> {
  const { credentials, type, method, targets } = params;
  if (!credentials.zoneId?.trim()) {
    throw new Error('EO_ZONE_ID 未配置');
  }
  if (!credentials.secretId?.trim() || !credentials.secretKey?.trim()) {
    throw new Error('EO_SECRET_ID / EO_SECRET_KEY 未配置');
  }

  const body: Record<string, unknown> = {
    ZoneId: credentials.zoneId,
    Type: type,
  };
  if (method) {
    body.Method = method;
  }
  if (targets?.length) {
    body.Targets = targets;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const payload = JSON.stringify(body);
  const authorization = buildAuthorization(
    credentials.secretId,
    credentials.secretKey,
    timestamp,
    payload,
  );

  const response = await fetch(EO_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'Content-Type': 'application/json; charset=utf-8',
      Host: `${EO_SERVICE}.tencentcloudapi.com`,
      'X-TC-Action': 'CreatePurgeTask',
      'X-TC-Timestamp': String(timestamp),
      'X-TC-Version': EO_VERSION,
    },
    body: payload,
  });

  const data = (await response.json()) as {
    Response?: { Error?: { Code?: string; Message?: string } } & CreatePurgeTaskResult;
  };
  const error = data?.Response?.Error;
  if (error?.Code) {
    throw new Error(`${error.Code}: ${error.Message || 'CreatePurgeTask failed'}`);
  }
  return data.Response || {};
}

export async function submitEoPurgeTasks(params: {
  credentials: EoCredentials;
  type: EoPurgeTaskType;
  method: EoPurgeMethod;
  targets: string[];
}): Promise<CreatePurgeTaskResult[]> {
  const { credentials, type, method, targets } = params;
  if (type !== 'purge_all' && targets.length === 0) {
    throw new Error('请至少提供一个清除目标，或使用 --help 查看用法');
  }

  const batches =
    type === 'purge_all' ? [[]] : chunkTargets(targets, MAX_TARGETS_PER_REQUEST);
  const results: CreatePurgeTaskResult[] = [];

  for (const batch of batches) {
    const result = await createEoPurgeTask({
      credentials,
      type,
      method,
      targets: batch.length ? batch : undefined,
    });
    results.push(result);
    if (batch.length < MAX_TARGETS_PER_REQUEST) {
      continue;
    }
    await sleep(100);
  }

  return results;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
