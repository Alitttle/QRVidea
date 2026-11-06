import { Entity, Column, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

/**
 * 彻底删除视频时的异步清理队列（与 delete_video_queue 表结构一致）
 */
@Entity('delete_video_queue', {
  database: apollo.getPrimaryMysqlDatabase(),
})
export class DeleteVideoQueue {
  @PrimaryColumn({
    name: 'videoPoolId',
    type: 'varchar',
    length: 32,
  })
  videoPoolId: string;

  @Column({
    name: 'seed',
    type: 'int',
    default: 0,
  })
  seed: number;

  @Column({
    name: 'keepsource',
    type: 'varchar',
    length: 5,
    nullable: true,
    comment: '是否源文件播放： 0/1',
  })
  keepsource?: string;

  @Column({
    name: 'level_group_1',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  level_group_1?: string;

  @Column({
    name: 'level_group_2',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  level_group_2?: string;

  @Column({
    name: 'level_group_3',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  level_group_3?: string;

  @Column({
    name: 'swf_link1',
    type: 'varchar',
    length: 150,
    nullable: true,
    comment: '码率1的编码文件的相对路径',
  })
  swf_link1?: string;

  @Column({
    name: 'swf_link2',
    type: 'varchar',
    length: 150,
    nullable: true,
    comment: '码率2的编码文件的相对路径',
  })
  swf_link2?: string;

  @Column({
    name: 'swf_link3',
    type: 'varchar',
    length: 150,
    nullable: true,
    comment: '码率3的编码文件的相对路径',
  })
  swf_link3?: string;

  @Column({
    name: 'mp4_link1',
    type: 'varchar',
    length: 150,
    nullable: true,
    comment: '码率1的MP4的相对路径',
  })
  mp4_link1?: string;

  @Column({
    name: 'source_file',
    type: 'varchar',
    length: 150,
    nullable: true,
    comment: '源文件的相对路径',
  })
  source_file?: string;

  @Column({
    name: 'source_filesize',
    type: 'bigint',
    default: 0,
  })
  source_filesize: number;

  @Column({
    name: 'lmodify',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  lmodify: Date;

  @Column({
    name: 'ptime',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  ptime: Date;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
  })
  userid: string;

  @Column({
    name: 'fromLive',
    type: 'int',
    width: 1,
    nullable: true,
    default: 0,
  })
  fromLive?: number;

  @Column({
    name: 'seed_const',
    type: 'int',
    nullable: true,
    default: 0,
  })
  seed_const?: number;

  @Column({
    name: 'storage_type',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: '存储类型: dfs/oss',
  })
  storage_type?: string;

  @Column({
    name: 'cate_id',
    type: 'bigint',
    nullable: true,
  })
  cate_id?: number;
}
