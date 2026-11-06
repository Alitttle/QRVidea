import apollo from '../../config/runtime-settings';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('video_log', {
  database: apollo.getPrimaryMysqlDatabase(),
})
@Index('video_log_coding_index', ['br', 'coding'])
@Index('idx_field1_status_br', ['field1', 'status', 'br'])
@Index('video_log_coding_idx', ['status', 'br', 'ptime'])
@Index('idx_status_br_userid', ['status', 'br', 'userid'])
@Index('ptime', ['ptime'])
@Index('temp_idx_userid', ['userid'])
export class VideoLog {
  @PrimaryColumn({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
  })
  video_pool_id: string;

  @PrimaryColumn({
    name: 'br',
    type: 'int',
    width: 5,
    default: () => '0',
  })
  br: number;

  @Column({
    name: 'autoid',
    type: 'varchar',
    length: 40,
    default: '',
  })
  autoid: string;

  @Column({
    name: 'definition',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  definition?: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  userid?: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  title?: string;

  @Column({
    name: 'ext',
    type: 'mediumtext',
    nullable: true,
  })
  ext?: string;

  @Column({
    name: 'first_image',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: 'ͷͼ·',
  })
  first_image?: string;

  @Column({
    name: 'swk_link',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  swk_link?: string;

  @Column({
    name: 'percent',
    type: 'int',
    width: 3,
    nullable: true,
  })
  percent?: number;

  @Column({
    name: 'processip',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  processip?: string;

  @Column({
    name: 'pid',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  pid?: string;

  @Column({
    name: 'startime',
    type: 'bigint',
    nullable: true,
  })
  startime?: string;

  @Column({
    name: 'endtime',
    type: 'bigint',
    nullable: true,
  })
  endtime?: string;

  @Column({
    name: 'ptime',
    type: 'bigint',
    nullable: true,
  })
  ptime?: string;

  @Column({
    name: 'times',
    type: 'bigint',
    nullable: true,
  })
  times?: string;

  @Column({
    name: 'status',
    type: 'tinyint',
    nullable: true,
  })
  status?: number;

  @Column({
    name: 'field1',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  field1?: string;

  @Column({
    name: 'field2',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  field2?: string;

  @Column({
    name: 'logtext',
    type: 'mediumtext',
    nullable: true,
  })
  logtext?: string;

  @Column({
    name: 'logtime',
    type: 'bigint',
    nullable: true,
  })
  logtime?: string;

  @Column({
    name: 'error',
    type: 'int',
    nullable: true,
  })
  error?: number;

  @Column({
    name: 'coding',
    type: 'tinyint',
    width: 3,
    default: () => '20',
    comment: '转码记录:重新转还是第一次转,参考VideoStatus类',
  })
  coding?: number;

  @Column({
    name: 'my_br',
    type: 'int',
    width: 5,
    default: () => '1',
    comment: '默认播放码率',
  })
  my_br?: number;

  @Column({
    name: 'hostip',
    type: 'varchar',
    length: 15,
    default: '',
    comment: '处理ip',
  })
  hostip?: string;

  @Column({
    name: 'hostname',
    type: 'varchar',
    length: 50,
    default: '',
    comment: '处理机器name',
  })
  hostname?: string;

  @Column({
    name: 'isVip',
    type: 'char',
    length: 1,
    default: '',
  })
  isVip?: string;

  @Column({
    name: 'storage_type',
    type: 'varchar',
    length: 20,
    default: 'ab',
    comment: '存储类型(ab-阿里云、hw-华为云)',
  })
  storage_type: string;
}
