/**
 * WS3 验收契约测试 —— 新增 config `playerWatchDomain`（D8）
 *
 * 对应 docs/execution-plan.md §3.1：值必须对齐 PC 管理后台的 `VITE_PLAYER_WATCH_DOMAIN`
 * （cuplayer-admin/env/.env.dev|.env.test = develop-3-my.polyv.net，.env.pre|.env.prod = go.plvideo.cn）。
 * 两端不一致 → 同一个视频在 PC 与手机版扫出来的二维码指向不同域名，客户困惑 + 统计分裂（D8 否掉 (a)2 的理由）。
 *
 * 注意：不要与既有的 `watchDomain` 混淆（那是自定义页面/专栏的观看域 watch.52player.net）。
 */
import config from './index';
import development from './development';
import local from './local';
import preRelease from './preRelease';
import production from './production';

const HOST_PATTERN = /^[a-z0-9.-]+\.[a-z]{2,}$/i;

describe('config.playerWatchDomain（WS3 验收点 1 的配置面）', () => {
  it('dev / local 环境对齐管理端观看域 test-m.kingswayvideo.com', () => {
    expect((development as { playerWatchDomain: string }).playerWatchDomain).toBe(
      'test-m.kingswayvideo.com',
    );
    expect((local as { playerWatchDomain: string }).playerWatchDomain).toBe(
      'test-m.kingswayvideo.com',
    );
  });

  it('pre / prod 环境对齐 QRVeo 观看域', () => {
    expect((preRelease as { playerWatchDomain: string }).playerWatchDomain).toBe(
      'pre-v.qrveo.com',
    );
    expect((production as { playerWatchDomain: string }).playerWatchDomain).toBe(
      'v.qrveo.com',
    );
  });

  it('值是裸域名：不带协议、不带路径、不带尾斜杠（拼接方自己加 https://）', () => {
    for (const envConfig of [development, local, preRelease, production]) {
      const value = (envConfig as { playerWatchDomain: string }).playerWatchDomain;
      expect(value).toMatch(HOST_PATTERN);
      expect(value).not.toMatch(/^https?:\/\//);
      expect(value).not.toContain('/');
    }
  });

  it('当前运行环境一定读得到值（漏配会拼出 https://undefined/... 这种坏链接）', () => {
    expect(config.playerWatchDomain).toBeTruthy();
    expect(config.playerWatchDomain).toMatch(HOST_PATTERN);
  });

  it('与 watchDomain 是两个不同的配置（不要拿超级二维码/自定义页面的观看域当视频观看域）', () => {
    expect(config.playerWatchDomain).not.toBe(
      String(config.watchDomain).replace(/^https?:\/\//, ''),
    );
  });
});
