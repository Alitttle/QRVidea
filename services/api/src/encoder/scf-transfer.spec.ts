import { ScfTranscodeService } from './scf-transcode.service';
import { ScfJob, signScfCallback, scfMp4Key } from './scf.protocol';
import { RustfsProvider } from '../storage/rustfs.provider';

describe('SCF authenticated transfer authorization', () => {
  const oldEnv = { ...process.env };
  const secret = 'fixture-business-secret-at-least-32';
  const sign = jest.fn().mockResolvedValue('https://example.test/signed');
  const provider = Object.assign(Object.create(RustfsProvider.prototype), {
    presignScfTransfer: sign,
  });
  const job: ScfJob = {
    jobId: 'job',
    owner: 'owner',
    videoId: 'video',
    source: { bucket: 'video', key: 'upload/source.mp4', bytes: 6 },
    duration: 20,
    variants: [
      { br: 1, width: 640, height: 360, bitrate: 400, audioBitrate: 64 },
    ],
    status: 'running',
    attempt: 1,
    dispatchId: 'dispatch',
    executionId: 'execution',
    due: Date.now() + 7320000,
    deadline: Date.now() + 7320000,
  };
  const get = jest.fn();
  const service = new ScfTranscodeService(
    { get } as any,
    { getProvider: () => provider } as any,
  );
  const call = (data: Record<string, unknown>, valid = true) => {
    const body = {
      jobId: job.jobId,
      dispatchId: job.dispatchId,
      executionId: job.executionId,
      type: 'transfer',
      ...data,
    };
    const timestamp = String(Math.floor(Date.now() / 1000));
    return service.callback(
      body,
      timestamp,
      valid ? signScfCallback(secret, timestamp, body) : '0'.repeat(64),
    );
  };
  beforeEach(() => {
    process.env.VOD_ENCODER_BACKEND = 'scf';
    process.env.SCF_CALLBACK_SECRET = secret;
    get.mockReset().mockResolvedValue(JSON.stringify(job));
    sign.mockClear();
  });
  afterAll(() => {
    process.env = oldEnv;
  });
  it('signs only the stored source and the current execution outputs', async () => {
    await call({ operation: 'download', key: 'ignored-client-source' });
    expect(sign).toHaveBeenLastCalledWith('video', 'upload/source.mp4');
    const base = scfMp4Key(job, job.variants[0]);
    for (const key of [
      base,
      base + '/index.m3u8',
      base + '/cover.jpg',
      base + '/seg-00000.ts',
    ]) {
      await call({ operation: 'upload', key, size: 123 });
      expect(sign).toHaveBeenLastCalledWith('mp4', key, 123);
    }
  });
  it('rejects foreign paths, unknown variants, excessive segments and invalid sizes before signing', async () => {
    const base = scfMp4Key(job, job.variants[0]);
    for (const key of [
      'other-owner/file',
      base.replace('/execution/', '/stale/'),
      base + '/../other',
      base + '/seg-99999.ts',
      base + '/other',
    ])
      await expect(
        call({ operation: 'upload', key, size: 123 }),
      ).rejects.toThrow('Invalid output path');
    await expect(
      call({ operation: 'upload', key: base, size: 0 }),
    ).rejects.toThrow('Invalid transfer request');
    expect(sign).not.toHaveBeenCalled();
  });
  it('rejects forged signatures, stale executions and expired jobs before signing', async () => {
    await expect(call({ operation: 'download' }, false)).rejects.toThrow(
      'Invalid SCF callback',
    );
    await expect(
      call({ operation: 'download', executionId: 'stale' }),
    ).rejects.toThrow('Stale execution');
    get.mockResolvedValue(JSON.stringify({ ...job, deadline: Date.now() - 1 }));
    await expect(call({ operation: 'download' })).rejects.toThrow(
      'Task not running',
    );
    expect(sign).not.toHaveBeenCalled();
  });

  it('wakes the result scheduler after storing a verified callback, without waiting for it', async () => {
    const persist = jest.spyOn(service as any, 'change').mockResolvedValue(true);
    const wake = jest.spyOn(service, 'tick').mockImplementation(
      () => new Promise<void>(() => undefined),
    );
    const outputs = [{ br: 1, size: 25, totalBytes: 40 }];
    try {
      await expect(call({ type: 'complete', outputs })).resolves.toEqual({
        status: 'accepted',
      });
      expect(persist).toHaveBeenCalledWith(
        job,
        expect.objectContaining({ status: 'applying', outputs }),
      );
      expect(wake).toHaveBeenCalledTimes(1);
      expect(persist.mock.invocationCallOrder[0]).toBeLessThan(
        wake.mock.invocationCallOrder[0],
      );
    } finally {
      persist.mockRestore();
      wake.mockRestore();
    }
  });
});
