import type { AiLiveEnemyInstance } from '../types/aiDm';
import type { AmbushEventPayload } from '../types/multiplayer';
import type {
  AwardedItem,
  CombatantBuff,
  CombatantState,
  CombatEncounter,
  EffectBlock,
  EncounterAdvantageState,
  Monster,
  FacingDir,
  HeroWorldState,
  MapPlacement,
  PendingJoiner,
  ScenarioRules,
  VariableState,
} from '../types/scenario';
import { rollDice, tossCoin } from './dice';
import { executeEffectBlocks } from './scriptRunner';

export const DEFAULT_AGGRO_RADIUS = 2.5;
export const DEFAULT_TILE_CONTACT_RADIUS = 0.68;
export const DEFAULT_ENEMY_SIGHT_RANGE = 7;
export const DEFAULT_CHASE_SPEED = 2.9;
export const DEFAULT_WANDER_SPEED = 1.65;

/**
 * Single source of truth for SP-weighted ambush coin-flip probability.
 * Clamped to [15, 90], or 85 when spMax <= 0.
 */
export function computeSpHeadsChancePct(spCur: number, spMax: number, spMin = 0): number {
  if (!Number.isFinite(spMax) || (spMin === 0 && spMax <= 0)) return 85;
  if (!Number.isFinite(spCur)) return 15;
  const range = spMax - spMin;
  if (range <= 0) return 85;
  const ratio = (spCur - spMin) / range;
  return Math.max(15, Math.min(90, Math.round(25 + ratio * 60)));
}

/**
 * Maps SP onto a 0–100 bar fill. Supports signed ranges (e.g. -45..+45) via minSp.
 */
export function computeSpBarPct(spCur: number, spMax: number, spMin = 0): number {
  const span = spMax - spMin;
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(spCur)) return 0;
  return Math.max(0, Math.min(100, ((spCur - spMin) / span) * 100));
}

export interface CreateHeroWorldStateOptions {
  heroId: string;
  sourceId: string;
  mapId: string;
  x: number;
  y: number;
  facing?: FacingDir;
  controllerId?: string;
  encounterId?: string | null;
}

export function createHeroWorldState(opts: CreateHeroWorldStateOptions): HeroWorldState {
  return {
    heroId: opts.heroId,
    sourceId: opts.sourceId,
    controllerId: opts.controllerId ?? 'local',
    mapId: opts.mapId,
    x: opts.x,
    y: opts.y,
    facing: opts.facing ?? 'S',
    encounterId: opts.encounterId ?? null,
  };
}

export function assignControllerId(
  hero: CombatantState,
  controllerId: string = 'local'
): CombatantState {
  return {
    ...hero,
    controllerId,
    encounterId: hero.encounterId ?? null,
  };
}

export interface InitializeHeroWorldStatesOptions {
  mapId: string;
  x: number;
  y: number;
  facing?: FacingDir;
  controllerByHeroId?: Record<string, string>;
  defaultControllerId?: string;
}

export function initializeHeroWorldStates(
  heroes: CombatantState[],
  options: InitializeHeroWorldStatesOptions
): {
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
} {
  const defaultController = options.defaultControllerId ?? 'local';
  const heroWorlds: Record<string, HeroWorldState> = {};
  const updatedHeroes = heroes.map((hero) => {
    const controllerId =
      options.controllerByHeroId?.[hero.instanceId] ?? hero.controllerId ?? defaultController;
    heroWorlds[hero.instanceId] = createHeroWorldState({
      heroId: hero.instanceId,
      sourceId: hero.sourceId,
      mapId: options.mapId,
      x: options.x,
      y: options.y,
      facing: options.facing ?? 'S',
      controllerId,
      encounterId: null,
    });
    return {
      ...hero,
      controllerId,
      encounterId: null,
    };
  });

  return { heroWorlds, heroes: updatedHeroes };
}

export function dirFromDelta(dx: number, dy: number, fallback: FacingDir): FacingDir {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'E' : 'W';
  return dy >= 0 ? 'S' : 'N';
}

export function isInSightCone(
  ex: number,
  ey: number,
  facing: FacingDir,
  px: number,
  py: number
): boolean {
  const dx = px - ex;
  const dy = py - ey;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return true;
  const nx = dx / len;
  const ny = dy / len;
  const fx = facing === 'E' ? 1 : facing === 'W' ? -1 : 0;
  const fy = facing === 'S' ? 1 : facing === 'N' ? -1 : 0;
  // 90° forward cone (cos 45° = sqrt(2)/2 ≈ 0.707)
  return nx * fx + ny * fy >= 0.707;
}

