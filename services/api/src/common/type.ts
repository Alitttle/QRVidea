export type SessionType = {
  /** 用户id */
  userid: string;
  /** 邮箱 */
  email: string;
  /** 验证码 */
  captcha: string;
};

export enum UploadVideoQueueStatus {
  /** 正在上传 */
  PRE_UPLOADING = 'preuploading',
  /** 等待处理 */
  WAITING = 'waiting',
  /** 预处理 */
  PRE_PROCESS = 'preprocess',
  /** 处理中 */
  PROCESSING = 'processing',
  /** 处理成功 */
  SUCCESS = 'success',
  /** 处理失败 */
  FAIL = 'fail',
  /** 不可恢复 */
  ERROR = 'error',
  /** 已经过期 */
  EXPIRED = 'expired',
  /** 已删除 */
  DELETED = 'deleted',
  /** 测试环境-预处理 */
  TEST_PRE_PROCESS = 'test_preprocess',
}

/**
 * 上传类型枚举（`upload_video_queue.uploadType`）
 * 按服务商和上传方式分类
 *
 * ⚠️ **权威源是 vod-core**：`vod-core/src/main/java/net/polyv/enumeration/UploadType.java`
 * （DB 存的是数字 index，点播侧靠 `getIndexByValue` 反查）。本枚举只是**手抄镜像**，
 * **不得自行新增未与 vod-core 同步的值** —— 只在这里加、vod-core 不发版，点播侧认不出，
 * 排查与统计仍然失真（D13）。要加新值必须走「vod-core 加值 + 发版 + 本镜像同步」。
 */
export enum UploadType {
  // ==================== polyv上传 (0-99) ==================== //
  /**
   * polyv服务器api上传
   * @value 0
   */
  UPLOAD_API_POLYV = 0,

  /**
   * polyv服务器页面上传
   * @value 1
   */
  UPLOAD_WEB_POLYV = 1,

  /**
   * 视频剪辑视频上传
   * @value 2
   */
  UPLOAD_CLIP_POLYV = 2,

  // ==================== 网宿上传 (100-199) ==================== //

  /**
   * 网宿页面直传
   * @value 100
   */
  UPLOAD_WEB_WCS = 100,

  /**
   * 网宿页面断点续传
   * @value 101
   */
  UPLOAD_WEB_WCS_CHUNK = 101,

  /**
   * 上传客户端网宿断点续传接口
   * @value 102
   */
  UPLOAD_API_CLIENT_WCS_CHUNK = 102,

  /**
   * 易企拍网宿断点续传接口
   * @value 103
   */
  UPLOAD_API_EASEP_WCS_CHUNK = 103,

  /**
   * 未知端使用网宿断点续传接口
   * @value 199
   */
  UPLOAD_API_UNKNOWN_WCS_CHUNK = 199,

  // ==================== 阿里云上传 (200-299) ==================== //

  /**
   * 阿里云页面直传
   * @value 200
   */
  UPLOAD_WEB_ALIYUN = 200,

  /**
   * 阿里云页面断点续传
   * @value 201
   */
  UPLOAD_WEB_ALIYUN_CHUNK = 201,

  /**
   * 上传客户端阿里云断点续传接口
   * @value 202
   */
  UPLOAD_API_CLIENT_ALIYUN_CHUNK = 202,

  /**
   * 上传插件阿里云直传接口
   * @value 203
   */
  UPLOAD_API_PLUGIN_ALIYUN = 203,

  /**
   * 上传插件阿里云断点上传接口
   * @value 204
   */
  UPLOAD_API_PLUGIN_ALIYUN_CHUNK = 204,

  /**
   * 外部api阿里云直传接口
   * @value 205
   */
  UPLOAD_API_OPEN_ALIYUN = 205,

  /**
   * 外部api阿里云断点续传接口
   * @value 206
   */
  UPLOAD_API_OPEN_ALIYUN_CHUNK = 206,

  /**
   * 安卓sdk阿里云直传
   * @value 207
   */
  UPLOAD_API_ANDROID_SDK_ALIYUN = 207,

  /**
   * 安卓sdk阿里云断点续传
   * @value 208
   */
  UPLOAD_API_ANDROID_SDK_ALIYUN_CHUNK = 208,

  /**
   * ios sdk阿里云直传
   * @value 209
   */
  UPLOAD_API_IOS_SDK_ALIYUN = 209,

  /**
   * ios sdk阿里云断点续传
   * @value 210
   */
  UPLOAD_API_IOS_SDK_ALIYUN_CHUNK = 210,

  /**
   * js sdk阿里云直传
   * @value 211
   */
  UPLOAD_API_JS_SDK_ALIYUN = 211,

  /**
   * js sdk阿里云断点续传
   * @value 212
   */
  UPLOAD_API_JS_SDK_ALIYUN_CHUNK = 212,

  /**
   * c sdk阿里云直传
   * @value 213
   */
  UPLOAD_API_C_SDK_ALIYUN = 213,

  /**
   * c sdk阿里云断点续传
   * @value 214
   */
  UPLOAD_API_C_SDK_ALIYUN_CHUNK = 214,

  /**
   * java sdk阿里云直传
   * @value 215
   */
  UPLOAD_API_JAVA_SDK_ALIYUN = 215,

  /**
   * java sdk阿里云断点续传
   * @value 216
   */
  UPLOAD_API_JAVA_SDK_ALIYUN_CHUNK = 216,

  /**
   * 小程序上传插件
   * @value 217
   */
  UPLOAD_API_PLUGIN_MINIAPP = 217,

