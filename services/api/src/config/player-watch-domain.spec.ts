import development from './development';
import local from './local';
import preRelease from './preRelease';
import production from './production';

describe('video watch configuration for a private single entry point', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { ...original, NODE_ENV: 'production', DEPLOY_MODE: 'private' };
    delete process.env.PLAYER_WATCH_DOMAIN;
    delete process.env.WATCH_DOMAIN;
    delete process.env.FRONT_END_URL;
    jest.resetModules();
  });
  afterEach(() => { process.env = original; jest.resetModules(); });

  it('keeps development and local base configs free of former cloud watch hosts', () => {
    for (const config of [development, local]) expect(config.playerWatchDomain).toBe('127.0.0.1');
  });

  it('keeps preRelease and production base configs free of former cloud watch hosts', () => {
    for (const config of [preRelease, production]) expect(config.playerWatchDomain).toBe('127.0.0.1');
  });

  it('honors an explicit video domain independently of the page watch domain', () => {
    process.env.PLAYER_WATCH_DOMAIN = 'https://video.example.test/';
    process.env.WATCH_DOMAIN = 'https://pages.example.test/watch';
    const config = require('./index').default;
    expect(config.playerWatchDomain).toBe('video.example.test');
    expect(config.watchDomain).toBe('https://pages.example.test/watch');
  });

  it('preserves the port and subpath when video and page watch share one entry', () => {
    process.env.WATCH_DOMAIN = 'http://127.0.0.1:30112/watch/';
    const config = require('./index').default;
    expect(config.playerWatchDomain).toBe('127.0.0.1:30112/watch');
    expect(config.watchDomain).toBe('http://127.0.0.1:30112/watch/');
  });

  it('falls back to a usable loopback host without an undefined URL', () => {
    const config = require('./index').default;
    expect(config.playerWatchDomain).toBe('127.0.0.1');
    expect(config.watchDomain).toBe('http://127.0.0.1:30112');
  });
});
