import { buildQrWatchEngagement } from './qr-watch-engagement';

describe('buildQrWatchEngagement', () => {
  it('adds base likes/plays to real stats when switches are on', () => {
    expect(
      buildQrWatchEngagement({
        ext: {
          showLikesEnabled: 'Y',
          showViewersEnabled: 'Y',
          baselikes: 10,
          baseviewers: 100,
        },
        realLikeCount: 3,
        realPlayCount: 7,
      }),
    ).toEqual({
      showLikesEnabled: true,
      showViewersEnabled: true,
      likeCount: 13,
      playCount: 107,
    });
  });

  it('keeps counts but hides when switches are off', () => {
    expect(
      buildQrWatchEngagement({
        ext: {
          showLikesEnabled: 'N',
          showViewersEnabled: 'N',
          baselikes: 10,
          baseviewers: 100,
        },
        realLikeCount: 1,
        realPlayCount: 2,
      }),
    ).toEqual({
      showLikesEnabled: false,
      showViewersEnabled: false,
      likeCount: 11,
      playCount: 102,
    });
  });

  it('treats missing ext as hidden zeros', () => {
    expect(buildQrWatchEngagement({})).toEqual({
      showLikesEnabled: false,
      showViewersEnabled: false,
      likeCount: 0,
      playCount: 0,
    });
  });
});
