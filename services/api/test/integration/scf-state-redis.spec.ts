import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { ScfTranscodeService } from '../../src/encoder/scf-transcode.service';
import { signScfCallback, ScfJob } from '../../src/encoder/scf.protocol';
import { invokeScf } from '../../src/encoder/scf.client';
jest.mock('../../src/encoder/scf.client', () => ({
  ...jest.requireActual('../../src/encoder/scf.client'),
  invokeScf: jest.fn(),
}));

const integration = process.env.SCF_TEST_REDIS_URL ? describe : describe.skip;
integration('SCF durable task state with real Redis Lua/CAS', () => {
  const url = new URL(
    process.env.SCF_TEST_REDIS_URL || 'redis://127.0.0.1:16379/0',
  );
  if (url.hostname !== '127.0.0.1' || url.port !== '16379')
    throw Error('Use isolated local test Redis on 127.0.0.1:16379');
  const redis = new Redis(url.href, { lazyConnect: true });
  const env = { ...process.env };
  const complete = jest.fn(),
    fail = jest.fn(),
    progress = jest.fn();
  let service: ScfTranscodeService, now: number, dateSpy: jest.SpyInstance;
  const handlers = { complete, fail, progress };
  const input = {
    owner: 'owner',
    videoId: 'video',
    duration: 2,
    source: { bucket: 'video' as const, key: 'upload/source.mp4', bytes: 6 },
    variants: [
      { width: 320, height: 180, bitrate: 400, audioBitrate: 64, br: 1 },
    ],
  };
  const read = async (id: string) =>
    JSON.parse((await redis.get('qrvidea:scf:job:' + id))!) as ScfJob;
  const newService = () => {
    const s = new ScfTranscodeService(redis);
    s.start(handlers);
    s.onModuleDestroy();
    return s;
  };
  const callback = (
    job: ScfJob,
    type: string,
    data = {},
    executionId = 'execution-1',
  ) => {
    const body = {
      jobId: job.jobId,
      dispatchId: job.dispatchId,
      executionId,
      type,
      ...data,
    };
    const timestamp = String(Math.floor(now / 1000));
    return service.callback(
      body,
      timestamp,
      signScfCallback(process.env.SCF_CALLBACK_SECRET!, timestamp, body),
    );
  };
  const launch = async () => {
    const job = await service.submit(input);
    await service.tick();
    return read(job.jobId);
  };
  beforeAll(async () => {
    await redis.connect();
  });
  afterAll(async () => {
    await redis.quit();
    process.env = env;
  });
  beforeEach(async () => {
    const keys = await redis.keys('qrvidea:scf:*');
    if (keys.length) await redis.del(...keys);
    process.env.VOD_ENCODER_BACKEND = 'scf';
    process.env.SCF_SECRET_ID = 'test-fixture';
    process.env.SCF_SECRET_KEY = 'test-fixture';
    process.env.SCF_CALLBACK_SECRET = 'test-only-callback-key-32-characters';
    process.env.SCF_MAX_CONCURRENT = '1';
    process.env.SCF_DISPATCH_MODE = 'invoke';
    now = Date.now();
    dateSpy = jest.spyOn(Date, 'now').mockImplementation(() => now);
    jest.mocked(invokeScf).mockReset().mockResolvedValue(undefined);
    complete.mockReset().mockResolvedValue(undefined);
    fail.mockReset().mockResolvedValue(undefined);
    progress.mockReset().mockResolvedValue(undefined);
    service = newService();
  });
  afterEach(() => {
    service.onModuleDestroy();
    dateSpy.mockRestore();
  });
  const pull = (target = service, requestId = randomUUID()) => {
    const body = { type: 'pull', requestId };
    const timestamp = String(Math.floor(now / 1000));
    return target.pull(
      body,
      timestamp,
      signScfCallback(process.env.SCF_CALLBACK_SECRET!, timestamp, body),
    );
  };
  const usePull = () => {
    process.env.SCF_DISPATCH_MODE = 'pull';
    delete process.env.SCF_SECRET_ID;
    delete process.env.SCF_SECRET_KEY;
    service = newService();
  };
  it('pull mode reserves atomically across replicas without CAM, preserves slots, and replays lost responses', async () => {
    usePull();
    process.env.SCF_MAX_CONCURRENT = '2';
    const a = await service.submit(input);
    const b = await service.submit({ ...input, videoId: 'second' });
    const replica = newService();
    const requestId = randomUUID();
    const results = await Promise.all([
      pull(service, requestId),
      pull(replica, requestId),
    ]);
    expect(results[0]).toEqual(results[1]);
    expect(results[0].status).toBe('task');
    expect(await redis.zcard('qrvidea:scf:slots')).toBe(1);
    expect(await pull(replica, requestId)).toEqual(results[0]);
    const other = await pull(replica);
    expect(other.status).toBe('task');
    expect(other).not.toEqual(results[0]);
    expect(await pull()).toEqual({ status: 'idle' });
    expect((await read(a.jobId)).status).toBe('invoking');
    expect((await read(b.jobId)).status).toBe('invoking');
    expect(invokeScf).not.toHaveBeenCalled();
  });
  it('pull mode recovers unclaimed reservations and applies completed results after restart without Invoke', async () => {
    usePull();
    const submitted = await service.submit(input);
    await pull();
    const first = await read(submitted.jobId);
    now += 31000;
    await service.tick();
    expect(invokeScf).not.toHaveBeenCalled();
    now = first.deadline + 1;
    await service.tick();
    expect((await read(first.jobId)).status).toBe('queued');
    now += 10001;
    await pull();
    const next = await read(first.jobId);
    expect(next.attempt).toBe(2);
    expect(next.dispatchId).not.toBe(first.dispatchId);
    await expect(callback(first, 'claim')).rejects.toThrow('Stale task');
    await callback(next, 'claim');
    await callback(next, 'complete', {
      outputs: [{ br: 1, size: 8, totalBytes: 30 }],
    });
    service = newService();
    await service.tick();
    expect((await read(first.jobId)).status).toBe('succeeded');
    expect(complete).toHaveBeenCalledTimes(1);
    expect(invokeScf).not.toHaveBeenCalled();
  });
  it('pull rejects forged, expired, malformed requests and disabled mode before reserving a job', async () => {
    usePull();
    const job = await service.submit(input);
    const body = { type: 'pull', requestId: randomUUID() };
    const timestamp = String(Math.floor(now / 1000));
    const sig = signScfCallback(
      process.env.SCF_CALLBACK_SECRET!,
      timestamp,
      body,
    );
    await expect(
      service.pull({ ...body, requestId: randomUUID() }, timestamp, sig),
    ).rejects.toThrow('Invalid SCF pull');
    await expect(
      service.pull({ ...body, requestId: '../bad' }, timestamp, sig),
    ).rejects.toThrow('Invalid pull request');
    now += 301000;
    await expect(service.pull(body, timestamp, sig)).rejects.toThrow(
      'Invalid SCF pull',
    );
    now -= 301000;
    process.env.SCF_DISPATCH_MODE = 'invoke';
    await expect(service.pull(body, timestamp, sig)).rejects.toThrow(
      'Invalid SCF pull',
    );
    expect((await read(job.jobId)).status).toBe('queued');
  });
  it('atomically deduplicates submissions and claims across API replicas', async () => {
    const jobs = await Promise.all([
      service.submit(input),
      service.submit(input),
    ]);
    expect(jobs[0].jobId).toBe(jobs[1].jobId);
    const replica = newService();
    await Promise.all([service.tick(), replica.tick()]);
    expect(invokeScf).toHaveBeenCalledTimes(1);
    const job = await read(jobs[0].jobId);
    const claims = await Promise.all([
      callback(job, 'claim'),
      callback(job, 'claim', {}, 'execution-2'),
    ]);
    expect(claims.map((x) => x.status).sort()).toEqual(['busy', 'claimed']);
  });
  it('enforces global concurrency and starts the next job after completion', async () => {
    const a = await launch();
    const b = await service.submit({ ...input, videoId: 'other-video' });
    await service.tick();
    expect(invokeScf).toHaveBeenCalledTimes(1);
    await callback(a, 'claim');
    await callback(a, 'complete', {
      outputs: [{ br: 1, size: 8, totalBytes: 30 }],
    });
    await service.tick();
    expect(complete).toHaveBeenCalledTimes(1);
    expect((await read(b.jobId)).status).toBe('invoking');
  });
  it('applies finished results before a backlog larger than one dispatch batch', async () => {
    const job = await launch();
    await callback(job, 'claim');
    for (let i = 0; i < 25; i++)
      await service.submit({ ...input, videoId: 'backlog-' + i });
    now += 1000;
    await callback(job, 'complete', {
      outputs: [{ br: 1, size: 8, totalBytes: 30 }],
    });
    await service.tick();
    expect((await read(job.jobId)).status).toBe('succeeded');
    expect(complete).toHaveBeenCalledTimes(1);
  });
  it('rejects tampered, expired and cross-execution callbacks', async () => {
    const job = await launch();
    const body = {
      jobId: job.jobId,
      dispatchId: job.dispatchId,
      executionId: 'execution-1',
      type: 'claim',
    };
    const timestamp = String(Math.floor(now / 1000));
    const signature = signScfCallback(
      process.env.SCF_CALLBACK_SECRET!,
      timestamp,
      body,
    );
    await expect(
      service.callback(
        { ...body, executionId: 'stolen' },
        timestamp,
        signature,
      ),
    ).rejects.toThrow('Invalid SCF');
    now += 301000;
    await expect(service.callback(body, timestamp, signature)).rejects.toThrow(
      'Invalid SCF',
    );
    now -= 301000;
    await callback(job, 'claim');
    await expect(
      callback(
        job,
        'complete',
        { outputs: [{ br: 1, size: 2, totalBytes: 4 }] },
        'other-execution',
      ),
    ).rejects.toThrow('Stale execution');
  });
  it('persists completion before DB work, survives a DB failure/restart and ignores duplicate success/failure', async () => {
    const job = await launch();
    await callback(job, 'claim');
    const outputs = [{ br: 1, size: 8, totalBytes: 30 }];
    await Promise.all([
      callback(job, 'complete', { outputs }),
      callback(job, 'complete', { outputs }),
    ]);
    await callback(job, 'fail', { code: 'LATE_ERROR' });
    expect((await read(job.jobId)).status).toBe('applying');
    complete.mockRejectedValueOnce(Error('temporary DB outage'));
    await service.tick();
    expect((await read(job.jobId)).status).toBe('applying');
    service = newService();
    now += 61000;
    await service.tick();
    expect((await read(job.jobId)).status).toBe('succeeded');
    expect(complete).toHaveBeenCalledTimes(2);
    expect(fail).not.toHaveBeenCalled();
    await callback(job, 'complete', { outputs });
    await service.tick();
    expect(complete).toHaveBeenCalledTimes(2);
  });
  it('retains uncertain Invoke state, accepts its callback and does not start another execution', async () => {
    jest.mocked(invokeScf).mockRejectedValueOnce(Error('response lost'));
    const job = await launch();
    await callback(job, 'claim');
    now += 31000;
    await service.tick();
    expect(invokeScf).toHaveBeenCalledTimes(1);
    expect((await read(job.jobId)).status).toBe('running');
  });
  it('recovers a killed function with a new fenced attempt and fails after three attempts', async () => {
    let job = await launch();
    const original = job;
    await callback(job, 'claim');
    now += 7321000;
    await service.tick();
    now += 11000;
    await service.tick();
    job = await read(job.jobId);
    expect(job.attempt).toBe(2);
    await expect(
      callback(original, 'complete', {
        outputs: [{ br: 1, size: 8, totalBytes: 30 }],
      }),
    ).rejects.toThrow('Stale task');
    await callback(job, 'claim');
    await callback(job, 'fail', { code: 'MEDIA_PROCESS_FAILED' });
    now += 11000;
    await service.tick();
    job = await read(job.jobId);
    expect(job.attempt).toBe(3);
    await callback(job, 'claim');
    await callback(job, 'fail');
    now += 11000;
    await service.tick();
    expect((await read(job.jobId)).status).toBe('failed');
    expect(fail).toHaveBeenCalledTimes(1);
  });
});
