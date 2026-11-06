import {
  SUBSCRIBER_REAL_NAME_JOIN,
  VIEWER_TO_USER_ID_JOIN,
  VIDEO_COLUMN_TO_VIEWER_ID_JOIN,
} from './viewer-collation';

describe('VIEWER_TO_USER_ID_JOIN', () => {
  it('normalizes both join keys to utf8mb4_unicode_ci', () => {
    expect(VIEWER_TO_USER_ID_JOIN).toContain(
      'CONVERT(viewer.id USING utf8mb4) COLLATE utf8mb4_unicode_ci',
    );
    expect(VIEWER_TO_USER_ID_JOIN).toContain(
      'CONVERT(viewerToUser.viewerId USING utf8mb4) COLLATE utf8mb4_unicode_ci',
    );
  });
});

describe('VIDEO_COLUMN_TO_VIEWER_ID_JOIN', () => {
  it('normalizes column-subscriber join keys to utf8mb4_unicode_ci', () => {
    expect(VIDEO_COLUMN_TO_VIEWER_ID_JOIN).toContain(
      'CONVERT(viewer.id USING utf8mb4) COLLATE utf8mb4_unicode_ci',
    );
    expect(VIDEO_COLUMN_TO_VIEWER_ID_JOIN).toContain(
      'CONVERT(vctv.viewerId USING utf8mb4) COLLATE utf8mb4_unicode_ci',
    );
  });
});

describe('SUBSCRIBER_REAL_NAME_JOIN', () => {
  it('joins viewer_to_user by viewer and column owner', () => {
    expect(SUBSCRIBER_REAL_NAME_JOIN).toContain('vtu.viewerId');
    expect(SUBSCRIBER_REAL_NAME_JOIN).toContain('vtu.userId');
    expect(SUBSCRIBER_REAL_NAME_JOIN).toContain('vctv.userId');
  });
});
