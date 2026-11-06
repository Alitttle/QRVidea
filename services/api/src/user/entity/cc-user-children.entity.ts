import { Entity, Column, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('cc_user_children', {
  database: apollo.getPrimaryMysqlDatabase(),
  comment: '子账号表',
})
export class CcUserChildren {
  @PrimaryColumn({
    name: 'childuserid',
    type: 'varchar',
    length: 50,
    default: '',
    comment: '子账号ID',
  })
  childuserid: string;

  @Column({
    name: 'childusername',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '子账号名称',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  childusername: string | null;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '父账号ID',
  })
  userid: string | null;

  @Column({
    name: 'childPhone',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: '子账号手机号',
  })
  childPhone: string | null;

  @Column({
    name: 'childemail',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '子账号邮箱',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  childemail: string | null;

  @Column({
    name: 'password',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: '子账号密码',
  })
  password: string | null;

  @Column({
    name: 'userlevel',
    type: 'int',
    width: 1,
    nullable: true,
    comment: '用户权限',
  })
  userlevel: number | null;

  @Column({
    name: 'expiredate',
    type: 'varchar',
    length: 30,
    nullable: true,
    comment: '过期时间',
  })
  expiredate: string | null;

  @Column({
    name: 'userEmail',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '用户邮箱',
  })
  userEmail: string | null;

  @Column({
    name: 'viewAllVideosEnabled',
    type: 'char',
    length: 1,
    default: 'Y',
    comment: '是否允许查看所有视频',
  })
  viewAllVideosEnabled: 'Y' | 'N';

  @Column({
    name: 'cataid',
    type: 'bigint',
    width: 20,
    nullable: true,
    comment: '分类ID',
  })
  cataid: number | null;

  @Column({
    name: 'catatree',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '分类树',
  })
  catatree: string | null;

  @Column({
    name: 'updatePasswdEnabled',
    type: 'char',
    length: 1,
    default: 'N',
    comment: '是否允许修改密码',
  })
  updatePasswdEnabled: string;

  @Column({
    name: 'alertNotificationEnabled',
    type: 'char',
    length: 1,
    default: 'N',
    comment: '是否开启套餐短信预警',
  })
  alertNotificationEnabled: string;

  @Column({
    name: 'createdTime',
    type: 'datetime',
    nullable: true,
    comment: '创建时间',
  })
  createdTime?: Date;

  @Column({
    name: 'appId',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '子账号appId',
  })
  appId: string | null;

  @Column({
    name: 'secretKey',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '子账号secretKey',
  })
  secretKey: string | null;

  @Column({
    name: 'downloadSourceFileEnabled',
    type: 'char',
    length: 1,
    default: 'N',
    comment: '是否允许下载原视频开关',
  })
  downloadSourceFileEnabled: string;
}
