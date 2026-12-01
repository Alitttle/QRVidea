import {
  Injectable,
  Logger,
  OnModuleDestroy,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { invokeScf, scfDispatchMode } from './scf.client';
import {
  isScfEncoder,
  ScfJob,
  ScfOutput,
  scfSegment,
  scfMp4Key,
  verifyScfCallback,
} from './scf.protocol';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { RustfsProvider } from '../storage/rustfs.provider';

const PREFIX = 'qrvidea:scf:';
const DUE = PREFIX + 'due';
const READY = PREFIX + 'ready';
const SLOTS = PREFIX + 'slots';
const RETENTION = 7 * 86400;
// Compare-and-set also maintains the durable due index atomically. A crashed process never loses a dequeued task.
const CAS = `if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end
if #KEYS==5 and redis.call('EXISTS',KEYS[5])==1 then return 0 end
local before=cjson.decode(ARGV[1]) local after=cjson.decode(ARGV[2])
if before.status=='queued' and after.status=='invoking' then
redis.call('ZREMRANGEBYSCORE',KEYS[3],'-inf',ARGV[7])
if redis.call('ZCARD',KEYS[3])>=tonumber(ARGV[8]) then return 0 end end
if after.status=='invoking' or after.status=='running' then redis.call('ZADD',KEYS[3],after.deadline,ARGV[4]) else redis.call('ZREM',KEYS[3],ARGV[4]) end
redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3])
if #KEYS==5 then redis.call('SET',KEYS[5],cjson.encode({status='task',event={jobId=after.jobId,dispatchId=after.dispatchId}}),'EX',600) end
if ARGV[5]=='1' then redis.call('ZREM',KEYS[2],ARGV[4]) redis.call('ZREM',KEYS[4],ARGV[4])
elseif after.status=='queued' then redis.call('ZREM',KEYS[2],ARGV[4]) redis.call('ZADD',KEYS[4],ARGV[6],ARGV[4])
else redis.call('ZREM',KEYS[4],ARGV[4]) redis.call('ZADD',KEYS[2],ARGV[6],ARGV[4]) end
return 1`;
type Handlers = {
  complete(job: ScfJob): Promise<void>;
  fail(job: ScfJob): Promise<void>;
  progress(job: ScfJob): Promise<void>;
};
@Injectable()
export class ScfTranscodeService implements OnModuleDestroy {
  private readonly logger = new Logger(ScfTranscodeService.name);
  private timer?: NodeJS.Timeout;
  private polling = false;
  private handlers?: Handlers;
  constructor(
    @InjectRedis() private readonly redis: Redis,
    @Optional() private readonly storageFactory?: StorageProviderFactory,
  ) {}

  start(handlers: Handlers): void {
    if (!isScfEncoder() || this.timer) return;
    scfDispatchMode(); // Fail startup rather than silently reverting to Docker.
    const maxConcurrent = Number(process.env.SCF_MAX_CONCURRENT || 1);
    if (
      !Number.isSafeInteger(maxConcurrent) ||
      maxConcurrent < 1 ||
      maxConcurrent > 20
    )
      throw Error('SCF_MAX_CONCURRENT must be 1-20');
    this.handlers = handlers;
    this.timer = setInterval(() => {
      this.tick().catch(() =>
        this.logger.error('SCF scheduler unavailable; durable jobs retained'),
      );
    }, 3000);
    this.timer.unref();
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
  async active(owner: string, videoId: string): Promise<ScfJob | null> {
    const id = await this.redis.get(PREFIX + `active:${owner}:${videoId}`);
    const job = id ? await this.read(id) : null;
    return job && job.status !== 'failed' ? job : null;
  }
  async submit(
    input: Pick<
      ScfJob,
      'owner' | 'videoId' | 'source' | 'duration' | 'variants'
    >,
  ): Promise<ScfJob> {
    scfDispatchMode();
    scfSegment(input.owner);
    scfSegment(input.videoId);
    const job: ScfJob = {
      ...input,
      jobId: randomUUID(),
      status: 'queued',
      attempt: 0,
      dispatchId: '',
      deadline: 0,
      due: Date.now(),
    };
    const activeKey = PREFIX + `active:${job.owner}:${job.videoId}`;
    const result = await this.redis.eval(
      `local old=redis.call('GET',KEYS[1])
if old then local data=redis.call('GET',ARGV[1]..old) if data and cjson.decode(data).status~='failed' then return data end end
redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[4])
redis.call('SET',ARGV[1]..ARGV[2],ARGV[3],'EX',ARGV[4])
redis.call('ZADD',KEYS[2],ARGV[5],ARGV[2]) return ARGV[3]`,
      2,
      activeKey,
      READY,
      PREFIX + 'job:',
      job.jobId,
      JSON.stringify(job),
      String(RETENTION),
      String(job.due),
    );
    const saved = JSON.parse(String(result)) as ScfJob;
    this.logger.log({
      type: 'scf-job-submitted',
      jobId: saved.jobId,
      videoId: saved.videoId,
      status: saved.status,
    });
    return saved;
  }
  private async read(id: string): Promise<ScfJob | null> {
    const raw = await this.redis.get(PREFIX + 'job:' + id);
    return raw ? (JSON.parse(raw) as ScfJob) : null;
  }
  private async change(
    before: ScfJob,
    after: ScfJob,
    pullKey?: string,
  ): Promise<boolean> {
    const terminal = ['succeeded', 'failed'].includes(after.status);
    const maxConcurrent = Number(process.env.SCF_MAX_CONCURRENT || 1);
    if (
      !Number.isSafeInteger(maxConcurrent) ||
      maxConcurrent < 1 ||
      maxConcurrent > 20
    )
      throw Error('SCF_MAX_CONCURRENT must be 1-20');
    return (
      Number(
        await this.redis.eval(
          CAS,
          pullKey ? 5 : 4,
          ...[
            PREFIX + 'job:' + before.jobId,
            DUE,
            SLOTS,
            READY,
            ...(pullKey ? [pullKey] : []),
          ],
          JSON.stringify(before),
          JSON.stringify(after),
          String(RETENTION),
          before.jobId,
          terminal ? '1' : '0',
          String(after.due),
          String(Date.now()),
          String(maxConcurrent),
        ),
      ) === 1
    );
  }
  async tick(): Promise<void> {
    if (!this.handlers || this.polling) return;
    this.polling = true;
    try {
      const [urgent, ready] = await Promise.all([
        this.redis.zrangebyscore(DUE, '-inf', Date.now(), 'LIMIT', 0, 20),
        process.env.SCF_DISPATCH_MODE === 'pull'
          ? Promise.resolve([] as string[])
          : this.redis.zrangebyscore(READY, '-inf', Date.now(), 'LIMIT', 0, 20),
      ]);
      // Completion/timeout recovery must not starve behind a large backlog waiting for a slot.
      for (const id of [...urgent, ...ready]) {
        try {
          await this.tickJob(id);
        } catch {
          this.logger.warn({ type: 'scf-job-retry', jobId: id });
        }
      }
    } finally {
      this.polling = false;
    }
  }
  private async tickJob(id: string): Promise<void> {
    const job = await this.read(id);
    if (!job) {
      await Promise.all([this.redis.zrem(DUE, id), this.redis.zrem(READY, id)]);
      return;
    }
    if (job.due > Date.now()) return;
    if (job.status === 'applying' || job.status === 'failing') {
      if (
        job.status === 'applying' &&
        job.applyUntil &&
        Date.now() > job.applyUntil
      ) {
        await this.change(job, {
          ...job,
          status: 'failing',
          error: 'SCF_RESULT_APPLY_TIMEOUT',
          due: Date.now(),
        });
        return;
      }
      const leased = { ...job, due: Date.now() + 60000 };
      if (!(await this.change(job, leased))) return;
      // A hung storage/DB request must not stop the scheduler indefinitely. Database assignments are replayable.
      let timer: NodeJS.Timeout | undefined;
      try {
        await Promise.race([
          job.status === 'applying'
            ? this.handlers!.complete(job)
            : this.handlers!.fail(job),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(Error('SCF_APPLY_TIMEOUT')), 45000);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
      await this.change(leased, {
        ...leased,
        status: job.status === 'applying' ? 'succeeded' : 'failed',
      });
      return;
    }
    if (job.status === 'running') {
      await this.retry(job, 'SCF_EXECUTION_EXPIRED');
      return;
    }
    if (job.status === 'invoking') {
      // An Invoke timeout has an unknown outcome. Reuse the same event; claim fencing admits only one execution.
      if (job.deadline <= Date.now()) {
        await this.retry(job, 'SCF_CLAIM_TIMEOUT');
        return;
      }
      if (process.env.SCF_DISPATCH_MODE === 'pull') {
        await this.change(job, { ...job, due: job.deadline });
        return;
      }
      const leased = { ...job, due: Date.now() + 30000 };
      if (await this.change(job, leased)) await this.invoke(leased);
      return;
    }
    if (job.status !== 'queued') {
      await this.redis.zrem(DUE, id);
      return;
    }
    if (process.env.SCF_DISPATCH_MODE === 'pull') return;
    const next: ScfJob = {
      ...job,
      status: 'invoking',
      attempt: job.attempt + 1,
      dispatchId: randomUUID(),
      executionId: undefined,
      due: Date.now() + 30000,
      deadline: Date.now() + 5 * 60000,
    };
    // JSON persistence drops undefined; keep the in-memory CAS representation identical.
    delete next.executionId;
    if (await this.change(job, next)) await this.invoke(next);
  }
  private async invoke(job: ScfJob): Promise<void> {
    try {
      await invokeScf({ jobId: job.jobId, dispatchId: job.dispatchId });
    } catch {
      this.logger.warn({
        type: 'scf-invoke-uncertain',
        jobId: job.jobId,
        attempt: job.attempt,
      });
    }
  }
  private async retry(job: ScfJob, code: string): Promise<void> {
    await this.change(job, {
      ...job,
      status: job.attempt >= 3 ? 'failing' : 'queued',
      error: code,
      due: Date.now() + 10000,
    });
  }
  async pull(
    body: Record<string, unknown>,
    timestamp: string,
    signature: string,
  ): Promise<Record<string, unknown>> {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      body.type !== 'pull' ||
      typeof body.requestId !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(body.requestId) ||
      Object.keys(body).length !== 2
    )
      throw new BadRequestException('Invalid pull request');
    if (
      !isScfEncoder() ||
      process.env.SCF_DISPATCH_MODE !== 'pull' ||
      !verifyScfCallback(
        process.env.SCF_CALLBACK_SECRET || '',
        timestamp,
        signature,
        body,
      )
    )
      throw new UnauthorizedException('Invalid SCF pull');
    const pullKey = PREFIX + 'pull:' + body.requestId;
    const saved = await this.redis.get(pullKey);
    if (saved) return JSON.parse(saved);
    const ids = await this.redis.zrangebyscore(
      READY,
      '-inf',
      Date.now(),
      'LIMIT',
      0,
      20,
    );
    for (const id of ids) {
      const job = await this.read(id);
      if (!job) {
        await this.redis.zrem(READY, id);
        continue;
      }
      if (job.status !== 'queued' || job.due > Date.now()) continue;
      const next: ScfJob = {
        ...job,
        status: 'invoking',
        attempt: job.attempt + 1,
        dispatchId: randomUUID(),
        due: Date.now() + 30000,
        deadline: Date.now() + 5 * 60000,
      };
      delete next.executionId;
      await this.change(job, next, pullKey);
      // The request mapping and job reservation commit together, including across replicas.
      const result = await this.redis.get(pullKey);
      if (result) return JSON.parse(result);
    }
    return { status: 'idle' };
  }
  async callback(
    body: Record<string, unknown>,
    timestamp: string,
    signature: string,
  ): Promise<Record<string, unknown>> {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      JSON.stringify(body).length > 65536
    )
      throw new BadRequestException('Invalid callback body');
    if (
      !isScfEncoder() ||
      !verifyScfCallback(
        process.env.SCF_CALLBACK_SECRET || '',
        timestamp,
        signature,
        body,
      )
    )
      throw new UnauthorizedException('Invalid SCF callback');
    const { jobId, dispatchId, executionId, type } = body;
    if (
      ![jobId, dispatchId, executionId].every(
        (id) => typeof id === 'string' && /^[\w-]{1,100}$/.test(id),
      )
    )
      throw new BadRequestException('Invalid task identity');
    for (let i = 0; i < 8; i++) {
      const job = await this.read(String(jobId));
      if (!job || job.dispatchId !== dispatchId)
        throw new ConflictException('Stale task');
      if (type === 'claim') {
        if (['succeeded', 'applying'].includes(job.status))
          return { status: 'completed' };
        if (job.status === 'running')
          return job.executionId === executionId
            ? { status: 'claimed', job }
            : { status: 'busy' };
        if (job.status !== 'invoking' || job.deadline < Date.now())
          return { status: 'stale' };
        const next: ScfJob = {
          ...job,
          status: 'running',
          executionId: String(executionId),
          deadline: Date.now() + 7320 * 1000,
          due: Date.now() + 7320 * 1000,
        };
        if (await this.change(job, next))
          return { status: 'claimed', job: next };
        continue;
      }
      if (job.executionId !== executionId)
        throw new ConflictException('Stale execution');
      if (type === 'complete' && ['applying', 'succeeded'].includes(job.status))
        return { status: 'accepted' };
      if (['succeeded', 'applying'].includes(job.status))
        return { status: 'completed' };
      if (job.status !== 'running' || job.deadline < Date.now())
        throw new ConflictException('Task not running');
      if (type === 'transfer') {
        const provider = this.storageFactory?.getProvider();
        if (!(provider instanceof RustfsProvider))
          throw new ConflictException('SCF storage unavailable');
        if (body.operation === 'download') {
          return {
            url: await provider.presignScfTransfer('video', job.source.key),
          };
        }
        if (
          body.operation !== 'upload' ||
          typeof body.key !== 'string' ||
          !Number.isSafeInteger(body.size) ||
          Number(body.size) < 1 ||
          Number(body.size) > 10 * 1024 ** 3
        )
          throw new BadRequestException('Invalid transfer request');
        const key = body.key;
        const allowed = job.variants.some((v) => {
          const base = scfMp4Key(job, v);
          if (
            key === base ||
            key === base + '/cover.jpg' ||
            key === base + '/index.m3u8'
          )
            return true;
          if (!key.startsWith(base + '/')) return false;
          const segment = /^seg-(\d{5})\.ts$/.exec(key.slice(base.length + 1));
          return (
            segment && Number(segment[1]) <= Math.ceil(job.duration / 4) + 10
          );
        });
        if (!allowed) throw new BadRequestException('Invalid output path');
        return {
          url: await provider.presignScfTransfer('mp4', key, Number(body.size)),
        };
      }
      if (type === 'complete') {
        const outputs = body.outputs as ScfOutput[];
        if (
          !Array.isArray(outputs) ||
          outputs.length !== job.variants.length ||
          new Set(outputs.map((x) => x?.br)).size !== outputs.length ||
          outputs.some(
            (x) =>
              !x ||
              !job.variants.some((v) => v.br === x.br) ||
              !Number.isSafeInteger(x.size) ||
              x.size <= 0 ||
              !Number.isSafeInteger(x.totalBytes) ||
              x.totalBytes < x.size,
          )
        )
          throw new BadRequestException('Invalid outputs');
        if (
          await this.change(job, {
            ...job,
            status: 'applying',
            outputs,
            applyUntil: Date.now() + 86400000,
            due: Date.now(),
          })
        ) {
          // The result is durable. Start applying it without delaying the callback response.
          void this.tick().catch(() =>
            this.logger.error('SCF result scheduler unavailable; durable job retained'),
          );
          return { status: 'accepted' };
        }
      } else if (type === 'fail') {
        const code =
          typeof body.code === 'string' && /^[A-Z_0-9]{1,80}$/.test(body.code)
            ? body.code
            : 'TRANSCODE_FAILED';
        if (
          await this.change(job, {
            ...job,
            status: job.attempt >= 3 ? 'failing' : 'queued',
            error: code,
            due: Date.now() + 10000,
          })
        )
          return { status: 'accepted' };
      } else if (type === 'heartbeat') {
        const n = Number(body.progress);
        if (!Number.isFinite(n) || n < 0 || n > 99)
          throw new BadRequestException('Invalid progress');
        const next = {
          ...job,
          progress: Math.max(job.progress || 0, Math.floor(n)),
        };
        if (await this.change(job, next)) {
          await this.handlers?.progress(next);
          return { status: 'accepted' };
        }
      } else throw new BadRequestException('Unknown SCF callback type');
    }
    throw new ConflictException('Concurrent callback; retry');
  }
}
