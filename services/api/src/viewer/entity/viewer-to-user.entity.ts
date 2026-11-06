import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Relation,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import apollo from '../../config/runtime-settings';
import { Viewer } from './viewer.entity';
import { User } from '../../user/entity/user.entity';

@Entity('viewer_to_user', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_viewer_user', ['viewerId', 'userId'], { unique: true })
@Index('idx_viewer_id', ['viewerId'])
@Index('idx_user_id', ['userId'])
// 同账号姓名查重（userId + real_name）：姓名导入/更新逐行查重，需要有索引才不会扫该账号全部关联行
@Index('idx_user_real_name', ['userId', 'realName'])
export class ViewerToUser {
  @ApiProperty({
    description: '关联ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @PrimaryGeneratedColumn('uuid', {
    comment: '关联ID',
  })
  id: string;

  @ApiProperty({
    description: '观众ID',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  @Column({
    type: 'varchar',
    length: 36,
    comment: '观众ID',
    collation: 'utf8mb4_unicode_ci',
  })
  viewerId: string;

  @ApiProperty({
    description: '用户ID',
    example: 'user-123',
  })
  @Column({
    type: 'varchar',
    length: 50,
    comment: '用户ID',
    collation: 'utf8mb4_unicode_ci',
  })
  userId: string;

  @ApiProperty({
    description: '是否拉黑',
    example: false,
  })
  @Column({
    type: 'boolean',
    default: false,
    comment: '是否拉黑',
  })
  isBlocked: boolean;

  @ApiProperty({
    description: '用户姓名',
    example: '张三',
  })
  @Column({
    name: 'real_name',
    type: 'varchar',
    length: 32,
    default: '',
    comment: '用户姓名',
  })
  realName: string;

  @ApiProperty({
    description: '同名序号（重名自动加数字的计数器）',
    example: 1,
  })
  @Column({
    name: 'name_index',
    type: 'int',
    default: 1,
    comment: '同名序号（重名自动加数字的计数器）',
  })
  nameIndex: number;

  @ApiProperty({ description: '创建时间', example: '2024-01-01T00:00:00.000Z' })
  @CreateDateColumn({
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  createdAt: Date;

  @ApiProperty({ description: '观众信息', required: false, type: () => Viewer })
  @ManyToOne(() => Viewer, (viewer) => viewer.viewerToUsers)
  @JoinColumn({ name: 'viewerId' })
  viewer: Relation<Viewer>;

  @ApiProperty({ description: '用户信息', required: false, type: () => User })
  @ManyToOne(() => User, (user) => user.viewerToUsers)
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;
}
