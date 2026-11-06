import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
  Relation,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { ViewerOAuth } from './viewer-oauth.entity';
import { VideoColumnToViewer } from '../../video-column/entities/video-column.entity';
import { ViewerToTag } from './viewer-to-tag.entity';
import { ViewerToUser } from './viewer-to-user.entity';
import { ViewerVideoLike } from './viewer-video-like.entity';

@Entity('viewer', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_email', ['email'])
@Index('idx_phone', ['phone'])
@Index('idx_nickname', ['nickname'])
@Index('idx_created_at', ['created_at'])
export class Viewer {
  @PrimaryGeneratedColumn('uuid', {
    name: 'id',
    comment: '观众ID',
  })
  id: string;

  @Column({
    name: 'nickname',
    type: 'varchar',
    length: 64,
    default: '',
    comment: '统一对外展示名',
    collation: 'utf8mb4_unicode_ci',
  })
  nickname: string;

  @Column({
    name: 'avatar',
    type: 'varchar',
    length: 500,
    default: '',
    comment: '头像',
    collation: 'utf8mb4_unicode_ci',
  })
  avatar: string;

  @Column({
    name: 'email',
    type: 'varchar',
    length: 100,
    default: '',
    comment: '邮箱',
    collation: 'utf8_unicode_ci',
  })
  email: string;

  @Column({
    name: 'phone',
    type: 'varchar',
    length: 20,
    default: '',
    comment: '手机号',
    collation: 'utf8_unicode_ci',
  })
  phone: string;

  @Column({
    name: 'password',
    type: 'varchar',
    length: 64,
    default: '',
    comment: '自有注册用密码',
    collation: 'utf8_unicode_ci',
  })
  password: string;

  @Column({
    name: 'login_source',
    type: 'varchar',
    length: 32,
    default: 'weixin',
    comment: '登录来源：weixin / web_guest / admin',
    collation: 'utf8mb4_unicode_ci',
  })
  loginSource: string;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  created_at: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
    comment: '更新时间',
  })
  updated_at: Date;

  @OneToMany(() => ViewerOAuth, (viewerOAuth) => viewerOAuth.viewer)
  oauthAccounts?: Relation<ViewerOAuth>[];

  @OneToMany(
    () => VideoColumnToViewer,
    (videoColumnToViewer) => videoColumnToViewer.viewer,
  )
  videoColumns?: Relation<VideoColumnToViewer>[];

  @OneToMany(() => ViewerToTag, (viewerToTag) => viewerToTag.viewer)
  viewerToTags?: Relation<ViewerToTag>[];

  @OneToMany(() => ViewerToUser, (viewerToUser) => viewerToUser.viewer)
  viewerToUsers?: Relation<ViewerToUser>[];

  @OneToMany(() => ViewerVideoLike, (viewerVideoLike) => viewerVideoLike.viewer)
  viewerVideoLikes?: Relation<ViewerVideoLike>[];
}
