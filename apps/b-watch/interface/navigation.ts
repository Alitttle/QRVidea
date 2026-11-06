export enum ChannelNavigationType {
  /** 链接 */
  Url = "url",
  /** 二级导航 */
  Navigation = "navigation",
}

/** 频道导航栏链接类型 */
export enum ChannelNavigationUrlType {
  /** 自定义链接 */
  CustomUrl = "custom-url",
  /** 分类名 */
  CategoryName = "category-name",
}

export interface ChannelNavigationData {
  /** 导航 id */
  navId: number;
  /** 导航名称 */
  name: string;
  /** 导航类型 */
  type: ChannelNavigationType;
  /** 链接类型 */
  urlType?: ChannelNavigationUrlType;
  /** 链接 */
  url?: string;
  /** 分类信息 */
  channelBox?: {
    active: boolean;
    url: string;
  };
  /** 二级导航 */
  children?: ChannelNavigationData[];
}
