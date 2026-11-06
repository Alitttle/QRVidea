/**
 * 视频状态枚举
 * 10 等待处理 20 处理中 30 处理成功 40 处理失败 50 未审核 60 已发布 61 自动发布 －1 已删除
 */
export enum VideoStatus {
  // 删除状态
  /** 管理员删除，用户不可以恢复 */
  VIDEO_ADMIN_DEL = -2,
  /** 用户删除,可以恢复 */
  VIDEO_DEL = -1,

  // 上传和同步状态
  /** 队列等待中/上传中 */
  VIDEO_UPLOADING = 5,
  /** 同步中 */
  VIDEO_SYNCING = 6,
  /** 同步失败 */
  VIDEO_SYNCED_FAIL = 7,

  // 处理状态
  /** 队列等待中/等待处理 */
  VIDEO_TRANS_WAITE = 10,
  /** 视频处理中 */
  VIDEO_TRANS_ING = 20,
  /** 处理中：截取图片 */
  VIDEO_PIC_ING = 21,
  /** 处理中：转码普通版 */
  VIDEO_DEAL1_ING = 22,
  /** 处理中：转码清晰版 */
  VIDEO_DEAL2_ING = 23,
  /** 处理中：转码高清版 */
  VIDEO_DEAL3_ING = 24,
  /** 未审核过的视频重新处理中(就是重编) */
  VIDEO_DEAL_AGAIN0 = 25,
  /** 审核过的视频重新处理中 */
  VIDEO_DEAL_AGAIN1 = 26,

  // 处理结果状态
  /** 转换结束/处理结束 */
  VIDEO_TRANS_OVER = 30,
  /** 转换失败/处理失败 */
  VIDEO_TRANS_FAIL = 40,
  /** 文件不合规格 */
  VIDEO_SOURCE_FAIL = 41,
  /** 转码后视频文件上传到hdfs出错 */
  VIDEO_UPHDFS_FAIL = 42,
  /** 转码后视频文件上传到hdfs成功 */
  VIDEO_UPHDFS_OK = 43,
  /** 上传到hdfs不是正确文件格式 */
  NOT_ALLOWFILE = 44,
  /** 从分布式文件系统下载源文件失败 */
  VIDEO_DOWN_FAIL = 45,
  /** 源文件大小为0 */
  SOURCEFILESIZE0 = 46,
  /** 转码后视频文件大小为0 */
  TARGETFILESIZE0 = 47,
  /** 编码后时长差异超过用户配置 */
  OVER_DURATION_DIFF = 48,

  // 审核状态
  /** 等待审核/未审核 */
  VIDEO_APPR_WAITE = 50,
  /** 审核不通过 */
  VIDEO_UN_PUBLISH = 51,
  /** 返回重新审核文字，新版审核用于表示审核中，需要等待人审状态 */
  VIDEO_RE_APPR = 52,
  /** 视频已被禁播 */
  VIDEO_FORBIDDEN = 53,

  // 发布状态
  /** 已发布 */
  VIDEO_PUBLISH_OK = 60,
  /** 通过自动审核的，已发布状态 */
  VIDEO_PUBLISH_OK2 = 61,

  // 特殊处理状态
  /** 内部测试用的状态，等待编码。只会被特定的编码机消费 */
  BETA_TRANS_WAITE = 70,
  /** 等待容器化重编状态 */
  CONTAINER_RE_ENCODING = 72,
  /** 大视频文件的待编码状态，该状态的任务仅会被特定的容器处理 */
  LARGEFILE_TRANS_WAITE = 75,

  // 分发状态
  /** 已推送 */
  GOT_TASK = 81,
  GOT_TASK_FAILED = 82,
  DOWNLOAD_FAILED = 83,
  DOWNLOAD_FINISH = 84,
  SYN_FINISH = 85,
  DELETE_FINISH = 86,
  NOT_EXISTENT = 87,
  DOING = 88,
  MD5_TRUE = 89,
  MD5_FALSE = 90,
}

/**
 * 视频状态工具类
 */
