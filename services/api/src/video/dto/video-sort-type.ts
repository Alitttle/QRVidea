/**
 * 视频列表排序类型枚举
 * 对应Java中的VideoListSortType
 */
export enum VideoListSortType {
  /**
   * 按创建时间排序
   */
  CREATION_TIME_DESC = 'creationTimeDesc',
  CREATION_TIME_ASC = 'creationTimeAsc',

  /**
   * 按播放次数排序
   */
  PLAY_TIMES_DESC = 'playTimesDesc',
  PLAY_TIMES_ASC = 'playTimesAsc',

  /**
   * 按修改时间排序
   */
  UPDATE_TIME_DESC = 'updateTimeDesc',
  UPDATE_TIME_ASC = 'updateTimeAsc',

  /**
   * 按标题排序
   */
  TITLE_DESC = 'titleDesc',
  TITLE_ASC = 'titleAsc',

  /**
   * 按状态排序
   */
  STATUS_ASC = 'statusAsc',
  STATUS_DESC = 'statusDesc',
}

/**
 * 排序类型工具类
 */
export class VideoSortTypeUtil {
  /**
   * 获取排序子句
   * 对应Java中的VideoListSortType.getOrderByClause()
   */
  static getOrderByClause(sortType: string): string {
    const orderMap: { [key: string]: string } = {
      // 按创建时间排序
      [VideoListSortType.CREATION_TIME_DESC]: 'ptime DESC',
      [VideoListSortType.CREATION_TIME_ASC]: 'ptime ASC',
      ptime: 'ptime DESC', // 保持向后兼容

      // 按播放次数排序
      [VideoListSortType.PLAY_TIMES_DESC]: 'times DESC',
      [VideoListSortType.PLAY_TIMES_ASC]: 'times ASC',
      times: 'times DESC', // 保持向后兼容

      // 按修改时间排序
      [VideoListSortType.UPDATE_TIME_DESC]: 'lmodify DESC',
      [VideoListSortType.UPDATE_TIME_ASC]: 'lmodify ASC',
      lmodify: 'lmodify DESC', // 保持向后兼容

      // 按标题排序（使用convert函数处理中文排序）
      [VideoListSortType.TITLE_DESC]:
        'convert(title using gbk) DESC, ptime desc',
      [VideoListSortType.TITLE_ASC]: 'convert(title using gbk) asc, ptime desc',
      title: 'convert(title using gbk) asc, ptime desc', // 保持向后兼容

      // 按状态排序
      [VideoListSortType.STATUS_ASC]: 'status ASC',
      [VideoListSortType.STATUS_DESC]: 'status DESC',
      status: 'status ASC', // 保持向后兼容
    };
    return orderMap[sortType] || 'ptime DESC';
  }

  /**
   * 获取排序类型描述
   */
  static getDescription(sortType: string): string {
    const descriptionMap: { [key: string]: string } = {
      [VideoListSortType.CREATION_TIME_DESC]: '按创建时间降序',
      [VideoListSortType.CREATION_TIME_ASC]: '按创建时间升序',
      [VideoListSortType.PLAY_TIMES_DESC]: '按播放次数降序',
      [VideoListSortType.PLAY_TIMES_ASC]: '按播放次数升序',
      [VideoListSortType.UPDATE_TIME_DESC]: '按修改时间降序',
      [VideoListSortType.UPDATE_TIME_ASC]: '按修改时间升序',
      [VideoListSortType.TITLE_DESC]: '按标题降序',
      [VideoListSortType.TITLE_ASC]: '按标题升序',
      [VideoListSortType.STATUS_ASC]: '按状态升序',
      [VideoListSortType.STATUS_DESC]: '按状态降序',
    };
    return descriptionMap[sortType] || '按创建时间降序';
  }

  /**
   * 获取所有可用的排序类型
   */
  static getAllSortTypes(): Array<{ value: string; label: string }> {
    return [
      {
        value: VideoListSortType.CREATION_TIME_DESC,
        label: this.getDescription(VideoListSortType.CREATION_TIME_DESC),
      },
      {
        value: VideoListSortType.CREATION_TIME_ASC,
        label: this.getDescription(VideoListSortType.CREATION_TIME_ASC),
      },
      {
        value: VideoListSortType.PLAY_TIMES_DESC,
        label: this.getDescription(VideoListSortType.PLAY_TIMES_DESC),
      },
      {
        value: VideoListSortType.PLAY_TIMES_ASC,
        label: this.getDescription(VideoListSortType.PLAY_TIMES_ASC),
      },
      {
        value: VideoListSortType.UPDATE_TIME_DESC,
        label: this.getDescription(VideoListSortType.UPDATE_TIME_DESC),
      },
      {
        value: VideoListSortType.UPDATE_TIME_ASC,
        label: this.getDescription(VideoListSortType.UPDATE_TIME_ASC),
      },
      {
        value: VideoListSortType.TITLE_DESC,
        label: this.getDescription(VideoListSortType.TITLE_DESC),
      },
      {
        value: VideoListSortType.TITLE_ASC,
        label: this.getDescription(VideoListSortType.TITLE_ASC),
      },
      {
        value: VideoListSortType.STATUS_ASC,
        label: this.getDescription(VideoListSortType.STATUS_ASC),
      },
      {
        value: VideoListSortType.STATUS_DESC,
        label: this.getDescription(VideoListSortType.STATUS_DESC),
      },
    ];
  }
}
