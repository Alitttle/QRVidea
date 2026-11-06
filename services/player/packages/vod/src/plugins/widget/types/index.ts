export type WidgetType = 'WeChat' | 'Instagram' | 'facebook' | 'telegram' | 'linkedIn' | 'x' | 'line';

export interface WidgetConfig {
  /** 是否开启 */
  isOpen: boolean;
  /** 类型 */
  type: WidgetType;
  /** 标题 */
  title: string;
  /** 链接 */
  linkUrl: string;
  /** 二维码地址 */
  qrCodeUrl: string;
  /** 按钮颜色 */
  buttonColor: string;
}