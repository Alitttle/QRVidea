import config from '../../config';
import { Entity, Column, PrimaryColumn, Index, DataSource } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('cata_0', {
  database: apollo.getPrimaryMysqlDatabase(),
})
@Index('idx_userid_catatree', ['userid', 'catatree'])
export class Cata {
  @PrimaryColumn({
    name: 'cataid',
    type: 'bigint',
    comment: '主键id',
  })
  cataid: number;

  @Column({
    name: 'cataname',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: '目录名称',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  cataname?: string;

  @Column({
    name: 'cataename',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  cataename?: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  userid?: string;

  @Column({
    name: 'catasort',
    type: 'varchar',
    length: 10,
    nullable: true,
  })
  catasort?: string;

  @Column({
    name: 'hostid',
    type: 'varchar',
    length: 4,
    nullable: true,
  })
  hostid?: string;

  @Column({
    name: 'parentid',
    type: 'bigint',
    nullable: true,
  })
  parentid?: number;

  @Column({
    name: 'catatree',
    type: 'varchar',
    length: 300,
    nullable: true,
  })
  catatree?: string;

  @Column({
    name: 'catatype',
    type: 'tinyint',
    nullable: true,
  })
  catatype?: number;

  @Column({
    name: 'articles',
    type: 'int',
    nullable: true,
  })
  articles?: number;

  @Column({
    name: 'isdel',
    type: 'tinyint',
    nullable: true,
  })
  isdel?: number;

  @Column({
    name: 'templateid',
    type: 'bigint',
    nullable: true,
  })
  templateid?: string;

  @Column({
    name: 'ext',
    type: 'text',
    nullable: true,
  })
  ext?: string;

  @Column({
    name: 'extype',
    type: 'int',
    width: 1,
    default: () => '0',
  })
  extype?: number;

  @Column({
    name: 'cataurl',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  cataurl?: string;

  @Column({
    name: 'ptime',
    type: 'bigint',
    nullable: true,
  })
  ptime?: string;

  @Column({
    name: 'lmodify',
    type: 'bigint',
    nullable: true,
  })
  lmodify?: string;

  @Column({
    name: 'size',
    type: 'bigint',
    default: '0',
    comment: '分类占用空间大小，包含子分类，单位：byte',
  })
  size?: string;
}

// 分类实体工厂类
export class CataEntityFactory {
  static entities: Map<string, typeof Cata> = new Map();
  private static dataSource: DataSource;

  private static init() {
    console.log('CataEntityFactory init.....');
    //【video_pool_0 ~ video_pool_9】
    for (let i = 0; i < 10; i++) {
      const char = String(i);
      CataEntityFactory.pushEntities(char);
    }

    //【video_pool_a ~ video_pool_z】
    for (let i = 0; i < 26; i++) {
      const char = String.fromCharCode(97 + i); // a-z
      CataEntityFactory.pushEntities(char);
    }
  }

  static pushEntities(char: string) {
    const tableName = `cata_${char}`;

    @Entity(tableName, { database: apollo.getPrimaryMysqlDatabase() })
    class DynamicVideoPartition extends Cata {}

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
    CataEntityFactory.init();
  }
}
