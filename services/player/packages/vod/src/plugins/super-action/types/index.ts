import type { Writable } from "svelte/store";

export type SuperActionType = 'Shoppable' | 'Customize';
export type ContentType = 'text' | 'html';

export interface SuperActionContent {
  /** 弹层标题 */
  popupTitle?: string;
  /** 弹层描述 */
  description?: string;
  /** 操作按钮 */
  actionText?: string;
  /** 操作链接 */
  actionUrl?: string;
  /** html 内容 */
  actionHtml?: string;
}

export interface Shoppable {
  /** id */
  id: number;
  /** 商品名称 */
  name: string;
  /** 商品描述 */
  description: string;
  /** 商品图片 */
  image: string;
  /** 商品链接 */
  link: string;
  /** 国家 */
  country: string;
  /** 货币符号 */
  currencySymbol: string;
  /** 价格 */
  price: number;
  /** 商品按钮文本 */
  productButtonText: string;
  /** 按钮颜色 */
  buttonColor: string;
  /** 按钮文本颜色 */
  buttonTextColor: string;
  /** 触发按钮文本 */
  triggerText: string;
  /** 是否点击显示 */
  isClickShow: boolean;
  /** 是否自动显示 */
  isAutoShow: boolean;
  /** 自动显示时间 */
  autoShowTime: number;
  /** 是否循环显示 */
  isLoopShow: boolean;
  /** 循环显示时间 */
  loopShowTime: number;
}

export interface SuperActionConfig {
  superActionId: number;
  /** 开关 */
  isOpen: boolean;
  /** SuperAction 类型 */
  superActionType: SuperActionType;

  /** 点击按钮后显示 */
  isClickShow: boolean;
  /** 播放完成后是否显示 */
  isCompleteShow: boolean;
  /** 暂停视频时是否显示 */
  isPauseShow: boolean;
  /** 是否某个时间点显示 */
  isPopShow: boolean;
  /** 显示的时间点 */
  popTime: number;

  /** 触发按钮文案 */
  buttonText: string;
  /** 触发按钮背景色 */
  buttonColor: string;
  /** 触发按钮字体色 */
  buttonTextColor: string;

  /** 弹出类型，文本或 html 类型 */
  type: ContentType;
  /** 内容配置 */
  content: SuperActionContent;
  /** 商品配置 */
  shoppable: Shoppable | null;
}

export type Writableify<T> = {
  [P in keyof T]: T[P] extends object ? Writableify<T[P]> : Writable<T[P]>;
};