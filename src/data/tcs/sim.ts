/**
 * Headless Monte Carlo combat simulator for validating TCS encounter balance
 * (turns-to-kill, win rate, SP bounds) using the real `executeEffectBlocks` engine.
 */
import { executeEffectBlocks } from '../../engine/scriptRunner';
import type {
  CombatantState,
  Monster,
  MonsterSkillStep,
  Scenario,
  Skill,
  VariableState,
} from '../../types/scenario';
import { HERO_TRAINEE } from './hero';
import { ITEMS } from './items';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimEncounterSpec {
  label: string;
  wing: 1 | 2 | 3 | 4 | 5;
  heroLevel: number;
  batonBonus: number;
  extraSkills?: Skill[];
  monsters: Monster[];
  sequences?: MonsterSkillStep[][];
  ambush?: boolean;
  trials?: number;
}

export interface SimResult {
  label: string;
  winRate: number;
  avgHeroTurns: number;
  minSpSeen: number;
  maxSpSeen: number;
}

function heroSkillsAtLevel(level: number, extra: Skill[] = []): Skill[] {
  let list = [...HERO_TRAINEE.skills];
  for (const r of HERO_TRAINEE.levelUpRewards ?? []) {
    if (r.level > level) continue;
    if (r.kind === 'learn_skill' && r.skill) {
      list.push(r.skill);
    } else if (r.kind === 'upgrade_skill' && r.skill && r.replacesSkillId) {
      list = list.map((s) => (s.id === r.replacesSkillId ? r.skill! : s));
    }
  }
  return [...list, ...extra];
}

function makeHero(level: number, batonBonus: number, skills: Skill[]): CombatantState {
  const maxHp = HERO_TRAINEE.maxHp + (level - 1) * 10;
  return {
    instanceId: 'hero_0',
    sourceId: HERO_TRAINEE.id,
    kind: 'hero',
    name: HERO_TRAINEE.name,
    level,
    currentHp: maxHp,
    maxHp,
    currentSp: HERO_TRAINEE.startSp ?? 0,
    minSp: HERO_TRAINEE.minSp ?? -45,
    maxSp: HERO_TRAINEE.maxSp ?? 45,
    currentMana: HERO_TRAINEE.maxMana ?? 40,
    maxMana: HERO_TRAINEE.maxMana ?? 40,
    shield: 0,
    ac: HERO_TRAINEE.ac,
    initiative: 10,
    atkBonus: Math.floor(level / 2) + batonBonus,
    buffs: [],
    skills,
    localVars: {
      Resonance: { mode: 'single', value: 0, dict: {} },
      Burn: { mode: 'dict', value: 0, dict: { dmg: 0, count: 0 } },
      Bleed: { mode: 'dict', value: 0, dict: { dmg: 0, count: 0 } },
    },
  };
}

function makeEnemy(e: Monster, idx: number): CombatantState {
  return {
    instanceId: `enemy_${idx}`,
    sourceId: e.id,
    kind: 'monster',
    name: e.name,
    level: e.level ?? 1,
    currentHp: e.maxHp,
    maxHp: e.maxHp,
    currentSp: e.startSp ?? 0,
    minSp: e.minSp ?? -45,
    maxSp: e.maxSp ?? 45,
    currentMana: e.maxMana ?? 50,
    maxMana: e.maxMana ?? 50,
    shield: 0,
    ac: e.ac,
    initiative: 8,
    atkBonus: 0,
    buffs: [],
    skills: e.combatSkills,
    localVars: {
      Resonance: { mode: 'single', value: 0, dict: {} },
      Burn: { mode: 'dict', value: 0, dict: { dmg: 0, count: 0 } },
      Bleed: { mode: 'dict', value: 0, dict: { dmg: 0, count: 0 } },
    },
  };
}

function pickHeroSkill(
  hero: CombatantState,
  skills: Skill[],
  enemiesAlive: number,
  cds: Record<string, number>
): Skill {
  const ready = (s: Skill) =>
    (cds[s.id] ?? 0) <= 0 && (hero.currentMana ?? 0) >= (s.manaCost ?? 0);

  if (hero.currentHp < hero.maxHp * 0.42) {
    const healSk = skills.find(
      (s) => (s.id === 'sk_triage_protocol' || s.id === 'sk_field_dressing') && ready(s)
    );
    if (healSk) return healSk;
  }
  if (enemiesAlive >= 2) {
    const aoe = skills.find((s) => s.target === 'all_monsters' && ready(s));
    if (aoe) return aoe;
  }
  const prio = [
    'sk_last_rites',
    'sk_resonance_haymaker',
    'sk_phosphor_flare',
    'sk_flare_toss',
    'sk_breaker_switch',
    'sk_pipe_wrench',
    'sk_cascade_baton',
    'sk_resonant_strike',
    'sk_baton_strike',
  ];
  for (const id of prio) {
    const sk = skills.find((s) => s.id === id && ready(s));
    if (sk) return sk;
  }
  return skills[0];
}

