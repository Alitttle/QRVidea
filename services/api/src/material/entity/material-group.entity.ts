import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { Material, MaterialType } from './material.entity';

@Entity('material_group', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '素材分组表',
})
@Index('idx_userid', ['userid'])
export class MaterialGroup {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
    comment: '主键id',
  })
  id: number;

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
    name: 'name',
    type: 'varchar',
    length: 100,
    nullable: false,
    comment: '分组名称',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  name: string;

  @Column({
    name: 'type',
    type: 'varchar',
    length: 20,
    nullable: false,
    comment: '素材类型：video-视频，audio-音频，image-图片，pdf-PDF文件',
  })
  type: MaterialType;

  @Column({
    name: 'sort_order',
    type: 'int',
    default: 0,
    comment: '排序顺序',
  })
  sortOrder: number;

  @Column({
    name: 'parent_id',
    type: 'bigint',
    nullable: true,
    comment: '父级分组id，NULL 表示顶层分组',
  })
  parentId: number | null;

  @ManyToOne(() => MaterialGroup, (group) => group.children, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'parent_id' })
  parent?: MaterialGroup | null;

  @OneToMany(() => MaterialGroup, (group) => group.parent)
  children?: MaterialGroup[];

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

  @OneToMany(() => Material, (material) => material.group)
  materials: Material[];
}
