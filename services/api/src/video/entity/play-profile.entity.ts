import { Column, Entity, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('play_profile', { database: apollo.getPrimaryMysqlDatabase() })
export class PlayProfile {
  @PrimaryColumn({ name: 'userid', type: 'varchar', length: 50 })
  userid: string;

  @Column({ name: 'status', type: 'tinyint', nullable: true })
  status: number;

  @Column({ name: 'ext', type: 'text', nullable: true })
  ext: string | null;
}