export function simulateEncounter(scenario: Scenario, spec: SimEncounterSpec): SimResult {
  const trials = spec.trials ?? 120;
  const rng = mulberry32(1337 + spec.wing * 97);
  const skills = heroSkillsAtLevel(spec.heroLevel, spec.extraSkills);
  const hooks = scenario.globalTurnEnd ?? [];
  let wins = 0;
  let totalTurns = 0;
  let minSpSeen = 45;
  let maxSpSeen = -45;

  for (let t = 0; t < trials; t++) {
    let combatants: CombatantState[] = [
      makeHero(spec.heroLevel, spec.batonBonus, skills),
      ...spec.monsters.map((e, i) => makeEnemy(e, i)),
    ];
    let globalVars: Record<string, VariableState> = {
      Wing: { mode: 'single', value: spec.wing - 1, dict: {} },
    };

    if (spec.ambush && scenario.globalHeroAmbush) {
      const res = executeEffectBlocks(
        scenario.globalHeroAmbush,
        'hero_0',
        'enemy_0',
        combatants,
        rng,
        globalVars
      );
      combatants = res.updatedCombatants;
      globalVars = res.updatedGlobalVars;
    }

    const cds: Record<string, number> = {};
    const seqIdx = spec.monsters.map(() => 0);
    let heroTurns = 0;

    for (let round = 0; round < 25; round++) {
      const hero = combatants.find((c) => c.instanceId === 'hero_0')!;
      const aliveEnemies = combatants.filter((c) => c.kind === 'monster' && c.currentHp > 0);
      if (hero.currentHp <= 0 || aliveEnemies.length === 0) break;

      heroTurns++;
      for (const k of Object.keys(cds)) if (cds[k] > 0) cds[k]--;

      const sk = pickHeroSkill(hero, skills, aliveEnemies.length, cds);
      if (sk.manaCost) hero.currentMana = Math.max(0, (hero.currentMana ?? 0) - sk.manaCost);
      if (sk.cooldownTurns) cds[sk.id] = sk.cooldownTurns;

      const hRes = executeEffectBlocks(
        sk.blocks,
        'hero_0',
        aliveEnemies[0].instanceId,
        combatants,
        rng,
        globalVars
      );
      combatants = hRes.updatedCombatants;
      globalVars = hRes.updatedGlobalVars;

      const hAfter = combatants.find((c) => c.instanceId === 'hero_0')!;
      const spNow = hAfter.currentSp ?? 0;
      minSpSeen = Math.min(minSpSeen, spNow);
      maxSpSeen = Math.max(maxSpSeen, spNow);

      if (hooks.length > 0) {
        const hk = executeEffectBlocks(hooks, 'hero_0', undefined, combatants, rng, globalVars);
        combatants = hk.updatedCombatants;
        globalVars = hk.updatedGlobalVars;
      }

      if (combatants.every((c) => c.kind === 'hero' || c.currentHp <= 0)) break;

      for (let ei = 0; ei < spec.monsters.length; ei++) {
        const enState = combatants.find((c) => c.instanceId === `enemy_${ei}`);
        if (!enState || enState.currentHp <= 0) continue;
        if ((enState.skipTurns ?? 0) > 0) {
          enState.skipTurns = (enState.skipTurns ?? 1) - 1;
          continue;
        }
        const tmpl = spec.monsters[ei];
        const seq = spec.sequences?.[ei];
        let eSkill: Skill;
        if (seq && seq.length > 0) {
          const step = seq[seqIdx[ei] % seq.length];
          seqIdx[ei]++;
          eSkill = tmpl.combatSkills.find((s) => s.id === step.skillId) ?? tmpl.combatSkills[0];
        } else {
          eSkill = tmpl.combatSkills[round % tmpl.combatSkills.length];
        }
        const eRes = executeEffectBlocks(
          eSkill.blocks,
          enState.instanceId,
          'hero_0',
          combatants,
          rng,
          globalVars
        );
        combatants = eRes.updatedCombatants;
        globalVars = eRes.updatedGlobalVars;

        if (hooks.length > 0) {
          const hk = executeEffectBlocks(
            hooks,
            enState.instanceId,
            undefined,
            combatants,
            rng,
            globalVars
          );
          combatants = hk.updatedCombatants;
          globalVars = hk.updatedGlobalVars;
        }
        if ((combatants.find((c) => c.instanceId === 'hero_0')?.currentHp ?? 0) <= 0) break;
      }
    }

    const won =
      (combatants.find((c) => c.instanceId === 'hero_0')?.currentHp ?? 0) > 0 &&
      combatants.every((c) => c.kind === 'hero' || c.currentHp <= 0);
    if (won) wins++;
    totalTurns += heroTurns;
  }

  return {
    label: spec.label,
    winRate: wins / trials,
    avgHeroTurns: totalTurns / trials,
    minSpSeen,
    maxSpSeen,
  };
}

export const BATON_BONUSES = {
  none: 0,
  reinforced: ITEMS.reinforcedBaton.atkBonus ?? 1,
  arc: ITEMS.arcBaton.atkBonus ?? 2,
  saltIron: ITEMS.saltIronBaton.atkBonus ?? 3,
} as const;
