/** 外链类型 */
export const LinkType = Object.freeze({
  /** 通用链接 */
  Universal: 10,
  /** 多平台链接 */
  Multi: 11,
  /** 调用原生方法 */
  Native: 12
});

/** 跳转方式 */
export const JumpWay = Object.freeze({
  /** 弹出框打开 */
  Popup: 'POP_UP',
  /** 新窗口打开 */
  NewWindow: 'NEW_WINDOW',
  /** 当前窗口打开 */
  CurrentWindow: 'CURRENT_WINDOW'
});
