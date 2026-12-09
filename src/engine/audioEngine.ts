import type { CustomBgmPlaylist, MediaAsset } from '../types/scenario';

export const PLAYLIST_PREFIX = 'playlist:';

/** Cap on decoded/preloaded audio elements. Older tracks are released for GC. */
export const MAX_PRELOADED_AUDIO = 8;

export interface StarterSoundDef {
  id: string;
  name: string;
  kind: 'sfx' | 'bgm';
  description: string;
}

export const STARTER_SOUNDS: StarterSoundDef[] = [
  { id: 'sfx_hit', name: 'Sword Hit', kind: 'sfx', description: 'Crisp melee impact' },
  { id: 'sfx_magic', name: 'Magic Cast', kind: 'sfx', description: 'Sparkling arcane chime' },
  { id: 'sfx_heal', name: 'Heal Chime', kind: 'sfx', description: 'Warm restorative arpeggio' },
  { id: 'sfx_coin', name: 'Coin Flip', kind: 'sfx', description: 'Bright metallic ping' },
  { id: 'sfx_dice', name: 'Dice Roll', kind: 'sfx', description: 'Quick wooden/polyhedral clack' },
  { id: 'sfx_chest', name: 'Chest Open', kind: 'sfx', description: 'Rewarding treasure fanfare' },
  { id: 'sfx_door', name: 'Door Unlock', kind: 'sfx', description: 'Mechanical latch & chime' },
  { id: 'sfx_trap', name: 'Trap / Hurt', kind: 'sfx', description: 'Low warning buzz' },
  { id: 'sfx_victory', name: 'Victory Fanfare', kind: 'sfx', description: 'Triumphant 4-note chord' },
  { id: 'sfx_ambush', name: 'Ambush Alert', kind: 'sfx', description: 'Tense encounter sting' },
  { id: 'sfx_blip', name: 'Text Blip (Neutral)', kind: 'sfx', description: 'Crisp RPG dialogue typewriter blip' },
  { id: 'sfx_blip_high', name: 'Text Blip (High)', kind: 'sfx', description: 'Bright high-pitched character voice blip' },
  { id: 'sfx_blip_low', name: 'Text Blip (Deep)', kind: 'sfx', description: 'Low resonant voice blip for elders or bosses' },
  { id: 'bgm_dungeon', name: 'Dungeon Ambience (Starter)', kind: 'bgm', description: 'Moody subterranean synth loop' },
  { id: 'bgm_battle', name: 'Battle Theme - Normal (Starter)', kind: 'bgm', description: 'Energetic chiptune battle loop' },
  { id: 'bgm_advantage', name: 'Battle Theme - Advantage (Starter)', kind: 'bgm', description: 'Upbeat heroic advantage theme' },
  { id: 'bgm_disadvantage', name: 'Battle Theme - Disadvantage (Starter)', kind: 'bgm', description: 'Tense ambush danger loop' },
  { id: 'bgm_boss', name: 'Boss Battle Theme (Starter)', kind: 'bgm', description: 'Intense dramatic boss showdown' },
  { id: 'bgm_town', name: 'Safe Haven (Starter)', kind: 'bgm', description: 'Calm melodic tavern/enclave loop' },
];

export function getBgmIdList(ids?: string[], singleId?: string): string[] {
  const list = (ids ?? []).filter(Boolean);
  if (list.length > 0) return list;
  return singleId ? [singleId] : [];
}

export function pickRandomBgmId(
  ids?: string[],
  singleId?: string,
  fallback?: string,
  rng: () => number = Math.random
): string | undefined {
  const pool = getBgmIdList(ids, singleId);
  if (pool.length === 0) return fallback;
  if (pool.length === 1) return pool[0];
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx];
}

export function resolveBgmSelection(
  idOrPlaylist: string | undefined,
  customPlaylists?: CustomBgmPlaylist[],
  fallback?: string,
  rng: () => number = Math.random
): string | undefined {
  if (!idOrPlaylist) return fallback;
  if (idOrPlaylist.startsWith(PLAYLIST_PREFIX)) {
    const playlistId = idOrPlaylist.slice(PLAYLIST_PREFIX.length);
    const playlist = customPlaylists?.find((p) => p.id === playlistId);
    if (!playlist || playlist.trackIds.length === 0) return fallback;
    return pickRandomBgmId(playlist.trackIds, undefined, fallback, rng);
  }
  return idOrPlaylist;
}

