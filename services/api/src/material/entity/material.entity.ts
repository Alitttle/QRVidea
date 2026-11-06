import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Relation,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { MaterialGroup } from './material-group.entity';
import { MaterialToTag } from './material-to-tag.entity';

export enum MaterialType {
  VIDEO = 'video', // 视频
  AUDIO = 'audio', // 音频
  IMAGE = 'image', // 图片
  PDF = 'pdf', // PDF文件
}

export type MaterialStatus = 'preuploading' | 'success' | 'error' | 'deleted';

@Entity('material', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '素材表',
})
@Index('idx_userid', ['userid'])
@Index('idx_group_id', ['group_id'])
@Index('idx_type', ['type'])
@Index('idx_userid_type', ['userid', 'type'])
@Index('idx_userid_group', ['userid', 'group_id'])
@Index('idx_userid_pool', ['userid', 'videoPoolId'])
export class Material {
  @PrimaryGeneratedColumn('uuid', {
    name: 'material_id',
    comment: '素材id',
  })
  materialId: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '用户id',
    charset: 'utf8',
  })
  userid: string;

  @Column({
    name: 'type',
    type: 'varchar',
    length: 20,
    nullable: false,
    comment: '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件',
  })
  type: MaterialType;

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
    name: 'original_filename',
    type: 'varchar',
    length: 255,
    nullable: false,
    comment: '原始文件名',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  originalFilename: string;

  @Column({
    name: 'file_size',
    type: 'bigint',
    nullable: false,
    default: 0,
    comment: '文件大小，单位：字节',
  })
  fileSize: number;

  @Column({
    name: 'file_url',
    type: 'varchar',
    length: 1024,
    nullable: true,
    comment: 'OSS可访问地址',
  })
  fileUrl?: string;

  @Column({
    name: 'group_id',
    type: 'bigint',
    nullable: true,
    comment: '分组id',
  })
  group_id?: number;

  @ManyToOne(() => MaterialGroup, (group) => group.materials, {
    nullable: true,
  })
  @JoinColumn({ name: 'group_id' })
  group?: Relation<MaterialGroup>;

  @Column({
    name: 'video_pool_id',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '关联的视频id（当type为video时使用）',
  })
  videoPoolId?: string;

  @Column({
    name: 'mime_type',
    type: 'varchar',
    length: 100,
    nullable: true,
    comment: 'MIME类型',
  })
  mimeType?: string;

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
    name: 'ptime',
    type: 'datetime',
    nullable: true,
    comment: '创建时间',
  })
  ptime?: Date;

  @Column({
    name: 'lmodify',
    type: 'datetime',
    nullable: true,
    comment: '修改时间',
  })
  lmodify?: Date;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 32,
    default: 'success',
    comment:
      '状态：preuploading-上传中，success-成功，error-失败，deleted-已删除',
  })
  status: MaterialStatus;

  @OneToMany(() => MaterialToTag, (materialToTag) => materialToTag.material)
  materialToTags?: MaterialToTag[];
}
