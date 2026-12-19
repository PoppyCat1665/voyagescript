import type {
  CombatantState,
  EffectBlock,
  Hero,
  MapPlacement,
  Monster,
  Scenario,
  ScenarioMap,
  ScenarioRules,
  Skill,
  VoyageScriptSave,
} from '../types/scenario';
import { validateFieldPresetsRecord } from './fieldCodec';
import { normalizeFieldResonance } from './fieldResonance';

const SCOPE_MAP: Record<string, string> = {
  all_enemies: 'all_monsters',
  all_allies: 'all_heroes',
  ran_enemy: 'ran_monster',
  ran_ally: 'ran_hero',
};

const SKILL_TARGET_MAP: Record<string, Skill['target']> = {
  single_enemy: 'single_monster',
  single_ally: 'single_hero',
};

export function migrateLegacyScope(scope: string | undefined): string | undefined {
  if (!scope) return scope;
  return SCOPE_MAP[scope] ?? scope;
}

export function migrateEffectBlocks(blocks: EffectBlock[] | undefined): EffectBlock[] | undefined {
  if (!Array.isArray(blocks)) return blocks;
  return blocks
    .filter((b): b is EffectBlock => Boolean(b && typeof b === 'object'))
    .map((b) => {
      const next = { ...b } as Record<string, unknown>;
      if (typeof next.scope === 'string') {
        next.scope = migrateLegacyScope(next.scope);
      }
      if (typeof next.targetScope === 'string') {
        next.targetScope = migrateLegacyScope(next.targetScope);
      }
      if (Array.isArray(next.onHeads)) {
        next.onHeads = migrateEffectBlocks(next.onHeads as EffectBlock[]);
      }
      if (Array.isArray(next.onTails)) {
        next.onTails = migrateEffectBlocks(next.onTails as EffectBlock[]);
      }
      if (Array.isArray(next.children)) {
        next.children = migrateEffectBlocks(next.children as EffectBlock[]);
      }
      if (Array.isArray(next.thenBlocks)) {
        next.thenBlocks = migrateEffectBlocks(next.thenBlocks as EffectBlock[]);
      }
      if (Array.isArray(next.elseBlocks)) {
        next.elseBlocks = migrateEffectBlocks(next.elseBlocks as EffectBlock[]);
      }
      if (Array.isArray(next.elifBranches)) {
        next.elifBranches = (next.elifBranches as Array<{ condition: unknown; blocks: EffectBlock[] }>)
          .filter((br) => Boolean(br && typeof br === 'object'))
          .map((br) => ({
            ...br,
            blocks: migrateEffectBlocks(br.blocks) ?? [],
          }));
      }
      return next as EffectBlock;
    });
}

export function migrateSkill(skill: Skill): Skill {
  if (!skill || typeof skill !== 'object') return skill;
  const rawTarget = skill.target as string;
  const target = SKILL_TARGET_MAP[rawTarget] ?? skill.target;
  return {
    ...skill,
    target,
    blocks: migrateEffectBlocks(skill.blocks) ?? [],
  };
}

