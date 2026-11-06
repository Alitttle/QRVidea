import { Column, Entity, PrimaryColumn } from 'typeorm';
import apollo from '../config/runtime-settings';

@Entity('watch_stats_daily', {
  database: apollo.getAnalyticsMysqlDatabase(),
})
export class WatchStatsDaily {
  @PrimaryColumn({ name: 'userId', type: 'varchar', length: 64 })
  userId: string;

  @PrimaryColumn({ name: 'currentDay', type: 'char', length: 10 })
  currentDay: string;

  @PrimaryColumn({ name: 'pageType', type: 'varchar', length: 32 })
  pageType: string;

  @PrimaryColumn({
    name: 'resourceId',
    type: 'varchar',
    length: 64,
    default: '',
  })
  resourceId: string;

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
