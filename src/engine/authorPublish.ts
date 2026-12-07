import type { Scenario } from '../types/scenario';
import { migrateLegacyScenario } from './scenarioMigration';

const AUTHOR_UNLOCKED_KEY = 'vs_author_unlocked_v1';
const AUTHOR_PAT_KEY = 'vs_author_pat_v1';
const AUTHOR_PASS_HASH_KEY = 'vs_author_pass_hash_v1';

// SHA-256 of initial passphrase ("tcs-author-2026"); can be changed anytime in Author Settings.
const DEFAULT_AUTHOR_PASS_HASH =
  '1c0c964e01173937d90cccf1c10313accff4e46c1045e1a0f0c994522229a193';

const GITHUB_OWNER = 'PoppyCat1665';
const GITHUB_REPO = 'voyagescript';

const AUTHOR_DB_NAME = 'voyagescript_author_db';
const AUTHOR_DB_STORE = 'official_overrides';

export function isAuthorSecretUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.has('author')) return true;
  const hash = window.location.hash || '';
  return hash === '#/author' || hash.startsWith('#/author?');
}

export function isAuthorUnlocked(): boolean {
  try {
    return localStorage.getItem(AUTHOR_UNLOCKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAuthorUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) localStorage.setItem(AUTHOR_UNLOCKED_KEY, '1');
    else localStorage.removeItem(AUTHOR_UNLOCKED_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getAuthorPat(): string {
  try {
    return localStorage.getItem(AUTHOR_PAT_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthorPat(pat: string): void {
  try {
    const trimmed = pat.trim();
    if (trimmed) localStorage.setItem(AUTHOR_PAT_KEY, trimmed);
    else localStorage.removeItem(AUTHOR_PAT_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAuthorPassphrase(passphrase: string): Promise<boolean> {
  const hash = await sha256Hex(passphrase);
  let expected = DEFAULT_AUTHOR_PASS_HASH;
  try {
    expected = localStorage.getItem(AUTHOR_PASS_HASH_KEY) || DEFAULT_AUTHOR_PASS_HASH;
  } catch {
    // ignore
  }
  return hash === expected;
}

export async function setCustomAuthorPassphrase(passphrase: string): Promise<string> {
  const hash = await sha256Hex(passphrase);
  try {
    localStorage.setItem(AUTHOR_PASS_HASH_KEY, hash);
  } catch {
    // ignore
  }
  return hash;
}

// ---------------------------------------------------------------------------
// IndexedDB local overrides for Official Scenarios
// ---------------------------------------------------------------------------

function openAuthorDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(AUTHOR_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUTHOR_DB_STORE)) {
        db.createObjectStore(AUTHOR_DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbLoadAllOfficialOverrides(): Promise<Record<string, Scenario>> {
  try {
    const db = await openAuthorDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(AUTHOR_DB_STORE, 'readonly');
      const store = tx.objectStore(AUTHOR_DB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const out: Record<string, Scenario> = {};
        for (const row of req.result ?? []) {
          if (row && typeof row.id === 'string' && row.scenario) {
            out[row.id] = migrateLegacyScenario(row.scenario);
          }
        }
        resolve(out);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function idbSaveOfficialOverride(scenario: Scenario): Promise<void> {
  const db = await openAuthorDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUTHOR_DB_STORE, 'readwrite');
    tx.objectStore(AUTHOR_DB_STORE).put({ id: scenario.meta.id, scenario });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDeleteOfficialOverride(scenarioId: string): Promise<void> {
  const db = await openAuthorDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUTHOR_DB_STORE, 'readwrite');
    tx.objectStore(AUTHOR_DB_STORE).delete(scenarioId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------------------------------------------------------------------------
// Remote Official Scenario Overrides (public/official/<id>.json)
// ---------------------------------------------------------------------------

export function compareScenarioVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function fetchRemoteOfficialOverrides(
  officialIds: string[]
): Promise<Record<string, Scenario>> {
  const result: Record<string, Scenario> = {};
  await Promise.all(
    officialIds.map(async (id) => {
      try {
        const res = await fetch(`./official/${encodeURIComponent(id)}.json?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = migrateLegacyScenario(await res.json());
        if (data?.meta?.id === id) {
          result[id] = data;
        }
      } catch {
        // Not published or offline — ignore silently
      }
    })
  );
  return result;
}

// ---------------------------------------------------------------------------
// GitHub REST API Publisher
// ---------------------------------------------------------------------------

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface PublishOfficialResult {
  branch: string;
  commitUrl?: string;
}

export async function publishOfficialScenarioToGitHub(opts: {
  scenario: Scenario;
  pat: string;
  branches: string[];
}): Promise<PublishOfficialResult[]> {
  const { scenario, pat, branches } = opts;
  const trimmedPat = pat.trim();
  if (!trimmedPat) {
    throw new Error('GitHub Personal Access Token (PAT) is required to publish.');
  }

  const filePath = `public/official/${scenario.meta.id}.json`;
  const contentB64 = utf8ToBase64(JSON.stringify(scenario, null, 2) + '\n');
  const commitMsg = `chore(official): update ${scenario.meta.name} to v${scenario.meta.version}`;

  const results: PublishOfficialResult[] = [];
  for (const branch of branches) {
    const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`;
    let existingSha: string | undefined;

    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
      headers: {
        Authorization: `Bearer ${trimmedPat}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (getRes.ok) {
      const existing = (await getRes.json()) as { sha?: string };
      existingSha = existing.sha;
    } else if (getRes.status !== 404) {
      const errBody = await getRes.text();
      throw new Error(`GitHub lookup failed on ${branch} (${getRes.status}): ${errBody}`);
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${trimmedPat}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMsg,
        content: contentB64,
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (!putRes.ok) {
      const errBody = await putRes.text();
      throw new Error(`GitHub publish failed on ${branch} (${putRes.status}): ${errBody}`);
    }

    const putData = (await putRes.json()) as { commit?: { html_url?: string } };
    results.push({ branch, commitUrl: putData.commit?.html_url });
  }

  return results;
}
