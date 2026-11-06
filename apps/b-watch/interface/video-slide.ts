import type { BrandInfo } from "./brand";
import type { VideoDetail } from "./video";

export interface SlideRenderInfo {
  favicon: string;
  /** 品牌信息 */
  brand?: BrandInfo;
  /** 专辑名称 */
  classifyName: string;
  /** 视频详情 */
  detail?: VideoDetail;
}

export interface SlideVideoDetail extends VideoDetail {
  offset: number;
}
