import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
  Relation,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import {
  Classify,
  VideoSetting,
} from '../../video/entity/video_setting.entity';
import { ViewerToUser } from '../../viewer/entity/viewer-to-user.entity';

@Entity('user', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_telephone', ['telephone'])
@Index('email', ['email'])
@Index('uidx_openId', ['openId'])
export class User {
  @PrimaryColumn({
    name: 'userId',
    type: 'varchar',
    length: 50,
    comment: '用户ID',
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'email',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '用户登录邮箱',
    collation: 'utf8_unicode_ci',
  })
  email?: string;

  @Column({
    name: 'password',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '用户密码',
    collation: 'utf8_unicode_ci',
  })
  password?: string;

  @Column({
    name: 'name',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '用户名称',
    collation: 'utf8_unicode_ci',
  })
  name?: string;

  @Column({
    name: 'qq',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: '用户qq',
    collation: 'utf8_unicode_ci',
  })
  qq?: string;

  @Column({
    name: 'telephone',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: '用户手机',
    collation: 'utf8_unicode_ci',
  })
  telephone?: string;

  @Column({
    name: 'openId',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: 'openId',
    collation: 'utf8_unicode_ci',
  })
  openId?: string;

  @Column({
    name: 'company',
    type: 'varchar',
    length: 255,
    nullable: true,
    comment: '用户组，保留字段',
    collation: 'utf8_unicode_ci',
  })
  company?: string;

  @Column({
    name: 'business',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '行业',
    collation: 'utf8_unicode_ci',
  })
  business?: string;

  @Column({
    name: 'teamScale',
    type: 'varchar',
    length: 16,
    nullable: true,
    comment: '团队规模',
    collation: 'utf8_unicode_ci',
  })
  teamScale?: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '用户状态',
    collation: 'utf8_unicode_ci',
  })
  status?: string;

  @Column({
    name: 'webDomain',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '网站域名',
    collation: 'utf8_unicode_ci',
  })
  webDomain?: string;

  @Column({
    name: 'domainStatus',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '域名审核状态',
    collation: 'utf8_unicode_ci',
  })
  domainStatus?: string;

  @Column({
    name: 'note',
    type: 'varchar',
    length: 255,
    nullable: true,
    comment: '备注',
    collation: 'utf8_unicode_ci',
  })
  note?: string;

  @Column({
    name: 'lastLoginTime',
    type: 'datetime',
    nullable: true,
    comment: '上次登录时间',
  })
  lastLoginTime?: Date;

  @Column({
    name: 'packagetypeId',
    type: 'bigint',
    nullable: true,
    comment: '当前套餐 packagetype.id',
  })
  packagetypeId?: number;

  @CreateDateColumn({
    name: 'createdTime',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  createdTime: Date;

  @UpdateDateColumn({
    name: 'lastModified',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
    comment: '修改时间',
  })
  lastModified: Date;

  @OneToMany(() => VideoSetting, (videoSetting) => videoSetting.user)
  videoSettings?: Relation<VideoSetting>[];

  @OneToMany(() => Classify, (classify) => classify.user)
  classify?: Classify[];

  @OneToMany(() => ViewerToUser, (viewerToUser) => viewerToUser.user)
  viewerToUsers?: Relation<ViewerToUser>[];
}
