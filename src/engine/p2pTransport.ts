import { joinRoom, type JsonValue } from 'trystero';
import type {
  HostBroadcast,
  LobbyState,
  MultiplayerRole,
  PeerIntent,
  RoomPlayer,
} from '../types/multiplayer';
import type { CampaignResultsPayload, Hero, Scenario } from '../types/scenario';

export const TRYSTERO_APP_ID = 'voyagescript-p2p-v1';
export const SCENARIO_CHUNK_SIZE = 16384;
export const CONTROLLER_ID_STORAGE_KEY = 'voyagescript_controller_id';
export const PLAYER_NAME_STORAGE_KEY = 'voyagescript_player_name';
export const TURN_SETTINGS_STORAGE_KEY = 'voyagescript_turn_settings_v1';
export const CF_RELAY_STORAGE_KEY = 'voyagescript_cf_relay_url_v1';
export const DEFAULT_METERED_DOMAIN = 'openrelay.metered.live';

export type ScenarioChunkPacket = Extract<HostBroadcast, { type: 'ScenarioChunk' }>;

export interface P2PTransportAdapter {
  sendIntent: (intent: PeerIntent, targetPeerId?: string) => Promise<void> | void;
  sendBroadcast: (broadcast: HostBroadcast, targetPeerId?: string) => Promise<void> | void;
  onIntent: (handler: (intent: PeerIntent, peerId: string) => void) => () => void;
  onBroadcast: (handler: (broadcast: HostBroadcast, peerId: string) => void) => () => void;
  onPeerJoin: (handler: (peerId: string) => void) => () => void;
  onPeerLeave: (handler: (peerId: string) => void) => () => void;
  onError?: (handler: (error: Error) => void) => () => void;
  getSelfPeerId?: () => Promise<string> | string;
  leave: () => Promise<void> | void;
}

export interface P2PTransportFactoryOptions {
  appId: string;
  roomCode: string;
  role: MultiplayerRole;
  controllerId: string;
  displayName: string;
}

export type P2PTransportFactory = (options: P2PTransportFactoryOptions) => P2PTransportAdapter;

export interface P2PRoomSessionOptions {
  role: MultiplayerRole;
  roomCode: string;
  controllerId: string;
  displayName: string;
  transportFactory?: P2PTransportFactory;
  onIntent?: (intent: PeerIntent, peerId: string) => void;
  onBroadcast?: (broadcast: HostBroadcast, peerId: string) => void;
  onPeerJoin?: (peerId: string) => void;
  onPeerLeave?: (peerId: string) => void;
  onError?: (error: Error) => void;
}

