import { EventEmitter } from 'events';
import config from './index';
import {
  getAnalyticsMysqlDatabase,
  getLiveMysqlSetting,
  getLiveMysqlDatabase,
  getAnalyticsMysqlSetting,
  getCuplayerMysqlDatabase,
  getCuplayerMysqlSetting,
  getImageAliyunSettingByBucket,
  getPrimaryMysqlDatabase,
  getPrimaryMysqlSetting,
  getRedisSetting,
  getRedisSettingWaitUpdated,
  getVodRedisSetting,
  getVodRedisSettingV2,
} from './data-source';

const emitter = new EventEmitter();
const emitterOn = emitter.on.bind(emitter) as EventEmitter['on'];
const emitterEmit = emitter.emit.bind(emitter) as EventEmitter['emit'];

function isDefaultEmail(userId: string, email: string): boolean {
  const defaultEmail = `polyv-default-${userId}@polyv.net`;
  return defaultEmail === email;
}

/** 兼容原 apollo 默认导出，实现改为读取 src/config */
const runtimeSettings = {
  on: emitterOn,
  emit: emitterEmit,

  getRegisterEmailDefaultGenerateTemplate(): string {
    return config.registerEmailDefaultTemplate || 'polyv-default-%s@polyv.net';
  },

  getRedisSetting,
  getRedisSettingWaitUpdated,
  getVodRedisSetting,
  getVodRedisSettingV2,

  getAliyunSetting() {
    return config.legacyAliyunOss;
  },

  isDefaultEmail(userId: string, email?: string): boolean {
    if (!email) {
      return false;
    }
    return isDefaultEmail(userId, email);
  },

  getVideoDfnNumMap(userId: string): number {
    return config.videoDfnNumMap[userId] ?? -1;
  },

  getImageAliyunSettingByBucket,

  getForceUseUseridCatatreeStatusIdxUserIds(): string[] {
    const raw = config.forceUseUseridCatatreeStatusIdxUserIds;
    if (!raw) {
      return [];
    }
    return raw.split(',').filter(Boolean);
  },

  getAlbumGroupMaxVideoLimit(): number {
    return config.albumGroupMaxVideoLimit ?? 200;
  },

  getAnalyticsMysqlSetting,
  getAnalyticsMysqlDatabase,
  getLiveMysqlSetting,
  getLiveMysqlDatabase,
  getPrimaryMysqlSetting,
  getPrimaryMysqlDatabase,
  getCuplayerMysqlSetting,
  getCuplayerMysqlDatabase,

  getNotificationSetting() {
    return {
      templateId: '',
      keywordMap: {} as Record<string, string>,
    };
  },

  getWxSetting() {
    return {
      appId: '',
      appSecret: '',
    };
  },

  test() {
    return 'test';
  },
};

export default runtimeSettings;
