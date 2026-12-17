import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_VIDEO_SETTINGS,
  VIDEO_SETTINGS_STORAGE_KEY,
  computeCombatMotionBlurPx,
  getSavedVideoSettings,
  resetVideoSettings,
  setSavedVideoSettings,
} from '../videoSettings';

describe('videoSettings', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defaults to motion blur enabled', () => {
    expect(DEFAULT_VIDEO_SETTINGS).toEqual({ enabled: true });
    expect(getSavedVideoSettings()).toEqual({ enabled: true });
  });

  it('persists, migrates legacy format, and resets video settings in localStorage', () => {
    setSavedVideoSettings({ enabled: false });
    expect(JSON.parse(store.get(VIDEO_SETTINGS_STORAGE_KEY)!)).toEqual({ enabled: false });
    expect(getSavedVideoSettings()).toEqual({ enabled: false });

    store.set(VIDEO_SETTINGS_STORAGE_KEY, JSON.stringify({ intensity: 0, gameplay: true, ui: true }));
    expect(getSavedVideoSettings()).toEqual({ enabled: false });

    expect(resetVideoSettings()).toEqual(DEFAULT_VIDEO_SETTINGS);
    expect(getSavedVideoSettings()).toEqual({ enabled: true });
  });

  it('computes combat motion blur px only when enabled', () => {
    expect(computeCombatMotionBlurPx(false)).toBe(0);
    expect(computeCombatMotionBlurPx(true)).toBeGreaterThan(0);
  });
});
