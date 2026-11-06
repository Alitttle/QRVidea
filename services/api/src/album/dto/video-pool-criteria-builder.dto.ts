import { Video_Pool } from '../../video/entity/video_pool.entity';
import { SelectQueryBuilder } from 'typeorm';

/**
 * 视频池查询条件构建器
 * 使用 TypeORM QueryBuilder 来构建动态 SQL 查询
 * 对应Java中的VideoPoolExampleWithHostid.Criteria
 */
export class VideoPoolCriteriaBuilder {
  private queryBuilder: SelectQueryBuilder<Video_Pool>;
  private tableName: string;
  private parameterCounter = 0;

  constructor(queryBuilder: SelectQueryBuilder<Video_Pool>, tableName: string) {
    this.queryBuilder = queryBuilder;
    this.tableName = tableName;
  }

  /**
   * 生成参数名
   */
  private generateParamName(baseName: string): string {
    return `${baseName}_${++this.parameterCounter}`;
  }

  /**
   * 添加用户ID等于条件
   */
  andUseridEqualTo(userid: string): this {
    const paramName = this.generateParamName('userid');
    this.queryBuilder.andWhere(`${this.tableName}.userid = :${paramName}`, {
      [paramName]: userid,
    });
    return this;
  }

  /**
   * 添加用户ID不等于条件
   */
  andUseridNotEqualTo(userid: string): this {
    const paramName = this.generateParamName('userid');
    this.queryBuilder.andWhere(`${this.tableName}.userid != :${paramName}`, {
      [paramName]: userid,
    });
    return this;
  }

  /**
   * 添加用户ID在列表中条件
   */
  andUseridIn(useridList: string[]): this {
    const paramName = this.generateParamName('useridList');
    this.queryBuilder.andWhere(
      `${this.tableName}.userid IN (:...${paramName})`,
      { [paramName]: useridList },
    );
    return this;
  }

  /**
   * 添加视频池ID等于条件
   */
  andVideoPoolIdEqualTo(videoPoolId: string): this {
    const paramName = this.generateParamName('videoPoolId');
    this.queryBuilder.andWhere(
      `${this.tableName}.video_pool_id = :${paramName}`,
      { [paramName]: videoPoolId },
    );
    return this;
  }

  /**
   * 添加视频池ID不等于条件
   */
  andVideoPoolIdNotEqualTo(videoPoolId: string): this {
    const paramName = this.generateParamName('videoPoolId');
    this.queryBuilder.andWhere(
      `${this.tableName}.video_pool_id != :${paramName}`,
      { [paramName]: videoPoolId },
    );
    return this;
  }

  /**
   * 添加视频池ID在列表中条件
   */
  andVideoPoolIdIn(videoPoolIds: string[]): this {
    const paramName = this.generateParamName('videoPoolIds');
    this.queryBuilder.andWhere(
      `${this.tableName}.video_pool_id IN (:...${paramName})`,
      { [paramName]: videoPoolIds },
    );
    return this;
  }

  /**
   * 添加视频池ID模糊匹配条件
   */
  andVideoPoolIdLike(videoPoolId: string): this {
    const paramName = this.generateParamName('videoPoolId');
    this.queryBuilder.andWhere(
      `${this.tableName}.video_pool_id LIKE :${paramName}`,
      { [paramName]: videoPoolId },
    );
    return this;
  }

  /**
   * 添加分类ID等于条件
   */
  andCataidEqualTo(cataid: number): this {
    const paramName = this.generateParamName('cataid');
    this.queryBuilder.andWhere(`${this.tableName}.cataid = :${paramName}`, {
      [paramName]: cataid,
    });
    return this;
  }

  /**
   * 添加分类ID在列表中条件
   */
  andCataidIn(cataidList: number[]): this {
    const paramName = this.generateParamName('cataidList');
    this.queryBuilder.andWhere(
      `${this.tableName}.cataid IN (:...${paramName})`,
      { [paramName]: cataidList },
    );
    return this;
  }

