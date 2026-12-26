import type { AiDmSessionData } from './aiDm';

export type BuiltinTargetScope =
  | 'target'
  | 'self'
  | 'all_monsters'
  | 'all_heroes'
  | 'ran_monster'
  | 'ran_hero'
  | 'ran_all'
  | 'lowest_hp_ally'
  | 'lowest_sp_ally'
  | 'lowest_mana_ally';

export type TargetScope = BuiltinTargetScope | (string & {});

export type StatKey = 'ac' | 'atk';

export type TerrainType = 'grass' | 'stone' | 'wall' | 'water' | 'lava' | 'door' | 'trap' | (string & {});

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'texture' | 'audio' | 'sfx' | 'music';
  mimeType: string;
  dataUrl: string;
  createdAt: string;
}

export type ParticleShape =
  | 'soft_glow'
  | 'spark'
  | 'square'
  | 'ring'
  | 'smoke_puff'
  | 'leaf'
  | 'snowflake'
  | 'streak'
  | 'dust_mote'
  | 'custom_sprite';
export type ParticleBlendMode = 'source-over' | 'lighter';

export type TrailStyle = 'ribbon' | 'ghost' | 'breadcrumb';
export type TrailGhostMode = 'tinted' | 'original';

export interface TrailConfig {
  enabled: boolean;
  style: TrailStyle;
  /** Minimum speed in px/sec before the trail activates (0 = always while moving). */
  minSpeed: number;
  /** Trail point / ghost / breadcrumb lifetime in seconds. */
  lifetime: number;
  /** Maximum number of points/ghosts retained per target. */
  maxPoints: number;
  /** Sampling interval in seconds for ghosts & breadcrumbs. */
  emitInterval: number;
  /** Start width (px) for ribbon, scale multiplier for ghost, or size (px) for breadcrumb. */
  widthStart: number;
  /** End width (px) / scale multiplier / size. */
  widthEnd: number;
  /** Start opacity (0..1). */
  opacityStart: number;
  /** End opacity (0..1). */
  opacityEnd: number;
  colorStart: string;
  colorEnd: string;
  blendMode: ParticleBlendMode;
  /** Ghost color mode: solid tinted silhouette vs translucent original color/sprite. */
  ghostMode?: TrailGhostMode;
  /** Shape used when style is 'breadcrumb'. */
  breadcrumbShape?: ParticleShape;
}

export interface ParticleEmitterConfig {
  id: string;
  name: string;
  // Motion
  loop: boolean;
  burstCount: number;
  emissionRate: number;
  lifetimeMin: number;
  lifetimeMax: number;
  angle: number;
  spread: number;
  speedStart: number;
  speedEnd: number;
  gravityX: number;
  gravityY: number;
  radialAccel: number;
  tangentialAccel: number;
  /** Sinusoidal cross-axis sway amplitude (px/s) for drifting snow, leaves, and dust. */
  swayAmplitude?: number;
  /** Sinusoidal sway frequency (Hz). */
  swayFrequency?: number;
  // Visuals
  shape: ParticleShape;
  customSpriteUrl?: string;
  sizeStart: number;
  sizeEnd: number;
  sizeVariance: number;
  spinStart: number;
  spinEnd: number;
  blendMode: ParticleBlendMode;
  // Color
  colorStart: string;
  alphaStart: number;
  colorEnd: string;
  alphaEnd: number;
  /** Optional trailing ribbon/ghost/breadcrumb attached to each emitted particle. */
  trail?: TrailConfig;
}

export interface ParticleEmitterRef {
  emitterId: string;
  offsetX?: number;
  offsetY?: number;
  rotation?: number;
  scale?: number;
}

export interface SkillParticleRef extends ParticleEmitterRef {
  mode?: 'impact' | 'caster' | 'projectile';
}

export interface ActiveParticleHazard {
  id: string;
  emitterId: string;
  mapId: string;
  x: number;
  y: number;
  remainingTurns: number;
}

export interface CustomTerrainDef {
  id: string;
  name: string;
  color: string;
  textureId?: string;
  particleRef?: ParticleEmitterRef;
  passable: boolean;
  passableCondition?: ConditionExpr;
  blocksSight?: boolean;
  speedMultiplier?: number;
  damageOnTouch?: number;
  touchCooldownSec?: number;
  onTouchSoundId?: string;
  onTouchBlocks?: EffectBlock[];
}

export type DoorCondition =
  | { kind: 'has_item'; itemName: string; minQty?: number; consumeKey?: boolean }
  | { kind: 'enemy_defeated'; placementId: string }
  | { kind: 'event_resolved'; placementId: string }
  | { kind: 'global_var'; varName: string; field?: string; op: CompareOp; value: number };