export interface P2PRoomSession {
  role: MultiplayerRole;
  roomCode: string;
  controllerId: string;
  displayName: string;
  sendIntent: (intent: PeerIntent, targetPeerId?: string) => Promise<void>;
  sendBroadcast: (broadcast: HostBroadcast, targetPeerId?: string) => Promise<void>;
  sendScenario: (scenario: Scenario, targetPeerId?: string) => Promise<void>;
  getSelfPeerId: () => Promise<string | null>;
  leave: () => Promise<void>;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

function createIdSuffix(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function generateRoomCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const safeLength = Math.max(4, Math.floor(length));
  let code = '';
  for (let i = 0; i < safeLength; i += 1) {
    const idx = Math.floor(Math.random() * alphabet.length);
    code += alphabet[idx];
  }
  return code;
}

export function buildInviteUrl(roomCode: string, baseUrl?: string): string {
  const normalizedCode = roomCode.trim().toUpperCase();
  const fallbackBase =
    typeof window !== 'undefined' && typeof window.location !== 'undefined'
      ? window.location.href
      : 'https://localhost/';
  const url = new URL(baseUrl ?? fallbackBase);
  url.searchParams.delete('role');
  url.searchParams.delete('name');
  url.searchParams.set('mode', 'play');
  url.searchParams.set('room', normalizedCode);
  return url.toString();
}

export function getSavedPlayerName(storage?: StorageLike | null): string {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
        ? localStorage
        : null;
  if (!targetStorage) return '';
  try {
    return targetStorage.getItem(PLAYER_NAME_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string, storage?: StorageLike | null): void {
  const trimmed = name.trim();
  if (!trimmed) return;
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
        ? localStorage
        : null;
  if (!targetStorage) return;
  try {
    targetStorage.setItem(PLAYER_NAME_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}

export function parseRoomCodeFromUrl(urlOrSearch?: string): string | null {
  const raw =
    urlOrSearch !== undefined
      ? urlOrSearch
      : typeof window !== 'undefined' && typeof window.location !== 'undefined'
        ? window.location.search
        : '';
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  let params: URLSearchParams;
  if (trimmed.includes('://')) {
    try {
      params = new URL(trimmed).searchParams;
    } catch {
      return null;
    }
  } else if (trimmed.includes('?')) {
    const queryPart = trimmed.slice(trimmed.indexOf('?') + 1);
    params = new URLSearchParams(queryPart);
  } else {
    params = new URLSearchParams(trimmed);
  }

  const room = params.get('room')?.trim();
  return room ? room.toUpperCase() : null;
}

export function getOrCreateControllerId(storage?: StorageLike | null): string {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof sessionStorage !== 'undefined'
        ? sessionStorage
        : null;

  if (targetStorage) {
    try {
      const existing = targetStorage.getItem(CONTROLLER_ID_STORAGE_KEY);
      if (existing && existing.trim().length > 0) {
        return existing.trim();
      }
    } catch {
      // Ignore storage read errors in restricted environments.
    }
  }

  const created = `ctrl_${createIdSuffix()}`;
  if (targetStorage) {
    try {
      targetStorage.setItem(CONTROLLER_ID_STORAGE_KEY, created);
    } catch {
      // Ignore storage write errors in restricted environments.
    }
  }
  return created;
}

export function splitScenarioIntoChunks(
  scenario: Scenario,
  transferId = `scn_${createIdSuffix()}`,
  chunkSize = SCENARIO_CHUNK_SIZE,
): ScenarioChunkPacket[] {
  const safeChunkSize = Math.max(256, Math.floor(chunkSize));
  const serialized = JSON.stringify(scenario);
  const total = Math.max(1, Math.ceil(serialized.length / safeChunkSize));
  const packets: ScenarioChunkPacket[] = [];

  for (let index = 0; index < total; index += 1) {
    const start = index * safeChunkSize;
    const chunk = serialized.slice(start, start + safeChunkSize);
    packets.push({
      type: 'ScenarioChunk',
      transferId,
      index,
      total,
      chunk,
    });
  }

  return packets;
}

export interface ScenarioChunkReassembler {
  push: (packet: ScenarioChunkPacket) => Scenario | null;
  clear: (transferId?: string) => void;
}

export function createScenarioChunkReassembler(): ScenarioChunkReassembler {
  const transfers = new Map<
    string,
    {
      total: number;
      parts: (string | undefined)[];
      receivedCount: number;
    }
  >();

  return {
    push(packet: ScenarioChunkPacket): Scenario | null {
      if (
        !Number.isInteger(packet.total) ||
        !Number.isInteger(packet.index) ||
        packet.total <= 0 ||
        packet.index < 0 ||
        packet.index >= packet.total
      ) {
        throw new Error(`Invalid scenario chunk index ${packet.index}/${packet.total}`);
      }

      let entry = transfers.get(packet.transferId);
      if (!entry || entry.total !== packet.total) {
        entry = {
          total: packet.total,
          parts: new Array<string | undefined>(packet.total).fill(undefined),
          receivedCount: 0,
        };
        transfers.set(packet.transferId, entry);
      }

      if (entry.parts[packet.index] === undefined) {
        entry.parts[packet.index] = packet.chunk;
        entry.receivedCount += 1;
      }

      if (entry.receivedCount < entry.total) {
        return null;
      }

      transfers.delete(packet.transferId);
      const serialized = entry.parts.join('');
      return JSON.parse(serialized) as Scenario;
    },

    clear(transferId?: string): void {
      if (transferId !== undefined) {
        transfers.delete(transferId);
      } else {
        transfers.clear();
      }
    },
  };
}

export interface TurnIceServerConfig {
  urls: string | string[];
  username: string;
  credential: string;
}

export interface SavedTurnSettings {
  meteredApiKey: string;
  meteredDomain?: string;
}

export interface ResolvedIceServers {
  stunServers: RTCIceServer[];
  turnServers: TurnIceServerConfig[];
  relayHostSummary?: string;
}

export type ParsedMeteredTurnInput =
  | { kind: 'none' }
  | { kind: 'error'; message: string }
  | { kind: 'static'; resolved: ResolvedIceServers }
  | { kind: 'api'; endpointUrl: string; apiKey: string; domain: string };

export const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.relay.metered.ca:80' },
];

const TURN_CACHE_TTL_MS = 20 * 60 * 1000;
const turnCredentialsCache = new Map<string, { expiresAt: number; resolved: ResolvedIceServers }>();

export function clearTurnCredentialsCache(): void {
  turnCredentialsCache.clear();
}

function resolveDefaultLocalStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  return typeof localStorage !== 'undefined' ? localStorage : null;
}

export function getSavedTurnSettings(storage?: StorageLike | null): SavedTurnSettings {
  const target = resolveDefaultLocalStorage(storage);
  if (!target) return { meteredApiKey: '' };
  try {
    const raw = target.getItem(TURN_SETTINGS_STORAGE_KEY);
    if (!raw || !raw.trim()) return { meteredApiKey: '' };
    const parsed = JSON.parse(raw) as Partial<SavedTurnSettings>;
    return {
      meteredApiKey: typeof parsed.meteredApiKey === 'string' ? parsed.meteredApiKey.trim() : '',
      meteredDomain:
        typeof parsed.meteredDomain === 'string' && parsed.meteredDomain.trim().length > 0
          ? parsed.meteredDomain.trim()
          : undefined,
    };
  } catch {
    return { meteredApiKey: '' };
  }
}

export function saveTurnSettings(
  settings: SavedTurnSettings,
  storage?: StorageLike | null,
  keepCache = false,
): void {
  const target = resolveDefaultLocalStorage(storage);
  if (!keepCache) {
    clearTurnCredentialsCache();
  }
  if (!target) return;
  const cleanKey = settings.meteredApiKey.trim();
  const cleanDomain = settings.meteredDomain?.trim();
  try {
    if (!cleanKey) {
      if (target.removeItem) {
        target.removeItem(TURN_SETTINGS_STORAGE_KEY);
      } else {
        target.setItem(TURN_SETTINGS_STORAGE_KEY, '');
      }
      return;
    }
    target.setItem(
      TURN_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        meteredApiKey: cleanKey,
        ...(cleanDomain ? { meteredDomain: cleanDomain } : {}),
      }),
    );
  } catch {
    // Ignore storage write errors in restricted environments.
  }
}

export function clearSavedTurnSettings(storage?: StorageLike | null): void {
  saveTurnSettings({ meteredApiKey: '' }, storage);
}

export function hasSavedTurnSettings(storage?: StorageLike | null): boolean {
  return getSavedTurnSettings(storage).meteredApiKey.length > 0;
}

export function normalizeMeteredDomain(rawDomain?: string): string {
  const trimmed = (rawDomain ?? '').trim();
  if (!trimmed) return DEFAULT_METERED_DOMAIN;
  let cleaned = trimmed.replace(/^https?:\/\//i, '').split('/')[0].split('?')[0].trim().toLowerCase();
  if (!cleaned) return DEFAULT_METERED_DOMAIN;
  if (!cleaned.includes('.')) {
    cleaned = `${cleaned}.metered.live`;
  }
  return cleaned;
}

function extractRelayHost(urlStr: string): string | null {
  const match = /^turns?:([^:?/]+)/i.exec(urlStr.trim());
  return match ? match[1].toLowerCase() : null;
}

export function normalizeIceServerEntries(entries: unknown[]): ResolvedIceServers {
  const stunServers: RTCIceServer[] = [];
  const turnServers: TurnIceServerConfig[] = [];
  const seenTurnUrls = new Set<string>();
  const meteredTurnHosts = new Map<string, { username: string; credential: string }>();

  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawUrls = rec.urls ?? rec.url;
    const urlList = Array.isArray(rawUrls)
      ? rawUrls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : typeof rawUrls === 'string' && rawUrls.trim().length > 0
        ? [rawUrls.trim()]
        : [];
    if (urlList.length === 0) continue;

    const username = typeof rec.username === 'string' ? rec.username : '';
    const credential = typeof rec.credential === 'string' ? rec.credential : '';

    for (const u of urlList) {
      if (/^stuns?:/i.test(u)) {
        stunServers.push({ urls: u });
      } else if (/^turns?:/i.test(u) && username && credential) {
        if (!seenTurnUrls.has(u)) {
          seenTurnUrls.add(u);
          turnServers.push({ urls: u, username, credential });
        }
        const host = extractRelayHost(u);
        if (host && host.endsWith('.metered.ca') && !meteredTurnHosts.has(host)) {
          meteredTurnHosts.set(host, { username, credential });
        }
      }
    }
  }

  // Ensure TURNS over TLS 443 is included for Metered relays to traverse strict firewalls/mobile NATs.
  for (const [host, creds] of meteredTurnHosts.entries()) {
    const turnsUrl = `turns:${host}:443?transport=tcp`;
    if (!seenTurnUrls.has(turnsUrl)) {
      seenTurnUrls.add(turnsUrl);
      turnServers.push({
        urls: turnsUrl,
        username: creds.username,
        credential: creds.credential,
      });
    }
  }

  const uniqueHosts = Array.from(
    new Set(
      turnServers
        .map((s) => extractRelayHost(Array.isArray(s.urls) ? s.urls[0] ?? '' : s.urls))
        .filter((h): h is string => Boolean(h)),
    ),
  );

  return {
    stunServers,
    turnServers,
    relayHostSummary: uniqueHosts.length > 0 ? uniqueHosts.join(', ') : undefined,
  };
}

function tryParseIceServersSnippet(raw: string): ResolvedIceServers | null {
  if (!/\bturns?:/i.test(raw)) return null;

  const startBracket = raw.indexOf('[');
  const endBracket = raw.lastIndexOf(']');
  const candidateSlice =
    startBracket !== -1 && endBracket > startBracket
      ? raw.slice(startBracket, endBracket + 1)
      : `[${raw}]`;

  const tryJson = (jsonCandidate: string): unknown[] | null => {
    try {
      const parsed: unknown = JSON.parse(jsonCandidate);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { iceServers?: unknown }).iceServers)) {
        return (parsed as { iceServers: unknown[] }).iceServers;
      }
      return null;
    } catch {
      return null;
    }
  };

  let arr = tryJson(raw) ?? tryJson(candidateSlice);
  if (!arr) {
    // Support JS object literal snippets copied from Metered's "Show ICE Servers Array" button.
    const normalizedJs = candidateSlice
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"')
      .replace(/([{,]\s*)(urls|url|username|credential)(\s*:)/g, '$1"$2"$3')
      .replace(/,\s*([}\]])/g, '$1');
    arr = tryJson(normalizedJs);
  }
  if (!arr) return null;

  const resolved = normalizeIceServerEntries(arr);
  return resolved.turnServers.length > 0 ? resolved : null;
}

