import { resolvePrivatePlayerWatchDomain } from './private';

describe('resolvePrivatePlayerWatchDomain', () => {
  it('优先用 PLAYER_WATCH_DOMAIN，并去掉协议和尾斜杠', () => {
    expect(
      resolvePrivatePlayerWatchDomain({
        PLAYER_WATCH_DOMAIN: 'https://watch.example.com/',
        WATCH_DOMAIN: 'http://10.0.0.8:30112',
      }),
    ).toBe('watch.example.com');
  });

  it('未单独配置时从 WATCH_DOMAIN 取主机（保留端口）', () => {
    expect(
      resolvePrivatePlayerWatchDomain({
        WATCH_DOMAIN: 'http://10.0.0.8:30112',
      }),
    ).toBe('10.0.0.8:30112');
  });

  it('都没有时回退 127.0.0.1', () => {
    expect(resolvePrivatePlayerWatchDomain({})).toBe('127.0.0.1');
  });
});