export interface ShopItem {
  id: string;
  price: number;
  item: LootItem;
}

export type MonsterTargetRule =
  | 'auto'
  | 'lowest_hp'
  | 'highest_hp'
  | 'random'
  | 'self'
  | 'lowest_hp_ally'
  | 'unbuffed_ally';

export interface MonsterSkillStep {
  id: string;
  skillId: string;
  targetRule?: MonsterTargetRule;
}

export interface MapPlacement {
  id: string;
  kind: 'hero' | 'enemy' | 'chest' | 'portal' | 'event' | 'door' | 'shop' | 'spawn_zone' | 'savepoint' | 'decoration' | 'npc';
  refId: string;
  npcId?: string;
  decorationId?: string;
  passable?: boolean;
  blocksSight?: boolean;
  interactable?: boolean;
  persistAfterResolve?: boolean;
  onInteractBlocks?: EffectBlock[];
  enemyIds?: string[];
  enemySkillSequences?: MonsterSkillStep[][];
  ambushable?: boolean;
  roamMode?: 'stationary' | 'wander_chase';
  aggroRadius?: number;
  chaseGraceSeconds?: number;
  roamMinRadius?: number;
  roamMaxRadius?: number;
  roamWaitMinSeconds?: number;
  roamWaitMaxSeconds?: number;
  roamMaxRetries?: number;
  battleBgmId?: string;
  fieldResonance?: FieldResonanceMode;
  spawnRadius?: number;
  spawnCount?: number;
  minPlayerDist?: number;
  spawnGroups?: string[][];
  spawnRespawnSeconds?: number;
  spawnDisabledWhenDefeatedId?: string;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  label?: string;
  eventTitle?: string;
  eventNarrative?: string;
  questKind?: 'main' | 'side';
  eventChoices?: SceneChoice[];
  doorCondition?: DoorCondition;
  shopName?: string;
  shopMode?: 'buy' | 'sell' | 'both';
  shopItems?: ShopItem[];
  particleRef?: ParticleEmitterRef;
  trail?: TrailConfig;
}

export type MapParticleDepth = 'below_entities' | 'above_entities';
export type MapParticleSpaceMode = 'screen' | 'anchored';

export interface MapAmbientParticleLayer {
  id: string;
  name: string;
  enabled: boolean;
  /** Optional reference to a global scenario emitter ID; when set and inline is absent, uses library config. */
  emitterId?: string;
  /** Inline editable emitter config stored directly on the map. */
  config?: ParticleEmitterConfig;
  /** Spatial coverage: screen-wide camera weather or map-anchored region. */
  spaceMode: MapParticleSpaceMode;
  /** Render depth relative to overworld entities. */
  depth: MapParticleDepth;
  /** Overall layer opacity multiplier (0..1). */
  opacity: number;
  /** Anchor center X in tiles (for spaceMode: 'anchored'). */
  anchorX?: number;
  /** Anchor center Y in tiles (for spaceMode: 'anchored'). */
  anchorY?: number;
  /** Anchor width in tiles (for spaceMode: 'anchored'). */
  areaWidth?: number;
  /** Anchor height in tiles (for spaceMode: 'anchored'). */
  areaHeight?: number;
  /** Optional radial radius in tiles (for spaceMode: 'anchored'). */
  radius?: number;
}

export type MinimapVisibilityMode = 'fog' | 'revealed' | 'condition';

export interface MinimapConfig {
  /** Whether players are allowed to view the minimap on this map/scenario. */
  enabled: boolean;
  /** Visibility mode: fog of war (blacked out until explored), completely visible, or reveal on script/condition. */
  visibilityMode: MinimapVisibilityMode;
  /** Exploration reveal radius in tiles around the player (default 6). */
  revealRadius?: number;
  /** Respect walls & blocksSight tiles when revealing fog (default false: matches top-down 2D visibility). */
  respectWalls?: boolean;
}

export interface ScenarioMap {
  id: string;
  name: string;
  width: number;
  height: number;
  bgmId?: string;
  tiles: TerrainType[];
  placements: MapPlacement[];
  ambientParticles?: MapAmbientParticleLayer[];
  minimap?: MinimapConfig;
}

export interface VariableDef {
  id: string;
  name: string;
  scope: 'global' | 'local';
  mode: 'single' | 'dict';
  initialValue?: number;
  initialDict?: Record<string, number>;
  description?: string;
}

export interface VariableState {
  mode: 'single' | 'dict';
  value: number;
  dict: Record<string, number>;
}

export type VarSubject = 'global' | 'actor' | 'target' | (string & {});
export type UnitSubject = 'actor' | 'target' | (string & {});
export type VarField = string;
export type CompareOp = '>=' | '>' | '<=' | '<' | '==';

