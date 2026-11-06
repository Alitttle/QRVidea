import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('user_hourly_stats', {
  database: apollo.getAnalyticsMysqlDatabase(),
})
@Index('idx_currentDay', ['currentDay'])
@Index('idx_currentWeek', ['currentWeek'])
@Index('idx_currentMonth', ['currentMonth'])
export class UserHourlyStats {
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

  @PrimaryColumn({ name: 'currentHour', type: 'int' })
  currentHour: number;

  @Column({ name: 'pcPlayDuration', type: 'int', default: () => '0' })
  pcPlayDuration: number;

  @Column({ name: 'pcFlowSize', type: 'bigint', default: () => '0' })
  pcFlowSize: number;

  @Column({ name: 'pcVideoView', type: 'int', default: () => '0' })
  pcVideoView: number;

  @Column({ name: 'pcUniqueViewer', type: 'int', default: () => '0' })
  pcUniqueViewer: number;

  @Column({ name: 'mobilePlayDuration', type: 'int', default: () => '0' })
  mobilePlayDuration: number;

  @Column({ name: 'mobileFlowSize', type: 'bigint', default: () => '0' })
  mobileFlowSize: number;

  @Column({ name: 'mobileVideoView', type: 'int', default: () => '0' })
  mobileVideoView: number;

  @Column({ name: 'mobileUniqueViewer', type: 'int', default: () => '0' })
  mobileUniqueViewer: number;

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
