export enum RegisterTypeEnum {
  WEBSITE = 1,
  WX_APPLET = 2,
  GOOGLE = 3,
  EMAIL = 4,
}

export const RegisterTypeDescription = {
  [RegisterTypeEnum.WEBSITE]: '网页注册',
  [RegisterTypeEnum.WX_APPLET]: '微信小程序注册',
  [RegisterTypeEnum.GOOGLE]: 'Google 登录注册',
  [RegisterTypeEnum.EMAIL]: '邮箱注册',
};