function spawnEnemyCombatantsFromInstance(
  enemyIds: string[],
  enemyCatalog: Monster[],
  encounterId: string,
  placementId: string,
  rng: () => number,
  preCombatHpDelta?: number,
  preCombatStatuses?: AiLiveEnemyInstance['preCombatStatuses']
): CombatantState[] {
  const spawned: CombatantState[] = [];
  for (let idx = 0; idx < enemyIds.length; idx++) {
    const eid = enemyIds[idx];
    const tmpl = enemyCatalog.find((t) => t.id === eid);
    if (!tmpl) continue;

    let startHp = tmpl.maxHp;
    if (typeof preCombatHpDelta === 'number' && preCombatHpDelta !== 0) {
      startHp = Math.max(1, Math.min(tmpl.maxHp, tmpl.maxHp + preCombatHpDelta));
    }

    const baseLocal: Record<string, VariableState> = {};
    const buffs: CombatantBuff[] = [];
    let skipTurns = 0;
    if (preCombatStatuses && preCombatStatuses.length > 0) {
      for (const st of preCombatStatuses) {
        const key = st.statusName.trim();
        if (!key) continue;
        baseLocal[key] = { mode: 'single', value: Math.max(1, st.stacks), dict: {} };
        if (st.acDelta) {
          buffs.push({ stat: 'ac', amount: st.acDelta, turnsRemaining: st.turns ?? 2 });
        }
        if (st.atkDelta) {
          buffs.push({ stat: 'atk', amount: st.atkDelta, turnsRemaining: st.turns ?? 2 });
        }
        if (st.skipTurns && st.skipTurns > 0) {
          skipTurns += st.skipTurns;
        }
      }
    }

    spawned.push({
      instanceId: `enemy_${placementId}_${tmpl.id}_${idx}`,
      sourceId: tmpl.id,
      kind: 'monster',
      name: tmpl.name,
      level: tmpl.level ?? 1,
      maxHp: tmpl.maxHp,
      currentHp: startHp,
      maxSp: tmpl.maxSp ?? 100,
      minSp: tmpl.minSp,
      currentSp: Math.max(
        tmpl.minSp ?? 0,
        Math.min(tmpl.maxSp ?? 100, tmpl.startSp ?? tmpl.maxSp ?? 100)
      ),
      spRegen: tmpl.spRegen ?? 15,
      maxMana: tmpl.maxMana ?? 50,
      currentMana: tmpl.maxMana ?? 50,
      shield: 0,
      skipTurns,
      ac: tmpl.ac,
      initiative: rollDice(20, 1, tmpl.initiativeBonus, 'normal', undefined, rng).total,
      buffs,
      skills: tmpl.combatSkills,
      onTurnStart: tmpl.onTurnStart,
      onTurnEnd: tmpl.onTurnEnd,
      onCombatStart: tmpl.onCombatStart,
      onCombatEnd: tmpl.onCombatEnd,
      onDefeat: tmpl.onDefeat,
      encounterId,
      localVars: baseLocal,
    });
  }
  return spawned;
}

function compareByTurnMode(
  a: CombatantState,
  b: CombatantState,
  turnOrderMode: ScenarioRules['turnOrderMode']
): number {
  if (turnOrderMode === 'fixed') return 0;
  if (turnOrderMode === 'level') return (b.level ?? 1) - (a.level ?? 1);
  return b.initiative - a.initiative;
}

function sortInitialCombatants(
  heroes: CombatantState[],
  monsters: CombatantState[],
  advantageState: EncounterAdvantageState,
  turnOrderMode: ScenarioRules['turnOrderMode']
): CombatantState[] {
  const combined = [...heroes, ...monsters];
  if (advantageState === 'advantage') {
    return combined.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'hero' ? -1 : 1;
      return compareByTurnMode(a, b, turnOrderMode);
    });
  }
  if (advantageState === 'disadvantage') {
    return combined.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'monster' ? -1 : 1;
      return compareByTurnMode(a, b, turnOrderMode);
    });
  }
  if (turnOrderMode === 'fixed') {
    return combined;
  }
  return combined.sort((a, b) => compareByTurnMode(a, b, turnOrderMode));
}

export interface CreateEncounterFromProximityInput {
  encounterId: string;
  mapId: string;
  combatTile: { x: number; y: number };
  reason: string;
  advantageState: EncounterAdvantageState;
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  liveEnemies: AiLiveEnemyInstance[];
  enemyCatalog: Monster[];
  placement?: MapPlacement;
  rules?: Partial<ScenarioRules>;
  triggerHeroId?: string;
  readyHeroIds?: string[];
  triggerPlacementId?: string;
  fallbackEnemyIds?: string[];
  globalCombatStart?: EffectBlock[];
  globalHeroAmbush?: EffectBlock[];
  globalEnemyDanger?: EffectBlock[];
  globalVars?: Record<string, VariableState>;
  inventory?: AwardedItem[];
  rng?: () => number;
}

export interface CreateEncounterFromProximityResult {
  encounter: CombatEncounter;
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  liveEnemies: AiLiveEnemyInstance[];
  pulledHeroIds: string[];
  pulledPlacementIds: string[];
  globalVars: Record<string, VariableState>;
  inventory: AwardedItem[];
  goldDelta: number;
  logs: string[];
}

