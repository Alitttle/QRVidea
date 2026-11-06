import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('super_admin', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '超级管理员表',
})
@Index('idx_username', ['username'], { unique: true })
export class SuperAdmin {
  @PrimaryGeneratedColumn('uuid', {
    name: 'admin_id',
    comment: '超级管理员ID',
  })
  adminId: string;

  @Column({
    name: 'username',
    type: 'varchar',
    length: 64,
    nullable: false,
    comment: '帐号名称',
  })
  username: string;

  @Column({
    name: 'password',
    type: 'varchar',
    length: 128,
    nullable: false,
    comment: '加密后的密码（PBKDF2）',
  })
  password: string;

  @Column({
    name: 'salt',
    type: 'varchar',
    length: 64,
    nullable: false,
    comment: '密码盐值（hex格式）',
  })
  salt: string;

  @Column({
    name: 'nickname',
    type: 'varchar',
    length: 64,
    default: '',
    comment: '昵称',
  })
  nickname: string;

  @Column({
    name: 'is_active',
    type: 'tinyint',
    width: 1,
    default: 1,
    comment: '是否激活：0-禁用，1-激活',
  })
  isActive: number;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
    comment: '更新时间',
  })
  updatedAt: Date;

  @Column({
    name: 'last_login_at',
    type: 'datetime',
    nullable: true,
    comment: '最后登录时间',
  })
  lastLoginAt?: Date | null;
}
