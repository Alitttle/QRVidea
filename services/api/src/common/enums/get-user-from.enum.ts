export enum GetUserFrom {
  KNOW_0 = '0',
  KNOW_1 = '1',
  KNOW_2 = '2',
  KNOW_3 = '3',
  KNOW_4 = '4',
  KNOW_5 = '5',
  KNOW_6 = '6',
}

export const GetUserFromMessage = {
  [GetUserFrom.KNOW_0]: '搜索引擎',
  [GetUserFrom.KNOW_1]: '媒体文章',
  [GetUserFrom.KNOW_2]: '网站广告',
  [GetUserFrom.KNOW_3]: '户外广告',
  [GetUserFrom.KNOW_4]: '朋友介绍',
  [GetUserFrom.KNOW_5]: '线下活动（展会、沙龙）',
  [GetUserFrom.KNOW_6]: '其他',
};

export const getName = (index: string): string => {
  return GetUserFromMessage[index as GetUserFrom] || '';
};
