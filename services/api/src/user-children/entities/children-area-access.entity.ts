import { Entity, Column, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('children_area_access', {
  database: apollo.getPrimaryMysqlDatabase(),
  comment: '子账号播放地区权限',
})
export class ChildrenAreaAccess {
  @PrimaryColumn({
    name: 'childuserid',
    type: 'varchar',
    length: 50,
  })
  childuserid: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  userid: string | null;

  /** 0 = NONE */
  @Column({
    name: 'type',
    type: 'tinyint',
    width: 4,
    nullable: true,
  })
  type: number | null;

  @Column({
    name: 'createdTime',
    type: 'datetime',
    nullable: true,
  })
  createdTime?: Date;

  @Column({
    name: 'lastModified',
    type: 'datetime',
    nullable: true,
  })
  lastModified?: Date;
}
