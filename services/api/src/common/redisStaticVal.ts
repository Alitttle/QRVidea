import e from 'express';

const env = process.env.NODE_ENV || 'development';
export const prefix = env === 'production' ? '' : `${env}-`;

// 日志队列
export const LOG_QUEUE = prefix + 'log_queue';

// methoed cache record
export const METHOD_CACHE_RECORD = prefix + 'method_cache_record';

// lock key
export const LOCK_KEY = prefix + 'lock_key';

// 短信发送次数限制
export const SMS_SEND_COUNT = prefix + 'sms_send_count';

// 短信发送时间限制key
export const SMS_SEND_TIME = prefix + 'sms_send_time';

// 邮箱验证码发送次数限制
export const EMAIL_SEND_COUNT = prefix + 'email_send_count';

// 邮箱验证码发送时间限制 key
export const EMAIL_SEND_TIME = prefix + 'email_send_time';

// 被禁止的手机号
export const BANNED_MOBILE = prefix + 'redis_bannedPhone';

// 登录错误次数记录
export const MEMCACHE_ERROR_KEY = prefix + 'memcache_error_key';

// 验证码session key
export const KAPTCHA_SESSION_KEY = prefix + 'kaptcha_session_key';

// 视频上传心跳
export const UPLOADING_VIDEO_LIST = prefix + 'uploading_video_list';

// cata自增key
export const CATA_INCREMENT_ID = prefix + 'cata:id:';

// 视频专辑分组创建锁
export const ALBUM_GROUP_CREATE_LOCK = prefix + 'album_group_rank:';

// 视频专辑分组删除视频锁
export const ALBUM_GROUP_REMOVE_VIDEO_LOCK =
  prefix + 'album_group_remove_video';

// 视频json缓存key(不加前缀, 需要删除Java那边的缓存)
export const VIDEO_JSON_PREFIX = 'videojson_';

// 视频封面缓存key(不加前缀, 需要删除Java那边的缓存)
export const FIRST_IMAGE_KEY = 'cacheImage';

// 视频封面缓存key(不加前缀, 需要删除Java那边的缓存)
export const PROGRESS_IMG_KEY_PREFIX = 'progress_img:';

// 专栏观众视频浏览量key
export const VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT =
  prefix + 'video_column_viewer_video_view_count';
// 待处理的统计key
export const VIDEO_COLUMN_VIEWER_VIDEO_VIEW_COUNT_PENDING =
  prefix + 'video_column_viewer_video_view_count_pending';

export const CHANGE_VIDEO_ORDER_LOCK = prefix + 'change_video_order_lock';
// STS 凭证缓存
export const STS_CREDENTIAL = prefix + 'sts_credential_node_2';
export const MATERIAL_STS_CREDENTIAL =
  prefix + 'material_sts_credential_node_1';

export const CDN_DEL_QUEUE = prefix + 'cdn_del_queue'; // cdn删除队列
/** 素材库 CDN 刷新队列（火山云 CreateCdnRefreshTask），worker 每秒消费 */
export const MATERIAL_CDN_REFRESH_QUEUE = prefix + 'material_cdn_refresh_queue';
/** EO 观看页缓存清除队列（CreatePurgeTask），worker 定时批量消费 */
export const EO_WATCH_PURGE_QUEUE = prefix + 'eo_watch_purge_queue';

export const WHITELIST_FAILED_ITEMS = prefix + 'whitelist_failed_items';
export const SUPER_ADMIN_TOKEN_PREFIX = prefix + 'super_admin_token:';

export const SUPER_ADMIN_TOKEN_MAP_PREFIX = prefix + 'super_admin_token_map:';

export const UPLOADING_MATERIAL_LIST = prefix + 'uploading_material_list';
/** PDF 线性化任务队列（前端直传成功后异步处理） */
export const MATERIAL_PDF_LINEARIZE_QUEUE =
  prefix + 'material_pdf_linearize_queue';
// 视频点赞数缓存
export const VIDEO_LIKE_COUNT_PREFIX = prefix + 'video_like_count:';

// 观众视频点赞队列（定时批量落库）
export const VIEWER_VIDEO_LIKE_QUEUE = prefix + 'viewer_video_like_queue';
export const VIDEO_OUTLINE_POLL_QUEUE = prefix + 'video_outline_poll_queue';
export const VIDEO_OUTLINE_TASK_PREFIX = prefix + 'video_outline_task:';
export const WATCH_VISIT_EVENT_QUEUE = prefix + 'watch_visit_event_queue';

/** 上一次定时任务检查到的零流量用户 ID 集合（SET），用于去重避免重复刷新 CDN */
export const MATERIAL_ZERO_TRAFFIC_USERS =
  prefix + 'material_zero_traffic_users';

export const MATERIAL_REQUEST_USER_ID_SET =
  prefix + 'material_request_user_id_set';

/** 容器化编码任务 */
export const VIDEO_ENCODE_CONTAINER = prefix + 'video_encode_container';
export const VIDEO_ENCODE_PROGRESS = prefix + 'video_encode_progress';
export const ENCODE_TASK_COUNT = prefix + 'encode_task_count';
export const UPLOAD_ENCODE_LOCK = prefix + 'upload_encode_lock';

export const CHANGE_CATEGORY_ITEM_ORDER_LOCK =
  prefix + 'change_category_item_order_lock';

export const SUPER_PLATFORM_DASHBOARD_LOCK =
  prefix + 'super_platform_dashboard_lock';

export const WATCH_VISIT_QUEUE_CONSUME_LOCK =
  prefix + 'watch_visit_queue_consume_lock';

/** 访客端分享页页脚配置缓存（专栏、图文二维码等观看页调用） */
export const SHARE_PAGE_FOOTER_FOR_WATCH_CACHE =
  prefix + 'share_page_footer_for_watch';

export const COLUMN_DETAIL_CACHE = prefix + 'column_detail_cache_6';

/** 防录屏身份串缓存（观看页 getAntiRecordIdentity，按 viewerId+ownerUserId） */
/** v2：缓存 {displayName, phoneLast4}，避免旧版「姓名-全号」串被命中 */
export const ANTI_RECORD_IDENTITY_CACHE = prefix + 'anti_record_identity_v2';

/** 专栏学习资料（观看端合并列表）缓存：键 = 缓存前缀:rid_vid（编码时 vid 归一为空串 → 无 vid 时为 缓存前缀:rid_） */
export const COLUMN_LEARNING_MATERIAL_FOR_WATCH_CACHE =
  prefix + 'column_learning_material_for_watch';
