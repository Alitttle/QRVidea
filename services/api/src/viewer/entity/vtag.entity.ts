import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Relation,
} from 'typeorm';
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import apollo from '../../config/runtime-settings';
import { ViewerToTag } from './viewer-to-tag.entity';
import { User } from '../../user/entity/user.entity';

@Entity('vtag', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_name', ['name'])
@Index('idx_type', ['type'])
export class VTag {
  @ApiProperty({
    description: '标签ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @PrimaryGeneratedColumn('uuid', {
    comment: '标签ID',
  })
  id: string;

  @ApiProperty({ description: '标签名称', example: 'VIP用户' })
  @Column({
    type: 'varchar',
    length: 50,
    comment: '标签名称',
    collation: 'utf8_unicode_ci',
  })
  name: string;

  @ApiProperty({
    description: '标签类型：system-系统标签，custom-自定义标签',
    example: 'custom',
    enum: ['system', 'custom'],
  })
  @Column({
    type: 'varchar',
    length: 20,
    default: 'custom',
    comment: '标签类型：system-系统标签，custom-自定义标签',
    collation: 'utf8_unicode_ci',
  })
  type: string;

  @ApiProperty({ description: '标签颜色', example: '#1890ff' })
  @Column({
    type: 'varchar',
    length: 20,
    default: '#1890ff',
    comment: '标签颜色',
    collation: 'utf8_unicode_ci',
  })
  color: string;

  @ApiProperty({ description: '标签描述', example: 'VIP用户标签' })
  @Column({
    type: 'varchar',
    length: 200,
    default: '',
    comment: '标签描述',
    collation: 'utf8_unicode_ci',
  })
  description: string;

  @ApiProperty({ description: '排序值，数字越小越靠前', example: 0 })
  @Column({
    type: 'int',
    default: 0,
    comment: '排序值，数字越小越靠前',
  })
  sortOrder: number;

  @ApiProperty({
    description: '是否启用：0-禁用，1-启用',
    example: 1,
    enum: [0, 1],
  })
  @Column({
    type: 'tinyint',
    default: 1,
    comment: '是否启用：0-禁用，1-启用',
  })
  isActive: number;

  @ApiProperty({ description: '用户ID', example: 'user-123' })
  @Column({
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '用户ID',
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @ApiProperty({ description: '创建时间', example: '2024-01-01T00:00:00.000Z' })
  @CreateDateColumn({
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  createdAt: Date;

  @ApiProperty({ description: '更新时间', example: '2024-01-01T00:00:00.000Z' })
  @UpdateDateColumn({
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
    comment: '更新时间',
  })
  updatedAt: Date;

  @ApiHideProperty()
  @ManyToOne(() => User, (user) => user.userId)
  @JoinColumn({ name: 'userId', referencedColumnName: 'userId' })
  user: Relation<User>;

  @ApiHideProperty()
  @OneToMany(() => ViewerToTag, (viewerToTag) => viewerToTag.tag)
  viewerToTags?: Relation<ViewerToTag>[];
}
