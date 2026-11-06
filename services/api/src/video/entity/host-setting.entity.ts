import { Column, Entity, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('host_setting', { database: apollo.getPrimaryMysqlDatabase() })
export class HostSetting {
  @PrimaryColumn({ name: 'userid', type: 'varchar', length: 50 })
  userid: string;

  @Column({ name: 'enable_host', type: 'text', nullable: true })
  enableHost: string | null;

  @Column({ name: 'disable_host', type: 'text', nullable: true })
  disableHost: string | null;

  @Column({ name: 'setting_type', type: 'int', default: 0 })
  settingType: number;
}
