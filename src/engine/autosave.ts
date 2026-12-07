import type { Scenario, VoyageScriptSave } from '../types/scenario';
import { migrateLegacySave, migrateLegacyScenario } from './scenarioMigration';

const DB_NAME = 'voyagescript_autosave_db';
const DB_VERSION = 2;
const STORE_NAME = 'state';
const PLAY_SAVES_STORE = 'play_saves';

export interface AutosavePayload {
  library: Scenario[];
  activeId: string;
  updatedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(PLAY_SAVES_STORE)) {
        db.createObjectStore(PLAY_SAVES_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function idbSaveAutosave(payload: AutosavePayload): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(payload, 'autosave_v1');
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save autosave'));
    };
  });
}

export async function idbLoadAutosave(): Promise<AutosavePayload | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get('autosave_v1');
    req.onsuccess = () => {
      db.close();
      const payload = (req.result as AutosavePayload | undefined) ?? null;
      if (payload && Array.isArray(payload.library)) {
        resolve({ ...payload, library: payload.library.map(migrateLegacyScenario) });
      } else {
        resolve(payload);
      }
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to load autosave'));
    };
  });
}

export async function idbSavePlaySave(scenarioId: string, save: VoyageScriptSave): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAY_SAVES_STORE, 'readwrite');
    const store = tx.objectStore(PLAY_SAVES_STORE);
    store.put(save, scenarioId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save play savepoint'));
    };
  });
}

export async function idbLoadPlaySave(scenarioId: string): Promise<VoyageScriptSave | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAY_SAVES_STORE, 'readonly');
    const store = tx.objectStore(PLAY_SAVES_STORE);
    const req = store.get(scenarioId);
    req.onsuccess = () => {
      db.close();
      const raw = req.result as VoyageScriptSave | undefined;
      resolve(raw ? migrateLegacySave(raw) : null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to load play savepoint'));
    };
  });
}

export async function idbListPlaySaveIds(): Promise<string[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAY_SAVES_STORE, 'readonly');
    const store = tx.objectStore(PLAY_SAVES_STORE);
    const req = store.getAllKeys();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as IDBValidKey[]).map((k) => String(k)));
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to list play savepoints'));
    };
  });
}
