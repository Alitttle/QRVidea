import assert from 'node:assert/strict';
import test from 'node:test';

/** 与 store 中 ensureLoaded + fetchCurrent 的失败缓存清理逻辑一致 */
function createCustomDomainLoader(fetchImpl: () => Promise<unknown>) {
  let loadingPromise: Promise<unknown> | null = null;
  let loaded = false;

  const fetchCurrent = async () => {
    try {
      const data = await fetchImpl();
      loaded = true;
      loadingPromise = null;
      return data;
    } catch (error) {
      loadingPromise = null;
      throw error;
    }
  };

  const ensureLoaded = async () => {
    if (loaded) {
      return null;
    }
    if (!loadingPromise) {
      loadingPromise = fetchCurrent();
    }
    return loadingPromise;
  };

  return { ensureLoaded, getLoadingPromise: () => loadingPromise };
}

test('clears loadingPromise on fetch failure so ensureLoaded can retry', async () => {
  let attempts = 0;
  const loader = createCustomDomainLoader(async () => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('403');
    }
    return { aliasName: 'live.example.com' };
  });

  await assert.rejects(() => loader.ensureLoaded(), /403/);
  assert.equal(loader.getLoadingPromise(), null);

  const result = await loader.ensureLoaded();
  assert.deepEqual(result, { aliasName: 'live.example.com' });
  assert.equal(attempts, 2);
});
