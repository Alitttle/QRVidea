import { WangsuTrafficService } from './wangsu-traffic.service';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    wangsuConfig: {
      vodDomains: {
        mp4: 'video.kingswayvideo.com',
        m3u8: 'video-hls.kingswayvideo.com',
        static: 'static.kingswayvideo.com',
      },
      /** Kingsway: https://video.kingswayvideo.com/{userId}/... */
      userIdPathIndex: 0,
    },
  },
}));

jest.mock('../common/initLogger', () => ({
  outputLogger: { info: jest.fn(), error: jest.fn() },
}));

describe('WangsuTrafficService', () => {
  it('extractUserIdFromUrl should read userId from first path segment', () => {
    const service = new WangsuTrafficService({} as never, {} as never);
    const userId = service.extractUserIdFromUrl(
      'https://video.kingswayvideo.com/p7db5b91c3/vid/608_1080_0.mp4',
    );
    expect(userId).toBe('p7db5b91c3');
  });

  it('extractUserIdFromUrl should reject thumbnail filenames mistaken as userId', () => {
    const service = new WangsuTrafficService({} as never, {} as never);
    expect(
      service.extractUserIdFromUrl(
        'https://video.kingswayvideo.com/a/b/c/thumb-37540-w1920.jpg',
      ),
    ).toBeNull();
    expect(service.isValidTrafficUserId('thumb-37540-w1920.jpg')).toBe(false);
  });

  it('isValidTrafficUserId should reject overlong ids for flow.userid varchar(20)', () => {
    const service = new WangsuTrafficService({} as never, {} as never);
    expect(service.isValidTrafficUserId('abcdefghijklmnopqrstu')).toBe(false);
    expect(service.isValidTrafficUserId('abcdefghijklmnopqrst')).toBe(true);
  });

  it('handleVodLogPush should only write flow for local available_traffic users', async () => {
    const flowManager = {
      incrementDailyFlow: jest.fn().mockResolvedValue(undefined),
    };
    const availableTrafficRepository = {
      find: jest.fn().mockResolvedValue([{ userid: 'userabc' }]),
      findOne: jest.fn().mockResolvedValue({ id: 1 }),
      increment: jest.fn().mockResolvedValue(undefined),
    };
    const service = new WangsuTrafficService(
      flowManager as never,
      availableTrafficRepository as never,
    );
    const log = [
      '127.0.0.1 - - [20/May/2026:10:00:00 +0800] "GET https://video.kingswayvideo.com/userabc/vid/file.mp4 HTTP/1.1" 200 102400',
      '127.0.0.1 - - [20/May/2026:10:00:01 +0800] "GET https://video.kingswayvideo.com/kingsway1/vid/file.mp4 HTTP/1.1" 200 204800',
      '127.0.0.1 - - [20/May/2026:10:00:02 +0800] "GET https://video.kingswayvideo.com/x/y/z/thumb-37540-w1920.jpg HTTP/1.1" 200 131072',
    ].join('\n');
    const result = await service.handleVodLogPush(log);
    expect(result.userCount).toBe(1);
    expect(availableTrafficRepository.find).toHaveBeenCalled();
    expect(flowManager.incrementDailyFlow).toHaveBeenCalledTimes(1);
    expect(flowManager.incrementDailyFlow).toHaveBeenCalledWith(
      'userabc',
      102400,
      expect.any(Date),
    );
    expect(flowManager.incrementDailyFlow).not.toHaveBeenCalledWith(
      'kingsway1',
      expect.anything(),
      expect.anything(),
    );
  });

  it('filterLocalUserIds should return only ids present in available_traffic', async () => {
    const availableTrafficRepository = {
      find: jest.fn().mockResolvedValue([{ userid: 'mxuser01' }]),
    };
    const service = new WangsuTrafficService(
      {} as never,
      availableTrafficRepository as never,
    );
    const local = await service.filterLocalUserIds([
      'mxuser01',
      'kingsway1',
      'thumb.jpg',
    ]);
    expect([...local]).toEqual(['mxuser01']);
  });
});