export type ConditionExpr =
  | { kind: 'hp_below_pct'; subject: UnitSubject; percent: number }
  | { kind: 'hp_above_pct'; subject: UnitSubject; percent: number }
  | { kind: 'is_hero'; subject: UnitSubject }
  | { kind: 'is_monster'; subject: UnitSubject }
  | { kind: 'coin_toss'; expected: 'Heads' | 'Tails' }
  | { kind: 'dice_gte'; sides: number; threshold: number }
  | {
      kind: 'var_cmp';
      subject: VarSubject;
      varName: string;
      field: VarField;
      op: CompareOp;
      value: number;
    }
  | { kind: 'has_item'; itemName: string; minQty: number };

export interface ElifBranch {
  id: string;
  condition: ConditionExpr;
  blocks: EffectBlock[];
}

export type EffectBlock =
  | { id: string; type: 'target_var'; varName: string; scope: TargetScope }
  | { id: string; type: 'damage'; min: number; max: number; formula?: string; scope: TargetScope }
  | { id: string; type: 'heal'; min: number; max: number; formula?: string; scope: TargetScope }
  | { id: string; type: 'heal_sp'; min: number; max: number; formula?: string; scope: TargetScope }
  | { id: string; type: 'heal_mana'; min: number; max: number; formula?: string; scope: TargetScope }
  | { id: string; type: 'shield'; min: number; max: number; formula?: string; scope: TargetScope }
  | { id: string; type: 'buff'; stat: StatKey; amount: number; turns: number; scope: TargetScope }
  | {
      id: string;
      type: 'skip_turn';
      turns: number;
      scope: TargetScope;
      stackVar?: string;
      stackScope?: 'local' | 'global';
      stackCost?: number;
    }
  | {
      id: string;
      type: 'var_apply';
      varScope: 'global' | 'local';
      varName: string;
      op: 'add' | 'set';
      amount?: number;
      dictValues?: Record<string, number>;
      targetScope: TargetScope;
    }
  | {
      id: string;
      type: 'var';
      varName: string;
      op: 'add' | 'set';
      amount: number;
      targetScope: TargetScope;
    }
  | {
      id: string;
      type: 'var_mod';
      varScope: 'global' | 'local';
      varName: string;
      op: 'add' | 'set';
      amount: number;
      targetScope: TargetScope;
    }
  | {
      id: string;
      type: 'dict_mod';
      varScope: 'global' | 'local';
      varName: string;
      dictKey: string;
      op: 'add' | 'set';
      amount: number;
      targetScope: TargetScope;
    }
  | {
      id: string;
      type: 'var_damage';
      varScope: 'global' | 'local';
      varName: string;
      field: VarField;
      targetScope: TargetScope;
    }
  | {
      id: string;
      type: 'coin_flip';
      coins: number;
      headsChanceFormula: string;
      onHeads: EffectBlock[];
      onTails: EffectBlock[];
    }
  | {
      id: string;
      type: 'item_mod';
      op: 'give' | 'take';
      itemName: string;
      quantity: number;
    }
  | {
      id: string;
      type: 'gold_mod';
      op: 'give' | 'take';
      amount: number;
    }
  | {
      id: string;
      type: 'cure';
      varName: string;
      scope: TargetScope;
    }
  | {
      id: string;
      type: 'clear_shield';
      scope: TargetScope;
    }
  | {
      id: string;
      type: 'revive';
      hp: number;
      scope: TargetScope;
    }
  | { id: string; type: 'repeat'; times: number; children: EffectBlock[] }
  | {
      id: string;
      type: 'if';
      condition: ConditionExpr;
      thenBlocks: EffectBlock[];
      elifBranches?: ElifBranch[];
      elseBlocks: EffectBlock[];
    }
  | { id: string; type: 'play_sound'; soundId: string; volume?: number }
  | { id: string; type: 'log'; message: string }
  | {
      id: string;
      type: 'teach_skill';
      skill: Skill;
      scope: TargetScope;
      allowedHeroIds?: string[];
    }
  | {
      id: string;
      type: 'complete_campaign';
      title?: string;
      epilogue?: string;
      victorySoundId?: string;
    }
  | {
      id: string;
      type: 'reveal_minimap';
      /** Target map ID to reveal; omit or empty to reveal the current map. */
      mapId?: string;
    }
  | {
      id: string;
      type: 'move_npc';
      npcId: string;
      mapId?: string;
      x: number;
      y: number;
    }
  | {
      id: string;
      type: 'set_npc_dialogue';
      npcId: string;
      dialogueId: string;
      entryNodeId?: string;
    }
  | {
      id: string;
      type: 'set_npc_visibility';
      npcId: string;
      visible: boolean;
      particleEmitterId?: string;
    };

