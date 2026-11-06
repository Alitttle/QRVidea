import config from '../config';

describe('encoder config', () => {
  it('should define vod encoder ladder and docker image', () => {
    expect(config.encoder.bwDefault).toHaveLength(3);
    expect(config.encoder.image).toContain('vod-encoder');
  });

  it('should disable encoder on local by default', () => {
    if (process.env.NODE_ENV === 'local') {
      expect(config.encoder.enabled).toBe(false);
    }
  });
});
