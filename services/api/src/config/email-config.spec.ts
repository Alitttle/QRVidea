import config from './index';

describe('email config', () => {
  it('uses kingsway icoremail smtp like global-live-server', () => {
    expect(config.emailConfig).toEqual(
      expect.objectContaining({
        user: 'service@kingswayvideo.com',
        SMTP: 'c2.icoremail.net',
        IMAP: 'c2.icoremail.net',
        name: 'QRVidea',
        port: 25,
        secure: false,
      }),
    );
  });
});
