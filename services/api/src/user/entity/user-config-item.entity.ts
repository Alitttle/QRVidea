import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('user_config_item', { database: apollo.getPrimaryMysqlDatabase() })
@Index('uniq_userId_configKey', ['userId', 'configKey'], { unique: true })
@Index('idx_configKey', ['configKey'])
export class UserConfigItemEntity {
  @PrimaryGeneratedColumn({ type: 'int', name: 'id' })
  id: number;

  @Column({ name: 'userId', type: 'varchar', length: 64 })
  userId: string;

  @Column({ name: 'configKey', type: 'varchar', length: 64 })
  configKey: string;

  @Column({ name: 'enabled', type: 'char', length: 1, default: 'Y' })
  enabled: string;

  @Column({ name: 'configValue', type: 'varchar', length: 256, default: '' })
  configValue: string;

  @CreateDateColumn({
    name: 'createdTime',
    type: 'datetime',
  })
  createdTime: Date;

  @UpdateDateColumn({
    name: 'lastModified',
    type: 'datetime',
  })
  lastModified: Date;
}
