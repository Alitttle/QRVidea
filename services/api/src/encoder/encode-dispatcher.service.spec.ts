import { EncodeDispatcherService } from './encode-dispatcher.service';
import { EncodeQueueItem, EncodeQueueService } from './encode-queue.service';
import { K8sJobRunner } from './k8s-job-runner';
import config from '../config';

describe('EncodeDispatcherService', () => {
  let encodeQueue: jest.Mocked<Pick<
    EncodeQueueService,
    | 'dequeue'
    | 'enqueue'
    | 'getRunningCount'
    | 'addRunning'
    | 'removeRunning'
  >>;
  let k8sJobRunner: jest.Mocked<Pick<K8sJobRunner, 'createEncodeJob'>>;
  let service: EncodeDispatcherService;

  const task: EncodeQueueItem = {
    sourceUrl: 'https://example.com/a.mp4',
    name: 'cuplayer-encoder-vid-640-360',
    accountId: 'user-1',
    id: 'vid',
    failCount: 0,
    index: 0,
    codecName: 'h264',
    vedioBitrate: 400,
    audioBitrate: 64,
    width: 640,
    height: 360,
    br: 1,
    token: 'tok',
    duration: 120,
    generateSprite: 'Y',
  };

  beforeEach(() => {
    encodeQueue = {
      dequeue: jest.fn().mockResolvedValue(null),
      enqueue: jest.fn().mockResolvedValue(undefined),
      getRunningCount: jest.fn().mockResolvedValue(0),
      addRunning: jest.fn().mockResolvedValue(undefined),
      removeRunning: jest.fn().mockResolvedValue(undefined),
    };
    k8sJobRunner = {
      createEncodeJob: jest.fn().mockResolvedValue(undefined),
    };
    service = new EncodeDispatcherService(
      encodeQueue as any,
      k8sJobRunner as any,
    );
  });

  it('isEnabled only for private non-compose', () => {
    const prevMode = config.deployMode;
    const prevTarget = config.deployTarget;
    Object.defineProperty(config, 'deployMode', {
      value: 'private',
      configurable: true,
    });
    Object.defineProperty(config, 'deployTarget', {
      value: 'k8s',
      configurable: true,
    });
    expect(service.isEnabled()).toBe(true);

    Object.defineProperty(config, 'deployTarget', {
      value: 'compose',
      configurable: true,
    });
    expect(service.isEnabled()).toBe(false);

    Object.defineProperty(config, 'deployMode', {
      value: 'cloud',
      configurable: true,
    });
    Object.defineProperty(config, 'deployTarget', {
      value: 'k8s',
      configurable: true,
    });
    expect(service.isEnabled()).toBe(false);

    Object.defineProperty(config, 'deployMode', {
      value: prevMode,
      configurable: true,
    });
    Object.defineProperty(config, 'deployTarget', {
      value: prevTarget,
      configurable: true,
    });
  });

  it('tick skips dispatch when disabled', async () => {
    jest.spyOn(service, 'isEnabled').mockReturnValue(false);
    const dispatch = jest.spyOn(service, 'dispatch').mockResolvedValue();
    await service.tick();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('estimateClusterCapacity skips listNode in private mode', async () => {
    const prev = config.deployMode;
    Object.defineProperty(config, 'deployMode', {
      value: 'private',
      configurable: true,
    });
    const listNode = jest.fn();
    (service as any).coreApi = { listNode };

    await expect(service.estimateClusterCapacity()).resolves.toBeNull();
    expect(listNode).not.toHaveBeenCalled();

    Object.defineProperty(config, 'deployMode', {
      value: prev,
      configurable: true,
    });
  });

  it('dispatch launches up to maxConcurrentEncodes', async () => {
    const prev = config.encoder.maxConcurrentEncodes;
    Object.defineProperty(config.encoder, 'maxConcurrentEncodes', {
      value: 2,
      configurable: true,
    });

    encodeQueue.getRunningCount.mockResolvedValue(0);
    encodeQueue.dequeue
      .mockResolvedValueOnce(task)
      .mockResolvedValueOnce({
        ...task,
        name: 'cuplayer-encoder-vid-1280-720',
        width: 1280,
        height: 720,
        br: 2,
      })
      .mockResolvedValueOnce(null);

    await service.dispatch();

    expect(k8sJobRunner.createEncodeJob).toHaveBeenCalledTimes(2);
    expect(encodeQueue.addRunning).toHaveBeenCalledWith(task.name);
    expect(encodeQueue.addRunning).toHaveBeenCalledWith(
      'cuplayer-encoder-vid-1280-720',
    );

    Object.defineProperty(config.encoder, 'maxConcurrentEncodes', {
      value: prev,
      configurable: true,
    });
  });

  it('dispatch does not launch when already at concurrency limit', async () => {
    const prev = config.encoder.maxConcurrentEncodes;
    Object.defineProperty(config.encoder, 'maxConcurrentEncodes', {
      value: 1,
      configurable: true,
    });
    encodeQueue.getRunningCount.mockResolvedValue(1);

    await service.dispatch();

    expect(encodeQueue.dequeue).not.toHaveBeenCalled();
    expect(k8sJobRunner.createEncodeJob).not.toHaveBeenCalled();

    Object.defineProperty(config.encoder, 'maxConcurrentEncodes', {
      value: prev,
      configurable: true,
    });
  });

  it('re-enqueues and clears running when createEncodeJob fails', async () => {
    encodeQueue.getRunningCount.mockResolvedValue(0);
    encodeQueue.dequeue.mockResolvedValueOnce(task);
    k8sJobRunner.createEncodeJob.mockRejectedValueOnce(new Error('k8s down'));

    await service.dispatch();

    expect(encodeQueue.removeRunning).toHaveBeenCalledWith(task.name);
    expect(encodeQueue.enqueue).toHaveBeenCalledWith(task);
  });

  it('toEnv maps queue item fields to encoder container env', () => {
    const env = service.toEnv(task);
    expect(env).toMatchObject({
      sourceUrl: task.sourceUrl,
      sourceName: task.name,
      jobName: task.name,
      id: task.id,
      accountId: task.accountId,
      width: '640',
      height: '360',
      generateSprite: 'Y',
      onlyGenerateSprite: 'N',
    });
  });

  it('toEnv injects STORAGE_PROVIDER=rustfs and RUSTFS_* when private', () => {
    const prevMode = config.deployMode;
    const prevRustfs = config.rustfsConfig;
    Object.defineProperty(config, 'deployMode', {
      value: 'private',
      configurable: true,
    });
    Object.defineProperty(config, 'rustfsConfig', {
      value: {
        internalEndpoint: 'http://rustfs.vod-private.svc:9000',
        publicEndpoint: 'http://127.0.0.1:30900',
        accessKey: 'ak',
        secretKey: 'sk',
        region: 'us-east-1',
        buckets: { video: 'vod-upload', mp4: 'vod-mp4', material: 'vod-material' },
      },
      configurable: true,
    });

    const env = service.toEnv(task);
    expect(env.STORAGE_PROVIDER).toBe('rustfs');
    expect(env.CALLBACK_BASE_URL).toBe('http://api.vod-private.svc');
    expect(env.RUSTFS_ACCESS_KEY).toBe('ak');
    expect(env.RUSTFS_SECRET_KEY).toBe('sk');
    expect(env.RUSTFS_ENDPOINT).toContain('rustfs');
    expect(env.RUSTFS_BUCKET_MP4).toBe('vod-mp4');

    Object.defineProperty(config, 'deployMode', {
      value: prevMode,
      configurable: true,
    });
    Object.defineProperty(config, 'rustfsConfig', {
      value: prevRustfs,
      configurable: true,
    });
  });

  it('getResources uses encoder jobCpu/jobMemory', () => {
    const prevCpu = config.encoder.jobCpu;
    const prevMem = config.encoder.jobMemory;
    Object.defineProperty(config.encoder, 'jobCpu', {
      value: '2000m',
      configurable: true,
    });
    Object.defineProperty(config.encoder, 'jobMemory', {
      value: '4096Mi',
      configurable: true,
    });

    expect(service.getResources()).toEqual({
      requests: { cpu: '2000m', memory: '4096Mi' },
      limits: { cpu: '2000m', memory: '4096Mi' },
    });

    Object.defineProperty(config.encoder, 'jobCpu', {
      value: prevCpu,
      configurable: true,
    });
    Object.defineProperty(config.encoder, 'jobMemory', {
      value: prevMem,
      configurable: true,
    });
  });

  it('parseCpuToMillis and parseMemoryToMi handle k8s quantity formats', () => {
    expect(service.parseCpuToMillis('4000m')).toBe(4000);
    expect(service.parseCpuToMillis('2')).toBe(2000);
    expect(service.parseMemoryToMi('8192Mi')).toBe(8192);
    expect(service.parseMemoryToMi('8Gi')).toBe(8192);
    expect(service.parseMemoryToMi('1048576Ki')).toBe(1024);
  });

  it('resolveMaxConcurrent takes min of config and cluster estimate', async () => {
    const prev = config.encoder.maxConcurrentEncodes;
    Object.defineProperty(config.encoder, 'maxConcurrentEncodes', {
      value: 5,
      configurable: true,
    });
    jest.spyOn(service, 'estimateClusterCapacity').mockResolvedValue(2);
    expect(await service.resolveMaxConcurrent()).toBe(2);
    jest.spyOn(service, 'estimateClusterCapacity').mockResolvedValue(null);
    expect(await service.resolveMaxConcurrent()).toBe(5);
    Object.defineProperty(config.encoder, 'maxConcurrentEncodes', {
      value: prev,
      configurable: true,
    });
  });
});
