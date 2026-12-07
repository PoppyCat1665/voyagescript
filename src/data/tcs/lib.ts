/**
 * Shared authoring helpers for the "Threshold Containment Services" (TCS) campaign.
 *
 * Everything here is pure data-building: it produces plain `Scenario` pieces that
 * `scenarioIO.scenarioToZipBlob` can serialise into a `.vss` file.
 */
import { scriptToBlocks } from '../../engine/scriptCodec';
import type {
  Chest,
  Monster,
  EffectBlock,
  MonsterSkillStep,
  MonsterTargetRule,
  ItemRarity,
  ItemType,
  LootItem,
  MapPlacement,
  ScenarioMap,
  Skill,
  SkillAttackType,
  SkillParticleRef,
  SkillTarget,
  TerrainType,
} from '../../types/scenario';

// ---------------------------------------------------------------------------
// Script DSL
// ---------------------------------------------------------------------------

/** Parses the VoyageScript text DSL into effect blocks. Throws on any error so bad content fails fast. */
export function S(script: string, label = 'script'): EffectBlock[] {
  const trimmed = script
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
  // Strip common leading indentation so template literals can be indented naturally.
  const lines = trimmed.split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  const dedented = lines.map((l) => l.slice(cut)).join('\n');
  const { blocks, errors } = scriptToBlocks(dedented);
  if (errors.length > 0) {
    throw new Error(`[tcs] ${label}: ${errors.join(' | ')}\n---\n${dedented}`);
  }
  return blocks;
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

export interface SkillSpec {
  id: string;
  name: string;
  description: string;
  target?: SkillTarget;
  attackType?: SkillAttackType;
  manaCost?: number;
  spCost?: number;
  cooldownTurns?: number;
  particle?: SkillParticleRef;
  script: string;
}

export function skill(spec: SkillSpec): Skill {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    target: spec.target ?? 'single_monster',
    attackType: spec.attackType,
    manaCost: spec.manaCost,
    spCost: spec.spCost,
    cooldownTurns: spec.cooldownTurns,
    particleRef: spec.particle,
    blocks: S(spec.script, `skill ${spec.id}`),
  };
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

export type EnemyKind = 'standard' | 'miniboss' | 'boss';

export interface EnemySpec {
  id: string;
  name: string;
  kind: EnemyKind;
  /** 1..5 — which wing this enemy lives in (used for default XP / gold). */
  wing: 1 | 2 | 3 | 4 | 5;
  level?: number;
  hp: number;
  ac?: number;
  initiativeBonus?: number;
  description: string;
  xp?: number;
  gold?: number;
  /** SP the enemy starts at (default 0). Bosses may start higher to make early coin flips harsher. */
  startSp?: number;
  skills: Skill[];
  loot?: LootItem[];
  onCombatStart?: string;
  onTurnStart?: string;
  onTurnEnd?: string;
  /** Script run when the encounter is won (e.g. complete_campaign on the final boss). */
  onCombatEnd?: string;
  /** Script run when this enemy is defeated (HP drops to 0). */
  onDefeat?: string;
}

/** Default reward curve per wing/tier. Tuned together with the hero XP curve in `core.ts`. */
export const XP_BY_KIND: Record<EnemyKind, number[]> = {
  standard: [22, 30, 40, 52, 66],
  miniboss: [70, 90, 115, 145, 180],
  boss: [140, 180, 230, 290, 360],
};
export const GOLD_BY_KIND: Record<EnemyKind, number[]> = {
  standard: [8, 11, 14, 18, 22],
  miniboss: [30, 40, 52, 66, 80],
  boss: [60, 80, 100, 130, 170],
};

export function enemy(spec: EnemySpec): Monster {
  const tier: Monster['tier'] =
    spec.kind === 'boss' ? 'boss' : spec.kind === 'miniboss' ? 'elite' : 'standard';
  const w = spec.wing - 1;
  const normalizedSkills = spec.skills.map((sk) => {
    if (sk.target === 'single_monster') return { ...sk, target: 'single_hero' as const };
    if (sk.target === 'all_monsters') return { ...sk, target: 'all_heroes' as const };
    if (sk.target === 'random_monster') return { ...sk, target: 'random_hero' as const };
    return sk;
  });
  return {
    id: spec.id,
    name: spec.name,
    tier,
    level: spec.level ?? spec.wing + (spec.kind === 'standard' ? 1 : spec.kind === 'miniboss' ? 2 : 3),
    xpReward: spec.xp ?? XP_BY_KIND[spec.kind][w],
    goldReward: spec.gold ?? GOLD_BY_KIND[spec.kind][w],
    lootDrops: spec.loot ?? [],
    encounterBehavior: spec.kind === 'standard' ? 'ambushable' : 'direct_fight',
    maxHp: spec.hp,
    maxSp: 45,
    minSp: -45,
    startSp: spec.startSp ?? 0,
    maxMana: 50,
    ac: spec.ac ?? 10 + spec.wing * 2,
    initiativeBonus: spec.initiativeBonus ?? 2 + spec.wing,
    description: spec.description,
    combatSkills: normalizedSkills,
    onCombatStart: spec.onCombatStart ? S(spec.onCombatStart, `${spec.id}.onCombatStart`) : undefined,
    onTurnStart: spec.onTurnStart ? S(spec.onTurnStart, `${spec.id}.onTurnStart`) : undefined,
    onTurnEnd: spec.onTurnEnd ? S(spec.onTurnEnd, `${spec.id}.onTurnEnd`) : undefined,
    onCombatEnd: spec.onCombatEnd ? S(spec.onCombatEnd, `${spec.id}.onCombatEnd`) : undefined,
    onDefeat: spec.onDefeat ? S(spec.onDefeat, `${spec.id}.onDefeat`) : undefined,
  };
}

/** Builds an ordered, looping skill sequence for one enemy slot in a map enemy placement. */
export function seq(
  ownerKey: string,
  steps: Array<string | [string, MonsterTargetRule]>
): MonsterSkillStep[] {
  return steps.map((st, i) => {
    const [skillId, rule] = typeof st === 'string' ? [st, undefined] : st;
    return { id: `${ownerKey}_s${i}`, skillId, targetRule: rule };
  });
}

// ---------------------------------------------------------------------------
// Items & chests
// ---------------------------------------------------------------------------

export interface ItemSpec {
  id: string;
  name: string;
  type: ItemType;
  rarity?: ItemRarity;
  description: string;
  qty?: [number, number];
  chance?: number;
  atk?: number;
  ac?: number;
  use?: string;
  teaches?: Skill;
  sellPrice?: number;
}

export function item(spec: ItemSpec): LootItem {
  return {
    id: spec.id,
    name: spec.name,
    type: spec.type,
    rarity: spec.rarity ?? 'common',
    description: spec.description,
    quantityMin: spec.qty?.[0] ?? 1,
    quantityMax: spec.qty?.[1] ?? spec.qty?.[0] ?? 1,
    dropChance: spec.chance ?? 100,
    atkBonus: spec.atk,
    acBonus: spec.ac,
    useBlocks: spec.use ? S(spec.use, `item ${spec.id}`) : undefined,
    teachesSkill: spec.teaches,
    sellPrice: spec.sellPrice,
  };
}

/** Returns a copy of `base` with a custom quantity / drop chance (for chests & enemy drops). */
export function stack(base: LootItem, qty: [number, number] | number = 1, chance = 100): LootItem {
  const [lo, hi] = Array.isArray(qty) ? qty : [qty, qty];
  return { ...base, quantityMin: lo, quantityMax: hi, dropChance: chance };
}

export interface ChestSpec {
  id: string;
  name: string;
  description: string;
  gold: [number, number];
  items: LootItem[];
  locked?: boolean;
  lockDc?: number;
}

export function chest(spec: ChestSpec): Chest {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    locked: spec.locked ?? false,
    lockDc: spec.lockDc,
    goldRange: { min: spec.gold[0], max: spec.gold[1] },
    items: spec.items,
  };
}

