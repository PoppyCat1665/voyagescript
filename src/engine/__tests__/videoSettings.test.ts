import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_VIDEO_SETTINGS,
  VIDEO_SETTINGS_STORAGE_KEY,
  clampMotionBlurIntensity,
  computeDirectionalBlur,
  computeUiMotionBlurPx,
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

  it('uses 40% intensity with gameplay & ui enabled by default', () => {
    expect(DEFAULT_VIDEO_SETTINGS).toEqual({
      intensity: 40,
      gameplay: true,
      ui: true,
    });
    expect(getSavedVideoSettings()).toEqual(DEFAULT_VIDEO_SETTINGS);
  });

  it('clamps motion blur intensity between 0 and 100', () => {
    expect(clampMotionBlurIntensity(-20)).toBe(0);
    expect(clampMotionBlurIntensity(150)).toBe(100);
    expect(clampMotionBlurIntensity(42.6)).toBe(43);
    expect(clampMotionBlurIntensity(Number.NaN)).toBe(40);
  });

  it('persists and resets video settings in localStorage', () => {
    setSavedVideoSettings({ intensity: 75, gameplay: true, ui: false });
    expect(JSON.parse(store.get(VIDEO_SETTINGS_STORAGE_KEY)!)).toEqual({
      intensity: 75,
      gameplay: true,
      ui: false,
    });
    expect(getSavedVideoSettings()).toEqual({
      intensity: 75,
      gameplay: true,
      ui: false,
    });

    expect(resetVideoSettings()).toEqual(DEFAULT_VIDEO_SETTINGS);
    expect(getSavedVideoSettings()).toEqual(DEFAULT_VIDEO_SETTINGS);
  });

  it('computes directional blur only when moving and intensity > 0', () => {
    expect(computeDirectionalBlur(0, 0, 40)).toEqual({ blurX: 0, blurY: 0, isActive: false });
    expect(computeDirectionalBlur(4.8, 0, 0)).toEqual({ blurX: 0, blurY: 0, isActive: false });

    const horiz = computeDirectionalBlur(4.8, 0, 40);
    expect(horiz.isActive).toBe(true);
    expect(horiz.blurX).toBeGreaterThan(1);
    expect(horiz.blurY).toBe(0);

    const vert = computeDirectionalBlur(0, -4.8, 100);
    expect(vert.isActive).toBe(true);
    expect(vert.blurX).toBe(0);
    expect(vert.blurY).toBeCloseTo(4.5, 1);
  });

  it('computes UI motion blur px proportional to intensity', () => {
    expect(computeUiMotionBlurPx(0)).toBe(0);
    expect(computeUiMotionBlurPx(40)).toBeCloseTo(1.4, 2);
    expect(computeUiMotionBlurPx(100)).toBeCloseTo(3.5, 2);
  });
});
