import { TrashVideoQueueService } from './trash-video-queue.service';
import { VideoPoolEntityFactory } from './entity/video_pool.entity';
import { PermanentDeleteVideoRow } from './type';

describe('TrashVideoQueueService.truncateVideoBatch', () => {
  const stubVideo: PermanentDeleteVideoRow = {
    video_pool_id: 'sf472ab8b6a1b2c3d4e5f6a7b8c9d0e1',
    ext: JSON.stringify({
      intro: '<p>embed desc</p>',
      prev_status: 1,
    }),
    catatree: '',
    size: 0,
    cataid: '1',
    storage_type: 'ab',
    userid: 'sf472ab8b6',
  };

  it('deletes a stub recycle-bin video without writing delete_video_record', async () => {
    const query = jest.fn().mockResolvedValue(undefined);
    const deleteRow = jest.fn().mockResolvedValue({ affected: 1 });
    const manager = {
      query,
      getRepository: jest.fn().mockReturnValue({ delete: deleteRow }),
    };
    const dataSource = {
      transaction: jest.fn(async (fn: (m: typeof manager) => Promise<void>) =>
        fn(manager),
      ),
    };

    jest.spyOn(VideoPoolEntityFactory, 'getRepository').mockReturnValue({
      target: function VideoPoolS() {},
    } as never);

    const service = new TrashVideoQueueService(
      dataSource as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const count = await service.truncateVideoBatch('sf472ab8b6', [stubVideo]);

    expect(count).toBe(1);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('REPLACE INTO delete_video_queue');
    expect(sql).not.toContain('delete_video_record');
    expect(params[0]).toBe(stubVideo.video_pool_id);
    expect(params[11]).toBe(0);
    expect(deleteRow).toHaveBeenCalledTimes(1);
    expect(VideoPoolEntityFactory.getRepository).toHaveBeenCalledWith(
      'sf472ab8b6',
    );
  });
});

describe('TrashVideoQueueService trial cleanup', () => {
  let service: TrashVideoQueueService;
  let queue: { find: jest.Mock; delete: jest.Mock };
  let releaseUpload: jest.Mock;

  beforeEach(() => {
    queue = {
      find: jest.fn().mockResolvedValue([{ videoPoolId: 'video', userid: 'owner' }]),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    releaseUpload = jest.fn().mockResolvedValue(undefined);
    service = Object.create(TrashVideoQueueService.prototype);
    Object.assign(service, {
      polyvDataSource: { getRepository: () => ({ delete: jest.fn().mockResolvedValue({ affected: 1 }) }) },
      deleteVideoQueueRepository: queue,
      videoSettingRepository: { delete: jest.fn().mockResolvedValue({ affected: 1 }) },
      materialService: { deleteMaterialByVideoPoolId: jest.fn().mockResolvedValue(undefined) },
      cacheManagerService: { cleanVideoCache: jest.fn().mockResolvedValue(undefined) },
      trialService: { releaseUpload },
    });
  });

  it('releases the source reservation before acknowledging permanent deletion', async () => {
    releaseUpload.mockImplementation(async () => { expect(queue.delete).not.toHaveBeenCalled(); });
    await service.handleVideoQueue('owner', ['video']);
    expect(releaseUpload).toHaveBeenCalledWith('owner', 'video');
    expect(queue.delete).toHaveBeenCalledWith({ videoPoolId: 'video' });
  });

  it('keeps the durable cleanup item if ledger cleanup fails, and can retry it', async () => {
    releaseUpload.mockRejectedValueOnce(new Error('ledger unavailable'));
    await service.handleVideoQueue('owner', ['video']);
    expect(queue.delete).not.toHaveBeenCalled();
    await service.handleVideoQueue('owner', ['video']);
    expect(releaseUpload).toHaveBeenCalledTimes(2);
    expect(queue.delete).toHaveBeenCalledTimes(1);
  });
});
