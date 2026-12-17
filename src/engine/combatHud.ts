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

export type SkillCameraFocusSide = 'ally' | 'enemy';

/**
 * Classifies a skill for camera auto-zooming:
 * - 'ally': support/heal/shield/buff or ally/self-targeted skills
 * - 'enemy': melee/ranged/damage or enemy-targeted skills
 */
export function classifySkillCameraFocus(skill: {
  attackType?: string;
  target?: string;
  blocks?: Array<{ type?: string }>;
}): SkillCameraFocusSide {
  const target = skill.target ?? '';
  if (
    target === 'self' ||
    target === 'single_hero' ||
    target === 'single_ally' ||
    target === 'all_heroes' ||
    target === 'random_hero'
  ) {
    return 'ally';
  }
  if (
    target === 'single_monster' ||
    target === 'single_enemy' ||
    target === 'all_monsters' ||
    target === 'random_monster'
  ) {
    return 'enemy';
  }
  if (skill.attackType === 'support') return 'ally';
  if (skill.attackType === 'melee' || skill.attackType === 'ranged') return 'enemy';
  const blocks = skill.blocks ?? [];
  const hasDamage = blocks.some((b) => b.type === 'damage' || b.type === 'var_damage');
  const hasSupport = blocks.some(
    (b) => b.type === 'heal' || b.type === 'shield' || b.type === 'buff'
  );
  if (hasSupport && !hasDamage) return 'ally';
  return 'enemy';
}

export function clampPlayfieldPanOffset(
  panX: number,
  panY: number,
  scale: number,
  halfW: number,
  halfH: number
): { x: number; y: number } {
  const safeScale = Math.max(1, Number.isFinite(scale) ? scale : 1);
  const maxX = Math.max(72, (safeScale - 1) * Math.max(1, halfW) + 72);
  const maxY = Math.max(44, (safeScale - 1) * Math.max(1, halfH) + 44);
  return {
    x: Math.max(-maxX, Math.min(maxX, panX)),
    y: Math.max(-maxY, Math.min(maxY, panY)),
  };
}

export const ENEMY_DELIBERATION_MAX_MS = 3000;

export interface EnemyDeliberationPlan {
  decoySkillId?: string;
  decoyTargetId?: string;
  hoverDecoySkillAt?: number;
  moveChosenSkillAt: number;
  clickSkillAt: number;
  hoverDecoyTargetAt?: number;
  moveChosenTargetAt: number;
  clickTargetAt: number;
  executeAt: number;
}

/**
 * Builds a human-like enemy cursor deliberation timeline with optional decoy
 * skill/target hovers, strictly capped below ENEMY_DELIBERATION_MAX_MS (3000ms).
 */
export function buildEnemyDeliberationPlan(opts: {
  chosenSkillId: string;
  decoySkillId?: string;
  chosenTargetId: string;
  decoyTargetId?: string;
  rng?: () => number;
}): EnemyDeliberationPlan {
  const rng = opts.rng ?? Math.random;
  const randRange = (min: number, max: number) => Math.round(min + rng() * (max - min));

  const canDecoySkill = Boolean(opts.decoySkillId && opts.decoySkillId !== opts.chosenSkillId);
  const canDecoyTarget = Boolean(opts.decoyTargetId && opts.decoyTargetId !== opts.chosenTargetId);
  let useDecoySkill = false;
  let useDecoyTarget = false;
  if ((canDecoySkill || canDecoyTarget) && rng() < 0.45) {
    if (canDecoySkill && canDecoyTarget) {
      const which = rng();
      if (which < 0.4) {
        useDecoySkill = true;
      } else if (which < 0.8) {
        useDecoyTarget = true;
      } else {
        useDecoySkill = true;
        useDecoyTarget = true;
      }
    } else {
      useDecoySkill = canDecoySkill;
      useDecoyTarget = canDecoyTarget;
    }
  }

  let t = 0;
  let hoverDecoySkillAt: number | undefined;
  if (useDecoySkill) {
    t += randRange(100, 160);
    hoverDecoySkillAt = t;
    t += randRange(250, 380);
  } else {
    t += randRange(120, 200);
  }

  const moveChosenSkillAt = t;
  t += randRange(320, 440);
  const clickSkillAt = t;

  t += randRange(180, 250);
  let hoverDecoyTargetAt: number | undefined;
  if (useDecoyTarget) {
    hoverDecoyTargetAt = t;
    t += randRange(260, 420);
  }

  const moveChosenTargetAt = t;
  t += randRange(300, 430);
  const clickTargetAt = t;
  t += randRange(140, 200);
  const executeAt = t;

  // Compress proportionally if randomized sum ever approaches the 3.0s ceiling.
  const hardTargetCap = 2850;
  const scaleFactor = executeAt > hardTargetCap ? hardTargetCap / executeAt : 1;
  const s = (v: number) => Math.round(v * scaleFactor);

  return {
    decoySkillId: useDecoySkill ? opts.decoySkillId : undefined,
    decoyTargetId: useDecoyTarget ? opts.decoyTargetId : undefined,
    ...(hoverDecoySkillAt !== undefined ? { hoverDecoySkillAt: s(hoverDecoySkillAt) } : {}),
    moveChosenSkillAt: s(moveChosenSkillAt),
    clickSkillAt: s(clickSkillAt),
    ...(hoverDecoyTargetAt !== undefined ? { hoverDecoyTargetAt: s(hoverDecoyTargetAt) } : {}),
    moveChosenTargetAt: s(moveChosenTargetAt),
    clickTargetAt: s(clickTargetAt),
    executeAt: Math.min(hardTargetCap, s(executeAt)),
  };
}
