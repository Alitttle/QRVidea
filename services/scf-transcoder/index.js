'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { S3 } = require('./lib/s3');
const { endpoint, json } = require('./lib/http');
const {
  signature,
  segment,
  objectKey,
  outputPrefix,
} = require('./lib/protocol');
const { run } = require('./lib/process');
const { pull } = require('./lib/pull');
const { PresignedStorage } = require('./lib/presigned');

const FRAME_RATE = 30;
const HLS_SEGMENT_SECONDS = 2;
const HLS_KEYFRAME_INTERVAL = String(FRAME_RATE * HLS_SEGMENT_SECONDS);

function integer(value, fallback, min, max) {
  const n = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw Error('INVALID_CONFIGURATION');
  return n;
}
function configuration(env = process.env) {
  const required = (key) => {
    if (!env[key] || /^CHANGE_ME/.test(env[key])) throw Error('MISSING_' + key);
    return env[key];
  };
  const callbackBase = endpoint(required('QRVIDEA_CALLBACK_BASE_URL'));
  if (callbackBase.pathname !== '/') throw Error('INVALID_CONFIGURATION');
  const storageMode = env.QRVIDEA_STORAGE_MODE || 's3';
  if (!['s3', 'presigned'].includes(storageMode)) throw Error('INVALID_CONFIGURATION');
  const config = {
    storageMode,
    endpointUrl: storageMode === 's3' ? endpoint(required('QRVIDEA_S3_ENDPOINT')).href : callbackBase.href,
    region: env.QRVIDEA_S3_REGION || 'us-east-1',
    ...(storageMode === 's3' ? { accessKey: required('QRVIDEA_S3_ACCESS_KEY'), secretKey: required('QRVIDEA_S3_SECRET_KEY') } : {}),
    inputBucket: segment(storageMode === 's3' ? required('QRVIDEA_S3_INPUT_BUCKET') : 'vod-upload'),
    outputBucket: segment(storageMode === 's3' ? required('QRVIDEA_S3_OUTPUT_BUCKET') : 'vod-mp4'),
    callbackUrl: new URL(
      '/backend-api/vod/encoder/scf-callback',
      callbackBase,
    ).href,
    callbackSecret: required('QRVIDEA_CALLBACK_SECRET'),
    tempDir: env.QRVIDEA_TEMP_DIR || '/tmp',
    maxInputBytes: integer(
      env.QRVIDEA_MAX_INPUT_BYTES,
      104857600,
      1,
      10737418240,
    ),
    maxDuration: integer(
      env.QRVIDEA_MAX_DURATION_SECONDS,
      3600,
      1,
      86400,
    ),
    maxSeconds: integer(
      env.QRVIDEA_MAX_EXECUTION_SECONDS,
      6900,
      60,
      7000,
    ),
    threads: integer(env.QRVIDEA_FFMPEG_THREADS, 2, 1, 8),
  };
  if (config.callbackSecret.length < 32 || !path.isAbsolute(config.tempDir))
    throw Error('INVALID_CONFIGURATION');
  if (new URL(config.endpointUrl).pathname !== '/')
    throw Error('S3 endpoint must have no path');
  return config;
}
function validateJob(job) {
  for (const value of [job.jobId, job.owner, job.videoId]) segment(value);
  if (job.source?.bucket !== 'video') throw Error('INVALID_SOURCE');
  objectKey(job.source.key);
  if (
    !Array.isArray(job.variants) ||
    job.variants.length < 1 ||
    job.variants.length > 3
  )
    throw Error('INVALID_VARIANTS');
  const brs = new Set();
  for (const v of job.variants) {
    for (const [key, min, max] of [
      ['width', 2, 3840],
      ['height', 2, 3840],
      ['bitrate', 100, 10000],
      ['audioBitrate', 32, 320],
      ['br', 1, 3],
    ])
      integer(v[key], 0, min, max);
    if (v.width % 2 || v.height % 2 || brs.has(v.br))
      throw Error('INVALID_VARIANTS');
    brs.add(v.br);
  }
  return job;
}
function createHandler(overrides = {}) {
  return async function main_handler(event, context = {}) {
    const config = configuration(overrides.env || process.env);
    if (!event || typeof event !== 'object') throw Error('INVALID_EVENT');
    if (event.Type === 'Timer' || event.operation === 'pull') {
      const task = await pull(config, overrides.json || json);
      if (!task) return { status: 'idle' };
      return main_handler(task, context);
    }
    if (event.operation === 'preflight') {
      const execute = overrides.run || run;
      const ffmpeg = await execute('/opt/bin/ffmpeg', ['-version'], {
        timeout: 10000,
      });
      const ffprobe = await execute('/opt/bin/ffprobe', ['-version'], {
        timeout: 10000,
      });
      await fs.mkdir(config.tempDir, { recursive: true });
      const stat = await fs.statfs(config.tempDir);
      return {
        status: 'ready',
        node: process.version,
        ffmpeg: ffmpeg.split('\n')[0],
        ffprobe: ffprobe.split('\n')[0],
        tempFreeBytes: Number(stat.bavail) * Number(stat.bsize),
        maxInputBytes: config.maxInputBytes,
        maxDurationSeconds: config.maxDuration,
        note: 'Layer/configuration check only; network and real transcode are not verified',
      };
    }
    segment(event.jobId);
    segment(event.dispatchId);
    const executionId = randomUUID();
    const ids = {
      jobId: event.jobId,
      dispatchId: event.dispatchId,
      executionId,
    };
    const clock = overrides.now || Date.now;
    const started = clock(),
      deadline = started + config.maxSeconds * 1000;
    const remaining = () => {
      const ms = deadline - clock();
      if (ms < 1000) throw Error('TRANSCODE_TIMEOUT');
      return ms;
    };
    const call =
      overrides.callback ||
      (async (body) => {
        for (let i = 0; ; i++) {
          const timestamp = String(Math.floor(Date.now() / 1000));
          try {
            return await json(config.callbackUrl, body, {
              'x-qrvidea-timestamp': timestamp,
              'x-qrvidea-signature': signature(
                config.callbackSecret,
                timestamp,
                body,
              ),
            });
          } catch (error) {
            if (i >= 2) throw error;
            await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** i));
          }
        }
      });
    const callback = (type, data = {}) => call({ ...ids, type, ...data });
    const claim = await callback('claim');
    if (claim.status !== 'claimed')
      return { jobId: event.jobId, status: claim.status };
    let dir,
      heartbeat,
      claimed = true,
      completionStarted = false,
      progress = 1;
    const storage = overrides.storage || (config.storageMode === 'presigned' ? new PresignedStorage(config, callback) : new S3(config));
    const execute = overrides.run || run;
    // Restrict logs to identifiers/status; source URLs, credentials, input metadata and HTTP bodies are excluded.
    const log = (status, code) =>
      console.log(
        JSON.stringify({
          service: 'qrvidea-scf',
          ...ids,
          status,
          ...(code ? { code } : {}),
        }),
      );
    try {
      const job = validateJob(claim.job);
      if (job.jobId !== ids.jobId) throw Error('INVALID_JOB');
      heartbeat = setInterval(() => {
        callback('heartbeat', { progress }).catch(() => {});
      }, 20000);
      await fs.mkdir(config.tempDir, { recursive: true });
      dir = await fs.mkdtemp(path.join(config.tempDir, 'qrvidea-'));
      const input = path.join(dir, 'source');
      const expectedBytes = Number(job.source.bytes);
      if (
        !Number.isSafeInteger(expectedBytes) ||
        expectedBytes < 1 ||
        expectedBytes > config.maxInputBytes
      )
        throw Error('FILE_TOO_LARGE');
      await assertSpace(dir, expectedBytes + 64 * 1024 * 1024);
      log('downloading');
      await storage.download(
        config.inputBucket,
        job.source.key,
        input,
        config.maxInputBytes,
      );
      if ((await fs.stat(input)).size !== expectedBytes)
        throw Error('SOURCE_SIZE_CHANGED');
      const formats = 'mov,matroska,webm,avi,mpegts,mpeg,flv,ogg';
      const info = JSON.parse(
        await execute(
          '/opt/bin/ffprobe',
          [
            '-v',
            'error',
            '-protocol_whitelist',
            'file',
            '-format_whitelist',
            formats,
            '-show_format',
            '-show_streams',
            '-of',
            'json',
            input,
          ],
          { timeout: Math.min(60000, remaining()) },
        ),
      );
      const duration = Number(info.format?.duration);
      const video = info.streams?.find((s) => s.codec_type === 'video');
      if (
        !video ||
        !Number.isFinite(duration) ||
        duration <= 0 ||
        duration > config.maxDuration
      )
        throw Error('INVALID_MEDIA_DURATION');
      if (
        !Number.isFinite(job.duration) ||
        Math.abs(duration - job.duration) > Math.max(1, duration * 0.01)
      )
        throw Error('SOURCE_DURATION_CHANGED');
      const prefix = outputPrefix(job, executionId),
        outputs = [];
      for (let i = 0; i < job.variants.length; i++) {
        const v = job.variants[i];
        const local = path.join(dir, 'variant-' + v.br);
        await fs.mkdir(local);
        // MP4 + TS copies coexist temporarily; account for both and filesystem overhead.
        await assertSpace(
          dir,
          Math.ceil(
            ((duration * (v.bitrate + v.audioBitrate) * 1000) / 8) * 2.8,
          ) +
            64 * 1024 * 1024,
        );
        const name = `${v.width}_${v.height}_0.mp4`,
          mp4 = path.join(local, name);
        log('encoding');
        await execute(
          '/opt/bin/ffmpeg',
          [
            '-hide_banner',
            '-nostdin',
            '-v',
            'error',
            '-y',
            '-protocol_whitelist',
            'file',
            '-format_whitelist',
            formats,
            '-i',
            input,
            '-map',
            '0:v:0',
            '-map',
            '0:a:0?',
            '-sn',
            '-dn',
            '-map_metadata',
            '-1',
            '-vf',
            `scale=${v.width}:${v.height}:force_original_aspect_ratio=decrease,pad=${v.width}:${v.height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-pix_fmt',
            'yuv420p',
            '-threads',
            String(config.threads),
            '-r',
            String(FRAME_RATE),
            '-b:v',
            `${v.bitrate}k`,
            '-maxrate',
            `${v.bitrate * 2}k`,
            '-bufsize',
            `${v.bitrate * 4}k`,
            '-g',
            HLS_KEYFRAME_INTERVAL,
            '-keyint_min',
            HLS_KEYFRAME_INTERVAL,
            '-sc_threshold',
            '0',
            '-force_key_frames',
            `expr:gte(t,n_forced*${HLS_SEGMENT_SECONDS})`,
            '-c:a',
            'aac',
            '-b:a',
            `${v.audioBitrate}k`,
            '-ac',
            '2',
            '-ar',
            '48000',
            '-movflags',
            '+faststart',
            mp4,
          ],
          { timeout: remaining() },
        );
        await execute(
          '/opt/bin/ffmpeg',
          [
            '-hide_banner',
            '-nostdin',
            '-v',
            'error',
            '-y',
            '-i',
            mp4,
            '-map',
            '0:v:0',
            '-map',
            '0:a:0?',
            '-c',
            'copy',
            '-bsf:v',
            'h264_mp4toannexb',
            '-f',
            'hls',
            '-hls_time',
            String(HLS_SEGMENT_SECONDS),
            '-hls_flags',
            'independent_segments',
            '-hls_playlist_type',
            'vod',
            '-hls_list_size',
            '0',
            '-hls_segment_filename',
            path.join(local, 'seg-%05d.ts'),
            path.join(local, 'index.m3u8'),
          ],
          { timeout: remaining() },
        );
        await execute(
          '/opt/bin/ffmpeg',
          [
            '-hide_banner',
            '-nostdin',
            '-v',
            'error',
            '-y',
            '-i',
            mp4,
            '-frames:v',
            '1',
            '-vf',
            'scale=640:-2',
            '-threads',
            '1',
            path.join(local, 'cover.jpg'),
          ],
          { timeout: Math.min(60000, remaining()) },
        );
        const manifest = await fs.readFile(
          path.join(local, 'index.m3u8'),
          'utf8',
        );
        const segments = manifest
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith('#'));
        if (
          !manifest.includes('#EXT-X-ENDLIST') ||
          !segments.length ||
          segments.some((s) => !/^seg-\d{5}\.ts$/.test(s))
        )
          throw Error('INVALID_HLS');
        const mp4Key = `${prefix}/${name}`;
        // Upload the manifest last: it never references a segment that has not been uploaded yet.
        await storage.upload(config.outputBucket, mp4Key, mp4, 'video/mp4');
        let totalBytes = (await fs.stat(mp4)).size;
        for (const file of [...segments, 'cover.jpg', 'index.m3u8']) {
          remaining();
          const target = path.join(local, file),
            size = (await fs.stat(target)).size;
          if (size < 1) throw Error('EMPTY_OUTPUT');
          await storage.upload(
            config.outputBucket,
            `${mp4Key}/${file}`,
            target,
            file.endsWith('.ts')
              ? 'video/mp2t'
              : file.endsWith('.jpg')
                ? 'image/jpeg'
                : 'application/vnd.apple.mpegurl',
          );
          totalBytes += size;
        }
        outputs.push({ br: v.br, size: (await fs.stat(mp4)).size, totalBytes });
        progress = Math.floor(((i + 1) / job.variants.length) * 95);
        await callback('heartbeat', { progress });
        await fs.rm(local, { recursive: true, force: true });
      }
      clearInterval(heartbeat);
      heartbeat = undefined;
      completionStarted = true;
      await callback('complete', { outputs });
      log('completed');
      return { jobId: event.jobId, status: 'completed' };
    } catch (error) {
      const code = /^[A-Z_0-9]+$/.test(error.message || '')
        ? error.message
        : 'TRANSCODE_FAILED';
      log('failed', code);
      // An uncertain completion response must not overwrite a possibly committed success.
      if (claimed && !completionStarted)
        await callback('fail', { code }).catch(() => {});
      throw Error(code); // Preserve SCF failure monitoring/platform retry.
    } finally {
      if (heartbeat) clearInterval(heartbeat);
      if (dir) await fs.rm(dir, { recursive: true, force: true });
    }
  };
}
async function assertSpace(dir, required) {
  const stat = await fs.statfs(dir);
  if (Number(stat.bavail) * Number(stat.bsize) < required)
    throw Error('INSUFFICIENT_TEMP_SPACE');
}
exports.main_handler = createHandler();
exports.createHandler = createHandler;
exports.configuration = configuration;
exports.validateJob = validateJob;