export type SkillAttackType = 'melee' | 'ranged' | 'magic' | 'support';

export type SkillTarget =
  | 'single_monster'
  | 'random_monster'
  | 'all_monsters'
  | 'self'
  | 'single_hero'
  | 'random_hero'
  | 'all_heroes'
  | 'random_all';

export interface Skill {
  id: string;
  name: string;
  description: string;
  target: SkillTarget;
  attackType?: SkillAttackType;
  spCost?: number;
  manaCost?: number;
  cooldownTurns?: number;
  particleRef?: SkillParticleRef;
  trail?: TrailConfig;
  blocks: EffectBlock[];
}

export interface LevelUpReward {
  id: string;
  level: number;
  kind: 'learn_skill' | 'upgrade_skill' | 'stat_boost';
  skill?: Skill;
  replacesSkillId?: string;
  bonusHp?: number;
  bonusSp?: number;
  bonusMana?: number;
  bonusAc?: number;
  bonusAtk?: number;
  note?: string;
}

export interface Hero {
  id: string;
  name: string;
  role: string;
  level: number;
  xp?: number;
  maxHp: number;
  maxSp?: number;
  /** Lower bound for SP (default 0). Set negative (e.g. -45) for signed SP ranges. */
  minSp?: number;
  /** Starting SP when combat/world state is created (default: maxSp). */
  startSp?: number;
  spRegen?: number;
  maxMana?: number;
  ac: number;
  backstory: string;
  skills: Skill[];
  maxSkillSlots?: number;
  levelUpRewards?: LevelUpReward[];
  trail?: TrailConfig;
  onTurnStart?: EffectBlock[];
  onTurnEnd?: EffectBlock[];
  onCombatStart?: EffectBlock[];
  onCombatEnd?: EffectBlock[];
  onCombatEnter?: EffectBlock[];
  onAmbush?: EffectBlock[];
  onMonsterDefeat?: EffectBlock[];
}

export interface Monster {
  id: string;
  name: string;
  tier: 'minion' | 'standard' | 'elite' | 'boss';
  level?: number;
  xpReward?: number;
  goldReward?: number;
  lootDrops?: LootItem[];
  encounterBehavior?: 'ambushable' | 'direct_fight';
  maxHp: number;
  maxSp?: number;
  /** Lower bound for SP (default 0). Set negative (e.g. -45) for signed SP ranges. */
  minSp?: number;
  /** Starting SP when combat begins (default: maxSp). */
  startSp?: number;
  spRegen?: number;
  maxMana?: number;
  ac: number;
  initiativeBonus: number;
  description: string;
  combatSkills: Skill[];
  trail?: TrailConfig;
  onTurnStart?: EffectBlock[];
  onTurnEnd?: EffectBlock[];
  onCombatStart?: EffectBlock[];
  onCombatEnd?: EffectBlock[];
  onDefeat?: EffectBlock[];
}

export type ItemType = 'weapon' | 'armor' | 'consumable' | 'scroll' | 'treasure' | 'quest';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface LootItem {
  id: string;
  name: string;
  type: ItemType;
  rarity: ItemRarity;
  description: string;
  quantityMin: number;
  quantityMax: number;
  dropChance: number;
  atkBonus?: number;
  acBonus?: number;
  useBlocks?: EffectBlock[];
  teachesSkill?: Skill;
  allowedHeroIds?: string[];
  sellPrice?: number;
}

export interface Chest {
  id: string;
  name: string;
  description: string;
  locked: boolean;
  lockDc?: number;
  goldRange: { min: number; max: number };
  items: LootItem[];
}

export interface SceneChoice {
  id: string;
  label: string;
  checkType: 'none' | 'dice_d20' | 'coin_toss';
  dc?: number;
  expectedCoin?: 'Heads' | 'Tails';
  successText: string;
  failText?: string;
  nextSceneId: string;
  failSceneId?: string;
  successMapId?: string;
  successX?: number;
  successY?: number;
  failEnemyIds?: string[];
  combatEnemyIds?: string[];
}

export interface SceneNode {
  id: string;
  title: string;
  location: string;
  narrative: string;
  enemyIds: string[];
  chestId?: string;
  choices: SceneChoice[];
}

export interface ScenarioChangelogEntry {
  version: string;
  date: string;
  title?: string;
  changes: string[];
}

export interface ScenarioMeta {
  id: string;
  name: string;
  author: string;
  version: string;
  summary: string;
  changelog?: ScenarioChangelogEntry[];
}

