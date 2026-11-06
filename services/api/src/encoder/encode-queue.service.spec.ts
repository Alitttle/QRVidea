import {
  EncodeQueueItem,
  EncodeQueueService,
  ENCODE_QUEUE_KEY,
  ENCODE_RUNNING_KEY,
} from './encode-queue.service';

describe('EncodeQueueService', () => {
  let redis: {
    rpush: jest.Mock;
    lpop: jest.Mock;
    lindex: jest.Mock;
    llen: jest.Mock;
    sadd: jest.Mock;
    srem: jest.Mock;
    scard: jest.Mock;
    sismember: jest.Mock;
  };
  let service: EncodeQueueService;

  const sampleTask: EncodeQueueItem = {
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
    redis = {
      rpush: jest.fn().mockResolvedValue(1),
      lpop: jest.fn().mockResolvedValue(null),
      lindex: jest.fn().mockResolvedValue(null),
      llen: jest.fn().mockResolvedValue(0),
      sadd: jest.fn().mockResolvedValue(1),
      srem: jest.fn().mockResolvedValue(1),
      scard: jest.fn().mockResolvedValue(0),
      sismember: jest.fn().mockResolvedValue(0),
    };
    service = new EncodeQueueService(redis as any);
  });

  it('enqueue pushes JSON to cuplayer:encode:queue', async () => {
    await service.enqueue(sampleTask);
    expect(redis.rpush).toHaveBeenCalledWith(
      ENCODE_QUEUE_KEY,
      JSON.stringify(sampleTask),
    );
  });

  it('dequeue returns parsed item or null', async () => {
    expect(await service.dequeue()).toBeNull();

    redis.lpop.mockResolvedValueOnce(JSON.stringify(sampleTask));
    await expect(service.dequeue()).resolves.toEqual(sampleTask);
    expect(redis.lpop).toHaveBeenCalledWith(ENCODE_QUEUE_KEY);
  });

  it('peek reads head without removing', async () => {
    redis.lindex.mockResolvedValueOnce(JSON.stringify(sampleTask));
    await expect(service.peek()).resolves.toEqual(sampleTask);
    expect(redis.lindex).toHaveBeenCalledWith(ENCODE_QUEUE_KEY, 0);
  });

  it('tracks running jobs in Redis set', async () => {
    await service.addRunning(sampleTask.name);
    expect(redis.sadd).toHaveBeenCalledWith(
      ENCODE_RUNNING_KEY,
      sampleTask.name,
    );

    redis.scard.mockResolvedValueOnce(2);
    await expect(service.getRunningCount()).resolves.toBe(2);

    await service.removeRunning(sampleTask.name);
    expect(redis.srem).toHaveBeenCalledWith(
      ENCODE_RUNNING_KEY,
      sampleTask.name,
    );
  });

  it('queueLength uses llen', async () => {
    redis.llen.mockResolvedValueOnce(3);
    await expect(service.queueLength()).resolves.toBe(3);
    expect(redis.llen).toHaveBeenCalledWith(ENCODE_QUEUE_KEY);
  });

  it('dequeue returns null for invalid JSON', async () => {
    redis.lpop.mockResolvedValueOnce('not-json');
    await expect(service.dequeue()).resolves.toBeNull();
  });
});
