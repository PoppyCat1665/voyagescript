import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUDIO_SETTINGS_STORAGE_KEY,
  audioEngine,
  DEFAULT_AUDIO_SETTINGS,
} from '../audioEngine';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('AudioEngine music & SFX settings persistence', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    audioEngine.resetSettings();
  });

  it('starts with default settings and saves updates to localStorage', () => {
    expect(audioEngine.getSettings()).toEqual(DEFAULT_AUDIO_SETTINGS);

    audioEngine.setMusicVolume(0.8);
    audioEngine.setSfxVolume(0.25);
    audioEngine.setMusicMuted(true);

    expect(audioEngine.getMusicVolume()).toBe(0.8);
    expect(audioEngine.getSfxVolume()).toBe(0.25);
    expect(audioEngine.isMusicMuted()).toBe(true);
    expect(audioEngine.isSfxMuted()).toBe(false);

    const raw = globalThis.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toEqual({
      muted: false,
      musicVolume: 0.8,
      sfxVolume: 0.25,
      musicMuted: true,
      sfxMuted: false,
    });
  });

  it('clamps volumes to [0, 1] and restores persisted settings from localStorage', () => {
    audioEngine.setMusicVolume(1.7);
    audioEngine.setSfxVolume(-0.4);
    audioEngine.setSfxMuted(true);
    audioEngine.setMuted(true);

    expect(audioEngine.getMusicVolume()).toBe(1);
    expect(audioEngine.getSfxVolume()).toBe(0);

    // Mutate in-memory state differently, then reload from localStorage
    const savedRaw = globalThis.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY)!;
    audioEngine.resetSettings();
    globalThis.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, savedRaw);

    const reloaded = audioEngine.reloadSettingsFromStorage();
    expect(reloaded).toEqual({
      muted: true,
      musicVolume: 1,
      sfxVolume: 0,
      musicMuted: false,
      sfxMuted: true,
    });
  });

  it('safely handles malformed or out-of-range localStorage data', () => {
    globalThis.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, '{not-json');
    expect(audioEngine.reloadSettingsFromStorage()).toEqual(DEFAULT_AUDIO_SETTINGS);

    globalThis.localStorage.setItem(
      AUDIO_SETTINGS_STORAGE_KEY,
      JSON.stringify({ musicVolume: 5, sfxVolume: -2, muted: 'yes', musicMuted: true })
    );
    expect(audioEngine.reloadSettingsFromStorage()).toEqual({
      muted: false,
      musicVolume: 1,
      sfxVolume: 0,
      musicMuted: true,
      sfxMuted: false,
    });
  });
});
