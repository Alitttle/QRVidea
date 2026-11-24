describe('QRVidea private watch deployment URLs', () => {
  const original = process.env;
  beforeEach(() => { process.env = { ...original, DEPLOY_MODE: 'private' }; jest.resetModules(); });
  afterEach(() => { process.env = original; jest.resetModules(); });

  it('uses the configured preRelease watch URL including its path', () => {
    Object.assign(process.env, { NODE_ENV: 'preRelease', WATCH_DOMAIN: 'https://preview.example.test/watch' });
    expect(require('./index').default.watchDomain).toBe('https://preview.example.test/watch');
  });

  it('uses the configured production watch URL instead of a legacy host', () => {
    Object.assign(process.env, { NODE_ENV: 'production', WATCH_DOMAIN: 'https://video.example.test/watch' });
    expect(require('./index').default.watchDomain).toBe('https://video.example.test/watch');
  });
});