// ---------------------------------------------------------------------------
// Map builder
// ---------------------------------------------------------------------------

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class MapBuilder {
  readonly tiles: TerrainType[];
  readonly placements: MapPlacement[] = [];
  readonly id: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly wall: TerrainType;
  private bgmId?: string;

  constructor(
    id: string,
    name: string,
    width: number,
    height: number,
    wall: TerrainType,
    bgmId?: string
  ) {
    this.id = id;
    this.name = name;
    this.width = width;
    this.height = height;
    this.wall = wall;
    this.bgmId = bgmId;
    this.tiles = Array(width * height).fill(wall);
  }

  private inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  set(x: number, y: number, tile: TerrainType): this {
    if (this.inBounds(x, y)) this.tiles[y * this.width + x] = tile;
    return this;
  }

  get(x: number, y: number): TerrainType | undefined {
    return this.inBounds(x, y) ? this.tiles[y * this.width + x] : undefined;
  }

  /** Fills a rectangle (carves a room / floor patch). */
  fill(r: Rect, tile: TerrainType): this {
    for (let yy = r.y; yy < r.y + r.h; yy++) {
      for (let xx = r.x; xx < r.x + r.w; xx++) this.set(xx, yy, tile);
    }
    return this;
  }

  /** Carves an L-shaped corridor (horizontal first, then vertical) of the given thickness. */
  corridor(x1: number, y1: number, x2: number, y2: number, tile: TerrainType, thickness = 2): this {
    const t = thickness;
    const xs = Math.min(x1, x2);
    const xe = Math.max(x1, x2);
    this.fill({ x: xs, y: y1, w: xe - xs + t, h: t }, tile);
    const ys = Math.min(y1, y2);
    const ye = Math.max(y1, y2);
    this.fill({ x: x2, y: ys, w: t, h: ye - ys + t }, tile);
    return this;
  }

  place(p: MapPlacement): this {
    this.placements.push(p);
    return this;
  }

  build(): ScenarioMap {
    return {
      id: this.id,
      name: this.name,
      width: this.width,
      height: this.height,
      bgmId: this.bgmId,
      tiles: this.tiles,
      placements: this.placements,
    };
  }
}

