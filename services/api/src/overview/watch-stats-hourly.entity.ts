import { Column, Entity, PrimaryColumn } from 'typeorm';
import apollo from '../config/runtime-settings';

/** 概览 KPI 迷你曲线：按账号+日+小时+事件维度汇总（不含 resourceId） */
@Entity('watch_stats_hourly', {
  database: apollo.getAnalyticsMysqlDatabase(),
})
export class WatchStatsHourly {
  @PrimaryColumn({ name: 'userId', type: 'varchar', length: 64 })
  userId: string;

  @PrimaryColumn({ name: 'currentDay', type: 'char', length: 10 })
  currentDay: string;

  @PrimaryColumn({ name: 'currentHour', type: 'tinyint', unsigned: true })
  currentHour: number;

  @PrimaryColumn({ name: 'pageType', type: 'varchar', length: 32 })
  pageType: string;

  @PrimaryColumn({ name: 'eventType', type: 'varchar', length: 32 })
  eventType: string;

  @PrimaryColumn({ name: 'fromQrcode', type: 'tinyint', width: 1, default: 0 })
  fromQrcode: number;

  @Column({ name: 'pv', type: 'int', unsigned: true, default: () => '0' })
  pv: number;

  @Column({ name: 'uv', type: 'int', unsigned: true, default: () => '0' })
  uv: number;

  @Column({
    name: 'updatedTime',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  updatedTime: Date;
}
