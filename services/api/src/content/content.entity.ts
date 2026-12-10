import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import apollo from '../config/runtime-settings';

@Entity('user_content', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_content_owner_state_time', ['userid', 'status', 'createdAt'])
export class UserContent {
  @PrimaryColumn({ type: 'varchar', length: 34 })
  id: string;

  @Column({ type: 'varchar', length: 50 })
  userid: string;

  @Column({ type: 'varchar', length: 50 })
  accountId: string;

  @Column({ type: 'varchar', length: 10 })
  type: 'video' | 'image' | 'audio' | 'file' | 'link';

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 128, default: '' })
  mime: string;

  @Column({ type: 'bigint', default: 0 })
  size: number;

  @Column({ type: 'text', nullable: true })
  url: string | null;

  @Column({ type: 'varchar', length: 34, nullable: true })
  storageId: string | null;

  @Column({ type: 'varchar', length: 10 })
  status: 'pending' | 'active' | 'deleted';

  @Column({ type: 'bigint' })
  createdAt: number;
}