// ---------------------------------------------------------------------------
// Placement shorthands
// ---------------------------------------------------------------------------

export const P = {
  hero(id: string, refId: string, x: number, y: number): MapPlacement {
    return { id, kind: 'hero', refId, x, y, label: 'Field Trainee' };
  },
  chest(id: string, chestId: string, x: number, y: number, label = 'Supply Locker'): MapPlacement {
    return { id, kind: 'chest', refId: chestId, x, y, label };
  },
  portal(
    id: string,
    toMapId: string,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    label: string
  ): MapPlacement {
    return { id, kind: 'portal', refId: toMapId, x, y, targetX, targetY, label };
  },
  savepoint(id: string, x: number, y: number, label: string, narrative?: string): MapPlacement {
    return { id, kind: 'savepoint', refId: 'savepoint', x, y, label, eventNarrative: narrative };
  },
  deco(
    id: string,
    decorationId: string,
    x: number,
    y: number,
    opts: Partial<MapPlacement> = {}
  ): MapPlacement {
    return { id, kind: 'decoration', refId: decorationId, decorationId, x, y, ...opts };
  },
  /** Narrative event popup (lore plaque, note, graffiti…). Interact with [E]. */
  lore(id: string, x: number, y: number, title: string, text: string, label = 'Read'): MapPlacement {
    return {
      id,
      kind: 'event',
      refId: id,
      x,
      y,
      label,
      eventTitle: title,
      eventNarrative: text,
      eventChoices: [],
      persistAfterResolve: true,
    };
  },
  /** One-use recovery node: runs `script` on the hero when interacted with. */
  recovery(
    id: string,
    decorationId: string,
    x: number,
    y: number,
    title: string,
    text: string,
    script: string,
    label = 'Use'
  ): MapPlacement {
    return {
      id,
      kind: 'decoration',
      refId: decorationId,
      decorationId,
      x,
      y,
      label,
      interactable: true,
      passable: false,
      persistAfterResolve: false,
      eventTitle: title,
      eventNarrative: text,
      eventChoices: [],
      onInteractBlocks: S(script, `recovery ${id}`),
    };
  },
  /** Roaming patrol (wander + chase). */
  patrol(
    id: string,
    enemyIds: string[],
    x: number,
    y: number,
    label: string,
    opts: Partial<MapPlacement> = {}
  ): MapPlacement {
    return {
      id,
      kind: 'enemy',
      refId: enemyIds[0],
      enemyIds,
      ambushable: true,
      roamMode: 'wander_chase',
      aggroRadius: 2.5,
      x,
      y,
      label,
      ...opts,
    };
  },
  /** Roaming spawn zone supporting multi-enemy spawnGroups. */
  spawnZone(
    id: string,
    groups: string[][],
    x: number,
    y: number,
    opts: { count?: number; radius?: number; minPlayerDist?: number; respawnSeconds?: number; disabledWhenDefeatedId?: string; label?: string } = {}
  ): MapPlacement {
    const first = groups[0]?.[0] ?? '';
    return {
      id,
      kind: 'spawn_zone',
      refId: first,
      enemyIds: Array.from(new Set(groups.flat())),
      spawnGroups: groups,
      spawnCount: opts.count ?? groups.length,
      spawnRadius: opts.radius ?? 5,
      minPlayerDist: opts.minPlayerDist ?? 3,
      spawnRespawnSeconds: opts.respawnSeconds,
      spawnDisabledWhenDefeatedId: opts.disabledWhenDefeatedId,
      x,
      y,
      label: opts.label ?? 'Monster Spawn Zone',
    };
  },
  /** Stationary guardian (miniboss / boss). Direct fight, no ambush. */
  guardian(
    id: string,
    enemyIds: string[],
    x: number,
    y: number,
    label: string,
    bgmId: string | undefined,
    opts: Partial<MapPlacement> = {}
  ): MapPlacement {
    return {
      id,
      kind: 'enemy',
      refId: enemyIds[0],
      enemyIds,
      ambushable: false,
      roamMode: 'stationary',
      aggroRadius: 3,
      battleBgmId: bgmId,
      x,
      y,
      label,
      ...opts,
    };
  },
};
