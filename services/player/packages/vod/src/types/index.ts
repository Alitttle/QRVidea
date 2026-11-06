export type Optional<T> = T | undefined; // 可选
export type Arrayable<T> = T | T[]

/**
 * 多语言音轨信息
 */
export interface LanguageTrackItem {
  /** 语言 */
  language: string;
  /** 字幕地址 */
  srtUrl: string;
  /** 切换的目标语言 */
  targetLanguage: string;
  /** 切换的目标源 */
  targetM3u8Url: string;
}
