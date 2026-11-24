import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import * as k8s from '@kubernetes/client-node';
import * as path from 'path';
import config from '../config';
import { EncodeQueueItem, EncodeQueueService } from './encode-queue.service';
import { EncodeJobResources } from './job-runner.interface';
import { K8sJobRunner } from './k8s-job-runner';
import { isScfEncoder } from './scf.protocol';

const DISPATCH_INTERVAL_MS = 3000;

/**
 * 私有化 K8s 路径：从 Redis 队列出队，经 K8sJobRunner 创建 Job。
 * 并发上限用 ConfigMap/env 的 maxConcurrentEncodes（默认不 list nodes，避免要求集群级 RBAC）。
 * Compose 路径由常驻 encoder-worker 消费同一队列，本服务不运行。
 */
@Injectable()
export class EncodeDispatcherService {
  private readonly logger = new Logger(EncodeDispatcherService.name);
  private dispatching = false;
  private coreApi: k8s.CoreV1Api | null = null;
  private capacityEstimateWarnLogged = false;

  constructor(
    private readonly encodeQueue: EncodeQueueService,
    private readonly k8sJobRunner: K8sJobRunner,
  ) {
    this.coreApi = this.createCoreApi();
  }

  /** 仅 private + 非 compose 时由 Interval 触发 */
  isEnabled(): boolean {
    return !isScfEncoder() && config.deployMode === 'private' && config.deployTarget !== 'compose';
  }

  @Interval(DISPATCH_INTERVAL_MS)
  async tick(): Promise<void> {
    if (!this.isEnabled()) {
      return;
    }
    await this.dispatch();
  }

  async dispatch(): Promise<void> {
    if (this.dispatching) {
      return;
    }
    this.dispatching = true;
    try {
      const maxConcurrent = await this.resolveMaxConcurrent();
      let running = await this.encodeQueue.getRunningCount();
      while (running < maxConcurrent) {
        const task = await this.encodeQueue.dequeue();
        if (!task) {
          break;
        }
        const launched = await this.launchTask(task);
        if (!launched) {
          break;
        }
        running += 1;
      }
    } finally {
      this.dispatching = false;
    }
  }

  /**
   * 取配置上限与集群容量估算的较小值，保底 1。
   * VOD_MAX_CONCURRENT_ENCODES / encoder.maxConcurrentEncodes 为硬上限；
   * 若能读到节点 allocatable，再按单任务 CPU/内存估算可并发数。
   */
  async resolveMaxConcurrent(): Promise<number> {
    const configured = Math.max(1, config.encoder.maxConcurrentEncodes ?? 1);
    const fromCluster = await this.estimateClusterCapacity();
    if (fromCluster === null) {
      return configured;
    }
    return Math.max(1, Math.min(configured, fromCluster));
  }

  /**
   * 估算集群可同时跑的编码 Job 数。
   * 私有化默认跳过（无 list nodes 权限时会每 3s 刷 WARN）；失败返回 null → 用配置上限。
   */
  async estimateClusterCapacity(): Promise<number | null> {
    // 私有化 SA 仅有命名空间 Job 权限；list nodes 需 ClusterRole，共享集群不宜申请
    if (config.deployMode === 'private') {
      return null;
    }
    if (!this.coreApi) {
      return null;
    }
    try {
      const { body } = await this.coreApi.listNode();
      const nodes = body.items || [];
      let totalCpuMillis = 0;
      let totalMemoryMi = 0;
      for (const node of nodes) {
        if (node.spec?.unschedulable) {
          continue;
        }
        const alloc = node.status?.allocatable;
        if (!alloc) {
          continue;
        }
        totalCpuMillis += this.parseCpuToMillis(String(alloc.cpu || '0'));
        totalMemoryMi += this.parseMemoryToMi(String(alloc.memory || '0'));
      }
      // 预留约 20% 给系统与其它服务
      const usableCpu = Math.floor(totalCpuMillis * 0.8);
      const usableMem = Math.floor(totalMemoryMi * 0.8);
      const resources = this.getResources();
      const jobCpu = this.parseCpuToMillis(resources.requests.cpu);
      const jobMem = this.parseMemoryToMi(resources.requests.memory);
      if (jobCpu <= 0 || jobMem <= 0) {
        return null;
      }
      const byCpu = Math.floor(usableCpu / jobCpu);
      const byMem = Math.floor(usableMem / jobMem);
      return Math.max(1, Math.min(byCpu, byMem));
    } catch (error: unknown) {
      if (!this.capacityEstimateWarnLogged) {
        this.capacityEstimateWarnLogged = true;
        this.logger.warn({
          type: 'EncodeDispatcher.estimateClusterCapacity',
          error: error instanceof Error ? error.message : String(error),
          note: 'subsequent failures suppressed; using configured maxConcurrentEncodes',
        });
      }
      return null;
    }
  }

  parseCpuToMillis(cpu: string): number {
    if (cpu.endsWith('m')) {
      return parseInt(cpu.slice(0, -1), 10) || 0;
    }
    const cores = parseFloat(cpu);
    return Number.isFinite(cores) ? Math.floor(cores * 1000) : 0;
  }

