/**
 * 本机分享载荷存储。
 *
 * 用 IndexedDB 直接保存文件 Blob（不再转 base64 塞进内存），
 * 因此大文件也能在本机预览与重复打开；跨设备分享仍走独立网页下载。
 * IndexedDB 不可用时退回内存 Map，功能不中断，只是刷新后失效。
 */

export type ShareType = 'image' | 'video' | 'audio' | 'file' | 'link';

export interface ShareInput {
  type: ShareType;
  name: string;
  mime: string;
  blob: Blob;
}

export interface ShareRecord extends ShareInput {
  id: string;
  createdAt: number;
}

const DB_NAME = 'qrveo-local-share';
const DB_VERSION = 1;
const STORE = 'payloads';
const KEEP_LAST = 24;

const memory = new Map<string, ShareRecord>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE)) {
            db.createObjectStore(STORE, { keyPath: 'id' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function makeId(): string {
  return (
    'sh' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  );
}

async function evictOld(db: IDBDatabase): Promise<void> {
  const all = await new Promise<ShareRecord[]>((resolve) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result as ShareRecord[]) || []);
    request.onerror = () => resolve([]);
  });
  if (all.length <= KEEP_LAST) return;
  const stale = all
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .slice(0, all.length - KEEP_LAST);
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    stale.forEach((item) => {
      tx.objectStore(STORE).delete(item.id);
      memory.delete(item.id);
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
}

export async function rememberShareRecord(input: ShareInput): Promise<string> {
  const record: ShareRecord = { ...input, id: makeId(), createdAt: Date.now() };
  memory.set(record.id, record);
  const db = await openDb();
  if (!db) return record.id;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
  await evictOld(db);
  return record.id;
}

export async function readShareRecord(id: string): Promise<ShareRecord | null> {
  if (!id) return null;
  const cached = memory.get(id);
  if (cached) return cached;
  const db = await openDb();
  if (!db) return null;
  const found = await new Promise<ShareRecord | null>((resolve) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve((request.result as ShareRecord) || null);
    request.onerror = () => resolve(null);
  });
  if (found) memory.set(id, found);
  return found;
}
