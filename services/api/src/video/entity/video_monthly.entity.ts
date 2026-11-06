import { Entity, Column, PrimaryColumn, Index, DataSource } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('video_monthly_0', {
  database: apollo.getAnalyticsMysqlDatabase(),
})
@Index('idx_currentMonth', ['currentMonth'])
export class VideoMonthly {
  @PrimaryColumn({
    name: 'videoId',
    type: 'varchar',
    length: 64,
    collation: 'utf8_unicode_ci',
  })
  videoId: string;

  @PrimaryColumn({
    name: 'currentMonth',
    type: 'char',
    length: 7,
    collation: 'utf8_unicode_ci',
  })
  currentMonth: string;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 64,
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'pcPlayDuration',
    type: 'bigint',
    nullable: true,
    comment: 'pc播放时长',
  })
  pcPlayDuration?: number;

  @Column({
    name: 'pcFlowSize',
    type: 'bigint',
    default: () => '0',
  })
  pcFlowSize: number;

  @Column({
    name: 'pcVideoView',
    type: 'int',
    default: () => '0',
  })
  pcVideoView: number;

  @Column({
    name: 'pcUniqueViewer',
    type: 'int',
    default: () => '0',
  })
  pcUniqueViewer: number;

  @Column({
    name: 'mobilePlayDuration',
    type: 'bigint',
    nullable: true,
    comment: '移动端播放时长',
  })
  mobilePlayDuration?: number;

  @Column({
    name: 'mobileFlowSize',
    type: 'bigint',
    default: () => '0',
  })
  mobileFlowSize: number;

  @Column({
    name: 'mobileVideoView',
    type: 'int',
    default: () => '0',
  })
  mobileVideoView: number;

  @Column({
    name: 'mobileUniqueViewer',
    type: 'int',
    default: () => '0',
  })
  mobileUniqueViewer: number;

  @Column({
    name: 'percent10',
    type: 'int',
    default: () => '0',
  })
  percent10: number;

  @Column({
    name: 'percent20',
    type: 'int',
    default: () => '0',
  })
  percent20: number;

  @Column({
    name: 'percent30',
    type: 'int',
    default: () => '0',
  })
  percent30: number;

  @Column({
    name: 'percent40',
    type: 'int',
    default: () => '0',
  })
  percent40: number;

  @Column({
    name: 'percent50',
    type: 'int',
    default: () => '0',
  })
  percent50: number;

  @Column({
    name: 'percent60',
    type: 'int',
    default: () => '0',
  })
  percent60: number;

  @Column({
    name: 'percent70',
    type: 'int',
    default: () => '0',
  })
  percent70: number;

  @Column({
    name: 'percent80',
    type: 'int',
    default: () => '0',
  })
  percent80: number;

  @Column({
    name: 'percent90',
    type: 'int',
    default: () => '0',
  })
  percent90: number;

  @Column({
    name: 'percent100',
    type: 'int',
    default: () => '0',
  })
  percent100: number;

  @Column({
    name: 'createdTime',
    type: 'datetime',
    nullable: true,
  })
  createdTime?: Date;

  @Column({
    name: 'lastModified',
    type: 'datetime',
    nullable: true,
  })
  lastModified?: Date;
}

// 视频月度统计实体工厂类
export class VideoMonthlyEntityFactory {
  static entities: Map<string, typeof VideoMonthly> = new Map();
  private static dataSource: DataSource;

  private static init() {
    console.log('VideoMonthlyEntityFactory init.....');
    //【video_monthly_0 ~ video_monthly_9】
    for (let i = 0; i < 10; i++) {
      const char = String(i);
      VideoMonthlyEntityFactory.pushEntities(char);
    }

    //【video_monthly_a ~ video_monthly_z】
    for (let i = 0; i < 26; i++) {
      const char = String.fromCharCode(97 + i); // a-z
      VideoMonthlyEntityFactory.pushEntities(char);
    }
  }

  static pushEntities(char: string) {
    const tableName = `video_monthly_${char}`;

    @Entity(tableName, { database: apollo.getAnalyticsMysqlDatabase() })
    class DynamicVideoMonthlyPartition extends VideoMonthly {}

    this.entities.set(char, DynamicVideoMonthlyPartition);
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
      throw new Error(`No video_monthly entity found for userId: ${userId}`);
    }
    return this.dataSource.getRepository(entity);
  }

  // 在类加载时预先注册所有分表实体，避免 DataSource 初始化后无法识别
  static {
    // 这里调用私有 init 方法即可
    VideoMonthlyEntityFactory.init();
  }
}
