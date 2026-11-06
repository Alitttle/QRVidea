import { SelectQueryBuilder } from 'typeorm';
import { VideoPoolCriteriaBuilder } from './video-pool-criteria-builder.dto';
import { VideoPoolExtDto } from '../../video/dto/video-ext.dto';
import { Video_Pool } from '../../video/entity/video_pool.entity';

/**
 * 视频池查询条件类（使用 TypeORM QueryBuilder）
 * 对应Java中的VideoPoolExampleWithHostid
 */
export class VideoPoolQueryExample {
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
  // 查询条件构建器
  criteriaBuilder?: VideoPoolCriteriaBuilder;

  constructor(
    private queryBuilder: SelectQueryBuilder<Video_Pool>,
    private tableName: string,
  ) {
    this.criteriaBuilder = new VideoPoolCriteriaBuilder(
      queryBuilder,
      tableName,
    );
  }

  /**
   * 创建查询条件构建器
   */
  createCriteria(): VideoPoolCriteriaBuilder {
    this.criteriaBuilder = new VideoPoolCriteriaBuilder(
      this.queryBuilder,
      this.tableName,
    );
    return this.criteriaBuilder;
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

  /**
   * 应用排序
   */
  applyOrderBy(): void {
    if (this.orderByClause) {
      // 解析排序子句，例如 "ptime DESC" 或 "field1 ASC, field2 DESC"
      const orderByParts = this.orderByClause
        .split(',')
        .map((part) => part.trim());

      orderByParts.forEach((part) => {
        const match = part.trim().match(/^(.+)\s+(ASC|DESC)$/i);
        if (match) {
          const [, field, direction] = match;
          this.queryBuilder.addOrderBy(
            field.trim(),
            direction.toUpperCase() as 'ASC' | 'DESC',
          );
        } else {
          // 如果没有指定方向，默认为DESC
          this.queryBuilder.addOrderBy(part.trim(), 'DESC');
        }
      });
    }
  }

  /**
   * 应用强制索引
   */
  applyForceIndex(): void {
    if (this.forceIndex) {
      // 在 TypeORM 中，强制索引需要通过修改 FROM 子句来实现
      // 对于 MySQL，使用 USE INDEX 语法
      const currentFrom = this.queryBuilder.expressionMap.mainAlias;
      if (currentFrom) {
        // 获取当前的表名和别名
        const tableName = this.tableName;
        const alias = currentFrom.name;

        // 重新设置 FROM 子句，添加强制索引提示
        this.queryBuilder.from(
          `${tableName} /*+ USE_INDEX(${tableName}, ${this.forceIndex}) */`,
          alias,
        );
      }
    }
  }

  /**
   * 应用关键字搜索（标题和vid的 OR 查询）
   */
  applyKeywordSearch(): void {
    if (this.keyword) {
      this.queryBuilder.andWhere(
        `(${this.tableName}.title LIKE :keyword OR ${this.tableName}.video_pool_id LIKE :keyword)`,
        { keyword: `%${this.keyword}%` },
      );
    }
  }

  /**
   * 应用扩展字段条件
   */
  applyExtConditions(): void {
    if (this.ext) {
      // 处理加密视频条件 - 与Java一致: ext.seed != null && ext.seed != -1
      if (
        this.ext.seed !== null &&
        this.ext.seed !== undefined &&
        this.ext.seed !== -1
      ) {
        if (this.ext.seed === 0) {
          // seed=0时，匹配seed=0或seed为null的记录（非加密视频）
          this.queryBuilder.andWhere(
            `JSON_VALID(${this.tableName}.ext) = 1 AND ((JSON_EXTRACT(${this.tableName}.ext, '$.seed') = :seed) OR (JSON_EXTRACT(${this.tableName}.ext, '$.seed') IS NULL))`,
            { seed: this.ext.seed },
          );
        } else {
          // 其他值直接匹配
          this.queryBuilder.andWhere(
            `JSON_VALID(${this.tableName}.ext) = 1 AND JSON_EXTRACT(${this.tableName}.ext, '$.seed') = :seed`,
            { seed: this.ext.seed },
          );
        }
      }

      // 处理播放权限条件 - 与Java一致: ext.playauth != null && ext.playauth != ''
      if (
        this.ext.playauth !== null &&
        this.ext.playauth !== undefined &&
        this.ext.playauth !== ''
      ) {
        if (this.ext.playauth === 'Y') {
          // playauth=Y时，匹配playauth=Y或playauth为null的记录（授权播放）
          this.queryBuilder.andWhere(
            `JSON_VALID(${this.tableName}.ext) = 1 AND ((JSON_EXTRACT(${this.tableName}.ext, '$.playauth') = :playauth) OR (JSON_EXTRACT(${this.tableName}.ext, '$.playauth') IS NULL))`,
            { playauth: this.ext.playauth },
          );
        } else {
          // 其他值直接匹配
          this.queryBuilder.andWhere(
            `JSON_VALID(${this.tableName}.ext) = 1 AND JSON_EXTRACT(${this.tableName}.ext, '$.playauth') = :playauth`,
            { playauth: this.ext.playauth },
          );
        }
      }

      // 处理子用户名条件 - 与Java一致: 只有当childusername不为空时才添加条件
      if (
        this.ext.childusername !== null &&
        this.ext.childusername !== undefined &&
        this.ext.childusername !== ''
      ) {
        this.queryBuilder.andWhere(
          `JSON_EXTRACT(${this.tableName}.ext, '$.childusername') LIKE :childusername`,
          {
            childusername: `%${this.ext.childusername}%`,
          },
        );
      }
    }
  }

  /**
   * 应用主账号和API标识条件
   */
  applyKeywordFlags(): void {
    if (this.keywordContainMaster === 1) {
      this.queryBuilder.andWhere(
        `(${this.tableName}.title LIKE :masterKeyword OR ${this.tableName}.tag LIKE :masterKeyword)`,
        { masterKeyword: '%主%' },
      );
    }

    if (this.keywordContainAPI === 1) {
      this.queryBuilder.andWhere(
        `(${this.tableName}.title LIKE :apiKeyword OR ${this.tableName}.tag LIKE :apiKeyword)`,
        { apiKeyword: '%API%' },
      );
    }
  }

  /**
   * 构建完整的查询
   */
  buildQuery(): SelectQueryBuilder<Video_Pool> {
    // 应用所有条件
    this.applyOrderBy();
    this.applyForceIndex();
    this.applyKeywordSearch();
    this.applyExtConditions();
    this.applyKeywordFlags();

    return this.queryBuilder;
  }

  /**
   * 获取 SQL 语句（用于调试）
   */
  getSql(): string {
    return this.queryBuilder.getSql();
  }
}
