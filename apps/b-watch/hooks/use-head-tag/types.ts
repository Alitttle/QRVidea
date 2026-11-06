import type { GoogleSEOVideoObject, VideoResolution } from "~/interface/video";

export interface MetaData {
  /** 页面地址 */
  href?: string;
  /** 网页标题 */
  title?: string;
  /** 网页描述 */
  description?: string;
  /** 缩略图 */
  image?: string;
  /** 分辨率列表 */
  resolutions?: VideoResolution[];
  /** 视频地址 */
  video?: string;
  /** 视频宽度 */
  videoWidth?: number;
  /** 视频高度 */
  videoHeight?: number;
  /** 谷歌 seo 视频对象 */
  googleSEOVideoObject?: GoogleSEOVideoObject;
  /** 为 true 时输出 robots noindex */
  needNoIndex?: boolean;
}

export interface LinkData {
  /** ico 地址 */
  icoUrl?: string;
  /** 权威属性 */
  canonical?: boolean | string;
}

export interface HeadTagOptions {
  /** 是否自动添加 href 的 meta 标签，默认：true */
  autoHrefMeta?: boolean;
}