export interface ScenarioRules {
  coinHeadsFormula: string; // e.g. "50" or "50 + SP * 2"
  trapDc: number;
  trapDamageFormula: string; // e.g. "4" or "3 + Doom"
  turnOrderMode: 'initiative' | 'level' | 'fixed';
  critMin: number; // e.g. 20
  fumbleMax: number; // e.g. 1
  customDiceSides: number[]; // e.g. [4, 6, 8, 10, 12, 20, 100]
  xpToNextLevelFormula?: string; // e.g. "level * 100"
  hpPerLevelFormula?: string; // e.g. "8"
  dmgPerLevelFormula?: string; // e.g. "level * 2"
  directionalAmbushEnabled?: boolean; // default true: facing, sight cones, directional advantage
  enemySightConeEnabled?: boolean; // default true: require 90° forward sight cone before chasing
  enemySightRange?: number; // default 7 tiles
  enemyChaseGraceSeconds?: number; // default 1.0s after losing LoS before stopping chase
  enemyRoamMinRadius?: number; // default 1.0 tiles
  enemyRoamMaxRadius?: number; // default 3.0 tiles
  enemyRoamWaitMinSeconds?: number; // default 0.8s
  enemyRoamWaitMaxSeconds?: number; // default 2.0s
  enemyRoamMaxRetries?: number; // default 5 attempts per roam pick
  aggroRadius?: number; // default e.g. 2.5 tiles (proximity pull radius at combat start)
  backstabCheckMode?: 'd20' | 'coin'; // default 'd20'
  backstabSuccessMin?: number; // default 12 (on d20 -> Hero Ambush)
  backstabFumbleMax?: number; // default 1 (on d20 -> Enemy Advantage)
  backstabCoinHeadsPct?: number; // default 85 (when backstabCheckMode === 'coin')
  battleBgmId?: string;
  battleBgmIds?: string[];
  exploreBgmId?: string;
  exploreBgmIds?: string[];
  advantageBgmId?: string;
  advantageBgmIds?: string[];
  disadvantageBgmId?: string;
  disadvantageBgmIds?: string[];
  bossBgmId?: string;
  bossBgmIds?: string[];
  customPlaylists?: CustomBgmPlaylist[];
  audioOverrides?: Record<string, string>;
  combatIntroPreset?: CombatIntroPreset;
  fieldResonance?: FieldResonanceMode;
  minimap?: MinimapConfig;
}

export type CombatIntroPreset = 'slash' | 'classic' | 'instant';

export type BuiltinFieldResonanceMode =
  | 'legacy'
  | 'auto'
  | 'dots'
  | 'crosshairs'
  | 'shards'
  | 'wind'
  | 'danger';

export type FieldResonanceMode = BuiltinFieldResonanceMode | { presetId: string };

export type ResolvedFieldResonancePreset =
  | Exclude<BuiltinFieldResonanceMode, 'auto'>
  | { presetId: string };

export type FieldProjectionMode = 'screen' | 'cylinder3d' | 'radial';
export type FieldBlendMode = 'source-over' | 'lighter' | 'screen' | 'multiply' | 'overlay';
export type FieldEasingMode = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';

export interface FieldLayerTransform {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
}

export interface FieldCylinderConfig {
  perspective: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  verticalSpread: number;
  angleVariance: number;
  stagger: number;
}

export interface FieldLayerBase {
  id: string;
  name: string;
  type: 'asset' | 'particle' | 'matrix' | 'grid';
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: FieldBlendMode;
  projection: FieldProjectionMode;
  transform: FieldLayerTransform;
  seed: number;
  color: string;
  glowColor?: string;
  glowBlur?: number;
  cylinderConfig?: FieldCylinderConfig;
}

export interface FieldAssetLayer extends FieldLayerBase {
  type: 'asset';
  assetId: string;
  tint?: string;
  tintAmount?: number;
  playbackSpeed?: number;
  spriteCols?: number;
  spriteRows?: number;
  spriteFps?: number;
}

export type FieldParticleShape = 'dot' | 'crosshair' | 'shard' | 'wind_streak' | 'glyph' | 'sprite';

export interface FieldParticleLayer extends FieldLayerBase {
  type: 'particle';
  spawnRate: number;
  burstCount: number;
  lifetimeMin: number;
  lifetimeMax: number;
  speedMin: number;
  speedMax: number;
  angleDeg: number;
  angleVariance: number;
  gravityX: number;
  gravityY: number;
  drag: number;
  sizeStart: number;
  sizeEnd: number;
  opacityStart: number;
  opacityEnd: number;
  colorStart: string;
  colorEnd: string;
  shape: FieldParticleShape;
  glyphText?: string;
  assetId?: string;
  spinStart?: number;
  spinEnd?: number;
  spawnCadence?: 'continuous' | 'staggered' | 'burst';
}

