import { qrResource } from './qr-resource';
describe('QR resource canonical identity', () => {
  it('normalizes legacy and Watch video URLs to one resource', () => {
    expect(qrResource('https://videa.qrveo.com/watch/front/video/view?vid=poolid_a')?.resourceId).toBe('poolid');
    expect(qrResource('https://videa.qrveo.com/watch/videos/poolid_b')?.resourceId).toBe('poolid');
  });
  it.each(['http://[bad', 'javascript:alert(1)', '/watch/videos/%zz'])('rejects malformed targets without throwing: %s', target => {
    expect(qrResource(target)).toBeNull();
  });
});