export function createEncounterFromProximity(
  input: CreateEncounterFromProximityInput
): CreateEncounterFromProximityResult {
  const rng = input.rng ?? Math.random;
  const aggroRadius =
    input.placement?.aggroRadius ?? input.rules?.aggroRadius ?? DEFAULT_AGGRO_RADIUS;
  const turnOrderMode: ScenarioRules['turnOrderMode'] = input.rules?.turnOrderMode ?? 'initiative';

  const nextHeroWorlds: Record<string, HeroWorldState> = { ...input.heroWorlds };
  const pulledHeroIdSet = new Set<string>();

  for (const [heroId, hw] of Object.entries(nextHeroWorlds)) {
    if (hw.encounterId !== null || hw.mapId !== input.mapId) continue;
    const dist = Math.hypot(hw.x - input.combatTile.x, hw.y - input.combatTile.y);
    if (
      dist <= aggroRadius ||
      (input.triggerHeroId !== undefined && heroId === input.triggerHeroId) ||
      (input.readyHeroIds !== undefined && input.readyHeroIds.includes(heroId))
    ) {
      pulledHeroIdSet.add(heroId);
      nextHeroWorlds[heroId] = {
        ...hw,
        encounterId: input.encounterId,
      };
    }
  }

  const pulledHeroes: CombatantState[] = [];
  for (const hero of input.heroes) {
    if (!pulledHeroIdSet.has(hero.instanceId)) continue;
    const freshInit = rollDice(20, 1, hero.level ?? 1, 'normal', undefined, rng).total;
    pulledHeroes.push({
      ...hero,
      encounterId: input.encounterId,
      initiative: input.advantageState === 'advantage' ? freshInit + 100 : freshInit,
      shield: hero.shield,
    });
  }

  const pulledEnemyInstances: AiLiveEnemyInstance[] = [];
  const remainingLiveEnemies: AiLiveEnemyInstance[] = [];

  for (const foe of input.liveEnemies) {
    if (foe.mapId && foe.mapId !== input.mapId) {
      remainingLiveEnemies.push(foe);
      continue;
    }
    const dist = Math.hypot(foe.x - input.combatTile.x, foe.y - input.combatTile.y);
    const isTrigger =
      input.triggerPlacementId !== undefined && foe.id === input.triggerPlacementId;
    if (dist <= aggroRadius || isTrigger) {
      pulledEnemyInstances.push(foe);
    } else {
      remainingLiveEnemies.push(foe);
    }
  }

  const spawnedEnemies: CombatantState[] = [];
  for (const foe of pulledEnemyInstances) {
    spawnedEnemies.push(
      ...spawnEnemyCombatantsFromInstance(
        foe.enemyIds,
        input.enemyCatalog,
        input.encounterId,
        foe.id,
        rng,
        foe.preCombatHpDelta,
        foe.preCombatStatuses
      )
    );
  }

  if (spawnedEnemies.length === 0 && input.fallbackEnemyIds && input.fallbackEnemyIds.length > 0) {
    const fallbackPlacementId = input.triggerPlacementId ?? input.placement?.id ?? 'encounter';
    spawnedEnemies.push(
      ...spawnEnemyCombatantsFromInstance(
        input.fallbackEnemyIds,
        input.enemyCatalog,
        input.encounterId,
        fallbackPlacementId,
        rng
      )
    );
  }

  let allCombatants = sortInitialCombatants(
    pulledHeroes,
    spawnedEnemies,
    input.advantageState,
    turnOrderMode
  );

  let curGlobalVars: Record<string, VariableState> = { ...(input.globalVars ?? {}) };
  let curInventory: AwardedItem[] = (input.inventory ?? []).map((e) => ({ ...e }));
  let totalGoldDelta = 0;
  const logs: string[] = [];

  for (const unit of allCombatants) {
    const currentUnit = allCombatants.find((c) => c.instanceId === unit.instanceId);
    if (!currentUnit || currentUnit.currentHp <= 0) continue;

    const hooks: EffectBlock[] =
      currentUnit.kind === 'hero'
        ? [
            ...(currentUnit.onCombatEnter ?? []),
            ...(currentUnit.onCombatStart ?? []),
            ...(input.globalCombatStart ?? []),
          ]
        : [
            ...(currentUnit.onCombatStart ?? []),
            ...(input.globalCombatStart ?? []),
          ];

    if (hooks.length > 0) {
      const res = executeEffectBlocks(
        hooks,
        currentUnit.instanceId,
        undefined,
        allCombatants,
        rng,
        curGlobalVars,
        curInventory
      );
      allCombatants = res.updatedCombatants;
      curGlobalVars = res.updatedGlobalVars;
      curInventory = res.updatedInventory;
      totalGoldDelta += res.goldDelta;
      logs.push(...res.logs);
    }
  }

  if (
    input.advantageState === 'advantage' &&
    input.globalHeroAmbush &&
    input.globalHeroAmbush.length > 0
  ) {
    const leadHero = allCombatants.find((c) => c.kind === 'hero' && c.currentHp > 0);
    const leadEnemy = allCombatants.find((c) => c.kind === 'monster' && c.currentHp > 0);
    if (leadHero) {
      const res = executeEffectBlocks(
        input.globalHeroAmbush,
        leadHero.instanceId,
        leadEnemy?.instanceId,
        allCombatants,
        rng,
        curGlobalVars,
        curInventory
      );
      allCombatants = res.updatedCombatants;
      curGlobalVars = res.updatedGlobalVars;
      curInventory = res.updatedInventory;
      totalGoldDelta += res.goldDelta;
      logs.push(...res.logs);
    }
  } else if (
    input.advantageState === 'disadvantage' &&
    input.globalEnemyDanger &&
    input.globalEnemyDanger.length > 0
  ) {
    const leadEnemy = allCombatants.find((c) => c.kind === 'monster' && c.currentHp > 0);
    const leadHero = allCombatants.find((c) => c.kind === 'hero' && c.currentHp > 0);
    if (leadEnemy) {
      const res = executeEffectBlocks(
        input.globalEnemyDanger,
        leadEnemy.instanceId,
        leadHero?.instanceId,
        allCombatants,
        rng,
        curGlobalVars,
        curInventory
      );
      allCombatants = res.updatedCombatants;
      curGlobalVars = res.updatedGlobalVars;
      curInventory = res.updatedInventory;
      totalGoldDelta += res.goldDelta;
      logs.push(...res.logs);
    }
  }

  const combatantHeroMap = new Map<string, CombatantState>();
  for (const c of allCombatants) {
    if (c.kind === 'hero') {
      combatantHeroMap.set(c.instanceId, c);
    }
  }

  const nextHeroes = input.heroes.map((h) => combatantHeroMap.get(h.instanceId) ?? h);
  const firstAlive = allCombatants.findIndex((c) => c.currentHp > 0);
  const isBoss = spawnedEnemies.some(
    (e) => input.enemyCatalog.find((t) => t.id === e.sourceId)?.tier === 'boss'
  );

  const pulledPlacementIds = pulledEnemyInstances.map((e) => e.id);

  const encounter: CombatEncounter = {
    encounterId: input.encounterId,
    mapId: input.mapId,
    combatTile: { x: input.combatTile.x, y: input.combatTile.y },
    placementId: input.triggerPlacementId ?? input.placement?.id ?? null,
    pulledPlacementIds,
    reason: input.reason,
    advantageState: input.advantageState,
    combatants: allCombatants,
    turnIndex: firstAlive >= 0 ? firstAlive : 0,
    actionSeq: 0,
    pendingJoiners: [],
    battleBgmId: input.placement?.battleBgmId,
    fieldResonance: input.placement?.fieldResonance ?? input.rules?.fieldResonance ?? 'legacy',
    isBoss,
    victoryResult: null,
  };

  return {
    encounter,
    heroWorlds: nextHeroWorlds,
    heroes: nextHeroes,
    liveEnemies: remainingLiveEnemies,
    pulledHeroIds: Array.from(pulledHeroIdSet),
    pulledPlacementIds,
    globalVars: curGlobalVars,
    inventory: curInventory,
    goldDelta: totalGoldDelta,
    logs,
  };
}

