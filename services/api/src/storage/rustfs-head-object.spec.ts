import { RustfsProvider } from './rustfs.provider';
import { HeadObjectCommand } from '@aws-sdk/client-s3';
describe('private material actual size from S3 HEAD', () => {
  const provider = Object.create(RustfsProvider.prototype) as RustfsProvider;
  const send = jest.fn();
  beforeEach(() => { Object.assign(provider, { rustfs: { buckets: { material: 'test-material' } }, internalClient: { send } }); send.mockReset(); });
  it('queries the configured bucket and accepts only server content length', async () => {
    send.mockResolvedValue({ ContentLength: 4321 });
    expect(await provider.headObjectSize('material', 'owner/uploadmaterial/file.pdf')).toBe(4321);
    expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand);
    expect(send.mock.calls[0][0].input).toEqual({ Bucket: 'test-material', Key: 'owner/uploadmaterial/file.pdf' });
  });
  it('fails closed on missing objects, malformed keys and missing length', async () => {
    send.mockRejectedValueOnce(Error('missing')); expect(await provider.headObjectSize('material', 'file')).toBeNull();
    send.mockResolvedValue({}); expect(await provider.headObjectSize('material', 'file')).toBeNull();
    expect(await provider.headObjectSize('material', '../file')).toBeNull();
  });
  it('accepts dots within a filename while rejecting directory syntax before S3', async () => {
    send.mockResolvedValue({ ContentLength: 4321 });
    expect(await provider.headObjectSize('material', 'owner/uploadmaterial/guía.. final.pdf')).toBe(4321);
    expect(send.mock.calls[0][0].input.Key).toBe('owner/uploadmaterial/guía.. final.pdf');
    send.mockClear();
    for (const key of ['owner/./file', 'owner/../file', 'owner//file', 'owner\\file', 'owner/file\u0000']) {
      expect(await provider.headObjectSize('material', key)).toBeNull();
    }
    expect(send).not.toHaveBeenCalled();
  });
});
