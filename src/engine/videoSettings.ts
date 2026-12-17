export interface VideoMotionBlurSettings {
  enabled: boolean;
}

export const VIDEO_SETTINGS_STORAGE_KEY = 'voyagescript_video_settings_v1';

export const DEFAULT_VIDEO_SETTINGS: VideoMotionBlurSettings = {
  enabled: true,
};

export const COMBAT_MOTION_BLUR_INTENSITY = 40;

export function getSavedVideoSettings(
  fallback: VideoMotionBlurSettings = DEFAULT_VIDEO_SETTINGS
): VideoMotionBlurSettings {
  if (typeof localStorage === 'undefined') return { ...fallback };
  try {
    const raw = localStorage.getItem(VIDEO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw) as Partial<VideoMotionBlurSettings> & { intensity?: number } | null;
    if (!parsed || typeof parsed !== 'object') return { ...fallback };
    if (typeof parsed.enabled === 'boolean') {
      return { enabled: parsed.enabled };
    }
    if (typeof parsed.intensity === 'number') {
      return { enabled: parsed.intensity > 0 };
    }
    return { ...fallback };
  } catch {
    return { ...fallback };
  }
}

export function setSavedVideoSettings(settings: VideoMotionBlurSettings): VideoMotionBlurSettings {
  const normalized: VideoMotionBlurSettings = {
    enabled: Boolean(settings.enabled),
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

/**
 * Computes peak combat motion blur radius in px.
 */
export function computeCombatMotionBlurPx(enabled: boolean, maxBlurPx = 1.6): number {
  return enabled ? maxBlurPx : 0;
}
