export interface VideoMotionBlurSettings {
  intensity: number; // 0..100
  gameplay: boolean;
  ui: boolean;
}

export const VIDEO_SETTINGS_STORAGE_KEY = 'voyagescript_video_settings_v1';

export const DEFAULT_VIDEO_SETTINGS: VideoMotionBlurSettings = {
  intensity: 40,
  gameplay: true,
  ui: true,
};

export function clampMotionBlurIntensity(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_VIDEO_SETTINGS.intensity;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function getSavedVideoSettings(
  fallback: VideoMotionBlurSettings = DEFAULT_VIDEO_SETTINGS
): VideoMotionBlurSettings {
  if (typeof localStorage === 'undefined') return { ...fallback };
  try {
    const raw = localStorage.getItem(VIDEO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw) as Partial<VideoMotionBlurSettings> | null;
    if (!parsed || typeof parsed !== 'object') return { ...fallback };
    return {
      intensity:
        parsed.intensity !== undefined
          ? clampMotionBlurIntensity(parsed.intensity)
          : fallback.intensity,
      gameplay: typeof parsed.gameplay === 'boolean' ? parsed.gameplay : fallback.gameplay,
      ui: typeof parsed.ui === 'boolean' ? parsed.ui : fallback.ui,
    };
  } catch {
    return { ...fallback };
  }
}

export function setSavedVideoSettings(settings: VideoMotionBlurSettings): VideoMotionBlurSettings {
  const normalized: VideoMotionBlurSettings = {
    intensity: clampMotionBlurIntensity(settings.intensity),
    gameplay: Boolean(settings.gameplay),
    ui: Boolean(settings.ui),
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(VIDEO_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage quota/security errors
    }
  }
  return normalized;
}

export function resetVideoSettings(): VideoMotionBlurSettings {
  return setSavedVideoSettings(DEFAULT_VIDEO_SETTINGS);
}

export interface DirectionalBlurResult {
  blurX: number;
  blurY: number;
  isActive: boolean;
}

/**
 * Computes directional Gaussian blur radii (stdDeviation X/Y) from world-space velocity
 * (tiles/sec) and user motion blur intensity (0..100).
 */
export function computeDirectionalBlur(
  vx: number,
  vy: number,
  intensityPct: number,
  maxBlurPx = 4.5
): DirectionalBlurResult {
  const pct = clampMotionBlurIntensity(intensityPct);
  if (pct <= 0) {
    return { blurX: 0, blurY: 0, isActive: false };
  }
  const speed = Math.hypot(vx, vy);
  if (!Number.isFinite(speed) || speed < 0.15) {
    return { blurX: 0, blurY: 0, isActive: false };
  }
  // Normal walking speed is ~4.8 tiles/sec
  const speedFactor = Math.min(1.25, speed / 4.8);
  const strength = (pct / 100) * maxBlurPx * speedFactor;
  const blurX = Number(((Math.abs(vx) / speed) * strength).toFixed(2));
  const blurY = Number(((Math.abs(vy) / speed) * strength).toFixed(2));
  return {
    blurX,
    blurY,
    isActive: blurX >= 0.05 || blurY >= 0.05,
  };
}

/**
 * Computes peak UI transition blur radius in px (0..3.5px) from intensity (0..100).
 */
export function computeUiMotionBlurPx(intensityPct: number, maxBlurPx = 3.5): number {
  const pct = clampMotionBlurIntensity(intensityPct);
  if (pct <= 0) return 0;
  return Number(((pct / 100) * maxBlurPx).toFixed(2));
}
