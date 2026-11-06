import { Entity, Column, PrimaryGeneratedColumn, Index } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('available_traffic', { database: apollo.getPrimaryMysqlDatabase() })
@Index('idx_userid', ['userid'])
export class AvailableTraffic {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
    comment: '主键ID',
  })
  id: number;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 10,
    nullable: true,
    comment: '用户ID',
    collation: 'utf8_unicode_ci',
  })
  userid?: string;

  @Column({
    name: 'flow',
    type: 'bigint',
    nullable: true,
    comment: '流量',
  })
  flow?: number;

  @Column({
    name: 'cmoney',
    type: 'double',
    default: 0,
    comment: 'C币',
  })
  cmoney: number;

  @Column({
    name: 'del',
    type: 'tinyint',
    width: 1,
    default: 0,
    comment: '删除标记',
  })
  del: number;

  @Column({
    name: 'datetime',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
    comment: '更新时间',
  })
  datetime: Date;

  @Column({
    name: 'consumption',
    type: 'double',
    default: 0,
    comment: '消费金额',
  })
  consumption: number;

  @Column({
    name: 'Payment',
    type: 'double',
    default: 0,
    comment: '支付金额',
  })
  Payment: number;

  @Column({
    name: 'expirationtime',
    type: 'datetime',
    nullable: true,
    comment: '过期时间',
  })
  expirationtime?: Date;

  @Column({
    name: 'buyflow',
    type: 'bigint',
    default: 0,
    comment: '购买流量',
  })
  buyflow: number;

  @Column({
    name: 'consumptionflow',
    type: 'bigint',
    default: 0,
    comment: '消费流量',
  })
  consumptionflow: number;

  @Column({
    name: 'lastrecharge',
    type: 'datetime',
    nullable: true,
    comment: '最后充值时间',
  })
  lastrecharge?: Date;

  @Column({
    name: 'space',
    type: 'bigint',
    nullable: true,
    comment: '存储空间',
  })
  space?: number;
}
