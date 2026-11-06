import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('user_daily_stats', {
  database: apollo.getAnalyticsMysqlDatabase(),
})
@Index('idx_currentDay', ['currentDay'])
@Index('idx_currentWeek', ['currentWeek'])
@Index('idx_currentMonth', ['currentMonth'])
export class UserDailyStats {
  @PrimaryColumn({
    name: 'userId',
    type: 'varchar',
    length: 64,
    collation: 'utf8mb4_unicode_ci',
  })
  userId: string;

  @PrimaryColumn({
    name: 'currentDay',
    type: 'char',
    length: 10,
    collation: 'utf8mb4_unicode_ci',
  })
  currentDay: string;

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
    name: 'currentWeek',
    type: 'char',
    length: 7,
    collation: 'utf8mb4_unicode_ci',
  })
  currentWeek: string;

  @Column({
    name: 'currentMonth',
    type: 'char',
    length: 7,
    collation: 'utf8mb4_unicode_ci',
  })
  currentMonth: string;

  @Column({ name: 'createdTime', type: 'datetime', nullable: true })
  createdTime?: Date;

  @Column({ name: 'lastModified', type: 'datetime', nullable: true })
  lastModified?: Date;
}
