import { BUILTIN_TEXTURE_MAP } from '../data/builtinTextures';
import type {
  CustomTerrainDef,
  MediaAsset,
  Monster,
  NpcDefinition,
  ParticleEmitterConfig,
  ScenarioMap,
  ScenarioRules,
} from '../types/scenario';
import { audioEngine } from './audioEngine';

/**
 * Decoded texture LRU cap. Mobile browsers keep decoded bitmaps in GPU/CPU
 * memory, so only keep the most recently used maps/encounters alive.
 */
export const MAX_DECODED_IMAGES = 24;

interface ImageCacheEntry {
  img: HTMLImageElement;
  dataUrl: string;
  promise: Promise<void>;
}

function isAudioAsset(asset: MediaAsset): boolean {
  return asset.kind === 'audio' || asset.kind === 'sfx' || asset.kind === 'music';
}

class ImageLruCache {
  private entries = new Map<string, ImageCacheEntry>();

  public get size(): number {
    return this.entries.size;
  }

  public has(id: string): boolean {
    return this.entries.has(id);
  }

  public get(id: string): HTMLImageElement | undefined {
    const entry = this.entries.get(id);
    if (!entry) return undefined;
    // Re-insert to mark as most recently used.
    this.entries.delete(id);
    this.entries.set(id, entry);
    return entry.img;
  }

  public preload(asset: MediaAsset): Promise<void> {
    if (typeof Image === 'undefined' || !asset.dataUrl) return Promise.resolve();
    const existing = this.entries.get(asset.id);
    if (existing && existing.dataUrl === asset.dataUrl) {
      this.get(asset.id);
      return existing.promise;
    }

    const img = new Image();
    const promise = new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        img.onload = null;
        img.onerror = null;
        resolve();
      };
      img.onload = () => {
        // Force decode now so the first paint of this texture does not jank.
        const decode = (img as HTMLImageElement & { decode?: () => Promise<void> }).decode;
        if (typeof decode === 'function') {
          void decode.call(img).catch(() => {}).then(finish);
        } else {
          finish();
        }
      };
      img.onerror = finish;
      img.src = asset.dataUrl;
      if (img.complete && img.naturalWidth > 0) finish();
    });

    this.entries.delete(asset.id);
    this.entries.set(asset.id, { img, dataUrl: asset.dataUrl, promise });
    this.trim();
    return promise;
  }

  public preloadMany(assets: MediaAsset[]): Promise<void> {
    return Promise.all(assets.map((asset) => this.preload(asset))).then(() => undefined);
  }

  /** Drop every decoded bitmap except the supplied ids (used on scene teardown). */
  public releaseExcept(keepIds: Iterable<string>): void {
    const keep = new Set(keepIds);
    for (const [id, entry] of this.entries) {
      if (keep.has(id)) continue;
      entry.img.onload = null;
      entry.img.onerror = null;
      entry.img.removeAttribute('src');
      this.entries.delete(id);
    }
  }

  public clear(): void {
    this.releaseExcept([]);
  }

  private trim(): void {
    while (this.entries.size > MAX_DECODED_IMAGES) {
      const oldestId = this.entries.keys().next().value as string | undefined;
      if (oldestId === undefined) return;
      const entry = this.entries.get(oldestId);
      if (entry) {
        entry.img.onload = null;
        entry.img.onerror = null;
        // Dropping the src lets the browser garbage-collect the decoded bitmap.
        try {
          entry.img.removeAttribute('src');
        } catch {
          // ignore restricted environments
        }
      }
      this.entries.delete(oldestId);
    }
  }
}

export const imageCache = new ImageLruCache();

export interface MediaCollectionContext {
  mediaPool?: MediaAsset[];
  monsters?: Monster[];
  npcs?: NpcDefinition[];
  customTerrains?: CustomTerrainDef[];
  particles?: Record<string, ParticleEmitterConfig>;
  rules?: ScenarioRules;
}

const DEFAULT_COMBAT_SFX_IDS = ['sfx_sword', 'sfx_hit', 'sfx_magic', 'sfx_ambush', 'sfx_victory'];

function resolveSoundId(rawId: string | undefined, ctx: MediaCollectionContext): string | undefined {
  if (!rawId) return undefined;
  const override = ctx.rules?.audioOverrides?.[rawId];
  return override && override.trim() ? override.trim() : rawId;
}

function addEmitterSprite(
  emitterId: string | undefined,
  ctx: MediaCollectionContext,
  add: (id: string) => void
): void {
  const cfg = emitterId ? ctx.particles?.[emitterId] : undefined;
  if (cfg?.customSpriteUrl) add(cfg.customSpriteUrl);
}

/** Recursively collect every `play_sound` id inside effect blocks. */
function walkSoundIds(value: unknown, add: (id: string) => void): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) walkSoundIds(item, add);
    return;
  }
  const obj = value as Record<string, unknown>;
  if (obj.type === 'play_sound' && typeof obj.soundId === 'string') add(obj.soundId);
  for (const nested of Object.values(obj)) {
    if (nested && typeof nested === 'object') walkSoundIds(nested, add);
  }
}

