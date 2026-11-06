import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('cata_profile')
@Index('idx_userid', ['userid'])
export class CataProfile {
  @PrimaryColumn({ type: 'varchar', length: 64, default: '' })
  cataid: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  userid?: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  playerid?: string;

  @Column({ type: 'text', nullable: true })
  ext?: string;

  @Column({ type: 'datetime', nullable: true })
  createtime?: Date;

  @Column({ type: 'varchar', length: 10, default: 'N' })
  status: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  name?: string;
}