export interface SelectFreeRoamChaseTargetOptions {
  sightRange?: number;
  useSightCone?: boolean;
  hasLineOfSight?: (x0: number, y0: number, x1: number, y1: number) => boolean;
}

export function selectFreeRoamChaseTarget(
  enemy: AiLiveEnemyInstance,
  heroWorlds: HeroWorldState[] | Record<string, HeroWorldState>,
  mapId: string,
  options: SelectFreeRoamChaseTargetOptions = {}
): HeroWorldState | null {
  const sightRange = options.sightRange ?? DEFAULT_ENEMY_SIGHT_RANGE;
  const useSightCone = options.useSightCone ?? true;
  const list = Array.isArray(heroWorlds) ? heroWorlds : Object.values(heroWorlds);

  let bestHero: HeroWorldState | null = null;
  let bestDist = Infinity;

  for (const hw of list) {
    if (hw.mapId !== mapId || hw.encounterId !== null) continue;
    const dist = Math.hypot(hw.x - enemy.x, hw.y - enemy.y);
    if (dist > sightRange) continue;

    if (options.hasLineOfSight) {
      const los = options.hasLineOfSight(
        Math.floor(enemy.x + 0.5),
        Math.floor(enemy.y + 0.5),
        Math.floor(hw.x + 0.5),
        Math.floor(hw.y + 0.5)
      );
      if (!los) continue;
    }

    if (useSightCone && !enemy.chasing) {
      if (!isInSightCone(enemy.x, enemy.y, enemy.facing, hw.x, hw.y)) continue;
    }

    if (dist < bestDist) {
      bestDist = dist;
      bestHero = hw;
    }
  }

  return bestHero;
}

export interface EnemyWanderState {
  dx: number;
  dy: number;
  timer: number;
  targetX?: number | null;
  targetY?: number | null;
  waitTimer?: number;
  lastSeenX?: number;
  lastSeenY?: number;
  losGraceRemaining?: number;
}

export function canWalkStraightLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  canStandAt: (x: number, y: number) => boolean
): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist <= 0.001) return canStandAt(x1, y1);
  const steps = Math.max(2, Math.ceil(dist / 0.25));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const sx = x0 + (x1 - x0) * t;
    const sy = y0 + (y1 - y0) * t;
    if (!canStandAt(sx, sy)) return false;
  }
  return true;
}

export interface TickFreeRoamEnemiesInput {
  liveEnemies: AiLiveEnemyInstance[];
  heroWorlds: Record<string, HeroWorldState>;
  encounters: Record<string, CombatEncounter>;
  mapId: string;
  dtSeconds: number;
  sightRange?: number;
  useSightCone?: boolean;
  chaseSpeed?: number;
  wanderSpeed?: number;
  chaseGraceSeconds?: number;
  roamMinRadius?: number;
  roamMaxRadius?: number;
  roamWaitMinSeconds?: number;
  roamWaitMaxSeconds?: number;
  roamMaxRetries?: number;
  tileContactRadius?: number;
  canStandAt?: (x: number, y: number) => boolean;
  hasLineOfSight?: (x0: number, y0: number, x1: number, y1: number) => boolean;
  wanderStates?: Record<string, EnemyWanderState>;
  rng?: () => number;
}

export interface TickFreeRoamEnemiesResult {
  liveEnemies: AiLiveEnemyInstance[];
  encounters: Record<string, CombatEncounter>;
  wanderStates: Record<string, EnemyWanderState>;
  joinedPlacements: Array<{ encounterId: string; placementId: string }>;
}

