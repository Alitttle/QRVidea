import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('ccuserjoinitem', { database: apollo.getPrimaryMysqlDatabase() })
@Index('uex', ['userid', 'endtime'])
export class Ccuserjoinitem {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id: number;

  @Column({ name: 'userid', type: 'varchar', length: 50, nullable: true })
  userid: string | null;

  @Column({ name: 'cc_user_item_id', type: 'bigint', nullable: true })
  ccUserItemId: number | null;

  @Column({ name: 'addtime', type: 'datetime', nullable: true })
  addtime: Date | null;

  @Column({ name: 'endtime', type: 'datetime', nullable: true })
  endtime: Date | null;

  @Column({ name: 'munber', type: 'int', nullable: true })
  munber: number | null;
}
