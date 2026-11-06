/**
 * 微信登录进度枚举
 */
// export enum WxLoginProgress {
//   /**
//    * 未扫码
//    */
//   INIT = 3001,

//   /**
//    * 扫码成功
//    */
//   SCANNED = 3002,

//   /**
//    * 授权成功
//    */
//   AUTHORIZATION_SUCCESS = 3003,

//   /**
//    * 授权失败
//    */
//   AUTHORIZATION_FAIL = 3004,

//   /**
//    * 注册中
//    */
//   REGISTERING = 3005,

//   /**
//    * 注册失败
//    */
//   REGISTER_FAIL = 3006,

//   /**
//    * 登录成功
//    */
//   LOGIN_SUCCESS = 3007,

//   /**
//    * 过期
//    */
//   EXPIRE = 3008,

//   /**
//    * 登录失败
//    */
//   LOGIN_FAIL = 3009,
// }

export const WxLoginProgress = {
  INIT: {
    name: 'INIT',
    code: 3001,
  },
  SCANNED: {
    name: 'SCANNED',
    code: 3002,
  },
  AUTHORIZATION_SUCCESS: {
    name: 'AUTHORIZATION_SUCCESS',
    code: 3003,
  },
  AUTHORIZATION_FAIL: {
    name: 'AUTHORIZATION_FAIL',
    code: 3004,
  },
  REGISTERING: {
    name: 'REGISTERING',
    code: 3005,
  },
  REGISTER_FAIL: {
    name: 'REGISTER_FAIL',
    code: 3006,
  },
  LOGIN_SUCCESS: {
    name: 'LOGIN_SUCCESS',
    code: 3007,
  },
  EXPIRE: {
    name: 'EXPIRE',
    code: 3008,
  },
  LOGIN_FAIL: {
    name: 'LOGIN_FAIL',
    code: 3009,
  },
} as const;

export type WxLoginProgressKey = keyof typeof WxLoginProgress;

export type WxLoginProgressValue =
  (typeof WxLoginProgress)[keyof typeof WxLoginProgress];

/**
 * 将字符串转换为对应的枚举值
 * @param status 状态字符串
 * @returns 对应的枚举值，如果未找到则返回 undefined
 */

export function convertWithName(
  status: string,
): WxLoginProgressValue | undefined {
  if (/^\d+$/.test(status)) {
    return undefined;
  }
  const key = status.toUpperCase() as WxLoginProgressKey;
  return WxLoginProgress[key]; // 可能返回undefined
}