export function tickFreeRoamEnemies(
  input: TickFreeRoamEnemiesInput
): TickFreeRoamEnemiesResult {
  const rng = input.rng ?? Math.random;
  const chaseSpeed = input.chaseSpeed ?? DEFAULT_CHASE_SPEED;
  const wanderSpeed = input.wanderSpeed ?? DEFAULT_WANDER_SPEED;
  const defaultGraceSeconds = Math.max(0, input.chaseGraceSeconds ?? 1.0);
  const defaultRoamMinR = Math.max(0.25, input.roamMinRadius ?? 1.0);
  const defaultRoamMaxR = Math.max(defaultRoamMinR, input.roamMaxRadius ?? 3.0);
  const defaultWaitMin = Math.max(0, input.roamWaitMinSeconds ?? 0.8);
  const defaultWaitMax = Math.max(defaultWaitMin, input.roamWaitMaxSeconds ?? 2.0);
  const defaultMaxRetries = Math.max(1, Math.floor(input.roamMaxRetries ?? 5));
  const tileContactRadius = input.tileContactRadius ?? DEFAULT_TILE_CONTACT_RADIUS;
  const canStandAt = input.canStandAt ?? (() => true);
  const dtSeconds =
    Number.isFinite(input.dtSeconds) && input.dtSeconds > 0 ? input.dtSeconds : 0;

  const nextWanderStates: Record<string, EnemyWanderState> = {};
  if (input.wanderStates) {
    for (const [k, v] of Object.entries(input.wanderStates)) {
      nextWanderStates[k] = { ...v };
    }
  }

  const nextEncounters: Record<string, CombatEncounter> = {};
  for (const [k, enc] of Object.entries(input.encounters)) {
    nextEncounters[k] = {
      ...enc,
      pendingJoiners: [...enc.pendingJoiners],
    };
  }

  const mapEncounters = Object.values(nextEncounters).filter(
    (e) => e.mapId === input.mapId && e.victoryResult == null
  );
  const nextLiveEnemies: AiLiveEnemyInstance[] = [];
  const joinedPlacements: Array<{ encounterId: string; placementId: string }> = [];

  for (const foe of input.liveEnemies) {
    let fx = foe.x;
    let fy = foe.y;
    let chasing = foe.chasing;
    let facing = foe.facing;

    if (foe.roamMode === 'wander_chase') {
      const graceSeconds = Math.max(0, foe.chaseGraceSeconds ?? defaultGraceSeconds);
      const minR = Math.max(0.25, foe.roamMinRadius ?? defaultRoamMinR);
      const maxR = Math.max(minR, foe.roamMaxRadius ?? defaultRoamMaxR);
      const waitMin = Math.max(0, foe.roamWaitMinSeconds ?? defaultWaitMin);
      const waitMax = Math.max(waitMin, foe.roamWaitMaxSeconds ?? defaultWaitMax);
      const maxRetries = Math.max(1, Math.floor(foe.roamMaxRetries ?? defaultMaxRetries));

      const w: EnemyWanderState = nextWanderStates[foe.id] ?? {
        dx: 0,
        dy: 0,
        timer: 0,
      };
      nextWanderStates[foe.id] = w;

      const target = selectFreeRoamChaseTarget(foe, input.heroWorlds, input.mapId, {
        sightRange: input.sightRange,
        useSightCone: input.useSightCone,
        hasLineOfSight: input.hasLineOfSight,
      });

      if (target) {
        chasing = true;
        w.lastSeenX = target.x;
        w.lastSeenY = target.y;
        w.losGraceRemaining = graceSeconds;
        w.targetX = null;
        w.targetY = null;
        w.waitTimer = 0;

        const dLen = Math.hypot(target.x - fx, target.y - fy) || 1;
        const exDir = (target.x - fx) / dLen;
        const eyDir = (target.y - fy) / dLen;
        if (canStandAt(fx + exDir * chaseSpeed * dtSeconds, fy)) {
          fx += exDir * chaseSpeed * dtSeconds;
        }
        if (canStandAt(fx, fy + eyDir * chaseSpeed * dtSeconds)) {
          fy += eyDir * chaseSpeed * dtSeconds;
        }
        facing = dirFromDelta(exDir, eyDir, facing);
      } else {
        const hasGrace =
          foe.chasing &&
          (w.losGraceRemaining ?? 0) > 0 &&
          w.lastSeenX !== undefined &&
          w.lastSeenY !== undefined;

        if (hasGrace) {
          const nextGrace = Math.max(0, (w.losGraceRemaining ?? 0) - dtSeconds);
          w.losGraceRemaining = nextGrace;
          if (nextGrace > 0) {
            chasing = true;
            const dToLast = Math.hypot((w.lastSeenX as number) - fx, (w.lastSeenY as number) - fy);
            if (dToLast > 0.12) {
              const exDir = ((w.lastSeenX as number) - fx) / dToLast;
              const eyDir = ((w.lastSeenY as number) - fy) / dToLast;
              const step = Math.min(dToLast, chaseSpeed * dtSeconds);
              if (canStandAt(fx + exDir * step, fy)) {
                fx += exDir * step;
              }
              if (canStandAt(fx, fy + eyDir * step)) {
                fy += eyDir * step;
              }
              facing = dirFromDelta(exDir, eyDir, facing);
            }
          } else {
            chasing = false;
            w.lastSeenX = undefined;
            w.lastSeenY = undefined;
            w.losGraceRemaining = 0;
          }
        } else {
          chasing = false;
          w.lastSeenX = undefined;
          w.lastSeenY = undefined;
          w.losGraceRemaining = 0;
        }

        if (!chasing) {
          if ((w.waitTimer ?? 0) > 0) {
            w.waitTimer = Math.max(0, (w.waitTimer ?? 0) - dtSeconds);
          } else {
            if (w.targetX == null || w.targetY == null) {
              let foundTarget = false;
              for (let attempt = 0; attempt < maxRetries; attempt += 1) {
                const angle = rng() * Math.PI * 2;
                const radius = minR + rng() * Math.max(0, maxR - minR);
                const candX = fx + Math.cos(angle) * radius;
                const candY = fy + Math.sin(angle) * radius;
                if (canWalkStraightLine(fx, fy, candX, candY, canStandAt)) {
                  w.targetX = candX;
                  w.targetY = candY;
                  w.dx = Math.cos(angle);
                  w.dy = Math.sin(angle);
                  foundTarget = true;
                  break;
                }
              }
              if (!foundTarget) {
                w.targetX = null;
                w.targetY = null;
                w.dx = 0;
                w.dy = 0;
                w.waitTimer = waitMin + rng() * Math.max(0, waitMax - waitMin);
              }
            }

            if (w.targetX != null && w.targetY != null) {
              const dist = Math.hypot(w.targetX - fx, w.targetY - fy);
              const step = wanderSpeed * dtSeconds;
              if (dist <= Math.max(0.08, step)) {
                if (canStandAt(w.targetX, w.targetY)) {
                  fx = w.targetX;
                  fy = w.targetY;
                }
                w.targetX = null;
                w.targetY = null;
                w.dx = 0;
                w.dy = 0;
                w.waitTimer = waitMin + rng() * Math.max(0, waitMax - waitMin);
              } else {
                const ux = (w.targetX - fx) / dist;
                const uy = (w.targetY - fy) / dist;
                const nx = fx + ux * step;
                const ny = fy + uy * step;
                if (canStandAt(nx, ny)) {
                  fx = nx;
                  fy = ny;
                  facing = dirFromDelta(ux, uy, facing);
                } else {
                  w.targetX = null;
                  w.targetY = null;
                  w.dx = 0;
                  w.dy = 0;
                  w.waitTimer = waitMin + rng() * Math.max(0, waitMax - waitMin);
                }
              }
            }
          }
        }
      }
    }

    const updatedFoe: AiLiveEnemyInstance = {
      ...foe,
      x: fx,
      y: fy,
      chasing,
      facing,
    };

    let matchedEncounter: CombatEncounter | undefined;
    for (const enc of mapEncounters) {
      const distToTile = Math.hypot(fx - enc.combatTile.x, fy - enc.combatTile.y);
      if (distToTile < tileContactRadius) {
        matchedEncounter = enc;
        break;
      }
    }

    if (matchedEncounter) {
      const alreadyQueued = matchedEncounter.pendingJoiners.some(
        (j) => j.kind === 'monster' && j.placementId === updatedFoe.id
      );
      if (!alreadyQueued) {
        const pending: PendingJoiner = {
          id: `join_enemy_${updatedFoe.id}_${matchedEncounter.actionSeq}`,
          kind: 'monster',
          placementId: updatedFoe.id,
          enemyIds: [...updatedFoe.enemyIds],
          enqueuedAtAction: matchedEncounter.actionSeq,
        };
        matchedEncounter.pendingJoiners.push(pending);
      }
      joinedPlacements.push({
        encounterId: matchedEncounter.encounterId,
        placementId: updatedFoe.id,
      });
    } else {
      nextLiveEnemies.push(updatedFoe);
    }
  }

  return {
    liveEnemies: nextLiveEnemies,
    encounters: nextEncounters,
    wanderStates: nextWanderStates,
    joinedPlacements,
  };
}

