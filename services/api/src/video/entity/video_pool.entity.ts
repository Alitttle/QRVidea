import { Entity, Column, PrimaryColumn, Index, DataSource } from 'typeorm';
import { UploadVideoQueueStatus, VideoPoolStatus } from '../../common/type';
import apollo from '../../config/runtime-settings';

@Entity('upload_video_queue', {
  database: apollo.getPrimaryMysqlDatabase(),
})
@Index('idx_status', ['status'])
@Index('idx_fileid', ['fileid'])
@Index('idx_status_createdTime', ['status', 'createdTime'])
@Index('idx_createdTime', ['createdTime'])
export class UploadVideoQueue {
  @PrimaryColumn({
    name: 'videoPoolId',
    type: 'varchar',
    length: 64,
  })
  videoPoolId: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 64,
  })
  userid: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标题',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  title?: string;

  @Column({
    name: 'describ',
    type: 'varchar',
    length: 1000,
    nullable: true,
    comment: '描述',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  describ?: string;

  @Column({
    name: 'cataid',
    type: 'bigint',
    default: '1',
  })
  cataid: string;

  @Column({
    name: 'tag',
    type: 'varchar',
    length: 200,
    nullable: true,
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  tag?: string;

  @Column({
    name: 'luping',
    type: 'varchar',
    length: 64,
    default: '0',
  })
  luping: string;

  @Column({
    name: 'fileid',
    type: 'varchar',
    length: 64,
  })
  fileid: string;

  @Column({
    name: 'originalFilename',
    type: 'varchar',
    length: 200,
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
    comment: '原始文件名',
  })
  originalFilename: string;

  @Column({
    name: 'filesize',
    type: 'bigint',
    default: '0',
  })
  filesize: string;

  @Column({
    name: 'filePath',
    type: 'varchar',
    length: 1024,
  })
  filePath: string;

  @Column({
    name: 'clientIp',
    type: 'varchar',
    length: 64,
  })
  clientIp: string;

  @Column({
    name: 'serverIp',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  serverIp?: string | null;

  @Column({
    name: 'source',
    type: 'varchar',
    length: 64,
    default: '',
  })
  source: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 64,
  })
  status: UploadVideoQueueStatus;

  @Column({
    name: 'createdTime',
    type: 'datetime',
    nullable: true,
  })
  createdTime?: Date;

  @Column({
    name: 'lastModified',
    type: 'datetime',
    nullable: true,
  })
  lastModified?: Date;

  @Column({
    name: 'uploadType',
    type: 'int',
    default: '0',
    nullable: true,
  })
  uploadType?: number;

  @Column({
    name: 'bucketName',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  bucketName?: string;

  @Column({
    name: 'ossFilePath',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  ossFilePath?: string | null;

  @Column({
    name: 'state',
    type: 'varchar',
    length: 128,
    nullable: true,
    comment: 'upload extra param',
  })
  state?: string;

  @Column({
    name: 'lastFilePath',
    type: 'varchar',
    length: 1024,
    nullable: true,
    comment: '替换视频时，记录替换前路径',
  })
  lastFilePath?: string;

  @Column({
    name: 'extra',
    type: 'varchar',
    length: 1024,
    nullable: true,
  })
  extra?: string;

  @Column({
    name: 'storage_type',
    type: 'varchar',
    length: 20,
    default: 'ab',
    comment: '存储类型(ab-阿里云、hw-华为云)',
  })
  storage_type: string;
}

// 基础视频实体类
@Entity('video_pool', {
  database: apollo.getPrimaryMysqlDatabase(),
})
@Index('idx_userid_lmodify', ['userid', 'lmodify'])
@Index('catatree', ['catatree'])
@Index('vnew2', ['userid', 'ptime'])
@Index('idx_field1_status_ptime', ['field1', 'status', 'ptime'])
@Index('vnew', ['userid', 'status', 'ptime'])
@Index('idx_userid_catatree_status', ['userid', 'catatree', 'status'])
export class Video_Pool {
  @PrimaryColumn({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
    comment: '主键id',
    collation: 'utf8mb4_unicode_ci',
  })
  video_pool_id: string;

  @Column({
    name: 'cataid',
    type: 'bigint',
    nullable: true,
  })
  cataid?: string;

  @Column({
    name: 'catatree',
    type: 'varchar',
    length: 300,
    nullable: true,
    charset: 'utf8',
  })
  catatree?: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
    charset: 'utf8',
  })
  userid?: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标题',
    collation: 'utf8mb4_unicode_ci',
  })
  title?: string;

  @Column({
    name: 'ext',
    type: 'text',
    nullable: true,
    charset: 'utf8',
  })
  ext?: string;

  @Column({
    name: 'tag',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标签',
    collation: 'utf8mb4_unicode_ci',
  })
  tag?: string;

  @Column({
    name: 'describ',
    type: 'varchar',
    length: 1000,
    nullable: true,
    comment: '描述',
    collation: 'utf8mb4_unicode_ci',
  })
  describ?: string;

  @Column({
    name: 'publish_url',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '外链',
    collation: 'utf8mb4_unicode_ci',
  })
  publish_url?: string;

  @Column({
    name: 'adminid',
    type: 'varchar',
    length: 50,
    nullable: true,
    charset: 'utf8',
  })
  adminid?: string;

  @Column({
    name: 'lmodify',
    type: 'bigint',
    nullable: true,
  })
  lmodify?: string;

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
    name: 'digg',
    type: 'bigint',
    nullable: true,
    comment: '投票',
  })
  digg?: string;

  @Column({
    name: 'status',
    type: 'tinyint',
    nullable: true,
  })
  status?: VideoPoolStatus;

  @Column({
    name: 'field1',
    type: 'varchar',
    length: 200,
    nullable: true,
    charset: 'utf8',
  })
  field1?: string;

  @Column({
    name: 'field2',
    type: 'varchar',
    length: 200,
    nullable: true,
    charset: 'utf8',
  })
  field2?: string;

  @Column({
    name: 'ordertime',
    type: 'tinyint',
    default: 0,
    comment: 'order time',
  })
  ordertime: number;

  @Column({
    name: 'size',
    type: 'bigint',
    default: '0',
  })
  size: string;

  @Column({
    name: 'storage_type',
    type: 'varchar',
    length: 20,
    default: 'ab',
    comment: '存储类型(ab-阿里云、hw-华为云)',
    charset: 'utf8',
  })
  storage_type: string;
}

@Entity('video_pool_all', {
  database: apollo.getPrimaryMysqlDatabase(),
})
@Index('idx_status_userid', ['status', 'userid'])
@Index('idx_status', ['status'])
@Index('idx_userid_status', ['userid', 'status'])
@Index('catatree', ['catatree'])
export class VideoPoolAll {
  @PrimaryColumn({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
    comment: '主键id',
    collation: 'utf8mb4_unicode_ci',
  })
  video_pool_id: string;

  @Column({
    name: 'cataid',
    type: 'bigint',
    nullable: true,
  })
  cataid?: string;

  @Column({
    name: 'catatree',
    type: 'varchar',
    length: 300,
    nullable: true,
    charset: 'utf8',
  })
  catatree?: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
    charset: 'utf8',
  })
  userid?: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标题',
    collation: 'utf8mb4_unicode_ci',
  })
  title?: string;

  @Column({
    name: 'ext',
    type: 'text',
    nullable: true,
    charset: 'utf8',
  })
  ext?: string;

  @Column({
    name: 'tag',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标签',
    collation: 'utf8mb4_unicode_ci',
  })
  tag?: string;

  @Column({
    name: 'describ',
    type: 'varchar',
    length: 1000,
    nullable: true,
    comment: '描述',
    collation: 'utf8mb4_unicode_ci',
  })
  describ?: string;

  @Column({
    name: 'publish_url',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '外链',
    collation: 'utf8mb4_unicode_ci',
  })
  publish_url?: string;

  @Column({
    name: 'adminid',
    type: 'varchar',
    length: 50,
    nullable: true,
    charset: 'utf8',
  })
  adminid?: string;

  @Column({
    name: 'lmodify',
    type: 'bigint',
    nullable: true,
  })
  lmodify?: string;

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
    name: 'digg',
    type: 'bigint',
    nullable: true,
    comment: 'ͶƱ',
  })
  digg?: string;

  @Column({
    name: 'status',
    type: 'tinyint',
    nullable: true,
  })
  status?: VideoPoolStatus;

  @Column({
    name: 'field1',
    type: 'varchar',
    length: 200,
    nullable: true,
    charset: 'utf8',
  })
  field1?: string;

  @Column({
    name: 'field2',
    type: 'varchar',
    length: 200,
    nullable: true,
    charset: 'utf8',
  })
  field2?: string;

  @Column({
    name: 'ordertime',
    type: 'tinyint',
    default: () => '0',
    comment: 'order time',
  })
  ordertime: number;

  @Column({
    name: 'size',
    type: 'bigint',
    default: () => '0',
  })
  size: string;

  @Column({
    name: 'storage_type',
    type: 'varchar',
    length: 20,
    default: () => "'ab'",
    comment: '存储类型(ab-阿里云、hw-华为云)',
    charset: 'utf8',
  })
  storage_type: string;
}

