/*
 * @Date: 2024-02-29 15:35:35
 * @Description: 事件类型
 */
import type PolyvPlayer from '@player/kingsway-player'

// 公开事件类型（EVENT 作前缀）
export const EVENT_PLAY = 'play' // 播放
export const EVENT_PAUSE = 'pause' // 暂停
export const EVENT_VOLUME_CHANGE = 'volumechange' // 音量修改
export const EVENT_RATE_CHANGE = 'ratechange' // 速率修改
export const EVENT_TIME_UPDATE = 'timeupdate' // 播放时间更新
export const EVENT_FULLSCREEN_CHANGE = 'fullscreenchange' // 全屏状态改变
export const EVENT_SEEKED = 'seeked' // 跳帧结束
export const EVENT_SEEKING = 'seeking' // 跳帧开始
export const EVENT_ENDED = 'ended' // 播放结束
export const EVENT_ERRER = 'error' // 播放出错
export const EVENT_LOADED_META_DATA = 'loadedmetadata' // 已加载元数据
/** 已加载元数据 */
export const EVENT_LOADED_DATA = 'loadeddata'
/** 浏览器可以播放媒体文件 */
export const EVENT_CAN_PLAY = 'canplay'
/** 浏览器估计它可以在不停止内容缓冲的情况下播放媒体直到结束 */
export const EVENT_CAN_PLAY_THROUGH = 'canplaythrough'
/** 由于暂时缺少数据，播放已停止 */
export const EVENT_WAITING = 'waiting'
export const EVENT_SEND_QOS = 'sendQos';
export const EVENT_TRACK_SWITCHED = 'trackSwitched';
/** 主动暂停 */
export const EVENT_FORWARDLY_PAUSE = 'forwardlyPause';

// 内部私有事件类型（INNER_EVENT 作前缀）
export const INNER_EVENT_VOLUME_CHANGE = 'volumechange' // 音量修改
export const INNER_EVENT_RATE_CHANGE = 'ratechange' // 速率修改
export const INNER_EVENT_TIME_UPDATE = 'timeupdate' // 播放时间更新
export const INNER_EVENT_FULLSCREEN_CHANGE = 'fullscreenchange' // 全屏状态改变
export const INNER_EVENT_SEEKED = 'seeked' // 跳帧结束
export const INNER_EVENT_SEEKING = 'seeking' // 跳帧开始
export const INNER_EVENT_ENDED = 'ended' // 播放结束
export const INNER_EVENT_LOADED_META_DATA = 'loadedmetadata' // 已加载元数据
export const INNER_EVENT_LOADED_DATA = 'loadeddata'
export const INNER_EVENT_CAN_PLAY = 'canplay'
export const INNER_EVENT_CAN_PLAY_THROUGH = 'canplaythrough'
export const INNER_EVENT_WAITING = 'waiting'

// 公开事件
export type PlayerEvent = {
  [EVENT_PLAY]: void,
  [EVENT_PAUSE]: void,
  [EVENT_ENDED]: PolyvPlayer
  [EVENT_LOADED_META_DATA]: PolyvPlayer
  [EVENT_LOADED_DATA]: PolyvPlayer
  [EVENT_CAN_PLAY]: PolyvPlayer
  [EVENT_CAN_PLAY_THROUGH]: PolyvPlayer
  [EVENT_WAITING]: PolyvPlayer
  [EVENT_VOLUME_CHANGE]: PolyvPlayer
  [EVENT_RATE_CHANGE]: PolyvPlayer
  [EVENT_TIME_UPDATE]: PolyvPlayer
  [EVENT_SEEKING]: PolyvPlayer
  [EVENT_SEEKED]: PolyvPlayer
  [EVENT_FULLSCREEN_CHANGE]: boolean
  [EVENT_ERRER]: Event
  [EVENT_SEND_QOS]: Record<string, unknown>;
  [EVENT_TRACK_SWITCHED]: void;
  [EVENT_FORWARDLY_PAUSE]: void;
  [key: string]: any;
}

// 内部私有事件
export type InnerEvent = {
  [INNER_EVENT_VOLUME_CHANGE]: void
  [INNER_EVENT_RATE_CHANGE]: void
  [INNER_EVENT_TIME_UPDATE]: void
  [INNER_EVENT_FULLSCREEN_CHANGE]: void
  [INNER_EVENT_SEEKING]: void
  [INNER_EVENT_SEEKED]: void
  [INNER_EVENT_ENDED]: void
  [INNER_EVENT_LOADED_META_DATA]: void
  [INNER_EVENT_LOADED_DATA]: void
  [INNER_EVENT_CAN_PLAY]: void
  [INNER_EVENT_CAN_PLAY_THROUGH]: void
  [INNER_EVENT_WAITING]: void
}