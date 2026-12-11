/**
 * Persistent SHA-256 Audio Hash Cache (Hot RAM ObjectURL Map + IndexedDB Blob Store).
 * Ensures repeated clicks on words, sentences, articles, and dialogues play in 0ms
 * without re-running local Apple Silicon MLX GPU synthesis.
 */

const DB_NAME = 'enenlish_local_tts_cache_v1';
const DB_VERSION = 2;
const STORE_NAME = 'audio_blobs';
const MAX_CACHE_ENTRIES = 1500;
const MAX_CACHE_BYTES = 180 * 1024 * 1024; // 180 MB soft LRU cap

export interface AudioHashParams {
  voice: string;
  text: string;
  engine: string;
  speed: number;
  shadowing: boolean;
  repeat: number;
  format: string;
}

interface StoredAudioRecord {
  hash: string;
  blob: Blob;
  size: number;
  mimeType: string;
  engine: string;
  textPreview: string;
  durationSec?: number;
  createdAt: number;
  lastUsedAt: number;
}

const hotUrlMap = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function fallbackHexHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function computeAudioHashKey(params: AudioHashParams): Promise<string> {
  const canonical = JSON.stringify({
    voice: params.voice || 'ENEN-US',
    text: params.text.trim(),
    engine: params.engine || 'auto',
    speed: Number(params.speed.toFixed(2)),
    shadowing: Boolean(params.shadowing),
    repeat: Math.max(1, Math.round(params.repeat)),
    format: params.format,
  });

  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const data = new TextEncoder().encode(canonical);
      const digest = await crypto.subtle.digest('SHA-256', data);
      const bytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    } catch {
      // fall through
    }
  }
  return fallbackHexHash(canonical);
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'hash' });
          store.createIndex('lastUsedAt', 'lastUsedAt', { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          // Self-heal if an older version opened without creating the object store
          const nextVer = db.version + 1;
          db.close();
          const repairReq = indexedDB.open(DB_NAME, nextVer);
          repairReq.onupgradeneeded = () => {
            const rdb = repairReq.result;
            if (!rdb.objectStoreNames.contains(STORE_NAME)) {
              const store = rdb.createObjectStore(STORE_NAME, { keyPath: 'hash' });
              store.createIndex('lastUsedAt', 'lastUsedAt', { unique: false });
            }
          };
          repairReq.onsuccess = () => resolve(repairReq.result);
          repairReq.onerror = () => resolve(null);
          return;
        }
        resolve(db);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function getCachedAudioUrl(hash: string): Promise<string | null> {
  const hot = hotUrlMap.get(hash);
  if (hot) return hot;

  const db = await openCacheDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(hash);
      req.onsuccess = () => {
        const rec = req.result as StoredAudioRecord | undefined;
        if (!rec || !(rec.blob instanceof Blob) || rec.blob.size < 128) {
          resolve(null);
          return;
        }
        // Touch LRU timestamp
        rec.lastUsedAt = Date.now();
        try {
          store.put(rec);
        } catch {
          // ignore
        }
        const url = URL.createObjectURL(rec.blob);
        hotUrlMap.set(hash, url);
        resolve(url);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function pruneCacheIfNeeded(db: IDBDatabase): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('lastUsedAt');
      const items: Array<{ hash: string; size: number }> = [];
      let totalBytes = 0;

      const cursorReq = index.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const val = cursor.value as StoredAudioRecord;
          const sz = val.size || val.blob?.size || 0;
          items.push({ hash: val.hash, size: sz });
          totalBytes += sz;
          cursor.continue();
          return;
        }

        // Evict oldest LRU entries until within limits
        let count = items.length;
        let idx = 0;
        while ((count > MAX_CACHE_ENTRIES || totalBytes > MAX_CACHE_BYTES) && idx < items.length) {
          const victim = items[idx++];
          store.delete(victim.hash);
          const url = hotUrlMap.get(victim.hash);
          if (url) {
            hotUrlMap.delete(victim.hash);
            try {
              URL.revokeObjectURL(url);
            } catch {
              // ignore
            }
          }
          totalBytes -= victim.size;
          count -= 1;
        }
        resolve();
      };
      cursorReq.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function putCachedAudioBlob(
  hash: string,
  blob: Blob,
  meta?: { textPreview?: string; engine?: string; durationSec?: number }
): Promise<string> {
  const existingUrl = hotUrlMap.get(hash);
  const url = existingUrl || URL.createObjectURL(blob);
  hotUrlMap.set(hash, url);

  const db = await openCacheDb();
  if (!db) return url;

  const now = Date.now();
  const record: StoredAudioRecord = {
    hash,
    blob,
    size: blob.size,
    mimeType: blob.type || 'audio/mpeg',
    engine: meta?.engine || 'qwen',
    textPreview: (meta?.textPreview || '').slice(0, 80),
    durationSec: meta?.durationSec,
    createdAt: now,
    lastUsedAt: now,
  };

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  void pruneCacheIfNeeded(db);
  return url;
}

export async function getAudioCacheStats(): Promise<{ count: number; totalBytes: number }> {
  const db = await openCacheDb();
  if (!db) return { count: hotUrlMap.size, totalBytes: 0 };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      let count = 0;
      let totalBytes = 0;
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const rec = cursor.value as StoredAudioRecord;
          count += 1;
          totalBytes += rec.size || rec.blob?.size || 0;
          cursor.continue();
        } else {
          resolve({ count, totalBytes });
        }
      };
      req.onerror = () => resolve({ count: 0, totalBytes: 0 });
    } catch {
      resolve({ count: 0, totalBytes: 0 });
    }
  });
}

export async function clearAudioCache(): Promise<void> {
  for (const url of hotUrlMap.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
  hotUrlMap.clear();

  const db = await openCacheDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
