/**
 * 进度预览配置
 */
export interface ProcessPreviewConfig {
  /** 图片数量 */
  count: number;
  /** 总时长 */
  duration: number;
  /** 一行数量 */
  rowCount: number;
  /** 雪碧图地址 */
  url: string;
  /** 单张图片宽度 */
  width: number;
  /** 单张图片高度 */
  height: number;
}