  /**
   * 添加分类树等于条件
   */
  andCatatreeEqualTo(catatree: string): this {
    const paramName = this.generateParamName('catatree');
    this.queryBuilder.andWhere(`${this.tableName}.catatree = :${paramName}`, {
      [paramName]: catatree,
    });
    return this;
  }

  /**
   * 添加分类树在列表中条件
   */
  andCatatreeIn(catatreeList: string[]): this {
    const paramName = this.generateParamName('catatreeList');
    this.queryBuilder.andWhere(
      `${this.tableName}.catatree IN (:...${paramName})`,
      { [paramName]: catatreeList },
    );
    return this;
  }

  /**
   * 添加分类树模糊匹配条件
   */
  andCatatreeLike(catatree: string): this {
    const paramName = this.generateParamName('catatree');
    this.queryBuilder.andWhere(
      `${this.tableName}.catatree LIKE :${paramName}`,
      { [paramName]: catatree },
    );
    return this;
  }

  /**
   * 添加状态等于条件
   */
  andStatusEqualTo(status: number): this {
    const paramName = this.generateParamName('status');
    this.queryBuilder.andWhere(`${this.tableName}.status = :${paramName}`, {
      [paramName]: status,
    });
    return this;
  }

  /**
   * 添加状态不等于条件
   */
  andStatusNotEqualTo(status: number): this {
    const paramName = this.generateParamName('status');
    this.queryBuilder.andWhere(`${this.tableName}.status != :${paramName}`, {
      [paramName]: status,
    });
    return this;
  }

  /**
   * 添加状态在列表中条件
   */
  andStatusIn(statusList: number[]): this {
    const paramName = this.generateParamName('statusList');
    this.queryBuilder.andWhere(
      `${this.tableName}.status IN (:...${paramName})`,
      { [paramName]: statusList },
    );
    return this;
  }

  /**
   * 添加创建时间大于等于条件
   */
  andPtimeGreaterThanOrEqualTo(ptime: number): this {
    const paramName = this.generateParamName('ptime');
    this.queryBuilder.andWhere(`${this.tableName}.ptime >= :${paramName}`, {
      [paramName]: ptime,
    });
    return this;
  }

  /**
   * 添加创建时间小于等于条件
   */
  andPtimeLessThanOrEqualTo(ptime: number): this {
    const paramName = this.generateParamName('ptime');
    this.queryBuilder.andWhere(`${this.tableName}.ptime <= :${paramName}`, {
      [paramName]: ptime,
    });
    return this;
  }

  /**
   * 添加修改时间大于等于条件
   */
  andLmodifyGreaterThanOrEqualTo(lmodify: number): this {
    const paramName = this.generateParamName('lmodify');
    this.queryBuilder.andWhere(`${this.tableName}.lmodify >= :${paramName}`, {
      [paramName]: lmodify,
    });
    return this;
  }

  /**
   * 添加修改时间小于等于条件
   */
  andLmodifyLessThanOrEqualTo(lmodify: number): this {
    const paramName = this.generateParamName('lmodify');
    this.queryBuilder.andWhere(`${this.tableName}.lmodify <= :${paramName}`, {
      [paramName]: lmodify,
    });
    return this;
  }

  /**
   * 添加字段1等于条件（用于子账号）
   */
  andField1EqualTo(field1: string): this {
    const paramName = this.generateParamName('field1');
    this.queryBuilder.andWhere(`${this.tableName}.field1 = :${paramName}`, {
      [paramName]: field1,
    });
    return this;
  }

  /**
   * 添加标签模糊匹配条件
   */
  andTagLike(tag: string): this {
    const paramName = this.generateParamName('tag');
    this.queryBuilder.andWhere(`${this.tableName}.tag LIKE :${paramName}`, {
      [paramName]: tag,
    });
    return this;
  }

  /**
   * 添加标题模糊匹配条件
   */
  andTitleLike(title: string): this {
    const paramName = this.generateParamName('title');
    this.queryBuilder.andWhere(`${this.tableName}.title LIKE :${paramName}`, {
      [paramName]: title,
    });
    return this;
  }

