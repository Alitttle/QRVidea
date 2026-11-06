import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  Index,
  OneToMany,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { MaterialToTag } from './material-to-tag.entity';

@Entity('material_tag', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '素材标签表',
})
@Index('idx_userid', ['userid'])
@Index('idx_name', ['name'])
export class MaterialTag {
  @PrimaryGeneratedColumn('uuid', {
    name: 'tag_id',
    comment: '标签id',
  })
  tagId: string;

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
    comment: '标签名称',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  name: string;

  @Column({
    name: 'color',
    type: 'varchar',
    length: 20,
    nullable: true,
    default: '#1890ff',
    comment: '标签颜色',
  })
  color?: string;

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

  @OneToMany(() => MaterialToTag, (materialToTag) => materialToTag.tag)
  materialToTags?: MaterialToTag[];
}
