import { Entity, Column, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('packagetype', {
  database: apollo.getPrimaryMysqlDatabase(),
  comment: '套餐类型表',
})
export class Packagetype {
  @PrimaryColumn({
    name: 'id',
    type: 'bigint',
    width: 20,
  })
  id: number;

  @Column({
    name: 'name',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '套餐名称',
  })
  name?: string;

  @Column({
    name: 'enName',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '套餐英文名称',
  })
  enName?: string;

  @Column({
    name: 'flow',
    type: 'bigint',
    width: 11,
    nullable: true,
    comment: '套餐包含流量大小(字节)',
  })
  flow?: number;

  @Column({
    name: 'price',
    type: 'float',
    nullable: true,
    comment: '套餐价格',
  })
  price?: number;

  @Column({
    name: 'txt',
    type: 'text',
    nullable: true,
    comment: '套餐描述文本',
  })
  txt?: string;

  @Column({
    name: 'del',
    type: 'tinyint',
    width: 1,
    default: 0,
    comment: '删除标记：0未删除，1已删除',
  })
  del: number;

  @Column({
    name: 'addtime',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
    comment: '添加时间',
  })
  addtime: Date;

  @Column({
    name: 'validity',
    type: 'datetime',
    nullable: true,
    comment: '有效期',
  })
  validity?: Date;

  @Column({
    name: 'space',
    type: 'bigint',
    width: 20,
    default: 0,
    comment: '套餐包含空间大小(字节)',
  })
  space: number;

  @Column({
    name: 'addvalidity',
    type: 'int',
    width: 11,
    default: 0,
    comment: '增加的有效期',
  })
  addvalidity: number;

  @Column({
    name: 'datetype',
    type: 'int',
    width: 1,
    nullable: true,
    comment: '有效期单位：1天，2月，3年（与 addvalidity 组合）',
  })
  datetype?: number;

  @Column({
    name: 'munber',
    type: 'int',
    width: 11,
    nullable: true,
    comment: '数量限制',
  })
  munber?: number;
}
