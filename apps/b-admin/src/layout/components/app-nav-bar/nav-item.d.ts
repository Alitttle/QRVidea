export interface MenuItem {
  icon: string;
  activeIcon: string;
  path: string;
  query?: Record<string, string>;
  title: string;
  children?: MenuItem[]; // 支持二级菜单
  isNew?: boolean; // 是否显示新功能标签
  isBeta?: boolean; // 是否显示 beta 标识
}
