import {
  applyVideoDurationToExt,
  formatVideoDuration,
  normalizeVideoDurationSeconds,
} from './video-duration.util';

describe('video-duration.util', () => {
  it('should normalize positive duration seconds', () => {
    expect(normalizeVideoDurationSeconds(159.8)).toBe(159.8);
    expect(normalizeVideoDurationSeconds('120')).toBe(120);
    expect(normalizeVideoDurationSeconds(0)).toBeNull();
    expect(normalizeVideoDurationSeconds('abc')).toBeNull();
  });

  it('should format duration as HH:MM:SS', () => {
    expect(formatVideoDuration(159)).toBe('00:02:39');
    expect(formatVideoDuration(3661)).toBe('01:01:01');
  });

  it('should write playtime and duration into ext', () => {
    const ext: { playtime?: string; duration?: string } = {};
    const applied = applyVideoDurationToExt(ext, 159);

    expect(applied).toBe(true);
    expect(ext.playtime).toBe('159');
    expect(ext.duration).toBe('00:02:39');
  });
});
