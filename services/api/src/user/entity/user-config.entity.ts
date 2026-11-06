import { Entity, Column, PrimaryColumn } from 'typeorm';
import { YesNoStatus } from '../../resource-check/resource.types';
import apollo from '../../config/runtime-settings';

@Entity('user_config', {
  database: apollo.getPrimaryMysqlDatabase(),
})
export class UserConfigEntity {
  @PrimaryColumn({ name: 'userId', type: 'varchar', length: 64 })
  userId: string;

  @Column({ name: 'hlsLevel', type: 'varchar', length: 32, default: 'open' })
  hlsLevel: string;

  @Column({ name: 'previewDuration', type: 'int', default: 180 })
  previewDuration: number;

  @Column({
    name: 'hlsDomainPrefix',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  hlsDomainPrefix?: string | null;

  @Column({ name: 'status', type: 'char', length: 1, default: 'Y' })
  status: YesNoStatus;

  @Column({ name: 'hlsNoEncryption', type: 'char', length: 1, default: 'N' })
  hlsNoEncryption: string;

  @Column({ name: 'useHttps', type: 'char', length: 1, default: 'N' })
  useHttps: string;

  @Column({ name: 'tokenTtl', type: 'int', default: 600 })
  tokenTtl: number;

  @Column({ name: 'notifyUrl', type: 'varchar', length: 200, nullable: true })
  notifyUrl?: string | null;

  @Column({ name: 'cdnPlan', type: 'tinyint', default: 0 })
  cdnPlan: number;

  @Column({ name: 'tsCdn', type: 'varchar', length: 60, nullable: true })
  tsCdn?: string | null;

  @Column({ name: 'ptsCdn', type: 'varchar', length: 60, nullable: true })
  ptsCdn?: string | null;

  @Column({ name: 'hlsKeyDomain', type: 'varchar', length: 60, nullable: true })
  hlsKeyDomain?: string | null;

  @Column({
    name: 'ptsAuthType',
    type: 'tinyint',
    default: 10,
    comment: 'pts 授权类型，10 点到点授权，20 三方授权',
  })
  ptsAuthType: number;

  @Column({ name: 'isCanary', type: 'tinyint', width: 1, default: 0 })
  isCanary: number;

  @Column({ name: 'ffmpegVersion', type: 'tinyint', width: 1, default: 0 })
  ffmpegVersion: number;

  @Column({
    name: 'minHlsKeyVersion',
    type: 'tinyint',
    default: 9,
    comment: '可使用的、最低的、访问 HLS key 的版本',
  })
  minHlsKeyVersion: number;

  @Column({
    name: 'minHlsKeyMinorVersion',
    type: 'tinyint',
    default: 0,
    comment: '可使用的、最低的、访问 HLS key 的次版本',
  })
  minHlsKeyMinorVersion: number;

  @Column({
    name: 'minFlashKeyVersion',
    type: 'tinyint',
    default: 10,
    comment: '可使用的、最低的、访问 Flash key 的版本',
  })
  minFlashKeyVersion: number;

  @Column({
    name: 'hlsPrivate',
    type: 'tinyint',
    default: 0,
    comment: '私有加密版本，0-不加密，1-加密版本1.0。',
  })
  hlsPrivate: number;

  @Column({
    name: 'nkv',
    type: 'int',
    default: 12,
    comment: 'native解密key的版本',
  })
  nkv: number;

  @Column({
    name: 'storage_type',
    type: 'varchar',
    length: 20,
    default: 'ab',
    comment: '存储类型(ab-阿里云、hw-华为云)',
  })
  storageType: string;
}
