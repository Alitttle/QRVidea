import apollo from '../../config/runtime-settings';
import { Entity, Column, PrimaryColumn, Index, DataSource } from 'typeorm';

@Entity('video_0', {
  database: apollo.getPrimaryMysqlDatabase(),
})
@Index('idx_userId', ['userid'])
export class Video {
  @PrimaryColumn({
    name: 'videoid',
    type: 'bigint',
    comment: '主键id',
  })
  videoid: number;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  userid: string | null;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: '标题',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  title: string | null;

  @Column({
    name: 'tag',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标签',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  tag: string | null;

  @Column({
    name: 'describ',
    type: 'text',
    nullable: true,
    comment: '描述',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  describ: string | null;

  @Column({
    name: 'hash',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  hash: string | null;

  @Column({
    name: 'video_count',
    type: 'int',
    nullable: true,
  })
  video_count: number | null;

  @Column({
    name: 'ext',
    type: 'longtext',
    nullable: true,
    comment: '视频列表信息',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  ext: string | null;

  @Column({
    name: 'ptime',
    type: 'bigint',
    nullable: true,
  })
  ptime: string | null;

  @Column({
    name: 'lmodify',
    type: 'bigint',
    nullable: true,
  })
  lmodify: string | null;

  @Column({
    name: 'status',
    type: 'smallint',
    nullable: true,
  })
  status: number | null;
}

// 分类实体工厂类
export class VideoEntityFactory {
  static entities: Map<string, typeof Video> = new Map();
  private static dataSource: DataSource;

  private static init() {
    console.log('CataEntityFactory init.....');
    //【video_pool_0 ~ video_pool_9】
    for (let i = 0; i < 10; i++) {
      const char = String(i);
      VideoEntityFactory.pushEntities(char);
    }

    //【video_pool_a ~ video_pool_z】
    for (let i = 0; i < 26; i++) {
      const char = String.fromCharCode(97 + i); // a-z
      VideoEntityFactory.pushEntities(char);
    }
  }

  static pushEntities(char: string) {
    const tableName = `video_${char}`;

    @Entity(tableName, { database: apollo.getPrimaryMysqlDatabase() })
    class DynamicVideoPartition extends Video {}

    this.entities.set(char, DynamicVideoPartition);
  }

  static setDataSource(dataSource: DataSource) {
    // 这里只负责保存 DataSource，实体早已在类加载阶段完成注册，避免重复 init()
    this.dataSource = dataSource;
  }

  // 根据用户ID获取对应的实体类
  static getEntity(userId: string) {
    const firstChar = userId.charAt(0).toLowerCase();
    return this.entities.get(firstChar);
  }

  // 获取对应的Repository
  static getRepository(userId: string) {
    const entity = this.getEntity(userId);
    if (!entity) {
      throw new Error(`No cata entity found for userId: ${userId}`);
    }
    return this.dataSource.getRepository(entity);
  }

  // 在类加载时预先注册所有分表实体，避免 DataSource 初始化后无法识别
  static {
    // 这里调用私有 init 方法即可
    VideoEntityFactory.init();
  }

  static getTableName(userId: string) {
    const firstChar = userId.charAt(0).toLowerCase();
    return `video_${firstChar}`;
  }
}
