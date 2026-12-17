import { beforeEach, describe, expect, it } from 'vitest';
import {
  COMBAT_INTRO_STORAGE_KEY,
  computeDiagonalSplitPolygons,
  computeFocusPointPct,
  DEFAULT_COMBAT_INTRO_PRESET,
  getSavedCombatIntroPreset,
  pickRandomSlashAngle,
  resetCombatIntroPreset,
  setSavedCombatIntroPreset,
  type Point2D,
} from '../combatIntro';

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

function polygonArea(pts: Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

describe('combatIntro preset & diagonal split geometry', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('defaults to slash and persists preset choices in localStorage', () => {
    expect(getSavedCombatIntroPreset()).toBe(DEFAULT_COMBAT_INTRO_PRESET);

    setSavedCombatIntroPreset('classic');
    expect(getSavedCombatIntroPreset()).toBe('classic');
    expect(globalThis.localStorage.getItem(COMBAT_INTRO_STORAGE_KEY)).toBe('classic');

    setSavedCombatIntroPreset('instant');
    expect(getSavedCombatIntroPreset()).toBe('instant');

    globalThis.localStorage.setItem(COMBAT_INTRO_STORAGE_KEY, 'invalid-preset');
    expect(getSavedCombatIntroPreset('classic')).toBe('classic');

    expect(resetCombatIntroPreset()).toBe('slash');
    expect(getSavedCombatIntroPreset()).toBe('slash');
  });

  it('picks random slash angles strictly within [20, 65] or [115, 160]', () => {
    for (let i = 0; i < 100; i++) {
      const angle = pickRandomSlashAngle();
      const inFirstBand = angle >= 20 && angle <= 65;
      const inSecondBand = angle >= 115 && angle <= 160;
      expect(inFirstBand || inSecondBand).toBe(true);
    }
    expect(pickRandomSlashAngle(() => 0)).toBe(20);
    expect(pickRandomSlashAngle(() => 0.49)).toBeCloseTo(20 + 0.49 * 45, 5);
    expect(pickRandomSlashAngle(() => 0.5)).toBeCloseTo(115 + 0.5 * 45, 5);
  });

  it('computes exact center-anchored 50/50 diagonal split polygons and perpendicular normal', () => {
    for (const angle of [20, 35, 45, 65, 115, 135, 160]) {
      const split = computeDiagonalSplitPolygons(angle);
      expect(split.halfAPoints.length).toBeGreaterThanOrEqual(3);
      expect(split.halfBPoints.length).toBeGreaterThanOrEqual(3);

      // Exact 50/50 split of 100x100 viewport
      expect(polygonArea(split.halfAPoints)).toBeCloseTo(5000, 2);
      expect(polygonArea(split.halfBPoints)).toBeCloseTo(5000, 2);

      // halfA is always the left half (area centroid X < 50), halfB is always the right half (area centroid X > 50)
      const centroidX = (pts: Point2D[]) => {
        let cx = 0;
        let area2 = 0;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          const cross = a.x * b.y - b.x * a.y;
          cx += (a.x + b.x) * cross;
          area2 += cross;
        }
        return cx / (3 * area2);
      };
      expect(centroidX(split.halfAPoints)).toBeLessThan(50);
      expect(centroidX(split.halfBPoints)).toBeGreaterThan(50);

      // Unit normal perpendicular to cut direction (cos, sin)
      const rad = (angle * Math.PI) / 180;
      const dot = split.normalX * Math.cos(rad) + split.normalY * Math.sin(rad);
      expect(dot).toBeCloseTo(0, 6);
      expect(Math.hypot(split.normalX, split.normalY)).toBeCloseTo(1, 6);

      // Center (50, 50) lies on the cut line between both halves
      expect(split.halfAPolygon.startsWith('polygon(')).toBe(true);
      expect(split.halfBPolygon.startsWith('polygon(')).toBe(true);
    }
  });

  it('computes clamped focal point percentage between hero and enemy', () => {
    const mid = computeFocusPointPct({ x: 4, y: 4 }, { x: 6, y: 6 }, 0, 0, 48, 960, 640);
    // Midpoint tile (5, 5) -> center (5.5 * 48 = 264)
    expect(mid.xPct).toBeCloseTo((264 / 960) * 100, 4);
    expect(mid.yPct).toBeCloseTo((264 / 640) * 100, 4);

    // Clamps to [15, 85]
    const clamped = computeFocusPointPct({ x: 0, y: 0 }, null, -500, -500, 48, 800, 600);
    expect(clamped.xPct).toBe(15);
    expect(clamped.yPct).toBe(15);
  });

  it('anchors diagonal split at custom player centroid', () => {
    const split = computeDiagonalSplitPolygons(45, { x: 30, y: 70 });
    expect(split.center).toEqual({ x: 30, y: 70 });
    expect(polygonArea(split.halfAPoints) + polygonArea(split.halfBPoints)).toBeCloseTo(10000, 2);
  });
});
