import { VideoModerationService } from './video-moderation.service';
import {
  VideoPoolEntityFactory,
  VideoPoolAll,
} from '../video/entity/video_pool.entity';
import { RustfsProvider } from '../storage/rustfs.provider';
import config from '../config';

describe('content detection publication workflow', () => {
  const oldEnv = { ...process.env },
    oldMode = config.deployMode;
  beforeEach(() => {
    Object.assign(process.env, {
      QRVIDEA_MODERATION_ENABLED: 'true',
      QRVIDEA_VM_SECRET_ID: 'test-id',
      QRVIDEA_VM_SECRET_KEY: 'test-key',
      QRVIDEA_VM_REGION: 'ap-guangzhou',
      QRVIDEA_VM_BIZ_TYPE: 'qrvidea_test',
    });
    config.deployMode = 'private';
  });
  afterEach(() => {
    process.env = { ...oldEnv };
    config.deployMode = oldMode;
    jest.restoreAllMocks();
  });

  function fixture(state = 'checking') {
    const now = Date.now();
    const source =
      'https://storage.test/vod-mp4/owner/video/scf/job/run/640_360_0.mp4';
    const job: any = {
      job_id: 'job',
      video_pool_id: 'video',
      userid: 'owner',
      biz_type: 'qrvidea_test',
      state,
      source_url: source,
      provider_task_id: state === 'checking' ? 'task' : null,
      created_at: now,
      deadline: now + 600000,
      lease_until: 0,
      lease_token: null,
      updated_at: now,
    };
    const video: any = {
      video_pool_id: 'video',
      userid: 'owner',
      status: 50,
      ext: JSON.stringify({ scf_job_id: 'job', default_videolink: source }),
      field2: '{}',
    };
    const audit: unknown[][] = [];
    const faults = { audit: false };
    const repo = {
      findOne: jest.fn(async () => ({ ...video })),
      update: jest.fn(async (where, update) => {
        if (where.status !== undefined && where.status !== video.status)
          return { affected: 0 };
        Object.assign(video, update);
        return { affected: 1 };
      }),
    };
    const all = { update: jest.fn(async () => ({ affected: 1 })) };
    jest
      .spyOn(VideoPoolEntityFactory, 'getRepository')
      .mockReturnValue(repo as never);
    const query = jest.fn(async (sql: string, args: any[] = []) => {
      if (sql.includes('SELECT *') && sql.includes('FOR UPDATE'))
        return [{ ...job }];
      if (sql.includes('SELECT *'))
        return ['queued', 'submitting', 'checking', 'publishing'].includes(
          job.state,
        ) && job.lease_until < Date.now()
          ? [{ ...job }]
          : [];
      if (sql.includes('SET lease_until = ?')) {
        if (job.lease_until >= args[3]) return { affectedRows: 0 };
        job.lease_until = args[0];
        job.lease_token = args[1];
        return { affectedRows: 1 };
      }
      if (sql.includes('SET lease_until = 0')) {
        if (job.lease_token === args[1]) {
          job.lease_until = 0;
          job.lease_token = null;
        }
        return { affectedRows: 1 };
      }
      if (sql.includes("SET state = 'submitting'")) {
        job.state = 'submitting';
        return { affectedRows: 1 };
      }
      if (sql.includes("SET state = 'checking'")) {
        job.state = 'checking';
        job.provider_task_id = args[0];
        return { affectedRows: 1 };
      }
      if (sql.includes("SET state = 'publishing'")) {
        job.state = 'publishing';
        job.evidence = args[0];
        return { affectedRows: 1 };
      }
      if (sql.includes("SET state = 'superseded'")) {
        job.state = 'superseded';
        return { affectedRows: 1 };
      }
      if (sql.includes('SET state = ?')) {
        if (job.lease_token !== args[5]) return { affectedRows: 0 };
        job.state = args[0];
        job.reason = args[1];
        if (args[2]) job.evidence = args[2];
        return { affectedRows: 1 };
      }
      if (sql.includes('INSERT INTO video_review_log')) {
        if (faults.audit) throw Error('audit database unavailable');
        audit.push(args);
        return { affectedRows: 1 };
      }
      return { affectedRows: 1 };
    });
    const manager = {
      query,
      getRepository: (entity: unknown) =>
        entity === VideoPoolAll ? all : repo,
    };
    const db = {
      query,
      transaction: jest.fn(async (fn) => {
        const before = {
          video: { ...video },
          job: { ...job },
          audit: audit.length,
        };
        try {
          return await fn(manager);
        } catch (error) {
          Object.assign(video, before.video);
          Object.assign(job, before.job);
          audit.length = before.audit;
          throw error;
        }
      }),
    };
    const result = {
      TaskId: 'task',
      DataId: 'job',
      BizType: 'qrvidea_test',
      Type: 'VIDEO',
      Status: 'FINISH',
      Suggestion: 'Pass',
      Labels: [],
      RequestId: 'request',
    };
    const client = {
      create: jest.fn(async () => 'task'),
      describe: jest.fn(async () => result),
    };
    const provider = Object.create(RustfsProvider.prototype);
    provider.parseObjectRef = jest.fn(() => ({
      bucket: 'mp4',
      key: 'owner/video/scf/job/run/640_360_0.mp4',
    }));
    provider.presignGet = jest.fn(
      async () => 'https://storage.test/signed-source',
    );
    const cache = { cleanVideoCache: jest.fn(async () => {}) };
    const storage = { getProvider: () => provider };
    const service = new VideoModerationService(
      db as never,
      client as never,
      storage as never,
      cache as never,
    );
    return {
      service,
      db,
      client,
      result,
      job,
      video,
      repo,
      all,
      audit,
      cache,
      provider,
      storage,
      faults,
    };
  }

  it('publishes only a final matching Pass, updates both video tables and writes one audit entry', async () => {
    const f = fixture();
    await f.service.tick();
    await f.service.tick();
    expect(f.video.status).toBe(61);
    expect(f.job.state).toBe('published');
    expect(f.all.update).toHaveBeenCalledTimes(1);
    expect(f.audit).toHaveLength(1);
    expect(f.cache.cleanVideoCache).toHaveBeenCalledWith('video');
    expect(JSON.parse(f.job.evidence)).toMatchObject({
      taskId: 'task',
      suggestion: 'Pass',
    });
    expect(f.job.evidence).not.toContain('https:');
  });

  it.each(['Review', 'Block'])(
    'keeps %s pending for an administrator and retains evidence',
    async (Suggestion) => {
      const f = fixture();
      f.result.Suggestion = Suggestion;
      await f.service.tick();
      expect(f.job.state).toBe('manual');
      expect(f.video.status).toBe(50);
      expect(f.audit).toHaveLength(0);
      expect(f.job.evidence).toContain(Suggestion);
    },
  );

  it('keeps timeouts and provider failures pending instead of approving', async () => {
    const f = fixture();
    f.client.describe.mockRejectedValue(Error('sensitive-provider-error'));
    await f.service.tick();
    expect(f.video.status).toBe(50);
    expect(f.job.state).toBe('manual');
    const timed = fixture();
    timed.job.deadline = Date.now() - 1;
    await timed.service.tick();
    expect(timed.job.reason).toBe('detection_timeout');
    expect(timed.client.describe).not.toHaveBeenCalled();
  });

  it('waits for the provider’s terminal result without changing publication status', async () => {
    const f = fixture();
    f.result.Status = 'RUNNING';
    await f.service.tick();
    expect(f.job.state).toBe('checking');
    expect(f.video.status).toBe(50);
  });

  it.each(['TaskId', 'DataId', 'BizType'])(
    'refuses a result for a different %s',
    async (field) => {
      const f = fixture();
      (f.result as any)[field] = 'other';
      await f.service.tick();
      expect(f.job.reason).toBe('provider_result_mismatch');
      expect(f.video.status).toBe(50);
    },
  );

  it.each([51, 53, 60, 61, -1])(
    'does not replace a manual decision or deleted video (%s)',
    async (status) => {
      const f = fixture();
      f.video.status = status;
      await f.service.tick();
      expect(f.video.status).toBe(status);
      expect(f.job.state).toBe('superseded');
      expect(f.client.describe).not.toHaveBeenCalled();
    },
  );

  it('ignores detection results for a previous transcode or changed media URL', async () => {
    const f = fixture();
    f.video.ext = JSON.stringify({
      scf_job_id: 'new-job',
      default_videolink: f.job.source_url,
    });
    await f.service.tick();
    expect(f.job.state).toBe('superseded');
    expect(f.video.status).toBe(50);
  });

  it('rechecks the locked video if manual rejection happens while the provider request is running', async () => {
    const f = fixture();
    f.client.describe.mockImplementation(async () => {
      f.video.status = 51;
      return f.result;
    });
    await f.service.tick();
    expect(f.video.status).toBe(51);
    expect(f.audit).toHaveLength(0);
  });

  it('does not submit the same queued job twice, including after restarting its worker', async () => {
    const f = fixture('queued');
    await f.service.tick();
    expect(f.job.state).toBe('checking');
    await f.service.tick();
    expect(f.client.create).toHaveBeenCalledTimes(1);
    expect(f.provider.presignGet).toHaveBeenCalledWith(
      expect.objectContaining({ publicEndpoint: true, expiresIn: 900 }),
    );
    const interrupted = fixture('submitting');
    await interrupted.service.tick();
    expect(interrupted.client.create).not.toHaveBeenCalled();
    expect(interrupted.job.state).toBe('manual');
  });

  it('allows only one replica to create a provider task', async () => {
    const f = fixture('queued');
    const replica = new VideoModerationService(
      f.db as never,
      f.client as never,
      f.storage as never,
      f.cache as never,
    );
    await Promise.all([f.service.tick(), replica.tick()]);
    expect(f.client.create).toHaveBeenCalledTimes(1);
  });

  it('retries cache invalidation after a crash without publishing or logging twice', async () => {
    const f = fixture();
    f.cache.cleanVideoCache.mockRejectedValueOnce(Error('redis unavailable'));
    await f.service.tick();
    expect(f.job.state).toBe('publishing');
    await f.service.tick();
    expect(f.job.state).toBe('published');
    expect(f.audit).toHaveLength(1);
  });

  it('rolls back publication if writing the mandatory audit record fails', async () => {
    const f = fixture();
    f.faults.audit = true;
    await f.service.tick();
    expect(f.video.status).toBe(50);
    expect(f.audit).toHaveLength(0);
  });

  it('is disabled by default and never queues old videos by scanning the database', async () => {
    const f = fixture();
    delete process.env.QRVIDEA_MODERATION_ENABLED;
    await f.service.tick();
    await f.service.enqueue({ jobId: 'job', owner: 'owner', videoId: 'video' });
    expect(f.db.query).not.toHaveBeenCalled();
    expect(f.client.describe).not.toHaveBeenCalled();
  });

  it('keeps a completed transcode successful when the moderation table or credentials are unavailable', async () => {
    const f = fixture();
    f.db.query.mockRejectedValue(Error('missing table'));
    await expect(
      f.service.enqueue({ jobId: 'job', owner: 'owner', videoId: 'video' }),
    ).resolves.toBeUndefined();
    delete process.env.QRVIDEA_VM_SECRET_KEY;
    await expect(
      f.service.enqueue({ jobId: 'job', owner: 'owner', videoId: 'video' }),
    ).resolves.toBeUndefined();
    expect(f.video.status).toBe(50);
  });
});
