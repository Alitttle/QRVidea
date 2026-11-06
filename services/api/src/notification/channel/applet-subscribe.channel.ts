import { Injectable } from '@nestjs/common';
import apollo from '../../config/runtime-settings';
import { env } from '../../config';
import {
  LOCAL_ERRCODE,
  NotificationChannel,
  NotificationChannelName,
  NotificationSendInput,
  NotificationSendResult,
} from './notification-channel';

const MAX_KEYWORD_VALUE_LENGTH = 20;

/**
 * 提醒渠道占位。墨西哥不调用 Polyv Java / 微信代发，扫描可以记账，发送始终关闭。
 */
@Injectable()
export class AppletSubscribeChannel implements NotificationChannel {
  readonly name: NotificationChannelName = 'applet_subscribe';

  /** 模板 ID 未配置（Apollo `notification.applet.templateId`）→ 渠道不可用，任务只扫描不发送 */
  isEnabled(): boolean {
    return false;
  }

  getTemplateId(): string {
    return apollo.getNotificationSetting()?.templateId || '';
  }

  /** 正式版小程序发 formal，其余环境发 trial（体验版） */
  getMiniprogramState(): 'formal' | 'trial' | 'developer' {
    return env === 'production' || env === 'preRelease' ? 'formal' : 'trial';
  }

  /**
   * 按 Apollo `notification.applet.keywordMap`（keyword → 业务字段名）把业务字段拼成微信 data。
   * 模板换了只改配置不改代码（D12）。
   */
  buildTemplateData(
    keywordMap: Record<string, string>,
    fields: Record<string, string | number>,
  ): Record<string, { value: string }> {
    const data: Record<string, { value: string }> = {};
    for (const [keyword, fieldName] of Object.entries(keywordMap || {})) {
      const raw = fields?.[fieldName];
      const value = raw === undefined || raw === null ? '' : String(raw);
      data[keyword] = { value: value.slice(0, MAX_KEYWORD_VALUE_LENGTH) };
    }
    return data;
  }

  send(_input: NotificationSendInput): Promise<NotificationSendResult> {
    return Promise.resolve({
      ok: false,
      errcode: LOCAL_ERRCODE.TEMPLATE_NOT_CONFIGURED,
      errmsg: 'applet subscribe channel is disabled',
    });
  }
}
