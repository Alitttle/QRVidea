import { Column, DataSource, Entity, Index, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('video_weekly_0', {
  database: apollo.getAnalyticsMysqlDatabase(),
})
@Index('idx_currentWeek', ['currentWeek'])
export class VideoWeeklyStats {
  @PrimaryColumn({
    name: 'videoId',
    type: 'varchar',
    length: 64,
    collation: 'utf8_unicode_ci',
  })
  videoId: string;

  @PrimaryColumn({
    name: 'currentWeek',
    type: 'char',
    length: 7,
    collation: 'utf8_unicode_ci',
  })
  currentWeek: string;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 64,
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @Column({ name: 'pcPlayDuration', type: 'bigint', nullable: true })
  pcPlayDuration?: number;

  @Column({ name: 'pcFlowSize', type: 'bigint', default: () => '0' })
  pcFlowSize: number;

  @Column({ name: 'pcVideoView', type: 'int', default: () => '0' })
  pcVideoView: number;

  @Column({ name: 'pcUniqueViewer', type: 'int', default: () => '0' })
  pcUniqueViewer: number;

  @Column({ name: 'mobilePlayDuration', type: 'bigint', nullable: true })
  mobilePlayDuration?: number;

  @Column({ name: 'mobileFlowSize', type: 'bigint', default: () => '0' })
  mobileFlowSize: number;

  @Column({ name: 'mobileVideoView', type: 'int', default: () => '0' })
  mobileVideoView: number;

  @Column({ name: 'mobileUniqueViewer', type: 'int', default: () => '0' })
  mobileUniqueViewer: number;

  @Column({ name: 'percent10', type: 'int', default: () => '0' })
  percent10: number;

  @Column({ name: 'percent20', type: 'int', default: () => '0' })
  percent20: number;

  @Column({ name: 'percent30', type: 'int', default: () => '0' })
  percent30: number;

  @Column({ name: 'percent40', type: 'int', default: () => '0' })
  percent40: number;

  @Column({ name: 'percent50', type: 'int', default: () => '0' })
  percent50: number;

  @Column({ name: 'percent60', type: 'int', default: () => '0' })
  percent60: number;

  @Column({ name: 'percent70', type: 'int', default: () => '0' })
  percent70: number;

  @Column({ name: 'percent80', type: 'int', default: () => '0' })
  percent80: number;

  @Column({ name: 'percent90', type: 'int', default: () => '0' })
  percent90: number;

  @Column({ name: 'percent100', type: 'int', default: () => '0' })
  percent100: number;

  @Column({
    name: 'startDay',
    type: 'char',
    length: 10,
    collation: 'utf8_unicode_ci',
  })
  startDay: string;

  @Column({
    name: 'endDay',
    type: 'char',
    length: 10,
    collation: 'utf8_unicode_ci',
  })
  endDay: string;

  @Column({ name: 'createdTime', type: 'datetime', nullable: true })
  createdTime?: Date;

  @Column({ name: 'lastModified', type: 'datetime', nullable: true })
  lastModified?: Date;
}

export class VideoWeeklyStatsEntityFactory {
  static entities: Map<string, typeof VideoWeeklyStats> = new Map();
  private static dataSource: DataSource;

  private static init() {
    //【video_weekly_0 ~ video_weekly_9】
    for (let i = 0; i < 10; i++) {
      const char = String(i);
      VideoWeeklyStatsEntityFactory.pushEntities(char);
    }

    //【video_weekly_a ~ video_weekly_z】
    for (let i = 0; i < 26; i++) {
      const char = String.fromCharCode(97 + i); // a-z
      VideoWeeklyStatsEntityFactory.pushEntities(char);
    }
  }

  static pushEntities(char: string) {
    const tableName = `video_weekly_${char}`;

    @Entity(tableName, { database: apollo.getAnalyticsMysqlDatabase() })
    class DynamicVideoWeeklyPartition extends VideoWeeklyStats {}

    this.entities.set(char, DynamicVideoWeeklyPartition);
  }

  static setDataSource(dataSource: DataSource) {
    this.dataSource = dataSource;
  }

  static getEntity(userId: string) {
    const firstChar = userId.charAt(0).toLowerCase();
    return this.entities.get(firstChar);
  }

  static getRepository(userId: string) {
    const entity = this.getEntity(userId);
    if (!entity) {
      throw new Error(`No video_weekly entity found for userId: ${userId}`);
    }
    return this.dataSource.getRepository(entity);
  }

  static getTableName(userId: string) {
    const firstChar = userId.charAt(0).toLowerCase();
    return `video_weekly_${firstChar}`;
  }

  static {
    VideoWeeklyStatsEntityFactory.init();
  }
}
