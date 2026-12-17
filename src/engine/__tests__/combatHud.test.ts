import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildEnemyDeliberationPlan,
  clampPlayfieldPanOffset,
  classifySkillCameraFocus,
  COMBAT_HUD_STYLE_STORAGE_KEY,
  computeRadialDashOffset,
  DEFAULT_COMBAT_HUD_STYLE,
  describeSvgArc,
  ENEMY_DELIBERATION_MAX_MS,
  getSavedCombatHudStyle,
  getSpDynamicColor,
  resetCombatHudStyle,
  setSavedCombatHudStyle,
} from '../combatHud';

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

describe('combatHud style persistence & radial helpers', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('defaults to radial and persists style in localStorage', () => {
    expect(getSavedCombatHudStyle()).toBe(DEFAULT_COMBAT_HUD_STYLE);
    setSavedCombatHudStyle('legacy');
    expect(getSavedCombatHudStyle()).toBe('legacy');
    expect(globalThis.localStorage.getItem(COMBAT_HUD_STYLE_STORAGE_KEY)).toBe('legacy');

    globalThis.localStorage.setItem(COMBAT_HUD_STYLE_STORAGE_KEY, 'unknown');
    expect(getSavedCombatHudStyle('radial')).toBe('radial');

    expect(resetCombatHudStyle()).toBe('radial');
    expect(getSavedCombatHudStyle()).toBe('radial');
  });

  it('computes dynamic SP color: grey at 0, grey->blue for +SP, grey->red for -SP', () => {
    expect(getSpDynamicColor(0, 100, -45)).toBe('#8e96a4');
    expect(getSpDynamicColor(100, 100, -45)).toBe('rgb(56, 189, 248)');
    expect(getSpDynamicColor(50, 100, -45)).toBe('rgb(99, 170, 206)');
    expect(getSpDynamicColor(-45, 45, -45)).toBe('rgb(239, 68, 68)');
    expect(getSpDynamicColor(-22.5, 45, -45)).toBe('rgb(191, 109, 116)');
  });

  it('computes radial dashoffset and SVG arc path accurately', () => {
    expect(computeRadialDashOffset(100, 100, 200)).toBeCloseTo(0, 5);
    expect(computeRadialDashOffset(50, 100, 200)).toBeCloseTo(100, 5);
    expect(computeRadialDashOffset(0, 100, 200)).toBeCloseTo(200, 5);
    expect(computeRadialDashOffset(-5, 100, 200)).toBeCloseTo(200, 5);

    const arc = describeSvgArc(50, 50, 40, 190, 255, 1);
    expect(arc.startsWith('M ')).toBe(true);
    expect(arc).toContain(' A 40.00 40.00 0 0 1 ');
  });

  it('classifies support/ally/self vs offensive/enemy skills for camera focus', () => {
    expect(classifySkillCameraFocus({ attackType: 'support', target: 'single_hero' })).toBe('ally');
    expect(classifySkillCameraFocus({ attackType: 'melee', target: 'self' })).toBe('ally');
    expect(classifySkillCameraFocus({ target: 'all_heroes' })).toBe('ally');
    expect(classifySkillCameraFocus({ attackType: 'support', blocks: [{ type: 'heal' }] })).toBe('ally');
    expect(classifySkillCameraFocus({ attackType: 'ranged', target: 'single_monster' })).toBe('enemy');
    expect(classifySkillCameraFocus({ attackType: 'melee', target: 'all_monsters' })).toBe('enemy');
    expect(classifySkillCameraFocus({ blocks: [{ type: 'damage' }] })).toBe('enemy');
  });

  it('clamps playfield pan offset proportionally to zoom level', () => {
    const atNeutral = clampPlayfieldPanOffset(500, -500, 1, 500, 300);
    expect(atNeutral).toEqual({ x: 72, y: -44 });

    const zoomed = clampPlayfieldPanOffset(500, -500, 1.4, 500, 300);
    expect(zoomed.x).toBeGreaterThan(72);
    expect(zoomed.y).toBeLessThan(-44);
  });

  it('builds enemy deliberation plans strictly under 3.0s with immediate and hesitant variants', () => {
    // Immediate pick (rng >= 0.45 -> no decoy hovers)
    const immediatePlan = buildEnemyDeliberationPlan({
      chosenSkillId: 'sk_1',
      decoySkillId: 'sk_2',
      chosenTargetId: 'hero_1',
      decoyTargetId: 'hero_2',
      rng: () => 0.75,
    });
    expect(immediatePlan.decoySkillId).toBeUndefined();
    expect(immediatePlan.decoyTargetId).toBeUndefined();
    expect(immediatePlan.hoverDecoySkillAt).toBeUndefined();
    expect(immediatePlan.hoverDecoyTargetAt).toBeUndefined();
    expect(immediatePlan.moveChosenSkillAt).toBeLessThan(immediatePlan.clickSkillAt);
    expect(immediatePlan.clickSkillAt).toBeLessThan(immediatePlan.moveChosenTargetAt);
    expect(immediatePlan.moveChosenTargetAt).toBeLessThan(immediatePlan.clickTargetAt);
    expect(immediatePlan.clickTargetAt).toBeLessThan(immediatePlan.executeAt);
    expect(immediatePlan.executeAt).toBeLessThanOrEqual(ENEMY_DELIBERATION_MAX_MS);

    // Hesitate on both decoys (first rng < 0.45, second rng >= 0.8)
    let call = 0;
    const seq = [0.2, 0.9, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    const planWithDecoys = buildEnemyDeliberationPlan({
      chosenSkillId: 'sk_1',
      decoySkillId: 'sk_2',
      chosenTargetId: 'hero_1',
      decoyTargetId: 'hero_2',
      rng: () => seq[call++ % seq.length],
    });
    expect(planWithDecoys.decoySkillId).toBe('sk_2');
    expect(planWithDecoys.decoyTargetId).toBe('hero_2');
    expect(planWithDecoys.hoverDecoySkillAt!).toBeLessThan(planWithDecoys.moveChosenSkillAt);
    expect(planWithDecoys.moveChosenSkillAt).toBeLessThan(planWithDecoys.clickSkillAt);
    expect(planWithDecoys.clickSkillAt).toBeLessThan(planWithDecoys.hoverDecoyTargetAt!);
    expect(planWithDecoys.hoverDecoyTargetAt!).toBeLessThan(planWithDecoys.moveChosenTargetAt);
    expect(planWithDecoys.moveChosenTargetAt).toBeLessThan(planWithDecoys.clickTargetAt);
    expect(planWithDecoys.clickTargetAt).toBeLessThan(planWithDecoys.executeAt);
    expect(planWithDecoys.executeAt).toBeLessThanOrEqual(ENEMY_DELIBERATION_MAX_MS);
  });
});