export function enqueueHeroTileJoiner(
  encounter: CombatEncounter,
  heroWorld: HeroWorldState,
  tileContactRadius: number = DEFAULT_TILE_CONTACT_RADIUS
): { enqueued: boolean; encounter: CombatEncounter } {
  if (heroWorld.encounterId !== null || heroWorld.mapId !== encounter.mapId) {
    return { enqueued: false, encounter };
  }

  const dist = Math.hypot(
    heroWorld.x - encounter.combatTile.x,
    heroWorld.y - encounter.combatTile.y
  );
  if (dist >= tileContactRadius) {
    return { enqueued: false, encounter };
  }

  const alreadyQueued = encounter.pendingJoiners.some(
    (j) => j.kind === 'hero' && j.heroId === heroWorld.heroId
  );
  const alreadyInCombat = encounter.combatants.some(
    (c) => c.kind === 'hero' && c.instanceId === heroWorld.heroId
  );
  if (alreadyQueued || alreadyInCombat) {
    return { enqueued: false, encounter };
  }

  const joiner: PendingJoiner = {
    id: `join_hero_${heroWorld.heroId}_${encounter.actionSeq}`,
    kind: 'hero',
    heroId: heroWorld.heroId,
    enqueuedAtAction: encounter.actionSeq,
  };

  return {
    enqueued: true,
    encounter: {
      ...encounter,
      pendingJoiners: [...encounter.pendingJoiners, joiner],
    },
  };
}

export function insertIntoTurnQueueByAdvantage(
  combatants: CombatantState[],
  currentTurnIndex: number,
  joiner: CombatantState,
  advantageState: EncounterAdvantageState,
  normalInsertOffset: number = 0
): { combatants: CombatantState[]; turnIndex: number; insertIndex: number } {
  if (combatants.length === 0) {
    return {
      combatants: [joiner],
      turnIndex: 0,
      insertIndex: 0,
    };
  }

  const safeCurrent = Number.isFinite(currentTurnIndex) ? currentTurnIndex : 0;
  const clampedCurrent = Math.max(0, Math.min(combatants.length - 1, safeCurrent));
  let insertIndex: number;

  if (advantageState === 'advantage') {
    if (combatants[clampedCurrent]?.kind === joiner.kind) {
      let end = clampedCurrent;
      while (end + 1 < combatants.length && combatants[end + 1].kind === joiner.kind) {
        end++;
      }
      insertIndex = end + 1;
    } else {
      const firstBlockIdx = combatants.findIndex((c) => c.kind === joiner.kind);
      if (firstBlockIdx >= 0) {
        let end = firstBlockIdx;
        while (end + 1 < combatants.length && combatants[end + 1].kind === joiner.kind) {
          end++;
        }
        insertIndex = end + 1;
      } else {
        insertIndex = Math.max(0, Math.min(combatants.length, clampedCurrent + 1));
      }
    }
  } else if (advantageState === 'normal') {
    insertIndex = Math.max(0, Math.min(combatants.length, clampedCurrent + 1 + normalInsertOffset));
  } else {
    // disadvantage: append to the very bottom of the turn order list
    insertIndex = combatants.length;
  }

  const nextCombatants = [
    ...combatants.slice(0, insertIndex),
    joiner,
    ...combatants.slice(insertIndex),
  ];

  const nextTurnIndex =
    insertIndex <= clampedCurrent ? clampedCurrent + 1 : clampedCurrent;

  return {
    combatants: nextCombatants,
    turnIndex: nextTurnIndex,
    insertIndex,
  };
}

export interface DrainPendingJoinersInput {
  encounter: CombatEncounter;
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  enemyCatalog: Monster[];
  globalVars?: Record<string, VariableState>;
  inventory?: AwardedItem[];
  rng?: () => number;
}

export interface DrainPendingJoinersResult {
  encounter: CombatEncounter;
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  ambushEvents: AmbushEventPayload[];
  globalVars: Record<string, VariableState>;
  inventory: AwardedItem[];
  goldDelta: number;
  logs: string[];
}

