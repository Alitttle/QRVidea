import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

/**
 * 素材替换审计记录（#23526 / D5）。
 *
 * 替换 = 覆盖同一个 OSS 对象，旧内容不保留、不归档、不支持回滚，
 * 因此这张表是**唯一**的替换留痕：谁在何时把哪份素材换成了什么文件。
 * 只记元信息（文件名 / 大小 / MIME / OSS key），不记文件内容。
 *
 * 建表 SQL：`db/2026-09-29-material-replace-log.sql`
 */
@Entity('material_replace_log', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '素材替换文件审计记录',
})
@Index('idx_material_id', ['materialId'])
@Index('idx_userid_ptime', ['userid', 'ptime'])
export class MaterialReplaceLog {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id: string;

  @Column({
    name: 'material_id',
    type: 'varchar',
    length: 36,
    comment: '素材 id',
  })
  materialId: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    charset: 'utf8',
    comment: '主账号（ccUserId）',
  })
  userid: string;

  @Column({
    name: 'operator',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: '操作人：子账号 userid；主账号操作为 NULL',
  })
  operator?: string | null;

  @Column({
    name: 'old_filename',
    type: 'varchar',
    length: 255,
    comment: '替换前的原始文件名',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  oldFilename: string;

  @Column({
    name: 'new_filename',
    type: 'varchar',
    length: 255,
    comment: '替换后的原始文件名',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  newFilename: string;

  @Column({
    name: 'old_file_size',
    type: 'bigint',
    default: 0,
    comment: '替换前文件大小，单位：字节',
  })
  oldFileSize: number;

  @Column({
    name: 'new_file_size',
    type: 'bigint',
    default: 0,
    comment: '替换后文件大小，单位：字节',
  })
  newFileSize: number;

  @Column({
    name: 'mime_type',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: '替换后文件 MIME 类型',
  })
  mimeType?: string | null;

  @Column({
    name: 'object_key',
    type: 'varchar',
    length: 1024,
    comment: '被覆盖的 OSS key（替换前后同一个）',
  })
  objectKey: string;

  @Column({
    name: 'client_ip',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '操作 IP',
  })
  clientIp?: string | null;

  @Column({
    name: 'ptime',
    type: 'datetime',
    precision: 6,
    comment: '替换时间',
  })
  ptime: Date;
}
