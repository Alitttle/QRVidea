import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
  Relation,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { Material } from './material.entity';
import { MaterialTag } from './material-tag.entity';

@Entity('material_to_tag', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '素材标签关联表',
})
@Index('idx_material_tag', ['materialId', 'tagId'], { unique: true })
@Index('idx_material_id', ['materialId'])
@Index('idx_tag_id', ['tagId'])
export class MaterialToTag {
  @PrimaryGeneratedColumn('uuid', {
    name: 'id',
    comment: '关联id',
  })
  id: string;

  @Column({
    name: 'material_id',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '素材id',
  })
  materialId: string;

  @Column({
    name: 'tag_id',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '标签id',
  })
  tagId: string;

  @CreateDateColumn({
    name: 'ptime',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  ptime: Date;

  @ManyToOne(() => Material, (material) => material.materialToTags)
  @JoinColumn({ name: 'material_id' })
  material: Relation<Material>;

  @ManyToOne(() => MaterialTag, (tag) => tag.materialToTags)
  @JoinColumn({ name: 'tag_id' })
  tag: Relation<MaterialTag>;
}
