import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { OverviewPlaybackService } from './overview-playback.service';
import {
  getBusinessWeekKey,
  getShanghaiDay,
  getTrendDateRange,
} from './overview-date.util';
import { UserDailyStats } from './entities/user-daily-stats.entity';
import { UserHourlyStats } from './entities/user-hourly-stats.entity';
import { VideoWeeklyStatsEntityFactory } from './entities/video-weekly-stats.entity';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';

jest.mock('../video/entity/video_pool.entity', () => ({
  VideoPoolEntityFactory: {
    getRepository: jest.fn(),
  },
}));

jest.mock('./entities/video-weekly-stats.entity', () => {
  const originalModule = jest.requireActual(
    './entities/video-weekly-stats.entity',
  );
  return {
    ...originalModule,
    VideoWeeklyStatsEntityFactory: {
      getRepository: jest.fn(),
    },
  };
});

const fixedNow = new Date('2026-05-18T01:30:00.000Z');

const createService = (overrides: {
  daily?: Partial<Repository<UserDailyStats>>;
  hourly?: Partial<Repository<UserHourlyStats>>;
} = {}) => {
  const dailyRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    ...overrides.daily,
  } as unknown as jest.Mocked<Repository<UserDailyStats>>;
  const hourlyRepository = {
    find: jest.fn(),
    ...overrides.hourly,
  } as unknown as jest.Mocked<Repository<UserHourlyStats>>;

  return {
    service: new OverviewPlaybackService(dailyRepository, hourlyRepository),
    dailyRepository,
    hourlyRepository,
  };
};

describe('overview playback date helpers', () => {
  it('uses Asia/Shanghai calendar days', () => {
    expect(getShanghaiDay(fixedNow)).toBe('2026-05-18');
  });

  it('rejects custom trend ranges longer than 30 inclusive days', () => {
    expect(() =>
      getTrendDateRange({
        startDate: '2026-05-01',
        endDate: '2026-05-31',
      }),
    ).toThrow(BadRequestException);
  });

  it('formats the current business week key as yyyy-ww', () => {
    expect(getBusinessWeekKey(new Date('2026-05-18T02:00:00.000Z'))).toMatch(
      /^\d{4}-\d{2}$/,
    );
  });
});

describe('OverviewPlaybackService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns today views, yesterday comparison, and a 24 point hourly series for current user', async () => {
    const { service, dailyRepository, hourlyRepository } = createService();
    dailyRepository.findOne
      .mockResolvedValueOnce({
        userId: 'user-1',
        currentDay: '2026-05-18',
        pcVideoView: 7,
        mobileVideoView: 5,
      } as UserDailyStats)
      .mockResolvedValueOnce({
        userId: 'user-1',
        currentDay: '2026-05-17',
        pcVideoView: 6,
        mobileVideoView: 4,
      } as UserDailyStats);
    hourlyRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        currentDay: '2026-05-18',
        currentHour: 0,
        pcVideoView: 2,
        mobileVideoView: 1,
      },
      {
        userId: 'user-1',
        currentDay: '2026-05-18',
        currentHour: 23,
        pcVideoView: 4,
        mobileVideoView: 0,
      },
    ] as UserHourlyStats[]);

    const result = await service.getTodayKpi('user-1', fixedNow);

    expect(result.todayViews).toBe(12);
    expect(result.yesterdayViews).toBe(10);
    expect(result.deltaAbsolute).toBe(2);
    expect(result.deltaPercent).toBe(20);
    expect(result.hourlyToday).toHaveLength(24);
    expect(result.hourlyToday[0]).toBe(3);
    expect(result.hourlyToday[1]).toBe(0);
    expect(result.hourlyToday[23]).toBe(4);
    expect(dailyRepository.findOne).toHaveBeenCalledWith({
      where: { userId: 'user-1', currentDay: '2026-05-18' },
    });
  });

  it('fills missing trend days and calculates completion rate as percent100 over total views', async () => {
    const { service, dailyRepository } = createService();
    dailyRepository.find.mockResolvedValue([
      {
        userId: 'user-1',
        currentDay: '2026-05-16',
        pcVideoView: 10,
        mobileVideoView: 10,
        percent100: 5,
      },
      {
        userId: 'user-1',
        currentDay: '2026-05-18',
        pcVideoView: 0,
        mobileVideoView: 0,
        percent100: 3,
      },
    ] as UserDailyStats[]);

    const result = await service.getTrend('user-1', {
      startDate: '2026-05-16',
      endDate: '2026-05-18',
    });

    expect(result.dates).toEqual(['2026-05-16', '2026-05-17', '2026-05-18']);
    expect(result.views).toEqual([20, 0, 0]);
    expect(result.completionRates).toEqual([25, 0, 300]);
  });

  it('returns top five weekly videos scoped to the current user and joins video pool metadata', async () => {
    const queryBuilder = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        {
          videoId: 'abc123_0',
          viewsInWeek: '30',
          percent100: '12',
        },
      ]),
    };
    const videoPoolRepository = {
      find: jest.fn().mockResolvedValue([
        {
          video_pool_id: 'abc123',
          title: 'Top video',
          ext: '{"first_image":"cover.jpg"}',
        },
      ]),
    };
    (VideoPoolEntityFactory.getRepository as jest.Mock).mockReturnValue(
      videoPoolRepository,
    );
    (VideoWeeklyStatsEntityFactory.getRepository as jest.Mock).mockReturnValue(
      {
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      },
    );
    const { service } = createService();

    const result = await service.getTopVideos('user-1', 5, fixedNow);

    expect(result).toEqual([
      {
        videoId: 'abc123_0',
        title: 'Top video',
        coverUrl: 'https://img.videocc.net/uimage/a/cover.jpg',
        viewsInWeek: 30,
        completionRate: 40,
      },
    ]);
    expect(VideoWeeklyStatsEntityFactory.getRepository).toHaveBeenCalledWith(
      'user-1',
    );
    expect(queryBuilder.where).toHaveBeenCalledWith('weekly.userId = :userId', {
      userId: 'user-1',
    });
    expect(queryBuilder.limit).toHaveBeenCalledWith(5);
  });
});