export type FieldMatrixCellShape = 'dot' | 'crosshair' | 'shard' | 'glyph' | 'square';

export interface FieldMatrixLayer extends FieldLayerBase {
  type: 'matrix';
  assetId: string;
  cols: number;
  rows: number;
  threshold: number;
  invertBrightness: boolean;
  sampleMode: 'brightness' | 'alpha' | 'luma_invert';
  cellShape: FieldMatrixCellShape;
  glyphSet?: string;
  dotScale: number;
  fps: number;
  loop: boolean;
  colorMode: 'tint' | 'source';
}

export interface FieldGridLayer extends FieldLayerBase {
  type: 'grid';
  gridSize: number;
  driftSpeed: number;
  showGrid: boolean;
  showRings: boolean;
  ringRadius: number;
  ringSpeedCw: number;
  ringSpeedCcw: number;
  radialMask: boolean;
  secondaryColor?: string;
}

export type FieldLayer = FieldAssetLayer | FieldParticleLayer | FieldMatrixLayer | FieldGridLayer;

export type FieldKeyframeProperty =
  | 'x'
  | 'y'
  | 'scaleX'
  | 'scaleY'
  | 'rotationDeg'
  | 'opacity'
  | 'spawnRate'
  | 'color';

export interface FieldKeyframe {
  id: string;
  layerId: string;
  property: FieldKeyframeProperty;
  time: number;
  value: number | string;
  easing: FieldEasingMode;
}

export interface FieldTriggerMarker {
  id: string;
  time: number;
  label: string;
  action: 'burst' | 'pulse' | 'flash' | 'reset_seed';
  layerId?: string;
}

export interface FieldAsset {
  id: string;
  name: string;
  kind: 'image' | 'svg' | 'sprite_sheet' | 'video_frames';
  mimeType: string;
  width: number;
  height: number;
  dataUrl?: string;
  frames?: string[];
  frameFps?: number;
  cols?: number;
  rows?: number;
}

export interface VsfFieldPreset {
  format: 'vsf';
  schemaVersion: 1;
  fieldId: string;
  name: string;
  author: string;
  createdAt: string;
  duration: number;
  fps: 30 | 60;
  loop: boolean;
  layers: FieldLayer[];
  keyframes: FieldKeyframe[];
  triggers: FieldTriggerMarker[];
  assets: Record<string, FieldAsset>;
}

export interface CustomBgmPlaylist {
  id: string;
  name: string;
  trackIds: string[];
}

export type NpcIndicatorKind = 'auto' | 'none' | 'chat' | 'quest_available' | 'quest_turnin';

export interface NpcWorldOverrideRule {
  id: string;
  label?: string;
  enabled?: boolean;
  conditionFormula?: string;
  condition?: ConditionExpr;
  requiredDefeatedPlacementId?: string;
  requiredDefeatedEnemyId?: string;
  requiredResolvedEventId?: string;
  requiredItemId?: string;
  requiredNpcFlag?: string;
  setDialogueId?: string;
  setEntryNodeId?: string;
  setMapId?: string;
  setX?: number;
  setY?: number;
  setVisible?: boolean;
  setIndicator?: Exclude<NpcIndicatorKind, 'auto'>;
}

export interface NpcDefinition {
  id: string;
  name: string;
  title?: string;
  portraitId?: string;
  spriteId?: string;
  tokenIcon?: string;
  tokenColor?: string;
  voiceSfxId?: string;
  proximityRadius?: number;
  defaultMapId?: string;
  defaultX?: number;
  defaultY?: number;
  defaultVisible?: boolean;
  defaultDialogueId?: string;
  indicator?: NpcIndicatorKind;
  overrideRules?: NpcWorldOverrideRule[];
}

export interface NpcRuntimeState {
  npcId: string;
  mapId: string;
  x: number;
  y: number;
  visible: boolean;
  activeDialogueId?: string;
  activeEntryNodeId?: string;
  talkedTo: boolean;
  flags: Record<string, boolean | number | string>;
  scriptOverrideFields?: ('position' | 'visibility' | 'dialogue')[];
}

export type NpcScriptAction =
  | { kind: 'move_npc'; npcId: string; mapId?: string; x: number; y: number }
  | { kind: 'set_npc_dialogue'; npcId: string; dialogueId: string; entryNodeId?: string }
  | { kind: 'set_npc_visibility'; npcId: string; visible: boolean; particleEmitterId?: string };

export type DialogueNodeKind = 'line' | 'choice' | 'condition' | 'action';