  /**
   * 小程序上传sdk（`vod_miniapp_sdk_v1`）
   *
   * D13：酷播云**小程序（手机版）PostObject 直传**的上传登记复用本值（不新增枚举、不改 vod-core），
   * PC 网页仍用 201（UPLOAD_WEB_ALIYUN_CHUNK）——靠 218 vs 201 区分「哪个端上传」。
   * 已知取舍：粒度上区分不了「点播小程序上传 SDK」与「酷播云小程序自实现直传」，
   * 但酷播云不使用前者，实际不冲突。
   * @value 218
   */
  UPLOAD_API_VOD_MINIAPP_SDK = 218,

  /**
   * 新版c sdk阿里云断点续传
   * @value 219
   */
  UPLOAD_API_C_SDK_ALIYUN_CHUNK_NEW = 219,

  /**
   * 未知端使用阿里云直传接口
   * @value 298
   */
  UPLOAD_API_UNKNOWN_ALIYUN = 298,

  /**
   * 未知端使用阿里云断点续传接口
   * @value 299
   */
  UPLOAD_API_UNKNOWN_ALIYUN_CHUNK = 299,
}

/**
 * 视频主表 video_pool 的 status 字段枚举
 * 对应 Java: net.polyv.utils.VideoStatus
 */
export enum VideoPoolStatus {
  /** 管理员删除，用户不可恢复 */
  ADMIN_DELETED = -2,
  /** 用户删除，可恢复（已删除） */
  USER_DELETED = -1,
  /** 上传中/队列等待中 */
  UPLOADING = 5,
  /** 同步中 */
  SYNCING = 6,
  /** 同步失败 */
  SYNC_FAILED = 7,
  /** 等待处理/队列等待中 */
  WAITING = 10,
  /** 视频处理中 */
  PROCESSING = 20,
  /** 处理中：截取图片 */
  PROCESSING_PIC = 21,
  /** 处理中：转码普通版 */
  PROCESSING_TRANSCODE_1 = 22,
  /** 处理中：转码清晰版 */
  PROCESSING_TRANSCODE_2 = 23,
  /** 处理中：转码高清版 */
  PROCESSING_TRANSCODE_3 = 24,
  /** 未审核过的视频重新处理中 */
  REPROCESSING_UNREVIEWED = 25,
  /** 审核过的视频重新处理中 */
  REPROCESSING_REVIEWED = 26,
  /** 转换结束/处理成功 */
  SUCCESS = 30,
  /** 转换失败/处理失败 */
  FAIL = 40,
  /** 文件不合规格 */
  SOURCE_FILE_INVALID = 41,
  /** 转码后视频文件上传到hdfs出错 */
  UPLOAD_HDFS_FAIL = 42,
  /** 转码后视频文件上传到hdfs成功 */
  UPLOAD_HDFS_OK = 43,
  /** 上传到hdfs不是正确文件格式 */
  NOT_ALLOW_FILE = 44,
  /** 从分布式文件系统下载源文件失败 */
  DOWNLOAD_FAIL = 45,
  /** 源文件大小为0 */
  SOURCE_FILESIZE_ZERO = 46,
  /** 转码后视频文件大小为0 */
  TARGET_FILESIZE_ZERO = 47,
  /** 编码后时长差异超过用户配置 */
  OVER_DURATION_DIFF = 48,
  /** 等待审核/未审核 */
  WAITING_REVIEW = 50,
  /** 审核不通过 */
  REVIEW_FAIL = 51,
  /** 返回重新审核文字（新版审核中） */
  RE_REVIEW = 52,
  /** 视频已被禁播 */
  FORBIDDEN = 53,
  /** 已发布 */
  PUBLISHED = 60,
  /** 自动审核通过已发布 */
  AUTO_PUBLISHED = 61,
  /** 内部测试用，等待编码 */
  BETA_WAITING = 70,
  /** 等待容器化重编状态 */
  CONTAINER_RE_ENCODING = 72,
  /** 已推送 */
  PUSHED = 81,
  /** 推送失败 */
  PUSH_FAILED = 82,
  /** 下载失败 */
  DOWNLOAD_FAILED = 83,
  /** 下载完成 */
  DOWNLOAD_FINISH = 84,
  /** 同步完成 */
  SYNC_FINISH = 85,
  /** 删除完成 */
  DELETE_FINISH = 86,
  /** 不存在 */
  NOT_EXISTENT = 87,
  /** 处理中 */
  DOING = 88,
  /** MD5 校验通过 */
  MD5_TRUE = 89,
  /** MD5 校验失败 */
  MD5_FALSE = 90,
}

export enum CataType {
  /** 默认分类类型 */
  DEFAULT = 0,
  /** 短视频分类 */
  SHORT_VOD = 100,
  /** 硬盘推流（伪直播）分类 */
  DISK_VIDEOS = 101,
  /** ai裁剪分类 */
  AI_CLIP = 102,
}

/**
 * 子帐号角色类型
 */
export enum ChildUserLevel {
  /** 编辑员 */
  EDITOR = 0,
  /** 操作员 */
  OPERATOR = 1,
  /** 管理员 */
  ADMINISTRATOR = 2,
  /** 上传者 */
  UPLOADER = 3,
  /** 分类者 */
  CLASSFIER = 4,
  /** 直播管理者 */
  LIVE_ADMINISTRATOR = 5,
  /** 维护员 */
  MAINTAINER = 6,
  /** 内容分发 */
  DISTRIBUTOR = 7,
}
