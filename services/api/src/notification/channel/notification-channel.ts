/**
 * 提醒渠道抽象（docs/research-notes.md §4.1「工程对策」）。
 *
 * 本期只实现小程序一次性订阅消息（D12）；将来若改服务号模板消息 / 短信，
 * 只需再加一个实现类，扫描、幂等、发送记录表都不用动。
 */

/** 渠道名，落 notification_log.channel */
export type NotificationChannelName = 'applet_subscribe';

export interface NotificationSendInput {
  /** 收件人在该渠道下的地址：小程序订阅消息 = cuplayer 库 user.openId */
  openId: string;
  /** 用户点消息后打开的小程序页面 */
  page: string;
  /**
   * 业务字段字典（如 remainingDays / packageName / availableFlow）。
   * 由渠道按 Apollo `notification.applet.keywordMap`（keyword → 业务字段名）映射成微信 data，
   * 模板换了只改配置不改代码（D12）。
   */
  fields: Record<string, string | number>;
}

export interface NotificationSendResult {
  /** 是否发送成功（微信 errcode === 0） */
  ok: boolean;
  /** 微信 errcode；渠道自身前置失败时用本地负数码 */
  errcode: number;
  errmsg: string;
}

export interface NotificationChannel {
  readonly name: NotificationChannelName;
  /** 渠道是否可用（模板 ID 未配置时返回 false → 任务只扫描不发送，不报错刷屏） */
  isEnabled(): boolean;
  send(input: NotificationSendInput): Promise<NotificationSendResult>;
}

/** 微信订阅消息返回码（D9 第 5 条、D12） */
export const WX_SUBSCRIBE_ERRCODE = {
  /** 成功 */
  OK: 0,
  /** 用户拒绝/无配额（本期不重试、不上短信兜底，只落记录） */
  NO_QUOTA: 43101,
  /** 用户关闭了主开关 */
  MASTER_SWITCH_OFF: 20004,
} as const;

/** 渠道自身前置失败的本地码（非微信返回，用负数避免与微信码混淆） */
export const LOCAL_ERRCODE = {
  /** Apollo 未配置 templateId */
  TEMPLATE_NOT_CONFIGURED: -1,
  /** 调用 live 内部代发接口失败/超时 */
  INNER_API_FAIL: -2,
} as const;