export function parseMeteredTurnInput(rawInput: string, rawDomain?: string): ParsedMeteredTurnInput {
  const trimmed = rawInput.trim();
  if (!trimmed) return { kind: 'none' };

  const staticIce = tryParseIceServersSnippet(trimmed);
  if (staticIce) {
    return { kind: 'static', resolved: staticIce };
  }

  const urlMatch = /https?:\/\/[^\s"'`<>)]+/i.exec(trimmed);
  if (urlMatch) {
    try {
      const parsedUrl = new URL(urlMatch[0]);
      if (parsedUrl.searchParams.has('secretKey') && !parsedUrl.searchParams.has('apiKey')) {
        return {
          kind: 'error',
          message:
            'That URL uses an account Secret Key. In Metered → TURN → Credentials, click "Get credential" → "Show API Key" instead.',
        };
      }
      const urlApiKey = parsedUrl.searchParams.get('apiKey')?.trim() ?? '';
      if (!urlApiKey) {
        return {
          kind: 'error',
          message: 'Metered credentials URL is missing the ?apiKey=... parameter.',
        };
      }
      const domain = parsedUrl.host || normalizeMeteredDomain(rawDomain);
      const region = parsedUrl.searchParams.get('region')?.trim();
      const endpoint = new URL(`https://${domain}/api/v1/turn/credentials`);
      endpoint.searchParams.set('apiKey', urlApiKey);
      if (region) endpoint.searchParams.set('region', region);
      return {
        kind: 'api',
        endpointUrl: endpoint.toString(),
        apiKey: urlApiKey,
        domain,
      };
    } catch {
      return {
        kind: 'error',
        message: 'Could not parse the pasted Metered TURN URL.',
      };
    }
  }

  if (/\s/.test(trimmed)) {
    return {
      kind: 'error',
      message: 'Invalid Metered API key format (unexpected spaces). Paste your TURN Credential API Key, URL, or ICE Servers JSON.',
    };
  }

  const domain = normalizeMeteredDomain(rawDomain);
  const endpoint = new URL(`https://${domain}/api/v1/turn/credentials`);
  endpoint.searchParams.set('apiKey', trimmed);
  return {
    kind: 'api',
    endpointUrl: endpoint.toString(),
    apiKey: trimmed,
    domain,
  };
}

export interface FetchTurnServersOptions {
  fetchImpl?: typeof fetch;
  bypassCache?: boolean;
  timeoutMs?: number;
}

export async function resolveTurnServersFromInput(
  rawInput: string,
  rawDomain?: string,
  options: FetchTurnServersOptions = {},
): Promise<ResolvedIceServers> {
  const parsed = parseMeteredTurnInput(rawInput, rawDomain);
  if (parsed.kind === 'none') {
    return { stunServers: [], turnServers: [] };
  }
  if (parsed.kind === 'error') {
    throw new Error(parsed.message);
  }
  if (parsed.kind === 'static') {
    return parsed.resolved;
  }

  const now = Date.now();
  if (!options.bypassCache) {
    const cached = turnCredentialsCache.get(parsed.endpointUrl);
    if (cached && cached.expiresAt > now) {
      return cached.resolved;
    }
  }

  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!fetchFn) {
    throw new Error('Fetch API is unavailable in this environment to retrieve Metered TURN credentials.');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? 6000;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetchFn(parsed.endpointUrl, controller ? { signal: controller.signal } : undefined);
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new Error(
      isAbort
        ? 'Timed out contacting Metered TURN API. Check your internet connection or Metered domain.'
        : `Failed to contact Metered TURN API: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    if (timer !== null) clearTimeout(timer);
  }

  let bodyJson: unknown = null;
  try {
    bodyJson = await response.json();
  } catch {
    bodyJson = null;
  }

  if (!response.ok) {
    const apiErrMsg =
      bodyJson && typeof bodyJson === 'object' && typeof (bodyJson as { error?: unknown }).error === 'string'
        ? (bodyJson as { error: string }).error
        : `HTTP ${response.status}`;
    throw new Error(
      response.status === 401
        ? `Metered TURN API rejected key (${apiErrMsg}). Make sure you copied "Show API Key" under TURN → Credentials (newly created keys can take ~1–2 min to activate).`
        : `Metered TURN API error: ${apiErrMsg}`,
    );
  }

  if (!Array.isArray(bodyJson)) {
    throw new Error('Metered TURN API returned an unexpected payload (expected an ICE servers array).');
  }

  const resolved = normalizeIceServerEntries(bodyJson);
  if (resolved.turnServers.length === 0) {
    throw new Error('Metered TURN API returned no usable TURN relay servers for this key.');
  }

  turnCredentialsCache.set(parsed.endpointUrl, {
    expiresAt: now + TURN_CACHE_TTL_MS,
    resolved,
  });

  return resolved;
}

export async function resolveSavedTurnServers(
  storage?: StorageLike | null,
  options: FetchTurnServersOptions = {},
): Promise<ResolvedIceServers> {
  const saved = getSavedTurnSettings(storage);
  if (!saved.meteredApiKey) {
    return { stunServers: [], turnServers: [] };
  }
  return resolveTurnServersFromInput(saved.meteredApiKey, saved.meteredDomain, options);
}

export function buildTrysteroRoomConfig(
  appId: string,
  turnServers: TurnIceServerConfig[] = [],
  extraStunServers: RTCIceServer[] = [],
): {
  appId: string;
  rtcConfig: RTCConfiguration;
  turnConfig: TurnIceServerConfig[];
} {
  const seenStun = new Set<string>();
  const mergedStun: RTCIceServer[] = [];
  for (const entry of [...DEFAULT_STUN_SERVERS, ...extraStunServers]) {
    const key = Array.isArray(entry.urls) ? entry.urls.join(',') : String(entry.urls);
    if (!seenStun.has(key)) {
      seenStun.add(key);
      mergedStun.push(entry);
    }
  }

  return {
    appId,
    rtcConfig: {
      iceServers: mergedStun,
    },
    turnConfig: [...turnServers],
  };
}

export const createTrysteroTransportAdapter: P2PTransportFactory = (options) => {
  let disposed = false;
  const intentHandlers = new Set<(intent: PeerIntent, peerId: string) => void>();
  const broadcastHandlers = new Set<(broadcast: HostBroadcast, peerId: string) => void>();
  const peerJoinHandlers = new Set<(peerId: string) => void>();
  const peerLeaveHandlers = new Set<(peerId: string) => void>();
  const errorHandlers = new Set<(error: Error) => void>();
  const pendingErrors: Error[] = [];

  const emitError = (err: Error) => {
    if (disposed) return;
    if (errorHandlers.size === 0) {
      pendingErrors.push(err);
      return;
    }
    for (const h of errorHandlers) {
      h(err);
    }
  };

  const roomPromise = (async () => {
    let resolvedIce: ResolvedIceServers = { stunServers: [], turnServers: [] };
    try {
      resolvedIce = await resolveSavedTurnServers();
    } catch (err) {
      emitError(err instanceof Error ? err : new Error(String(err)));
    }

    if (disposed) return null;

    const room = joinRoom(
      buildTrysteroRoomConfig(options.appId, resolvedIce.turnServers, resolvedIce.stunServers),
      options.roomCode,
    );

    if (disposed) {
      await room.leave();
      return null;
    }

    const intentAction = room.makeAction<JsonValue>('intent');
    const broadcastAction = room.makeAction<JsonValue>('bcast');
    const unsubs: Array<() => void> = [];

    unsubs.push(
      intentAction.onMessage((data, ctx) => {
        if (disposed) return;
        for (const h of intentHandlers) {
          h(data as unknown as PeerIntent, ctx.peerId);
        }
      }),
    );

    unsubs.push(
      broadcastAction.onMessage((data, ctx) => {
        if (disposed) return;
        for (const h of broadcastHandlers) {
          h(data as unknown as HostBroadcast, ctx.peerId);
        }
      }),
    );

    unsubs.push(
      room.onPeerJoin((ctx) => {
        if (disposed) return;
        for (const h of peerJoinHandlers) {
          h(ctx.peerId);
        }
      }),
    );

    unsubs.push(
      room.onPeerLeave((ctx) => {
        if (disposed) return;
        for (const h of peerLeaveHandlers) {
          h(ctx.peerId);
        }
      }),
    );

    unsubs.push(
      room.onError((roomError) => {
        emitError(new Error(roomError.message));
      }),
    );

    return { room, intentAction, broadcastAction, unsubs };
  })();

  return {
    async sendIntent(intent, targetPeerId) {
      const active = await roomPromise;
      if (!active || disposed) return;
      await active.room.ready;
      if (disposed) return;
      await active.intentAction.send(
        intent as unknown as JsonValue,
        targetPeerId ? { target: targetPeerId } : undefined,
      );
    },
    async sendBroadcast(broadcast, targetPeerId) {
      const active = await roomPromise;
      if (!active || disposed) return;
      await active.room.ready;
      if (disposed) return;
      await active.broadcastAction.send(
        broadcast as unknown as JsonValue,
        targetPeerId ? { target: targetPeerId } : undefined,
      );
    },
    onIntent(handler) {
      intentHandlers.add(handler);
      return () => {
        intentHandlers.delete(handler);
      };
    },
    onBroadcast(handler) {
      broadcastHandlers.add(handler);
      return () => {
        broadcastHandlers.delete(handler);
      };
    },
    onPeerJoin(handler) {
      peerJoinHandlers.add(handler);
      return () => {
        peerJoinHandlers.delete(handler);
      };
    },
    onPeerLeave(handler) {
      peerLeaveHandlers.add(handler);
      return () => {
        peerLeaveHandlers.delete(handler);
      };
    },
    onError(handler) {
      errorHandlers.add(handler);
      if (pendingErrors.length > 0) {
        const queued = pendingErrors.splice(0, pendingErrors.length);
        for (const err of queued) {
          handler(err);
        }
      }
      return () => {
        errorHandlers.delete(handler);
      };
    },
    async getSelfPeerId() {
      const active = await roomPromise;
      if (!active || disposed) return '';
      const self = await active.room.getSelf();
      return self.peerId;
    },
    async leave() {
      disposed = true;
      intentHandlers.clear();
      broadcastHandlers.clear();
      peerJoinHandlers.clear();
      peerLeaveHandlers.clear();
      errorHandlers.clear();
      const active = await roomPromise;
      if (!active) return;
      for (const unsub of active.unsubs) {
        unsub();
      }
      await active.room.leave();
    },
  };
};

export function getConfiguredDefaultRelayUrl(): string {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_CF_RELAY_URL;
    return typeof raw === 'string' ? raw.trim() : '';
  } catch {
    return '';
  }
}

export function normalizeRelayHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  let withScheme = trimmed;
  if (/^wss:\/\//i.test(withScheme)) {
    withScheme = `https://${withScheme.slice(6)}`;
  } else if (/^ws:\/\//i.test(withScheme)) {
    withScheme = `http://${withScheme.slice(5)}`;
  } else if (!/^https?:\/\//i.test(withScheme)) {
    withScheme = `https://${withScheme}`;
  }
  const parsed = new URL(withScheme);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Relay URL must use https://, wss://, http://, or ws://.');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '').replace(/\/(health|room\/[^/]+)$/i, '');
  return `${parsed.origin}${cleanPath === '/' ? '' : cleanPath}`;
}

export function buildRelayWebSocketUrl(
  baseUrl: string,
  roomCode: string,
  peerId: string,
  role: MultiplayerRole,
): string {
  const httpBase = normalizeRelayHttpUrl(baseUrl);
  if (!httpBase) {
    throw new Error('Cloudflare Relay URL is empty.');
  }
  const wsUrl = new URL(httpBase);
  wsUrl.protocol = wsUrl.protocol === 'http:' ? 'ws:' : 'wss:';
  const basePath = wsUrl.pathname.replace(/\/+$/, '');
  wsUrl.pathname = `${basePath}/room/${encodeURIComponent(roomCode.trim().toUpperCase())}`;
  wsUrl.searchParams.set('peerId', peerId);
  wsUrl.searchParams.set('role', role === 'host' ? 'host' : 'peer');
  return wsUrl.toString();
}

export function getSavedRelayUrl(storage?: StorageLike | null): string {
  const target = resolveDefaultLocalStorage(storage);
  if (!target) return '';
  try {
    return target.getItem(CF_RELAY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveRelayUrl(rawUrl: string, storage?: StorageLike | null): string {
  const target = resolveDefaultLocalStorage(storage);
  const normalized = rawUrl.trim() ? normalizeRelayHttpUrl(rawUrl) : '';
  if (!target) return normalized;
  try {
    if (!normalized) {
      if (target.removeItem) {
        target.removeItem(CF_RELAY_STORAGE_KEY);
      } else {
        target.setItem(CF_RELAY_STORAGE_KEY, '');
      }
    } else {
      target.setItem(CF_RELAY_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage write errors in restricted environments.
  }
  return normalized;
}

export function clearSavedRelayUrl(storage?: StorageLike | null): void {
  saveRelayUrl('', storage);
}

export function getActiveRelayUrl(storage?: StorageLike | null): string {
  const saved = getSavedRelayUrl(storage);
  if (saved) return saved;
  const envDefault = getConfiguredDefaultRelayUrl();
  if (!envDefault) return '';
  try {
    return normalizeRelayHttpUrl(envDefault);
  } catch {
    return '';
  }
}

export async function testCloudflareRelay(
  rawUrl: string,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<{ normalizedUrl: string; service: string }> {
  const normalizedUrl = normalizeRelayHttpUrl(rawUrl);
  if (!normalizedUrl) {
    throw new Error('Enter your Cloudflare Worker URL first (e.g. https://voyagescript-relay.yourname.workers.dev).');
  }

  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!fetchFn) {
    throw new Error('Fetch API is unavailable to test the Cloudflare relay.');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? 6000;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetchFn(`${normalizedUrl}/health`, controller ? { signal: controller.signal } : undefined);
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new Error(
      isAbort
        ? 'Timed out reaching the Cloudflare Worker URL. Verify it is deployed and accessible.'
        : `Failed to reach Cloudflare Worker: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    if (timer !== null) clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`Cloudflare Worker /health returned HTTP ${response.status}.`);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!payload || typeof payload !== 'object' || (payload as { ok?: unknown }).ok !== true) {
    throw new Error('Unexpected response from /health — make sure this URL points to voyagescript-relay.');
  }

  const service =
    typeof (payload as { service?: unknown }).service === 'string'
      ? (payload as { service: string }).service
      : 'voyagescript-relay';
  return { normalizedUrl, service };
}

export interface CloudflareRelayTransportOptions {
  relayUrl?: string;
  WebSocketImpl?: typeof WebSocket;
}

export function createCloudflareRelayTransportAdapterFactory(
  extra: CloudflareRelayTransportOptions = {},
): P2PTransportFactory {
  return (options) => {
    const relayBase = extra.relayUrl ?? getActiveRelayUrl();
    const WsCtor = extra.WebSocketImpl ?? (typeof WebSocket !== 'undefined' ? WebSocket : undefined);
    const localPeerId = options.role === 'host' ? `host_${options.controllerId}` : options.controllerId;

    let disposed = false;
    let socket: WebSocket | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempt = 0;

    let readyResolve: (() => void) | null = null;
    let readyPromise = new Promise<void>((resolve) => {
      readyResolve = resolve;
    });

    const intentHandlers = new Set<(intent: PeerIntent, peerId: string) => void>();
    const broadcastHandlers = new Set<(broadcast: HostBroadcast, peerId: string) => void>();
    const peerJoinHandlers = new Set<(peerId: string) => void>();
    const peerLeaveHandlers = new Set<(peerId: string) => void>();
    const errorHandlers = new Set<(error: Error) => void>();
    const pendingErrors: Error[] = [];

    const emitError = (err: Error) => {
      if (disposed) return;
      if (errorHandlers.size === 0) {
        pendingErrors.push(err);
        return;
      }
      for (const h of errorHandlers) {
        h(err);
      }
    };

    const resetReadyWaiter = () => {
      if (readyResolve !== null) return;
      readyPromise = new Promise<void>((resolve) => {
        readyResolve = resolve;
      });
    };

    const clearTimers = () => {
      if (pingTimer !== null) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const connect = () => {
      if (disposed) return;
      if (!WsCtor) {
        emitError(new Error('WebSocket is unavailable in this environment.'));
        return;
      }

      let wsUrl: string;
      try {
        wsUrl = buildRelayWebSocketUrl(relayBase, options.roomCode, localPeerId, options.role);
      } catch (err) {
        emitError(err instanceof Error ? err : new Error(String(err)));
        return;
      }

      const ws = new WsCtor(wsUrl);
      socket = ws;

      ws.addEventListener('open', () => {
        if (disposed || socket !== ws) return;
        reconnectAttempt = 0;
        if (pingTimer !== null) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (!disposed && socket === ws && ws.readyState === WsCtor.OPEN) {
            try {
              ws.send('ping');
            } catch {
              // ignore
            }
          }
        }, 25000);
      });

      ws.addEventListener('message', (event) => {
        if (disposed || socket !== ws) return;
        if (typeof event.data !== 'string' || event.data === 'pong') return;

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }

        if (msg.type === 'welcome') {
          readyResolve?.();
          readyResolve = null;
          if (Array.isArray(msg.peers)) {
            for (const existingPeer of msg.peers) {
              if (typeof existingPeer === 'string' && existingPeer !== localPeerId) {
                for (const h of peerJoinHandlers) {
                  h(existingPeer);
                }
              }
            }
          }
          return;
        }

        if (msg.type === 'peer-join' && typeof msg.peerId === 'string') {
          for (const h of peerJoinHandlers) {
            h(msg.peerId);
          }
          return;
        }

        if (msg.type === 'peer-leave' && typeof msg.peerId === 'string') {
          for (const h of peerLeaveHandlers) {
            h(msg.peerId);
          }
          return;
        }

        if (msg.type === 'msg' && typeof msg.fromPeerId === 'string') {
          if (msg.kind === 'intent') {
            for (const h of intentHandlers) {
              h(msg.payload as PeerIntent, msg.fromPeerId);
            }
          } else if (msg.kind === 'bcast') {
            for (const h of broadcastHandlers) {
              h(msg.payload as HostBroadcast, msg.fromPeerId);
            }
          }
        }
      });

      ws.addEventListener('error', () => {
        if (disposed || socket !== ws) return;
        emitError(new Error('Cloudflare WebSocket relay connection error.'));
      });

      ws.addEventListener('close', () => {
        if (disposed || socket !== ws) return;
        if (pingTimer !== null) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        resetReadyWaiter();
        const delayMs = Math.min(8000, 800 * Math.pow(1.6, reconnectAttempt));
        reconnectAttempt += 1;
        reconnectTimer = setTimeout(() => {
          connect();
        }, delayMs);
      });
    };

    connect();

    return {
      async sendIntent(intent, targetPeerId) {
        if (disposed) return;
        await readyPromise;
        if (disposed || !socket || !WsCtor || socket.readyState !== WsCtor.OPEN) return;
        socket.send(
          JSON.stringify({
            kind: 'intent',
            payload: intent,
            ...(targetPeerId ? { targetPeerId } : {}),
          }),
        );
      },
      async sendBroadcast(broadcast, targetPeerId) {
        if (disposed) return;
        await readyPromise;
        if (disposed || !socket || !WsCtor || socket.readyState !== WsCtor.OPEN) return;
        socket.send(
          JSON.stringify({
            kind: 'bcast',
            payload: broadcast,
            ...(targetPeerId ? { targetPeerId } : {}),
          }),
        );
      },
      onIntent(handler) {
        intentHandlers.add(handler);
        return () => {
          intentHandlers.delete(handler);
        };
      },
      onBroadcast(handler) {
        broadcastHandlers.add(handler);
        return () => {
          broadcastHandlers.delete(handler);
        };
      },
      onPeerJoin(handler) {
        peerJoinHandlers.add(handler);
        return () => {
          peerJoinHandlers.delete(handler);
        };
      },
      onPeerLeave(handler) {
        peerLeaveHandlers.add(handler);
        return () => {
          peerLeaveHandlers.delete(handler);
        };
      },
      onError(handler) {
        errorHandlers.add(handler);
        if (pendingErrors.length > 0) {
          const queued = pendingErrors.splice(0, pendingErrors.length);
          for (const err of queued) {
            handler(err);
          }
        }
        return () => {
          errorHandlers.delete(handler);
        };
      },
      async getSelfPeerId() {
        return localPeerId;
      },
      async leave() {
        disposed = true;
        clearTimers();
        readyResolve?.();
        readyResolve = null;
        intentHandlers.clear();
        broadcastHandlers.clear();
        peerJoinHandlers.clear();
        peerLeaveHandlers.clear();
        errorHandlers.clear();
        if (socket) {
          try {
            socket.close(1000, 'Client left room');
          } catch {
            // ignore
          }
          socket = null;
        }
      },
    };
  };
}

export const createCloudflareRelayTransportAdapter: P2PTransportFactory =
  createCloudflareRelayTransportAdapterFactory();

export const createAutoP2PTransportAdapter: P2PTransportFactory = (options) => {
  if (getActiveRelayUrl()) {
    return createCloudflareRelayTransportAdapter(options);
  }
  return createTrysteroTransportAdapter(options);
};

export function createP2PRoomSession(options: P2PRoomSessionOptions): P2PRoomSession {
  const factory = options.transportFactory ?? createAutoP2PTransportAdapter;
  const adapter = factory({
    appId: TRYSTERO_APP_ID,
    roomCode: options.roomCode,
    role: options.role,
    controllerId: options.controllerId,
    displayName: options.displayName,
  });

  const reassembler = createScenarioChunkReassembler();
  const unsubscribers: Array<() => void> = [];

  unsubscribers.push(
    adapter.onIntent((intent, peerId) => {
      options.onIntent?.(intent, peerId);
    }),
  );

  unsubscribers.push(
    adapter.onBroadcast((broadcast, peerId) => {
      if (broadcast.type === 'ScenarioChunk') {
        try {
          const scenario = reassembler.push(broadcast);
          if (scenario) {
            options.onBroadcast?.({ type: 'ScenarioPayload', scenario }, peerId);
          }
        } catch (err) {
          options.onError?.(err instanceof Error ? err : new Error(String(err)));
        }
        return;
      }
      options.onBroadcast?.(broadcast, peerId);
    }),
  );

  unsubscribers.push(
    adapter.onPeerJoin((peerId) => {
      options.onPeerJoin?.(peerId);
    }),
  );

  unsubscribers.push(
    adapter.onPeerLeave((peerId) => {
      options.onPeerLeave?.(peerId);
    }),
  );

  if (adapter.onError) {
    unsubscribers.push(
      adapter.onError((error) => {
        options.onError?.(error);
      }),
    );
  }

  return {
    role: options.role,
    roomCode: options.roomCode,
    controllerId: options.controllerId,
    displayName: options.displayName,
    async sendIntent(intent, targetPeerId) {
      await adapter.sendIntent(intent, targetPeerId);
    },
    async sendBroadcast(broadcast, targetPeerId) {
      await adapter.sendBroadcast(broadcast, targetPeerId);
    },
    async sendScenario(scenario, targetPeerId) {
      const serializedLength = JSON.stringify(scenario).length;
      if (serializedLength <= SCENARIO_CHUNK_SIZE) {
        await adapter.sendBroadcast({ type: 'ScenarioPayload', scenario }, targetPeerId);
        return;
      }

      const chunks = splitScenarioIntoChunks(scenario);
      for (let i = 0; i < chunks.length; i += 1) {
        await adapter.sendBroadcast(chunks[i], targetPeerId);
        if (i + 1 < chunks.length && (i + 1) % 4 === 0) {
          await new Promise<void>((resolve) => setTimeout(resolve, 6));
        }
      }
    },
    async getSelfPeerId() {
      if (!adapter.getSelfPeerId) {
        return null;
      }
      return await adapter.getSelfPeerId();
    },
    async leave() {
      reassembler.clear();
      for (const unsub of unsubscribers) {
        unsub();
      }
      unsubscribers.length = 0;
      await adapter.leave();
    },
  };
}

export interface CreateInitialLobbyStateOptions {
  roomCode: string;
  hostPeerId: string;
  hostControllerId: string;
  hostDisplayName: string;
  scenario: Pick<Scenario, 'meta'>;
}

export function createInitialLobbyState(options: CreateInitialLobbyStateOptions): LobbyState {
  const hostPlayer: RoomPlayer = {
    peerId: options.hostPeerId,
    controllerId: options.hostControllerId,
    displayName: options.hostDisplayName.trim() || 'Host',
    isHost: true,
    connected: true,
    claimedHeroId: null,
    joinedAt: new Date().toISOString(),
  };

  return {
    roomCode: options.roomCode.trim().toUpperCase(),
    hostPeerId: options.hostPeerId,
    hostControllerId: options.hostControllerId,
    scenarioId: options.scenario.meta.id,
    scenarioName: options.scenario.meta.name,
    phase: 'lobby',
    players: [hostPlayer],
    heroClaims: {},
  };
}

export interface LobbyIntentResult {
  state: LobbyState;
  accepted: boolean;
  reason?: string;
}

export function applyLobbyIntent(
  state: LobbyState,
  intent: PeerIntent,
  peerId: string,
  availableCharacters: Hero[],
): LobbyIntentResult {
  if (intent.type === 'JoinLobbyIntent') {
    const existingIdx = state.players.findIndex((p) => p.controllerId === intent.controllerId);
    if (existingIdx >= 0) {
      if (state.players[existingIdx].isHost && state.players[existingIdx].peerId !== peerId) {
        return { state, accepted: false, reason: 'Cannot rebind the host controllerId from another peer.' };
      }
      const nextPlayers = state.players.map((player, idx) =>
        idx === existingIdx
          ? {
              ...player,
              peerId,
              displayName: intent.displayName.trim() || player.displayName,
              connected: true,
            }
          : player,
      );
      return {
        state: {
          ...state,
          hostPeerId:
            state.players[existingIdx].isHost ? peerId : state.hostPeerId,
          players: nextPlayers,
        },
        accepted: true,
      };
    }

    if (state.phase !== 'lobby') {
      return {
        state,
        accepted: false,
        reason: 'Match is already in progress',
      };
    }

    const savedHeroPool =
      state.lockedSaveInfo?.savedHeroIds && state.lockedSaveInfo.savedHeroIds.length > 0
        ? state.lockedSaveInfo.savedHeroIds
        : availableCharacters.map((c) => c.id);
    const autoHeroId = state.lockedSaveInfo
      ? savedHeroPool.find((id) => !state.heroClaims[id]) ?? null
      : null;

    const newPlayer: RoomPlayer = {
      peerId,
      controllerId: intent.controllerId,
      displayName: intent.displayName.trim() || `Player ${state.players.length + 1}`,
      isHost: intent.controllerId === state.hostControllerId,
      connected: true,
      claimedHeroId: autoHeroId,
      joinedAt: new Date().toISOString(),
    };

    const nextClaims =
      autoHeroId !== null
        ? { ...state.heroClaims, [autoHeroId]: intent.controllerId }
        : state.heroClaims;

    return {
      state: {
        ...state,
        players: [...state.players, newPlayer],
        heroClaims: nextClaims,
      },
      accepted: true,
    };
  }

  if (intent.type === 'RequestReconnectSyncIntent') {
    const existingIdx = state.players.findIndex((p) => p.controllerId === intent.controllerId);
    if (existingIdx >= 0 && state.players[existingIdx].isHost && state.players[existingIdx].peerId !== peerId) {
      return { state, accepted: false, reason: 'Cannot rebind the host controllerId from another peer.' };
    }
    if (existingIdx < 0) {
      if (state.phase !== 'lobby') {
        return {
          state,
          accepted: false,
          reason: 'Unknown player controllerId for reconnect',
        };
      }
      const newPlayer: RoomPlayer = {
        peerId,
        controllerId: intent.controllerId,
        displayName: intent.displayName.trim() || `Player ${state.players.length + 1}`,
        isHost: intent.controllerId === state.hostControllerId,
        connected: true,
        claimedHeroId: null,
        joinedAt: new Date().toISOString(),
      };
      return {
        state: {
          ...state,
          players: [...state.players, newPlayer],
        },
        accepted: true,
      };
    }

    const nextPlayers = state.players.map((player, idx) =>
      idx === existingIdx
        ? {
            ...player,
            peerId,
            displayName: intent.displayName.trim() || player.displayName,
            connected: true,
          }
        : player,
    );

    return {
      state: {
        ...state,
        hostPeerId: state.players[existingIdx].isHost ? peerId : state.hostPeerId,
        players: nextPlayers,
      },
      accepted: true,
    };
  }

  if (intent.type === 'ClaimHeroIntent') {
    if (state.phase !== 'lobby') {
      return {
        state,
        accepted: false,
        reason: 'Hero claims are locked once the match has started',
      };
    }
    if (state.lockedSaveInfo) {
      return {
        state,
        accepted: false,
        reason: 'Savepoint Loaded — Heroes & Loadouts Locked',
      };
    }

    const playerIdx = state.players.findIndex((p) => p.controllerId === intent.controllerId);
    if (playerIdx < 0) {
      return {
        state,
        accepted: false,
        reason: 'Player has not joined the lobby',
      };
    }

    const player = state.players[playerIdx];
    if (player.peerId !== peerId) {
      return {
        state,
        accepted: false,
        reason: 'Sender peerId does not match controllerId.',
      };
    }
    const nextHeroClaims: Record<string, string> = { ...state.heroClaims };

    if (intent.characterId === null) {
      if (player.claimedHeroId && nextHeroClaims[player.claimedHeroId] === intent.controllerId) {
        delete nextHeroClaims[player.claimedHeroId];
      }
      for (const [heroId, ownerId] of Object.entries(nextHeroClaims)) {
        if (ownerId === intent.controllerId) {
          delete nextHeroClaims[heroId];
        }
      }
      const nextPlayers = state.players.map((p, idx) =>
        idx === playerIdx ? { ...p, claimedHeroId: null } : p,
      );
      return {
        state: {
          ...state,
          players: nextPlayers,
          heroClaims: nextHeroClaims,
        },
        accepted: true,
      };
    }

    const characterExists = availableCharacters.some((c) => c.id === intent.characterId);
    if (!characterExists) {
      return {
        state,
        accepted: false,
        reason: `Unknown character: ${intent.characterId}`,
      };
    }

    const currentOwner = nextHeroClaims[intent.characterId];
    if (currentOwner && currentOwner !== intent.controllerId) {
      return {
        state,
        accepted: false,
        reason: 'Hero is already claimed by another player',
      };
    }

    if (player.claimedHeroId && player.claimedHeroId !== intent.characterId) {
      if (nextHeroClaims[player.claimedHeroId] === intent.controllerId) {
        delete nextHeroClaims[player.claimedHeroId];
      }
    }

    nextHeroClaims[intent.characterId] = intent.controllerId;
    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx ? { ...p, claimedHeroId: intent.characterId } : p,
    );

    return {
      state: {
        ...state,
        players: nextPlayers,
        heroClaims: nextHeroClaims,
      },
      accepted: true,
    };
  }

  return {
    state,
    accepted: false,
    reason: `Unsupported lobby intent: ${intent.type}`,
  };
}

export function markLobbyPeerDisconnected(state: LobbyState, peerId: string): LobbyState {
  let changed = false;
  const nextPlayers = state.players.map((player) => {
    if (player.peerId === peerId && player.connected) {
      changed = true;
      return {
        ...player,
        connected: false,
      };
    }
    return player;
  });

  if (!changed) {
    return state;
  }

  return {
    ...state,
    players: nextPlayers,
  };
}

export interface FinalizedLobbyMatch {
  lobbyState: LobbyState;
  claimedHeroes: Array<Hero & { controllerId: string }>;
  benchedHeroIds: string[];
}

export function finalizeLobbyStart(state: LobbyState, scenario: Scenario): FinalizedLobbyMatch {
  const claimedHeroes: Array<Hero & { controllerId: string }> = [];
  const benchedHeroIds: string[] = [];

  for (const character of scenario.heroes) {
    const controllerId = state.heroClaims[character.id];
    if (controllerId) {
      claimedHeroes.push({
        ...character,
        controllerId,
      });
    } else {
      benchedHeroIds.push(character.id);
    }
  }

  return {
    lobbyState: {
      ...state,
      phase: 'playing',
    },
    claimedHeroes,
    benchedHeroIds,
  };
}

export function buildCampaignCompletedBroadcast(
  results: CampaignResultsPayload
): HostBroadcast {
  return {
    type: 'CampaignCompleted',
    results,
  };
}

export function buildNpcDialogueIntent(
  controllerId: string,
  heroId: string,
  action: Extract<PeerIntent, { type: 'NpcDialogueIntent' }>['action']
): Extract<PeerIntent, { type: 'NpcDialogueIntent' }> {
  return {
    type: 'NpcDialogueIntent',
    controllerId,
    heroId,
    action,
  };
}

export function resetLobbyToWaiting(state: LobbyState): LobbyState {
  return {
    ...state,
    phase: 'lobby',
  };
}
