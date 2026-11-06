import { ConfigSetting } from './config-setting';

export interface INotificationSetting {
  /**
   * 小程序订阅消息模板 ID（微信公共模板库「账户余额提醒」，D12）。
   * 为空表示模板尚未配置：worker 只扫描、只落记录，不调用微信发送接口，也不报错刷屏。
   * Apollo key：`notification.applet.templateId`
   */
  templateId: string;
  /**
   * 微信模板 keyword → 业务字段名 的映射（D12：模板定下来后不改代码即可调整字段）。
   * 例（模版 30792）：{ "thing4": "packageName", "amount1": "balance", "thing3": "tip" }
   * Apollo key：`notification.applet.keywordMap`
   */
  keywordMap: Record<string, string>;
}

/**
 * 代码默认值（仓内惯例：默认值 + Apollo 可覆盖）。
 * templateId 默认空串 —— 运营在 mp.weixin.qq.com 核实「账户余额提醒」可用后，
 * 由 Operator 在 Apollo 配置真实模板 ID，无需发版。
 */
const defaultNotificationSetting: INotificationSetting = {
  templateId: '',
  keywordMap: {},
};

/** 到期提醒的剩余天数档位（D9），命中即发一次 */
export const EXPIRE_REMAINING_DAYS = [30, 15, 7] as const;

/** 流量预警阈值（D9）：已用/总量 ≥ 80% 发一次、≥ 95% 再发一次 */
export const FLOW_USAGE_THRESHOLDS = [80, 95] as const;

/** 空间预警阈值：与流量同一口径，已用/总量 ≥ 80% 发一次、≥ 95% 再发一次 */
export const SPACE_USAGE_THRESHOLDS = [80, 95] as const;

/** 发送优先级（D12：额度先发先吃，按优先级发）。同档 95% 先于 80%，流量先于空间。 */
export const NOTIFICATION_TYPE_PRIORITY = [
  'expire_7',
  'expire_15',
  'expire_30',
  'flow_95',
  'space_95',
  'flow_80',
  'space_80',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPE_PRIORITY)[number];

/** 订阅消息点击后打开的小程序页面（D12 触点闭环：落到手机版首页看用量） */
export const NOTIFICATION_APPLET_PAGE = 'pages/index/index';

export class NotificationSetting extends ConfigSetting<INotificationSetting> {
  setting: INotificationSetting;
  constructor() {
    super();
    this.setting = this.setting || { ...defaultNotificationSetting };
  }

  setTemplateId(templateId: string) {
    this.setting.templateId = String(templateId || '').trim();
  }

  setKeywordMap(keywordMap: unknown) {
    if (!keywordMap || typeof keywordMap !== 'object') {
      this.setting.keywordMap = {};
      return;
    }
    const result: Record<string, string> = {};
    for (const [keyword, field] of Object.entries(
      keywordMap as Record<string, unknown>,
    )) {
      if (typeof field === 'string' && field) {
        result[keyword] = field;
      }
    }
    this.setting.keywordMap = result;
  }

  getTemplateId(): string {
    return this.setting?.templateId || '';
  }

  getKeywordMap(): Record<string, string> {
    return this.setting?.keywordMap || {};
  }

  /** 模板未配置时不发送（只扫描 + 落记录） */
  isEnabled(): boolean {
    return !!this.getTemplateId();
  }

  get() {
    return this.setting;
  }
}
