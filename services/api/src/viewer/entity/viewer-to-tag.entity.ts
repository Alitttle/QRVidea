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
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import apollo from '../../config/runtime-settings';
import { Viewer } from './viewer.entity';
import { VTag } from './vtag.entity';

@Entity('viewer_to_tag', { database: apollo.getCuplayerMysqlDatabase() })
@Index('idx_viewer_tag', ['viewerId', 'tagId'], { unique: true })
@Index('idx_viewer_id', ['viewerId'])
@Index('idx_operator_id', ['operatorId'])
@Index('idx_tag_operator', ['tagId', 'operatorId'])
export class ViewerToTag {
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
    collation: 'utf8_unicode_ci',
  })
  viewerId: string;

  @ApiProperty({
    description: '标签ID',
    example: '550e8400-e29b-41d4-a716-446655440002',
  })
  @Column({
    type: 'varchar',
    length: 36,
    comment: '标签ID',
    collation: 'utf8_unicode_ci',
  })
  tagId: string;

  @ApiProperty({ description: '操作人ID', example: 'operator-123' })
  @Column({
    type: 'varchar',
    length: 36,
    default: '',
    comment: '操作人ID',
    collation: 'utf8_unicode_ci',
  })
  operatorId: string;

  @ApiProperty({ description: '备注', example: '手动添加' })
  @Column({
    type: 'varchar',
    length: 200,
    default: '',
    comment: '备注',
    collation: 'utf8_unicode_ci',
  })
  remark: string;

  @ApiProperty({ description: '创建时间', example: '2024-01-01T00:00:00.000Z' })
  @CreateDateColumn({
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  createdAt: Date;

  @ApiHideProperty()
  @ManyToOne(() => Viewer, (viewer) => viewer.viewerToTags)
  @JoinColumn({ name: 'viewerId' })
  viewer: Relation<Viewer>;

  @ApiHideProperty()
  @ManyToOne(() => VTag, (tag) => tag.viewerToTags)
  @JoinColumn({ name: 'tagId' })
  tag: Relation<VTag>;
}
