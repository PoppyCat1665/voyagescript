import type { CombatIntroPreset } from '../types/scenario';

export const COMBAT_INTRO_STORAGE_KEY = 'voyagescript_combat_intro_preset_v1';
export const DEFAULT_COMBAT_INTRO_PRESET: CombatIntroPreset = 'slash';

export function isValidCombatIntroPreset(value: unknown): value is CombatIntroPreset {
  return value === 'slash' || value === 'classic' || value === 'instant';
}

export function getSavedCombatIntroPreset(fallback: CombatIntroPreset = DEFAULT_COMBAT_INTRO_PRESET): CombatIntroPreset {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(COMBAT_INTRO_STORAGE_KEY);
    if (isValidCombatIntroPreset(raw)) return raw;
    return fallback;
  } catch {
    return fallback;
  }
}

export function setSavedCombatIntroPreset(preset: CombatIntroPreset): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COMBAT_INTRO_STORAGE_KEY, preset);
  } catch {
    // ignore storage quota/security errors
  }
}

export function resetCombatIntroPreset(): CombatIntroPreset {
  setSavedCombatIntroPreset(DEFAULT_COMBAT_INTRO_PRESET);
  return DEFAULT_COMBAT_INTRO_PRESET;
}

/**
 * Picks a random diagonal slash angle in [20°, 65°] or [115°, 160°],
 * avoiding near-horizontal (0°/180°) and near-vertical (90°) cuts.
 */
export function pickRandomSlashAngle(rng: () => number = Math.random): number {
  const bandChoice = rng();
  const offset = rng();
  if (bandChoice < 0.5) {
    return 20 + offset * 45; // [20, 65]
  }
  return 115 + offset * 45; // [115, 160]
}

export interface Point2D {
  x: number;
  y: number;
}

export interface DiagonalSplitGeometry {
  angleDeg: number;
  center: Point2D;
  halfAPoints: Point2D[];
  halfBPoints: Point2D[];
  halfAPolygon: string;
  halfBPolygon: string;
  /** Unit normal perpendicular to the cut line (direction Half A slides) */
  normalX: number;
  normalY: number;
}

function clipPolygonHalfPlane(
  poly: Point2D[],
  nx: number,
  ny: number,
  side: 1 | -1,
  center: Point2D = { x: 50, y: 50 }
): Point2D[] {
  const out: Point2D[] = [];
  const eps = 1e-6;
  const dist = (p: Point2D) => ((p.x - center.x) * nx + (p.y - center.y) * ny) * side;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dist(a);
    const db = dist(b);
    const aIn = da >= -eps;
    const bIn = db >= -eps;

    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    } else if (!aIn && bIn) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(b);
    }
  }
  return out;
}

function formatPolygonCss(points: Point2D[]): string {
  const coords = points.map((p) => `${Number(p.x.toFixed(4))}% ${Number(p.y.toFixed(4))}%`);
  return `polygon(${coords.join(', ')})`;
}

/**
 * Splits the [0, 100]% x [0, 100]% viewport along a line passing strictly
 * through `center` (default (50%, 50%)) at `angleDeg`.
 */
export function computeDiagonalSplitPolygons(
  angleDeg: number,
  center: Point2D = { x: 50, y: 50 }
): DiagonalSplitGeometry {
  const rad = (angleDeg * Math.PI) / 180;
  // Line direction u = (cos(rad), sin(rad)); unit normal n = (-sin(rad), cos(rad))
  const normalX = -Math.sin(rad);
  const normalY = Math.cos(rad);
  const box: Point2D[] = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];

  const clampedCenter: Point2D = {
    x: Math.max(5, Math.min(95, center.x)),
    y: Math.max(5, Math.min(95, center.y)),
  };

  const halfAPoints = clipPolygonHalfPlane(box, normalX, normalY, 1, clampedCenter);
  const halfBPoints = clipPolygonHalfPlane(box, normalX, normalY, -1, clampedCenter);

  return {
    angleDeg,
    center: clampedCenter,
    halfAPoints,
    halfBPoints,
    halfAPolygon: formatPolygonCss(halfAPoints),
    halfBPolygon: formatPolygonCss(halfBPoints),
    normalX,
    normalY,
  };
}

/**
 * Computes a point's viewport percentage after Phase 1 zoom around `focusPct`.
 */
export function computeZoomedPointPct(
  tilePos: Point2D,
  camX: number,
  camY: number,
  tilePx: number,
  viewportW: number,
  viewportH: number,
  focusPct: { xPct: number; yPct: number },
  zoomScale = 1.14
): Point2D {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const rawX = ((camX + (tilePos.x + 0.5) * tilePx) / safeW) * 100;
  const rawY = ((camY + (tilePos.y + 0.5) * tilePx) / safeH) * 100;
  const x = focusPct.xPct + (rawX - focusPct.xPct) * zoomScale;
  const y = focusPct.yPct + (rawY - focusPct.yPct) * zoomScale;
  return {
    x: Math.max(10, Math.min(90, x)),
    y: Math.max(10, Math.min(90, y)),
  };
}

/**
 * Computes the focal point percentage (clamped to [15, 85]%) for the
 * Phase 1 camera zoom-in toward the player & engaging enemy clash.
 */
export function computeFocusPointPct(
  heroPos: Point2D,
  enemyPos: Point2D | null,
  camX: number,
  camY: number,
  tilePx: number,
  viewportW: number,
  viewportH: number
): { xPct: number; yPct: number } {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const targetTileX = enemyPos ? (heroPos.x + enemyPos.x) / 2 : heroPos.x;
  const targetTileY = enemyPos ? (heroPos.y + enemyPos.y) / 2 : heroPos.y;
  const screenX = camX + (targetTileX + 0.5) * tilePx;
  const screenY = camY + (targetTileY + 0.5) * tilePx;
  const xPct = Math.max(15, Math.min(85, (screenX / safeW) * 100));
  const yPct = Math.max(15, Math.min(85, (screenY / safeH) * 100));
  return { xPct, yPct };
}