export function drainPendingJoinersPostAction(
  input: DrainPendingJoinersInput
): DrainPendingJoinersResult {
  const rng = input.rng ?? Math.random;
  let curGlobalVars: Record<string, VariableState> = { ...(input.globalVars ?? {}) };
  let curInventory: AwardedItem[] = (input.inventory ?? []).map((e) => ({ ...e }));

  if (input.encounter.pendingJoiners.length === 0) {
    return {
      encounter: input.encounter,
      heroWorlds: input.heroWorlds,
      heroes: input.heroes,
      ambushEvents: [],
      globalVars: curGlobalVars,
      inventory: curInventory,
      goldDelta: 0,
      logs: [],
    };
  }

  let combatants = [...input.encounter.combatants];
  let turnIndex = input.encounter.turnIndex;
  const nextHeroWorlds: Record<string, HeroWorldState> = { ...input.heroWorlds };
  const ambushEvents: AmbushEventPayload[] = [];
  const logs: string[] = [];
  let goldDelta = 0;
  let normalInsertOffset = 0;
  let isBoss = input.encounter.isBoss;
  const pulledPlacementIdSet = new Set<string>(input.encounter.pulledPlacementIds ?? []);

  for (const joiner of input.encounter.pendingJoiners) {
    if (joiner.kind === 'hero' && joiner.heroId) {
      const heroTemplate = input.heroes.find((h) => h.instanceId === joiner.heroId);
      if (!heroTemplate) continue;
      if (combatants.some((c) => c.kind === 'hero' && c.instanceId === joiner.heroId)) {
        continue;
      }

      if (nextHeroWorlds[joiner.heroId]) {
        nextHeroWorlds[joiner.heroId] = {
          ...nextHeroWorlds[joiner.heroId],
          encounterId: input.encounter.encounterId,
        };
      }

      const joiningHero: CombatantState = {
        ...heroTemplate,
        encounterId: input.encounter.encounterId,
      };

      const inserted = insertIntoTurnQueueByAdvantage(
        combatants,
        turnIndex,
        joiningHero,
        input.encounter.advantageState,
        normalInsertOffset
      );
      combatants = inserted.combatants;
      turnIndex = inserted.turnIndex;
      if (input.encounter.advantageState === 'normal') {
        normalInsertOffset += 1;
      }

      if (joiningHero.currentHp > 0) {
        // SP-weighted ambush coin flip
        const headsChancePct = computeSpHeadsChancePct(
          joiningHero.currentSp ?? 0,
          joiningHero.maxSp ?? 0,
          joiningHero.minSp ?? 0
        );
        const coinResult = tossCoin(rng, headsChancePct);
        const livingEnemies = combatants.filter((c) => c.kind === 'monster' && c.currentHp > 0);

        if (coinResult === 'Heads' && livingEnemies.length > 0) {
          const targetIdx = Math.min(
            livingEnemies.length - 1,
            Math.max(0, Math.floor(rng() * livingEnemies.length))
          );
          const targetEnemy = livingEnemies[targetIdx];
          const ambushLogs: string[] = [];

          if (joiningHero.onAmbush && joiningHero.onAmbush.length > 0) {
            const res = executeEffectBlocks(
              joiningHero.onAmbush,
              joiningHero.instanceId,
              targetEnemy.instanceId,
              combatants,
              rng,
              curGlobalVars,
              curInventory
            );
            combatants = res.updatedCombatants;
            curGlobalVars = res.updatedGlobalVars;
            curInventory = res.updatedInventory;
            goldDelta += res.goldDelta;
            ambushLogs.push(...res.logs);
            logs.push(...res.logs);
          }

          ambushEvents.push({
            id: `ambush_${input.encounter.encounterId}_${input.encounter.actionSeq}_${joiningHero.instanceId}`,
            encounterId: input.encounter.encounterId,
            heroId: joiningHero.instanceId,
            heroName: joiningHero.name,
            targetEnemyId: targetEnemy.instanceId,
            targetEnemyName: targetEnemy.name,
            coinResult: 'Heads',
            headsChancePct,
            ambushTriggered: true,
            logs: ambushLogs,
          });
        } else {
          ambushEvents.push({
            id: `ambush_${input.encounter.encounterId}_${input.encounter.actionSeq}_${joiningHero.instanceId}`,
            encounterId: input.encounter.encounterId,
            heroId: joiningHero.instanceId,
            heroName: joiningHero.name,
            targetEnemyId: livingEnemies[0]?.instanceId ?? '',
            targetEnemyName: livingEnemies[0]?.name ?? '',
            coinResult,
            headsChancePct,
            ambushTriggered: false,
            logs: [],
          });
        }

        // Always execute onCombatEnter upon entry (primaryTargetId = undefined)
        const latestHero = combatants.find((c) => c.instanceId === joiningHero.instanceId);
        if (latestHero?.onCombatEnter && latestHero.onCombatEnter.length > 0) {
          const res = executeEffectBlocks(
            latestHero.onCombatEnter,
            latestHero.instanceId,
            undefined,
            combatants,
            rng,
            curGlobalVars,
            curInventory
          );
          combatants = res.updatedCombatants;
          curGlobalVars = res.updatedGlobalVars;
          curInventory = res.updatedInventory;
          goldDelta += res.goldDelta;
          logs.push(...res.logs);
        }
      }
    } else if (joiner.kind === 'monster') {
      const enemyIds = joiner.enemyIds ?? [];
      const placementId = joiner.placementId ?? joiner.id;
      if (joiner.placementId) {
        pulledPlacementIdSet.add(joiner.placementId);
      }
      const spawned = spawnEnemyCombatantsFromInstance(
        enemyIds,
        input.enemyCatalog,
        input.encounter.encounterId,
        `${placementId}_a${joiner.enqueuedAtAction}`,
        rng
      );

      if (
        !isBoss &&
        spawned.some((e) => input.enemyCatalog.find((t) => t.id === e.sourceId)?.tier === 'boss')
      ) {
        isBoss = true;
      }

      for (const enemyCombatant of spawned) {
        const inserted = insertIntoTurnQueueByAdvantage(
          combatants,
          turnIndex,
          enemyCombatant,
          input.encounter.advantageState,
          normalInsertOffset
        );
        combatants = inserted.combatants;
        turnIndex = inserted.turnIndex;
        if (input.encounter.advantageState === 'normal') {
          normalInsertOffset += 1;
        }
      }
    }
  }

  const combatantHeroMap = new Map<string, CombatantState>();
  for (const c of combatants) {
    if (c.kind === 'hero') {
      combatantHeroMap.set(c.instanceId, c);
    }
  }
  const nextHeroes = input.heroes.map((h) => combatantHeroMap.get(h.instanceId) ?? h);

  return {
    encounter: {
      ...input.encounter,
      combatants,
      turnIndex,
      pendingJoiners: [],
      isBoss,
      pulledPlacementIds: Array.from(pulledPlacementIdSet),
    },
    heroWorlds: nextHeroWorlds,
    heroes: nextHeroes,
    ambushEvents,
    globalVars: curGlobalVars,
    inventory: curInventory,
    goldDelta,
    logs,
  };
}

