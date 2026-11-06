import { Entity, PrimaryColumn, Column } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('space_stat', { database: apollo.getPrimaryMysqlDatabase() })
export class SpaceStat {
  @PrimaryColumn({ name: 'userid', type: 'varchar', length: 50 })
  userid: string;

  @PrimaryColumn({ name: 'indate', type: 'date' })
  indate: Date;

  @Column({ name: 'logintnum', type: 'int', nullable: true })
  logintnum: number;

  @Column({ name: 'videonum', type: 'int', nullable: true })
  videonum: number;

  @Column({ name: 'lmodify', type: 'datetime', nullable: true })
  lmodify: Date;

  @Column({ name: 'status', type: 'tinyint', nullable: true })
  status: number;

  @Column({ name: 'diskspace', type: 'bigint', nullable: true })
  diskspace: number;
}
