import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

export enum CustomPageStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}

@Entity('custom_page', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '自定义页面表',
})
@Index('idx_custom_page_userid', ['userid'])
@Index('idx_custom_page_userid_page_name', ['userid', 'pageName'])
export class CustomPage {
  @PrimaryGeneratedColumn('uuid', {
    name: 'id',
    comment: '自定义页面ID',
  })
  id: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '用户ID',
    charset: 'utf8',
  })
  userid: string;

  @Column({
    name: 'page_name',
    type: 'varchar',
    length: 255,
    nullable: false,
    comment: '页面名称',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  pageName: string;

  @Column({
    name: 'description',
    type: 'text',
    nullable: true,
    comment: '页面描述',
    charset: 'utf8mb4',
    collation: 'utf8mb4_unicode_ci',
  })
  description?: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 16,
    nullable: false,
    default: CustomPageStatus.DRAFT,
    comment: '页面状态：draft / published',
  })
  status: CustomPageStatus;

  @Column({
    name: 'html_url',
    type: 'text',
    nullable: true,
    comment: '草稿 HTML 片段地址',
  })
  htmlUrl?: string;

  @Column({
    name: 'css_url',
    type: 'text',
    nullable: true,
    comment: '草稿 CSS 地址',
  })
  cssUrl?: string;

  @Column({
    name: 'js_url',
    type: 'text',
    nullable: true,
    comment: '草稿 JS 地址',
  })
  jsUrl?: string;

  @Column({
    name: 'full_html_url',
    type: 'text',
    nullable: true,
    comment: '发布后的完整 HTML 页面地址',
  })
  fullHtmlUrl?: string;

  @Column({
    name: 'full_html_hash',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '当前完整 HTML 内容的唯一 hash，用于判断页面是否被修改',
  })
  fullHtmlHash?: string;

  @Column({
    name: 'preview_url',
    type: 'text',
    nullable: true,
    comment: '预览页 OSS 地址，约一天后由定时任务删除',
  })
  previewUrl?: string;

  @Column({
    name: 'preview_url_delete_at',
    type: 'datetime',
    nullable: true,
    comment: '预览页 OSS 计划删除时间（保存草稿时设为当前时间+1天）',
  })
  previewUrlDeleteAt?: Date;

  @Column({
    name: 'ptime',
    type: 'datetime',
    nullable: false,
    comment: '创建时间',
  })
  ptime: Date;

  @Column({
    name: 'lmodify',
    type: 'datetime',
    nullable: false,
    comment: '最近更新时间',
  })
  lmodify: Date;
}
