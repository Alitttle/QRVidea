import assert from 'node:assert/strict';
import test from 'node:test';
import { createPinia, setActivePinia } from 'pinia';

const STORAGE_KEY = 'cuplayer-admin-language';

/** Node 无 localStorage，各用例前注入简易实现 */
function installLocalStorage() {
  const map = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    }
  } as Storage;
}

test(
  'changeLanguage writes valid value to localStorage',
  { timeout: 5000 },
  async () => {
    installLocalStorage();
    localStorage.clear();
    const { useSystemSettingStore, Language } = await import(
      '../src/store/system-setting.ts'
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSystemSettingStore();
    store.changeLanguage(Language.EN_US);
    assert.equal(localStorage.getItem(STORAGE_KEY), Language.EN_US);
    assert.equal(store.language, Language.EN_US);
  }
);

test(
  'changeLanguage accepts zh_TW and stores it',
  { timeout: 5000 },
  async () => {
    installLocalStorage();
    localStorage.clear();
    const { useSystemSettingStore, Language } = await import(
      '../src/store/system-setting.ts'
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSystemSettingStore();
    store.changeLanguage(Language.ZH_TW);
    assert.equal(localStorage.getItem(STORAGE_KEY), Language.ZH_TW);
    assert.equal(store.language, Language.ZH_TW);
  }
);

test(
  'new store instance prefers stored language over browser default',
  { timeout: 5000 },
  async () => {
    installLocalStorage();
    const { useSystemSettingStore, Language } = await import(
      '../src/store/system-setting.ts'
    );
    localStorage.setItem(STORAGE_KEY, Language.JA_JP);
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSystemSettingStore();
    assert.equal(store.language, Language.JA_JP);
  }
);

test(
  'default language is Spanish when localStorage is empty',
  { timeout: 5000 },
  async () => {
    installLocalStorage();
    localStorage.clear();
    const { useSystemSettingStore, Language } = await import(
      '../src/store/system-setting.ts'
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSystemSettingStore();
    assert.equal(store.language, Language.ES_ES);
  }
);

test(
  'changeLanguage accepts es_ES and stores it',
  { timeout: 5000 },
  async () => {
    installLocalStorage();
    localStorage.clear();
    const { useSystemSettingStore, Language } = await import(
      '../src/store/system-setting.ts'
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSystemSettingStore();
    store.changeLanguage(Language.ES_ES);
    assert.equal(localStorage.getItem(STORAGE_KEY), Language.ES_ES);
    assert.equal(store.language, Language.ES_ES);
  }
);

test(
  'invalid localStorage value is ignored on init',
  { timeout: 5000 },
  async () => {
    installLocalStorage();
    localStorage.setItem(STORAGE_KEY, 'not-a-locale');
    const { useSystemSettingStore, Language } = await import(
      '../src/store/system-setting.ts'
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useSystemSettingStore();
    type Lang = (typeof Language)[keyof typeof Language];
    assert.ok(Object.values(Language).includes(store.language as Lang));
  }
);