function isAudioAsset(a: MediaAsset): boolean {
  return a.kind === 'audio' || a.kind === 'sfx' || a.kind === 'music';
}

export const AUDIO_SETTINGS_STORAGE_KEY = 'voyagescript_audio_settings_v1';

export interface AudioSettings {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  musicVolume: 0.5,
  sfxVolume: 0.5,
  musicMuted: false,
  sfxMuted: false,
};

function clampVolume(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

function loadSavedAudioSettings(): AudioSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const raw = localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_AUDIO_SETTINGS };
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_AUDIO_SETTINGS.muted,
      musicVolume: clampVolume(parsed.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
      sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
      musicMuted: typeof parsed.musicMuted === 'boolean' ? parsed.musicMuted : DEFAULT_AUDIO_SETTINGS.musicMuted,
      sfxMuted: typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : DEFAULT_AUDIO_SETTINGS.sfxMuted,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

function saveAudioSettings(settings: AudioSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota/security errors
  }
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private musicVolume: number;
  private sfxVolume: number;
  private musicMuted: boolean;
  private sfxMuted: boolean;
  private currentBgmId: string | null = null;
  private currentResolvedId: string | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmInterval: number | null = null;
  private overrides: Record<string, string> = {};
  private preloadedAudio = new Map<string, HTMLAudioElement>();
  private currentAudioAssetId: string | null = null;

  private touchPreloadedAudio(id: string) {
    const el = this.preloadedAudio.get(id);
    if (!el) return;
    this.preloadedAudio.delete(id);
    this.preloadedAudio.set(id, el);
  }

  private storePreloadedAudio(id: string, el: HTMLAudioElement) {
    this.preloadedAudio.delete(id);
    this.preloadedAudio.set(id, el);
    this.trimPreloadedAudio();
  }

  private trimPreloadedAudio() {
    if (this.preloadedAudio.size <= MAX_PRELOADED_AUDIO) return;
    for (const key of [...this.preloadedAudio.keys()]) {
      if (this.preloadedAudio.size <= MAX_PRELOADED_AUDIO) break;
      // Never evict the track that is currently looping as BGM.
      if (key === this.currentAudioAssetId) continue;
      const el = this.preloadedAudio.get(key);
      this.preloadedAudio.delete(key);
      try {
        el?.pause();
        el?.removeAttribute('src');
        el?.load();
      } catch {
        // ignore teardown errors in restricted environments
      }
    }
  }

  private waitForAudioReady(el: HTMLAudioElement): Promise<void> {
    if (typeof Audio === 'undefined') return Promise.resolve();
    if (el.readyState >= 3) return Promise.resolve();
    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        el.removeEventListener('canplaythrough', finish);
        el.removeEventListener('loadeddata', finish);
        el.removeEventListener('error', finish);
        globalThis.clearTimeout(timer);
        resolve();
      };
      const timer = globalThis.setTimeout(finish, 1800);
      el.addEventListener('canplaythrough', finish);
      el.addEventListener('loadeddata', finish);
      el.addEventListener('error', finish);
    });
  }

  constructor() {
    const saved = loadSavedAudioSettings();
    this.muted = saved.muted;
    this.musicVolume = saved.musicVolume;
    this.sfxVolume = saved.sfxVolume;
    this.musicMuted = saved.musicMuted;
    this.sfxMuted = saved.sfxMuted;
  }

  private persistSettings(): void {
    saveAudioSettings(this.getSettings());
  }

  private syncBgmAudio(): void {
    if (this.bgmAudio) {
      this.bgmAudio.volume = Math.max(0, Math.min(1, this.musicVolume * 0.65));
      this.bgmAudio.muted = this.muted || this.musicMuted || this.musicVolume <= 0;
    }
  }

  public getSettings(): AudioSettings {
    return {
      muted: this.muted,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      musicMuted: this.musicMuted,
      sfxMuted: this.sfxMuted,
    };
  }

  public reloadSettingsFromStorage(): AudioSettings {
    const saved = loadSavedAudioSettings();
    this.muted = saved.muted;
    this.musicVolume = saved.musicVolume;
    this.sfxVolume = saved.sfxVolume;
    this.musicMuted = saved.musicMuted;
    this.sfxMuted = saved.sfxMuted;
    this.syncBgmAudio();
    return this.getSettings();
  }

  public resetSettings(): AudioSettings {
    this.muted = DEFAULT_AUDIO_SETTINGS.muted;
    this.musicVolume = DEFAULT_AUDIO_SETTINGS.musicVolume;
    this.sfxVolume = DEFAULT_AUDIO_SETTINGS.sfxVolume;
    this.musicMuted = DEFAULT_AUDIO_SETTINGS.musicMuted;
    this.sfxMuted = DEFAULT_AUDIO_SETTINGS.sfxMuted;
    this.syncBgmAudio();
    this.persistSettings();
    return this.getSettings();
  }

  /**
   * Synchronous warm-up used at boot. Prefer `preloadAudioAssets` when the
   * caller needs to know when decoding actually finished.
   */
  public preloadMediaPool(mediaPool: MediaAsset[] = []): void {
    if (typeof Audio === 'undefined') return;
    for (const asset of mediaPool) {
      if (!isAudioAsset(asset) || !asset.dataUrl) continue;
      const existing = this.preloadedAudio.get(asset.id);
      if (existing && existing.src === asset.dataUrl) {
        this.touchPreloadedAudio(asset.id);
        continue;
      }
      try {
        const el = new Audio(asset.dataUrl);
        el.preload = 'auto';
        this.storePreloadedAudio(asset.id, el);
        el.load();
      } catch {
        // ignore audio preload errors in restricted environments
      }
    }
  }

  /** Decode a specific set of audio assets, resolving when all are ready (or failed). */
  public preloadAudioAssets(assets: MediaAsset[] = []): Promise<void> {
    if (typeof Audio === 'undefined') return Promise.resolve();
    const waits: Array<Promise<void>> = [];
    for (const asset of assets) {
      if (!isAudioAsset(asset) || !asset.dataUrl) continue;
      let el = this.preloadedAudio.get(asset.id);
      if (!el || el.src !== asset.dataUrl) {
        try {
          el = new Audio(asset.dataUrl);
          el.preload = 'auto';
          this.storePreloadedAudio(asset.id, el);
          el.load();
        } catch {
          continue;
        }
      } else {
        this.touchPreloadedAudio(asset.id);
      }
      waits.push(this.waitForAudioReady(el));
    }
    return Promise.all(waits).then(() => undefined);
  }

  public setOverrides(overrides?: Record<string, string>) {
    this.overrides = overrides ? { ...overrides } : {};
  }

  private resolveId(id: string | undefined): string | undefined {
    if (!id) return undefined;
    return this.overrides[id] || id;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    this.syncBgmAudio();
    this.persistSettings();
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setMusicVolume(v: number) {
    this.musicVolume = clampVolume(v, this.musicVolume);
    this.syncBgmAudio();
    this.persistSettings();
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setSfxVolume(v: number) {
    this.sfxVolume = clampVolume(v, this.sfxVolume);
    this.persistSettings();
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMusicMuted(m: boolean) {
    this.musicMuted = m;
    this.syncBgmAudio();
    this.persistSettings();
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public setSfxMuted(m: boolean) {
    this.sfxMuted = m;
    this.persistSettings();
  }

  public getVolume(): number {
    return this.musicVolume;
  }

  public setVolume(v: number) {
    const clamped = clampVolume(v, 0.5);
    this.musicVolume = clamped;
    this.sfxVolume = clamped;
    this.syncBgmAudio();
    this.persistSettings();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.22,
    delay = 0,
    slideToFreq?: number,
    channel: 'music' | 'sfx' = 'sfx'
  ) {
    const channelMuted = channel === 'music' ? this.musicMuted : this.sfxMuted;
    const channelVolume = channel === 'music' ? this.musicVolume : this.sfxVolume;
    if (this.muted || channelMuted || channelVolume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), start + duration);
    }

    const vol = Math.max(0.001, gainVal * channelVolume);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playSound(soundId: string | undefined, mediaPool: MediaAsset[] = [], volume = 1) {
    const resolvedId = this.resolveId(soundId);
    if (!resolvedId || this.muted || this.sfxMuted || this.sfxVolume <= 0) return;

    // 1. Check custom uploaded audio in Media Pool
    const asset = mediaPool.find(
      (a) => isAudioAsset(a) && (a.id === resolvedId || a.name.toLowerCase() === resolvedId.toLowerCase())
    );
    if (asset) {
      try {
        const audio = new Audio(asset.dataUrl);
        audio.volume = Math.max(0, Math.min(1, this.sfxVolume * volume));
        audio.play().catch(() => {});
      } catch {
        // ignore playback errors
      }
      return;
    }

    // 2. Built-in Web Audio starter SFX
    const v = 0.25 * volume;
    switch (resolvedId) {
      case 'sfx_sword':
        this.playTone(520, 0.09, 'triangle', v * 0.95, 0, 150);
        this.playTone(980, 0.08, 'sine', v * 0.5, 0.02, 340);
        break;
      case 'sfx_hit':
        this.playTone(220, 0.11, 'sawtooth', v, 0, 75);
        this.playTone(140, 0.09, 'square', v * 0.7, 0.02, 55);
        break;
      case 'sfx_magic':
        this.playTone(523, 0.14, 'sine', v, 0, 784);
        this.playTone(784, 0.18, 'triangle', v * 0.8, 0.07, 1046);
        break;
      case 'sfx_heal':
        this.playTone(440, 0.14, 'sine', v, 0);
        this.playTone(554, 0.14, 'sine', v, 0.08);
        this.playTone(659, 0.22, 'sine', v, 0.16);
        break;
      case 'sfx_coin':
        this.playTone(988, 0.08, 'sine', v, 0);
        this.playTone(1319, 0.18, 'sine', v, 0.06);
        break;
      case 'sfx_dice':
        this.playTone(320, 0.04, 'triangle', v * 0.8, 0, 180);
        this.playTone(410, 0.04, 'triangle', v * 0.8, 0.06, 210);
        this.playTone(360, 0.05, 'triangle', v * 0.8, 0.12, 240);
        break;
      case 'sfx_chest':
        this.playTone(523, 0.1, 'triangle', v, 0);
        this.playTone(659, 0.1, 'triangle', v, 0.09);
        this.playTone(784, 0.12, 'triangle', v, 0.18);
        this.playTone(1046, 0.26, 'sine', v * 1.1, 0.28);
        break;
      case 'sfx_door':
        this.playTone(260, 0.08, 'square', v * 0.7, 0);
        this.playTone(392, 0.16, 'triangle', v, 0.08);
        break;
      case 'sfx_trap':
        this.playTone(150, 0.18, 'sawtooth', v, 0, 65);
        this.playTone(110, 0.2, 'sawtooth', v * 0.8, 0.08, 50);
        break;
      case 'sfx_victory':
        this.playTone(523, 0.12, 'triangle', v, 0);
        this.playTone(659, 0.12, 'triangle', v, 0.11);
        this.playTone(784, 0.12, 'triangle', v, 0.22);
        this.playTone(1046, 0.38, 'triangle', v * 1.1, 0.34);
        break;
      case 'sfx_ambush':
        this.playTone(330, 0.1, 'sawtooth', v, 0, 440);
        this.playTone(466, 0.18, 'sawtooth', v, 0.09, 220);
        break;
      case 'sfx_blip': {
        const jitter = 0.96 + Math.random() * 0.08;
        this.playTone(440 * jitter, 0.042, 'triangle', v * 0.48, 0, 490 * jitter);
        break;
      }
      case 'sfx_blip_high': {
        const jitter = 0.96 + Math.random() * 0.08;
        this.playTone(680 * jitter, 0.038, 'triangle', v * 0.45, 0, 740 * jitter);
        break;
      }
      case 'sfx_blip_low': {
        const jitter = 0.96 + Math.random() * 0.08;
        this.playTone(230 * jitter, 0.052, 'triangle', v * 0.52, 0, 200 * jitter);
        break;
      }
      default:
        break;
    }
  }

  public startBgm(bgmId: string | undefined, mediaPool: MediaAsset[] = []) {
    const nextId = bgmId || null;
    const resolvedId = this.resolveId(nextId ?? undefined) ?? null;
    if (nextId === this.currentBgmId && resolvedId === this.currentResolvedId) return;
    this.stopBgm();
    if (!resolvedId) return;
    this.currentBgmId = nextId;
    this.currentResolvedId = resolvedId;

    // Custom uploaded audio loop
    const asset = mediaPool.find(
      (a) => isAudioAsset(a) && (a.id === resolvedId || a.name.toLowerCase() === resolvedId.toLowerCase())
    );
    if (asset) {
      try {
        let audio = this.preloadedAudio.get(asset.id);
        if (!audio || audio.src !== asset.dataUrl) {
          audio = new Audio(asset.dataUrl);
          audio.preload = 'auto';
          this.storePreloadedAudio(asset.id, audio);
        } else {
          this.touchPreloadedAudio(asset.id);
        }
        this.currentAudioAssetId = asset.id;
        audio.currentTime = 0;
        audio.loop = true;
        audio.volume = Math.max(0, Math.min(1, this.musicVolume * 0.65));
        audio.muted = this.muted || this.musicMuted || this.musicVolume <= 0;
        audio.play().catch(() => {
          const retry = () => {
            if (this.bgmAudio === audio && !this.muted && !this.musicMuted && this.musicVolume > 0) {
              audio.play().catch(() => {});
            }
            window.removeEventListener('pointerdown', retry);
            window.removeEventListener('keydown', retry);
          };
          window.addEventListener('pointerdown', retry, { once: true });
          window.addEventListener('keydown', retry, { once: true });
        });
        this.bgmAudio = audio;
      } catch {
        // ignore
      }
      return;
    }

    // Built-in starter synth BGM loops
    const patterns: Record<string, { notes: number[]; stepMs: number; wave: OscillatorType; dur: number }> = {
      bgm_dungeon: { notes: [146.8, 174.6, 220, 164.8, 130.8, 164.8, 196, 146.8], stepMs: 480, wave: 'sine', dur: 0.42 },
      bgm_battle: { notes: [220, 261.6, 329.6, 293.7, 220, 349.2, 329.6, 261.6], stepMs: 240, wave: 'triangle', dur: 0.2 },
      bgm_advantage: { notes: [261.6, 329.6, 392, 523.3, 392, 440, 523.3, 587.3], stepMs: 210, wave: 'triangle', dur: 0.18 },
      bgm_disadvantage: { notes: [146.8, 155.6, 138.6, 130.8, 146.8, 174.6, 138.6, 123.5], stepMs: 230, wave: 'sawtooth', dur: 0.18 },
      bgm_boss: { notes: [196, 293.7, 233.1, 349.2, 220, 329.6, 261.6, 392], stepMs: 175, wave: 'sawtooth', dur: 0.16 },
      bgm_town: { notes: [261.6, 329.6, 392, 329.6, 293.7, 349.2, 440, 392], stepMs: 420, wave: 'sine', dur: 0.36 },
    };

    const pat = patterns[resolvedId];
    if (!pat) return;
    let idx = 0;
    const step = () => {
      if (!this.muted && !this.musicMuted && this.musicVolume > 0) {
        this.playTone(pat.notes[idx % pat.notes.length], pat.dur, pat.wave, 0.08, 0, undefined, 'music');
      }
      idx++;
    };
    step();
    this.bgmInterval = window.setInterval(step, pat.stepMs);
  }

  public stopBgm() {
    this.currentBgmId = null;
    this.currentResolvedId = null;
    this.currentAudioAssetId = null;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.src = '';
      this.bgmAudio = null;
    }
    if (this.bgmInterval !== null) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

export const audioEngine = new AudioEngine();
