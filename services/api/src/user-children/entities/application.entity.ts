import { Entity, Column, PrimaryColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('application', {
  database: apollo.getPrimaryMysqlDatabase(),
  comment: '子账号 application 权限',
})
export class ChildApplication {
  @PrimaryColumn({
    name: 'appId',
    type: 'varchar',
    length: 64,
  })
  appId: string;

  @Column({
    name: 'childUserId',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  childUserId: string | null;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  userId: string | null;

  /** 0-全部分类,1-禁止分类,2-允许分类 */
  @Column({
    name: 'type',
    type: 'tinyint',
    width: 4,
    nullable: true,
  })
  type: number | null;

  @Column({
    name: 'denyCatalog',
    type: 'text',
    nullable: true,
  })
  denyCatalog: string | null;

  @Column({
    name: 'allowCatalog',
    type: 'text',
    nullable: true,
  })
  allowCatalog: string | null;

  @Column({
    name: 'permissions',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  permissions: string | null;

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

  @Column({
    name: 'enabled',
    type: 'char',
    length: 1,
    nullable: true,
  })
  enabled: string | null;

  @Column({
    name: 'allowDownloadCatalog',
    type: 'text',
    nullable: true,
  })
  allowDownloadCatalog: string | null;
}