export interface DialogueChoiceOption {
  id: string;
  label: string;
  nextNodeId?: string | null;
  conditionFormula?: string;
  condition?: ConditionExpr;
  requiredItemId?: string;
  requiredStat?: {
    stat: 'hp' | 'maxHp' | 'sp' | 'maxSp' | 'atk' | 'ac' | 'level';
    op: '>=' | '>' | '<=' | '<' | '==';
    value: number;
  };
  lockMode?: 'hide' | 'disable';
  lockedReason?: string;
}

export interface DialogueNode {
  id: string;
  kind: DialogueNodeKind;
  x: number;
  y: number;
  title?: string;
  speakerName?: string;
  speakerTitle?: string;
  portraitId?: string;
  emotionTag?: string;
  text?: string;
  voiceSfxId?: string;
  nextNodeId?: string | null;
  promptText?: string;
  choices?: DialogueChoiceOption[];
  conditionFormula?: string;
  condition?: ConditionExpr;
  requiredItemId?: string;
  requiredDefeatedPlacementId?: string;
  requiredResolvedEventId?: string;
  requiredNpcFlag?: string;
  trueNodeId?: string | null;
  falseNodeId?: string | null;
  effects?: EffectBlock[];
  setNpcFlag?: { npcId?: string; flag: string; value: boolean | number | string };
  unlockDoorId?: string;
  triggerEnemyIds?: string[];
  combatReason?: string;
}

export interface DialogueTree {
  id: string;
  name: string;
  entryNodeId: string;
  nodes: DialogueNode[];
}

export interface ActiveNpcDialogueSession {
  sessionId: string;
  npcId: string;
  dialogueId: string;
  currentNodeId: string;
  initiatorControllerId: string;
  initiatorHeroId: string;
  initiatorHeroName: string;
  mapId: string;
  npcX: number;
  npcY: number;
  proximityRadius: number;
  startedAt: number;
  updatedAt: number;
}

export interface Scenario {
  meta: ScenarioMeta;
  worldMarkdown: string;
  heroes: Hero[];
  monsters: Monster[];
  chests: Chest[];
  scenes?: SceneNode[];
  map?: ScenarioMap;
  maps?: ScenarioMap[];
  customTerrains?: CustomTerrainDef[];
  mediaPool?: MediaAsset[];
  particles?: Record<string, ParticleEmitterConfig>;
  fieldPresets?: Record<string, VsfFieldPreset>;
  variables?: VariableDef[];
  rules?: ScenarioRules;
  npcs?: NpcDefinition[];
  dialogues?: Record<string, DialogueTree>;
  globalTurnStart?: EffectBlock[];
  globalTurnEnd?: EffectBlock[];
  globalCombatStart?: EffectBlock[];
  globalCombatEnd?: EffectBlock[];
  globalHeroAmbush?: EffectBlock[];
  globalEnemyDanger?: EffectBlock[];
  globalMonsterDefeat?: EffectBlock[];
}

export interface CombatantBuff {
  stat: StatKey;
  amount: number;
  turnsRemaining: number;
}

export interface CombatantState {
  instanceId: string;
  sourceId: string;
  kind: 'hero' | 'monster';
  name: string;
  level?: number;
  xp?: number;
  atkBonus?: number;
  bonusAtkOffset?: number;
  maxHp: number;
  currentHp: number;
  maxSp?: number;
  /** Lower bound for SP (default 0). */
  minSp?: number;
  currentSp?: number;
  spRegen?: number;
  maxMana?: number;
  currentMana?: number;
  shield: number;
  skipTurns?: number;
  skillCooldowns?: Record<string, number>;
  ac: number;
  initiative: number;
  buffs: CombatantBuff[];
  skills: Skill[];
  skillSequence?: MonsterSkillStep[];
  skillSeqIndex?: number;
  onTurnStart?: EffectBlock[];
  onTurnEnd?: EffectBlock[];
  onCombatStart?: EffectBlock[];
  onCombatEnd?: EffectBlock[];
  onCombatEnter?: EffectBlock[];
  onAmbush?: EffectBlock[];
  onDefeat?: EffectBlock[];
  onMonsterDefeat?: EffectBlock[];
  controllerId?: string;
  encounterId?: string | null;
  localVars?: Record<string, VariableState>;
}

export interface AwardedItem {
  item: LootItem;
  quantity: number;
}

export interface SessionLogEntry {
  id: string;
  timestamp: string;
  category: 'auto_skill' | 'dice_luck' | 'coin_toss' | 'loot_chest' | 'item_use' | 'system';
  title: string;
  details: string[];
}

export type CampaignRank = 'S' | 'A' | 'B' | 'C';

export interface CampaignCompletionTrigger {
  title?: string;
  epilogue?: string;
  victorySoundId?: string;
}

