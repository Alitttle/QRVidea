import { parseRustfsObjectRef } from './rustfs-object-url';
import { RustfsProvider } from './rustfs.provider';
import { CosService } from '../cos/cos.service';
import config from '../config';

const buckets = {
  video: 'vod-upload',
  mp4: 'vod-mp4',
  material: 'vod-material',
};
const filename = 'Presentación 中文 100% #1?.pdf';
const key = `owner/uploadmaterial/${filename}`;

describe('private upload object names survive URL and S3 signing', () => {
  const original = {
    deployMode: config.deployMode,
    rustfsConfig: config.rustfsConfig,
  };
  let provider: RustfsProvider;
  beforeAll(() => {
    config.deployMode = 'private';
    config.rustfsConfig = {
      internalEndpoint: 'http://127.0.0.1:9000',
      publicEndpoint: 'https://storage.test',
      accessKey: 'isolated-test-access',
      secretKey: 'isolated-test-secret',
      region: 'us-east-1',
      buckets,
    };
    provider = new RustfsProvider();
  });
  afterAll(() => Object.assign(config, original));

  it('decodes URL path segments exactly once before passing a key to S3', () => {
    const url = `https://storage.test/vod-material/owner/uploadmaterial/${encodeURIComponent(filename)}`;
    expect(parseRustfsObjectRef(url, buckets)).toEqual({
      bucket: 'material',
      key,
    });
    expect(
      parseRustfsObjectRef(
        'https://storage.test/vod-upload/a%252Fb.mp4',
        buckets,
      ),
    ).toEqual({ bucket: 'video', key: 'a%2Fb.mp4' });
  });

  it('preserves literal percent sequences in raw object references', () => {
    expect(
      parseRustfsObjectRef('vod-upload/uploadvideo/100%25.mp4', buckets),
    ).toEqual({ bucket: 'video', key: 'uploadvideo/100%25.mp4' });
  });

  it.each([
    'https://storage.test/vod-material/a%2Fb.pdf',
    'https://storage.test/vod-material/a%5Cb.pdf',
    'https://storage.test/vod-material/a%00.pdf',
    'https://storage.test/vod-material/a%ZZ.pdf',
    'https://storage.test/vod-material/../vod-upload/a.mp4',
    'https://storage.test/vod-material/%2e%2e/vod-upload/a.mp4',
    'vod-material/owner/../other/a.pdf',
    'vod-material/owner\\other/a.pdf',
    'vod-material/owner//a.pdf',
  ])('rejects ambiguous or unsafe reference %s', (input) => {
    expect(parseRustfsObjectRef(input, buckets)).toBeNull();
  });

  it('encodes public object addresses and signs their decoded keys only once', async () => {
    const url = provider.getPublicUrl({ bucket: 'material', key });
    expect(new URL(url).pathname).toBe(
      '/vod-material/' + key.split('/').map(encodeURIComponent).join('/'),
    );
    expect(new URL(url).hash).toBe('');
    expect(new URL(url).search).toBe('');
    const ref = provider.parseObjectRef(url)!;
    expect(ref).toEqual({ bucket: 'material', key });
    const signed = new URL(await provider.presignGet(ref));
    expect(signed.pathname).toBe(new URL(url).pathname);
    expect(signed.searchParams.get('X-Amz-Signature')).toBeTruthy();
  });

  it('uses the same decoded material key for HEAD, replacement and preview cleanup', () => {
    const service = Object.create(CosService.prototype) as CosService;
    Object.assign(service, { storageFactory: { getProvider: () => provider } });
    const url = `https://storage.test/vod-material/owner/uploadmaterial/${encodeURIComponent(filename)}`;
    expect(service.parseMaterialObjectKey(url)).toBe(key);
    expect(service.getMaterialObjectUrl(key)).toBe(url);
    expect(
      service.parseMaterialObjectKey(
        'https://storage.test/vod-upload/owner/file.pdf',
      ),
    ).toBeNull();
  });

  it('signs a short-lived external HTTPS GET for content detection without changing internal callers', async () => {
    const ref = { bucket: 'mp4' as const, key: 'owner/video/scf/job/run/640_360_0.mp4' };
    const publicUrl = new URL(await provider.presignGet({ ...ref, publicEndpoint: true, expiresIn: 900 }));
    expect(publicUrl.origin).toBe('https://storage.test');
    expect(publicUrl.searchParams.get('X-Amz-Expires')).toBe('900');
    const internalUrl = new URL(await provider.presignGet(ref));
    expect(internalUrl.origin).toBe('http://127.0.0.1:9000');
  });
});