export class VideoStatusUtil {
  /**
   * 获取状态描述
   */
  static desc(status: VideoStatus): string {
    switch (status) {
      case VideoStatus.VIDEO_UPLOADING:
        return '上传中';
      case VideoStatus.VIDEO_TRANS_WAITE:
        return '待处理';
      case VideoStatus.VIDEO_TRANS_ING:
        return '转码中';
      case VideoStatus.VIDEO_PIC_ING:
        return '转码中：视频截图';
      case VideoStatus.VIDEO_DEAL1_ING:
        return '转码中：转码普通版';
      case VideoStatus.VIDEO_DEAL2_ING:
        return '转码中：转码清晰版';
      case VideoStatus.VIDEO_DEAL3_ING:
        return '转码中：转码高清版';
      case VideoStatus.VIDEO_DEAL_AGAIN0:
        return '重新转码中';
      case VideoStatus.VIDEO_DEAL_AGAIN1:
        return '重新转码中';
      case VideoStatus.VIDEO_TRANS_OVER:
        return '处理完成';
      case VideoStatus.VIDEO_TRANS_FAIL:
        return '转码失败';
      case VideoStatus.VIDEO_SOURCE_FAIL:
        return '源文件不合规';
      case VideoStatus.VIDEO_DOWN_FAIL:
        return '源文件下载出错';
      case VideoStatus.SOURCEFILESIZE0:
        return '源文件大小为0';
      case VideoStatus.TARGETFILESIZE0:
        return '转码后文件为0';
      case VideoStatus.OVER_DURATION_DIFF:
        return '视频源异常';
      case VideoStatus.VIDEO_APPR_WAITE:
        return '待审核';
      case VideoStatus.VIDEO_RE_APPR:
        return '待重新审核';
      case VideoStatus.VIDEO_UN_PUBLISH:
        return '审核不通过';
      case VideoStatus.VIDEO_PUBLISH_OK:
        return '已发布';
      case VideoStatus.VIDEO_PUBLISH_OK2:
        return '已发布';
      case VideoStatus.VIDEO_ADMIN_DEL:
        return '管理员删除';
      case VideoStatus.VIDEO_DEL:
        return '已删除';
      case VideoStatus.GOT_TASK:
        return '已接收任务';
      case VideoStatus.GOT_TASK_FAILED:
        return '接收任务失败';
      case VideoStatus.DOWNLOAD_FAILED:
        return '下载失败';
      case VideoStatus.DOWNLOAD_FINISH:
        return '下载完成';
      case VideoStatus.SYN_FINISH:
        return '分发完成';
      case VideoStatus.DELETE_FINISH:
        return '已删除CDN上的文件';
      case VideoStatus.NOT_EXISTENT:
        return '文件未发布过';
      case VideoStatus.DOING:
        return '正在分发';
      case VideoStatus.MD5_TRUE:
        return 'MD5校验正确';
      case VideoStatus.MD5_FALSE:
        return 'MD5校验失败';
      case VideoStatus.VIDEO_SYNCING:
        return '同步中';
      case VideoStatus.VIDEO_SYNCED_FAIL:
        return '同步失败';
      case VideoStatus.VIDEO_FORBIDDEN:
        return '已禁播';
      default:
        return 'unknown';
    }
  }

  /**
   * 判断是否为已发布状态
   */
  static isPublish(status: VideoStatus): boolean {
    return (
      status === VideoStatus.VIDEO_PUBLISH_OK ||
      status === VideoStatus.VIDEO_PUBLISH_OK2
    );
  }

  /**
   * 判断是否为未发布状态
   */
  static isUnPublish(status: VideoStatus): boolean {
    return status === VideoStatus.VIDEO_UN_PUBLISH;
  }

  /**
   * 判断是否为删除状态
   */
  static isDeleted(status: VideoStatus): boolean {
    return (
      status === VideoStatus.VIDEO_DEL || status === VideoStatus.VIDEO_ADMIN_DEL
    );
  }

  /**
   * 判断是否为删除状态（支持 null/undefined）
   */
  static isDeletedSafe(status: VideoStatus | null | undefined): boolean {
    return status != null && this.isDeleted(status);
  }

  /**
   * 是否转码成功
   */
  static isTranscodingSuccess(status: VideoStatus): boolean {
    return status >= VideoStatus.VIDEO_APPR_WAITE;
  }

  /**
   * 获取编码状态
   */
  static getCoding(status: VideoStatus): VideoStatus {
    if (this.isPublish(status)) {
      return VideoStatus.VIDEO_DEAL_AGAIN1;
    }
    return VideoStatus.VIDEO_DEAL_AGAIN0;
  }

  /**
   * 检查状态列表中是否包含已发布状态
   */
  static containPublishStatus(videoStatuses: VideoStatus[]): boolean {
    return videoStatuses.some((status) => this.isPublish(status));
  }

  /**
   * 检查状态列表中是否包含指定状态
   */
  static containAnyStatus(
    videoStatuses: VideoStatus[],
    targetStatuses: VideoStatus[],
  ): boolean {
    return videoStatuses.some((status) => targetStatuses.includes(status));
  }
}

// 导出常用的状态组合
export const PUBLISH_STATUSES = [
  VideoStatus.VIDEO_PUBLISH_OK,
  VideoStatus.VIDEO_PUBLISH_OK2,
];

export const DELETED_STATUSES = [
  VideoStatus.VIDEO_DEL,
  VideoStatus.VIDEO_ADMIN_DEL,
];

export const PROCESSING_STATUSES = [
  VideoStatus.VIDEO_TRANS_WAITE,
  VideoStatus.VIDEO_TRANS_ING,
  VideoStatus.VIDEO_PIC_ING,
  VideoStatus.VIDEO_DEAL1_ING,
  VideoStatus.VIDEO_DEAL2_ING,
  VideoStatus.VIDEO_DEAL3_ING,
  VideoStatus.VIDEO_DEAL_AGAIN0,
  VideoStatus.VIDEO_DEAL_AGAIN1,
];

export const FAILED_STATUSES = [
  VideoStatus.VIDEO_TRANS_FAIL,
  VideoStatus.VIDEO_SOURCE_FAIL,
  VideoStatus.VIDEO_UPHDFS_FAIL,
  VideoStatus.VIDEO_DOWN_FAIL,
  VideoStatus.SOURCEFILESIZE0,
  VideoStatus.TARGETFILESIZE0,
  VideoStatus.OVER_DURATION_DIFF,
];
