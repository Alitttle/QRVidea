import { VideoPoolExtDto } from '../../video/dto/video-ext.dto';

/**
 * 视频池查询条件接口
 * 对应Java中的VideoPoolExampleWithHostid.Criteria
 */
export interface VideoPoolCriteria {
  // 用户ID等于
  userid?: string;
  // 状态不等于
  statusNotEqualTo?: number;
  // 状态在列表中
  statusIn?: number[];
  // 视频池ID在列表中
  videoPoolIdIn?: string[];
  // 视频池ID模糊匹配
  videoPoolIdLike?: string;
  // 视频池ID等于
  videoPoolIdEqualTo?: string;
  // 子账号字段等于
  field1EqualTo?: string;
  // 分类树等于
  catatreeEqualTo?: string;
  // 分类树在列表中
  catatreeIn?: string[];
  // 创建时间大于等于
  ptimeGreaterThanOrEqualTo?: number;
  // 创建时间小于等于
  ptimeLessThanOrEqualTo?: number;
  // 修改时间大于等于
  lmodifyGreaterThanOrEqualTo?: number;
  // 修改时间小于等于
  lmodifyLessThanOrEqualTo?: number;
  // 标签模糊匹配
  tagLike?: string;
}

/**
 * 视频池查询条件类
 * 对应Java中的VideoPoolExampleWithHostid
 */
export class VideoPoolExampleWithHostid {
  // 分表的shardingKey
  hostid?: string;
  // json类型的ext
  ext?: VideoPoolExtDto;
  // 搜索用的一个标识，关键字是否含有"主账号"
  keywordContainMaster?: number;
  // 搜索用的一个标识，关键字是否含有"API"
  keywordContainAPI?: number;
  // example对or和and的混合查询支持有限，手工支持
  keyword?: string;
  // 强制使用指定索引
  forceIndex?: string;
  // 排序子句
  orderByClause?: string;
  // 查询条件
  criteria?: VideoPoolCriteria;

  constructor() {
    this.criteria = {};
  }

  /**
   * 创建查询条件
   */
  createCriteria(): VideoPoolCriteria {
    this.criteria = {};
    return this.criteria;
  }

  /**
   * 设置hostid
   */
  setHostid(hostid: string): void {
    this.hostid = hostid;
  }

  /**
   * 设置ext
   */
  setExt(ext: VideoPoolExtDto): void {
    this.ext = ext;
  }

  /**
   * 设置关键字包含主账号标识
   */
  setKeywordContainMaster(keywordContainMaster: number): void {
    this.keywordContainMaster = keywordContainMaster;
  }

  /**
   * 设置关键字包含API标识
   */
  setKeywordContainAPI(keywordContainAPI: number): void {
    this.keywordContainAPI = keywordContainAPI;
  }

  /**
   * 设置关键字
   */
  setKeyword(keyword: string): void {
    this.keyword = keyword;
  }

  /**
   * 设置强制索引
   */
  setForceIndex(forceIndex: string): void {
    this.forceIndex = forceIndex;
  }

  /**
   * 设置排序子句
   */
  setOrderByClause(orderByClause: string): void {
    this.orderByClause = orderByClause;
  }
}
