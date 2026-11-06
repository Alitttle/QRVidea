import { VideoWeeklyStatsEntityFactory } from './video-weekly-stats.entity';

describe('VideoWeeklyStatsEntityFactory', () => {
  it('registers 36 partition entities (0-9 and a-z)', () => {
    expect(VideoWeeklyStatsEntityFactory.entities.size).toBe(36);
  });

  it('resolves entity and table name by userId first character', () => {
    expect(VideoWeeklyStatsEntityFactory.getEntity('User123')).toBeDefined();
    expect(VideoWeeklyStatsEntityFactory.getTableName('User123')).toBe(
      'video_weekly_u',
    );
    expect(VideoWeeklyStatsEntityFactory.getTableName('9abc')).toBe(
      'video_weekly_9',
    );
  });

  it('returns undefined for unsupported userId prefix', () => {
    expect(VideoWeeklyStatsEntityFactory.getEntity('_abc')).toBeUndefined();
  });
});
