import { EncoderService } from './encoder.service';
import config from '../config';

describe('EncoderService.scheduleEncodeAfterUpload', () => {
  const queue = {
    videoPoolId: 'pool-1',
    userid: 'user-1',
    filePath: 'https://example.com/video.mp4',
    title: 'title',
    originalFilename: 'video.mp4',
  } as any;

  it('should skip when encoder is disabled', () => {
    const enabled = config.encoder.enabled;
    Object.defineProperty(config.encoder, 'enabled', { value: false });

    const service = Object.create(EncoderService.prototype) as EncoderService;
    const runEncodeForQueueItem = jest.fn();
    (service as any).runEncodeForQueueItem = runEncodeForQueueItem;

    service.scheduleEncodeAfterUpload(queue);

    expect(runEncodeForQueueItem).not.toHaveBeenCalled();

    Object.defineProperty(config.encoder, 'enabled', { value: enabled });
  });

  it('should start encode asynchronously when encoder is enabled', async () => {
    const enabled = config.encoder.enabled;
    Object.defineProperty(config.encoder, 'enabled', { value: true });

    const service = Object.create(EncoderService.prototype) as EncoderService;
    const runEncodeForQueueItem = jest
      .fn()
      .mockResolvedValue(undefined);
    (service as any).runEncodeForQueueItem = runEncodeForQueueItem;
    const logger = { error: jest.fn() };
    (service as any).logger = logger;

    service.scheduleEncodeAfterUpload(queue);
    await new Promise((resolve) => setImmediate(resolve));

    expect(runEncodeForQueueItem).toHaveBeenCalledWith(queue);
    expect(logger.error).not.toHaveBeenCalled();

    Object.defineProperty(config.encoder, 'enabled', { value: enabled });
  });

  it('should mark queue failed when async encode throws', async () => {
    const enabled = config.encoder.enabled;
    Object.defineProperty(config.encoder, 'enabled', { value: true });

    const service = Object.create(EncoderService.prototype) as EncoderService;
    const runEncodeForQueueItem = jest
      .fn()
      .mockRejectedValue(new Error('encode failed'));
    (service as any).runEncodeForQueueItem = runEncodeForQueueItem;
    const logger = { error: jest.fn() };
    (service as any).logger = logger;

    service.scheduleEncodeAfterUpload(queue);
    await new Promise((resolve) => setImmediate(resolve));

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'scheduleEncodeAfterUpload',
        videoPoolId: queue.videoPoolId,
      }),
    );

    Object.defineProperty(config.encoder, 'enabled', { value: enabled });
  });
});
