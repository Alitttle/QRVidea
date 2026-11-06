import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Relation,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { Viewer } from './viewer.entity';

export enum OAuthProvider {
  WEIXIN = 'weixin',
  QQ = 'qq',
  APPLE = 'apple',
  GITHUB = 'github',
}

@Entity('viewer_oauth', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_viewer_id', ['viewer_id'])
@Index('idx_provider_openid', ['provider', 'openid'])
@Index('idx_unionid', ['unionid'])
export class ViewerOAuth {
  @PrimaryGeneratedColumn('uuid', {
    name: 'id',
    comment: '主键ID',
  })
  id: string;

  @Column({
    name: 'viewer_id',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '观众ID',
    collation: 'utf8_unicode_ci',
  })
  viewer_id: string;

  @Column({
    name: 'provider',
    type: 'enum',
    enum: OAuthProvider,
    nullable: false,
    comment: '第三方认证提供商',
  })
  provider: OAuthProvider;

  @Column({
    name: 'openid',
    type: 'varchar',
    length: 128,
    default: '',
    comment: '微信 openid / unionid / apple sub',
    collation: 'utf8_unicode_ci',
  })
  openid: string;

  @Column({
    name: 'unionid',
    type: 'varchar',
    length: 128,
    default: '',
    comment: '微信 unionid（可选）',
    collation: 'utf8_unicode_ci',
  })
  unionid: string;

  @Column({
    name: 'access_token',
    type: 'varchar',
    length: 512,
    default: '',
    comment: '访问令牌，过期就刷新',
    collation: 'utf8_unicode_ci',
  })
  access_token: string;

  @Column({
    name: 'refresh_token',
    type: 'varchar',
    length: 512,
    default: '',
    comment: '刷新令牌',
    collation: 'utf8_unicode_ci',
  })
  refresh_token: string;

  @Column({
    name: 'expires_at',
    type: 'datetime',
    nullable: true,
    comment: '过期时间',
  })
  expires_at?: Date;

  @Column({
    name: 'scope',
    type: 'varchar',
    length: 255,
    default: '',
    comment: '授权范围',
    collation: 'utf8_unicode_ci',
  })
  scope: string;

  @Column({
    name: 'nickname',
    type: 'varchar',
    length: 64,
    default: '',
    comment: '当时拉取的微信昵称，可冗余',
    collation: 'utf8mb4_unicode_ci',
  })
  nickname: string;

  @Column({
    name: 'avatar',
    type: 'varchar',
    length: 500,
    default: '',
    comment: '当时拉取的头像，可冗余',
    collation: 'utf8mb4_unicode_ci',
  })
  avatar: string;

  @Column({
    name: 'ext',
    type: 'json',
    nullable: true,
    comment: 'JSON 列，存微信完整包，随用随取',
  })
  ext?: Record<string, unknown>;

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

  @ManyToOne(() => Viewer, (viewer) => viewer.oauthAccounts, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'viewer_id', referencedColumnName: 'id' })
  viewer: Relation<Viewer>;
}