  parseMemoryToMi(memory: string): number {
    const m = memory.trim();
    if (m.endsWith('Ki')) {
      return Math.floor(parseInt(m.slice(0, -2), 10) / 1024) || 0;
    }
    if (m.endsWith('Mi')) {
      return parseInt(m.slice(0, -2), 10) || 0;
    }
    if (m.endsWith('Gi')) {
      return (parseInt(m.slice(0, -2), 10) || 0) * 1024;
    }
    if (m.endsWith('Ti')) {
      return (parseInt(m.slice(0, -2), 10) || 0) * 1024 * 1024;
    }
    // bytes
    const bytes = parseInt(m, 10);
    return Number.isFinite(bytes) ? Math.floor(bytes / (1024 * 1024)) : 0;
  }

  private createCoreApi(): k8s.CoreV1Api | null {
    if (config.deployMode !== 'private') {
      return null;
    }
    try {
      const kc = new k8s.KubeConfig();
      const kubeConfigPath =
        config.encoder.kubeConfigPath ||
        process.env.KUBECONFIG ||
        path.join(__dirname, '../../.kube/config');
      if (process.env.KUBERNETES_SERVICE_HOST) {
        kc.loadFromCluster();
      } else {
        kc.loadFromFile(kubeConfigPath);
      }
      return kc.makeApiClient(k8s.CoreV1Api);
    } catch {
      return null;
    }
  }

  private async launchTask(task: EncodeQueueItem): Promise<boolean> {
    const jobName = task.name;
    try {
      await this.encodeQueue.addRunning(jobName);
      await this.k8sJobRunner.createEncodeJob(
        this.toEnv(task),
        this.getResources(),
      );
      this.logger.log({
        type: 'EncodeDispatcher.launch',
        jobName,
        id: task.id,
      });
      return true;
    } catch (error: unknown) {
      await this.encodeQueue.removeRunning(jobName);
      await this.encodeQueue.enqueue(task);
      this.logger.error({
        type: 'EncodeDispatcher.launchFailed',
        jobName,
        id: task.id,
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  toEnv(task: EncodeQueueItem): Record<string, string> {
    const env: Record<string, string> = {
      platform: task.platform || 'cuplayer',
      sourceUrl: task.sourceUrl,
      codecName: task.codecName || 'h264',
      vedioBitrate: String(task.vedioBitrate),
      audioBitrate: String(task.audioBitrate),
      width: String(task.width),
      height: String(task.height),
      sourceName: task.name,
      id: task.id,
      toEncode: task.toEncode || 'Y',
      accountId: task.accountId,
      token: task.token,
      NODE_ENV: process.env.NODE_ENV || 'development',
      failCount: String(task.failCount ?? 0),
      index: String(task.index ?? 0),
      br: String(task.br),
      startProgress: task.startProgress || '20',
      duration: String(task.duration),
      generateSprite: task.generateSprite,
      onlyGenerateSprite: task.onlyGenerateSprite || 'N',
      jobName: task.name,
    };

    // 私有化：Job 内必须走 RustFS，禁止回落到云端 COS 默认密钥
    if (config.deployMode === 'private') {
      const rustfs = config.rustfsConfig;
      env.STORAGE_PROVIDER = 'rustfs';
      env.DEPLOY_MODE = 'private';
      // 编码回调必须打集群内 API；Service 暴露的是 80→容器 3000（勿写 :3000）
      env.CALLBACK_BASE_URL =
        process.env.CALLBACK_BASE_URL ||
        process.env.VOD_ENCODER_CALLBACK_BASE_URL ||
        'http://api.vod-private.svc';
      env.RUSTFS_ENDPOINT =
        process.env.RUSTFS_ENDPOINT ||
        rustfs?.internalEndpoint ||
        'http://rustfs.vod-private.svc:9000';
      env.RUSTFS_INTERNAL_ENDPOINT =
        process.env.RUSTFS_INTERNAL_ENDPOINT ||
        rustfs?.internalEndpoint ||
        env.RUSTFS_ENDPOINT;
      env.RUSTFS_PUBLIC_ENDPOINT =
        process.env.RUSTFS_PUBLIC_ENDPOINT || rustfs?.publicEndpoint || '';
      // 避免 Worker 未注入 PUBLIC 时落到 private.ts 默认 127.0.0.1:9000，成功回调 URL 不可用
      if (
        !env.RUSTFS_PUBLIC_ENDPOINT ||
        /127\.0\.0\.1|localhost/i.test(env.RUSTFS_PUBLIC_ENDPOINT)
      ) {
        env.RUSTFS_PUBLIC_ENDPOINT = env.RUSTFS_ENDPOINT;
      }
      env.RUSTFS_ACCESS_KEY =
        process.env.RUSTFS_ACCESS_KEY || rustfs?.accessKey || '';
      env.RUSTFS_SECRET_KEY =
        process.env.RUSTFS_SECRET_KEY || rustfs?.secretKey || '';
      env.RUSTFS_REGION =
        process.env.RUSTFS_REGION || rustfs?.region || 'us-east-1';
      env.RUSTFS_BUCKET_MP4 =
        process.env.RUSTFS_BUCKET_MP4 || rustfs?.buckets?.mp4 || 'vod-mp4';
      env.RUSTFS_BUCKET_IMAGE =
        process.env.RUSTFS_BUCKET_IMAGE ||
        rustfs?.buckets?.material ||
        'vod-material';
    }

    return env;
  }

  getResources(): EncodeJobResources {
    const cpu = config.encoder.jobCpu || '4000m';
    const memory = config.encoder.jobMemory || '8192Mi';
    return {
      requests: { cpu, memory },
      limits: { cpu, memory },
    };
  }
}
