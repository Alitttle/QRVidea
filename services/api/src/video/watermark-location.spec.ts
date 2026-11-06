import {
  DEFAULT_WATERMARK_LOCATION,
  resolveWatermarkLocation,
} from './watermark-location';

describe('resolveWatermarkLocation', () => {
  it('keeps an explicit corner', () => {
    expect(resolveWatermarkLocation('1')).toBe('1');
    expect(resolveWatermarkLocation(4)).toBe('4');
  });

  it('defaults empty or 0 to top-right', () => {
    expect(resolveWatermarkLocation(null)).toBe(DEFAULT_WATERMARK_LOCATION);
    expect(resolveWatermarkLocation('')).toBe(DEFAULT_WATERMARK_LOCATION);
    expect(resolveWatermarkLocation('0')).toBe(DEFAULT_WATERMARK_LOCATION);
  });
});
