/**
 * D9 / D12 契约测试 —— 客户提醒（到期 / 流量）的 Apollo 设置与阈值口径
 *
 * 对应 docs/execution-plan.md §5.3：模板配置放 Apollo（`notification.applet.templateId` /
 * `notification.applet.keywordMap`），**代码必须有可用默认值/开关**：模板 ID 未到位时任务只扫描
 * 不发送、不报错刷屏。
 *
 * 同时锁死主代理硬规则 ④ 的优先级顺序：expire_7 > expire_15 > expire_30 > flow_95 > flow_80，
 * 以及 D9 的到期档位（30/15/7）与流量阈值（80%/95%）。
 */
import {
  EXPIRE_REMAINING_DAYS,
  FLOW_USAGE_THRESHOLDS,
  NOTIFICATION_APPLET_PAGE,
  NOTIFICATION_TYPE_PRIORITY,
  NotificationSetting,
  SPACE_USAGE_THRESHOLDS,
} from './notification-setting';

describe('NotificationSetting（D12：模板 ID 走 Apollo，未配置时不发送）', () => {
  it('默认 templateId 为空 → isEnabled() 为 false（模板未到位只扫描不发送）', () => {
    const setting = new NotificationSetting();

    expect(setting.getTemplateId()).toBe('');
    expect(setting.isEnabled()).toBe(false);
    expect(setting.getKeywordMap()).toEqual({});
  });

  it('Apollo 配了 templateId → isEnabled() 为 true，且首尾空格被去掉', () => {
    const setting = new NotificationSetting();

    setting.setTemplateId('  TMPL-account-balance  ');

    expect(setting.getTemplateId()).toBe('TMPL-account-balance');
    expect(setting.isEnabled()).toBe(true);
  });

  it('keywordMap 只保留 string 值的映射（模板 keyword → 业务字段名）', () => {
    const setting = new NotificationSetting();

    setting.setKeywordMap({
      thing1: 'packageName',
      number2: 'remainingDays',
      time3: 'expireDate',
      bad1: 123,
      bad2: null,
      bad3: '',
    });

    expect(setting.getKeywordMap()).toEqual({
      thing1: 'packageName',
      number2: 'remainingDays',
      time3: 'expireDate',
    });
  });

  it('keywordMap 传非法值（null / 字符串 / 数字）→ 回落空对象，不抛异常', () => {
    const setting = new NotificationSetting();

    for (const bad of [null, undefined, 'not-a-json', 123]) {
      setting.setKeywordMap(bad);
      expect(setting.getKeywordMap()).toEqual({});
    }
  });

  it('Apollo 删掉 templateId 后回到关闭状态（可回滚）', () => {
    const setting = new NotificationSetting();
    setting.setTemplateId('TMPL-x');

    setting.setTemplateId('');

    expect(setting.isEnabled()).toBe(false);
  });
});

describe('提醒口径常量（D9 / D12）', () => {
  it('到期档位是 30 / 15 / 7 天（需求3 原文：1 个月 / 15 天 / 7 天）', () => {
    expect([...EXPIRE_REMAINING_DAYS]).toEqual([30, 15, 7]);
  });

  it('流量阈值是 80% 与 95%（D9 第 2 条）', () => {
    expect([...FLOW_USAGE_THRESHOLDS]).toEqual([80, 95]);
  });

  it('空间阈值与流量相同：80% 与 95%', () => {
    expect([...SPACE_USAGE_THRESHOLDS]).toEqual([80, 95]);
  });

  it('硬规则 ④：优先级 expire_7 > expire_15 > expire_30 > flow_95 > space_95 > flow_80 > space_80', () => {
    expect([...NOTIFICATION_TYPE_PRIORITY]).toEqual([
      'expire_7',
      'expire_15',
      'expire_30',
      'flow_95',
      'space_95',
      'flow_80',
      'space_80',
    ]);
  });

  it('订阅消息点击后落到手机版首页（tabBar 第一项，D11）', () => {
    expect(NOTIFICATION_APPLET_PAGE).toBe('pages/index/index');
  });
});