  /**
   * 添加描述模糊匹配条件
   */
  andDescribLike(describ: string): this {
    const paramName = this.generateParamName('describ');
    this.queryBuilder.andWhere(`${this.tableName}.describ LIKE :${paramName}`, {
      [paramName]: describ,
    });
    return this;
  }

  /**
   * 添加播放次数大于等于条件
   */
  andTimesGreaterThanOrEqualTo(times: number): this {
    const paramName = this.generateParamName('times');
    this.queryBuilder.andWhere(`${this.tableName}.times >= :${paramName}`, {
      [paramName]: times,
    });
    return this;
  }

  /**
   * 添加播放次数小于等于条件
   */
  andTimesLessThanOrEqualTo(times: number): this {
    const paramName = this.generateParamName('times');
    this.queryBuilder.andWhere(`${this.tableName}.times <= :${paramName}`, {
      [paramName]: times,
    });
    return this;
  }

  /**
   * 添加点赞数大于等于条件
   */
  andDiggGreaterThanOrEqualTo(digg: number): this {
    const paramName = this.generateParamName('digg');
    this.queryBuilder.andWhere(`${this.tableName}.digg >= :${paramName}`, {
      [paramName]: digg,
    });
    return this;
  }

  /**
   * 添加点赞数小于等于条件
   */
  andDiggLessThanOrEqualTo(digg: number): this {
    const paramName = this.generateParamName('digg');
    this.queryBuilder.andWhere(`${this.tableName}.digg <= :${paramName}`, {
      [paramName]: digg,
    });
    return this;
  }

  /**
   * 添加存储类型等于条件
   */
  andStorageTypeEqualTo(storageType: number): this {
    const paramName = this.generateParamName('storageType');
    this.queryBuilder.andWhere(
      `${this.tableName}.storage_type = :${paramName}`,
      { [paramName]: storageType },
    );
    return this;
  }

  /**
   * 添加存储类型在列表中条件
   */
  andStorageTypeIn(storageTypeList: number[]): this {
    const paramName = this.generateParamName('storageTypeList');
    this.queryBuilder.andWhere(
      `${this.tableName}.storage_type IN (:...${paramName})`,
      { [paramName]: storageTypeList },
    );
    return this;
  }

  /**
   * 添加排序时间等于条件
   */
  andOrdertimeEqualTo(ordertime: number): this {
    const paramName = this.generateParamName('ordertime');
    this.queryBuilder.andWhere(`${this.tableName}.ordertime = :${paramName}`, {
      [paramName]: ordertime,
    });
    return this;
  }

  /**
   * 添加排序时间在列表中条件
   */
  andOrdertimeIn(ordertimeList: number[]): this {
    const paramName = this.generateParamName('ordertimeList');
    this.queryBuilder.andWhere(
      `${this.tableName}.ordertime IN (:...${paramName})`,
      { [paramName]: ordertimeList },
    );
    return this;
  }

  /**
   * 添加 OR 条件组
   */
  orWhere(callback: (qb: VideoPoolCriteriaBuilder) => void): this {
    this.queryBuilder.orWhere((qb) => {
      const orBuilder = new VideoPoolCriteriaBuilder(qb, this.tableName);
      callback(orBuilder);
      return qb;
    });
    return this;
  }

  /**
   * 添加排序
   */
  orderBy(field: string, direction: 'ASC' | 'DESC' = 'DESC'): this {
    this.queryBuilder.orderBy(`${this.tableName}.${field}`, direction);
    return this;
  }

  /**
   * 添加分页
   */
  skip(offset: number): this {
    this.queryBuilder.skip(offset);
    return this;
  }

  /**
   * 添加限制
   */
  take(limit: number): this {
    this.queryBuilder.take(limit);
    return this;
  }

  /**
   * 获取原始 QueryBuilder
   */
  getQueryBuilder(): SelectQueryBuilder<Video_Pool> {
    return this.queryBuilder;
  }

  /**
   * 获取 SQL 语句（用于调试）
   */
  getSql(): string {
    return this.queryBuilder.getSql();
  }
}
