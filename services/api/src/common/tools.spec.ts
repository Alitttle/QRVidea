import {
  isLikelyVideoIdKeyword,
  normalizeVideoSearchKeyword,
} from './tools';

describe('video list keyword helpers', () => {
  it('strips displayed vid suffix before searching', () => {
    expect(
      normalizeVideoSearchKeyword('d68b89a04dc879fe88639012_d'),
    ).toBe('d68b89a04dc879fe88639012');
  });

  it('trims blank keyword to empty', () => {
    expect(normalizeVideoSearchKeyword('  ')).toBe('');
    expect(normalizeVideoSearchKeyword(undefined)).toBe('');
  });

  it('treats truncated hex vids as video-id keywords', () => {
    expect(isLikelyVideoIdKeyword('d68b89a04dc879fe886390')).toBe(true);
    expect(isLikelyVideoIdKeyword('WeChat_20250310133737')).toBe(false);
    expect(isLikelyVideoIdKeyword('短标题')).toBe(false);
  });
});
