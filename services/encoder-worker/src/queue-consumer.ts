import { spawn } from 'child_process';
import path from 'path';
import Redis from 'ioredis';

/** Must match polyv-cuplayer-node EncodeQueueService */
export const ENCODE_QUEUE_KEY = 'cuplayer:encode:queue';
export const ENCODE_RUNNING_KEY = 'cuplayer:encode:running';

export type EncodeQueueTask = {
  sourceUrl: string;
  name: string;
  accountId: string;
  id: string;
  failCount?: number;
  index?: number;
  codecName?: string;
  vedioBitrate?: number;
  audioBitrate?: number;
  width?: number;
  height?: number;
  br?: number;
  token?: string;
  duration?: number;
  generateSprite?: string;
  onlyGenerateSprite?: string;
  startProgress?: string;
  platform?: string;
  toEncode?: string;
  jobName?: string;
  [key: string]: unknown;
};

export function shouldRunQueueConsumer(): boolean {
  const flag = (process.env.QUEUE_CONSUMER || '').trim().toLowerCase();
  if (['1', 'y', 'yes', 'true', 'on'].includes(flag)) {
    return true;
  }
  return (process.env.ENCODER_MODE || '').trim() === 'queue-worker';
}

/** Concurrent in-process encode workers (Promise pool). Default 1. */
export function resolveMaxConcurrentEncodes(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw =
    env.VOD_MAX_CONCURRENT_ENCODES ||
    env.ENCODER_MAX_CONCURRENT_JOBS ||
    '1';
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n) || n < 1) {
    return 1;
  }
  return Math.min(n, 32);
}

function createRedis(): Redis.Redis {
  const host = process.env.REDIS_HOST || '127.0.0.1';
  const port = parseInt(process.env.REDIS_PORT || '6379', 10);
  const password = process.env.REDIS_PASSWORD || undefined;
  return new Redis({
    host,
    port,
    password: password || undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });
}

/** Map queue JSON → process.env expected by constants.ts / one-shot app */
export function taskToChildEnv(
  task: EncodeQueueTask,
  baseEnv: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const jobName = String(task.name || task.jobName || 'encode-job');
  return {
    ...baseEnv,
    QUEUE_CONSUMER: '',
    ENCODER_MODE: '',
    platform: String(task.platform || 'cuplayer'),
    sourceUrl: String(task.sourceUrl || ''),
    codecName: String(task.codecName || 'h264'),
    vedioBitrate: String(task.vedioBitrate ?? 1000),
    audioBitrate: String(task.audioBitrate ?? 128),
    width: String(task.width ?? 1280),
    height: String(task.height ?? 720),
    sourceName: jobName,
    id: String(task.id || ''),
    toEncode: String(task.toEncode || 'Y'),
    accountId: String(task.accountId || ''),
    token: String(task.token || ''),
    NODE_ENV: baseEnv.NODE_ENV || 'production',
    failCount: String(task.failCount ?? 0),
    index: String(task.index ?? 0),
    br: String(task.br ?? 0),
    startProgress: String(task.startProgress || '20'),
    duration: String(task.duration ?? 0),
    generateSprite: String(task.generateSprite || 'N'),
    onlyGenerateSprite: String(task.onlyGenerateSprite || 'N'),
    jobName,
  };
}

export function parseQueuePayload(raw: string): EncodeQueueTask | null {
  try {
    const parsed = JSON.parse(raw) as EncodeQueueTask;
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    if (!parsed.sourceUrl || !parsed.id) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function appEntryPath(): string {
  return path.join(__dirname, 'app.js');
}

export function runEncodeChild(
  task: EncodeQueueTask,
  options?: {
    entryPath?: string;
    spawnFn?: typeof spawn;
    env?: NodeJS.ProcessEnv;
  },
): Promise<number> {
  const entryPath = options?.entryPath || appEntryPath();
  const spawnFn = options?.spawnFn || spawn;
  const env = taskToChildEnv(task, options?.env || process.env);

  return new Promise((resolve, reject) => {
    const child = spawnFn(process.execPath, [entryPath], {
      env,
      stdio: 'inherit',
    });
    child.on('error', (err) => reject(err));
    child.on('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`encode child killed by signal ${signal}`));
        return;
      }
      resolve(code ?? 1);
    });
  });
}

async function processOneTask(
  redis: Redis.Redis,
  task: EncodeQueueTask,
): Promise<void> {
  const jobName = String(task.name || task.jobName || `encode-${task.id}`);
  console.log({
    type: 'queueConsumer.dequeue',
    jobName,
    id: task.id,
  });

  try {
    await redis.sadd(ENCODE_RUNNING_KEY, jobName);
  } catch (error) {
    console.error({ type: 'queueConsumer.addRunningFailed', jobName, error });
  }

  try {
    const code = await runEncodeChild(task);
    console.log({
      type: 'queueConsumer.childExit',
      jobName,
      id: task.id,
      code,
    });
    if (code !== 0) {
      console.error({
        type: 'queueConsumer.encodeFailed',
        jobName,
        code,
      });
    }
  } catch (error) {
    console.error({
      type: 'queueConsumer.encodeError',
      jobName,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    try {
      await redis.srem(ENCODE_RUNNING_KEY, jobName);
    } catch (error) {
      console.error({
        type: 'queueConsumer.removeRunningFailed',
        jobName,
        error,
      });
    }
  }
}

/**
 * Compose / private encoder-worker: BLPOP Redis encode queue, spawn one-shot encode.
 * Supports VOD_MAX_CONCURRENT_ENCODES parallel workers via Promise pool (default 1).
 */
export async function runQueueConsumer(): Promise<void> {
  const redis = createRedis();
  const maxConcurrent = resolveMaxConcurrentEncodes();
  console.log({
    type: 'queueConsumer.start',
    queue: ENCODE_QUEUE_KEY,
    redisHost: process.env.REDIS_HOST || '127.0.0.1',
    maxConcurrent,
  });

  const inFlight = new Set<Promise<void>>();

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // Wait until a slot is free
    while (inFlight.size >= maxConcurrent) {
      await Promise.race(inFlight);
    }

    let result: [string, string] | null = null;
    try {
      // Short timeout when pool has capacity so we can notice completed slots;
      // when maxConcurrent===1 and empty pool, block forever (0).
      const blpopTimeout = maxConcurrent > 1 && inFlight.size > 0 ? 2 : 0;
      result = (await redis.blpop(
        ENCODE_QUEUE_KEY,
        blpopTimeout,
      )) as [string, string] | null;
    } catch (error) {
      console.error({ type: 'queueConsumer.blpopError', error });
      await sleep(2000);
      continue;
    }

    if (!result) {
      continue;
    }

    const raw = result[1];
    const task = parseQueuePayload(raw);
    if (!task) {
      console.error({ type: 'queueConsumer.invalidPayload', raw });
      continue;
    }

    const p = processOneTask(redis, task).finally(() => {
      inFlight.delete(p);
    });
    inFlight.add(p);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
