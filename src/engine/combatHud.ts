export type CombatHudStyle = 'radial' | 'legacy';

export const COMBAT_HUD_STYLE_STORAGE_KEY = 'voyagescript_combat_hud_style_v1';
export const DEFAULT_COMBAT_HUD_STYLE: CombatHudStyle = 'radial';

export function isValidCombatHudStyle(value: unknown): value is CombatHudStyle {
  return value === 'radial' || value === 'legacy';
}

export function getSavedCombatHudStyle(fallback: CombatHudStyle = DEFAULT_COMBAT_HUD_STYLE): CombatHudStyle {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(COMBAT_HUD_STYLE_STORAGE_KEY);
    if (isValidCombatHudStyle(raw)) return raw;
    return fallback;
  } catch {
    return fallback;
  }
}

export function setSavedCombatHudStyle(style: CombatHudStyle): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COMBAT_HUD_STYLE_STORAGE_KEY, style);
  } catch {
    // ignore storage quota/security errors
  }
}

export function resetCombatHudStyle(): CombatHudStyle {
  setSavedCombatHudStyle(DEFAULT_COMBAT_HUD_STYLE);
  return DEFAULT_COMBAT_HUD_STYLE;
}

/**
 * Computes the dynamic SP number color:
 * - Neutral grey (#8e96a4) at 0
 * - Positive SP (+): smoothly interpolates from grey (#8e96a4) toward vivid blue (#38bdf8) scaled by maxSp
 * - Negative SP (-): smoothly interpolates from grey (#8e96a4) toward crimson red (#ef4444) scaled by minSp
 */
export function getSpDynamicColor(currentSp: number, maxSp: number, minSp = -45): string {
  if (!Number.isFinite(currentSp) || currentSp === 0) {
    return '#8e96a4';
  }
  const baseR = 142;
  const baseG = 150;
  const baseB = 164;
  if (currentSp > 0) {
    const safeMax = Math.max(1, Number.isFinite(maxSp) ? maxSp : 100);
    const t = Math.max(0, Math.min(1, currentSp / safeMax));
    const r = Math.round(baseR + (56 - baseR) * t);
    const g = Math.round(baseG + (189 - baseG) * t);
    const b = Math.round(baseB + (248 - baseB) * t);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const minScale = Number.isFinite(minSp) && minSp < 0 ? Math.abs(minSp) : Math.max(1, Math.abs(maxSp));
  const t = Math.max(0, Math.min(1, Math.abs(currentSp) / minScale));
  const r = Math.round(baseR + (239 - baseR) * t);
  const g = Math.round(baseG + (68 - baseG) * t);
  const b = Math.round(baseB + (68 - baseB) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Computes SVG stroke-dashoffset for a clockwise-draining ring or top-to-bottom arc.
 * At ratio = 1, offset = 0 (full); at ratio = 0, offset = totalLength (empty).
 */
export function computeRadialDashOffset(current: number, max: number, totalLength: number): number {
  const safeMax = Math.max(1, Number.isFinite(max) ? max : 1);
  const ratio = Math.max(0, Math.min(1, (Number.isFinite(current) ? current : 0) / safeMax));
  return totalLength * (1 - ratio);
}

/**
 * Helper to build an SVG circular arc path between two angles (in degrees, 0° = 3 o'clock, CW positive).
 */
export function describeSvgArc(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number,
  sweepFlag: 0 | 1
): string {
  const startRad = (startAngleDeg * Math.PI) / 180;
  const endRad = (endAngleDeg * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const delta = Math.abs(endAngleDeg - startAngleDeg);
  const largeArc = delta > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} ${sweepFlag} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