// 预注册所有video_pool实体
export const videoPartitionEntities: Record<string, typeof Video_Pool> = {};

//【video_pool_0 ~ video_pool_9】
for (let i = 0; i < 10; i++) {
  const char = String(i);
  pushEntities(char);
}

//【video_pool_a ~ video_pool_z】
for (let i = 0; i < 26; i++) {
  const char = String.fromCharCode(97 + i); // a-z
  pushEntities(char);
}

function pushEntities(char: string) {
  const entityName = `VideoPartition${char}`;
  const tableName = `video_pool_${char}`;

  @Entity(tableName, { database: apollo.getPrimaryMysqlDatabase() })
  class DynamicVideoPartition extends Video_Pool {}
  Object.defineProperty(DynamicVideoPartition, 'name', { value: entityName });

  videoPartitionEntities[char] = DynamicVideoPartition;
}

// 视频实体工厂类
export class VideoPoolEntityFactory {
  private static dataSource: DataSource;

  static setDataSource(dataSource: DataSource) {
    this.dataSource = dataSource;
  }

  static getEntity(userId: string): typeof Video_Pool | undefined {
    const firstChar = userId.charAt(0).toLowerCase();
    return videoPartitionEntities[firstChar];
  }

  static getRepository(userId: string) {
    const entity = this.getEntity(userId);
    if (!entity) {
      throw new Error(`No video_pool entity found for userId: ${userId}`);
    }

    return this.dataSource.getRepository(entity);
  }

  static getTableName(userId: string) {
    const firstChar = userId.charAt(0).toLowerCase();
    return `video_pool_${firstChar}`;
  }
}