export interface ReconnectHeroToHostInput {
  heroId: string;
  controllerId: string;
  hostHeroId: string;
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  encounters: Record<string, CombatEncounter>;
}

export interface ReconnectHeroToHostResult {
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  encounters: Record<string, CombatEncounter>;
  queuedForEncounterId: string | null;
}

export function reconnectHeroToHost(
  input: ReconnectHeroToHostInput
): ReconnectHeroToHostResult {
  const hostHw = input.heroWorlds[input.hostHeroId];
  const existingHw = input.heroWorlds[input.heroId];

  if (!hostHw || !existingHw) {
    return {
      heroWorlds: input.heroWorlds,
      heroes: input.heroes,
      encounters: input.encounters,
      queuedForEncounterId: null,
    };
  }

  const targetEncounterId = hostHw.encounterId;
  const targetEncounter =
    targetEncounterId !== null ? input.encounters[targetEncounterId] : undefined;

  const alreadyInTargetEncounter =
    targetEncounter !== undefined &&
    targetEncounter.combatants.some(
      (c) => c.kind === 'hero' && c.instanceId === input.heroId
    );

  const nextHw: HeroWorldState = {
    ...existingHw,
    controllerId: input.controllerId,
    mapId: hostHw.mapId,
    x: hostHw.x,
    y: hostHw.y,
    facing: hostHw.facing,
    encounterId: alreadyInTargetEncounter ? targetEncounterId : null,
  };

  const nextHeroWorlds: Record<string, HeroWorldState> = {
    ...input.heroWorlds,
    [input.heroId]: nextHw,
  };

  const nextHeroes = input.heroes.map((h) =>
    h.instanceId === input.heroId
      ? {
          ...h,
          controllerId: input.controllerId,
          encounterId: nextHw.encounterId,
        }
      : h
  );

  let nextEncounters: Record<string, CombatEncounter> = { ...input.encounters };
  let encountersChanged = false;
  let queuedForEncounterId: string | null = null;

  for (const [encId, enc] of Object.entries(input.encounters)) {
    if (encId === targetEncounterId) continue;

    const hasGhostCombatant = enc.combatants.some(
      (c) => c.kind === 'hero' && c.instanceId === input.heroId
    );
    const hasGhostJoiner = enc.pendingJoiners.some(
      (j) => j.kind === 'hero' && j.heroId === input.heroId
    );

    if (!hasGhostCombatant && !hasGhostJoiner) continue;

    let nextTurnIndex = enc.turnIndex;
    const nextCombatants: CombatantState[] = [];
    for (let i = 0; i < enc.combatants.length; i++) {
      const c = enc.combatants[i];
      if (c.kind === 'hero' && c.instanceId === input.heroId) {
        if (i < nextTurnIndex) {
          nextTurnIndex -= 1;
        }
        continue;
      }
      nextCombatants.push(c);
    }
    if (nextCombatants.length === 0) {
      nextTurnIndex = 0;
    } else {
      nextTurnIndex = Math.max(0, Math.min(nextCombatants.length - 1, nextTurnIndex));
    }

    const nextPendingJoiners = enc.pendingJoiners.filter(
      (j) => !(j.kind === 'hero' && j.heroId === input.heroId)
    );

    const hasRemainingHero =
      nextCombatants.some((c) => c.kind === 'hero') ||
      nextPendingJoiners.some((j) => j.kind === 'hero');
    if (!hasRemainingHero) {
      delete nextEncounters[encId];
    } else {
      nextEncounters[encId] = {
        ...enc,
        combatants: nextCombatants,
        turnIndex: nextTurnIndex,
        pendingJoiners: nextPendingJoiners,
      };
    }
    encountersChanged = true;
  }

  if (targetEncounter && alreadyInTargetEncounter) {
    nextEncounters[targetEncounter.encounterId] = {
      ...targetEncounter,
      combatants: targetEncounter.combatants.map((c) =>
        c.kind === 'hero' && c.instanceId === input.heroId
          ? { ...c, controllerId: input.controllerId }
          : c
      ),
    };
    encountersChanged = true;
  } else if (targetEncounter && !alreadyInTargetEncounter) {
    const alreadyQueued = targetEncounter.pendingJoiners.some(
      (j) => j.kind === 'hero' && j.heroId === input.heroId
    );
    if (!alreadyQueued) {
      const joiner: PendingJoiner = {
        id: `join_hero_${input.heroId}_${targetEncounter.actionSeq}`,
        kind: 'hero',
        heroId: input.heroId,
        enqueuedAtAction: targetEncounter.actionSeq,
      };
      nextEncounters[targetEncounter.encounterId] = {
        ...targetEncounter,
        pendingJoiners: [...targetEncounter.pendingJoiners, joiner],
      };
      encountersChanged = true;
    }
    queuedForEncounterId = targetEncounter.encounterId;
  }

  if (!encountersChanged) {
    nextEncounters = input.encounters;
  }

  return {
    heroWorlds: nextHeroWorlds,
    heroes: nextHeroes,
    encounters: nextEncounters,
    queuedForEncounterId,
  };
}
