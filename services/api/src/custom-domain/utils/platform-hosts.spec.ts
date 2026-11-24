import { isPlatformDefaultHost } from './domain-name.util';

describe('public QR platform hosts', () => {
  it.each(['v.qrveo.com', 'pre-v.qrveo.com', 'videa.qrveo.com', 'qrveo-front.pages.dev', 'localhost:30112', '127.0.0.1:30112'])('recognizes %s', host => {
    expect(isPlatformDefaultHost(host)).toBe(true);
  });
  it('keeps customer domains subject to tenant ownership checks', () => {
    expect(isPlatformDefaultHost('customer.example.com')).toBe(false);
    expect(isPlatformDefaultHost('v.qrveo.com.evil.example')).toBe(false);
  });
});
