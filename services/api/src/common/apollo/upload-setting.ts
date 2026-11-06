import { ConfigSetting } from './config-setting';

export interface IUploadSetting {
  /** 小程序（手机版）上传单个视频文件的大小上限，单位 byte */
  maxFileSize: number;
}

/**
 * 小程序上传单文件大小上限的代码默认值：500MB（D7）。
 *
 * 仓内惯例是「代码硬编码默认值 + Apollo 可覆盖」（见 wx-setting.ts 的 defaultWxSetting），
 * 所以测试环境不配 Apollo 也能跑通。
 * Apollo key：`upload.applet.maxFileSize`（appId polyv-cuplayer / cluster default / namespace **application**，也可放 backend.vod-datasource）。
 */
export const DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE = 524288000;

const defaultUploadSetting: IUploadSetting = {
  maxFileSize: DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE,
};

export class UploadSetting extends ConfigSetting<IUploadSetting> {
  setting: IUploadSetting;
  constructor() {
    super();
    this.setting = this.setting || { ...defaultUploadSetting };
  }

  setMaxFileSize(maxFileSize: number) {
    const value = Number(maxFileSize);
    if (!Number.isFinite(value) || value <= 0) {
      return;
    }
    this.setting.maxFileSize = value;
  }

  /** 读取上限，非法/缺失时回落到代码默认值 */
  getMaxFileSize(): number {
    const value = Number(this.setting?.maxFileSize);
    return Number.isFinite(value) && value > 0
      ? value
      : DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE;
  }

  get() {
    return this.setting;
  }
}