/**
 * Assets required to render the active overworld map: its BGM, any custom
 * terrain textures painted on it, NPC sprites/portraits/voices, and emitter
 * sprite textures attached to placements.
 */
export function collectMapMediaIds(
  map: ScenarioMap | undefined,
  ctx: MediaCollectionContext
): string[] {
  if (!map) return [];
  const ids = new Set<string>();
  const add = (id?: string) => {
    if (id) ids.add(id);
  };

  add(map.bgmId);

  const usedTiles = new Set(map.tiles);
  for (const terrain of ctx.customTerrains ?? []) {
    if (usedTiles.has(terrain.id)) add(terrain.textureId);
  }

  const npcs = ctx.npcs ?? [];
  for (const placement of map.placements) {
    if (placement.kind === 'npc') {
      const npc = npcs.find((n) => n.id === (placement.npcId ?? placement.refId));
      if (npc) {
        add(npc.spriteId);
        add(npc.portraitId);
        add(resolveSoundId(npc.voiceSfxId, ctx));
      }
    }
    addEmitterSprite(placement.particleRef?.emitterId, ctx, add);
  }

  return [...ids];
}

/**
 * Assets required for a specific encounter: battle BGM, enemy skill SFX and
 * particle sprite textures, plus the fallback attack/victory stings.
 */
export function collectEncounterMediaIds(
  enemyIds: string[],
  ctx: MediaCollectionContext,
  resolvedBgmId?: string
): string[] {
  const ids = new Set<string>();
  const add = (id?: string) => {
    if (id) ids.add(id);
  };

  add(resolvedBgmId);
  for (const sfxId of DEFAULT_COMBAT_SFX_IDS) add(resolveSoundId(sfxId, ctx));

  const catalog = ctx.monsters ?? [];
  for (const enemyId of enemyIds) {
    const monster = catalog.find((m) => m.id === enemyId);
    if (!monster) continue;

    for (const skill of monster.combatSkills ?? []) {
      walkSoundIds(skill.blocks, add);
      addEmitterSprite(skill.particleRef?.emitterId, ctx, add);
    }
    walkSoundIds(monster.onCombatStart, add);
    walkSoundIds(monster.onTurnStart, add);
    walkSoundIds(monster.onTurnEnd, add);
    walkSoundIds(monster.onDefeat, add);
    walkSoundIds(monster.onCombatEnd, add);
  }

  return [...ids];
}

function makeDataUrlAsset(id: string): MediaAsset {
  const sep = id.indexOf(';');
  const mimeType = id.startsWith('data:') && sep > 5 ? id.slice(5, sep) : 'application/octet-stream';
  const isAudio = mimeType.startsWith('audio/');
  return {
    id,
    name: id.slice(0, 48),
    kind: isAudio ? 'audio' : 'texture',
    mimeType,
    dataUrl: id,
    createdAt: new Date(0).toISOString(),
  };
}

/** Resolve raw asset ids / names against the scenario media pool + builtins. */
export function resolveMediaAssets(ids: Iterable<string>, mediaPool?: MediaAsset[]): MediaAsset[] {
  const pool = mediaPool ?? [];
  const resolved = new Map<string, MediaAsset>();

  for (const rawId of ids) {
    if (!rawId) continue;
    if (rawId.startsWith('data:') || rawId.startsWith('blob:')) {
      if (!resolved.has(rawId)) resolved.set(rawId, makeDataUrlAsset(rawId));
      continue;
    }
    const lower = rawId.toLowerCase();
    const found = pool.find(
      (asset) =>
        asset.id === rawId ||
        asset.id.toLowerCase() === lower ||
        asset.name.toLowerCase() === lower
    );
    if (found) {
      resolved.set(found.id, found);
      continue;
    }
    const builtin = BUILTIN_TEXTURE_MAP.get(rawId);
    if (builtin) resolved.set(builtin.id, builtin);
  }

  return [...resolved.values()];
}

/** Decode textures and audio in parallel; never rejects. */
export async function preloadMediaAssets(assets: MediaAsset[]): Promise<void> {
  const images = assets.filter((asset) => asset.kind === 'texture' && !!asset.dataUrl);
  const audio = assets.filter((asset) => isAudioAsset(asset) && !!asset.dataUrl);
  await Promise.all([imageCache.preloadMany(images), audioEngine.preloadAudioAssets(audio)]);
}

export function preloadMediaIds(ids: Iterable<string>, mediaPool?: MediaAsset[]): Promise<void> {
  return preloadMediaAssets(resolveMediaAssets(ids, mediaPool));
}

/** Resolve after `promise` settles or `ms` elapses, whichever happens first. */
export function withTimeout(promise: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = globalThis.setTimeout(() => resolve(), ms);
    const done = () => {
      globalThis.clearTimeout(timer);
      resolve();
    };
    promise.then(done, done);
  });
}
