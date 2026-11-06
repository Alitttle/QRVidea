import { Entity, PrimaryColumn, Column, Index } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('flow', { database: apollo.getPrimaryMysqlDatabase() })
export class Flow {
  @PrimaryColumn({ name: 'userid', type: 'varchar', length: 20 })
  userid: string;

  @Index('idx_indate')
  @PrimaryColumn({ name: 'indate', type: 'date' })
  indate: Date;

  @Column({ name: 'times', type: 'bigint', width: 20, default: 0 })
  times: number;

  @Column({ name: 'flowsize', type: 'bigint', width: 20, default: 0 })
  flowsize: number;

  @Column({ name: 'ipnum', type: 'int', width: 11, default: 0 })
  ipnum: number;

  @Column({ name: 'ip_avg_playtimes', type: 'double', default: 0 })
  ip_avg_playtimes: number;

  @Column({ name: 'playlong', type: 'bigint', width: 20, default: 0 })
  playlong: number;

  @Column({ name: 'moflowsize', type: 'bigint', width: 20, default: 0 })
  moflowsize: number;

  @Column({ name: 'dlflowsize', type: 'bigint', width: 20, default: 0 })
  dlflowsize: number;

  @Column({ name: 'moflowsize2', type: 'bigint', width: 20, default: 0 })
  moflowsize2: number;

  @Column({ name: 'moflowsize3', type: 'bigint', width: 20, default: 0 })
  moflowsize3: number;

  @Column({ name: 'dlflowsize2', type: 'bigint', width: 20, default: 0 })
  dlflowsize2: number;

  @Column({ name: 'dtsflowsize', type: 'bigint', width: 20, default: 0 })
  dtsflowsize: number;

  @Column({ name: 'dpvflowsize', type: 'bigint', width: 20, default: 0 })
  dpvflowsize: number;

  @Column({
    name: 'ovsflowsize',
    type: 'bigint',
    width: 20,
    default: 0,
    comment: '海外流量',
  })
  ovsflowsize: number;
}