export interface HeroTelemetry {
  heroInstanceId: string;
  sourceId: string;
  name: string;
  controllerId?: string;
  finalLevel: number;
  damageDealt: number;
  damageTaken: number;
  damageMitigated: number;
  ambushesTriggered: number;
  dangerTriggered: number;
  peakSp: number;
  coinFlipsTotal: number;
  coinFlipsHeads: number;
  turnsTaken: number;
  enemiesDefeated: number;
  scrollsLearned: number;
}

export interface RunTelemetry {
  elapsedSeconds: number;
  combatTurns: number;
  damageDealt: number;
  damageTaken: number;
  damageMitigated: number;
  ambushCount: number;
  dangerCount: number;
  peakSp: number;
  coinFlipsTotal: number;
  coinFlipsHeads: number;
  enemiesDefeated: number;
  minibossesDefeated: number;
  bossesDefeated: number;
  chestsOpened: number;
  scrollsDiscovered: number;
  mainQuestsCompleted: number;
  mainQuestsTotal: number;
  sideQuestsCompleted: number;
  sideQuestsTotal: number;
  perHero: Record<string, HeroTelemetry>;
}

export interface CampaignRankBreakdown {
  questScore: number;
  ambushScore: number;
  survivalScore: number;
  timeScore: number;
}

export interface PartyMemberResult {
  heroInstanceId: string;
  sourceId: string;
  heroName: string;
  controllerId: string;
  playerName: string;
  finalLevel: number;
  survived: boolean;
  damageDealt: number;
  damageTaken: number;
  damageMitigated: number;
  ambushesTriggered: number;
  coinFlipsTotal: number;
  coinFlipsHeads: number;
  mvpTags: string[];
}

export interface CampaignResultsPayload {
  completedAt: string;
  scenarioId: string;
  scenarioName: string;
  title: string;
  epilogue: string;
  victorySoundId?: string;
  isMultiplayer: boolean;
  telemetry: RunTelemetry;
  rank: CampaignRank;
  rankScore: number;
  rankBreakdown: CampaignRankBreakdown;
  partyBreakdown: PartyMemberResult[];
}

export interface VoyageScriptSave {
  format: 'voyagescript-save';
  version: number;
  savedAt: string;
  scenarioId: string;
  scenarioName: string;
  worldChecksum?: string;
  currentMapId: string;
  playerPos: { x: number; y: number };
  playerFacing: 'N' | 'S' | 'E' | 'W';
  heroes: CombatantState[];
  globalVars: Record<string, VariableState>;
  openedChestIds: string[];
  resolvedEventIds: string[];
  defeatedPlacementIds: string[];
  unlockedDoorIds: string[];
  partyGold: number;
  inventory: AwardedItem[];
  playerInventories?: Record<string, AwardedItem[]>;
  playerGold?: Record<string, number>;
  equippedGear: Record<string, { weapon?: LootItem; armor?: LootItem }>;
  disabledEmitterIds?: string[];
  activeHazards?: ActiveParticleHazard[];
  runTelemetry?: RunTelemetry;
  npcStates?: Record<string, NpcRuntimeState>;
  revealedEnemySkills?: Record<string, string[]>;
  exploredMinimap?: Record<string, number[]>;
  revealedMinimapIds?: string[];
  aiSession?: AiDmSessionData;
}

export type FacingDir = 'N' | 'S' | 'E' | 'W';

export type EncounterAdvantageState = 'advantage' | 'normal' | 'disadvantage';

export interface HeroWorldState {
  heroId: string;
  sourceId: string;
  controllerId: string;
  mapId: string;
  x: number;
  y: number;
  facing: FacingDir;
  encounterId: string | null;
}

export interface PendingJoiner {
  id: string;
  kind: 'hero' | 'monster';
  heroId?: string;
  placementId?: string;
  enemyIds?: string[];
  enqueuedAtAction: number;
}

export interface EncounterVictoryResult {
  totalXp: number;
  totalGold: number;
  droppedItems: AwardedItem[];
  levelUpMsgs: string[];
  endLogs: string[];
}

export interface CombatEncounter {
  encounterId: string;
  mapId: string;
  combatTile: { x: number; y: number };
  placementId: string | null;
  pulledPlacementIds?: string[];
  reason: string;
  advantageState: EncounterAdvantageState;
  combatants: CombatantState[];
  turnIndex: number;
  actionSeq: number;
  pendingJoiners: PendingJoiner[];
  battleBgmId?: string;
  fieldResonance?: FieldResonanceMode;
  isBoss: boolean;
  musicContext?: {
    advMode: 'none' | 'hero' | 'enemy';
    isBoss: boolean;
    overrideBgmId?: string;
    resolvedBgmId?: string;
  };
  combatEntryTag?: string;
  victoryResult?: EncounterVictoryResult | null;
}
