import { generateKeyPairSync, createSign } from 'crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { verifyBuyoutLicense } from './verify-buyout-license';
import { assertPrivateLicense } from './assert-private-license';
import { BAKED_LICENSE_PUBKEY_PATH } from './license-paths';

describe('verifyBuyoutLicense', () => {
  let dir: string;
  let privatePem: string;
  let publicPem: string;
  let licensePath: string;
  let sigPath: string;
  let pubkeyPath: string;

  const writeSignedLicense = (doc: Record<string, unknown>) => {
    const body = `${JSON.stringify(doc)}\n`;
    writeFileSync(licensePath, body, 'utf8');
    const signer = createSign('RSA-SHA256');
    signer.update(Buffer.from(body, 'utf8'));
    signer.end();
    const sig = signer.sign(privatePem);
    writeFileSync(sigPath, sig);
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'vod-license-'));
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    privatePem = privateKey;
    publicPem = publicKey;
    licensePath = join(dir, 'license.json');
    sigPath = join(dir, 'license.sig');
    pubkeyPath = join(dir, 'license-public.pem');
    writeFileSync(pubkeyPath, publicPem, 'utf8');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('accepts valid signature and type=buyout', () => {
    writeSignedLicense({
      licenseId: 'test-1',
      type: 'buyout',
      product: 'vod-private',
    });
    const { doc } = verifyBuyoutLicense({
      licensePath,
      licenseSigPath: sigPath,
      pubkeyPath,
    });
    expect(doc.type).toBe('buyout');
    expect(doc.licenseId).toBe('test-1');
  });

  it('rejects tampered license body', () => {
    writeSignedLicense({ licenseId: 'test-1', type: 'buyout' });
    writeFileSync(
      licensePath,
      `${JSON.stringify({ licenseId: 'hacked', type: 'buyout' })}\n`,
      'utf8',
    );
    expect(() =>
      verifyBuyoutLicense({
        licensePath,
        licenseSigPath: sigPath,
        pubkeyPath,
      }),
    ).toThrow(/验签失败/);
  });

  it('rejects missing license file', () => {
    expect(() =>
      verifyBuyoutLicense({
        licensePath: join(dir, 'missing.json'),
        licenseSigPath: sigPath,
        pubkeyPath,
      }),
    ).toThrow(/不存在/);
  });

  it('rejects non-buyout type even with valid signature', () => {
    writeSignedLicense({ licenseId: 'test-1', type: 'trial' });
    expect(() =>
      verifyBuyoutLicense({
        licensePath,
        licenseSigPath: sigPath,
        pubkeyPath,
      }),
    ).toThrow(/buyout/);
  });
});

describe('assertPrivateLicense', () => {
  it('no-ops when DEPLOY_MODE is not private', () => {
    expect(() =>
      assertPrivateLicense({ DEPLOY_MODE: 'cloud' } as NodeJS.ProcessEnv),
    ).not.toThrow();
  });

  it('uses baked pubkey path constant (not env override)', () => {
    expect(BAKED_LICENSE_PUBKEY_PATH).toBe(
      '/etc/vod-private/keys/license-public.pem',
    );
  });

  it('fails in private mode when license files are missing', () => {
    expect(() =>
      assertPrivateLicense({
        DEPLOY_MODE: 'private',
        LICENSE_PATH: '/tmp/vod-license-missing.json',
        LICENSE_SIG_PATH: '/tmp/vod-license-missing.sig',
      } as NodeJS.ProcessEnv),
    ).toThrow(/不存在|公钥/);
  });
});
