import { NotificationChannel } from './channel/notification-channel';

/**
 * 提醒渠道的 DI token（渠道抽象，见 docs/research-notes.md §4.1「工程对策」）。
 *
 * 本期绑定 `AppletSubscribeChannel`（小程序一次性订阅消息，D12）；
 * 将来若改服务号模板消息 / 短信，只需在 `NotificationModule` 换一个 provider，
 * 扫描、优先级、幂等与发送记录表都不用动。
 */
export const NOTIFICATION_CHANNEL = 'NOTIFICATION_CHANNEL';

export type NotificationChannelProvider = NotificationChannel;
