/**
 * D7 契约测试 —— 小程序上传大小上限的 Apollo 设置（代码默认值 + Apollo 可覆盖）
 *
 * 对应 docs/execution-plan.md §2.1：新增 `src/common/apollo/upload-setting.ts`（仿 wx-setting.ts
 * 的 ConfigSetting 模式），默认值 500MB = 524288000 byte；Apollo key `upload.applet.maxFileSize`。
 * 关键点：**测试环境不配 Apollo 也必须能跑通**（D7），所以默认值路径要有测试。
 */
import {
  DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE,
  UploadSetting,
} from './upload-setting';

describe('UploadSetting（D7：小程序上传单文件大小上限）', () => {
  it('代码默认值就是 500MB = 524288000 byte', () => {
    // D7 口径：500MB 按 1MB = 1024*1024 byte 算 → 500 * 1024 * 1024 = 524288000。
    // （上一轮这里写成 500*1024*1000 = 512000000，与同文件其它断言及 D7 矛盾，已修正。）
    expect(DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE).toBe(524288000);
    expect(DEFAULT_APPLET_UPLOAD_MAX_FILE_SIZE).toBe(500 * 1024 * 1024);
  });

  it('Apollo 没配任何值时，读到的就是默认值（测试环境可跑通）', () => {
    const setting = new UploadSetting();

    expect(setting.getMaxFileSize()).toBe(524288000);
    expect(setting.get()).toEqual({ maxFileSize: 524288000 });
  });

  it('Apollo 覆盖后读到新值', () => {
    const setting = new UploadSetting();

    setting.setMaxFileSize(104857600);

    expect(setting.getMaxFileSize()).toBe(104857600);
    expect(setting.get().maxFileSize).toBe(104857600);
  });

  it('非法值（0 / 负数 / NaN / 非数字）被忽略，不会签出「不限大小」的上限', () => {
    const setting = new UploadSetting();

    for (const bad of [0, -1, Number.NaN, 'abc' as unknown as number]) {
      setting.setMaxFileSize(bad);
      expect(setting.getMaxFileSize()).toBe(524288000);
    }
  });

  it('数字字符串（Apollo 里配置常是字符串）也能被接受', () => {
    const setting = new UploadSetting();

    setting.setMaxFileSize('209715200' as unknown as number);

    expect(setting.getMaxFileSize()).toBe(209715200);
  });

  it('setting 被整体置空后仍回落默认值', () => {
    const setting = new UploadSetting();

    setting.set(undefined);

    expect(setting.getMaxFileSize()).toBe(524288000);
  });
});