function sanitizeParticleRecord(raw: unknown): Scenario['particles'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: NonNullable<Scenario['particles']> = {};
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = { ...(entry as Record<string, unknown>) };
    for (const [k, v] of Object.entries(rec)) {
      if (typeof v === 'number' && !Number.isFinite(v)) {
        delete rec[k];
      }
    }
    out[id] = rec as unknown as NonNullable<Scenario['particles']>[string];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function migrateHero(rawHero: Record<string, unknown>): Hero {
  const h = rawHero as unknown as Hero & { onEnemyDefeat?: EffectBlock[] };
  const { onEnemyDefeat, ...rest } = h;
  const onMonsterDefeat = migrateEffectBlocks(h.onMonsterDefeat ?? onEnemyDefeat);
  return {
    ...rest,
    skills: Array.isArray(h.skills)
      ? h.skills.filter((s): s is Skill => Boolean(s && typeof s === 'object')).map(migrateSkill)
      : [],
    levelUpRewards: Array.isArray(h.levelUpRewards)
      ? h.levelUpRewards
          .filter((r) => Boolean(r && typeof r === 'object'))
          .map((r) => ({
            ...r,
            skill: r.skill && typeof r.skill === 'object' ? migrateSkill(r.skill) : r.skill,
          }))
      : h.levelUpRewards,
    onTurnStart: migrateEffectBlocks(h.onTurnStart),
    onTurnEnd: migrateEffectBlocks(h.onTurnEnd),
    onCombatStart: migrateEffectBlocks(h.onCombatStart),
    onCombatEnd: migrateEffectBlocks(h.onCombatEnd),
    onCombatEnter: migrateEffectBlocks(h.onCombatEnter),
    onAmbush: migrateEffectBlocks(h.onAmbush),
    ...(onMonsterDefeat ? { onMonsterDefeat } : {}),
  };
}

function migrateMonster(rawMonster: Record<string, unknown>): Monster {
  const m = rawMonster as unknown as Monster;
  return {
    ...m,
    combatSkills: Array.isArray(m.combatSkills)
      ? m.combatSkills.filter((s): s is Skill => Boolean(s && typeof s === 'object')).map(migrateSkill)
      : [],
    onTurnStart: migrateEffectBlocks(m.onTurnStart),
    onTurnEnd: migrateEffectBlocks(m.onTurnEnd),
    onCombatStart: migrateEffectBlocks(m.onCombatStart),
    onCombatEnd: migrateEffectBlocks(m.onCombatEnd),
    onDefeat: migrateEffectBlocks(m.onDefeat),
  };
}

export function migrateLegacyScenario(raw: unknown): Scenario {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const rawHeroes = Array.isArray(obj.heroes)
    ? obj.heroes
    : Array.isArray(obj.characters)
      ? obj.characters
      : [];
  const rawMonsters = Array.isArray(obj.monsters)
    ? obj.monsters
    : Array.isArray(obj.enemies)
      ? obj.enemies
      : [];

  const {
    characters: _legacyChars,
    enemies: _legacyEnemies,
    globalEnemyDefeat: legacyGlobalEnemyDefeat,
    fieldPresets: _rawFieldPresets,
    particles: rawParticles,
    ...rest
  } = obj;

  const globalMonsterDefeat = migrateEffectBlocks(
    (obj.globalMonsterDefeat ?? legacyGlobalEnemyDefeat) as EffectBlock[] | undefined
  );

  const migratePlacement = (p: MapPlacement): MapPlacement => {
    const normalized = normalizeFieldResonance(p.fieldResonance);
    if (p.fieldResonance === undefined && normalized === undefined) return p;
    const { fieldResonance: _drop, ...restP } = p;
    return normalized ? { ...restP, fieldResonance: normalized } : restP;
  };

  const migrateMap = (m: ScenarioMap | undefined): ScenarioMap | undefined => {
    if (!m || typeof m !== 'object') return undefined;
    return {
      ...m,
      placements: Array.isArray(m.placements)
        ? m.placements.filter((p): p is MapPlacement => Boolean(p && typeof p === 'object')).map(migratePlacement)
        : [],
    };
  };

  const rawRules = obj.rules as ScenarioRules | undefined;
  let migratedRules = rawRules;
  if (rawRules && typeof rawRules === 'object' && 'fieldResonance' in rawRules) {
    const normalizedRule = normalizeFieldResonance(rawRules.fieldResonance);
    const { fieldResonance: _dropRule, ...restRules } = rawRules;
    migratedRules = normalizedRule ? { ...restRules, fieldResonance: normalizedRule } : restRules;
  }

  const migratedMap = obj.map ? migrateMap(obj.map as ScenarioMap) : undefined;
  const migratedMaps = Array.isArray(obj.maps)
    ? (obj.maps as ScenarioMap[])
        .map((m) => migrateMap(m))
        .filter((m): m is ScenarioMap => Boolean(m))
    : undefined;

  const migratedFieldPresets =
    obj.fieldPresets !== undefined ? validateFieldPresetsRecord(obj.fieldPresets) : undefined;
  const migratedParticles = rawParticles !== undefined ? sanitizeParticleRecord(rawParticles) : undefined;

  return {
    ...(rest as unknown as Scenario),
    ...(migratedRules !== undefined ? { rules: migratedRules } : {}),
    ...(migratedMap !== undefined ? { map: migratedMap } : {}),
    ...(migratedMaps !== undefined ? { maps: migratedMaps } : {}),
    ...(migratedFieldPresets !== undefined ? { fieldPresets: migratedFieldPresets } : {}),
    ...(migratedParticles !== undefined ? { particles: migratedParticles } : {}),
    heroes: rawHeroes
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
      .map((h) => migrateHero(h)),
    monsters: rawMonsters
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => migrateMonster(m)),
    globalTurnStart: migrateEffectBlocks(obj.globalTurnStart as EffectBlock[] | undefined),
    globalTurnEnd: migrateEffectBlocks(obj.globalTurnEnd as EffectBlock[] | undefined),
    globalCombatStart: migrateEffectBlocks(obj.globalCombatStart as EffectBlock[] | undefined),
    globalCombatEnd: migrateEffectBlocks(obj.globalCombatEnd as EffectBlock[] | undefined),
    globalHeroAmbush: migrateEffectBlocks(obj.globalHeroAmbush as EffectBlock[] | undefined),
    globalEnemyDanger: migrateEffectBlocks(obj.globalEnemyDanger as EffectBlock[] | undefined),
    ...(globalMonsterDefeat ? { globalMonsterDefeat } : {}),
  };
}

export function migrateCombatantState(raw: CombatantState): CombatantState {
  const legacy = raw as CombatantState & { onEnemyDefeat?: EffectBlock[] };
  const rawKind = legacy.kind as string;
  const kind: CombatantState['kind'] =
    rawKind === 'character' || rawKind === 'hero' ? 'hero' : 'monster';
  const { onEnemyDefeat, ...rest } = legacy;
  const onMonsterDefeat = migrateEffectBlocks(legacy.onMonsterDefeat ?? onEnemyDefeat);
  return {
    ...rest,
    kind,
    skills: Array.isArray(legacy.skills) ? legacy.skills.map(migrateSkill) : [],
    onTurnStart: migrateEffectBlocks(legacy.onTurnStart),
    onTurnEnd: migrateEffectBlocks(legacy.onTurnEnd),
    onCombatStart: migrateEffectBlocks(legacy.onCombatStart),
    onCombatEnd: migrateEffectBlocks(legacy.onCombatEnd),
    onCombatEnter: migrateEffectBlocks(legacy.onCombatEnter),
    onAmbush: migrateEffectBlocks(legacy.onAmbush),
    onDefeat: migrateEffectBlocks(legacy.onDefeat),
    ...(onMonsterDefeat ? { onMonsterDefeat } : {}),
  };
}

export function migrateLegacySave(raw: unknown): VoyageScriptSave {
  const save = (raw ?? {}) as VoyageScriptSave;
  return {
    ...save,
    heroes: Array.isArray(save.heroes) ? save.heroes.map(migrateCombatantState) : [],
    ...(save.aiSession?.liveEnemiesCatalog
      ? {
          aiSession: {
            ...save.aiSession,
            liveEnemiesCatalog: save.aiSession.liveEnemiesCatalog.map((m) =>
              migrateMonster(m as unknown as Record<string, unknown>)
            ),
          },
        }
      : {}),
  };
}
