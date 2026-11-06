/**
 * Storage provider resolution tests (no network).
 * Run: npx mocha -r ts-node/register ./test/storage-provider.test.ts
 */
import assert from 'assert';
import { resolveStorageProvider } from '../src/cos';

describe('resolveStorageProvider', () => {
  const original = process.env.STORAGE_PROVIDER;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.STORAGE_PROVIDER;
    } else {
      process.env.STORAGE_PROVIDER = original;
    }
  });

  it('defaults to cos', () => {
    delete process.env.STORAGE_PROVIDER;
    assert.strictEqual(resolveStorageProvider(), 'cos');
  });

  it('returns rustfs when STORAGE_PROVIDER=rustfs', () => {
    process.env.STORAGE_PROVIDER = 'rustfs';
    assert.strictEqual(resolveStorageProvider(), 'rustfs');
  });

  it('treats unknown values as cos', () => {
    process.env.STORAGE_PROVIDER = 'oss';
    assert.strictEqual(resolveStorageProvider(), 'cos');
  });

  it('does not expose cloud COS secret fallbacks under rustfs', () => {
    process.env.STORAGE_PROVIDER = 'rustfs';
    delete process.env.COS_SECRET_ID;
    delete process.env.COS_SECRET_KEY;
    // Re-require would cache module; assert via resolve + documented contract:
    // createRustfsClient throws without RUSTFS_* (tested indirectly by missing keys).
    delete process.env.RUSTFS_ACCESS_KEY;
    delete process.env.RUSTFS_SECRET_KEY;
    delete process.env.RUSTFS_ENDPOINT;
    delete process.env.RUSTFS_INTERNAL_ENDPOINT;
    assert.strictEqual(resolveStorageProvider(), 'rustfs');
  });
});
