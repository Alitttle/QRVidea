/**
 * Mexico / mixed-schema DBs may store viewer.id and viewer_to_user.viewerId
 * with incompatible utf8mb3 collations (general_ci vs unicode_ci), which breaks JOIN `=`.
 * Normalize both sides to utf8mb4_unicode_ci in SQL.
 */
export const VIEWER_TO_USER_ID_JOIN =
  'CONVERT(viewer.id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(viewerToUser.viewerId USING utf8mb4) COLLATE utf8mb4_unicode_ci';

/** video_column_to_viewer.viewerId 与 viewer.id 同样可能混用 utf8mb3 collation */
export const VIDEO_COLUMN_TO_VIEWER_ID_JOIN =
  'CONVERT(viewer.id USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(vctv.viewerId USING utf8mb4) COLLATE utf8mb4_unicode_ci';

/** 订阅记录取该专栏所属账号下的用户姓名。viewerId / userId 都做 collation 归一。 */
export const SUBSCRIBER_REAL_NAME_JOIN =
  'CONVERT(vtu.viewerId USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(viewer.id USING utf8mb4) COLLATE utf8mb4_unicode_ci AND CONVERT(vtu.userId USING utf8mb4) COLLATE utf8mb4_unicode_ci = CONVERT(vctv.userId USING utf8mb4) COLLATE utf8mb4_unicode_ci';
