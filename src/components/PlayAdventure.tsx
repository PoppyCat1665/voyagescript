import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookmarkCheck,
  Bot,
  Briefcase,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coins,
  Compass,
  Flame,
  Gamepad2,
  Hand,
  Heart,
  LogOut,
  Monitor,
  Music,
  RotateCcw,
  Settings,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { resolveTextureAsset } from '../data/builtinTextures';
import {
  collectEncounterMediaIds,
  collectMapMediaIds,
  preloadMediaAssets,
  preloadMediaIds,
  resolveMediaAssets,
} from '../engine/mediaCache';
import { APP_VERSION } from '../data/changelog';
import { idbSavePlaySave } from '../engine/autosave';
import type {
  ActiveNpcDialogueSession,
  AwardedItem,
  Hero,
  Chest,
  CombatantState,
  CombatEncounter,
  CustomTerrainDef,
  EncounterAdvantageState,
  Monster,
  MonsterTargetRule,
  HeroWorldState,
  LootItem,
  MapPlacement,
  NpcRuntimeState,
  NpcScriptAction,
  Scenario,
  ScenarioMap,
  SceneChoice,
  SessionLogEntry,
  ShopItem,
  Skill,
  SkillAttackType,
  VariableDef,
  VariableState,
  VoyageScriptSave,
} from '../types/scenario';
import type {
  AiDmChatMessage,
  AiDmConfig,
  AiLiveEnemyInstance,
  AiWorldSnapshot,
  DmWorldNote,
  FloorItem,
} from '../types/aiDm';
import type {
  AmbushEventPayload,
  LobbyState,
  MultiplayerRole,
  PeerIntent,
  WorldSnapshot,
} from '../types/multiplayer';
import { evaluateCondition, executeEffectBlocks, type LuckEvent } from '../engine/scriptRunner';
import { formatEffectBlockTree, summarizeOutcomeRange } from '../engine/scriptCodec';
import { randomInt, rollDice, tossCoin } from '../engine/dice';
import { evaluateFormula } from '../engine/formula';
import { openChest } from '../engine/loot';
import {
  applyHeroLevelUpMilestones,
  replaceHeroSkillAtSlot,
  type PendingSkillChoice,
} from '../engine/levelUpEngine';
import { audioEngine, pickRandomBgmId, resolveBgmSelection } from '../engine/audioEngine';
import {
  buildEnemyDeliberationPlan,
  clampPlayfieldPanOffset,
  classifySkillCameraFocus,
  ENEMY_DELIBERATION_MAX_MS,
  getSavedCombatHudStyle,
  resetCombatHudStyle,
  setSavedCombatHudStyle,
  type CombatHudStyle,
  type SkillCameraFocusSide,
} from '../engine/combatHud';
import {
  COMBAT_MOTION_BLUR_INTENSITY,
  computeCombatMotionBlurPx,
  getSavedVideoSettings,
  resetVideoSettings,
  setSavedVideoSettings,
  type VideoMotionBlurSettings,
} from '../engine/videoSettings';
import {
  computeDiagonalSplitPolygons,
  computeFocusPointPct,
  computeZoomedPointPct,
  pickRandomSlashAngle,
  type DiagonalSplitGeometry,
} from '../engine/combatIntro';
import { RadialCombatToken } from './RadialCombatToken';
import { resolveFieldResonance } from '../engine/fieldResonance';
import { FieldCanvas } from './FieldCanvas';
import { AmbientParticleCanvas } from './AmbientParticleCanvas';
import { MinimapWidget } from './MinimapWidget';
import {
  deserializeExploredMinimap,
  resolveMinimapConfig,
  revealTilesAround,
  serializeExploredMinimap,
} from '../engine/minimapEngine';
import { TrailSystem } from '../engine/trailEngine';
import { exportSaveVsp, importSaveVsp } from '../engine/scenarioIO';
import { PARTICLE_PRESETS, ParticleSystem } from '../engine/particleEngine';
import { computeWorldChecksum, validateSaveForScenario } from '../engine/worldChecksum';
import type { ActiveParticleHazard, CombatIntroPreset, SkillParticleRef } from '../types/scenario';
import {
  computeSpBarPct,
  computeSpHeadsChancePct,
  createEncounterFromProximity,
  DEFAULT_TILE_CONTACT_RADIUS,
  drainPendingJoinersPostAction,
  enqueueHeroTileJoiner,
  initializeHeroWorldStates,
  reconnectHeroToHost,
  tickFreeRoamEnemies,
  type EnemyWanderState,
} from '../engine/encounterEngine';
import { buildNpcDialogueIntent, type P2PRoomSession } from '../engine/p2pTransport';
import {
  applyNpcScriptActions,
  canControllerOperateDialogue,
  DEFAULT_NPC_PROXIMITY_RADIUS,
  evaluateDialogueChoiceAvailability,
  getVisibleDialogueForController,
  initializeNpcStates,
  isHeroWithinNpcProximity,
  resolveEffectiveNpcState,
  stepDialogueGraph,
  type NpcParticleBurstTrigger,
  type WorldEvaluationContext,
} from '../engine/npcDialogueEngine';
import {
  applyAiDmMutations,
  buildWorldContextJson,
  executeAiDmCheck,
  loadAiDmConfig,
  requestOracleNote,
  requestRollingSummary,
  requestStep1Check,
  requestStep2Resolution,
  rollWorldOracle,
  saveAiDmConfig,
  type MutableAiWorldState,
} from '../engine/aiDmEngine';
import { AiDmDrawer } from './AiDmDrawer';
import { CampaignResultsModal } from './CampaignResultsModal';
import { FloatingJoystick } from './FloatingJoystick';
import { LootToastFeed } from './LootToastFeed';
import { NpcDialogueOverlay } from './NpcDialogueOverlay';
import { PartyMenuModal, type TransferRecipient } from './PartyMenuModal';
import {
  applyGearSlotChange,
  getWeaponAtkBonus,
  isConsumableItem,
  type EquippedSlots,
  type GearSlot,
} from '../engine/equipmentEngine';
import {
  awardToPlayerBag,
  buildLootToast,
  consumeFromPlayerBag,
  getPlayerBag,
  getPlayerGold,
  initializePlayerBags,
  splitCombatLoot,
  transferGoldBetweenPlayers,
  transferItemBetweenPlayers,
  type PlayerBagsState,
} from '../engine/multiplayerLootEngine';
import { DECORATION_BY_ID } from '../data/decorations';
import {
  buildCampaignCompletedBroadcast,
} from '../engine/p2pTransport';
import {
  buildCampaignResultsPayload,
  cloneRunTelemetry,
  createInitialRunTelemetry,
  ensureHeroTelemetry,
  recordCoinFlipTelemetry,
  recordDirectHeroDamage,
  recordPeakSp,
  recordScriptExecutionTelemetry,
} from '../engine/campaignTelemetry';
import type {
  CampaignCompletionTrigger,
  CampaignResultsPayload,
  RunTelemetry,
} from '../types/scenario';
import type { LootToastPayload } from '../types/multiplayer';
import type { ScriptExecutionResult } from '../engine/scriptRunner';

interface PlayAdventureProps {
  scenario: Scenario;
  partyGold: number;
  inventory: AwardedItem[];
  logs?: SessionLogEntry[];
  initialSave?: VoyageScriptSave | null;
  multiplayerRole?: MultiplayerRole;
  localControllerId?: string;
  p2pSession?: P2PRoomSession | null;
  claimedHeroes?: Array<Hero & { controllerId: string }>;
  lobbyState?: LobbyState | null;
  initialWorldSnapshot?: WorldSnapshot | null;
  initialCampaignResults?: CampaignResultsPayload | null;
  onRegisterWorldSnapshotHandler?: (handler: ((snap: WorldSnapshot) => void) | null) => void;
  onRegisterLootToastHandler?: (handler: ((toast: LootToastPayload) => void) | null) => void;
  onRegisterCampaignCompletedHandler?: (handler: ((results: CampaignResultsPayload) => void) | null) => void;
  onRegisterPeerIntentHandler?: (handler: ((intent: PeerIntent, peerId: string) => void) | null) => void;
  onRegisterIntentRejectedHandler?: (handler: ((reason: string) => void) | null) => void;
  onReturnToLobby?: () => void;
  onExitToMainMenu?: () => void;
  onAwardLoot: (gold: number, items: AwardedItem[]) => void;
  onConsumeItem: (itemId: string) => void;
  onRestoreState?: (gold: number, items: AwardedItem[]) => void;
  onPlaySaveUpdated?: (scenarioId: string) => void;
  onLog: (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => void;
  onExitToStudio?: () => void;
}

interface OverworldTerrainLayerProps {
  tiles: string[];
  mapWidth: number;
  minVisX: number;
  maxVisX: number;
  minVisY: number;
  maxVisY: number;
  tilePx: number;
  terrainBgById: Map<string, string>;
  onTileClick: (x: number, y: number) => void;
}

const OverworldTerrainLayer = React.memo<OverworldTerrainLayerProps>(
  ({ tiles, mapWidth, minVisX, maxVisX, minVisY, maxVisY, tilePx, terrainBgById, onTileClick }) => {
    const rows: React.ReactNode[] = [];
    for (let y = minVisY; y <= maxVisY; y++) {
      const rowOffset = y * mapWidth;
      for (let x = minVisX; x <= maxVisX; x++) {
        const tile = tiles[rowOffset + x] ?? 'grass';
        const bg =
          terrainBgById.get(tile) ??
          (tile === 'wall'
            ? 'linear-gradient(145deg, #1f2937, #0f172a)'
            : tile === 'water'
            ? 'linear-gradient(145deg, #1d4ed8, #1e3a8a)'
            : tile === 'lava'
            ? 'linear-gradient(145deg, #dc2626, #991b1b)'
            : tile === 'grass'
            ? '#1b4332'
            : tile === 'stone'
            ? '#2b3445'
            : tile === 'door'
            ? '#78350f'
            : '#3b2d54');
        rows.push(
          <div
            key={`${x}_${y}`}
            onClick={() => onTileClick(x, y)}
            style={{
              position: 'absolute',
              left: x * tilePx,
              top: y * tilePx,
              width: tilePx,
              height: tilePx,
              background: bg,
              imageRendering: 'pixelated',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1rem',
            }}
          >
            {tile === 'trap' ? <span title="Suspicious floor" style={{ opacity: 0.55 }}>⚠</span> : null}
            {tile === 'door' ? <span>🚪</span> : null}
          </div>
        );
      }
    }
    return <>{rows}</>;
  }
);

function buildInitialGlobalVars(defs: VariableDef[] = []): Record<string, VariableState> {
  const out: Record<string, VariableState> = {};
  for (const d of defs) {
    if (d.scope === 'global') {
      out[d.name] = {
        mode: d.mode,
        value: d.initialValue ?? 0,
        dict: { ...(d.initialDict ?? {}) },
      };
    }
  }
  return out;
}

function buildInitialLocalVars(defs: VariableDef[] = []): Record<string, VariableState> {
  const out: Record<string, VariableState> = {};
  for (const d of defs) {
    if (d.scope === 'local') {
      out[d.name] = {
        mode: d.mode,
        value: d.initialValue ?? 0,
        dict: { ...(d.initialDict ?? {}) },
      };
    }
  }
  return out;
}

function evalLevelFormula(formula: string | undefined, level: number, fallback: number): number {
  if (!formula) return fallback;
  const dummyActor: CombatantState = {
    instanceId: 'lvl',
    sourceId: 'lvl',
    kind: 'hero',
    name: 'Hero',
    level,
    maxHp: 10,
    currentHp: 10,
    shield: 0,
    ac: 10,
    initiative: 0,
    buffs: [],
    skills: [],
  };
  const res = evaluateFormula(formula, { actor: dummyActor, target: dummyActor, globalVars: {} });
  return res.error ? fallback : Math.max(0, Math.round(res.value));
}

function clampSp(value: number, minSp = 0, maxSp = 100): number {
  return Math.max(minSp, Math.min(maxSp, value));
}

function buildHeroCombatants(
  scenario: Scenario,
  claimedHeroes?: Array<Hero & { controllerId: string }>
): CombatantState[] {
  const dmgFormula = scenario.rules?.dmgPerLevelFormula ?? 'level * 2';
  const sourceChars: Array<Hero & { controllerId?: string }> =
    claimedHeroes && claimedHeroes.length > 0 ? claimedHeroes : scenario.heroes;
  return sourceChars.map((ch) => {
    const lvl = ch.level ?? 1;
    const maxSp = ch.maxSp ?? 100;
    const minSp = ch.minSp ?? 0;
    return {
      instanceId: `hero_${ch.id}`,
      sourceId: ch.id,
      kind: 'hero',
      name: ch.name,
      level: lvl,
      xp: ch.xp ?? 0,
      atkBonus: evalLevelFormula(dmgFormula, lvl, lvl * 2),
      maxHp: ch.maxHp,
      currentHp: ch.maxHp,
      maxSp,
      minSp: ch.minSp,
      currentSp: clampSp(ch.startSp ?? maxSp, minSp, maxSp),
      spRegen: ch.spRegen ?? 15,
      maxMana: ch.maxMana ?? 50,
      currentMana: ch.maxMana ?? 50,
      shield: 0,
      ac: ch.ac,
      initiative: rollDice(20, 1, lvl).total,
      buffs: [],
      skills: ch.skills,
      onTurnStart: ch.onTurnStart,
      onTurnEnd: ch.onTurnEnd,
      onCombatStart: ch.onCombatStart,
      onCombatEnd: ch.onCombatEnd,
      onCombatEnter: ch.onCombatEnter,
      onAmbush: ch.onAmbush,
      onMonsterDefeat: ch.onMonsterDefeat,
      controllerId: ch.controllerId ?? 'local',
      encounterId: null,
      localVars: buildInitialLocalVars(scenario.variables),
    };
  });
}

function rewriteTargetScope(
  blocks: Skill['blocks'],
  newScope: 'all_monsters' | 'all_heroes'
): Skill['blocks'] {
  return blocks.map((b) => {
    const next: Record<string, unknown> = { ...b };
    if (next.scope === 'target') next.scope = newScope;
    if (next.targetScope === 'target') next.targetScope = newScope;
    if (Array.isArray(next.onHeads)) next.onHeads = rewriteTargetScope(next.onHeads as Skill['blocks'], newScope);
    if (Array.isArray(next.onTails)) next.onTails = rewriteTargetScope(next.onTails as Skill['blocks'], newScope);
    if (Array.isArray(next.children)) next.children = rewriteTargetScope(next.children as Skill['blocks'], newScope);
    if (Array.isArray(next.thenBlocks)) next.thenBlocks = rewriteTargetScope(next.thenBlocks as Skill['blocks'], newScope);
    if (Array.isArray(next.elseBlocks)) next.elseBlocks = rewriteTargetScope(next.elseBlocks as Skill['blocks'], newScope);
    if (Array.isArray(next.elifBranches)) {
      next.elifBranches = (next.elifBranches as Array<{ condition: unknown; blocks: Skill['blocks'] }>).map((br) => ({
        ...br,
        blocks: rewriteTargetScope(br.blocks, newScope),
      }));
    }
    return next as Skill['blocks'][number];
  });
}

function expandSkillBlocksForTarget(
  blocks: Skill['blocks'],
  skillTarget?: Skill['target']
): Skill['blocks'] {
  if (skillTarget === 'all_monsters') return rewriteTargetScope(blocks, 'all_monsters');
  if (skillTarget === 'all_heroes') return rewriteTargetScope(blocks, 'all_heroes');
  return blocks;
}

function formatVarStateSummary(v: VariableState): string {
  if (v.mode === 'dict') {
    const all = Object.entries(v.dict ?? {});
    const nonZero = all.filter(([, val]) => val !== 0);
    const list = nonZero.length > 0 ? nonZero : all;
    return list.length > 0 ? list.map(([k, val]) => `${k}:${val}`).join(' ') : '0';
  }
  return String(v.value);
}

function isVarStateActive(v: VariableState): boolean {
  if (v.mode === 'dict') {
    return Object.values(v.dict ?? {}).some((val) => val !== 0);
  }
  return v.value !== 0;
}

function renderVarBadges(vars: Record<string, VariableState> | undefined) {
  if (!vars) return null;
  const active = Object.entries(vars).filter(([, v]) => isVarStateActive(v));
  if (active.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
      {active.map(([name, v]) => (
        <span key={name} className="badge badge-purple">
          {`${name}: ${formatVarStateSummary(v)}`}
        </span>
      ))}
    </div>
  );
}

type CoinAnchorSide = 'below' | 'left' | 'right';

interface CoinAnchor {
  x: number;
  y: number;
  side: CoinAnchorSide;
}

interface CameraPoint {
  x: number;
  y: number;
}

type CombatCameraMode =
  | { type: 'neutral'; lambda: number }
  | { type: 'follow'; point: CameraPoint; scale: number; lambda: number }
  | { type: 'centered'; point: CameraPoint; scale: number; lambda: number }
  | {
      type: 'whip';
      from: { x: number; y: number; scale: number };
      toPoint: CameraPoint;
      toScale: number;
      startAt: number;
      duration: number;
      recoilX: number;
      recoilY: number;
    };

interface ActiveCombatAction {
  id: string;
  attackerId: string;
  targetId?: string;
  attackType: SkillAttackType;
  phase: 'walk' | 'stance' | 'projectile' | 'whip' | 'rebound' | 'retreat' | 'done';
  startAt: number;
  walkDuration: number;
  startPoint: CameraPoint;
  stopPoint: CameraPoint;
  walkDx: number;
  walkDy: number;
  targetPoint: CameraPoint;
  attackerRadius: number;
  /** Id of the skill/luck card shown for this sequence. */
  luckId?: number;
  luckWalkFollow?: { startAnchor: CoinAnchor; endAnchor: CoinAnchor };
  projectile?: {
    start: CameraPoint;
    end: CameraPoint;
    startAt: number;
    duration: number;
    scaleStart: number;
    scaleEnd: number;
  };
  retreatStartAt?: number;
  retreatDuration?: number;
  retreatFromX?: number;
  retreatFromY?: number;
  lungeStartAt?: number;
  lungeDuration?: number;
  lungeFromX?: number;
  lungeFromY?: number;
  lungeToX?: number;
  lungeToY?: number;
  reboundStartAt?: number;
  reboundDuration?: number;
  reboundFromX?: number;
  reboundFromY?: number;
}

interface AttackSequenceOptions {
  attackerId: string;
  targetId?: string;
  attackType: SkillAttackType;
  onImpact: () => void;
  particleRef?: SkillParticleRef;
  luckEvents?: LuckEvent[];
  luckActorName: string;
  luckSkillName: string;
  existingLuckId?: number;
  onMeleeApproachComplete?: (stopPoint: CameraPoint) => Promise<void>;
  beforeUnits: CombatantState[];
  afterUnits: CombatantState[];
  remote?: boolean;
}

const APPROACH_MS = 800;
const PROJECTILE_MS = 440;
const STRIKE_WINDUP_MS = 90;
const STANCE_HOLD_MS = 300;
const WHIP_MS = 135;
const REBOUND_HIT_MS = 180;
const REBOUND_HOLD_MS = 340;
const RETREAT_MS = 460;
const CAMERA_WALK_START_SCALE = 1.12;
const CAMERA_WALK_END_SCALE = 1.18;
const CAMERA_STANCE_SCALE = 1.24;
const CAMERA_PROJECTILE_START_SCALE = 1.13;
const CAMERA_PROJECTILE_END_SCALE = 1.24;
const CAMERA_REBOUND_SCALE = 1.12;
const CAMERA_NEUTRAL_LAMBDA = 5.2;

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function easeInOutCubic(t: number): number {
  const u = clampNumber(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function lerpNumber(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/**
 * Hard cap for holding a combat intro while encounter assets decode. A broken
 * or missing URL must never stall the player.
 */
const COMBAT_ASSET_MAX_WAIT_MS = 2500;

/**
 * How often overworld movement mirrors its live refs into React state. The
 * camera/hero are painted directly every RAF frame; this only throttles the
 * full-component re-render cadence.
 */
const OVERWORLD_STATE_COMMIT_MS = 50;

/** Coin flip animation window; the face settles for the final 200ms. */
const COIN_STATIC_HOLD_MS = 160;
const COIN_FLIP_MS = 650;
const COIN_LAND_LEAD_MS = 200;
const LUCK_CARD_EXIT_MS = 220;
const LUCK_CARD_HOLD_AFTER_LAND_MS = 280;

export const PlayAdventure: React.FC<PlayAdventureProps> = ({
  scenario,
  partyGold,
  inventory,
  logs = [],
  initialSave,
  multiplayerRole = 'singleplayer',
  localControllerId = 'local',
  p2pSession = null,
  claimedHeroes,
  lobbyState = null,
  initialWorldSnapshot = null,
  initialCampaignResults = null,
  onRegisterWorldSnapshotHandler,
  onRegisterLootToastHandler,
  onRegisterCampaignCompletedHandler,
  onRegisterPeerIntentHandler,
  onRegisterIntentRejectedHandler,
  onReturnToLobby,
  onExitToMainMenu,
  onAwardLoot,
  onConsumeItem,
  onRestoreState,
  onPlaySaveUpdated,
  onLog,
  onExitToStudio,
}) => {
  const baseMaps =
    scenario.maps && scenario.maps.length > 0
      ? scenario.maps
      : scenario.map
      ? [scenario.map]
      : [];

  // Copy-on-write: share the scenario catalogs by reference and only clone a
  // catalog when the AI GM / runtime actually mutates it.
  const [liveMaps, setLiveMaps] = useState<ScenarioMap[]>(
    () => initialSave?.aiSession?.liveMaps ?? baseMaps
  );
  const [liveEnemiesCatalog, setLiveEnemiesCatalog] = useState<Monster[]>(
    () => initialSave?.aiSession?.liveEnemiesCatalog ?? scenario.monsters ?? []
  );
  const [liveChests, setLiveChests] = useState<Chest[]>(
    () => initialSave?.aiSession?.liveChests ?? scenario.chests ?? []
  );
  const [liveCustomTerrains, setLiveCustomTerrains] = useState<CustomTerrainDef[]>(
    () => initialSave?.aiSession?.liveCustomTerrains ?? scenario.customTerrains ?? []
  );
  const [floorItems, setFloorItems] = useState<FloorItem[]>(() => initialSave?.aiSession?.floorItems ?? []);

  const staticDirtyRef = useRef({
    maps: false,
    enemiesCatalog: false,
    chests: false,
    customTerrains: false,
  });

  const [aiDmOpen, setAiDmOpen] = useState(false);
  const [aiConfigOpen, setAiConfigOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AiDmConfig>(() => loadAiDmConfig());
  const [dmWorldNotes, setDmWorldNotes] = useState<DmWorldNote[]>(() => initialSave?.aiSession?.dmWorldNotes ?? []);
  const [rollingSummary, setRollingSummary] = useState<string>(() => initialSave?.aiSession?.rollingSummary ?? '');
  const [lastSummarizedIndex, setLastSummarizedIndex] = useState<number>(
    () => initialSave?.aiSession?.lastSummarizedIndex ?? 0
  );
  const [aiMessages, setAiMessages] = useState<AiDmChatMessage[]>(() => initialSave?.aiSession?.messages ?? []);
  const [aiBusyPhase, setAiBusyPhase] = useState<string | null>(null);
  const [aiErrorMsg, setAiErrorMsg] = useState<string | null>(null);
  const [worldSnapshots, setWorldSnapshots] = useState<AiWorldSnapshot[]>([]);
  const [aiSelectedActorId, setAiSelectedActorId] = useState<string>('');

  const maps = liveMaps;

  const checkpointSaveRef = useRef<VoyageScriptSave | null>(initialSave ?? null);
  const [mobileToolbarExpanded, setMobileToolbarExpanded] = useState(false);

  const [currentMapId, setCurrentMapId] = useState<string>(initialSave?.currentMapId ?? maps[0]?.id ?? '');
  const activeMap = maps.find((m) => m.id === currentMapId) ?? maps[0];

  const currentMapIdRef = useRef(currentMapId);
  currentMapIdRef.current = currentMapId;
  const liveEnemiesCatalogRef = useRef(liveEnemiesCatalog);
  liveEnemiesCatalogRef.current = liveEnemiesCatalog;

  // Only decode what the active map can actually render: its BGM, painted
  // custom-terrain textures, visible NPC art/voices and placement sprites.
  const activeMapMediaIds = useMemo(
    () =>
      collectMapMediaIds(activeMap, {
        mediaPool: scenario.mediaPool,
        npcs: scenario.npcs,
        customTerrains: liveCustomTerrains,
        particles: scenario.particles,
      }),
    [activeMap, liveCustomTerrains, scenario.mediaPool, scenario.npcs, scenario.particles]
  );

  useEffect(() => {
    if (!activeMap) return;
    void preloadMediaIds(activeMapMediaIds, scenario.mediaPool).catch(() => {});
  }, [activeMap, activeMapMediaIds, scenario.mediaPool]);

  const initialHeroSetup = useMemo(() => {
    const claimedCtrlBySource = new Map<string, string>();
    for (const ch of claimedHeroes ?? []) {
      if (ch.id && ch.controllerId) claimedCtrlBySource.set(ch.id, ch.controllerId);
    }
    const controllerRemap: Record<string, string> = {};
    if (initialSave?.heroes && initialSave.heroes.length > 0) {
      const resolved = initialSave.heroes.map((h) => {
        const nextCtrl = claimedCtrlBySource.get(h.sourceId) ?? h.controllerId ?? 'local';
        if (h.controllerId && h.controllerId !== nextCtrl) {
          controllerRemap[h.controllerId] = nextCtrl;
        }
        const tmpl = scenario.heroes.find((sh) => sh.id === h.sourceId);
        const minSp = h.minSp ?? tmpl?.minSp;
        const maxSp = h.maxSp ?? tmpl?.maxSp ?? 100;
        const curSp = clampSp(h.currentSp ?? tmpl?.startSp ?? maxSp, minSp ?? 0, maxSp);
        return { ...h, controllerId: nextCtrl, minSp, maxSp, currentSp: curSp };
      });
      return { heroes: resolved, controllerRemap };
    }
    return { heroes: buildHeroCombatants(scenario, claimedHeroes), controllerRemap };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [heroes, setHeroes] = useState<CombatantState[]>(() => initialHeroSetup.heroes);
  const [heroWorlds, setHeroWorlds] = useState<Record<string, HeroWorldState>>(() => {
    const initHeroList = initialHeroSetup.heroes;
    const startMap = initialSave?.currentMapId ?? baseMaps[0]?.id ?? '';
    const mapObj = baseMaps.find((m) => m.id === startMap) ?? baseMaps[0];
    const heroPlc = mapObj?.placements.find((p) => p.kind === 'hero');
    const spawn = initialSave?.playerPos ?? (heroPlc ? { x: heroPlc.x, y: heroPlc.y } : { x: 1, y: 2 });
    return initializeHeroWorldStates(initHeroList, {
      mapId: startMap,
      x: spawn.x,
      y: spawn.y,
      facing: initialSave?.playerFacing ?? 'E',
      defaultControllerId: 'local',
    }).heroWorlds;
  });
  const [playerBags, setPlayerBags] = useState<PlayerBagsState>(() => {
    const knownCtrlIds = Array.from(
      new Set([
        localControllerId,
        ...(lobbyState?.players.map((p) => p.controllerId) ?? []),
        ...initialHeroSetup.heroes
          .map((h) => h.controllerId)
          .filter((id): id is string => Boolean(id)),
      ])
    );
    const hostCtrlId = lobbyState?.hostControllerId || localControllerId;
    return initializePlayerBags({
      controllerIds: knownCtrlIds,
      hostControllerId: hostCtrlId,
      fallbackInventory:
        initialSave?.inventory && initialSave.inventory.length > 0 ? initialSave.inventory : inventory,
      fallbackGold: initialSave?.partyGold ?? partyGold,
      savedInventories: initialSave?.playerInventories,
      savedGold: initialSave?.playerGold,
      controllerRemap: initialHeroSetup.controllerRemap,
    });
  });
  const playerBagsRef = useRef(playerBags);
  playerBagsRef.current = playerBags;
  const activeInventory =
    multiplayerRole === 'singleplayer' ? inventory : getPlayerBag(playerBags, localControllerId);
  const activeGold =
    multiplayerRole === 'singleplayer' ? partyGold : getPlayerGold(playerBags, localControllerId);
  const [lootToasts, setLootToasts] = useState<LootToastPayload[]>([]);
  const [encounters, setEncounters] = useState<Record<string, CombatEncounter>>({});
  const [globalVars, setGlobalVars] = useState<Record<string, VariableState>>(() =>
    initialSave?.globalVars ?? buildInitialGlobalVars(scenario.variables)
  );
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [openedChestIds, setOpenedChestIds] = useState<string[]>(() => initialSave?.openedChestIds ?? []);
  const [resolvedEventIds, setResolvedEventIds] = useState<string[]>(() => initialSave?.resolvedEventIds ?? []);
  const [defeatedPlacementIds, setDefeatedPlacementIds] = useState<string[]>(() => initialSave?.defeatedPlacementIds ?? []);
  const [unlockedDoorIds, setUnlockedDoorIds] = useState<string[]>(() => initialSave?.unlockedDoorIds ?? []);
  const [npcStates, setNpcStates] = useState<Record<string, NpcRuntimeState>>(() =>
    initializeNpcStates(scenario, initialSave?.npcStates)
  );
  const [activeDialogues, setActiveDialogues] = useState<Record<string, ActiveNpcDialogueSession>>({});
  const [battleSubMenu, setBattleSubMenu] = useState<'skills' | 'items'>('skills');
  const [bagOpen, setBagOpen] = useState(false);
  const [bagInitialTab, setBagInitialTab] = useState<'items' | 'equip'>('items');
  const [equippedGear, setEquippedGear] = useState<Record<string, EquippedSlots>>(
    () => initialSave?.equippedGear ?? {}
  );
  const [pendingTargetAction, setPendingTargetAction] = useState<
    | { kind: 'skill'; skill: Skill; targetSide: 'enemy' | 'ally' }
    | { kind: 'item'; awarded: AwardedItem; targetSide: 'enemy' | 'ally' }
    | null
  >(null);
  const [pendingConfirmSkill, setPendingConfirmSkill] = useState<Skill | null>(null);
  const [escapeBonusQueue, setEscapeBonusQueue] = useState<{
    enemyIds: string[];
    returnTurnIndex: number;
  } | null>(null);
  const combatIntroPreset: CombatIntroPreset = scenario.rules?.combatIntroPreset ?? 'slash';
  const [combatHudStyle, setCombatHudStyle] = useState<CombatHudStyle>(() => getSavedCombatHudStyle());
  const [videoSettings, setVideoSettings] = useState<VideoMotionBlurSettings>(() => getSavedVideoSettings());
  const videoSettingsRef = useRef<VideoMotionBlurSettings>(videoSettings);
  const updateVideoSettings = useCallback((next: VideoMotionBlurSettings) => {
    const saved = setSavedVideoSettings(next);
    videoSettingsRef.current = saved;
    setVideoSettings(saved);
  }, []);
  const [settingsTab, setSettingsTab] = useState<'audio' | 'interface' | 'video'>('audio');
  const [combatHudStage, setCombatHudStage] = useState<'hidden' | 'entering' | 'ready'>('ready');
  const combatIntroTimersRef = useRef<number[]>([]);
  const combatTransitionTokenRef = useRef(0);
  const clearCombatIntroTimers = useCallback(() => {
    for (const id of combatIntroTimersRef.current) {
      window.clearTimeout(id);
    }
    combatIntroTimersRef.current = [];
  }, []);
  useEffect(
    () => () => {
      combatTransitionTokenRef.current += 1;
      clearCombatIntroTimers();
    },
    [clearCombatIntroTimers]
  );
  const combatEntryBadgeRef = useRef<HTMLSpanElement | null>(null);
  const [combatTransition, setCombatTransition] = useState<{
    preset: CombatIntroPreset;
    variant: 'ambush' | 'danger' | 'normal';
    label?: 'AMBUSH!!' | 'DANGER!!';
    key: number;
    phase: 'focus' | 'split' | 'banner';
    split?: DiagonalSplitGeometry;
    focusPct?: { xPct: number; yPct: number };
    focusWorld?: { x: number; y: number };
    enemyPlacementId?: string;
    snapshotUrl?: string | null;
    focusActive?: boolean;
    splitActive?: boolean;
    bannerTarget?: { dx: number; dy: number; scale: number } | null;
    dangerTintFade?: boolean;
    /** True while the intro is holding its dramatic pose for combat assets to decode. */
    holdActive?: boolean;
  } | null>(null);
  const combatTransitionRef = useRef<typeof combatTransition>(null);
  combatTransitionRef.current = combatTransition;
  const [combatEntryTag, setCombatEntryTag] = useState<'ambush' | 'danger' | null>(null);
  const [victoryResult, setVictoryResult] = useState<{
    totalXp: number;
    totalGold: number;
    droppedItems: AwardedItem[];
    lootDistribution?: Array<{
      controllerId: string;
      playerName: string;
      gold: number;
      items: AwardedItem[];
    }>;
    heroSummaries: Array<{
      instanceId: string;
      name: string;
      prevLevel: number;
      newLevel: number;
      xp: number;
      xpNeeded: number;
      hpGain: number;
      atkGain: number;
      spGain?: number;
      manaGain?: number;
      acGain?: number;
      learnedSkills?: Array<{ name: string; description: string }>;
      upgradedSkills?: Array<{ oldName: string; newName: string; description: string }>;
      notes?: string[];
      survived: boolean;
    }>;
  } | null>(null);
  const [pendingSkillChoices, setPendingSkillChoices] = useState<PendingSkillChoice[]>([]);
  const [exitFade, setExitFade] = useState<number | null>(null);
  const [showTouchControls, setShowTouchControls] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window)
  );
  const [statsCollapsed, setStatsCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );
  const [notifCollapsed, setNotifCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= 520 : false
  );
  const [hoveredCombatantId, setHoveredCombatantId] = useState<string | null>(null);
  const [battleAnim, setBattleAnim] = useState<{
    attackerId: string;
    targetId?: string;
    kind: SkillAttackType;
    phase: 'walk' | 'stance' | 'travel' | 'impact' | 'return';
    projStartX?: number;
    projStartY?: number;
    projEndX?: number;
    projEndY?: number;
    projDuration?: number;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [skillBarHidden, setSkillBarHidden] = useState(false);
  const [enemyAiPreview, setEnemyAiPreview] = useState<{
    skillId: string;
    targetId: string;
    step: 'start' | 'moving_skill' | 'clicking_skill' | 'moving_target' | 'clicking_target';
    cursorX: number;
    cursorY: number;
  } | null>(null);
  const [luckAnim, setLuckAnim] = useState<{
    id: number;
    actorName: string;
    skillName: string;
    events: LuckEvent[];
    /** idle = card shown, coin stationary; rolling = flip; settled = landed face. */
    phase: 'idle' | 'rolling' | 'settled';
    /** Starts 200ms before the flip ends so the face/scale settle smoothly. */
    landing?: boolean;
    closing?: boolean;
    anchor?: CoinAnchor | null;
  } | null>(null);
  const luckIdRef = useRef(0);
  const luckTimersRef = useRef<number[]>([]);
  const clearLuckTimers = useCallback(() => {
    for (const id of luckTimersRef.current) window.clearTimeout(id);
    luckTimersRef.current = [];
  }, []);
  useEffect(() => () => clearLuckTimers(), [clearLuckTimers]);

  const closeLuckCard = (id: number) => {
    setLuckAnim((prev) => (prev && prev.id === id && !prev.closing ? { ...prev, closing: true } : prev));
    luckTimersRef.current.push(
      window.setTimeout(() => {
        setLuckAnim((prev) => (prev && prev.id === id ? null : prev));
      }, LUCK_CARD_EXIT_MS)
    );
  };

  const showLuckCard = (
    actorName: string,
    skillName: string,
    events: LuckEvent[],
    anchor?: CoinAnchor | null
  ): number => {
    clearLuckTimers();
    const id = ++luckIdRef.current;
    setLuckAnim({ id, actorName, skillName, events, phase: 'idle', closing: false, anchor: anchor ?? null });
    return id;
  };

  const startLuckFlip = (id: number, keepOpen: boolean, events: LuckEvent[]) => {
    const hasCoin = events.some((ev) => ev.kind === 'coin');
    const hasDice = events.some((ev) => ev.kind === 'dice');
    if (hasCoin) audioEngine.playSound('sfx_coin', scenario.mediaPool ?? []);
    if (hasDice) audioEngine.playSound('sfx_dice', scenario.mediaPool ?? []);
    setLuckAnim((prev) => (prev && prev.id === id && prev.phase === 'idle' ? { ...prev, phase: 'rolling' } : prev));
    // Begin the landing crossfade/scale-down 200ms before the flip ends, then
    // finish exactly when the spin animation completes (no mid-spin snap).
    luckTimersRef.current.push(
      window.setTimeout(() => {
        setLuckAnim((prev) =>
          prev && prev.id === id && !prev.closing ? { ...prev, landing: true } : prev
        );
      }, COIN_FLIP_MS - COIN_LAND_LEAD_MS)
    );
    luckTimersRef.current.push(
      window.setTimeout(() => {
        setLuckAnim((prev) =>
          prev && prev.id === id && !prev.closing ? { ...prev, phase: 'settled', landing: true } : prev
        );
      }, COIN_FLIP_MS)
    );
    if (!keepOpen) {
      luckTimersRef.current.push(
        window.setTimeout(() => closeLuckCard(id), COIN_FLIP_MS + LUCK_CARD_HOLD_AFTER_LAND_MS)
      );
    }
  };

  const playLuckFlipPromise = (id: number, events: LuckEvent[]): Promise<void> =>
    new Promise((resolve) => {
      luckTimersRef.current.push(
        window.setTimeout(() => {
          startLuckFlip(id, true, events);
          luckTimersRef.current.push(
            window.setTimeout(() => {
              resolve();
            }, COIN_FLIP_MS + LUCK_CARD_HOLD_AFTER_LAND_MS)
          );
        }, COIN_STATIC_HOLD_MS)
      );
    });
  const [floatingPopups, setFloatingPopups] = useState<
    Array<{ id: string; targetId: string; text: string; color: string }>
  >([]);
  const [swordSwing, setSwordSwing] = useState<{ facing: FacingDir; angleDeg?: number; key: number } | null>(null);
  const [swordSwingsByHero, setSwordSwingsByHero] = useState<
    Record<string, { facing: FacingDir; at: number }>
  >({});
  const swordSwingsByHeroRef = useRef<Record<string, { facing: FacingDir; at: number }>>({});
  const lastCombatAnimRef = useRef<WorldSnapshot['lastCombatAnim']>(null);
  const lastSeenCombatAnimIdRef = useRef<string | null>(null);
  const lastSeenLuckAnimIdRef = useRef<string | null>(null);
  const playLuckAnimationRef = useRef<
    ((
      actorName: string,
      skillName: string,
      events: LuckEvent[],
      onDone: () => void,
      anchor?: CoinAnchor | null
    ) => void) | null
  >(null);
  const triggerCombatAnimationRef = useRef<
    ((
      attackerId: string,
      targetId: string | undefined,
      attackType: SkillAttackType,
      onImpact: () => void
    ) => void) | null
  >(null);
  const lastSwingAtRef = useRef<number>(0);
  const battleContainerRef = useRef<HTMLDivElement>(null);
  const cameraLayerRef = useRef<HTMLDivElement>(null);
  const cameraStateRef = useRef({ x: 0, y: 0, scale: 1 });
  const cameraModeRef = useRef<CombatCameraMode>({ type: 'neutral', lambda: CAMERA_NEUTRAL_LAMBDA });
  const panOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    didDrag: boolean;
  } | null>(null);
  const suppressArenaClickRef = useRef(false);
  const cameraRafRef = useRef<number | null>(null);
  const cameraLastTsRef = useRef<number>(0);
  const actionRef = useRef<ActiveCombatAction | null>(null);
  const luckCardRef = useRef<HTMLDivElement | null>(null);
  const sequenceTimersRef = useRef<number[]>([]);
  const arenaRef = useRef<HTMLDivElement>(null);
  const skillGridRef = useRef<HTMLDivElement>(null);
  const mapParticleCanvasRef = useRef<HTMLCanvasElement>(null);
  const combatParticleCanvasRef = useRef<HTMLCanvasElement>(null);
  const mapParticleSysRef = useRef<ParticleSystem | null>(null);
  const mapTrailSysRef = useRef<TrailSystem | null>(null);
  const combatParticleSysRef = useRef<ParticleSystem | null>(null);
  if (!mapParticleSysRef.current) mapParticleSysRef.current = new ParticleSystem(1200);
  if (!combatParticleSysRef.current) combatParticleSysRef.current = new ParticleSystem(800);
  const [disabledEmitterIds, setDisabledEmitterIds] = useState<string[]>(
    () => initialSave?.disabledEmitterIds ?? []
  );
  const [activeHazards, setActiveHazards] = useState<ActiveParticleHazard[]>(
    () => initialSave?.activeHazards ?? []
  );
  const [minimapVisible, setMinimapVisible] = useState(true);
  const [minimapExpanded, setMinimapExpanded] = useState(false);
  const [exploredMinimapByMap, setExploredMinimapByMap] = useState<Record<string, Set<number>>>(
    () => deserializeExploredMinimap(initialSave?.exploredMinimap)
  );
  const [revealedMinimapIds, setRevealedMinimapIds] = useState<string[]>(
    () => initialSave?.revealedMinimapIds ?? []
  );
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ w: 1280, h: 720 });
  const viewportSizeRef = useRef(viewportSize);
  viewportSizeRef.current = viewportSize;
  // Overworld movement writes camera/hero transforms straight to the DOM at
  // RAF speed, while React state is committed at a lower cadence.
  const mapCameraLayerRef = useRef<HTMLDivElement>(null);
  const localHeroTokenRef = useRef<HTMLDivElement>(null);
  const mapCamRef = useRef({ x: 0, y: 0 });
  const lastPartyCommitAtRef = useRef(0);
  const pendingPartyCommitRef = useRef(false);
type FacingDir = 'N' | 'S' | 'E' | 'W';

const FACING_ARROW: Record<FacingDir, string> = {
  N: '▲',
  S: '▼',
  E: '▶',
  W: '◀',
};

const FACING_VEC: Record<FacingDir, [number, number]> = {
  N: [0, -1],
  S: [0, 1],
  E: [1, 0],
  W: [-1, 0],
};

function dirFromDelta(dx: number, dy: number, fallback: FacingDir = 'E'): FacingDir {
  if (dx === 0 && dy === 0) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'E' : 'W';
  return dy > 0 ? 'S' : 'N';
}

function isBackstab(moveDx: number, moveDy: number, targetFacing: FacingDir): boolean {
  const [vx, vy] = FACING_VEC[targetFacing];
  return moveDx * vx + moveDy * vy > 0;
}

  const [ambushPrompt, setAmbushPrompt] = useState<{
    placement: MapPlacement;
    enemyName: string;
    enemyIds: string[];
    isAmbushable: boolean;
    prevPos: { x: number; y: number };
    encounterDirection?: 'player_behind' | 'enemy_behind' | 'front';
  } | null>(null);
  const [bossReadyCheck, setBossReadyCheck] = useState<WorldSnapshot['bossReadyCheck']>(null);
  const bossReadyCheckRef = useRef<WorldSnapshot['bossReadyCheck']>(null);
  bossReadyCheckRef.current = bossReadyCheck;
  const [activeEvent, setActiveEvent] = useState<MapPlacement | null>(null);
  const [activeShop, setActiveShop] = useState<MapPlacement | null>(null);
  const [shopScreen, setShopScreen] = useState<'menu' | 'buy' | 'sell'>('buy');

  const openShop = (plc: MapPlacement) => {
    setActiveShop(plc);
    setShopScreen(plc.shopMode === 'both' ? 'menu' : plc.shopMode === 'sell' ? 'sell' : 'buy');
  };

  const getItemSellPrice = (item: LootItem, shopItems?: ShopItem[]): number => {
    if (typeof item.sellPrice === 'number' && Number.isFinite(item.sellPrice)) {
      return Math.max(0, Math.floor(item.sellPrice));
    }
    const matched = shopItems?.find((si) => si.item.id === item.id || si.item.name === item.name);
    if (matched) return Math.max(1, Math.floor(matched.price * 0.5));
    switch (item.rarity) {
      case 'uncommon':
        return 12;
      case 'rare':
        return 28;
      case 'epic':
        return 60;
      case 'legendary':
        return 120;
      case 'common':
      default:
        return 5;
    }
  };
  const [activeSavepoint, setActiveSavepoint] = useState<MapPlacement | null>(null);
  const vspInputRef = useRef<HTMLInputElement>(null);
  const [liveEnemies, setLiveEnemies] = useState<AiLiveEnemyInstance[]>([]);
  const [playerFacing, setPlayerFacing] = useState<FacingDir>(initialSave?.playerFacing ?? 'E');
  const liveEnemiesRef = useRef(liveEnemies);
  const spawnZoneLastSpawnRef = useRef<Record<string, number>>({});
  const defeatedPlacementIdsRef = useRef(defeatedPlacementIds);
  defeatedPlacementIdsRef.current = defeatedPlacementIds;
  const [rollOverlay, setRollOverlay] = useState<{
    kind: 'dice' | 'coin';
    title: string;
    rolling: boolean;
    value: string;
    subtitle: string;
    success: boolean;
    onContinue: () => void;
  } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [partyPos, setPartyPos] = useState<{ x: number; y: number }>(() => {
    if (initialSave?.playerPos) return initialSave.playerPos;
    const heroPlc = activeMap?.placements.find((p) => p.kind === 'hero');
    return heroPlc ? { x: heroPlc.x, y: heroPlc.y } : { x: 1, y: 2 };
  });
  const partyPosRef = useRef(partyPos);
  const playerFacingRef = useRef(playerFacing);
  const keysHeldRef = useRef<Record<string, boolean>>({});
  const joystickVecRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const handleFloatingJoystickVector = useCallback((vec: { x: number; y: number }) => {
    joystickVecRef.current = { x: vec.x, y: vec.y };
  }, []);
  const lastTrapTileRef = useRef<string | null>(null);
  const lastTerrainTouchRef = useRef<{ key: string; at: number } | null>(null);
  const lastTrapTileByHeroRef = useRef<Record<string, string | null>>({});
  const lastTerrainTouchByHeroRef = useRef<Record<string, { key: string; at: number } | null>>({});
  const openedChestIdsRef = useRef<string[]>(openedChestIds);
  openedChestIdsRef.current = openedChestIds;
  const floorItemsRef = useRef<FloorItem[]>(floorItems);
  floorItemsRef.current = floorItems;
  const inFlightEncounterActionsRef = useRef<Set<string>>(new Set());
  const peerHeroWorldsDirtyRef = useRef(false);
  const escapeBonusByEncounterRef = useRef<Record<string, { enemyIds: string[]; returnTurnIndex: number }>>({});
  const combatHudStyleRef = useRef<CombatHudStyle>(combatHudStyle);
  combatHudStyleRef.current = combatHudStyle;
  const isCompactMobileRef = useRef<boolean>(false);
  const lastPeerTurnKeyRef = useRef<string>('');
  const encounterCooldownRef = useRef<number>(0);
  const escapedFromEncounterRef = useRef<Map<string, number>>(new Map());
  const [muted, setMuted] = useState(() => audioEngine.isMuted());
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [musicVolume, setMusicVolume] = useState(() => audioEngine.getMusicVolume());
  const [sfxVolume, setSfxVolume] = useState(() => audioEngine.getSfxVolume());
  const [musicMuted, setMusicMuted] = useState(() => audioEngine.isMusicMuted());
  const [sfxMuted, setSfxMuted] = useState(() => audioEngine.isSfxMuted());
  const [inspectedSkill, setInspectedSkill] = useState<Skill | null>(null);
  const [hoveredSkill, setHoveredSkill] = useState<Skill | null>(null);
  const [lastHoveredSkill, setLastHoveredSkill] = useState<Skill | null>(null);
  const [inspectedCombatantId, setInspectedCombatantId] = useState<string | null>(null);
  const [lastInspectedCombatantId, setLastInspectedCombatantId] = useState<string | null>(null);
  const [inspectCameraTransform, setInspectCameraTransform] = useState<string>('translate(0px, 0px) scale(1)');
  const skillBarRef = useRef<HTMLDivElement | null>(null);
  const skillDrawerRef = useRef<HTMLDivElement | null>(null);
  const inspectRightRef = useRef<HTMLDivElement | null>(null);
  const inspectLeftRef = useRef<HTMLDivElement | null>(null);
  const triggerMotionBlurAnim = useCallback(
    (el: HTMLElement | null, category: 'ui' | 'gameplay', durationMs = 260) => {
      if (!el || typeof el.animate !== 'function') return;
      const px = computeCombatMotionBlurPx(
        videoSettingsRef.current.enabled,
        category === 'gameplay' ? 1.8 : 1.4
      );
      if (px <= 0.05) return;
      el.animate([{ filter: `blur(${px}px)` }, { filter: 'blur(0px)' }], {
        duration: durationMs,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      });
    },
    []
  );
  const closeCombatantInspect = useCallback(() => {
    setInspectedCombatantId((cur) => {
      if (!cur) return null;
      triggerMotionBlurAnim(arenaRef.current, 'gameplay', 300);
      triggerMotionBlurAnim(skillBarRef.current, 'ui', 280);
      triggerMotionBlurAnim(inspectRightRef.current, 'ui', 260);
      triggerMotionBlurAnim(inspectLeftRef.current, 'ui', 260);
      return null;
    });
  }, [triggerMotionBlurAnim]);
  const [skillBarHeight, setSkillBarHeight] = useState<number>(170);
  const openCombatantInspect = (unitId: string, kind: 'hero' | 'monster', unitEl: HTMLElement) => {
    const arenaEl = arenaRef.current;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = vw <= 768 ? 1.35 : 1.65;
    if (arenaEl) {
      let relLeft = 0;
      let relTop = 0;
      let cur: HTMLElement | null = unitEl;
      while (cur && cur !== arenaEl) {
        relLeft += cur.offsetLeft;
        relTop += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      const arenaLeft = arenaEl.offsetLeft;
      const arenaTop = arenaEl.offsetTop;
      const curPadBottom = !inspectedCombatantId ? parseFloat(getComputedStyle(arenaEl).paddingBottom) || 0 : 0;
      const arenaCenterX = arenaLeft + arenaEl.offsetWidth / 2;
      const arenaCenterY = arenaTop + arenaEl.offsetHeight / 2;
      const unitCenterX = arenaLeft + relLeft - arenaEl.scrollLeft + unitEl.offsetWidth / 2;
      const unitCenterY = arenaTop + relTop - arenaEl.scrollTop + unitEl.offsetHeight / 2 + curPadBottom / 2;
      const panelOccupy = vw <= 768 ? 0 : Math.min(440, vw * 0.46) + 16;
      const targetX =
        vw <= 768
          ? vw / 2
          : kind === 'hero'
            ? (vw - panelOccupy) / 2
            : panelOccupy + (vw - panelOccupy) / 2;
      const targetY = 56 + (vh - 56) / 2;
      const scaledX = arenaCenterX + scale * (unitCenterX - arenaCenterX);
      const scaledY = arenaCenterY + scale * (unitCenterY - arenaCenterY);
      const dx = Math.round(targetX - scaledX);
      const dy = Math.round(targetY - scaledY);
      setInspectCameraTransform(`translate(${dx}px, ${dy}px) scale(${scale})`);
    } else {
      setInspectCameraTransform(
        kind === 'hero' ? `translate(36%, 10%) scale(${scale})` : `translate(-34%, 10%) scale(${scale})`
      );
    }
    triggerMotionBlurAnim(arenaRef.current, 'gameplay', 300);
    triggerMotionBlurAnim(skillBarRef.current, 'ui', 280);
    triggerMotionBlurAnim(kind === 'hero' ? inspectRightRef.current : inspectLeftRef.current, 'ui', 280);
    setLastInspectedCombatantId(unitId);
    setInspectedCombatantId(unitId);
  };
  useEffect(() => {
    if (!inspectedCombatantId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeCombatantInspect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedCombatantId, closeCombatantInspect]);

  const inspectedCombatantIdRef = useRef<string | null>(null);
  inspectedCombatantIdRef.current = inspectedCombatantId;

  const getCombatTokenEl = (instanceId: string): HTMLElement | null =>
    (cameraLayerRef.current?.querySelector(
      `[data-combatant-id="${instanceId}"]`
    ) as HTMLElement | null) ?? null;

  const getCombatTokenRowEl = (instanceId: string): HTMLElement | null =>
    (cameraLayerRef.current?.querySelector(
      `[data-combatant-row="${instanceId}"]`
    ) as HTMLElement | null) ?? null;

  const getCombatLocalCenter = (el: HTMLElement | null): CameraPoint | null => {
    const layer = cameraLayerRef.current;
    if (!el || !layer) return null;
    // Always derive the center from painted geometry. The token can sit inside
    // transformed rows/HUD wrappers, so offsetParent math alone can drift from
    // what the player actually sees. Convert viewport rects back into the
    // camera layer's local (pre-transform) space using its live matrix scale.
    const elRect = el.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();
    let scale = cameraStateRef.current.scale || 1;
    try {
      if (typeof window !== 'undefined') {
        const matrix = window.getComputedStyle(layer).transform;
        if (matrix && matrix !== 'none' && typeof DOMMatrixReadOnly !== 'undefined') {
          const parsed = new DOMMatrixReadOnly(matrix);
          if (parsed.a) scale = parsed.a;
        }
      }
    } catch {
      // fall back to the tracked camera scale
    }
    const safeScale = scale || 1;
    return {
      x: (elRect.left + elRect.width / 2 - layerRect.left) / safeScale,
      y: (elRect.top + elRect.height / 2 - layerRect.top) / safeScale,
    };
  };

  const setCombatTokenOffset = (instanceId: string, x: number, y: number) => {
    const row = getCombatTokenRowEl(instanceId);
    if (!row) return;
    row.style.setProperty('--action-offset-x', `${x}px`);
    row.style.setProperty('--action-offset-y', `${y}px`);
  };

  const resetPlayfieldPan = useCallback(() => {
    panTargetRef.current = { x: 0, y: 0 };
    panDragRef.current = null;
  }, []);

  const focusCombatCameraOnSide = useCallback(
    (side: SkillCameraFocusSide, hoveredTokenId?: string | null) => {
      if (actionRef.current || inspectedCombatantIdRef.current) return;
      const layer = cameraLayerRef.current;
      if (!layer) return;
      const unitEls = Array.from(
        layer.querySelectorAll(
          side === 'ally'
            ? '[data-combatant-id]'
            : '[data-combatant-id]'
        )
      ) as HTMLElement[];
      // Match living tokens on the requested side using localEncounter combatants
      const encId = effectiveEncounterIdRef.current;
      const encCombatants = encId ? encountersRef.current[encId]?.combatants ?? [] : [];
      const sideIds = new Set(
        encCombatants
          .filter((c) => c.currentHp > 0 && (side === 'ally' ? c.kind === 'hero' : c.kind === 'monster'))
          .map((c) => c.instanceId)
      );
      const matchingEls = unitEls.filter((el) => {
        const cid = el.getAttribute('data-combatant-id');
        return cid ? sideIds.has(cid) : false;
      });
      if (matchingEls.length === 0) return;

      let sumX = 0;
      let sumY = 0;
      let count = 0;
      for (const el of matchingEls) {
        const pt = getCombatLocalCenter(el);
        if (pt) {
          sumX += pt.x;
          sumY += pt.y;
          count += 1;
        }
      }
      if (count === 0) return;
      let focusX = sumX / count;
      let focusY = sumY / count;

      if (hoveredTokenId && sideIds.has(hoveredTokenId)) {
        const hoveredEl = getCombatTokenEl(hoveredTokenId);
        const hPt = getCombatLocalCenter(hoveredEl);
        if (hPt) {
          focusX = focusX * 0.55 + hPt.x * 0.45;
          focusY = focusY * 0.55 + hPt.y * 0.45;
        }
      }

      cameraModeRef.current = {
        type: 'follow',
        point: { x: focusX, y: focusY },
        scale: 1.2,
        lambda: 7.5,
      };
    },
    []
  );

  const resetCombatCameraToNeutral = useCallback(() => {
    if (actionRef.current || inspectedCombatantIdRef.current) return;
    cameraModeRef.current = { type: 'neutral', lambda: CAMERA_NEUTRAL_LAMBDA };
  }, []);

  const clearSequenceTimers = useCallback(() => {
    for (const id of sequenceTimersRef.current) window.clearTimeout(id);
    sequenceTimersRef.current = [];
  }, []);

  const scheduleSequence = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    sequenceTimersRef.current.push(id);
    return id;
  }, []);

  const [revealedEnemySkills, setRevealedEnemySkills] = useState<Record<string, string[]>>(
    () => initialSave?.revealedEnemySkills ?? {}
  );
  const revealEnemySkill = (sourceId: string, skillId: string) => {
    setRevealedEnemySkills((prev) => {
      const existing = prev[sourceId] ?? [];
      if (existing.includes(skillId)) return prev;
      return { ...prev, [sourceId]: [...existing, skillId] };
    });
  };
  const [combatMusicContext, setCombatMusicContext] = useState<{
    advMode: 'hero' | 'enemy' | 'none';
    isBoss: boolean;
    overrideBgmId?: string;
    resolvedBgmId?: string;
  }>({ advMode: 'none', isBoss: false });

  const playScriptSounds = (triggers?: Array<{ soundId: string; volume?: number }>) => {
    if (!triggers || triggers.length === 0) return;
    for (const s of triggers) {
      audioEngine.playSound(s.soundId, scenario.mediaPool ?? [], s.volume ?? 1);
    }
  };

  const localHeroId =
    multiplayerRole !== 'singleplayer'
      ? heroes.find((h) => h.controllerId === localControllerId)?.instanceId ?? heroes[0]?.instanceId ?? ''
      : heroes[0]?.instanceId ?? '';
  const localHeroWorld = heroWorlds[localHeroId];
  const localEncounterId = localHeroWorld?.encounterId ?? null;
  const pendingJoinEncounter =
    !localEncounterId && localHeroId
      ? Object.values(encounters).find(
          (enc) =>
            enc.victoryResult == null &&
            enc.pendingJoiners.some((pj) => pj.kind === 'hero' && pj.heroId === localHeroId)
        ) ?? null
      : null;
  const effectiveEncounterId = localEncounterId ?? pendingJoinEncounter?.encounterId ?? null;
  const effectiveEncounterIdRef = useRef<string | null>(null);
  effectiveEncounterIdRef.current = effectiveEncounterId;
  const localEncounter = effectiveEncounterId ? encounters[effectiveEncounterId] ?? null : null;
  const isPendingJoinerInCombat = Boolean(pendingJoinEncounter);
  const combatants = localEncounter ? localEncounter.combatants : [];
  const turnIndex = localEncounter ? localEncounter.turnIndex : 0;

  const heroWorldsRef = useRef(heroWorlds);
  heroWorldsRef.current = heroWorlds;
  const heroesRef = useRef(heroes);
  heroesRef.current = heroes;
  const encountersRef = useRef(encounters);
  encountersRef.current = encounters;
  const globalVarsRef = useRef(globalVars);
  globalVarsRef.current = globalVars;
  const lobbyStateRef = useRef(lobbyState);
  lobbyStateRef.current = lobbyState;
  const activeMapRef = useRef(activeMap);
  activeMapRef.current = activeMap;
  const npcStatesRef = useRef(npcStates);
  npcStatesRef.current = npcStates;
  const activeDialoguesRef = useRef(activeDialogues);
  activeDialoguesRef.current = activeDialogues;

  const scenarioNpcs = useMemo(() => scenario.npcs ?? [], [scenario.npcs]);
  const defeatedEnemyIds = useMemo(() => {
    const ids: string[] = [];
    const defeatedSet = new Set(defeatedPlacementIds);
    for (const m of liveMaps) {
      for (const p of m.placements) {
        if (!defeatedSet.has(p.id)) continue;
        if (p.enemyIds && p.enemyIds.length > 0) ids.push(...p.enemyIds);
        else if (p.refId) ids.push(p.refId);
      }
    }
    return ids;
  }, [liveMaps, defeatedPlacementIds]);

  const npcEvalContext = useMemo<WorldEvaluationContext>(
    () => ({
      globalVars,
      defeatedPlacementIds,
      defeatedEnemyIds,
      resolvedEventIds,
      openedChestIds,
      inventory: activeInventory,
      actor: heroes.find((h) => h.instanceId === localHeroId) ?? heroes[0],
      npcStates,
    }),
    [
      activeInventory,
      defeatedEnemyIds,
      defeatedPlacementIds,
      globalVars,
      heroes,
      localHeroId,
      npcStates,
      openedChestIds,
      resolvedEventIds,
    ]
  );

  const effectiveNpcList = useMemo(
    () =>
      scenarioNpcs.map((npc) => ({
        npc,
        effective: resolveEffectiveNpcState(npc, npcStates[npc.id], npcEvalContext),
      })),
    [npcEvalContext, npcStates, scenarioNpcs]
  );

  const visibleDialogueView = useMemo(
    () =>
      getVisibleDialogueForController({
        activeDialogues,
        npcStates,
        npcs: scenarioNpcs,
        localControllerId,
        localHeroPos: { mapId: currentMapId, x: partyPos.x, y: partyPos.y },
        evalCtx: npcEvalContext,
      }),
    [activeDialogues, currentMapId, localControllerId, npcEvalContext, npcStates, partyPos.x, partyPos.y, scenarioNpcs]
  );

  const activeDialogueNode = useMemo(() => {
    if (!visibleDialogueView) return null;
    const tree = scenario.dialogues?.[visibleDialogueView.session.dialogueId];
    if (!tree) return null;
    return tree.nodes.find((n) => n.id === visibleDialogueView.session.currentNodeId) ?? null;
  }, [scenario.dialogues, visibleDialogueView]);

  const latestWorldSnapshotDataRef = useRef({
    partyGold,
    inventory,
    equippedGear,
    openedChestIds,
    resolvedEventIds,
    unlockedDoorIds,
    floorItems,
    aiMessages,
    dmWorldNotes,
    banner,
    currentMapId,
    liveMaps,
    liveEnemiesCatalog,
    liveChests,
    liveCustomTerrains,
    globalVars,
    logs,
    defeatedPlacementIds,
    p2pSession,
  });
  latestWorldSnapshotDataRef.current = {
    partyGold,
    inventory,
    equippedGear,
    openedChestIds,
    resolvedEventIds,
    unlockedDoorIds,
    floorItems,
    aiMessages,
    dmWorldNotes,
    banner,
    currentMapId,
    liveMaps,
    liveEnemiesCatalog,
    liveChests,
    liveCustomTerrains,
    globalVars,
    logs,
    defeatedPlacementIds,
    p2pSession,
  };
  const enemyWanderEngineRef = useRef<Record<string, EnemyWanderState>>({});
  const snapshotSeqRef = useRef(0);
  const lastAppliedSeqRef = useRef(-1);
  const lastMoveSyncAtRef = useRef(0);
  const lastMoveIntentAtRef = useRef(0);
  const lastLocalMoveAtRef = useRef(0);
  const pendingMoveFlushRef = useRef<{
    mapId: string;
    x: number;
    y: number;
    facing: FacingDir;
  } | null>(null);

  const [campaignResults, setCampaignResults] = useState<CampaignResultsPayload | null>(
    initialCampaignResults ?? null
  );
  const campaignResultsRef = useRef<CampaignResultsPayload | null>(campaignResults);
  campaignResultsRef.current = campaignResults;
  const runTelemetryRef = useRef<RunTelemetry>(
    createInitialRunTelemetry(heroes, initialSave?.runTelemetry)
  );
  const sessionStartMsRef = useRef<number>(Date.now());

  const snapshotLiveTelemetry = (overrideChestsCount?: number): RunTelemetry => {
    const snap = cloneRunTelemetry(runTelemetryRef.current);
    const liveSecs = Math.max(0, Math.floor((Date.now() - sessionStartMsRef.current) / 1000));
    snap.elapsedSeconds = (runTelemetryRef.current.elapsedSeconds ?? 0) + liveSecs;
    const chestCount = overrideChestsCount ?? openedChestIds.length;
    snap.chestsOpened = Math.max(snap.chestsOpened, chestCount);
    recordPeakSp(snap, heroesRef.current);
    return snap;
  };

  const setCombatants = (
    updater: CombatantState[] | ((prev: CombatantState[]) => CombatantState[]),
    targetEncId: string | null = localEncounterId
  ) => {
    if (!targetEncId) return;
    setEncounters((prev) => {
      const enc = prev[targetEncId];
      if (!enc) return prev;
      const nextCombatants = typeof updater === 'function' ? updater(enc.combatants) : updater;
      const next = {
        ...prev,
        [targetEncId]: { ...enc, combatants: nextCombatants },
      };
      encountersRef.current = next;
      return next;
    });
  };

  useEffect(() => {
    liveEnemiesRef.current = liveEnemies;
  }, [liveEnemies]);

  useEffect(() => {
    playerFacingRef.current = playerFacing;
  }, [playerFacing]);

  const updatePlayerBags = (next: PlayerBagsState) => {
    playerBagsRef.current = next;
    setPlayerBags(next);
    if (multiplayerRole !== 'singleplayer') {
      onRestoreState?.(
        getPlayerGold(next, localControllerId),
        getPlayerBag(next, localControllerId)
      );
    }
  };

  const pushLootToast = (toast: LootToastPayload) => {
    if (multiplayerRole !== 'singleplayer' && toast.targetControllerId !== localControllerId) {
      return;
    }
    setLootToasts((prev) => [...prev.slice(-6), toast]);
    window.setTimeout(() => {
      setLootToasts((prev) => prev.filter((t) => t.id !== toast.id));
    }, 4100);
  };

  const emitLootToast = (toast: LootToastPayload) => {
    if (multiplayerRole === 'singleplayer' || toast.targetControllerId === localControllerId) {
      pushLootToast(toast);
      return;
    }
    if (multiplayerRole === 'host' && latestWorldSnapshotDataRef.current.p2pSession) {
      void latestWorldSnapshotDataRef.current.p2pSession.sendBroadcast({
        type: 'LootToast',
        toast,
      });
    }
  };

  const getBagForController = (controllerId: string): AwardedItem[] =>
    multiplayerRole === 'singleplayer'
      ? inventory
      : getPlayerBag(playerBagsRef.current, controllerId);

  const getGoldForController = (controllerId: string): number =>
    multiplayerRole === 'singleplayer'
      ? partyGold
      : getPlayerGold(playerBagsRef.current, controllerId);

  const getInCombatControllerIds = (): Set<string> => {
    const busy = new Set<string>();
    for (const hw of Object.values(heroWorldsRef.current)) {
      if (hw.encounterId !== null && hw.controllerId) busy.add(hw.controllerId);
    }
    for (const h of heroesRef.current) {
      if (h.encounterId && h.controllerId) busy.add(h.controllerId);
    }
    return busy;
  };

  const getDisplayNameForController = (controllerId: string): string => {
    const player = lobbyStateRef.current?.players.find((p) => p.controllerId === controllerId);
    if (player?.displayName) return player.displayName;
    const hero = heroesRef.current.find((h) => h.controllerId === controllerId);
    return hero?.name ?? 'Teammate';
  };

  const awardForController = (
    controllerId: string,
    goldDelta: number,
    items: AwardedItem[]
  ): PlayerBagsState | null => {
    if (multiplayerRole === 'singleplayer') {
      if (goldDelta !== 0 || items.length > 0) {
        onAwardLoot(goldDelta, items);
      }
      return null;
    }
    const next = awardToPlayerBag(playerBagsRef.current, controllerId, goldDelta, items);
    updatePlayerBags(next);
    return next;
  };

  const consumeForController = (
    controllerId: string,
    itemId: string,
    quantity = 1
  ): { consumed: boolean; nextBags: PlayerBagsState | null } => {
    if (multiplayerRole === 'singleplayer') {
      for (let i = 0; i < quantity; i++) {
        onConsumeItem(itemId);
      }
      return { consumed: true, nextBags: null };
    }
    const res = consumeFromPlayerBag(playerBagsRef.current, controllerId, itemId, quantity);
    if (!res.consumed) return { consumed: false, nextBags: null };
    updatePlayerBags(res.state);
    return { consumed: true, nextBags: res.state };
  };

  const broadcastWorldSnapshot = (overrides?: {
    heroWorlds?: Record<string, HeroWorldState>;
    heroes?: CombatantState[];
    liveEnemies?: AiLiveEnemyInstance[];
    encounters?: Record<string, CombatEncounter>;
    globalVars?: Record<string, VariableState>;
    ambushEvent?: AmbushEventPayload | null;
    campaignResults?: CampaignResultsPayload | null;
    banner?: string | null;
    currentMapId?: string;
    openedChestIds?: string[];
    resolvedEventIds?: string[];
    defeatedPlacementIds?: string[];
    unlockedDoorIds?: string[];
    floorItems?: FloorItem[];
    aiMessages?: AiDmChatMessage[];
    dmWorldNotes?: DmWorldNote[];
    partyGold?: number;
    inventory?: AwardedItem[];
    playerInventories?: Record<string, AwardedItem[]>;
    playerGold?: Record<string, number>;
    equippedGear?: Record<string, { weapon?: LootItem; armor?: LootItem }>;
    npcStates?: Record<string, NpcRuntimeState>;
    activeDialogues?: Record<string, ActiveNpcDialogueSession>;
    swordSwings?: Record<string, { facing: FacingDir; at: number }>;
    lastCombatAnim?: WorldSnapshot['lastCombatAnim'];
    lastLuckAnim?: WorldSnapshot['lastLuckAnim'];
    bossReadyCheck?: WorldSnapshot['bossReadyCheck'];
    includeStaticWorld?: boolean;
  }) => {
    const latest = latestWorldSnapshotDataRef.current;
    if (multiplayerRole !== 'host' || !latest.p2pSession) return;
    const includeStatic = overrides?.includeStaticWorld !== false;
    const nextPlayerInventories =
      overrides?.playerInventories ?? playerBagsRef.current.inventories;
    const nextPlayerGold = overrides?.playerGold ?? playerBagsRef.current.gold;
    const nowTs = Date.now();
    const rawSwings = overrides?.swordSwings ?? swordSwingsByHeroRef.current;
    const activeSwings: Record<string, { facing: FacingDir; at: number }> = {};
    for (const [hid, sw] of Object.entries(rawSwings)) {
      if (nowTs - sw.at < 450) activeSwings[hid] = sw;
    }
    swordSwingsByHeroRef.current = activeSwings;
    snapshotSeqRef.current += 1;
    const snapshot: WorldSnapshot = {
      seq: snapshotSeqRef.current,
      timestamp: nowTs,
      currentMapId: overrides?.currentMapId ?? latest.currentMapId,
      heroWorlds: overrides?.heroWorlds ?? heroWorldsRef.current,
      heroes: overrides?.heroes ?? heroesRef.current,
      liveEnemies: overrides?.liveEnemies ?? liveEnemiesRef.current,
      encounters: overrides?.encounters ?? encountersRef.current,
      globalVars: overrides?.globalVars ?? latest.globalVars,
      partyGold: overrides?.partyGold ?? latest.partyGold,
      inventory: overrides?.inventory ?? latest.inventory,
      playerInventories: nextPlayerInventories,
      playerGold: nextPlayerGold,
      equippedGear: overrides?.equippedGear ?? latest.equippedGear,
      openedChestIds: overrides?.openedChestIds ?? latest.openedChestIds,
      resolvedEventIds: overrides?.resolvedEventIds ?? latest.resolvedEventIds,
      defeatedPlacementIds: overrides?.defeatedPlacementIds ?? latest.defeatedPlacementIds,
      unlockedDoorIds: overrides?.unlockedDoorIds ?? latest.unlockedDoorIds,
      floorItems: overrides?.floorItems ?? latest.floorItems,
      ...(includeStatic
        ? {
            liveMaps: latest.liveMaps,
            liveEnemiesCatalog: latest.liveEnemiesCatalog,
            liveChests: latest.liveChests,
            liveCustomTerrains: latest.liveCustomTerrains,
            logs: latest.logs,
          }
        : { logs: [] }),
      aiMessages: overrides?.aiMessages ?? latest.aiMessages,
      dmWorldNotes: overrides?.dmWorldNotes ?? latest.dmWorldNotes,
      ambushEvent: overrides?.ambushEvent ?? null,
      campaignResults:
        overrides?.campaignResults !== undefined
          ? overrides.campaignResults
          : campaignResultsRef.current,
      ...(overrides?.banner !== undefined ? { banner: overrides.banner } : {}),
      npcStates: overrides?.npcStates ?? npcStatesRef.current,
      activeDialogues: overrides?.activeDialogues ?? activeDialoguesRef.current,
      ...(Object.keys(activeSwings).length > 0 ? { swordSwings: activeSwings } : {}),
      ...(overrides?.lastCombatAnim ? { lastCombatAnim: overrides.lastCombatAnim } : {}),
      ...(overrides?.lastLuckAnim ? { lastLuckAnim: overrides.lastLuckAnim } : {}),
      bossReadyCheck:
        overrides?.bossReadyCheck !== undefined
          ? overrides.bossReadyCheck
          : bossReadyCheckRef.current,
    };
    void latest.p2pSession.sendBroadcast({ type: 'WorldSnapshot', snapshot });
  };

  const triggerNpcParticleBursts = (bursts: NpcParticleBurstTrigger[]) => {
    const curMapId = activeMapRef.current?.id;
    const tilePx = viewportSize.h <= 520 ? 38 : 52;
    for (const b of bursts) {
      if (b.mapId !== curMapId) continue;
      const cfg =
        scenario.particles?.[b.emitterId] ??
        PARTICLE_PRESETS.find((p) => p.id === b.emitterId) ??
        PARTICLE_PRESETS[0];
      if (cfg) {
        mapParticleSysRef.current?.spawnBurst(
          cfg,
          (b.x + 0.5) * tilePx,
          (b.y + 0.5) * tilePx
        );
      }
    }
  };

  const applyNpcActionsFromScript = (actions?: NpcScriptAction[]): Record<string, NpcRuntimeState> => {
    if (!actions || actions.length === 0) return npcStatesRef.current;
    const applied = applyNpcScriptActions(npcStatesRef.current, actions, scenario);
    npcStatesRef.current = applied.npcStates;
    setNpcStates(applied.npcStates);
    triggerNpcParticleBursts(applied.particleBursts);
    if (applied.logs.length > 0) {
      onLog({
        category: 'system',
        title: 'World NPC Update',
        details: applied.logs,
      });
    }
    return applied.npcStates;
  };

  const playCampaignVictoryAudio = (soundId?: string) => {
    const sid = soundId?.trim() || 'sfx_victory';
    const media = scenario.mediaPool ?? [];
    const matched = media.find((m) => m.id === sid || m.name.toLowerCase() === sid.toLowerCase());
    if (sid.startsWith('bgm_') || matched?.kind === 'music') {
      audioEngine.startBgm(sid, media);
    } else {
      audioEngine.playSound(sid, media);
    }
  };

  const triggerCampaignComplete = (
    trigger: CampaignCompletionTrigger,
    opts?: {
      heroes?: CombatantState[];
      resolvedEventIds?: string[];
      defeatedPlacementIds?: string[];
      openedChestIds?: string[];
    }
  ) => {
    if (multiplayerRole === 'peer') return;
    const latest = latestWorldSnapshotDataRef.current;
    const finalHeroes = opts?.heroes ?? heroesRef.current;
    const liveTel = snapshotLiveTelemetry(opts?.openedChestIds?.length);
    const results = buildCampaignResultsPayload({
      scenario,
      maps: latest.liveMaps,
      enemiesCatalog: latest.liveEnemiesCatalog,
      heroes: finalHeroes,
      telemetry: liveTel,
      resolvedEventIds: opts?.resolvedEventIds ?? latest.resolvedEventIds,
      defeatedPlacementIds: opts?.defeatedPlacementIds ?? latest.defeatedPlacementIds,
      openedChestIds: opts?.openedChestIds ?? latest.openedChestIds,
      lobbyState: lobbyStateRef.current,
      isMultiplayer: multiplayerRole !== 'singleplayer',
      trigger,
    });

    campaignResultsRef.current = results;
    setVictoryResult(null);
    setCampaignResults(results);
    playCampaignVictoryAudio(results.victorySoundId);
    setBanner(`🏆 ${results.title} (Rank ${results.rank})`);
    onLog({
      category: 'system',
      title: `Campaign Completed: ${results.title}`,
      details: [
        `Rank ${results.rank} (${results.rankScore}/100)`,
        results.epilogue,
      ],
    });

    if (multiplayerRole === 'host' && latest.p2pSession) {
      void latest.p2pSession.sendBroadcast(buildCampaignCompletedBroadcast(results));
      broadcastWorldSnapshot({
        campaignResults: results,
        heroes: finalHeroes,
        resolvedEventIds: opts?.resolvedEventIds ?? latest.resolvedEventIds,
        defeatedPlacementIds: opts?.defeatedPlacementIds ?? latest.defeatedPlacementIds,
        openedChestIds: opts?.openedChestIds ?? latest.openedChestIds,
        banner: `🏆 ${results.title} (Rank ${results.rank})`,
      });
    }
  };

  const consumeScriptResultTelemetry = (
    res: ScriptExecutionResult,
    actorHero?: CombatantState,
    combatantsOverride?: CombatantState[]
  ): CampaignCompletionTrigger | undefined => {
    recordScriptExecutionTelemetry(runTelemetryRef.current, {
      metrics: res.combatMetrics,
      luckEvents: res.luckEvents,
      actorHero,
      combatants: combatantsOverride ?? res.updatedCombatants,
    });
    if (res.npcActions && res.npcActions.length > 0) {
      applyNpcActionsFromScript(res.npcActions);
    }
    if (res.revealedMinimapIds && res.revealedMinimapIds.length > 0) {
      setRevealedMinimapIds((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const rawId of res.revealedMinimapIds!) {
          const id = rawId === '__current__' ? activeMap.id : rawId;
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        return changed ? Array.from(next) : prev;
      });
    }
    return res.campaignComplete;
  };

  const applyWorldSnapshot = (snap: WorldSnapshot) => {
    if (multiplayerRole !== 'peer') return;
    if (snap.seq <= lastAppliedSeqRef.current) return;
    lastAppliedSeqRef.current = snap.seq;

    const myHero =
      snap.heroes.find((h) => h.controllerId === localControllerId) ?? snap.heroes[0];
    const myHw = myHero ? snap.heroWorlds[myHero.instanceId] : undefined;
    const drift = myHw
      ? Math.hypot(myHw.x - partyPosRef.current.x, myHw.y - partyPosRef.current.y)
      : 0;
    const timeSinceLocalMove = performance.now() - lastLocalMoveAtRef.current;
    const shouldSnapLocalPos = Boolean(
      myHw &&
        (myHw.mapId !== currentMapId ||
          myHw.encounterId !== null ||
          drift > 4.0 ||
          (timeSinceLocalMove > 450 && drift > 0.35))
    );

    const prevLocalHw = myHero ? heroWorldsRef.current[myHero.instanceId] : undefined;
    const mergedHeroWorlds =
      !shouldSnapLocalPos && myHero && myHw && prevLocalHw && prevLocalHw.mapId === myHw.mapId
        ? {
            ...snap.heroWorlds,
            [myHero.instanceId]: {
              ...myHw,
              x: partyPosRef.current.x,
              y: partyPosRef.current.y,
              facing: playerFacingRef.current,
            },
          }
        : snap.heroWorlds;

    heroWorldsRef.current = mergedHeroWorlds;
    setHeroWorlds(mergedHeroWorlds);
    heroesRef.current = snap.heroes;
    setHeroes(snap.heroes);
    liveEnemiesRef.current = snap.liveEnemies;
    setLiveEnemies(snap.liveEnemies);
    encountersRef.current = snap.encounters;
    setEncounters(snap.encounters);
    globalVarsRef.current = snap.globalVars;
    setGlobalVars(snap.globalVars);
    setEquippedGear(snap.equippedGear);
    openedChestIdsRef.current = snap.openedChestIds;
    setOpenedChestIds(snap.openedChestIds);
    setResolvedEventIds(snap.resolvedEventIds);
    setDefeatedPlacementIds(snap.defeatedPlacementIds);
    setUnlockedDoorIds(snap.unlockedDoorIds);
    floorItemsRef.current = snap.floorItems;
    setFloorItems(snap.floorItems);
    const peerEnc = myHw?.encounterId ? snap.encounters[myHw.encounterId] : undefined;
    const nextPeerTurnKey = peerEnc
      ? `${peerEnc.encounterId}:${peerEnc.turnIndex}:${peerEnc.actionSeq}`
      : '';
    if (nextPeerTurnKey !== lastPeerTurnKeyRef.current) {
      lastPeerTurnKeyRef.current = nextPeerTurnKey;
      setActionBusy(false);
    }
    if (snap.liveMaps) setLiveMaps(snap.liveMaps);
    if (snap.liveEnemiesCatalog) setLiveEnemiesCatalog(snap.liveEnemiesCatalog);
    if (snap.liveChests) setLiveChests(snap.liveChests);
    if (snap.liveCustomTerrains) setLiveCustomTerrains(snap.liveCustomTerrains);
    if (snap.aiMessages) setAiMessages(snap.aiMessages);
    if (snap.dmWorldNotes) setDmWorldNotes(snap.dmWorldNotes);
    if (snap.ambushEvent) {
      if (snap.ambushEvent.ambushTriggered) {
        setCombatEntryTag('ambush');
      }
      if (snap.banner === undefined) {
        setBanner(
          snap.ambushEvent.ambushTriggered
            ? `⚡ ${snap.ambushEvent.heroName} won SP Coin Flip (${snap.ambushEvent.headsChancePct}%) — AMBUSH on ${snap.ambushEvent.targetEnemyName}!`
            : `⚔️ ${snap.ambushEvent.heroName} joined the battle! (Coin: ${snap.ambushEvent.coinResult})`
        );
      }
    }
    if (snap.swordSwings) {
      const nowTs = Date.now();
      const nextSwings: Record<string, { facing: FacingDir; at: number }> = {};
      for (const [hid, sw] of Object.entries(snap.swordSwings)) {
        if (myHero && hid === myHero.instanceId) continue;
        if (nowTs - sw.at < 450) nextSwings[hid] = sw;
      }
      swordSwingsByHeroRef.current = nextSwings;
      setSwordSwingsByHero(nextSwings);
      if (Object.keys(nextSwings).length > 0) {
        window.setTimeout(() => {
          const t = Date.now();
          setSwordSwingsByHero((cur) => {
            const pruned: Record<string, { facing: FacingDir; at: number }> = {};
            for (const [hid, sw] of Object.entries(cur)) {
              if (t - sw.at < 420) pruned[hid] = sw;
            }
            swordSwingsByHeroRef.current = pruned;
            return pruned;
          });
        }, 360);
      }
    }
    const pendingEncInSnap = myHero
      ? Object.values(snap.encounters).find(
          (e) =>
            e.victoryResult == null &&
            e.pendingJoiners.some((pj) => pj.kind === 'hero' && pj.heroId === myHero.instanceId)
        )?.encounterId
      : undefined;
    const snapEncId = myHw?.encounterId ?? pendingEncInSnap ?? effectiveEncounterId;

    if (
      snap.lastCombatAnim &&
      snap.lastCombatAnim.id !== lastSeenCombatAnimIdRef.current
    ) {
      const anim = snap.lastCombatAnim;
      if (snapEncId && anim.encounterId === snapEncId) {
        lastSeenCombatAnimIdRef.current = anim.id;
        triggerCombatAnimationRef.current?.(anim.attackerId, anim.targetId, anim.kind, () => {});
      }
    }
    if (
      snap.lastLuckAnim &&
      snap.lastLuckAnim.id !== lastSeenLuckAnimIdRef.current
    ) {
      const luck = snap.lastLuckAnim;
      if (snapEncId && luck.encounterId === snapEncId) {
        lastSeenLuckAnimIdRef.current = luck.id;
        playLuckAnimationRef.current?.(luck.actorName, luck.skillName, luck.events, () => {});
      }
    }
    if (snap.bossReadyCheck !== undefined) {
      bossReadyCheckRef.current = snap.bossReadyCheck;
      setBossReadyCheck(snap.bossReadyCheck);
    }
    if (snap.npcStates) {
      npcStatesRef.current = snap.npcStates;
      setNpcStates(snap.npcStates);
    }
    if (snap.activeDialogues !== undefined) {
      activeDialoguesRef.current = snap.activeDialogues;
      setActiveDialogues(snap.activeDialogues);
    }
    if (snap.campaignResults && !campaignResultsRef.current) {
      campaignResultsRef.current = snap.campaignResults;
      setVictoryResult(null);
      setCampaignResults(snap.campaignResults);
      playCampaignVictoryAudio(snap.campaignResults.victorySoundId);
    }
    if (snap.banner !== undefined) setBanner(snap.banner);
    if (snap.playerInventories || snap.playerGold) {
      const nextBags: PlayerBagsState = {
        inventories: snap.playerInventories ?? playerBagsRef.current.inventories,
        gold: snap.playerGold ?? playerBagsRef.current.gold,
      };
      playerBagsRef.current = nextBags;
      setPlayerBags(nextBags);
      onRestoreState?.(
        getPlayerGold(nextBags, localControllerId),
        getPlayerBag(nextBags, localControllerId)
      );
    } else {
      onRestoreState?.(snap.partyGold, snap.inventory);
    }

    if (myHw) {
      if (myHw.mapId !== currentMapId) setCurrentMapId(myHw.mapId);
      if (shouldSnapLocalPos) {
        const nextPos = { x: myHw.x, y: myHw.y };
        partyPosRef.current = nextPos;
        setPartyPos(nextPos);
        playerFacingRef.current = myHw.facing;
        setPlayerFacing(myHw.facing);
      }
    } else if (snap.currentMapId !== currentMapId) {
      setCurrentMapId(snap.currentMapId);
    }
  };

  useEffect(() => {
    if (multiplayerRole === 'peer' && initialWorldSnapshot) {
      applyWorldSnapshot(initialWorldSnapshot);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!onRegisterWorldSnapshotHandler) return;
    onRegisterWorldSnapshotHandler((snap) => {
      applyWorldSnapshot(snap);
    });
    return () => onRegisterWorldSnapshotHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterWorldSnapshotHandler, localControllerId, currentMapId]);

  useEffect(() => {
    if (!onRegisterLootToastHandler) return;
    onRegisterLootToastHandler((toast) => {
      pushLootToast(toast);
    });
    return () => onRegisterLootToastHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterLootToastHandler, localControllerId]);

  useEffect(() => {
    if (!onRegisterCampaignCompletedHandler) return;
    onRegisterCampaignCompletedHandler((results) => {
      if (multiplayerRole !== 'peer') return;
      if (!campaignResultsRef.current || campaignResultsRef.current.completedAt !== results.completedAt) {
        campaignResultsRef.current = results;
        setVictoryResult(null);
        setCampaignResults(results);
        playCampaignVictoryAudio(results.victorySoundId);
      }
    });
    return () => onRegisterCampaignCompletedHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterCampaignCompletedHandler, multiplayerRole]);

  useEffect(() => {
    if (!onRegisterIntentRejectedHandler) return;
    onRegisterIntentRejectedHandler((reason) => {
      setActionBusy(false);
      setBanner(`Action rejected: ${reason}`);
    });
    return () => onRegisterIntentRejectedHandler(null);
  }, [onRegisterIntentRejectedHandler]);

  const isBossEnemyIds = (enemyIds: string[], catalog: Monster[] = liveEnemiesCatalogRef.current) =>
    enemyIds.some((id) => catalog.find((e) => e.id === id)?.tier === 'boss');

  const resolveEncounterMusicContext = (
    enemyIds: string[],
    placementId: string | undefined,
    advMode: 'hero' | 'enemy' | 'none',
    catalog: Monster[],
    targetMapOverride?: ScenarioMap | null
  ): NonNullable<CombatEncounter['musicContext']> => {
    const searchMap = targetMapOverride ?? activeMapRef.current;
    const plc = placementId
      ? searchMap?.placements.find((p) => p.id === placementId)
      : undefined;
    const isBoss = enemyIds.some((id) => catalog.find((t) => t.id === id)?.tier === 'boss');
    const resolvedBgmId = plc?.battleBgmId
      ? resolveBgmSelection(plc.battleBgmId, scenario.rules?.customPlaylists, 'bgm_battle')
      : isBoss
        ? pickRandomBgmId(scenario.rules?.bossBgmIds, scenario.rules?.bossBgmId, 'bgm_boss')
        : advMode === 'hero'
          ? pickRandomBgmId(scenario.rules?.advantageBgmIds, scenario.rules?.advantageBgmId, 'bgm_advantage')
          : advMode === 'enemy'
            ? pickRandomBgmId(scenario.rules?.disadvantageBgmIds, scenario.rules?.disadvantageBgmId, 'bgm_disadvantage')
            : pickRandomBgmId(scenario.rules?.battleBgmIds, scenario.rules?.battleBgmId, 'bgm_battle');
    return { advMode, isBoss, overrideBgmId: plc?.battleBgmId, resolvedBgmId };
  };

  const startCombatWithEnemyIds = (
    enemyIds: string[],
    reason: string,
    advantage: boolean | 'hero' | 'enemy' | 'none' = 'none',
    placementId?: string,
    overrideCatalog?: Monster[],
    overrideHeroes?: CombatantState[],
    triggerHeroIdOverride?: string,
    combatTileOverride?: { x: number; y: number },
    readyHeroIdsOverride?: string[],
    precomputedMusicContext?: CombatEncounter['musicContext']
  ) => {
    const advMode: 'hero' | 'enemy' | 'none' =
      advantage === true ? 'hero' : advantage === false ? 'none' : advantage;
    const advantageState: EncounterAdvantageState =
      advMode === 'hero' ? 'advantage' : advMode === 'enemy' ? 'disadvantage' : 'normal';
    if (enemyIds.length === 0) return;
    const catalog = overrideCatalog ?? liveEnemiesCatalogRef.current;
    const trigHeroId = triggerHeroIdOverride ?? localHeroId;
    const trigHw = heroWorldsRef.current[trigHeroId];
    const trigMapId = trigHw?.mapId ?? currentMapId;
    const trigMap =
      latestWorldSnapshotDataRef.current.liveMaps.find((m) => m.id === trigMapId) ??
      activeMapRef.current;
    const plc = placementId
      ? trigMap?.placements.find(
          (p) =>
            p.id === placementId ||
            (p.kind === 'spawn_zone' && placementId.startsWith(`${p.id}_sp_`))
        )
      : undefined;
    const liveFoeMatch = placementId ? liveEnemiesRef.current.find((e) => e.id === placementId) : undefined;
    const trigHeroObj = (overrideHeroes ?? heroesRef.current).find((h) => h.instanceId === trigHeroId);
    const trigControllerId = trigHeroObj?.controllerId ?? localControllerId;
    const combatTile = combatTileOverride
      ? combatTileOverride
      : liveFoeMatch
      ? { x: Math.round(liveFoeMatch.x), y: Math.round(liveFoeMatch.y) }
      : plc
      ? { x: plc.x, y: plc.y }
      : { x: Math.round(trigHw?.x ?? partyPosRef.current.x), y: Math.round(trigHw?.y ?? partyPosRef.current.y) };

    const encId = `enc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const proxRes = createEncounterFromProximity({
      encounterId: encId,
      mapId: trigHw?.mapId ?? currentMapIdRef.current,
      combatTile,
      reason,
      advantageState,
      heroWorlds: heroWorldsRef.current,
      heroes: overrideHeroes ?? heroesRef.current,
      liveEnemies: liveEnemiesRef.current,
      enemyCatalog: catalog,
      placement: plc,
      rules: scenario.rules,
      triggerHeroId: trigHeroId || undefined,
      readyHeroIds: readyHeroIdsOverride,
      triggerPlacementId: placementId,
      fallbackEnemyIds: enemyIds,
      globalCombatStart: scenario.globalCombatStart,
      globalHeroAmbush: scenario.globalHeroAmbush,
      globalEnemyDanger: scenario.globalEnemyDanger,
      globalVars: globalVarsRef.current,
      inventory: getBagForController(trigControllerId),
    });

    const spawnedEnemies = proxRes.encounter.combatants.filter((c) => c.kind === 'monster');
    if (spawnedEnemies.length === 0) return;

    const encMusicContext: NonNullable<CombatEncounter['musicContext']> =
      precomputedMusicContext ??
      resolveEncounterMusicContext(enemyIds, placementId, advMode, catalog, trigMap);

    // Entries that bypass the animated intro (AI GM, peer split-world, instant
    // preset) still warm their encounter assets in the background.
    void preloadMediaAssets(
      resolveMediaAssets(
        collectEncounterMediaIds(
          enemyIds,
          {
            mediaPool: scenario.mediaPool,
            monsters: catalog,
            npcs: scenario.npcs,
            customTerrains: liveCustomTerrains,
            particles: scenario.particles,
            rules: scenario.rules,
          },
          encMusicContext.resolvedBgmId
        ),
        scenario.mediaPool
      )
    ).catch(() => {});

    const isLocalEncounter = !triggerHeroIdOverride || triggerHeroIdOverride === localHeroId;
    if (isLocalEncounter) {
      setCombatMusicContext(encMusicContext);
    }

    if (advMode === 'hero') {
      runTelemetryRef.current.ambushCount += 1;
      const trigHero = proxRes.heroes.find((h) => h.instanceId === trigHeroId);
      if (trigHero) {
        const ht = ensureHeroTelemetry(runTelemetryRef.current, trigHero);
        ht.ambushesTriggered += 1;
      }
    } else if (advMode === 'enemy') {
      runTelemetryRef.current.dangerCount += 1;
      const trigHero = proxRes.heroes.find((h) => h.instanceId === trigHeroId);
      if (trigHero) {
        const ht = ensureHeroTelemetry(runTelemetryRef.current, trigHero);
        ht.dangerTriggered += 1;
      }
    }
    recordPeakSp(runTelemetryRef.current, proxRes.heroes);

    const encounterWithMusic: CombatEncounter = {
      ...proxRes.encounter,
      musicContext: encMusicContext,
    };

    const nextEncounters = {
      ...encountersRef.current,
      [encId]: encounterWithMusic,
    };
    encountersRef.current = nextEncounters;
    setEncounters(nextEncounters);

    heroWorldsRef.current = proxRes.heroWorlds;
    setHeroWorlds(proxRes.heroWorlds);

    heroesRef.current = proxRes.heroes;
    setHeroes(proxRes.heroes);

    liveEnemiesRef.current = proxRes.liveEnemies;
    setLiveEnemies(proxRes.liveEnemies);

    globalVarsRef.current = proxRes.globalVars;
    setGlobalVars(proxRes.globalVars);

    if (proxRes.goldDelta !== 0) awardForController(trigControllerId, proxRes.goldDelta, []);
    if (isLocalEncounter) {
      setSelectedTargetId(spawnedEnemies[0].instanceId);
      setBattleSubMenu('skills');
      setBagOpen(false);
      setPendingTargetAction(null);
      setPendingConfirmSkill(null);
      setEscapeBonusQueue(null);
      setVictoryResult(null);
      setCombatEntryTag(advMode === 'hero' ? 'ambush' : advMode === 'enemy' ? 'danger' : null);
    }
    const firstStrike = advMode === 'hero';
    onLog({
      category: 'system',
      title: `${firstStrike ? 'AMBUSH! First Strike: ' : 'Combat Started: '}${reason}`,
      details: [...spawnedEnemies.map((e) => `${e.name} (${e.maxHp} HP)`), ...proxRes.logs],
    });
    broadcastWorldSnapshot({
      heroWorlds: proxRes.heroWorlds,
      heroes: proxRes.heroes,
      liveEnemies: proxRes.liveEnemies,
      encounters: nextEncounters,
      globalVars: proxRes.globalVars,
    });
  };

  const captureOverworldSnapshot = (
    heroPos: { x: number; y: number },
    enemyPos: { x: number; y: number } | null,
    focusPct: { xPct: number; yPct: number },
    variant: 'ambush' | 'danger' | 'normal'
  ): string | null => {
    if (typeof document === 'undefined' || !activeMap) return null;
    try {
      const vw = Math.max(1, viewportSize.w);
      const vh = Math.max(1, viewportSize.h);
      const canvas = document.createElement('canvas');
      canvas.width = vw;
      canvas.height = vh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#090d12';
      ctx.fillRect(0, 0, vw, vh);

      const zoomOriginX = (focusPct.xPct / 100) * vw;
      const zoomOriginY = (focusPct.yPct / 100) * vh;

      ctx.save();
      ctx.translate(zoomOriginX, zoomOriginY);
      ctx.scale(1.14, 1.14);
      ctx.translate(-zoomOriginX + camX, -zoomOriginY + camY);

      const terrainColors: Record<string, string> = {
        grass: '#1e3a24',
        stone: '#334155',
        water: '#0c4a6e',
        sand: '#785a28',
        wood: '#452719',
        void: '#090d12',
      };
      for (const ct of liveCustomTerrains) {
        terrainColors[ct.id] = ct.color || '#334155';
      }

      for (let ty = minVisY; ty <= maxVisY; ty++) {
        for (let tx = minVisX; tx <= maxVisX; tx++) {
          const tile = activeMap.tiles[ty * activeMap.width + tx] ?? 'stone';
          ctx.fillStyle = terrainColors[tile] ?? '#1e293b';
          ctx.fillRect(tx * TILE_PX, ty * TILE_PX, TILE_PX, TILE_PX);
          ctx.strokeStyle = 'rgba(255,255,255,0.04)';
          ctx.strokeRect(tx * TILE_PX, ty * TILE_PX, TILE_PX, TILE_PX);
        }
      }

      // Eye-view dim layer so map silhouettes remain faintly visible
      ctx.fillStyle = 'rgba(4, 7, 14, 0.72)';
      ctx.fillRect(minVisX * TILE_PX, minVisY * TILE_PX, (maxVisX - minVisX + 1) * TILE_PX, (maxVisY - minVisY + 1) * TILE_PX);

      // Brightly lit & glowing hero token
      const hx = (heroPos.x + 0.5) * TILE_PX;
      const hy = (heroPos.y + 0.5) * TILE_PX;
      const r = (TILE_PX - 12) / 2;
      ctx.save();
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();
      ctx.restore();

      // Brightly lit & glowing engaging enemy token
      if (enemyPos) {
        const ex = (enemyPos.x + 0.5) * TILE_PX;
        const ey = (enemyPos.y + 0.5) * TILE_PX;
        ctx.save();
        ctx.shadowColor = '#f87171';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(ex, ey, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#fecaca';
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      if (variant === 'danger') {
        ctx.fillStyle = 'rgba(185, 28, 28, 0.34)';
        ctx.fillRect(0, 0, vw, vh);
      }

      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  };

  const launchCombatWithTransition = (
    enemyIds: string[],
    reason: string,
    advantage: 'hero' | 'enemy' | 'none' = 'none',
    placementId?: string,
    showCallout: boolean = true
  ) => {
    if (combatTransitionRef.current || enemyIds.length === 0) return;
    const catalog = liveEnemiesCatalogRef.current;
    const boss = isBossEnemyIds(enemyIds, catalog);
    const variant: 'ambush' | 'danger' | 'normal' =
      !boss && showCallout && advantage === 'hero'
        ? 'ambush'
        : !boss && showCallout && advantage === 'enemy'
        ? 'danger'
        : 'normal';
    const label: 'AMBUSH!!' | 'DANGER!!' | undefined =
      variant === 'ambush' ? 'AMBUSH!!' : variant === 'danger' ? 'DANGER!!' : undefined;

    // Resolve the encounter music once so the preload and the actual combat
    // entry pick the same (possibly randomized) BGM track.
    const musicContext = resolveEncounterMusicContext(enemyIds, placementId, advantage, catalog);
    // Kick off combat asset decoding in parallel with the transition animation.
    const combatAssetsReady: Promise<void> = preloadMediaAssets(
      resolveMediaAssets(
        collectEncounterMediaIds(
          enemyIds,
          {
            mediaPool: scenario.mediaPool,
            monsters: catalog,
            npcs: scenario.npcs,
            customTerrains: liveCustomTerrains,
            particles: scenario.particles,
            rules: scenario.rules,
          },
          musicContext.resolvedBgmId
        ),
        scenario.mediaPool
      )
    ).catch(() => {});

    if (combatIntroPreset === 'instant') {
      setCombatHudStage('ready');
      startCombatWithEnemyIds(
        enemyIds,
        reason,
        advantage,
        placementId,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        musicContext
      );
      return;
    }

    clearCombatIntroTimers();
    const key = Date.now();
    const token = ++combatTransitionTokenRef.current;
    const isCurrent = () => combatTransitionTokenRef.current === token;
    /** Animation length before the combat screen may appear. */
    const minAnimationMs = combatIntroPreset === 'classic' ? 460 : 1000;

    /**
     * Wait for both the minimum animation duration and the encounter assets.
     * If decoding is still in flight, hold the current dramatic pose (with a
     * subtle pulse) and release as soon as it finishes — or at the 2.5s cap.
     */
    const runGatedIntro = (onReady: () => void) => {
      let minDone = false;
      let assetsReady = false;
      let released = false;
      let holdShown = false;

      const tryRelease = () => {
        if (!isCurrent() || released) return;
        if (minDone && !assetsReady && !holdShown) {
          holdShown = true;
          setCombatTransition((prev) =>
            prev && prev.key === key ? { ...prev, holdActive: true } : prev
          );
        }
        if (!minDone || !assetsReady) return;
        released = true;
        setCombatTransition((prev) =>
          prev && prev.key === key ? { ...prev, holdActive: false } : prev
        );
        onReady();
      };

      const tMin = window.setTimeout(() => {
        minDone = true;
        tryRelease();
      }, minAnimationMs);
      // Hard fallback: never let a broken/missing asset URL stall the player.
      const tMax = window.setTimeout(() => {
        assetsReady = true;
        tryRelease();
      }, COMBAT_ASSET_MAX_WAIT_MS);
      combatIntroTimersRef.current.push(tMin, tMax);
      void combatAssetsReady.then(() => {
        assetsReady = true;
        tryRelease();
      });
    };

    if (combatIntroPreset === 'classic') {
      setCombatHudStage('hidden');
      const transition = { preset: 'classic' as const, variant, label, key, phase: 'focus' as const };
      combatTransitionRef.current = transition;
      setCombatTransition(transition);
      runGatedIntro(() => {
        if (!isCurrent()) return;
        startCombatWithEnemyIds(
          enemyIds,
          reason,
          advantage,
          placementId,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          musicContext
        );
        setCombatHudStage('entering');
        const t2 = window.setTimeout(() => {
          if (!isCurrent()) return;
          setCombatTransition((prev) => (prev && prev.key === key ? null : prev));
          setCombatHudStage('ready');
        }, 500);
        combatIntroTimersRef.current.push(t2);
      });
      return;
    }

    // "Diagonal Slash" (slash) choreographed 3-phase sequence
    audioEngine.playSound(variant === 'normal' ? 'sfx_sword' : 'sfx_ambush', scenario.mediaPool ?? []);

    const hw = heroWorldsRef.current[localHeroId];
    const heroPos = hw ? { x: hw.x, y: hw.y } : { x: partyPosRef.current.x, y: partyPosRef.current.y };
    const liveFoe = placementId ? liveEnemiesRef.current.find((e) => e.id === placementId) : undefined;
    const mapPlacement = placementId
      ? activeMapRef.current?.placements.find((p) => p.id === placementId)
      : undefined;
    const enemyPos = liveFoe
      ? { x: liveFoe.x, y: liveFoe.y }
      : mapPlacement
      ? { x: mapPlacement.x, y: mapPlacement.y }
      : null;

    const focusPct = computeFocusPointPct(heroPos, enemyPos, camX, camY, TILE_PX, viewportSize.w, viewportSize.h);
    const focusWorld = {
      x: enemyPos ? (heroPos.x + enemyPos.x) / 2 + 0.5 : heroPos.x + 0.5,
      y: enemyPos ? (heroPos.y + enemyPos.y) / 2 + 0.5 : heroPos.y + 0.5,
    };
    const playerCenterPct = computeZoomedPointPct(
      heroPos,
      camX,
      camY,
      TILE_PX,
      viewportSize.w,
      viewportSize.h,
      focusPct,
      1.14
    );
    const split = computeDiagonalSplitPolygons(pickRandomSlashAngle(), playerCenterPct);
    // Capture frozen map snapshot immediately at t=0ms while map is still mounted
    const snapshotUrl = captureOverworldSnapshot(heroPos, enemyPos, focusPct, variant);

    setCombatHudStage('hidden');
    const transition = {
      preset: 'slash' as const,
      variant,
      label,
      key,
      phase: 'focus' as const,
      split,
      focusPct,
      focusWorld,
      enemyPlacementId: placementId,
      snapshotUrl,
      focusActive: false,
      holdActive: false,
    };
    combatTransitionRef.current = transition;
    setCombatTransition(transition);

    const tFocusIn = window.setTimeout(() => {
      setCombatTransition((prev) =>
        prev && prev.key === key ? { ...prev, focusActive: true } : prev
      );
    }, 16);
    combatIntroTimersRef.current.push(tFocusIn);

    // After the 1.0s focus hold (plus any asset-decoding hold), mount the
    // EncounterRunner & banner underneath, then slice apart over 1.0s.
    runGatedIntro(() => {
      if (!isCurrent()) return;
      setCombatHudStage('hidden');
      startCombatWithEnemyIds(
        enemyIds,
        reason,
        advantage,
        placementId,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        musicContext
      );
      setCombatTransition((prev) =>
        prev && prev.key === key ? { ...prev, phase: 'split', splitActive: false } : prev
      );
      const tSlide = window.setTimeout(() => {
        setCombatTransition((prev) =>
          prev && prev.key === key ? { ...prev, splitActive: true } : prev
        );
      }, 16);
      combatIntroTimersRef.current.push(tSlide);

      if (variant === 'normal') {
        // Right as the diagonal split finishes, trigger HUD pop-out & skill bar slide-in.
        const tReveal = window.setTimeout(() => {
          setCombatTransition((prev) => (prev && prev.key === key ? null : prev));
          setCombatHudStage('entering');
        }, 1000);
        const tReady = window.setTimeout(() => {
          setCombatHudStage('ready');
        }, 1400);
        combatIntroTimersRef.current.push(tReveal, tReady);
      } else {
        // Halves have slid off-screen; hold mid-top banner for 1.0s.
        const tBanner = window.setTimeout(() => {
          setCombatTransition((prev) =>
            prev && prev.key === key
              ? { ...prev, phase: 'banner', bannerTarget: null, dangerTintFade: false }
              : prev
          );
        }, 1000);

        // Shrink/move banner to the HUD badge, fade danger tint, pop out HUD.
        const tSlam = window.setTimeout(() => {
          const badgeEl = combatEntryBadgeRef.current;
          const vw = Math.max(1, window.innerWidth || viewportSize.w);
          const vh = Math.max(1, window.innerHeight || viewportSize.h);
          let bannerTarget: { dx: number; dy: number; scale: number } = {
            dx: -vw * 0.25,
            dy: -vh * 0.2,
            scale: 0.35,
          };
          if (badgeEl) {
            const rect = badgeEl.getBoundingClientRect();
            const startX = vw / 2;
            const startY = vh * 0.25;
            const targetX = rect.left + rect.width / 2;
            const targetY = rect.top + rect.height / 2;
            bannerTarget = {
              dx: targetX - startX,
              dy: targetY - startY,
              scale: Math.max(0.25, Math.min(0.55, rect.height / 72)),
            };
          }
          setCombatHudStage('entering');
          setCombatTransition((prev) =>
            prev && prev.key === key ? { ...prev, bannerTarget, dangerTintFade: true } : prev
          );
        }, 2000);

        const tDone = window.setTimeout(() => {
          setCombatTransition((prev) => (prev && prev.key === key ? null : prev));
          setCombatHudStage('ready');
        }, 2400);
        combatIntroTimersRef.current.push(tBanner, tSlam, tDone);
      }
    });
  };

  const pickSpreadCandidate = (
    candidates: Array<{ x: number; y: number }>,
    occupied: Array<{ x: number; y: number }>
  ): { x: number; y: number } => {
    if (occupied.length === 0) {
      const idx = Math.floor(Math.random() * candidates.length);
      return candidates.splice(idx, 1)[0];
    }
    const scored = candidates.map((cand, idx) => {
      let minDist = Infinity;
      for (const occ of occupied) {
        const d = Math.hypot(cand.x - occ.x, cand.y - occ.y);
        if (d < minDist) minDist = d;
      }
      return { idx, minDist };
    });
    scored.sort((a, b) => b.minDist - a.minDist);
    const poolSize = Math.min(3, scored.length);
    const chosen = scored[Math.floor(Math.random() * poolSize)].idx;
    return candidates.splice(chosen, 1)[0];
  };

  const buildLiveEnemiesForMap = (
    targetMap: ScenarioMap,
    safeOrigin: { x: number; y: number }
  ): AiLiveEnemyInstance[] => {
    const result: AiLiveEnemyInstance[] = [];
    const dirs: FacingDir[] = ['N', 'S', 'E', 'W'];
    for (const p of targetMap.placements) {
      if (p.kind === 'enemy' && !defeatedPlacementIds.includes(p.id)) {
        const eIds = p.enemyIds && p.enemyIds.length > 0 ? p.enemyIds : p.refId ? [p.refId] : [];
        if (eIds.length === 0) continue;
        const tmpl = liveEnemiesCatalog.find((e) => e.id === eIds[0]);
        const isAmb = p.ambushable !== undefined ? p.ambushable : tmpl?.encounterBehavior !== 'direct_fight';
        const roam = p.roamMode ?? (isAmb ? 'wander_chase' : 'stationary');
        result.push({
          id: p.id,
          mapId: targetMap.id,
          x: p.x,
          y: p.y,
          enemyIds: eIds,
          label: p.label && p.label !== 'Monster' ? p.label : tmpl?.name ?? 'Monster',
          ambushable: isAmb,
          roamMode: roam,
          chasing: false,
          facing: dirs[Math.floor(Math.random() * dirs.length)],
          chaseGraceSeconds: p.chaseGraceSeconds,
          roamMinRadius: p.roamMinRadius,
          roamMaxRadius: p.roamMaxRadius,
          roamWaitMinSeconds: p.roamWaitMinSeconds,
          roamWaitMaxSeconds: p.roamWaitMaxSeconds,
          roamMaxRetries: p.roamMaxRetries,
        });
      } else if (p.kind === 'spawn_zone') {
        if (
          p.spawnDisabledWhenDefeatedId &&
          defeatedPlacementIdsRef.current.includes(p.spawnDisabledWhenDefeatedId)
        ) {
          continue;
        }
        const groups: string[][] =
          p.spawnGroups && p.spawnGroups.length > 0
            ? p.spawnGroups.filter((g) => g.length > 0)
            : (p.enemyIds && p.enemyIds.length > 0 ? p.enemyIds : p.refId ? [p.refId] : []).map((id) => [id]);
        if (groups.length === 0) continue;
        const count = p.spawnCount ?? 2;
        const radius = p.spawnRadius ?? 6;
        const minDist = p.minPlayerDist ?? 5;
        const candidates: Array<{ x: number; y: number }> = [];
        for (let yy = Math.max(1, p.y - radius); yy <= Math.min(targetMap.height - 2, p.y + radius); yy++) {
          for (let xx = Math.max(1, p.x - radius); xx <= Math.min(targetMap.width - 2, p.x + radius); xx++) {
            const tile = targetMap.tiles[yy * targetMap.width + xx];
            const ct = liveCustomTerrains.find((t) => t.id === tile);
            if (ct ? !ct.passable : (tile === 'wall' || tile === 'water')) continue;
            const distToPlayer = Math.abs(xx - safeOrigin.x) + Math.abs(yy - safeOrigin.y);
            if (distToPlayer < minDist) continue;
            const hasBlockingToken = targetMap.placements.some(
              (pl) => pl.x === xx && pl.y === yy && (pl.kind === 'door' || pl.kind === 'portal' || pl.kind === 'shop')
            );
            if (!hasBlockingToken) candidates.push({ x: xx, y: yy });
          }
        }
        const respawnSec = p.spawnRespawnSeconds ?? 0;
        spawnZoneLastSpawnRef.current[p.id] = Date.now();
        for (let i = 0; i < count && candidates.length > 0; i++) {
          const spawnId = `${p.id}_sp_${i}`;
          if (respawnSec <= 0 && defeatedPlacementIds.includes(spawnId)) continue;
          const cell = pickSpreadCandidate(candidates, result);
          const group = groups[i % groups.length];
          const leadTmpl = liveEnemiesCatalog.find((e) => e.id === group[0]);
          const ambushable = group.every(
            (id) => liveEnemiesCatalog.find((e) => e.id === id)?.encounterBehavior !== 'direct_fight'
          );
          result.push({
            id: spawnId,
            mapId: targetMap.id,
            x: cell.x,
            y: cell.y,
            enemyIds: group,
            label:
              group.length > 1
                ? `${leadTmpl?.name ?? 'Patrol'} (+${group.length - 1})`
                : leadTmpl?.name ?? 'Roaming Foe',
            ambushable,
            roamMode: 'wander_chase',
            chasing: false,
            facing: dirs[Math.floor(Math.random() * dirs.length)],
            chaseGraceSeconds: p.chaseGraceSeconds,
            roamMinRadius: p.roamMinRadius,
            roamMaxRadius: p.roamMaxRadius,
            roamWaitMinSeconds: p.roamWaitMinSeconds,
            roamWaitMaxSeconds: p.roamWaitMaxSeconds,
            roamMaxRetries: p.roamMaxRetries,
          });
        }
      }
    }
    return result;
  };

  // Clear combat & initialize live roaming/spawned enemies when switching map areas
  useEffect(() => {
    if (multiplayerRole === 'peer') return;
    if (multiplayerRole === 'singleplayer') {
      setEncounters({});
      encountersRef.current = {};
    }
    setActiveShop(null);
    setActiveSavepoint(null);

    if (multiplayerRole === 'host') {
      const existing = liveEnemiesRef.current;
      const existingMapIds = new Set(existing.map((e) => e.mapId).filter(Boolean));
      const added: AiLiveEnemyInstance[] = [];
      for (const m of liveMaps) {
        if (existingMapIds.has(m.id)) continue;
        const heroPlc = m.placements.find((p) => p.kind === 'hero');
        const safeOrigin = heroPlc ? { x: heroPlc.x, y: heroPlc.y } : { x: 1, y: 1 };
        added.push(...buildLiveEnemiesForMap(m, safeOrigin));
      }
      if (added.length > 0) {
        const merged = [...existing, ...added];
        liveEnemiesRef.current = merged;
        setLiveEnemies(merged);
      }
      return;
    }

    const map = activeMap;
    if (!map) {
      setLiveEnemies([]);
      return;
    }

    const heroPlc = map.placements.find((p) => p.kind === 'hero');
    const safeOrigin = heroPlc ? { x: heroPlc.x, y: heroPlc.y } : partyPos;
    const nextLive = buildLiveEnemiesForMap(map, safeOrigin);
    liveEnemiesRef.current = nextLive;
    setLiveEnemies(nextLive);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMapId, scenario.meta.id]);

  // Periodic respawn for spawn_zone nodes with spawnRespawnSeconds > 0
  useEffect(() => {
    if (multiplayerRole === 'peer') return;
    const mapsToCheck = multiplayerRole === 'host' ? liveMaps : activeMap ? [activeMap] : [];
    const respawningEntries = mapsToCheck.flatMap((m) =>
      m.placements
        .filter((p) => p.kind === 'spawn_zone' && (p.spawnRespawnSeconds ?? 0) > 0)
        .map((p) => ({ map: m, p }))
    );
    if (respawningEntries.length === 0) return;

    const timer = window.setInterval(() => {
      const hasActiveCombat = Object.values(encountersRef.current).some(
        (enc) =>
          enc.combatants.some((c) => c.kind === 'monster' && c.currentHp > 0) &&
          enc.combatants.some((c) => c.kind === 'hero' && c.currentHp > 0)
      );
      if (hasActiveCombat) return;

      const now = Date.now();
      const curEnemies = liveEnemiesRef.current;
      const defeatedSet = new Set(defeatedPlacementIdsRef.current);
      const added: AiLiveEnemyInstance[] = [];

      for (const { map: targetMap, p } of respawningEntries) {
        if (p.spawnDisabledWhenDefeatedId && defeatedSet.has(p.spawnDisabledWhenDefeatedId)) {
          continue;
        }
        const respawnMs = (p.spawnRespawnSeconds ?? 0) * 1000;
        if (respawnMs <= 0) continue;
        const count = p.spawnCount ?? 2;
        const activeForZone = curEnemies.filter(
          (e) => e.id.startsWith(`${p.id}_sp_`) && !defeatedSet.has(e.id)
        );
        if (activeForZone.length >= count) {
          spawnZoneLastSpawnRef.current[p.id] = now;
          continue;
        }
        const lastAt = spawnZoneLastSpawnRef.current[p.id] ?? now;
        if (now - lastAt < respawnMs) continue;

        const groups: string[][] =
          p.spawnGroups && p.spawnGroups.length > 0
            ? p.spawnGroups.filter((g) => g.length > 0)
            : (p.enemyIds && p.enemyIds.length > 0 ? p.enemyIds : p.refId ? [p.refId] : []).map((id) => [id]);
        if (groups.length === 0) continue;

        const radius = p.spawnRadius ?? 6;
        const minDist = p.minPlayerDist ?? 5;
        const heroesOnMap = Object.values(heroWorldsRef.current).filter(
          (hw) => hw.mapId === targetMap.id
        );
        const candidates: Array<{ x: number; y: number }> = [];
        for (let yy = Math.max(1, p.y - radius); yy <= Math.min(targetMap.height - 2, p.y + radius); yy++) {
          for (let xx = Math.max(1, p.x - radius); xx <= Math.min(targetMap.width - 2, p.x + radius); xx++) {
            const tile = targetMap.tiles[yy * targetMap.width + xx];
            const ct = liveCustomTerrains.find((t) => t.id === tile);
            if (ct ? !ct.passable : (tile === 'wall' || tile === 'water')) continue;
            const tooClose =
              heroesOnMap.length > 0
                ? heroesOnMap.some(
                    (hw) => Math.abs(xx - Math.round(hw.x)) + Math.abs(yy - Math.round(hw.y)) < minDist
                  )
                : Math.abs(xx - Math.round(partyPosRef.current.x)) +
                    Math.abs(yy - Math.round(partyPosRef.current.y)) <
                  minDist;
            if (tooClose) continue;
            const hasBlockingToken = targetMap.placements.some(
              (pl) => pl.x === xx && pl.y === yy && (pl.kind === 'door' || pl.kind === 'portal' || pl.kind === 'shop')
            );
            if (!hasBlockingToken) candidates.push({ x: xx, y: yy });
          }
        }
        if (candidates.length === 0) continue;

        let freeSlot = 0;
        while (freeSlot < count && activeForZone.some((e) => e.id === `${p.id}_sp_${freeSlot}`)) {
          freeSlot++;
        }
        const activeOnMap = [
          ...curEnemies.filter((e) => (!e.mapId || e.mapId === targetMap.id) && !defeatedSet.has(e.id)),
          ...added.filter((e) => e.mapId === targetMap.id),
        ];
        const cell = pickSpreadCandidate(candidates, activeOnMap);
        const group = groups[freeSlot % groups.length];
        const leadTmpl = liveEnemiesCatalog.find((e) => e.id === group[0]);
        const ambushable = group.every(
          (id) => liveEnemiesCatalog.find((e) => e.id === id)?.encounterBehavior !== 'direct_fight'
        );
        const dirs: FacingDir[] = ['N', 'S', 'E', 'W'];
        added.push({
          id: `${p.id}_sp_${freeSlot}`,
          mapId: targetMap.id,
          x: cell.x,
          y: cell.y,
          enemyIds: group,
          label:
            group.length > 1
              ? `${leadTmpl?.name ?? 'Patrol'} (+${group.length - 1})`
              : leadTmpl?.name ?? 'Roaming Foe',
          ambushable,
          roamMode: 'wander_chase',
          chasing: false,
          facing: dirs[Math.floor(Math.random() * dirs.length)],
        });
        spawnZoneLastSpawnRef.current[p.id] = now;
      }

      if (added.length > 0) {
        const addedIds = new Set(added.map((a) => a.id));
        setDefeatedPlacementIds((prev) => {
          const next = prev.filter((id) => !addedIds.has(id));
          defeatedPlacementIdsRef.current = next;
          return next;
        });
        setLiveEnemies((prev) => {
          const next = [...prev.filter((e) => !addedIds.has(e.id)), ...added];
          liveEnemiesRef.current = next;
          return next;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeMap, liveMaps, liveCustomTerrains, liveEnemiesCatalog, multiplayerRole]);

  const livingEnemies = combatants.filter((c) => c.kind === 'monster' && c.currentHp > 0);
  const livingHeroes =
    combatants.length > 0
      ? combatants.filter((c) => c.kind === 'hero' && c.currentHp > 0)
      : heroes.filter((h) => h.currentHp > 0);

  const inCombat = combatants.length > 0 && livingEnemies.length > 0 && livingHeroes.length > 0;
  const isDefeat = livingHeroes.length === 0;

  useEffect(() => {
    const el = skillBarRef.current;
    if (!el || !inCombat) return;
    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setSkillBarHeight(h);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [inCombat]);

  useEffect(() => {
    if (!inCombat) {
      setInspectedCombatantId(null);
      setInspectedSkill(null);
      clearSequenceTimers();
      clearLuckTimers();
      if (localEncounterId) inFlightEncounterActionsRef.current.delete(localEncounterId);
      const action = actionRef.current;
      if (action) setCombatTokenOffset(action.attackerId, 0, 0);
      actionRef.current = null;
      setBattleAnim(null);
      setLuckAnim(null);
      setActionBusy(false);
      setSkillBarHidden(false);
      cameraModeRef.current = { type: 'neutral', lambda: CAMERA_NEUTRAL_LAMBDA };
    }
  }, [inCombat, clearSequenceTimers, clearLuckTimers]);

  useEffect(
    () => () => {
      clearSequenceTimers();
      const action = actionRef.current;
      if (action) setCombatTokenOffset(action.attackerId, 0, 0);
      actionRef.current = null;
      if (cameraRafRef.current !== null) {
        cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
    },
    [clearSequenceTimers]
  );

  const exploreResolvedBgmId = useMemo(
    () =>
      activeMap?.bgmId
        ? resolveBgmSelection(activeMap.bgmId, scenario.rules?.customPlaylists)
        : pickRandomBgmId(scenario.rules?.exploreBgmIds, scenario.rules?.exploreBgmId),
    // Re-pick when returning from combat or changing maps
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeMap?.id, activeMap?.bgmId, inCombat, scenario.rules?.exploreBgmId, scenario.rules?.exploreBgmIds, scenario.rules?.customPlaylists]
  );

  useEffect(() => {
    audioEngine.setOverrides(scenario.rules?.audioOverrides);
    let bgmId: string | undefined;
    if (inCombat) {
      const activeMusicCtx = localEncounter?.musicContext ?? combatMusicContext;
      if (activeMusicCtx.resolvedBgmId) {
        bgmId = activeMusicCtx.resolvedBgmId;
      } else if (activeMusicCtx.overrideBgmId) {
        bgmId = resolveBgmSelection(activeMusicCtx.overrideBgmId, scenario.rules?.customPlaylists, 'bgm_battle');
      } else if (activeMusicCtx.isBoss) {
        bgmId = pickRandomBgmId(scenario.rules?.bossBgmIds, scenario.rules?.bossBgmId, 'bgm_boss');
      } else if (activeMusicCtx.advMode === 'hero') {
        bgmId = pickRandomBgmId(scenario.rules?.advantageBgmIds, scenario.rules?.advantageBgmId, 'bgm_advantage');
      } else if (activeMusicCtx.advMode === 'enemy') {
        bgmId = pickRandomBgmId(scenario.rules?.disadvantageBgmIds, scenario.rules?.disadvantageBgmId, 'bgm_disadvantage');
      } else {
        bgmId = pickRandomBgmId(scenario.rules?.battleBgmIds, scenario.rules?.battleBgmId, 'bgm_battle');
      }
    } else {
      bgmId = exploreResolvedBgmId;
    }
    audioEngine.startBgm(bgmId, scenario.mediaPool ?? []);
  }, [
    inCombat,
    activeMap?.bgmId,
    exploreResolvedBgmId,
    localEncounter?.musicContext,
    combatMusicContext,
    scenario.rules?.exploreBgmId,
    scenario.rules?.exploreBgmIds,
    scenario.rules?.battleBgmId,
    scenario.rules?.battleBgmIds,
    scenario.rules?.advantageBgmId,
    scenario.rules?.advantageBgmIds,
    scenario.rules?.disadvantageBgmId,
    scenario.rules?.disadvantageBgmIds,
    scenario.rules?.bossBgmId,
    scenario.rules?.bossBgmIds,
    scenario.rules?.customPlaylists,
    scenario.rules?.audioOverrides,
    scenario.mediaPool,
  ]);

  useEffect(() => {
    return () => audioEngine.stopBgm();
  }, []);

  useEffect(() => {
    if (multiplayerRole === 'peer') return;
    const wonEncounters = Object.values(encounters).filter(
      (enc) =>
        enc.victoryResult == null &&
        enc.combatants.length > 0 &&
        enc.combatants.filter((c) => c.kind === 'monster' && c.currentHp > 0).length === 0
    );
    if (wonEncounters.length === 0) return;

    audioEngine.playSound('sfx_victory', scenario.mediaPool ?? []);

    let nextDefeated = [...defeatedPlacementIds];
    let nextHeroWorlds = { ...heroWorldsRef.current };
    let nextHeroes = [...heroesRef.current];
    let curGlobal = { ...globalVarsRef.current };
    let nextPlayerBags = playerBagsRef.current;
    const nextEncounters = { ...encountersRef.current };
    const allRewardParts: string[] = [];
    const allEndLogs: string[] = [];
    let totalGoldAward = 0;
    const allDroppedItems: AwardedItem[] = [];

    let triggeredCampaignEnd: CampaignCompletionTrigger | undefined;

    for (const enc of wonEncounters) {
      if (enc.placementId && !nextDefeated.includes(enc.placementId)) {
        nextDefeated.push(enc.placementId);
      }

      let curCombatants = enc.combatants;
      for (const unit of curCombatants.filter((c) => c.kind === 'hero' && c.currentHp > 0)) {
        const hooks = [...(unit.onCombatEnd ?? []), ...(scenario.globalCombatEnd ?? [])];
        if (hooks.length > 0) {
          const res = executeEffectBlocks(hooks, unit.instanceId, undefined, curCombatants, Math.random, curGlobal);
          curCombatants = res.updatedCombatants;
          curGlobal = res.updatedGlobalVars;
          allEndLogs.push(...res.logs);
          const cc = consumeScriptResultTelemetry(res, unit, curCombatants);
          if (cc) triggeredCampaignEnd = cc;
        }
      }

      // Run enemy-specific onCombatEnd hooks (e.g. Final Boss defeat -> complete_campaign)
      for (const foe of curCombatants.filter((c) => c.kind === 'monster')) {
        if (foe.onCombatEnd && foe.onCombatEnd.length > 0) {
          const res = executeEffectBlocks(foe.onCombatEnd, foe.instanceId, undefined, curCombatants, Math.random, curGlobal);
          curCombatants = res.updatedCombatants;
          curGlobal = res.updatedGlobalVars;
          allEndLogs.push(...res.logs);
          const cc = consumeScriptResultTelemetry(res, undefined, curCombatants);
          if (cc) triggeredCampaignEnd = cc;
        }
      }

      const defeatedEnemies = curCombatants.filter((c) => c.kind === 'monster');
      let totalXp = 0;
      let totalGold = 0;
      const encDroppedItems: AwardedItem[] = [];
      for (const foe of defeatedEnemies) {
        const tmpl = liveEnemiesCatalog.find((e) => e.id === foe.sourceId);
        if (!tmpl) {
          runTelemetryRef.current.enemiesDefeated += 1;
          continue;
        }
        if (tmpl.tier === 'boss') {
          runTelemetryRef.current.bossesDefeated += 1;
        } else if (tmpl.tier === 'elite') {
          runTelemetryRef.current.minibossesDefeated += 1;
        } else {
          runTelemetryRef.current.enemiesDefeated += 1;
        }
        totalXp += tmpl.xpReward ?? (tmpl.level ?? 1) * 25;
        totalGold += tmpl.goldReward ?? (tmpl.level ?? 1) * 10;
        for (const drop of tmpl.lootDrops ?? []) {
          if (Math.random() * 100 <= drop.dropChance) {
            const qty = randomInt(drop.quantityMin || 1, Math.max(drop.quantityMin || 1, drop.quantityMax || 1));
            const dropEntry: AwardedItem = { item: drop, quantity: qty };
            encDroppedItems.push(dropEntry);
            allDroppedItems.push(dropEntry);
            if (drop.type === 'scroll') {
              runTelemetryRef.current.scrollsDiscovered += qty;
            }
          }
        }
      }
      totalGoldAward += totalGold;

      const xpFormula = scenario.rules?.xpToNextLevelFormula ?? 'level * 100';
      const hpFormula = scenario.rules?.hpPerLevelFormula ?? '8';
      const dmgFormula = scenario.rules?.dmgPerLevelFormula ?? 'level * 2';
      const levelUpMsgs: string[] = [];
      const collectedPendingSkillChoices: PendingSkillChoice[] = [];
      const heroSummaries: Array<{
        instanceId: string;
        name: string;
        prevLevel: number;
        newLevel: number;
        xp: number;
        xpNeeded: number;
        hpGain: number;
        atkGain: number;
        spGain?: number;
        manaGain?: number;
        acGain?: number;
        learnedSkills?: Array<{ name: string; description: string }>;
        upgradedSkills?: Array<{ oldName: string; newName: string; description: string }>;
        notes?: string[];
        survived: boolean;
      }> = [];

      curCombatants = curCombatants.map((unit) => {
        if (unit.kind !== 'hero') return unit;
        const prevLevel = unit.level ?? 1;
        if (unit.currentHp <= 0) {
          const neededDead = Math.max(1, evalLevelFormula(xpFormula, prevLevel, prevLevel * 100));
          heroSummaries.push({
            instanceId: unit.instanceId,
            name: unit.name,
            prevLevel,
            newLevel: prevLevel,
            xp: unit.xp ?? 0,
            xpNeeded: neededDead,
            hpGain: 0,
            atkGain: 0,
            survived: false,
          });
          return { ...unit, encounterId: null };
        }
        let workingUnit: CombatantState = { ...unit };
        const charDef = scenario.heroes.find((c) => c.id === unit.sourceId);
        let lvl = prevLevel;
        let xp = (unit.xp ?? 0) + totalXp;
        let totalHpGain = 0;
        let totalSpGain = 0;
        let totalManaGain = 0;
        let totalAcGain = 0;
        const learnedSkills: Array<{ name: string; description: string }> = [];
        const upgradedSkills: Array<{ oldName: string; newName: string; description: string }> = [];
        const notes: string[] = [];
        const weaponAtk = getWeaponAtkBonus(equippedGear[unit.sourceId]?.weapon);
        const prevAtk =
          unit.atkBonus ??
          evalLevelFormula(dmgFormula, prevLevel, prevLevel * 2) + weaponAtk + (unit.bonusAtkOffset ?? 0);
        let needed = Math.max(1, evalLevelFormula(xpFormula, lvl, lvl * 100));
        while (xp >= needed) {
          xp -= needed;
          lvl += 1;
          const hpGain = evalLevelFormula(hpFormula, lvl, 8);
          workingUnit = {
            ...workingUnit,
            level: lvl,
            maxHp: workingUnit.maxHp + hpGain,
            currentHp: workingUnit.currentHp + hpGain,
          };
          totalHpGain += hpGain;

          const { unit: rewardedUnit, summary } = applyHeroLevelUpMilestones(workingUnit, charDef, lvl);
          workingUnit = rewardedUnit;
          totalHpGain += summary.bonusHp;
          totalSpGain += summary.bonusSp;
          totalManaGain += summary.bonusMana;
          totalAcGain += summary.bonusAc;
          for (const sk of summary.learnedSkills) {
            learnedSkills.push({ name: sk.name, description: sk.description });
          }
          for (const up of summary.upgradedSkills) {
            upgradedSkills.push({
              oldName: up.oldName,
              newName: up.newSkill.name,
              description: up.newSkill.description,
            });
          }
          notes.push(...summary.notes);
          collectedPendingSkillChoices.push(...summary.pendingSkillChoices);

          const rewardParts = [`+${hpGain + summary.bonusHp} Max HP`];
          if (summary.bonusSp > 0) rewardParts.push(`+${summary.bonusSp} SP`);
          if (summary.bonusMana > 0) rewardParts.push(`+${summary.bonusMana} Mana`);
          if (summary.bonusAc !== 0) rewardParts.push(`+${summary.bonusAc} AC`);
          if (summary.bonusAtk !== 0) rewardParts.push(`+${summary.bonusAtk} ATK`);
          for (const sk of summary.learnedSkills) rewardParts.push(`Learned ${sk.name}`);
          for (const up of summary.upgradedSkills) rewardParts.push(`Upgraded ${up.oldName} → ${up.newSkill.name}`);
          levelUpMsgs.push(`${unit.name} reached Lv.${lvl}! (${rewardParts.join(', ')})`);

          needed = Math.max(1, evalLevelFormula(xpFormula, lvl, lvl * 100));
        }
        const atkBonus =
          evalLevelFormula(dmgFormula, lvl, lvl * 2) + weaponAtk + (workingUnit.bonusAtkOffset ?? 0);
        heroSummaries.push({
          instanceId: unit.instanceId,
          name: unit.name,
          prevLevel,
          newLevel: lvl,
          xp,
          xpNeeded: needed,
          hpGain: totalHpGain,
          atkGain: Math.max(0, atkBonus - prevAtk),
          spGain: totalSpGain,
          manaGain: totalManaGain,
          acGain: totalAcGain,
          learnedSkills,
          upgradedSkills,
          notes,
          survived: true,
        });
        return { ...workingUnit, level: lvl, xp, atkBonus, encounterId: null };
      });

      if (collectedPendingSkillChoices.length > 0) {
        setPendingSkillChoices((prev) => [...prev, ...collectedPendingSkillChoices]);
      }

      let lootDistribution:
        | Array<{
            controllerId: string;
            playerName: string;
            gold: number;
            items: AwardedItem[];
          }>
        | undefined;

      if (multiplayerRole !== 'singleplayer') {
        const participantControllerIds = Array.from(
          new Set(
            curCombatants
              .filter((c) => c.kind === 'hero')
              .map((c) => c.controllerId)
              .filter((id): id is string => Boolean(id))
          )
        );
        const effectiveParticipants =
          participantControllerIds.length > 0 ? participantControllerIds : [localControllerId];
        const split = splitCombatLoot({
          participantControllerIds: effectiveParticipants,
          totalGold,
          droppedItems: encDroppedItems,
        });
        lootDistribution = [];
        for (const ctrlId of split.participantIds) {
          const share = split.shares[ctrlId];
          nextPlayerBags = awardToPlayerBag(nextPlayerBags, ctrlId, share.gold, share.items);
          lootDistribution.push({
            controllerId: ctrlId,
            playerName: getDisplayNameForController(ctrlId),
            gold: share.gold,
            items: share.items,
          });
          if (!triggeredCampaignEnd && (share.gold > 0 || share.items.length > 0)) {
            emitLootToast(
              buildLootToast({
                targetControllerId: ctrlId,
                sourceLabel: 'Combat Loot Share',
                gold: share.gold,
                items: share.items,
              })
            );
          }
        }
      }

      if (curCombatants.some((c) => c.instanceId === localHeroId) && !triggeredCampaignEnd) {
        setVictoryResult({
          totalXp,
          totalGold,
          droppedItems: encDroppedItems,
          lootDistribution,
          heroSummaries,
        });
      }

      const updatedHeroMap = new Map<string, CombatantState>();
      for (const c of curCombatants) {
        if (c.kind === 'hero') updatedHeroMap.set(c.instanceId, c);
      }
      nextHeroes = nextHeroes.map((h) => {
        const up = updatedHeroMap.get(h.instanceId);
        if (up) return up;
        return h.encounterId === enc.encounterId ? { ...h, encounterId: null } : h;
      });
      for (const [hid, hw] of Object.entries(nextHeroWorlds)) {
        if (hw.encounterId === enc.encounterId) {
          nextHeroWorlds[hid] = { ...hw, encounterId: null };
        }
      }
      delete nextEncounters[enc.encounterId];

      if (totalXp > 0) allRewardParts.push(`+${totalXp} XP`);
      if (totalGold > 0) allRewardParts.push(`+${totalGold}g`);
      if (levelUpMsgs.length > 0) allRewardParts.push(...levelUpMsgs);
    }

    if (allDroppedItems.length > 0) {
      allRewardParts.push(allDroppedItems.map((d) => `+${d.quantity}x ${d.item.name}`).join(', '));
    }
    if (multiplayerRole === 'singleplayer') {
      if (totalGoldAward > 0 || allDroppedItems.length > 0) {
        onAwardLoot(totalGoldAward, allDroppedItems);
      }
    } else {
      updatePlayerBags(nextPlayerBags);
    }

    const defeatedSetAfter = new Set(nextDefeated);
    const disabledZonePrefixes: string[] = [];
    for (const m of liveMaps) {
      for (const p of m.placements) {
        if (
          p.kind === 'spawn_zone' &&
          p.spawnDisabledWhenDefeatedId &&
          defeatedSetAfter.has(p.spawnDisabledWhenDefeatedId)
        ) {
          disabledZonePrefixes.push(`${p.id}_sp_`);
        }
      }
    }
    let nextLiveEnemiesAfterVictory = liveEnemiesRef.current;
    if (disabledZonePrefixes.length > 0) {
      const filtered = nextLiveEnemiesAfterVictory.filter(
        (e) => !disabledZonePrefixes.some((pref) => e.id.startsWith(pref))
      );
      if (filtered.length !== nextLiveEnemiesAfterVictory.length) {
        nextLiveEnemiesAfterVictory = filtered;
        liveEnemiesRef.current = filtered;
        setLiveEnemies(filtered);
      }
    }

    recordPeakSp(runTelemetryRef.current, nextHeroes);
    defeatedPlacementIdsRef.current = nextDefeated;
    setDefeatedPlacementIds(nextDefeated);
    encountersRef.current = nextEncounters;
    setEncounters(nextEncounters);
    heroWorldsRef.current = nextHeroWorlds;
    setHeroWorlds(nextHeroWorlds);
    heroesRef.current = nextHeroes;
    setHeroes(nextHeroes);
    globalVarsRef.current = curGlobal;
    setGlobalVars(curGlobal);

    const nextBanner = allRewardParts.length > 0 ? `Victory! ${allRewardParts.join(' • ')}` : banner;
    if (allRewardParts.length > 0 || allEndLogs.length > 0) {
      setBanner(nextBanner);
      onLog({
        category: 'loot_chest',
        title: 'Victory Rewards',
        details: [...allRewardParts, ...allEndLogs],
      });
    }

    if (triggeredCampaignEnd) {
      triggerCampaignComplete(triggeredCampaignEnd, {
        heroes: nextHeroes,
        defeatedPlacementIds: nextDefeated,
      });
      return;
    }

    broadcastWorldSnapshot({
      heroWorlds: nextHeroWorlds,
      heroes: nextHeroes,
      encounters: nextEncounters,
      liveEnemies: nextLiveEnemiesAfterVictory,
      globalVars: curGlobal,
      defeatedPlacementIds: nextDefeated,
      playerInventories: nextPlayerBags.inventories,
      playerGold: nextPlayerBags.gold,
      banner: nextBanner,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounters, multiplayerRole]);

  const handleCloseVictoryResult = () => {
    if (exitFade) return;
    setExitFade(Date.now());
    setTimeout(() => {
      setVictoryResult(null);
      setCombatants([]);
      setPendingTargetAction(null);
      setPendingConfirmSkill(null);
      setEscapeBonusQueue(null);
    }, 280);
    setTimeout(() => {
      setExitFade(null);
    }, 620);
  };

  const bonusEnemyId = escapeBonusQueue?.enemyIds[0];
  const activeActor = bonusEnemyId
    ? combatants.find((c) => c.instanceId === bonusEnemyId) ?? combatants[turnIndex]
    : combatants[turnIndex];

  const runLifecycleAndAdvance = (
    endingActor: CombatantState,
    baseCombatants: CombatantState[],
    baseGlobalVars: Record<string, VariableState>,
    targetEncounterId?: string
  ) => {
    const encId = targetEncounterId ?? localEncounterId;
    if (encId) inFlightEncounterActionsRef.current.delete(encId);
    const baseEnc = encId ? encountersRef.current[encId] : undefined;
    if (!baseEnc) return;

    let curCombatants = baseCombatants;
    let curGlobal = baseGlobalVars;
    const hookLogs: string[] = [];
    let triggeredCampaignEnd: CampaignCompletionTrigger | undefined;

    runTelemetryRef.current.combatTurns += 1;
    if (endingActor.kind === 'hero') {
      const ht = ensureHeroTelemetry(runTelemetryRef.current, endingActor);
      ht.turnsTaken += 1;
    }

    // 0. Run On Defeat / On Monster Defeat hooks for any enemy that just dropped to <= 0 HP
    const newlyDefeatedEnemies = curCombatants.filter((c) => {
      if (c.kind !== 'monster' || c.currentHp > 0) return false;
      const prev = baseEnc.combatants.find((p) => p.instanceId === c.instanceId);
      return prev ? prev.currentHp > 0 : false;
    });
    for (const defeated of newlyDefeatedEnemies) {
      if (defeated.onDefeat && defeated.onDefeat.length > 0) {
        const defRes = executeEffectBlocks(
          defeated.onDefeat,
          defeated.instanceId,
          endingActor.instanceId,
          curCombatants,
          Math.random,
          curGlobal
        );
        curCombatants = defRes.updatedCombatants;
        curGlobal = defRes.updatedGlobalVars;
        hookLogs.push(...defRes.logs);
        const cc = consumeScriptResultTelemetry(
          defRes,
          endingActor.kind === 'hero' ? endingActor : undefined,
          curCombatants
        );
        if (cc) triggeredCampaignEnd = cc;
      }
      const killBlocks = [
        ...(endingActor.onMonsterDefeat ?? []),
        ...(scenario.globalMonsterDefeat ?? []),
      ];
      if (killBlocks.length > 0) {
        const killActor =
          endingActor.kind === 'hero'
            ? endingActor
            : curCombatants.find((c) => c.kind === 'hero' && c.currentHp > 0) ?? endingActor;
        const killRes = executeEffectBlocks(
          killBlocks,
          killActor.instanceId,
          defeated.instanceId,
          curCombatants,
          Math.random,
          curGlobal
        );
        curCombatants = killRes.updatedCombatants;
        curGlobal = killRes.updatedGlobalVars;
        hookLogs.push(...killRes.logs);
        const cc = consumeScriptResultTelemetry(
          killRes,
          endingActor.kind === 'hero' ? endingActor : undefined,
          curCombatants
        );
        if (cc) triggeredCampaignEnd = cc;
      }
    }

    // 1. Run Turn End hooks for endingActor
    const endBlocks = [
      ...(endingActor.onTurnEnd ?? []),
      ...(scenario.globalTurnEnd ?? []),
    ];
    if (endBlocks.length > 0 && endingActor.currentHp > 0) {
      const endRes = executeEffectBlocks(
        endBlocks,
        endingActor.instanceId,
        undefined,
        curCombatants,
        Math.random,
        curGlobal
      );
      curCombatants = endRes.updatedCombatants;
      curGlobal = endRes.updatedGlobalVars;
      hookLogs.push(...endRes.logs);
      const cc = consumeScriptResultTelemetry(
        endRes,
        endingActor.kind === 'hero' ? endingActor : undefined,
        curCombatants
      );
      if (cc) triggeredCampaignEnd = cc;
    }

    // 2. Drain any pending mid-combat hero/enemy joiners at post-action boundary
    let nextHeroWorlds = heroWorldsRef.current;
    let nextHeroes = heroesRef.current;
    let curTurnIndex = baseEnc.turnIndex;
    let latestAmbush: AmbushEventPayload | null = null;
    let ambushBannerText: string | null = null;
    let joinLuckAnimPayload: WorldSnapshot['lastLuckAnim'] = null;

    if (baseEnc.pendingJoiners.length > 0) {
      const drainRes = drainPendingJoinersPostAction({
        encounter: {
          ...baseEnc,
          combatants: curCombatants,
          turnIndex: curTurnIndex,
          actionSeq: baseEnc.actionSeq + 1,
        },
        heroWorlds: nextHeroWorlds,
        heroes: nextHeroes,
        enemyCatalog: liveEnemiesCatalog,
        globalVars: curGlobal,
        inventory: getBagForController(localControllerId),
      });
      curCombatants = drainRes.encounter.combatants;
      curTurnIndex = drainRes.encounter.turnIndex;
      nextHeroWorlds = drainRes.heroWorlds;
      nextHeroes = drainRes.heroes;
      curGlobal = drainRes.globalVars;
      if (drainRes.goldDelta !== 0) awardForController(localControllerId, drainRes.goldDelta, []);
      hookLogs.push(...drainRes.logs);

      if (drainRes.ambushEvents.length > 0) {
        latestAmbush = drainRes.ambushEvents[drainRes.ambushEvents.length - 1];
        for (const ev of drainRes.ambushEvents) {
          const evHero = nextHeroes.find((h) => h.instanceId === ev.heroId);
          recordCoinFlipTelemetry(runTelemetryRef.current, ev.coinResult, evHero);
          if (ev.ambushTriggered) {
            runTelemetryRef.current.ambushCount += 1;
            if (evHero) {
              ensureHeroTelemetry(runTelemetryRef.current, evHero).ambushesTriggered += 1;
            }
          }
          onLog({
            category: 'coin_toss',
            title: ev.ambushTriggered
              ? `AMBUSH! ${ev.heroName} joined (${ev.coinResult}, ${ev.headsChancePct}% Heads)`
              : `${ev.heroName} joined (${ev.coinResult}, ${ev.headsChancePct}% Heads)`,
            details: ev.logs.length > 0 ? ev.logs : [`Target: ${ev.targetEnemyName || 'N/A'}`],
          });
        }
        ambushBannerText = latestAmbush.ambushTriggered
          ? `⚡ ${latestAmbush.heroName} won SP Coin Flip (${latestAmbush.headsChancePct}%) — AMBUSH on ${latestAmbush.targetEnemyName}!`
          : `⚔️ ${latestAmbush.heroName} joined the battle! (Coin: ${latestAmbush.coinResult})`;
        setBanner(ambushBannerText);

        const joinCoinEvents: LuckEvent[] = drainRes.ambushEvents.map((ev) => ({
          kind: 'coin',
          result: ev.coinResult,
          chancePct: ev.headsChancePct,
          label: ev.ambushTriggered
            ? `AMBUSH! vs ${ev.targetEnemyName}`
            : `Join Battle (${ev.heroName})`,
        }));
        joinLuckAnimPayload = {
          id: `luck_join_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          encounterId: encId!,
          actorName: latestAmbush.heroName,
          skillName: 'Mid-Combat Join Coin Toss',
          events: joinCoinEvents,
          at: Date.now(),
        };
      }
    }

    // 3. If we are in a failed-escape bonus enemy turn queue, step through living bonus enemies first
    if (escapeBonusQueue && escapeBonusQueue.enemyIds.length > 0) {
      const remaining = escapeBonusQueue.enemyIds
        .slice(1)
        .filter((eid) => curCombatants.some((c) => c.instanceId === eid && c.currentHp > 0));
      if (remaining.length > 0) {
        setEscapeBonusQueue({ ...escapeBonusQueue, enemyIds: remaining });
        const bonusEnc: CombatEncounter = {
          ...baseEnc,
          combatants: curCombatants,
          turnIndex: curTurnIndex,
          pendingJoiners: [],
          actionSeq: baseEnc.actionSeq + 1,
        };
        const nextEncs = { ...encountersRef.current, [bonusEnc.encounterId]: bonusEnc };
        encountersRef.current = nextEncs;
        setEncounters(nextEncs);
        heroWorldsRef.current = nextHeroWorlds;
        setHeroWorlds(nextHeroWorlds);
        heroesRef.current = nextHeroes;
        setHeroes(nextHeroes);
        globalVarsRef.current = curGlobal;
        setGlobalVars(curGlobal);
        return;
      }
      const retIdx = escapeBonusQueue.returnTurnIndex;
      setEscapeBonusQueue(null);
      curTurnIndex = Math.max(0, retIdx - 1);
    }

    // 4. Find next living combatant (skipping any whose skipTurns > 0)
    let nextIdx = curTurnIndex;
    for (let step = 1; step <= curCombatants.length * 2; step++) {
      const cand = (curTurnIndex + step) % curCombatants.length;
      const candUnit = curCombatants[cand];
      if (!candUnit || candUnit.currentHp <= 0) continue;
      if ((candUnit.skipTurns ?? 0) > 0) {
        curCombatants = curCombatants.map((c, i) =>
          i === cand ? { ...c, skipTurns: Math.max(0, (c.skipTurns ?? 1) - 1) } : c
        );
        hookLogs.push(`⏭️ ${candUnit.name}'s turn was skipped!`);
        continue;
      }
      nextIdx = cand;
      break;
    }
    curCombatants = curCombatants.map((c, i) => {
      if (i !== nextIdx || !c.skillCooldowns) return c;
      const nextCds: Record<string, number> = {};
      for (const [sid, rem] of Object.entries(c.skillCooldowns)) {
        if (rem > 1) nextCds[sid] = rem - 1;
      }
      return { ...c, skillCooldowns: nextCds };
    });

    const nextActor = curCombatants[nextIdx];
    if (nextActor && nextActor.currentHp > 0) {
      const startBlocks = [
        ...(nextActor.onTurnStart ?? []),
        ...(scenario.globalTurnStart ?? []),
      ];
      if (startBlocks.length > 0) {
        const startRes = executeEffectBlocks(
          startBlocks,
          nextActor.instanceId,
          undefined,
          curCombatants,
          Math.random,
          curGlobal
        );
        curCombatants = startRes.updatedCombatants;
        curGlobal = startRes.updatedGlobalVars;
        hookLogs.push(...startRes.logs);
        const cc = consumeScriptResultTelemetry(
          startRes,
          nextActor.kind === 'hero' ? nextActor : undefined,
          curCombatants
        );
        if (cc) triggeredCampaignEnd = cc;
      }
    }

    if (hookLogs.length > 0) {
      onLog({
        category: 'system',
        title: `Turn Hooks (${endingActor.name} -> ${nextActor?.name ?? ''})`,
        details: hookLogs,
      });
    }

    const updatedEnc: CombatEncounter = {
      ...baseEnc,
      combatants: curCombatants,
      turnIndex: nextIdx,
      actionSeq: baseEnc.actionSeq + 1,
      pendingJoiners: [],
    };
    const nextEncounters = { ...encountersRef.current, [encId!]: updatedEnc };
    encountersRef.current = nextEncounters;
    setEncounters(nextEncounters);

    const combatantHeroMap = new Map<string, CombatantState>();
    for (const c of curCombatants) {
      if (c.kind === 'hero') combatantHeroMap.set(c.instanceId, c);
    }
    const mergedHeroes = nextHeroes.map((h) => combatantHeroMap.get(h.instanceId) ?? h);

    recordPeakSp(runTelemetryRef.current, mergedHeroes);
    heroWorldsRef.current = nextHeroWorlds;
    setHeroWorlds(nextHeroWorlds);
    heroesRef.current = mergedHeroes;
    setHeroes(mergedHeroes);
    globalVarsRef.current = curGlobal;
    setGlobalVars(curGlobal);

    if (triggeredCampaignEnd) {
      triggerCampaignComplete(triggeredCampaignEnd, { heroes: mergedHeroes });
      return;
    }

    if (joinLuckAnimPayload) {
      const joinLuckId = showLuckCard(
        joinLuckAnimPayload.actorName,
        joinLuckAnimPayload.skillName,
        joinLuckAnimPayload.events
      );
      startLuckFlip(joinLuckId, false, joinLuckAnimPayload.events);
    }

    broadcastWorldSnapshot({
      heroWorlds: nextHeroWorlds,
      heroes: mergedHeroes,
      encounters: nextEncounters,
      globalVars: curGlobal,
      ambushEvent: latestAmbush,
      ...(ambushBannerText ? { banner: ambushBannerText } : {}),
      ...(joinLuckAnimPayload ? { lastLuckAnim: joinLuckAnimPayload } : {}),
    });
  };

  // Track fullscreen viewport dimensions for smooth player-centered camera
  useEffect(() => {
    const updateSize = () => {
      if (viewportRef.current) {
        setViewportSize({
          w: viewportRef.current.clientWidth || window.innerWidth,
          h: viewportRef.current.clientHeight || window.innerHeight,
        });
      } else {
        setViewportSize({ w: window.innerWidth, h: window.innerHeight });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    window.visualViewport?.addEventListener('resize', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
      window.visualViewport?.removeEventListener('resize', updateSize);
    };
  }, []);

  const resolveParticleConfig = (emitterId?: string) => {
    if (!emitterId) return undefined;
    return (
      scenario.particles?.[emitterId] ??
      PARTICLE_PRESETS.find((p) => p.id === emitterId)
    );
  };

  const runAttackSequence = (opts: AttackSequenceOptions) => {
    const seqId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    clearSequenceTimers();

    const previousAction = actionRef.current;
    if (previousAction) {
      setCombatTokenOffset(previousAction.attackerId, 0, 0);
      if (previousAction.luckId) {
        clearLuckTimers();
        setLuckAnim(null);
      }
      actionRef.current = null;
    }

    const attackerUnit =
      opts.beforeUnits.find((c) => c.instanceId === opts.attackerId) ??
      combatants.find((c) => c.instanceId === opts.attackerId);
    const resolvedTargetId =
      opts.targetId ??
      combatants.find(
        (c) => c.currentHp > 0 && attackerUnit && c.kind !== attackerUnit.kind
      )?.instanceId;
    const targetUnit = resolvedTargetId
      ? opts.beforeUnits.find((c) => c.instanceId === resolvedTargetId) ??
        combatants.find((c) => c.instanceId === resolvedTargetId)
      : undefined;

    const atkEl = getCombatTokenEl(opts.attackerId);
    const tgtEl = resolvedTargetId ? getCombatTokenEl(resolvedTargetId) : null;
    const startPoint = getCombatLocalCenter(atkEl) ?? { x: 0, y: 0 };
    const targetPoint = getCombatLocalCenter(tgtEl) ?? startPoint;
    const attackerRadius = atkEl ? atkEl.offsetWidth / 2 : 26;
    const targetRadius = tgtEl ? tgtEl.offsetWidth / 2 : 26;
    const dx = targetPoint.x - startPoint.x;
    const dy = targetPoint.y - startPoint.y;
    const distance = Math.hypot(dx, dy) || 1;
    const isWalking =
      !opts.remote &&
      opts.attackType === 'melee' &&
      Boolean(resolvedTargetId) &&
      resolvedTargetId !== opts.attackerId &&
      Boolean(targetUnit && attackerUnit && targetUnit.kind !== attackerUnit.kind);
    const stopGap = attackerRadius + targetRadius + (isCompactMobile ? 44 : 64);
    const walkDistance = isWalking ? Math.max(0, distance - stopGap) : 0;
    const walkDx = (dx / distance) * walkDistance;
    const walkDy = (dy / distance) * walkDistance;
    const stopPoint = { x: startPoint.x + walkDx, y: startPoint.y + walkDy };
    const now = performance.now();

    const luckWalkFollow =
      isWalking && opts.existingLuckId && attackerUnit
        ? (() => {
            const sa = computeSideAnchoredLuckCard(
              opts.attackerId,
              attackerUnit.kind,
              opts.luckSkillName,
              opts.luckEvents ?? [],
              startPoint
            );
            const ea = computeSideAnchoredLuckCard(
              opts.attackerId,
              attackerUnit.kind,
              opts.luckSkillName,
              opts.luckEvents ?? [],
              stopPoint
            );
            return sa && ea ? { startAnchor: sa, endAnchor: ea } : undefined;
          })()
        : undefined;

    actionRef.current = {
      id: seqId,
      attackerId: opts.attackerId,
      targetId: resolvedTargetId,
      attackType: opts.attackType,
      phase: isWalking ? 'walk' : 'stance',
      startAt: now,
      walkDuration: APPROACH_MS,
      startPoint,
      stopPoint,
      walkDx,
      walkDy,
      targetPoint,
      attackerRadius,
      luckId: opts.existingLuckId,
      luckWalkFollow,
    };

    setCombatTokenOffset(opts.attackerId, 0, 0);
    setActionBusy(true);
    setSkillBarHidden(true);
    setBattleAnim({
      attackerId: opts.attackerId,
      targetId: resolvedTargetId,
      kind: opts.attackType,
      phase: isWalking ? 'walk' : 'stance',
    });
    cameraModeRef.current = isWalking
      ? {
          type: 'follow',
          point: startPoint,
          scale: CAMERA_WALK_START_SCALE,
          lambda: 8,
        }
      : {
          type: 'follow',
          point: stopPoint,
          scale: CAMERA_PROJECTILE_START_SCALE,
          lambda: 8,
        };

    const particleCfg = resolveParticleConfig(opts.particleRef?.emitterId);
    const pScale = opts.particleRef?.scale ?? 1;
    const pRot = opts.particleRef?.rotation ?? 0;
    const pOffX = opts.particleRef?.offsetX ?? 0;
    const pOffY = opts.particleRef?.offsetY ?? 0;

    if (particleCfg && opts.particleRef?.mode === 'caster') {
      combatParticleSysRef.current?.spawnBurst(
        particleCfg,
        startPoint.x + pOffX,
        startPoint.y + pOffY,
        pRot,
        pScale
      );
    }

    const seqAlive = () => actionRef.current?.id === seqId;

    const broadcastStrike = () => {
      if (opts.remote || multiplayerRole !== 'host' || !effectiveEncounterId) return;
      const animPayload: NonNullable<WorldSnapshot['lastCombatAnim']> = {
        id: `anim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        encounterId: effectiveEncounterId,
        attackerId: opts.attackerId,
        targetId: resolvedTargetId,
        kind: opts.attackType,
        at: Date.now(),
      };
      lastCombatAnimRef.current = animPayload;
      broadcastWorldSnapshot({
        lastCombatAnim: animPayload,
        includeStaticWorld: false,
      });
    };

    const spawnImpactBurst = () => {
      if (particleCfg && opts.particleRef?.mode !== 'caster') {
        const liveTarget =
          (resolvedTargetId ? getCombatLocalCenter(getCombatTokenEl(resolvedTargetId)) : null) ??
          targetPoint;
        combatParticleSysRef.current?.spawnBurst(
          particleCfg,
          liveTarget.x + pOffX,
          liveTarget.y + pOffY,
          pRot,
          pScale
        );
      }
    };

    const finishSequence = () => {
      if (!seqAlive()) return;
      const action = actionRef.current;
      if (action) {
        setCombatTokenOffset(action.attackerId, 0, 0);
        // Melee keeps the card/coin visible for the whole sequence; release it
        // together with the end of the strike (with the blur/fade exit).
        if (action.luckId) closeLuckCard(action.luckId);
      }
      actionRef.current = null;
      setBattleAnim(null);
      setActionBusy(false);
      setSkillBarHidden(false);
      cameraModeRef.current = { type: 'neutral', lambda: CAMERA_NEUTRAL_LAMBDA };
    };

    const beginRetreat = () => {
      if (!seqAlive()) return;
      if (opts.remote) {
        setBattleAnim(null);
        finishSequence();
        return;
      }
      const action = actionRef.current;
      if (!action) return;
      action.phase = 'retreat';
      action.retreatStartAt = performance.now();
      action.retreatDuration = RETREAT_MS;
      action.retreatFromX = action.walkDx;
      action.retreatFromY = action.walkDy;
      cameraModeRef.current = { type: 'neutral', lambda: CAMERA_NEUTRAL_LAMBDA };
      scheduleSequence(finishSequence, RETREAT_MS);
    };

    const impact = () => {
      if (!seqAlive()) return;
      const action = actionRef.current;
      if (!action) return;
      action.phase = 'whip';
      setBattleAnim({
        attackerId: opts.attackerId,
        targetId: resolvedTargetId,
        kind: opts.attackType,
        phase: 'impact',
        ...(action.projectile
          ? {
              projStartX: action.projectile.start.x,
              projStartY: action.projectile.start.y,
              projEndX: action.projectile.end.x,
              projEndY: action.projectile.end.y,
              projDuration: action.projectile.duration,
            }
          : {}),
      });
      spawnImpactBurst();
      opts.onImpact();

      const beforeTarget = resolvedTargetId
        ? opts.beforeUnits.find((c) => c.instanceId === resolvedTargetId)
        : undefined;
      const afterTarget = resolvedTargetId
        ? opts.afterUnits.find((c) => c.instanceId === resolvedTargetId)
        : undefined;
      const damage =
        Math.max(0, (beforeTarget?.currentHp ?? 0) - (afterTarget?.currentHp ?? 0)) +
        Math.max(0, (beforeTarget?.shield ?? 0) - (afterTarget?.shield ?? 0));
      const targetMaxHp = Math.max(
        1,
        targetUnit?.maxHp ?? beforeTarget?.maxHp ?? 1
      );
      const ratio = clampNumber(damage / targetMaxHp, 0, 1);
      const peakScale = 1.32 + 0.34 * (1 - Math.exp(-3.5 * ratio));
      const dirLength =
        Math.hypot(action.targetPoint.x - action.stopPoint.x, action.targetPoint.y - action.stopPoint.y) || 1;
      const dirX = (action.targetPoint.x - action.stopPoint.x) / dirLength;
      const dirY = (action.targetPoint.y - action.stopPoint.y) / dirLength;

      cameraModeRef.current = {
        type: 'whip',
        from: { ...cameraStateRef.current },
        toPoint: action.targetPoint,
        toScale: peakScale,
        startAt: performance.now(),
        duration: WHIP_MS,
        recoilX: dirX * 10,
        recoilY: dirY * 10,
      };

      scheduleSequence(() => {
        if (!seqAlive()) return;
        const reboundAction = actionRef.current;
        if (!reboundAction) return;
        reboundAction.phase = 'rebound';
        if (isWalking) {
          reboundAction.reboundStartAt = performance.now();
          reboundAction.reboundDuration = REBOUND_HIT_MS;
          reboundAction.reboundFromX = reboundAction.lungeToX ?? reboundAction.walkDx;
          reboundAction.reboundFromY = reboundAction.lungeToY ?? reboundAction.walkDy;
        }
        cameraModeRef.current = {
          type: 'centered',
          point: reboundAction.targetPoint,
          scale: CAMERA_REBOUND_SCALE,
          lambda: 9.5,
        };
        scheduleSequence(() => {
          if (!seqAlive()) return;
          setBattleAnim((cur) =>
            cur && cur.attackerId === opts.attackerId
              ? { ...cur, phase: 'return' }
              : cur
          );
        }, REBOUND_HIT_MS);
        scheduleSequence(() => {
          if (!seqAlive()) return;
          const curAction = actionRef.current;
          if (curAction?.luckId) {
            closeLuckCard(curAction.luckId);
            curAction.luckId = undefined;
          }
          setBattleAnim(null);
          beginRetreat();
        }, REBOUND_HOLD_MS);
      }, WHIP_MS);
    };

    const beginStrike = () => {
      if (!seqAlive()) return;
      const action = actionRef.current;
      if (!action) return;
      action.phase = 'stance';
      broadcastStrike();

      if (opts.attackType === 'ranged' || opts.attackType === 'magic') {
        // Re-measure both tokens right before launch: the HUD pop-out/camera
        // can settle between sequence start and this strike, and the projectile
        // must leave/land exactly on the visible token centers.
        const freshStart = getCombatLocalCenter(getCombatTokenEl(opts.attackerId)) ?? action.stopPoint;
        const freshEnd = resolvedTargetId
          ? getCombatLocalCenter(getCombatTokenEl(resolvedTargetId)) ?? action.targetPoint
          : action.targetPoint;
        action.targetPoint = freshEnd;
        action.projectile = {
          start: freshStart,
          end: freshEnd,
          startAt: performance.now(),
          duration: PROJECTILE_MS,
          scaleStart: CAMERA_PROJECTILE_START_SCALE,
          scaleEnd: CAMERA_PROJECTILE_END_SCALE,
        };
        setBattleAnim({
          attackerId: opts.attackerId,
          targetId: resolvedTargetId,
          kind: opts.attackType,
          phase: 'stance',
          projStartX: freshStart.x,
          projStartY: freshStart.y,
          projEndX: freshEnd.x,
          projEndY: freshEnd.y,
          projDuration: PROJECTILE_MS,
        });
        if (
          particleCfg &&
          opts.particleRef?.mode === 'projectile'
        ) {
          const midX = (action.stopPoint.x + action.targetPoint.x) * 0.5;
          const midY = (action.stopPoint.y + action.targetPoint.y) * 0.5;
          combatParticleSysRef.current?.spawnBurst(
            particleCfg,
            action.stopPoint.x + pOffX,
            action.stopPoint.y + pOffY,
            pRot,
            pScale * 0.7
          );
          scheduleSequence(() => {
            if (!seqAlive()) return;
            combatParticleSysRef.current?.spawnBurst(
              particleCfg,
              midX + pOffX,
              midY + pOffY,
              pRot,
              pScale * 0.85
            );
          }, 100);
        }
        requestAnimationFrame(() => {
          if (!seqAlive()) return;
          const current = actionRef.current;
          if (!current) return;
          current.phase = 'projectile';
          if (current.projectile) current.projectile.startAt = performance.now();
          setBattleAnim((cur) =>
            cur && cur.attackerId === opts.attackerId && cur.phase === 'stance'
              ? { ...cur, phase: 'travel' }
              : cur
          );
        });
        scheduleSequence(impact, PROJECTILE_MS + 20);
      } else if (isWalking) {
        const reachX = action.targetPoint.x - action.stopPoint.x;
        const reachY = action.targetPoint.y - action.stopPoint.y;
        const lungeMs = 160;
        action.phase = 'whip';
        action.lungeStartAt = performance.now();
        action.lungeDuration = lungeMs;
        action.lungeFromX = action.walkDx;
        action.lungeFromY = action.walkDy;
        action.lungeToX = action.walkDx + reachX;
        action.lungeToY = action.walkDy + reachY;
        scheduleSequence(impact, lungeMs);
      } else {
        scheduleSequence(impact, STRIKE_WINDUP_MS);
      }
    };

    const runStance = () => {
      if (!seqAlive()) return;
      const action = actionRef.current;
      if (!action) return;
      action.phase = 'stance';
      setCombatTokenOffset(opts.attackerId, action.walkDx, action.walkDy);
      setBattleAnim((cur) =>
        cur && cur.attackerId === opts.attackerId ? { ...cur, phase: 'stance' } : cur
      );
      cameraModeRef.current = {
        type: 'follow',
        point: action.stopPoint,
        scale:
          opts.attackType === 'melee'
            ? CAMERA_STANCE_SCALE
            : CAMERA_PROJECTILE_START_SCALE,
        lambda: 9,
      };

      if (opts.onMeleeApproachComplete) {
        void (async () => {
          await opts.onMeleeApproachComplete!(action.stopPoint);
          if (!seqAlive()) return;
          beginStrike();
        })();
      } else {
        scheduleSequence(beginStrike, STANCE_HOLD_MS);
      }
    };

    if (opts.remote) {
      beginStrike();
    } else if (isWalking) {
      scheduleSequence(runStance, APPROACH_MS);
    } else {
      scheduleSequence(runStance, 0);
    }
  };

  // Remote snapshot playback: no walk/coin, the host already broadcast the coin toss.
  const playSkillAnimation = (
    attackerId: string,
    targetId: string | undefined,
    attackType: SkillAttackType,
    onImpact: () => void,
    particleRef?: SkillParticleRef
  ) => {
    runAttackSequence({
      attackerId,
      targetId,
      attackType,
      onImpact,
      particleRef,
      remote: true,
      luckActorName: '',
      luckSkillName: '',
      beforeUnits: combatants,
      afterUnits: combatants,
    });
  };
  triggerCombatAnimationRef.current = playSkillAnimation;

  const computeSideAnchoredLuckCard = (
    actorId: string,
    actorKind: 'hero' | 'monster',
    skillName: string,
    luckEvents: LuckEvent[],
    pointOverride?: CameraPoint,
    inFront = false
  ): CoinAnchor | null => {
    const atkEl = getCombatTokenEl(actorId);
    const tokenCenter = pointOverride ?? getCombatLocalCenter(atkEl);
    if (!tokenCenter) return null;

    const camEl = cameraLayerRef.current;
    const safeScale = cameraStateRef.current.scale || 1;
    const svgEl = atkEl?.closest('[data-combatant-token="true"]')?.querySelector('.radial-hud-svg') as HTMLElement | null;
    const outerHudRadius =
      combatHudStyle === 'radial'
        ? svgEl
          ? svgEl.getBoundingClientRect().width / (2 * safeScale)
          : isCompactMobile
          ? 48
          : 70
        : atkEl
        ? atkEl.offsetWidth / 2
        : 26;

    const gap = 20;
    const side: CoinAnchorSide = inFront
      ? actorKind === 'hero'
        ? 'right'
        : 'left'
      : actorKind === 'hero'
      ? 'left'
      : 'right';
    let x = side === 'left' ? tokenCenter.x - outerHudRadius - gap : tokenCenter.x + outerHudRadius + gap;
    let y = tokenCenter.y;

    const vpEl = viewportRef.current;
    if (camEl) {
      const camRect = camEl.getBoundingClientRect();
      const vpRect = vpEl
        ? vpEl.getBoundingClientRect()
        : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const coinCount = luckEvents.length;
      const estW = Math.min(
        280,
        Math.max(116, Math.max(skillName.length * 8 + 30, coinCount * 56 + 24))
      );
      const estH = 82;
      const pad = 8;
      const minLocalX = (vpRect.left + pad - camRect.left) / safeScale;
      const maxLocalX = (vpRect.right - pad - camRect.left) / safeScale;
      const minLocalY = (vpRect.top + pad - camRect.top) / safeScale;
      const maxLocalY = (vpRect.bottom - pad - camRect.top) / safeScale;

      if (side === 'left') {
        const minX = minLocalX + estW;
        const maxX = maxLocalX;
        x = minX <= maxX ? clampNumber(x, minX, maxX) : minX;
      } else {
        const minX = minLocalX;
        const maxX = maxLocalX - estW;
        x = minX <= maxX ? clampNumber(x, minX, maxX) : maxX;
      }

      const minY = minLocalY + estH / 2;
      const maxY = maxLocalY - estH / 2;
      if (minY <= maxY) {
        y = clampNumber(y, minY, maxY);
      }
    }

    return { x, y, side };
  };

  /**
   * Unified sequential combat orchestrator for both Player and Enemy/AI turns.
   * - Melee (walk): Approach (with card beside unit) -> Coin Toss at melee range -> Strike & HP/SP commit -> Blur/Fade-out -> Retreat.
   * - Ranged/Stationary: Coin Toss -> Blur/Fade-out -> Projectile/Skill & HP/SP commit.
   */
  const executeCombatSkillTurn = async (params: {
    encounterId?: string;
    actor: CombatantState;
    skill: Skill;
    targetId?: string;
    attackType: SkillAttackType;
    effectBlocks: Skill['blocks'];
    beforeUnits: CombatantState[];
    withSpentUnits: CombatantState[];
    globalVarsSnapshot: Record<string, VariableState>;
    bagForActor: AwardedItem[];
    onBeforeExecute?: () => void;
    onImpactCommit: (res: ReturnType<typeof executeEffectBlocks>) => void;
  }): Promise<void> => {
    setActionBusy(true);
    setSkillBarHidden(true);
    params.onBeforeExecute?.();

    const needsCameraReset =
      Math.abs(cameraStateRef.current.scale - 1) > 0.02 ||
      Math.hypot(cameraStateRef.current.x, cameraStateRef.current.y) > 4 ||
      Math.hypot(panOffsetRef.current.x, panOffsetRef.current.y) > 4 ||
      Math.hypot(panTargetRef.current.x, panTargetRef.current.y) > 4;
    if (needsCameraReset) {
      resetCombatCameraToNeutral();
      resetPlayfieldPan();
      await new Promise<void>((resolve) => window.setTimeout(resolve, 220));
      if (params.encounterId && !encountersRef.current[params.encounterId]) {
        inFlightEncounterActionsRef.current.delete(params.encounterId);
        setActionBusy(false);
        setSkillBarHidden(false);
        return;
      }
    }

    const effectiveTargetId =
      params.targetId ??
      params.beforeUnits.find((c) => c.currentHp > 0 && c.kind !== params.actor.kind)?.instanceId;

    const res = executeEffectBlocks(
      params.effectBlocks,
      params.actor.instanceId,
      effectiveTargetId,
      params.withSpentUnits,
      Math.random,
      params.globalVarsSnapshot,
      params.bagForActor
    );

    const luckEvents = res.luckEvents ?? [];
    const hasCoinOrDice = luckEvents.some((ev) => ev.kind === 'coin' || ev.kind === 'dice');
    const resolvedTarget = effectiveTargetId
      ? params.beforeUnits.find((c) => c.instanceId === effectiveTargetId)
      : undefined;
    const isMeleeWalk =
      params.attackType === 'melee' &&
      Boolean(effectiveTargetId) &&
      effectiveTargetId !== params.actor.instanceId &&
      Boolean(resolvedTarget && resolvedTarget.kind !== params.actor.kind);

    let activeLuckId: number | undefined;

    if (hasCoinOrDice && isMeleeWalk) {
      const startAnchor = computeSideAnchoredLuckCard(
        params.actor.instanceId,
        params.actor.kind,
        params.skill.name,
        luckEvents
      );
      activeLuckId = showLuckCard(params.actor.name, params.skill.name, luckEvents, startAnchor);

      runAttackSequence({
        attackerId: params.actor.instanceId,
        targetId: effectiveTargetId,
        attackType: params.attackType,
        particleRef: params.skill.particleRef,
        luckEvents,
        luckActorName: params.actor.name,
        luckSkillName: params.skill.name,
        existingLuckId: activeLuckId,
        onMeleeApproachComplete: async (stopPoint) => {
          const meleeAnchor = computeSideAnchoredLuckCard(
            params.actor.instanceId,
            params.actor.kind,
            params.skill.name,
            luckEvents,
            stopPoint
          );
          if (meleeAnchor) {
            setLuckAnim((prev) =>
              prev && prev.id === activeLuckId ? { ...prev, anchor: meleeAnchor } : prev
            );
          }
          if (multiplayerRole === 'host' && params.encounterId) {
            broadcastWorldSnapshot({
              lastLuckAnim: {
                id: `luck_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                encounterId: params.encounterId,
                actorName: params.actor.name,
                skillName: params.skill.name,
                events: luckEvents,
                at: Date.now(),
              },
              includeStaticWorld: false,
            });
          }
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          await playLuckFlipPromise(activeLuckId!, luckEvents);
        },
        beforeUnits: params.beforeUnits,
        afterUnits: res.updatedCombatants,
        onImpact: () => params.onImpactCommit(res),
      });
      return;
    }

    if (hasCoinOrDice) {
      const anchor = computeSideAnchoredLuckCard(
        params.actor.instanceId,
        params.actor.kind,
        params.skill.name,
        luckEvents,
        undefined,
        params.attackType !== 'melee'
      );
      activeLuckId = showLuckCard(params.actor.name, params.skill.name, luckEvents, anchor);
      if (multiplayerRole === 'host' && params.encounterId) {
        broadcastWorldSnapshot({
          lastLuckAnim: {
            id: `luck_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            encounterId: params.encounterId,
            actorName: params.actor.name,
            skillName: params.skill.name,
            events: luckEvents,
            at: Date.now(),
          },
          includeStaticWorld: false,
        });
      }

      // Yield 1 animation frame so the card and static coins mount visibly before tossing.
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await playLuckFlipPromise(activeLuckId, luckEvents);

      if (params.encounterId && !encountersRef.current[params.encounterId]) {
        inFlightEncounterActionsRef.current.delete(params.encounterId);
        setActionBusy(false);
        setSkillBarHidden(false);
        return;
      }

      if (params.attackType !== 'melee') {
        closeLuckCard(activeLuckId);
      }
    }

    runAttackSequence({
      attackerId: params.actor.instanceId,
      targetId: effectiveTargetId,
      attackType: params.attackType,
      particleRef: params.skill.particleRef,
      luckEvents,
      luckActorName: params.actor.name,
      luckSkillName: params.skill.name,
      existingLuckId: params.attackType === 'melee' ? activeLuckId : undefined,
      beforeUnits: params.beforeUnits,
      afterUnits: res.updatedCombatants,
      onImpact: () => params.onImpactCommit(res),
    });
  };

  useEffect(() => {
    if (inCombat || victoryResult || !activeMap) {
      mapParticleSysRef.current?.clearAll();
      return;
    }
    const sys = mapParticleSysRef.current!;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;

      const emitters: Array<{
        key: string;
        config: NonNullable<ReturnType<typeof resolveParticleConfig>>;
        x: number;
        y: number;
        rotation?: number;
        scale?: number;
      }> = [];

      const disabledSet = new Set(disabledEmitterIds);
      for (const p of activeMap.placements) {
        if (!p.particleRef?.emitterId) continue;
        if (disabledSet.has(p.id) || disabledSet.has(p.particleRef.emitterId)) continue;
        if (resolvedEventIds.includes(p.id) && p.persistAfterResolve === false) continue;
        const cfg = resolveParticleConfig(p.particleRef.emitterId);
        if (!cfg) continue;
        emitters.push({
          key: `plc_${p.id}`,
          config: cfg,
          x: (p.x + 0.5) * TILE_PX + (p.particleRef.offsetX ?? 0),
          y: (p.y + 0.5) * TILE_PX + (p.particleRef.offsetY ?? 0),
          rotation: p.particleRef.rotation ?? 0,
          scale: p.particleRef.scale ?? 1,
        });
      }

      for (let y = minVisY; y <= maxVisY && y < activeMap.height; y += 1) {
        for (let x = minVisX; x <= maxVisX && x < activeMap.width; x += 1) {
          const tileId = activeMap.tiles[y * activeMap.width + x];
          const ct = liveCustomTerrains.find((t) => t.id === tileId);
          if (!ct?.particleRef?.emitterId) continue;
          const cfg = resolveParticleConfig(ct.particleRef.emitterId);
          if (!cfg) continue;
          emitters.push({
            key: `tile_${x}_${y}_${ct.id}`,
            config: cfg,
            x: (x + 0.5) * TILE_PX + (ct.particleRef.offsetX ?? 0),
            y: (y + 0.5) * TILE_PX + (ct.particleRef.offsetY ?? 0),
            rotation: ct.particleRef.rotation ?? 0,
            scale: ct.particleRef.scale ?? 1,
          });
        }
      }

      for (const hz of activeHazards) {
        if (hz.mapId !== activeMap.id || hz.remainingTurns <= 0) continue;
        const cfg = resolveParticleConfig(hz.emitterId);
        if (!cfg) continue;
        emitters.push({
          key: `hz_${hz.id}`,
          config: cfg,
          x: (hz.x + 0.5) * TILE_PX,
          y: (hz.y + 0.5) * TILE_PX,
        });
      }

      sys.syncContinuousEmitters(emitters);
      sys.update(dt);

      if (!mapTrailSysRef.current) {
        mapTrailSysRef.current = new TrailSystem(80);
      }
      const trailSys = mapTrailSysRef.current;
      const localHeroMeta = scenario.heroes.find((h) => h.id === localHeroId) ?? scenario.heroes[0];
      if (localHeroMeta?.trail?.enabled) {
        trailSys.sample(
          `hero_${localHeroMeta.id}`,
          (partyPosRef.current.x + 0.5) * TILE_PX,
          (partyPosRef.current.y + 0.5) * TILE_PX,
          localHeroMeta.trail,
          dt,
          { radius: TILE_PX * 0.34, baseColor: '#38bdf8' }
        );
      }
      for (const le of liveEnemiesRef.current) {
        if (le.mapId !== activeMap.id) continue;
        const foeMeta = scenario.monsters.find((m) => m.id === le.enemyIds[0]);
        if (!foeMeta?.trail?.enabled) continue;
        trailSys.sample(
          `enemy_${le.id}`,
          (le.x + 0.5) * TILE_PX,
          (le.y + 0.5) * TILE_PX,
          foeMeta.trail,
          dt,
          { radius: TILE_PX * 0.34, baseColor: '#ef4444' }
        );
      }
      trailSys.update(dt);

      const canvas = mapParticleCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          trailSys.render(ctx, 0, 0);
          sys.render(ctx, 0, 0, 0);
        }
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });

  // Update minimap explored tiles around player & co-op teammates on the active map
  useEffect(() => {
    const mmCfg = resolveMinimapConfig(activeMap, scenario.rules);
    if (!mmCfg.enabled || mmCfg.visibilityMode === 'revealed') return;
    if (revealedMinimapIds.includes(activeMap.id)) return;

    const radius = mmCfg.revealRadius ?? 6;
    const respectWalls = Boolean(mmCfg.respectWalls);

    setExploredMinimapByMap((prev) => {
      let cur = prev[activeMap.id] ?? new Set<number>();
      let changed = false;

      const localRes = revealTilesAround(
        activeMap,
        cur,
        partyPos.x,
        partyPos.y,
        radius,
        liveCustomTerrains,
        respectWalls
      );
      if (localRes.changed) {
        cur = localRes.next;
        changed = true;
      }

      // Share exploration with co-op teammates on the same map
      for (const hw of Object.values(heroWorlds)) {
        if (hw.mapId !== activeMap.id || hw.heroId === localHeroId) continue;
        const mateRes = revealTilesAround(
          activeMap,
          cur,
          hw.x,
          hw.y,
          radius,
          liveCustomTerrains,
          respectWalls
        );
        if (mateRes.changed) {
          cur = mateRes.next;
          changed = true;
        }
      }

      return changed ? { ...prev, [activeMap.id]: cur } : prev;
    });
  }, [activeMap, partyPos.x, partyPos.y, heroWorlds, localHeroId, liveCustomTerrains, scenario.rules, revealedMinimapIds]);

  // Keyboard toggle (M to show/hide minimap, Escape to close expanded map)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        if (!inCombat && !victoryResult) {
          setMinimapVisible((v) => !v);
        }
      } else if (e.key === 'Escape' && minimapExpanded) {
        setMinimapExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inCombat, victoryResult, minimapExpanded]);

  useEffect(() => {
    if (!(inCombat || victoryResult)) {
      combatParticleSysRef.current?.clearAll();
      return;
    }
    const sys = combatParticleSysRef.current!;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      sys.update(dt);

      const canvas = combatParticleCanvasRef.current;
      const layer = cameraLayerRef.current;
      if (canvas && layer) {
        const targetW = layer.clientWidth || canvas.clientWidth;
        const targetH = layer.clientHeight || canvas.clientHeight;
        if (targetW > 0 && targetH > 0 && (canvas.width !== targetW || canvas.height !== targetH)) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          sys.render(ctx, 0, 0, videoSettingsRef.current.enabled ? COMBAT_MOTION_BLUR_INTENSITY : 0);
        }
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inCombat, victoryResult]);

  useEffect(() => {
    const cameraActive = inCombat || Boolean(victoryResult);
    if (!cameraActive) {
      if (cameraRafRef.current !== null) {
        cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
      const layer = cameraLayerRef.current;
      if (layer) layer.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
      cameraStateRef.current = { x: 0, y: 0, scale: 1 };
      cameraModeRef.current = { type: 'neutral', lambda: CAMERA_NEUTRAL_LAMBDA };
      return;
    }

    cameraLastTsRef.current = performance.now();

    const tick = (now: number) => {
      const dt = clampNumber((now - cameraLastTsRef.current) / 1000, 0.001, 0.05);
      cameraLastTsRef.current = now;
      const layer = cameraLayerRef.current;
      if (layer) {
        const width = layer.clientWidth || 1;
        const height = layer.clientHeight || 1;
        const centerX = width / 2;
        const centerY = height / 2;
        const action = actionRef.current;
        let mode: CombatCameraMode = cameraModeRef.current;

        if (action) {
          if (action.phase === 'walk') {
            const u = clampNumber((now - action.startAt) / action.walkDuration, 0, 1);
            const eased = easeInOutCubic(u);
            setCombatTokenOffset(
              action.attackerId,
              action.walkDx * eased,
              action.walkDy * eased
            );
            mode = {
              type: 'follow',
              point: {
                x: lerpNumber(action.startPoint.x, action.stopPoint.x, eased),
                y: lerpNumber(action.startPoint.y, action.stopPoint.y, eased),
              },
              scale: lerpNumber(
                CAMERA_WALK_START_SCALE,
                CAMERA_WALK_END_SCALE,
                eased
              ),
              lambda: 8,
            };
          } else if (action.phase === 'projectile' && action.projectile) {
            const u = clampNumber(
              (now - action.projectile.startAt) / action.projectile.duration,
              0,
              1
            );
            const eased = easeInOutCubic(u);
            mode = {
              type: 'follow',
              point: {
                x: lerpNumber(action.projectile.start.x, action.projectile.end.x, eased),
                y: lerpNumber(action.projectile.start.y, action.projectile.end.y, eased),
              },
              scale: lerpNumber(
                action.projectile.scaleStart,
                action.projectile.scaleEnd,
                eased
              ),
              lambda: 16,
            };
          } else if (
            action.phase === 'whip' &&
            action.lungeDuration &&
            action.lungeStartAt !== undefined
          ) {
            const u = clampNumber((now - action.lungeStartAt) / action.lungeDuration, 0, 1);
            const eased = 1 - Math.pow(1 - u, 3);
            setCombatTokenOffset(
              action.attackerId,
              lerpNumber(action.lungeFromX ?? action.walkDx, action.lungeToX ?? action.walkDx, eased),
              lerpNumber(action.lungeFromY ?? action.walkDy, action.lungeToY ?? action.walkDy, eased)
            );
          } else if (
            action.phase === 'rebound' &&
            action.reboundDuration &&
            action.reboundStartAt !== undefined
          ) {
            const u = clampNumber((now - action.reboundStartAt) / action.reboundDuration, 0, 1);
            const eased = easeInOutCubic(u);
            setCombatTokenOffset(
              action.attackerId,
              lerpNumber(action.reboundFromX ?? action.walkDx, action.walkDx, eased),
              lerpNumber(action.reboundFromY ?? action.walkDy, action.walkDy, eased)
            );
          } else if (action.phase === 'retreat') {
            const retreatStart = action.retreatStartAt ?? now;
            const retreatDuration = action.retreatDuration ?? RETREAT_MS;
            const u = clampNumber((now - retreatStart) / retreatDuration, 0, 1);
            const eased = easeInOutCubic(u);
            setCombatTokenOffset(
              action.attackerId,
              lerpNumber(action.retreatFromX ?? 0, 0, eased),
              lerpNumber(action.retreatFromY ?? 0, 0, eased)
            );
          }
        }

        if (inspectedCombatantIdRef.current) {
          mode = { type: 'neutral', lambda: 14 };
        }

        const cam = cameraStateRef.current;
        if (mode.type === 'whip') {
          const u = clampNumber((now - mode.startAt) / mode.duration, 0, 1);
          const eased = Math.pow(u, 2.2);
          const endX = -(mode.toPoint.x - centerX) * mode.toScale;
          const endY = -(mode.toPoint.y - centerY) * mode.toScale;
          cam.scale = lerpNumber(mode.from.scale, mode.toScale, eased);
          cam.x = lerpNumber(mode.from.x, endX, eased) + mode.recoilX * (1 - eased);
          cam.y = lerpNumber(mode.from.y, endY, eased) + mode.recoilY * (1 - eased);
        } else if (mode.type === 'centered') {
          const alpha = 1 - Math.exp(-mode.lambda * dt);
          cam.scale += (mode.scale - cam.scale) * alpha;
          cam.x = -(mode.point.x - centerX) * cam.scale;
          cam.y = -(mode.point.y - centerY) * cam.scale;
        } else if (mode.type === 'follow') {
          const alpha = 1 - Math.exp(-mode.lambda * dt);
          cam.scale += (mode.scale - cam.scale) * alpha;
          const desiredX = -(mode.point.x - centerX) * cam.scale;
          const desiredY = -(mode.point.y - centerY) * cam.scale;
          cam.x += (desiredX - cam.x) * alpha;
          cam.y += (desiredY - cam.y) * alpha;
        } else {
          const alpha = 1 - Math.exp(-mode.lambda * dt);
          cam.x += (0 - cam.x) * alpha;
          cam.y += (0 - cam.y) * alpha;
          cam.scale += (1 - cam.scale) * alpha;
        }

        cam.scale = clampNumber(cam.scale, 1, 2.4);
        const maxX = Math.max(0, (cam.scale - 1) * centerX);
        const maxY = Math.max(0, (cam.scale - 1) * centerY);
        cam.x = clampNumber(cam.x, -maxX, maxX);
        cam.y = clampNumber(cam.y, -maxY, maxY);

        const panLambda = panDragRef.current?.didDrag ? 22 : 10;
        const panAlpha = 1 - Math.exp(-panLambda * dt);
        const targetPan = action || inspectedCombatantIdRef.current ? { x: 0, y: 0 } : panTargetRef.current;
        panOffsetRef.current.x += (targetPan.x - panOffsetRef.current.x) * panAlpha;
        panOffsetRef.current.y += (targetPan.y - panOffsetRef.current.y) * panAlpha;
        const clampedPan = clampPlayfieldPanOffset(
          panOffsetRef.current.x,
          panOffsetRef.current.y,
          cam.scale,
          centerX,
          centerY
        );
        const applyPanX = action || inspectedCombatantIdRef.current ? 0 : clampedPan.x;
        const applyPanY = action || inspectedCombatantIdRef.current ? 0 : clampedPan.y;

        layer.style.transform = `translate3d(${(cam.x + applyPanX).toFixed(2)}px, ${(cam.y + applyPanY).toFixed(
          2
        )}px, 0) scale(${cam.scale.toFixed(4)})`;
        layer.style.setProperty('--camera-scale', cam.scale.toFixed(4));

        if (
          action &&
          action.luckId &&
          luckCardRef.current &&
          (action.phase === 'walk' || action.phase === 'stance')
        ) {
          const cardEl = luckCardRef.current;
          const atkEl = getCombatTokenEl(action.attackerId);
          const liveCenter = getCombatLocalCenter(atkEl);
          if (liveCenter) {
            const safeScale = cam.scale || 1;
            const svgEl = atkEl
              ?.closest('[data-combatant-token="true"]')
              ?.querySelector('.radial-hud-svg') as HTMLElement | null;
            const outerHudRadius = svgEl
              ? svgEl.getBoundingClientRect().width / (2 * safeScale)
              : combatHudStyleRef.current === 'radial'
              ? isCompactMobileRef.current
                ? 48
                : 70
              : atkEl
              ? atkEl.offsetWidth / 2
              : 26;
            const gap = 20;
            const side = cardEl.dataset.side === 'right' ? 'right' : 'left';
            let lx =
              side === 'left'
                ? liveCenter.x - outerHudRadius - gap
                : liveCenter.x + outerHudRadius + gap;
            let ly = liveCenter.y;

            const camRect = layer.getBoundingClientRect();
            const vpEl = viewportRef.current;
            const vpRect = vpEl
              ? vpEl.getBoundingClientRect()
              : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
            const cardW = cardEl.offsetWidth || 150;
            const cardHalfH = (cardEl.offsetHeight || 82) / 2;
            const pad = 8;
            const minLocalX = (vpRect.left + pad - camRect.left) / safeScale;
            const maxLocalX = (vpRect.right - pad - camRect.left) / safeScale;
            const minLocalY = (vpRect.top + pad - camRect.top) / safeScale;
            const maxLocalY = (vpRect.bottom - pad - camRect.top) / safeScale;

            if (side === 'left') {
              const minX = minLocalX + cardW;
              lx = minX <= maxLocalX ? clampNumber(lx, minX, maxLocalX) : minX;
            } else {
              const maxX = maxLocalX - cardW;
              lx = minLocalX <= maxX ? clampNumber(lx, minLocalX, maxX) : maxX;
            }
            const minY = minLocalY + cardHalfH;
            const maxY = maxLocalY - cardHalfH;
            if (minY <= maxY) {
              ly = clampNumber(ly, minY, maxY);
            }

            cardEl.style.left = `${lx}px`;
            cardEl.style.top = `${ly}px`;
          }
        }
      }
      cameraRafRef.current = requestAnimationFrame(tick);
    };

    cameraRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (cameraRafRef.current !== null) {
        cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
    };
  }, [inCombat, victoryResult]);

  // Combat Arena Drag-to-Pan window pointer tracking (6px threshold, proportional clamp)
  useEffect(() => {
    if (!inCombat || victoryResult) {
      panDragRef.current = null;
      panTargetRef.current = { x: 0, y: 0 };
      panOffsetRef.current = { x: 0, y: 0 };
      return;
    }

    const onPointerMove = (e: PointerEvent) => {
      const drag = panDragRef.current;
      if (!drag || !drag.active || e.pointerId !== drag.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.didDrag) {
        if (Math.hypot(dx, dy) < 6) return;
        drag.didDrag = true;
        suppressArenaClickRef.current = true;
        setHoveredCombatantId(null);
      }
      const layer = cameraLayerRef.current;
      const halfW = (layer?.clientWidth || window.innerWidth) / 2;
      const halfH = (layer?.clientHeight || window.innerHeight) / 2;
      const clamped = clampPlayfieldPanOffset(
        drag.startPanX + dx,
        drag.startPanY + dy,
        cameraStateRef.current.scale || 1,
        halfW,
        halfH
      );
      panTargetRef.current = clamped;
    };

    const endDrag = (e: PointerEvent) => {
      const drag = panDragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      const hadDragged = drag.didDrag;
      panDragRef.current = null;
      if (hadDragged) {
        window.setTimeout(() => {
          suppressArenaClickRef.current = false;
        }, 80);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [inCombat, victoryResult]);

  // Smoothly reset playfield pan when turn changes, skill selection changes, or attack begins
  useEffect(() => {
    resetPlayfieldPan();
  }, [
    inCombat,
    activeActor?.instanceId,
    pendingTargetAction,
    pendingConfirmSkill,
    actionBusy,
    resetPlayfieldPan,
  ]);

  // Skill-Type Auto-Zoom & Hover Focus during Player Turn
  useEffect(() => {
    if (!inCombat || victoryResult || actionBusy || inspectedCombatantId) return;
    if (pendingTargetAction?.kind === 'skill') {
      const side = classifySkillCameraFocus(pendingTargetAction.skill);
      focusCombatCameraOnSide(side, hoveredCombatantId);
      return;
    }
    if (pendingConfirmSkill) {
      const side = classifySkillCameraFocus(pendingConfirmSkill);
      focusCombatCameraOnSide(side, hoveredCombatantId);
      return;
    }
    if (!enemyAiPreview && !actionRef.current) {
      resetCombatCameraToNeutral();
    }
  }, [
    inCombat,
    victoryResult,
    actionBusy,
    inspectedCombatantId,
    pendingTargetAction,
    pendingConfirmSkill,
    hoveredCombatantId,
    enemyAiPreview,
    focusCombatCameraOnSide,
    resetCombatCameraToNeutral,
  ]);

  const spawnPopupsFromDiff = (before: CombatantState[], after: CombatantState[]) => {
    const nextPopups: Array<{ id: string; targetId: string; text: string; color: string }> = [];
    for (const a of after) {
      const b = before.find((x) => x.instanceId === a.instanceId);
      if (!b) continue;
      const hpDiff = a.currentHp - b.currentHp;
      const shdDiff = a.shield - b.shield;
      if (hpDiff < 0) {
        nextPopups.push({
          id: `pop_${a.instanceId}_hp_${Date.now()}_${Math.random()}`,
          targetId: a.instanceId,
          text: `${hpDiff} HP`,
          color: '#fca5a5',
        });
      } else if (hpDiff > 0) {
        nextPopups.push({
          id: `pop_${a.instanceId}_heal_${Date.now()}_${Math.random()}`,
          targetId: a.instanceId,
          text: `+${hpDiff} HP`,
          color: '#86efac',
        });
      }
      if (shdDiff > 0) {
        nextPopups.push({
          id: `pop_${a.instanceId}_shd_${Date.now()}_${Math.random()}`,
          targetId: a.instanceId,
          text: `+${shdDiff} SHD`,
          color: '#7dd3fc',
        });
      }
    }
    if (nextPopups.length > 0) {
      setFloatingPopups((prev) => [...prev, ...nextPopups]);
      setTimeout(() => {
        const ids = new Set(nextPopups.map((p) => p.id));
        setFloatingPopups((prev) => prev.filter((p) => !ids.has(p.id)));
      }, 950);
    }
  };

  const isBusyAnimating =
    Boolean(battleAnim) || Boolean(luckAnim && !luckAnim.closing) || actionBusy;

  const isLocalPlayersTurn =
    multiplayerRole === 'singleplayer' ||
    Boolean(activeActor && activeActor.kind === 'hero' && activeActor.controllerId === localControllerId);

  // Auto-AI for Monster Turns (Host / Singleplayer only — Skill Sequence + Smart AI + Two-Step Cursor Animation)
  useEffect(() => {
    if (multiplayerRole === 'peer') return;
    if (
      !inCombat ||
      !activeActor ||
      activeActor.kind !== 'monster' ||
      activeActor.currentHp <= 0 ||
      isBusyAnimating ||
      combatHudStage !== 'ready' ||
      Boolean(combatTransition)
    ) {
      return;
    }

    const aliveHeroes = combatants.filter((c) => c.kind === 'hero' && c.currentHp > 0);
    if (aliveHeroes.length === 0) return;

    // Fallback if an enemy has no skills defined
    if (activeActor.skills.length === 0) {
      const t = setTimeout(() => {
        setBanner(`${activeActor.name} hesitates and passes the turn.`);
        runLifecycleAndAdvance(activeActor, combatants, globalVars);
      }, 450);
      return () => clearTimeout(t);
    }

    const aliveEnemies = combatants.filter((c) => c.kind === 'monster' && c.currentHp > 0);
    const aliveAll = combatants.filter((c) => c.currentHp > 0);
    const curSp = activeActor.currentSp ?? 100;
    const curMana = activeActor.currentMana ?? 50;
    const isAffordable = (s: Skill) =>
      (activeActor.skillCooldowns?.[s.id] ?? 0) <= 0 &&
      ((s.spCost ?? 0) <= 0 || curSp >= (s.spCost ?? 0)) &&
      curMana >= (s.manaCost ?? 0);

    // 1) Try configured Skill Sequence (looping, skipping unaffordable steps)
    let chosenSkill: Skill | undefined;
    let chosenRule: MonsterTargetRule = 'auto';
    let nextSeqIndex: number | undefined;

    const seq = activeActor.skillSequence;
    if (seq && seq.length > 0) {
      const startIdx = (activeActor.skillSeqIndex ?? 0) % seq.length;
      for (let offset = 0; offset < seq.length; offset++) {
        const idx = (startIdx + offset) % seq.length;
        const step = seq[idx];
        const sk = activeActor.skills.find((s) => s.id === step.skillId);
        if (sk && isAffordable(sk)) {
          chosenSkill = sk;
          chosenRule = step.targetRule ?? 'auto';
          nextSeqIndex = (idx + 1) % seq.length;
          break;
        }
      }
    }

    // 2) Priority-based Smart AI fallback (if no sequence or no sequence skill usable)
    if (!chosenSkill) {
      const affordableSkills = activeActor.skills.filter(isAffordable);
      const pool = affordableSkills.length > 0 ? affordableSkills : activeActor.skills;

      const lowAlly = aliveEnemies.find((c) => c.currentHp < c.maxHp * 0.6);
      const healOrShieldSkill = pool.find((s) =>
        s.blocks.some((b) => b.type === 'heal' || b.type === 'shield')
      );
      const buffSkill = pool.find((s) =>
        s.blocks.some((b) => b.type === 'buff' || b.type === 'shield')
      );
      const hasUnbuffedAlly = aliveEnemies.some((c) => c.buffs.length === 0 || c.shield === 0);
      const attackSkills = pool.filter(
        (s) =>
          s.target === 'single_hero' ||
          s.target === 'random_hero' ||
          s.target === 'all_heroes' ||
          s.blocks.some((b) => b.type === 'damage' || b.type === 'var_damage' || b.type === 'var_apply')
      );

      if (lowAlly && healOrShieldSkill && lowAlly.shield === 0 && Math.random() < 0.45) {
        chosenSkill = healOrShieldSkill;
      } else if (buffSkill && hasUnbuffedAlly && Math.random() < 0.25) {
        chosenSkill = buffSkill;
      } else if (attackSkills.length > 0) {
        chosenSkill = attackSkills[Math.floor(Math.random() * attackSkills.length)];
      } else {
        chosenSkill = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    // 3) Smart Target Selection (respects skill.target + optional per-step targetRule)
    const pickEnemyTarget = (skill: Skill, rule: MonsterTargetRule): CombatantState => {
      if (skill.target === 'random_all') {
        return aliveAll[Math.floor(Math.random() * aliveAll.length)] ?? activeActor;
      }
      const dealsDamage = skill.blocks.some((b) => b.type === 'damage' || b.type === 'var_damage');
      const isAllySkill =
        skill.target === 'self' ||
        (!dealsDamage &&
          (skill.target === 'single_monster' ||
            skill.target === 'random_monster' ||
            skill.target === 'all_monsters'));

      if (skill.target === 'self') return activeActor;

      if (isAllySkill) {
        if (rule === 'self') return activeActor;
        if (rule === 'random') {
          return aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)] ?? activeActor;
        }
        if (rule === 'unbuffed_ally') {
          return aliveEnemies.find((c) => c.buffs.length === 0) ?? activeActor;
        }
        if (rule === 'lowest_hp_ally' || rule === 'lowest_hp') {
          return [...aliveEnemies].sort((a, b) => a.currentHp / a.maxHp - b.currentHp / b.maxHp)[0] ?? activeActor;
        }
        if (rule === 'highest_hp') {
          return [...aliveEnemies].sort((a, b) => b.currentHp - a.currentHp)[0] ?? activeActor;
        }
        const hasHealOrShield = skill.blocks.some((b) => b.type === 'heal' || b.type === 'shield');
        if (hasHealOrShield) {
          return [...aliveEnemies].sort((a, b) => a.currentHp / a.maxHp - b.currentHp / b.maxHp)[0] ?? activeActor;
        }
        return aliveEnemies.find((c) => c.buffs.length === 0) ?? activeActor;
      }

      if (rule === 'random') {
        return aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
      }
      if (rule === 'highest_hp') {
        return [...aliveHeroes].sort((a, b) => b.currentHp - a.currentHp)[0];
      }
      return [...aliveHeroes].sort((a, b) => {
        const pctDiff = a.currentHp / a.maxHp - b.currentHp / b.maxHp;
        return pctDiff !== 0 ? pctDiff : a.currentHp - b.currentHp;
      })[0];
    };

    const target = pickEnemyTarget(chosenSkill, chosenRule);
    const isAllyTargeted = target.kind === 'monster';
    const rawAtkType: SkillAttackType =
      chosenSkill.attackType ??
      (chosenSkill.target === 'single_hero' || chosenSkill.target === 'random_hero' || chosenSkill.target === 'all_heroes' || chosenSkill.target === 'random_all'
        ? 'melee'
        : 'support');
    const atkType: SkillAttackType = isAllyTargeted ? 'support' : rawAtkType;

    const getRelCenter = (el: HTMLElement | null, fallbackX: number, fallbackY: number) => {
      const container = battleContainerRef.current;
      if (!el || !container) return { x: fallbackX, y: fallbackY };
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      return {
        x: eRect.left - cRect.left + eRect.width * 0.5,
        y: eRect.top - cRect.top + eRect.height * 0.5,
      };
    };

    const getTokenCenter = (combatantId: string, fallbackX: number, fallbackY: number) => {
      const tokenEl =
        getCombatTokenEl(combatantId) ??
        (battleContainerRef.current?.querySelector(
          `[data-combatant-id="${combatantId}"]`
        ) as HTMLElement | null);
      return getRelCenter(tokenEl, fallbackX, fallbackY);
    };

    const gridEl = skillGridRef.current;
    const startPos = getRelCenter(gridEl, 40, 420);

    const otherSkills = activeActor.skills.filter((s) => s.id !== chosenSkill.id);
    const decoySkill =
      otherSkills.length > 0
        ? otherSkills[Math.floor(Math.random() * otherSkills.length)]
        : undefined;
    const candidateTargets = isAllyTargeted ? aliveEnemies : aliveHeroes;
    const otherTargets = candidateTargets.filter((c) => c.instanceId !== target.instanceId);
    const decoyTarget =
      otherTargets.length > 0
        ? otherTargets[Math.floor(Math.random() * otherTargets.length)]
        : undefined;

    const getEnemySkillCameraSide = (sk: Skill): SkillCameraFocusSide => {
      const t = sk.target ?? '';
      if (t === 'single_hero' || t === 'random_hero' || t === 'all_heroes' || t === 'random_all') {
        return 'ally';
      }
      if (t === 'self' || t === 'single_monster' || t === 'random_monster' || t === 'all_monsters') {
        return 'enemy';
      }
      return classifySkillCameraFocus(sk) === 'ally' ? 'enemy' : 'ally';
    };
    const chosenFocusSide: SkillCameraFocusSide = isAllyTargeted
      ? 'enemy'
      : getEnemySkillCameraSide(chosenSkill);

    const plan = buildEnemyDeliberationPlan({
      chosenSkillId: chosenSkill.id,
      decoySkillId: decoySkill?.id,
      chosenTargetId: target.instanceId,
      decoyTargetId: decoyTarget?.instanceId,
    });

    const timers: number[] = [];
    let executed = false;

    setBanner(`${activeActor.name} is choosing an action...`);
    setEnemyAiPreview({
      skillId: plan.decoySkillId ?? chosenSkill.id,
      targetId: target.instanceId,
      step: 'start',
      cursorX: startPos.x,
      cursorY: startPos.y,
    });

    if (plan.hoverDecoySkillAt !== undefined && decoySkill) {
      timers.push(
        window.setTimeout(() => {
          if (executed) return;
          const btn = skillGridRef.current?.querySelector(
            `[data-skill-id="${decoySkill.id}"]`
          ) as HTMLElement | null;
          const pos = getRelCenter(btn, startPos.x + 60, startPos.y);
          focusCombatCameraOnSide(getEnemySkillCameraSide(decoySkill));
          setEnemyAiPreview({
            skillId: decoySkill.id,
            targetId: target.instanceId,
            step: 'moving_skill',
            cursorX: pos.x,
            cursorY: pos.y,
          });
        }, plan.hoverDecoySkillAt)
      );
    }

    timers.push(
      window.setTimeout(() => {
        if (executed) return;
        const btn = skillGridRef.current?.querySelector(
          `[data-skill-id="${chosenSkill.id}"]`
        ) as HTMLElement | null;
        const pos = getRelCenter(btn, startPos.x + 80, startPos.y);
        focusCombatCameraOnSide(chosenFocusSide);
        setEnemyAiPreview({
          skillId: chosenSkill.id,
          targetId: target.instanceId,
          step: 'moving_skill',
          cursorX: pos.x,
          cursorY: pos.y,
        });
      }, plan.moveChosenSkillAt)
    );

    timers.push(
      window.setTimeout(() => {
        if (executed) return;
        setEnemyAiPreview((prev) => (prev ? { ...prev, step: 'clicking_skill' } : null));
      }, plan.clickSkillAt)
    );

    if (plan.hoverDecoyTargetAt !== undefined && decoyTarget) {
      timers.push(
        window.setTimeout(() => {
          if (executed) return;
          focusCombatCameraOnSide(chosenFocusSide, decoyTarget.instanceId);
          const pos = getTokenCenter(decoyTarget.instanceId, isAllyTargeted ? 720 : 220, 220);
          setEnemyAiPreview((prev) =>
            prev
              ? {
                  ...prev,
                  targetId: decoyTarget.instanceId,
                  step: 'moving_target',
                  cursorX: pos.x,
                  cursorY: pos.y,
                }
              : null
          );
          timers.push(
            window.setTimeout(() => {
              if (executed) return;
              const settled = getTokenCenter(decoyTarget.instanceId, pos.x, pos.y);
              setEnemyAiPreview((prev) =>
                prev && prev.targetId === decoyTarget.instanceId && prev.step === 'moving_target'
                  ? { ...prev, cursorX: settled.x, cursorY: settled.y }
                  : prev
              );
            }, 180)
          );
        }, plan.hoverDecoyTargetAt)
      );
    }

    timers.push(
      window.setTimeout(() => {
        if (executed) return;
        setBanner(
          isAllyTargeted
            ? `${activeActor.name} targets ${target.instanceId === activeActor.instanceId ? 'self' : target.name} with "${chosenSkill.name}"...`
            : `${activeActor.name} targets ${target.name} with "${chosenSkill.name}"...`
        );
        focusCombatCameraOnSide(chosenFocusSide, target.instanceId);
        const pos = getTokenCenter(target.instanceId, isAllyTargeted ? 720 : 220, 220);
        setEnemyAiPreview((prev) =>
          prev
            ? {
                ...prev,
                targetId: target.instanceId,
                step: 'moving_target',
                cursorX: pos.x,
                cursorY: pos.y,
              }
            : null
        );
        timers.push(
          window.setTimeout(() => {
            if (executed) return;
            const settled = getTokenCenter(target.instanceId, pos.x, pos.y);
            setEnemyAiPreview((prev) =>
              prev && prev.targetId === target.instanceId && prev.step === 'moving_target'
                ? { ...prev, cursorX: settled.x, cursorY: settled.y }
                : prev
            );
          }, 180)
        );
      }, plan.moveChosenTargetAt)
    );

    timers.push(
      window.setTimeout(() => {
        if (executed) return;
        const clickPos = getTokenCenter(target.instanceId, isAllyTargeted ? 720 : 220, 220);
        setEnemyAiPreview((prev) =>
          prev ? { ...prev, step: 'clicking_target', cursorX: clickPos.x, cursorY: clickPos.y } : null
        );
      }, plan.clickTargetAt)
    );

    const commitEnemyTurn = () => {
      if (executed) return;
      executed = true;
      for (const tid of timers) window.clearTimeout(tid);
      setEnemyAiPreview(null);
      resetPlayfieldPan();
      const spCost = chosenSkill.spCost ?? 0;
      const manaCost = chosenSkill.manaCost ?? 0;
      const encId = localEncounterId;
      const latestEnc = encId ? encountersRef.current[encId] : undefined;
      const latestCombatants = latestEnc?.combatants ?? combatants;
      const latestSnap = latestWorldSnapshotDataRef.current;
      const withSpent = latestCombatants.map((c) =>
        c.instanceId === activeActor.instanceId
          ? {
              ...c,
              currentSp: clampSp((c.currentSp ?? c.maxSp ?? 100) - spCost, c.minSp ?? 0, c.maxSp ?? 100),
              currentMana: Math.max(0, (c.currentMana ?? 50) - manaCost),
              ...(chosenSkill.cooldownTurns && chosenSkill.cooldownTurns > 0
                ? { skillCooldowns: { ...(c.skillCooldowns ?? {}), [chosenSkill.id]: chosenSkill.cooldownTurns + 1 } }
                : {}),
              ...(nextSeqIndex !== undefined ? { skillSeqIndex: nextSeqIndex } : {}),
            }
          : c
      );

      void executeCombatSkillTurn({
        encounterId: encId ?? undefined,
        actor: activeActor,
        skill: chosenSkill,
        targetId: target.instanceId,
        attackType: atkType,
        effectBlocks: expandSkillBlocksForTarget(chosenSkill.blocks, chosenSkill.target),
        beforeUnits: latestCombatants,
        withSpentUnits: withSpent,
        globalVarsSnapshot: latestSnap.globalVars,
        bagForActor: getBagForController(target.controllerId ?? localControllerId),
        onBeforeExecute: () => revealEnemySkill(activeActor.sourceId, chosenSkill.id),
        onImpactCommit: (res) => {
          playScriptSounds(res.soundTriggers);
          spawnPopupsFromDiff(latestCombatants, res.updatedCombatants);
          const cc = consumeScriptResultTelemetry(res, undefined, res.updatedCombatants);
          const summary = res.logs[0] ?? 'Executed.';
          setBanner(`${activeActor.name} used "${chosenSkill.name}" → ${summary}`);
          onLog({
            category: 'auto_skill',
            title: `[Monster] ${activeActor.name} used "${chosenSkill.name}" (${target.name})`,
            details: res.logs.length > 0 ? res.logs : ['Executed.'],
          });
          if (cc) {
            triggerCampaignComplete(cc, {
              heroes: heroesRef.current,
            });
            return;
          }
          runLifecycleAndAdvance(activeActor, res.updatedCombatants, res.updatedGlobalVars, encId ?? undefined);
        },
      });
    };

    timers.push(window.setTimeout(commitEnemyTurn, plan.executeAt));
    // Hard 3.0s ceiling so enemy deliberation never exceeds 3000ms.
    timers.push(window.setTimeout(commitEnemyTurn, ENEMY_DELIBERATION_MAX_MS));

    return () => {
      executed = true;
      for (const tid of timers) window.clearTimeout(tid);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCombat, turnIndex, activeActor?.instanceId, isBusyAnimating, multiplayerRole, combatHudStage, combatTransition]);

  // Host-only background Auto-AI for split-world encounters that the Host's hero is not currently in
  useEffect(() => {
    if (multiplayerRole !== 'host') return;
    const bgEnc = Object.values(encounters).find((enc) => {
      if (enc.encounterId === localEncounterId || enc.victoryResult != null) return false;
      const bonusQ = escapeBonusByEncounterRef.current[enc.encounterId];
      const actor = bonusQ?.enemyIds.length
        ? enc.combatants.find((c) => c.instanceId === bonusQ.enemyIds[0])
        : enc.combatants[enc.turnIndex];
      const hasAliveHeroes = enc.combatants.some((c) => c.kind === 'hero' && c.currentHp > 0);
      const hasAliveEnemies = enc.combatants.some((c) => c.kind === 'monster' && c.currentHp > 0);
      return Boolean(actor && actor.kind === 'monster' && actor.currentHp > 0 && hasAliveHeroes && hasAliveEnemies);
    });
    if (!bgEnc) return;
    const bgBonus = escapeBonusByEncounterRef.current[bgEnc.encounterId];
    const bgActor = bgBonus?.enemyIds.length
      ? bgEnc.combatants.find((c) => c.instanceId === bgBonus.enemyIds[0])
      : bgEnc.combatants[bgEnc.turnIndex];
    if (!bgActor) return;

    const timer = setTimeout(() => {
      const latestEnc = encountersRef.current[bgEnc.encounterId];
      if (!latestEnc) return;
      const curBonus = escapeBonusByEncounterRef.current[latestEnc.encounterId];
      const actor = curBonus?.enemyIds.length
        ? latestEnc.combatants.find((c) => c.instanceId === curBonus.enemyIds[0])
        : latestEnc.combatants[latestEnc.turnIndex];
      if (!actor || actor.kind !== 'monster' || actor.currentHp <= 0) {
        if (curBonus) delete escapeBonusByEncounterRef.current[latestEnc.encounterId];
        return;
      }
      const aliveHeroes = latestEnc.combatants.filter((c) => c.kind === 'hero' && c.currentHp > 0);
      if (aliveHeroes.length === 0) {
        if (curBonus) delete escapeBonusByEncounterRef.current[latestEnc.encounterId];
        return;
      }
      if (curBonus) {
        const restBonus = curBonus.enemyIds
          .slice(1)
          .filter((eid) => latestEnc.combatants.some((c) => c.instanceId === eid && c.currentHp > 0));
        if (restBonus.length > 0) {
          escapeBonusByEncounterRef.current[latestEnc.encounterId] = { ...curBonus, enemyIds: restBonus };
        } else {
          delete escapeBonusByEncounterRef.current[latestEnc.encounterId];
        }
      }
      const commitBgAdvance = (units: CombatantState[], gvars: Record<string, VariableState>) => {
        if (curBonus) {
          const stillQueued = escapeBonusByEncounterRef.current[latestEnc.encounterId];
          if (stillQueued && stillQueued.enemyIds.length > 0) {
            const nextEnc: CombatEncounter = {
              ...latestEnc,
              combatants: units,
              actionSeq: latestEnc.actionSeq + 1,
            };
            const nextEncs = { ...encountersRef.current, [nextEnc.encounterId]: nextEnc };
            encountersRef.current = nextEncs;
            setEncounters(nextEncs);
            globalVarsRef.current = gvars;
            setGlobalVars(gvars);
            broadcastWorldSnapshot({ encounters: nextEncs, globalVars: gvars, includeStaticWorld: false });
            return;
          }
        }
        runLifecycleAndAdvance(actor, units, gvars, latestEnc.encounterId);
      };
      if (actor.skills.length === 0) {
        commitBgAdvance(latestEnc.combatants, globalVarsRef.current);
        return;
      }
      const chosenSkill = actor.skills[Math.floor(Math.random() * actor.skills.length)];
      const target = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
      const res = executeEffectBlocks(
        expandSkillBlocksForTarget(chosenSkill.blocks, chosenSkill.target),
        actor.instanceId,
        target?.instanceId,
        latestEnc.combatants,
        Math.random,
        globalVarsRef.current,
        getBagForController(target?.controllerId ?? localControllerId)
      );
      consumeScriptResultTelemetry(res, undefined, res.updatedCombatants);
      const bgAtkType: SkillAttackType =
        chosenSkill.attackType ??
        (chosenSkill.target === 'single_monster' || chosenSkill.target === 'random_monster' || chosenSkill.target === 'all_monsters' || chosenSkill.target === 'random_all'
          ? 'melee'
          : 'support');
      const finishBgSkill = () => {
        broadcastWorldSnapshot({
          lastCombatAnim: {
            id: `anim_bg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            encounterId: latestEnc.encounterId,
            attackerId: actor.instanceId,
            targetId: target?.instanceId,
            kind: bgAtkType,
            at: Date.now(),
          },
          includeStaticWorld: false,
        });
        window.setTimeout(() => {
          commitBgAdvance(res.updatedCombatants, res.updatedGlobalVars);
        }, 220);
      };

      if (res.luckEvents && res.luckEvents.length > 0) {
        broadcastWorldSnapshot({
          lastLuckAnim: {
            id: `luck_bg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            encounterId: latestEnc.encounterId,
            actorName: actor.name,
            skillName: chosenSkill.name,
            events: res.luckEvents,
            at: Date.now(),
          },
          includeStaticWorld: false,
        });
        window.setTimeout(finishBgSkill, 1020);
      } else {
        finishBgSkill();
      }
    }, 650);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encounters, localEncounterId, multiplayerRole]);

  const playLuckAnimation = (
    actorName: string,
    skillName: string,
    events: LuckEvent[],
    onDone: () => void,
    anchor?: CoinAnchor | null
  ) => {
    if (multiplayerRole === 'host' && effectiveEncounterId) {
      broadcastWorldSnapshot({
        lastLuckAnim: {
          id: `luck_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          encounterId: effectiveEncounterId,
          actorName,
          skillName,
          events,
          at: Date.now(),
        },
        includeStaticWorld: false,
      });
    }
    // Standalone tosses (escape attempts / remote replay) show the card idle
    // for a beat, then flip once at resolution.
    const id = showLuckCard(actorName, skillName, events, anchor);
    luckTimersRef.current.push(
      window.setTimeout(() => startLuckFlip(id, false, events), 40)
    );
    // Resolution callback must survive a later card being replaced.
    window.setTimeout(() => onDone(), COIN_FLIP_MS + 80);
  };
  playLuckAnimationRef.current = playLuckAnimation;

  const executeHeroSkillOnTarget = (skill: Skill, explicitTargetId?: string) => {
    if (
      !activeActor ||
      activeActor.kind !== 'hero' ||
      battleAnim ||
      (luckAnim && !luckAnim.closing) ||
      actionBusy
    ) {
      return;
    }
    if (!isLocalPlayersTurn) {
      setBanner(`Waiting for ${activeActor.name}'s player...`);
      return;
    }
    const cdLeft = activeActor.skillCooldowns?.[skill.id] ?? 0;
    if (cdLeft > 0) {
      setBanner(`${skill.name} is on cooldown (${cdLeft}T remaining)!`);
      return;
    }
    const cost = skill.spCost ?? 0;
    const mCost = skill.manaCost ?? 0;
    const curSp = activeActor.currentSp ?? 100;
    const curMana = activeActor.currentMana ?? 50;
    if (cost > 0 && curSp < cost) {
      setBanner(`Not enough Sanity (SP) for ${skill.name}! (Need ${cost} SP)`);
      return;
    }
    if (curMana < mCost) {
      setBanner(`Not enough Mana for ${skill.name}! (Need ${mCost} Mana)`);
      return;
    }

    setPendingTargetAction(null);
    setPendingConfirmSkill(null);
    const aliveAll = combatants.filter((c) => c.currentHp > 0);
    const target =
      (explicitTargetId ? combatants.find((c) => c.instanceId === explicitTargetId) : undefined) ??
      (skill.target === 'random_monster'
        ? livingEnemies[Math.floor(Math.random() * livingEnemies.length)]
        : skill.target === 'random_hero'
        ? livingHeroes[Math.floor(Math.random() * livingHeroes.length)]
        : skill.target === 'random_all'
        ? aliveAll[Math.floor(Math.random() * aliveAll.length)]
        : skill.target === 'self'
        ? activeActor
        : combatants.find((c) => c.instanceId === selectedTargetId && c.currentHp > 0) ?? livingEnemies[0]);

    const atkType: SkillAttackType =
      skill.attackType ??
      (skill.target === 'single_monster' || skill.target === 'random_monster' || skill.target === 'all_monsters' || skill.target === 'random_all'
        ? 'melee'
        : 'support');

    if (multiplayerRole === 'peer') {
      if (p2pSession && localEncounterId) {
        setActionBusy(true);
        void p2pSession.sendIntent({
          type: 'CombatActionIntent',
          controllerId: localControllerId,
          encounterId: localEncounterId,
          actorInstanceId: activeActor.instanceId,
          action: {
            kind: 'skill',
            skillId: skill.id,
            targetInstanceId: explicitTargetId ?? target?.instanceId,
          },
        });
      }
      return;
    }

    const withSpSpent = combatants.map((c) =>
      c.instanceId === activeActor.instanceId
        ? {
            ...c,
            currentSp: clampSp((c.currentSp ?? c.maxSp ?? 100) - cost, c.minSp ?? 0, c.maxSp ?? 100),
            currentMana: Math.max(0, (c.currentMana ?? 50) - mCost),
            ...(skill.cooldownTurns && skill.cooldownTurns > 0
              ? { skillCooldowns: { ...(c.skillCooldowns ?? {}), [skill.id]: skill.cooldownTurns + 1 } }
              : {}),
          }
        : c
    );
    const actorCtrlId = activeActor.controllerId ?? localControllerId;
    void executeCombatSkillTurn({
      encounterId: localEncounterId ?? undefined,
      actor: activeActor,
      skill,
      targetId: target?.instanceId,
      attackType: atkType,
      effectBlocks: expandSkillBlocksForTarget(skill.blocks, skill.target),
      beforeUnits: combatants,
      withSpentUnits: withSpSpent,
      globalVarsSnapshot: globalVars,
      bagForActor: getBagForController(actorCtrlId),
      onImpactCommit: (res) => {
        audioEngine.playSound(atkType === 'magic' || atkType === 'support' ? 'sfx_magic' : 'sfx_hit', scenario.mediaPool ?? []);
        playScriptSounds(res.soundTriggers);
        spawnPopupsFromDiff(combatants, res.updatedCombatants);
        const cc = consumeScriptResultTelemetry(res, activeActor, res.updatedCombatants);
        if (res.goldDelta !== 0) awardForController(actorCtrlId, res.goldDelta, []);
        const summary = res.logs[0] ?? 'Executed.';
        setBanner(`${activeActor.name} used "${skill.name}" → ${summary}`);
        onLog({
          category: 'auto_skill',
          title: `${activeActor.name} used "${skill.name}"`,
          details: res.logs.length > 0 ? res.logs : ['Executed.'],
        });
        if (cc) {
          const nextHeroMap = new Map(res.updatedCombatants.filter((c) => c.kind === 'hero').map((c) => [c.instanceId, c]));
          const merged = heroesRef.current.map((h) => nextHeroMap.get(h.instanceId) ?? h);
          heroesRef.current = merged;
          setHeroes(merged);
          triggerCampaignComplete(cc, { heroes: merged });
          return;
        }
        runLifecycleAndAdvance(activeActor, res.updatedCombatants, res.updatedGlobalVars, localEncounterId ?? undefined);
      },
    });
  };

  const handleHeroSkill = (skill: Skill) => {
    if (
      !activeActor ||
      activeActor.kind !== 'hero' ||
      battleAnim ||
      (luckAnim && !luckAnim.closing) ||
      actionBusy
    ) {
      return;
    }
    const cdLeft = activeActor.skillCooldowns?.[skill.id] ?? 0;
    if (cdLeft > 0) {
      setBanner(`${skill.name} is on cooldown (${cdLeft}T remaining)!`);
      return;
    }
    const cost = skill.spCost ?? 0;
    const mCost = skill.manaCost ?? 0;
    const curSp = activeActor.currentSp ?? 100;
    const curMana = activeActor.currentMana ?? 50;
    if (cost > 0 && curSp < cost) {
      setBanner(`Not enough Sanity (SP) for ${skill.name}! (Need ${cost} SP)`);
      return;
    }
    if (curMana < mCost) {
      setBanner(`Not enough Mana for ${skill.name}! (Need ${mCost} Mana)`);
      return;
    }
    setHoveredSkill(null);
    triggerMotionBlurAnim(skillDrawerRef.current, 'ui', 200);
    const rawTarget = skill.target as string;
    if (rawTarget === 'single_monster' || rawTarget === 'single_enemy') {
      setPendingConfirmSkill(null);
      setPendingTargetAction({ kind: 'skill', skill, targetSide: 'enemy' });
      setBanner(`Select a Monster target for "${skill.name}"...`);
      return;
    }
    if (rawTarget === 'single_hero' || rawTarget === 'single_ally') {
      setPendingConfirmSkill(null);
      setPendingTargetAction({ kind: 'skill', skill, targetSide: 'ally' });
      setBanner(`Select a Hero target for "${skill.name}"...`);
      return;
    }
    if (
      skill.target === 'all_monsters' ||
      skill.target === 'all_heroes' ||
      skill.target === 'self' ||
      skill.target === 'random_monster' ||
      skill.target === 'random_hero' ||
      skill.target === 'random_all'
    ) {
      setPendingTargetAction(null);
      setPendingConfirmSkill(skill);
      const lbl =
        skill.target === 'all_monsters'
          ? 'all Monsters'
          : skill.target === 'all_heroes'
          ? 'all Heroes'
          : skill.target === 'self'
          ? activeActor.name
          : skill.target === 'random_monster'
          ? 'a random Monster'
          : skill.target === 'random_hero'
          ? 'a random Hero'
          : 'a random Unit';
      setBanner(`Confirm "${skill.name}" (targets ${lbl} — click any highlighted target or Confirm)...`);
      return;
    }
    executeHeroSkillOnTarget(skill);
  };

  const equipItemOnHero = (
    awarded: AwardedItem,
    heroInstanceId: string,
    ownerControllerId = localControllerId
  ) => {
    const item = awarded.item;
    if (item.type !== 'weapon' && item.type !== 'armor') return;
    const targetHero = heroesRef.current.find((h) => h.instanceId === heroInstanceId);
    const actorInCombat =
      ownerControllerId === localControllerId
        ? inCombat
        : getInCombatControllerIds().has(ownerControllerId);
    if (actorInCombat || targetHero?.encounterId) {
      if (ownerControllerId === localControllerId) {
        setBanner('Cannot change equipment during combat!');
      }
      return;
    }
    if (multiplayerRole === 'peer') {
      if (targetHero && targetHero.controllerId !== localControllerId) {
        setBanner('You can only equip gear on your own hero.');
        return;
      }
      if (p2pSession) {
        void p2pSession.sendIntent({
          type: 'CombatActionIntent',
          controllerId: localControllerId,
          encounterId: localEncounterId ?? '',
          actorInstanceId: heroInstanceId,
          action: { kind: 'equip', itemId: item.id, heroInstanceId },
        });
      }
      return;
    }
    if (!targetHero) return;
    if (
      multiplayerRole !== 'singleplayer' &&
      targetHero.controllerId &&
      targetHero.controllerId !== ownerControllerId
    ) {
      setBanner(`Transfer ${item.name} to ${targetHero.name}'s player first.`);
      return;
    }

    const consumeRes = consumeForController(ownerControllerId, item.id, 1);
    if (!consumeRes.consumed) return;

    const dmgFormula = scenario.rules?.dmgPerLevelFormula ?? 'level * 2';
    const baseAtk = evalLevelFormula(dmgFormula, targetHero.level ?? 1, (targetHero.level ?? 1) * 2);
    const slot: GearSlot = item.type === 'weapon' ? 'weapon' : 'armor';
    const prevGear = equippedGear[targetHero.sourceId];

    const res = applyGearSlotChange(
      heroesRef.current,
      targetHero.sourceId,
      prevGear,
      slot,
      item,
      baseAtk
    );
    const nextEquippedGear = { ...equippedGear, [targetHero.sourceId]: res.nextGear };
    setEquippedGear(nextEquippedGear);
    heroesRef.current = res.heroes;
    setHeroes(res.heroes);

    let nextBags = consumeRes.nextBags;
    if (res.returnedItem) {
      nextBags = awardForController(ownerControllerId, 0, [{ item: res.returnedItem, quantity: 1 }]) ?? nextBags;
    }
    const statMsg =
      item.type === 'weapon' ? `+${item.atkBonus ?? 3} Atk` : `+${item.acBonus ?? 2} AC`;
    const msg = `Equipped ${item.name} (${statMsg}) on ${targetHero.name}!`;
    setBanner(msg);
    onLog({
      category: 'item_use',
      title: `Equipped ${item.name}`,
      details: [`${targetHero.name} equipped ${item.name} (${statMsg})`],
    });
    if (multiplayerRole === 'host') {
      broadcastWorldSnapshot({
        heroes: res.heroes,
        equippedGear: nextEquippedGear,
        playerInventories: nextBags?.inventories,
        playerGold: nextBags?.gold,
        banner: msg,
      });
    }
  };

  const unequipItemFromHero = (
    heroInstanceId: string,
    slot: GearSlot,
    ownerControllerId = localControllerId
  ) => {
    const targetHero = heroesRef.current.find((h) => h.instanceId === heroInstanceId);
    const actorInCombat =
      ownerControllerId === localControllerId
        ? inCombat
        : getInCombatControllerIds().has(ownerControllerId);
    if (actorInCombat || targetHero?.encounterId) {
      if (ownerControllerId === localControllerId) {
        setBanner('Cannot unequip equipment during combat!');
      }
      return;
    }
    if (multiplayerRole === 'peer') {
      if (targetHero && targetHero.controllerId !== localControllerId) {
        setBanner('You can only unequip gear from your own hero.');
        return;
      }
      if (p2pSession) {
        void p2pSession.sendIntent({
          type: 'CombatActionIntent',
          controllerId: localControllerId,
          encounterId: localEncounterId ?? '',
          actorInstanceId: heroInstanceId,
          action: { kind: 'unequip', slot, heroInstanceId },
        });
      }
      return;
    }
    if (!targetHero) return;
    if (
      multiplayerRole !== 'singleplayer' &&
      targetHero.controllerId &&
      targetHero.controllerId !== ownerControllerId
    ) {
      return;
    }
    const prevGear = equippedGear[targetHero.sourceId];
    if (!prevGear?.[slot]) return;

    const dmgFormula = scenario.rules?.dmgPerLevelFormula ?? 'level * 2';
    const baseAtk = evalLevelFormula(dmgFormula, targetHero.level ?? 1, (targetHero.level ?? 1) * 2);

    const res = applyGearSlotChange(
      heroesRef.current,
      targetHero.sourceId,
      prevGear,
      slot,
      null,
      baseAtk
    );
    if (!res.returnedItem) return;

    const nextEquippedGear = { ...equippedGear, [targetHero.sourceId]: res.nextGear };
    setEquippedGear(nextEquippedGear);
    heroesRef.current = res.heroes;
    setHeroes(res.heroes);
    const nextBags = awardForController(ownerControllerId, 0, [{ item: res.returnedItem, quantity: 1 }]);

    const msg = `Unequipped ${res.returnedItem.name} from ${targetHero.name}.`;
    setBanner(msg);
    onLog({
      category: 'item_use',
      title: `Unequipped ${res.returnedItem.name}`,
      details: [msg],
    });
    if (multiplayerRole === 'host') {
      broadcastWorldSnapshot({
        heroes: res.heroes,
        equippedGear: nextEquippedGear,
        playerInventories: nextBags?.inventories,
        playerGold: nextBags?.gold,
        banner: msg,
      });
    }
  };

  const learnScrollForHero = (
    awarded: AwardedItem,
    heroInstanceId: string,
    ownerControllerId = localControllerId
  ) => {
    const item = awarded.item;
    const sk = item.teachesSkill;
    if (!sk) return;
    const targetHero = heroesRef.current.find((h) => h.instanceId === heroInstanceId);
    const actorInCombat =
      ownerControllerId === localControllerId
        ? inCombat
        : getInCombatControllerIds().has(ownerControllerId);
    if (actorInCombat || targetHero?.encounterId) {
      if (ownerControllerId === localControllerId) {
        setBanner('Skill Scrolls can only be learned outside of combat!');
      }
      return;
    }
    if (multiplayerRole === 'peer') {
      if (p2pSession) {
        void p2pSession.sendIntent({
          type: 'BagActionIntent',
          controllerId: localControllerId,
          action: { kind: 'learn_scroll', itemId: item.id, heroInstanceId },
        });
      }
      return;
    }
    if (!targetHero) return;

    if (item.allowedHeroIds && item.allowedHeroIds.length > 0 && !item.allowedHeroIds.includes(targetHero.sourceId)) {
      setBanner(`${targetHero.name} cannot learn "${sk.name}" from ${item.name}.`);
      return;
    }
    const alreadyKnown = targetHero.skills.some(
      (s) => s.id === sk.id || s.name.toLowerCase() === sk.name.toLowerCase()
    );
    if (alreadyKnown) {
      setBanner(`${targetHero.name} already knows "${sk.name}"!`);
      return;
    }

    const consumeRes = consumeForController(ownerControllerId, item.id, 1);
    if (!consumeRes.consumed) return;

    const clonedSkill: Skill = JSON.parse(JSON.stringify(sk));
    const nextHeroes = heroesRef.current.map((c) =>
      c.sourceId === targetHero.sourceId
        ? { ...c, skills: [...c.skills, clonedSkill] }
        : c
    );
    heroesRef.current = nextHeroes;
    setHeroes(nextHeroes);

    const ht = ensureHeroTelemetry(runTelemetryRef.current, targetHero);
    ht.scrollsLearned += 1;
    const totalLearned = Object.values(runTelemetryRef.current.perHero).reduce(
      (s, h) => s + h.scrollsLearned,
      0
    );
    runTelemetryRef.current.scrollsDiscovered = Math.max(
      runTelemetryRef.current.scrollsDiscovered,
      totalLearned
    );

    audioEngine.playSound('sfx_magic', scenario.mediaPool ?? []);
    const msg = `${targetHero.name} learned "${sk.name}"!`;
    setBanner(msg);
    onLog({
      category: 'item_use',
      title: `Learned Skill: ${sk.name}`,
      details: [`${targetHero.name} used ${item.name} and learned "${sk.name}"!`],
    });
    if (multiplayerRole === 'host') {
      broadcastWorldSnapshot({
        heroes: nextHeroes,
        playerInventories: consumeRes.nextBags?.inventories,
        playerGold: consumeRes.nextBags?.gold,
        banner: msg,
      });
    }
  };

  const handleUseItem = (
    awarded: AwardedItem,
    explicitTargetId?: string,
    ownerControllerId = localControllerId
  ) => {
    const actorInCombat =
      ownerControllerId === localControllerId
        ? inCombat
        : getInCombatControllerIds().has(ownerControllerId);
    if (!isConsumableItem(awarded.item)) {
      if (ownerControllerId === localControllerId) {
        setBanner(
          actorInCombat
            ? 'Only consumable items can be used during combat!'
            : `${awarded.item.name} cannot be consumed directly.`
        );
      }
      return;
    }
    const blocks = awarded.item.useBlocks ?? [];

    const isDamageItem = blocks.some((b) => b.type === 'damage');
    const isAllScopeOnly =
      blocks.length > 0 &&
      blocks.every(
        (b) =>
          'scope' in b &&
          (b.scope === 'all_heroes' ||
            b.scope === 'all_monsters' ||
            b.scope === 'ran_hero' ||
            b.scope === 'ran_monster' ||
            b.scope === 'ran_all')
      );

    if (
      !explicitTargetId &&
      !isAllScopeOnly &&
      blocks.length > 0 &&
      ownerControllerId === localControllerId &&
      inCombat
    ) {
      const side = isDamageItem ? 'enemy' : 'ally';
      setPendingTargetAction({ kind: 'item', awarded, targetSide: side });
      setBanner(`Select ${side === 'enemy' ? 'an Monster' : 'an Ally'} target for ${awarded.item.name}...`);
      return;
    }

    if (ownerControllerId === localControllerId) {
      setPendingTargetAction(null);
    }
    if (multiplayerRole === 'peer') {
      if (!p2pSession) return;
      if (inCombat && localEncounterId && activeActor) {
        void p2pSession.sendIntent({
          type: 'CombatActionIntent',
          controllerId: localControllerId,
          encounterId: localEncounterId,
          actorInstanceId: activeActor.instanceId,
          action: {
            kind: 'item',
            itemId: awarded.item.id,
            targetInstanceId: explicitTargetId,
          },
        });
      } else if (!inCombat) {
        void p2pSession.sendIntent({
          type: 'BagActionIntent',
          controllerId: localControllerId,
          action: {
            kind: 'use_item',
            itemId: awarded.item.id,
            targetHeroInstanceId: explicitTargetId,
          },
        });
      }
      return;
    }

    if (blocks.length === 0) {
      const consumeRes = consumeForController(ownerControllerId, awarded.item.id, 1);
      if (!consumeRes.consumed) return;
      const msg = `Used ${awarded.item.name}.`;
      setBanner(msg);
      onLog({
        category: 'item_use',
        title: `Used ${awarded.item.name}`,
        details: [awarded.item.description || 'Item used.'],
      });
      if (multiplayerRole === 'host') {
        broadcastWorldSnapshot({
          playerInventories: consumeRes.nextBags?.inventories,
          playerGold: consumeRes.nextBags?.gold,
          banner: msg,
        });
      }
      return;
    }

    const useInLocalCombat = inCombat && ownerControllerId === localControllerId && combatants.length > 0;
    const ownerHero = heroesRef.current.find((h) => h.controllerId === ownerControllerId);
    const pool = useInLocalCombat ? combatants : heroesRef.current;
    const resolvedExplicit =
      explicitTargetId ??
      (!isAllScopeOnly && !useInLocalCombat
        ? (ownerHero?.instanceId ?? pool[0]?.instanceId)
        : undefined);
    const chosenUnit = resolvedExplicit ? pool.find((c) => c.instanceId === resolvedExplicit) : undefined;
    const actor =
      (!isDamageItem && chosenUnit) ||
      (useInLocalCombat && activeActor && activeActor.kind === 'hero' ? activeActor : undefined) ||
      ownerHero ||
      pool.find((c) => c.kind === 'hero' && c.currentHp > 0) ||
      pool[0];
    if (!actor) return;

    const ownerBag = getBagForController(ownerControllerId);
    const targetId = chosenUnit ? chosenUnit.instanceId : actor.instanceId;
    const res = executeEffectBlocks(blocks, actor.instanceId, targetId, pool, Math.random, globalVarsRef.current, ownerBag);
    const consumeRes = consumeForController(ownerControllerId, awarded.item.id, 1);
    if (!consumeRes.consumed) return;

    if (useInLocalCombat) spawnPopupsFromDiff(pool, res.updatedCombatants);
    const cc = consumeScriptResultTelemetry(
      res,
      actor.kind === 'hero' ? actor : undefined,
      res.updatedCombatants
    );
    let latestBags = consumeRes.nextBags;
    if (res.goldDelta !== 0) {
      latestBags = awardForController(ownerControllerId, res.goldDelta, []) ?? latestBags;
    }
    globalVarsRef.current = res.updatedGlobalVars;
    setGlobalVars(res.updatedGlobalVars);
    let nextHeroesList = res.updatedCombatants;
    if (useInLocalCombat) {
      setCombatants(res.updatedCombatants);
      const combatantHeroMap = new Map(
        res.updatedCombatants.filter((c) => c.kind === 'hero').map((c) => [c.instanceId, c])
      );
      nextHeroesList = heroesRef.current.map((h) => combatantHeroMap.get(h.instanceId) ?? h);
      heroesRef.current = nextHeroesList;
      setHeroes(nextHeroesList);
    } else {
      heroesRef.current = res.updatedCombatants;
      setHeroes(res.updatedCombatants);
    }
    const msg = `Used ${awarded.item.name} on ${chosenUnit?.name ?? actor.name}${res.logs[0] ? ` → ${res.logs[0]}` : ''}`;
    setBanner(msg);
    onLog({
      category: 'item_use',
      title: `${actor.name} used ${awarded.item.name}${chosenUnit && chosenUnit.instanceId !== actor.instanceId ? ` on ${chosenUnit.name}` : ''}`,
      details: res.logs,
    });
    if (cc) {
      triggerCampaignComplete(cc, { heroes: nextHeroesList });
      return;
    }
    if (multiplayerRole === 'host') {
      broadcastWorldSnapshot({
        heroes: nextHeroesList,
        globalVars: res.updatedGlobalVars,
        playerInventories: latestBags?.inventories,
        playerGold: latestBags?.gold,
        banner: msg,
      });
    }
  };

  const executeHostTransferItem = (
    fromControllerId: string,
    toControllerId: string,
    itemId: string,
    quantity: number
  ): { ok: boolean; reason?: string } => {
    const res = transferItemBetweenPlayers({
      state: playerBagsRef.current,
      fromControllerId,
      toControllerId,
      itemId,
      quantity,
      inCombatControllerIds: getInCombatControllerIds(),
    });
    if (!res.ok) return { ok: false, reason: res.reason };

    updatePlayerBags(res.state);
    const senderName = getDisplayNameForController(fromControllerId);
    const receiverName = getDisplayNameForController(toControllerId);
    onLog({
      category: 'loot_chest',
      title: `${senderName} sent ${res.transferred.quantity}x ${res.transferred.item.name} to ${receiverName}`,
      details: [`Transferred ${res.transferred.quantity}x ${res.transferred.item.name}`],
    });
    emitLootToast(
      buildLootToast({
        targetControllerId: toControllerId,
        sourceLabel: `From ${senderName}`,
        items: [res.transferred],
      })
    );
    broadcastWorldSnapshot({
      playerInventories: res.state.inventories,
      playerGold: res.state.gold,
    });
    return { ok: true };
  };

  const executeHostTransferGold = (
    fromControllerId: string,
    toControllerId: string,
    amount: number
  ): { ok: boolean; reason?: string } => {
    const res = transferGoldBetweenPlayers({
      state: playerBagsRef.current,
      fromControllerId,
      toControllerId,
      amount,
      inCombatControllerIds: getInCombatControllerIds(),
    });
    if (!res.ok) return { ok: false, reason: res.reason };

    updatePlayerBags(res.state);
    const senderName = getDisplayNameForController(fromControllerId);
    const receiverName = getDisplayNameForController(toControllerId);
    onLog({
      category: 'loot_chest',
      title: `${senderName} sent ${res.amount}g to ${receiverName}`,
      details: [`Transferred +${res.amount} Gold`],
    });
    emitLootToast(
      buildLootToast({
        targetControllerId: toControllerId,
        sourceLabel: `From ${senderName}`,
        gold: res.amount,
      })
    );
    broadcastWorldSnapshot({
      playerInventories: res.state.inventories,
      playerGold: res.state.gold,
    });
    return { ok: true };
  };

  const handleTransferItem = (toControllerId: string, itemId: string, quantity: number) => {
    if (multiplayerRole === 'singleplayer') return;
    if (inCombat) {
      setBanner('Cannot transfer items while you are in combat!');
      return;
    }
    if (multiplayerRole === 'peer') {
      void p2pSession?.sendIntent({
        type: 'BagActionIntent',
        controllerId: localControllerId,
        action: { kind: 'transfer_item', toControllerId, itemId, quantity },
      });
      return;
    }
    const res = executeHostTransferItem(localControllerId, toControllerId, itemId, quantity);
    if (!res.ok && res.reason) {
      setBanner(res.reason);
    }
  };

  const handleTransferGold = (toControllerId: string, amount: number) => {
    if (multiplayerRole === 'singleplayer') return;
    if (inCombat) {
      setBanner('Cannot transfer Gold while you are in combat!');
      return;
    }
    if (multiplayerRole === 'peer') {
      void p2pSession?.sendIntent({
        type: 'BagActionIntent',
        controllerId: localControllerId,
        action: { kind: 'transfer_gold', toControllerId, amount },
      });
      return;
    }
    const res = executeHostTransferGold(localControllerId, toControllerId, amount);
    if (!res.ok && res.reason) {
      setBanner(res.reason);
    }
  };

  const openSpecificChest = (
    chestId: string,
    bypassLock = false,
    actingControllerId = localControllerId,
    onReject?: (reason: string) => void
  ) => {
    const chest = liveChests.find((c) => c.id === chestId);
    if (!chest || openedChestIdsRef.current.includes(chest.id)) return;
    if (chest.locked && !bypassLock) {
      const dc = chest.lockDc ?? 12;
      const roll = rollDice(20, 1, 0, 'normal', dc);
      onLog({
        category: 'dice_luck',
        title: `Lockpick Luck Check: ${chest.name}`,
        details: [`Rolled d20: ${roll.total} vs DC ${dc} -> ${roll.success ? 'UNLOCKED!' : 'FAILED'}`],
      });
      if (!roll.success) {
        const failMsg = `Lockpick roll ${roll.total} failed (needed DC ${dc}). Try again or force open!`;
        if (onReject) {
          onReject(failMsg);
        } else {
          setBanner(failMsg);
        }
        return;
      }
    }

    const res = openChest(chest);
    const nextOpened = [...openedChestIdsRef.current, chest.id];
    openedChestIdsRef.current = nextOpened;
    setOpenedChestIds(nextOpened);
    const nextBags = awardForController(actingControllerId, res.gold, res.items);
    runTelemetryRef.current.chestsOpened = Math.max(
      runTelemetryRef.current.chestsOpened + 1,
      nextOpened.length
    );
    for (const it of res.items) {
      if (it.item.type === 'scroll') {
        runTelemetryRef.current.scrollsDiscovered += it.quantity;
      }
    }
    audioEngine.playSound('sfx_coin', scenario.mediaPool ?? []);
    emitLootToast(
      buildLootToast({
        targetControllerId: actingControllerId,
        sourceLabel: chest.name,
        gold: res.gold,
        items: res.items,
      })
    );
    const itemLines =
      res.items.length > 0
        ? res.items.map((it) => `+${it.quantity}x ${it.item.name}`)
        : ['No items dropped.'];
    onLog({
      category: 'loot_chest',
      title: `Looted ${chest.name}`,
      details: [`+${res.gold} Gold`, ...itemLines],
    });
    if (multiplayerRole === 'host') {
      broadcastWorldSnapshot({
        openedChestIds: nextOpened,
        playerInventories: nextBags?.inventories,
        playerGold: nextBags?.gold,
      });
    }
  };

  const switchMapArea = (targetMapId: string, entryX?: number, entryY?: number) => {
    const targetMap = maps.find((m) => m.id === targetMapId);
    if (!targetMap) return;
    setCurrentMapId(targetMap.id);
    const heroPlc = targetMap.placements.find((p) => p.kind === 'hero');
    const nextPos = {
      x: entryX ?? heroPlc?.x ?? 1,
      y: entryY ?? heroPlc?.y ?? Math.floor(targetMap.height / 2),
    };
    setPartyPos(nextPos);
    partyPosRef.current = nextPos;
    const nextHeroWorlds = { ...heroWorldsRef.current };
    for (const [hid, hw] of Object.entries(nextHeroWorlds)) {
      if (
        (multiplayerRole === 'singleplayer' && hw.controllerId === 'local') ||
        hid === localHeroId
      ) {
        nextHeroWorlds[hid] = {
          ...hw,
          mapId: targetMap.id,
          x: nextPos.x,
          y: nextPos.y,
        };
      }
    }
    heroWorldsRef.current = nextHeroWorlds;
    setHeroWorlds(nextHeroWorlds);
    setBanner(`Entered area: ${targetMap.name}`);
    onLog({
      category: 'system',
      title: `Entered Map Area: ${targetMap.name}`,
      details: [`Moved to ${targetMap.name}.`],
    });
  };

  const isDoorOpen = (door: MapPlacement): boolean => {
    if (unlockedDoorIds.includes(door.id)) return true;
    const cond = door.doorCondition;
    if (!cond) return true;
    switch (cond.kind) {
      case 'has_item': {
        if (cond.consumeKey) return false;
        const qty = activeInventory
          .filter((e) => e.item.name.toLowerCase() === cond.itemName.toLowerCase())
          .reduce((s, e) => s + e.quantity, 0);
        return qty >= (cond.minQty ?? 1);
      }
      case 'enemy_defeated':
        return defeatedPlacementIds.includes(cond.placementId);
      case 'event_resolved':
        return resolvedEventIds.includes(cond.placementId);
      case 'global_var': {
        const entry = globalVars[cond.varName];
        const actual = entry
          ? entry.mode === 'dict'
            ? cond.field
              ? entry.dict?.[cond.field] ?? 0
              : Object.values(entry.dict ?? {})[0] ?? 0
            : entry.value
          : 0;
        switch (cond.op) {
          case '>=': return actual >= cond.value;
          case '>': return actual > cond.value;
          case '<=': return actual <= cond.value;
          case '<': return actual < cond.value;
          case '==': return actual === cond.value;
        }
      }
    }
  };

  const resolveDirectionalEncounter = (
    placement: MapPlacement,
    enemyName: string,
    enemyIds: string[],
    isAmbushable: boolean,
    prevPos: { x: number; y: number },
    encDir: 'player_behind' | 'enemy_behind' | 'front'
  ) => {
    if (inCombat || isDefeat || rollOverlay || ambushPrompt || combatTransition) return;
    if (!isAmbushable) {
      // Guardian: show Engage & Fight / I'm not ready (Step Back)
      setAmbushPrompt({
        placement,
        enemyName,
        enemyIds,
        isAmbushable: false,
        prevPos,
        encounterDirection: encDir,
      });
      return;
    }

    if (isBossEnemyIds(enemyIds)) {
      setBanner(`Encountered ${enemyName}!`);
      launchCombatWithTransition(enemyIds, enemyName, 'none', placement.id, false);
      return;
    }

    if (encDir === 'player_behind') {
      setBanner(`⚔️ AMBUSH!! Approached ${enemyName} from behind — All Heroes First!`);
      launchCombatWithTransition(enemyIds, `${enemyName} (AMBUSH!)`, 'hero', placement.id, true);
      return;
    }

    // Non-boss enemy struck/caught us -> DANGER!! (Enemies act first)
    setBanner(`⚠️ ${enemyName} caught you! DANGER!! — Enemies act first!`);
    launchCombatWithTransition(enemyIds, `${enemyName} (DANGER!)`, 'enemy', placement.id, true);
  };

  const isCustomTerrainPassable = (ct: CustomTerrainDef): boolean => {
    if (ct.passable) return true;
    if (!ct.passableCondition) return false;
    const dummyActor = livingHeroes[0] ?? heroes[0];
    if (!dummyActor) return false;
    const dummyLogs: string[] = [];
    return evaluateCondition(ct.passableCondition, dummyActor, undefined, globalVars, activeInventory, dummyLogs, Math.random);
  };

  const isEventOrDecoGone = (p: MapPlacement): boolean => {
    if (!resolvedEventIds.includes(p.id)) return false;
    if (p.kind === 'event') return !p.persistAfterResolve;
    if (p.kind === 'decoration' && p.interactable) return p.persistAfterResolve === false;
    return false;
  };

  const canStandAt = (px: number, py: number, map: NonNullable<typeof activeMap>, radius = 0.33): boolean => {
    const cx = px + 0.5;
    const cy = py + 0.5;
    const minTx = Math.floor(cx - radius);
    const maxTx = Math.floor(cx + radius);
    const minTy = Math.floor(cy - radius);
    const maxTy = Math.floor(cy + radius);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (tx < 0 || tx >= map.width || ty < 0 || ty >= map.height) return false;
        const door = map.placements.find((p) => p.x === tx && p.y === ty && p.kind === 'door');
        if (door) {
          if (!isDoorOpen(door)) return false;
          continue; // Open door overrides underlying wall/door tile
        }
        const tile = map.tiles[ty * map.width + tx];
        if (tile === 'wall' || tile === 'water') return false;
        const ct = liveCustomTerrains.find((c) => c.id === tile);
        if (ct && !isCustomTerrainPassable(ct)) return false;
        const solidDeco = map.placements.find(
          (p) =>
            p.x === tx &&
            p.y === ty &&
            p.kind === 'decoration' &&
            !isEventOrDecoGone(p) &&
            p.passable === false
        );
        if (solidDeco) return false;
      }
    }
    return true;
  };

  const triggerCustomTerrainTouch = (ct: CustomTerrainDef) => {
    if (ct.onTouchSoundId) {
      audioEngine.playSound(ct.onTouchSoundId, scenario.mediaPool ?? []);
    }
    if ((ct.damageOnTouch ?? 0) > 0) {
      const dmg = ct.damageOnTouch ?? 0;
      const targetHero = heroesRef.current.find((c) => c.kind === 'hero' && c.currentHp > 0);
      if (targetHero) {
        recordDirectHeroDamage(runTelemetryRef.current, targetHero, Math.min(targetHero.currentHp, dmg), 0);
      }
      const hitFirst = (list: CombatantState[]) => {
        let applied = false;
        return list.map((c) => {
          if (!applied && c.kind === 'hero' && c.currentHp > 0) {
            applied = true;
            return { ...c, currentHp: Math.max(0, c.currentHp - dmg) };
          }
          return c;
        });
      };
      setHeroes(hitFirst);
      if (combatants.length > 0) setCombatants(hitFirst);
      setBanner(`${ct.name} dealt ${dmg} damage!`);
    }
    if (ct.onTouchBlocks && ct.onTouchBlocks.length > 0) {
      const actor = livingHeroes[0] ?? heroes[0];
      if (actor) {
        const res = executeEffectBlocks(
          ct.onTouchBlocks,
          actor.instanceId,
          actor.instanceId,
          heroes,
          Math.random,
          globalVars,
          getBagForController(localControllerId)
        );
        playScriptSounds(res.soundTriggers);
        const cc = consumeScriptResultTelemetry(res, actor, res.updatedCombatants);
        setHeroes(res.updatedCombatants);
        setGlobalVars(res.updatedGlobalVars);
        if (res.goldDelta !== 0) awardForController(localControllerId, res.goldDelta, []);
        if (res.logs.length > 0) setBanner(`${ct.name}: ${res.logs[0]}`);
        if (cc) {
          triggerCampaignComplete(cc, { heroes: res.updatedCombatants });
        }
      }
    }
  };

  const triggerTrapAtTile = (tx: number, ty: number) => {
    const roll = rollDice(20, 1, 0, 'normal', 12);
    if (roll.success) {
      setBanner(`Trap at (${tx},${ty}) — Luck Roll ${roll.total} (DC 12) dodged it!`);
      onLog({
        category: 'dice_luck',
        title: `Trap Dodge (d20 vs DC 12)`,
        details: [`Rolled ${roll.total} -> DODGED!`],
      });
    } else {
      const dmg = randomInt(3, 5);
      const targetHero = heroesRef.current.find((c) => c.kind === 'hero' && c.currentHp > 0);
      if (targetHero) {
        recordDirectHeroDamage(runTelemetryRef.current, targetHero, Math.min(targetHero.currentHp, dmg), 0);
      }
      setBanner(`Trap hit at (${tx},${ty})! Luck Roll ${roll.total} failed — Party takes ${dmg} damage.`);
      const hitFirst = (list: CombatantState[]) => {
        let applied = false;
        return list.map((c) => {
          if (!applied && c.kind === 'hero' && c.currentHp > 0) {
            applied = true;
            return { ...c, currentHp: Math.max(0, c.currentHp - dmg) };
          }
          return c;
        });
      };
      setHeroes(hitFirst);
      if (combatants.length > 0) setCombatants(hitFirst);
      onLog({
        category: 'dice_luck',
        title: `Trap Triggered!`,
        details: [`Rolled ${roll.total} vs DC 12 -> FAIL, took ${dmg} damage.`],
      });
    }
  };

  const handleNpcDialogueAction = (
    actingControllerId: string,
    actingHeroId: string,
    action: Extract<PeerIntent, { type: 'NpcDialogueIntent' }>['action'],
    onReject?: (reason: string) => void
  ) => {
    const actorHero =
      heroesRef.current.find((h) => h.instanceId === actingHeroId) ??
      heroesRef.current.find((h) => h.controllerId === actingControllerId) ??
      heroesRef.current[0];
    const resolvedHeroId = actorHero?.instanceId ?? actingHeroId;
    const hw = heroWorldsRef.current[resolvedHeroId];
    const heroPos =
      hw && (multiplayerRole !== 'singleplayer' || actingControllerId !== localControllerId)
        ? { mapId: hw.mapId, x: hw.x, y: hw.y }
        : { mapId: activeMapRef.current?.id ?? currentMapId, x: partyPosRef.current.x, y: partyPosRef.current.y };

    const latest = latestWorldSnapshotDataRef.current;
    const defeatedEnemyList: string[] = [];
    const defeatedSet = new Set(latest.defeatedPlacementIds);
    for (const m of latest.liveMaps) {
      for (const pl of m.placements) {
        if (!defeatedSet.has(pl.id)) continue;
        if (pl.enemyIds && pl.enemyIds.length > 0) defeatedEnemyList.push(...pl.enemyIds);
        else if (pl.refId) defeatedEnemyList.push(pl.refId);
      }
    }
    const prevBag = getBagForController(actingControllerId);
    const evalCtx: WorldEvaluationContext = {
      globalVars: globalVarsRef.current,
      defeatedPlacementIds: latest.defeatedPlacementIds,
      defeatedEnemyIds: defeatedEnemyList,
      resolvedEventIds: latest.resolvedEventIds,
      openedChestIds: latest.openedChestIds,
      inventory: prevBag,
      actor: actorHero,
      npcStates: npcStatesRef.current,
    };

    if (action.kind === 'close') {
      const session = activeDialoguesRef.current[action.sessionId];
      if (!session) return;
      if (!canControllerOperateDialogue(session, actingControllerId)) {
        onReject?.('Only the dialogue initiator can close this conversation');
        return;
      }
      const nextSessions = { ...activeDialoguesRef.current };
      delete nextSessions[action.sessionId];
      activeDialoguesRef.current = nextSessions;
      setActiveDialogues(nextSessions);
      if (multiplayerRole === 'host') {
        broadcastWorldSnapshot({ activeDialogues: nextSessions });
      }
      return;
    }

    const commitStep = (
      stepRes: ReturnType<typeof stepDialogueGraph>,
      npcName: string,
      nextSessions: Record<string, ActiveNpcDialogueSession>
    ) => {
      npcStatesRef.current = stepRes.npcStates;
      setNpcStates(stepRes.npcStates);
      activeDialoguesRef.current = nextSessions;
      setActiveDialogues(nextSessions);
      playScriptSounds(stepRes.soundTriggers);
      triggerNpcParticleBursts(stepRes.particleBursts);

      globalVarsRef.current = stepRes.updatedGlobalVars;
      setGlobalVars(stepRes.updatedGlobalVars);

      const updatedHeroMap = new Map(
        stepRes.updatedCombatants
          .filter((c) => c.kind === 'hero')
          .map((c) => [c.instanceId, c])
      );
      const nextHeroesList = heroesRef.current.map((h) => updatedHeroMap.get(h.instanceId) ?? h);
      heroesRef.current = nextHeroesList;
      setHeroes(nextHeroesList);

      // Sync bag items & Gold delta
      const prevQtyById = new Map<string, number>();
      for (const e of prevBag) {
        prevQtyById.set(e.item.id, (prevQtyById.get(e.item.id) ?? 0) + e.quantity);
      }
      const nextQtyById = new Map<string, number>();
      for (const e of stepRes.updatedInventory) {
        nextQtyById.set(e.item.id, (nextQtyById.get(e.item.id) ?? 0) + e.quantity);
      }
      const addedItems: AwardedItem[] = [];
      for (const e of stepRes.updatedInventory) {
        const prevQ = prevQtyById.get(e.item.id) ?? 0;
        if (e.quantity > prevQ) {
          addedItems.push({ item: e.item, quantity: e.quantity - prevQ });
        }
      }
      let nextBagsState: PlayerBagsState | null = null;
      if (multiplayerRole === 'singleplayer') {
        if (addedItems.length > 0 || stepRes.goldDelta !== 0) {
          onAwardLoot(stepRes.goldDelta, addedItems);
        }
        for (const e of prevBag) {
          const nextQ = nextQtyById.get(e.item.id) ?? 0;
          if (nextQ < e.quantity) {
            for (let k = 0; k < e.quantity - nextQ; k++) {
              onConsumeItem(e.item.id);
            }
          }
        }
      } else {
        const nextInventories = {
          ...playerBagsRef.current.inventories,
          [actingControllerId]: stepRes.updatedInventory,
        };
        const curGold = playerBagsRef.current.gold[actingControllerId] ?? 0;
        const nextGoldMap = {
          ...playerBagsRef.current.gold,
          [actingControllerId]: Math.max(0, curGold + stepRes.goldDelta),
        };
        nextBagsState = { inventories: nextInventories, gold: nextGoldMap };
        updatePlayerBags(nextBagsState);
      }
      if (addedItems.length > 0 || stepRes.goldDelta > 0) {
        emitLootToast(
          buildLootToast({
            targetControllerId: actingControllerId,
            sourceLabel: npcName,
            gold: stepRes.goldDelta > 0 ? stepRes.goldDelta : undefined,
            items: addedItems,
          })
        );
      }

      let nextDoors = latest.unlockedDoorIds;
      if (stepRes.unlockedDoorIds.length > 0) {
        const doorSet = new Set(latest.unlockedDoorIds);
        let changed = false;
        for (const did of stepRes.unlockedDoorIds) {
          if (!doorSet.has(did)) {
            doorSet.add(did);
            changed = true;
          }
        }
        if (changed) {
          nextDoors = Array.from(doorSet);
          setUnlockedDoorIds(nextDoors);
        }
      }

      if (stepRes.logs.length > 0) {
        onLog({
          category: 'system',
          title: `Dialogue: ${npcName}`,
          details: stepRes.logs,
        });
      }

      if (multiplayerRole === 'host') {
        broadcastWorldSnapshot({
          npcStates: stepRes.npcStates,
          activeDialogues: nextSessions,
          globalVars: stepRes.updatedGlobalVars,
          heroes: nextHeroesList,
          unlockedDoorIds: nextDoors,
          playerInventories: nextBagsState?.inventories,
          playerGold: nextBagsState?.gold,
        });
      }

      if (stepRes.campaignComplete) {
        triggerCampaignComplete(stepRes.campaignComplete, { heroes: nextHeroesList });
      } else if (stepRes.triggerEnemyIds.length > 0) {
        if (multiplayerRole === 'singleplayer' || actingControllerId === localControllerId) {
          launchCombatWithTransition(
            stepRes.triggerEnemyIds,
            stepRes.combatReason || npcName,
            'none',
            undefined,
            false
          );
        } else {
          startCombatWithEnemyIds(
            stepRes.triggerEnemyIds,
            stepRes.combatReason || npcName,
            'none',
            undefined,
            undefined,
            nextHeroesList,
            resolvedHeroId,
            { x: Math.round(heroPos.x), y: Math.round(heroPos.y) }
          );
        }
      }
    };

    if (action.kind === 'start') {
      const npc = scenarioNpcs.find((n) => n.id === action.npcId);
      if (!npc) {
        onReject?.('NPC not found');
        return;
      }
      const eff = resolveEffectiveNpcState(npc, npcStatesRef.current[npc.id], evalCtx);
      if (!eff.visible) {
        onReject?.(`${npc.name} is not currently present`);
        return;
      }
      const radius = npc.proximityRadius ?? DEFAULT_NPC_PROXIMITY_RADIUS;
      if (!isHeroWithinNpcProximity(heroPos, { mapId: eff.mapId, x: eff.x, y: eff.y }, radius)) {
        onReject?.(`Move closer to talk to ${npc.name}`);
        return;
      }
      const busyByOther = Object.values(activeDialoguesRef.current).find(
        (s) => s.npcId === npc.id && s.initiatorControllerId !== actingControllerId
      );
      if (busyByOther) {
        onReject?.(`${busyByOther.initiatorHeroName} is currently speaking with ${npc.name}`);
        return;
      }
      const dlgId = eff.activeDialogueId;
      const tree = dlgId ? scenario.dialogues?.[dlgId] : undefined;
      if (!tree) {
        onReject?.(`${npc.name} has nothing to say right now.`);
        return;
      }

      const prevRuntime = npcStatesRef.current[npc.id] ?? {
        npcId: npc.id,
        mapId: eff.mapId,
        x: eff.x,
        y: eff.y,
        visible: eff.visible,
        activeDialogueId: dlgId,
        talkedTo: false,
        flags: {},
      };
      const updatedNpcStates: Record<string, NpcRuntimeState> = {
        ...npcStatesRef.current,
        [npc.id]: { ...prevRuntime, talkedTo: true },
      };

      const entryNode = eff.activeEntryNodeId || tree.entryNodeId;
      const newSession: ActiveNpcDialogueSession = {
        sessionId: `dlg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        npcId: npc.id,
        dialogueId: tree.id,
        currentNodeId: entryNode,
        initiatorControllerId: actingControllerId,
        initiatorHeroId: resolvedHeroId,
        initiatorHeroName: actorHero?.name ?? 'Hero',
        mapId: eff.mapId,
        npcX: eff.x,
        npcY: eff.y,
        proximityRadius: radius,
        startedAt: Date.now(),
        updatedAt: Date.now(),
      };

      const stepRes = stepDialogueGraph({
        scenario,
        tree,
        startNodeId: entryNode,
        session: newSession,
        npcStates: updatedNpcStates,
        evalCtx,
        combatants: heroesRef.current,
      });

      const nextSessions = { ...activeDialoguesRef.current };
      if (!stepRes.ended && stepRes.session) {
        nextSessions[stepRes.session.sessionId] = stepRes.session;
      }
      commitStep(stepRes, npc.name, nextSessions);
      return;
    }

    const session = activeDialoguesRef.current[action.sessionId];
    if (!session) return;
    if (!canControllerOperateDialogue(session, actingControllerId)) {
      onReject?.('Only the dialogue initiator can control this conversation');
      return;
    }
    const tree = scenario.dialogues?.[session.dialogueId];
    const npc = scenarioNpcs.find((n) => n.id === session.npcId);
    const npcName = npc?.name ?? 'NPC';
    if (!tree) {
      const nextSessions = { ...activeDialoguesRef.current };
      delete nextSessions[session.sessionId];
      activeDialoguesRef.current = nextSessions;
      setActiveDialogues(nextSessions);
      if (multiplayerRole === 'host') broadcastWorldSnapshot({ activeDialogues: nextSessions });
      return;
    }
    const curNode = tree.nodes.find((n) => n.id === session.currentNodeId);
    if (!curNode) {
      const nextSessions = { ...activeDialoguesRef.current };
      delete nextSessions[session.sessionId];
      activeDialoguesRef.current = nextSessions;
      setActiveDialogues(nextSessions);
      if (multiplayerRole === 'host') broadcastWorldSnapshot({ activeDialogues: nextSessions });
      return;
    }

    let nextTargetNodeId: string | null | undefined = null;
    if (action.kind === 'advance') {
      if (curNode.kind !== 'line') return;
      nextTargetNodeId = curNode.nextNodeId;
    } else if (action.kind === 'choose') {
      if (curNode.kind !== 'choice') return;
      const choice = curNode.choices?.find((c) => c.id === action.choiceId);
      if (!choice) {
        onReject?.('Dialogue choice not found');
        return;
      }
      const avail = evaluateDialogueChoiceAvailability(choice, evalCtx);
      if (!avail.visible || avail.locked) {
        onReject?.(avail.reason || 'That option is locked');
        return;
      }
      nextTargetNodeId = choice.nextNodeId;
    }

    const stepRes = stepDialogueGraph({
      scenario,
      tree,
      startNodeId: nextTargetNodeId,
      session,
      npcStates: npcStatesRef.current,
      evalCtx,
      combatants: heroesRef.current,
    });

    const nextSessions = { ...activeDialoguesRef.current };
    if (stepRes.ended || !stepRes.session) {
      delete nextSessions[session.sessionId];
    } else {
      nextSessions[session.sessionId] = stepRes.session;
    }
    commitStep(stepRes, npcName, nextSessions);
  };

  const handleNpcInteract = (npcId: string) => {
    if (inCombat) return;
    if (multiplayerRole === 'peer') {
      if (!p2pSession) return;
      void p2pSession.sendIntent(
        buildNpcDialogueIntent(localControllerId, localHeroId, { kind: 'start', npcId })
      );
      return;
    }
    handleNpcDialogueAction(localControllerId, localHeroId, { kind: 'start', npcId }, setBanner);
  };

  const getNearbyInteractable = (
    px: number,
    py: number,
    map: typeof activeMap
  ): { placement: MapPlacement; actionLabel: string } | null => {
    if (!map) return null;
    let best: { placement: MapPlacement; actionLabel: string; dist: number } | null = null;
    for (const p of map.placements) {
      if (p.kind === 'chest' && !openedChestIds.includes(p.refId)) {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d <= 1.25 && (!best || d < best.dist)) best = { placement: p, actionLabel: 'Open Chest', dist: d };
      } else if (p.kind === 'shop') {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d <= 1.25 && (!best || d < best.dist)) best = { placement: p, actionLabel: p.label || 'Shop', dist: d };
      } else if (p.kind === 'savepoint') {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d <= 1.25 && (!best || d < best.dist)) best = { placement: p, actionLabel: p.label || 'Save (.vsp)', dist: d };
      } else if (p.kind === 'event' && !isEventOrDecoGone(p)) {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d <= 1.25 && (!best || d < best.dist)) best = { placement: p, actionLabel: p.label || 'Inspect', dist: d };
      } else if (p.kind === 'decoration' && p.interactable && !isEventOrDecoGone(p)) {
        const d = Math.hypot(p.x - px, p.y - py);
        const defName = DECORATION_BY_ID[p.decorationId ?? p.refId]?.name;
        if (d <= 1.25 && (!best || d < best.dist)) {
          best = { placement: p, actionLabel: p.label || defName || 'Inspect', dist: d };
        }
      } else if (p.kind === 'portal') {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d <= 1.15 && (!best || d < best.dist)) best = { placement: p, actionLabel: p.label || 'Enter Portal', dist: d };
      } else if (p.kind === 'door' && !isDoorOpen(p)) {
        const d = Math.hypot(p.x - px, p.y - py);
        if (d <= 1.35 && (!best || d < best.dist)) best = { placement: p, actionLabel: 'Unlock Door', dist: d };
      }
    }
    for (const fi of floorItems) {
      if (fi.mapId !== map.id) continue;
      const d = Math.hypot(fi.x - px, fi.y - py);
      if (d <= 1.25 && (!best || d < best.dist)) {
        best = {
          placement: {
            id: fi.id,
            kind: 'chest',
            refId: `__floor__${fi.id}`,
            x: fi.x,
            y: fi.y,
            label: fi.item.name,
          },
          actionLabel: `Pick up ${fi.item.name}`,
          dist: d,
        };
      }
    }
    for (const { npc, effective } of effectiveNpcList) {
      if (!effective.visible || effective.mapId !== map.id || !effective.activeDialogueId) continue;
      const radius = npc.proximityRadius ?? DEFAULT_NPC_PROXIMITY_RADIUS;
      const d = Math.hypot(effective.x - px, effective.y - py);
      if (d <= radius + 0.05 && (!best || d < best.dist)) {
        best = {
          placement: {
            id: `npc_plc_${npc.id}`,
            kind: 'npc',
            refId: npc.id,
            npcId: npc.id,
            x: effective.x,
            y: effective.y,
            label: npc.name,
          },
          actionLabel: `Talk to ${npc.name}`,
          dist: d,
        };
      }
    }
    return best ? { placement: best.placement, actionLabel: best.actionLabel } : null;
  };

  const nearbyInteractable = getNearbyInteractable(partyPos.x, partyPos.y, activeMap);

  const runPlacementInteractBlocks = (
    p: MapPlacement,
    resolvedIdsOverride?: string[],
    actingControllerId = localControllerId
  ) => {
    if (!p.onInteractBlocks || p.onInteractBlocks.length === 0) return;
    const actor =
      heroesRef.current.find((c) => c.controllerId === actingControllerId) ??
      livingHeroes[0] ??
      heroes[0];
    if (!actor) return;
    const res = executeEffectBlocks(
      p.onInteractBlocks,
      actor.instanceId,
      actor.instanceId,
      heroes,
      Math.random,
      globalVars,
      getBagForController(actingControllerId)
    );
    playScriptSounds(res.soundTriggers);
    const updatedHeroes = res.updatedCombatants.filter((c) => c.kind === 'hero');
    const cc = consumeScriptResultTelemetry(res, actor, updatedHeroes);
    heroesRef.current = updatedHeroes;
    setHeroes(updatedHeroes);
    globalVarsRef.current = res.updatedGlobalVars;
    setGlobalVars(res.updatedGlobalVars);
    if (res.goldDelta !== 0) awardForController(actingControllerId, res.goldDelta, []);
    if (res.logs.length > 0) {
      setBanner(res.logs[0]);
      onLog({
        category: 'auto_skill',
        title: `${p.eventTitle ?? p.label ?? DECORATION_BY_ID[p.decorationId ?? p.refId]?.name ?? 'Interact'}`,
        details: res.logs,
      });
    }
    if (cc) {
      triggerCampaignComplete(cc, {
        heroes: updatedHeroes,
        resolvedEventIds: resolvedIdsOverride,
      });
    } else if (multiplayerRole === 'host' && res.npcActions && res.npcActions.length > 0) {
      broadcastWorldSnapshot({
        npcStates: npcStatesRef.current,
        globalVars: res.updatedGlobalVars,
        heroes: updatedHeroes,
        resolvedEventIds: resolvedIdsOverride,
      });
    }
  };

  const pickupFloorItem = (flId: string, actingControllerId = localControllerId) => {
    const fi = floorItemsRef.current.find((f) => f.id === flId);
    if (!fi) return;
    const nextFloorItems = floorItemsRef.current.filter((f) => f.id !== flId);
    floorItemsRef.current = nextFloorItems;
    setFloorItems(nextFloorItems);
    const pickedAward: AwardedItem = { item: fi.item, quantity: fi.quantity };
    const nextBags = awardForController(actingControllerId, 0, [pickedAward]);
    if (fi.item.type === 'scroll') {
      runTelemetryRef.current.scrollsDiscovered += fi.quantity;
    }
    audioEngine.playSound('sfx_coin', scenario.mediaPool ?? []);
    emitLootToast(
      buildLootToast({
        targetControllerId: actingControllerId,
        sourceLabel: 'Picked Up',
        items: [pickedAward],
      })
    );
    onLog({
      category: 'loot_chest',
      title: `Picked up ${fi.item.name}`,
      details: [`Recovered ${fi.quantity}x ${fi.item.name} from (${fi.x}, ${fi.y})`],
    });
    if (multiplayerRole === 'host') {
      broadcastWorldSnapshot({
        floorItems: nextFloorItems,
        playerInventories: nextBags?.inventories,
        playerGold: nextBags?.gold,
      });
    }
  };

  const interactWith = (
    p: MapPlacement,
    actingControllerId = localControllerId,
    onReject?: (reason: string) => void
  ) => {
    if (p.kind === 'npc') {
      handleNpcInteract(p.npcId || p.refId);
      return;
    }
    if (multiplayerRole === 'peer') {
      if (!p2pSession) return;
      if (p.kind === 'shop') {
        openShop(p);
        return;
      }
      if (p.kind === 'event' && !isEventOrDecoGone(p)) {
        setActiveEvent(p);
        return;
      }
      if (p.kind === 'decoration' && p.interactable && !isEventOrDecoGone(p)) {
        const hasModalContent =
          Boolean(p.eventNarrative?.trim()) || (p.eventChoices && p.eventChoices.length > 0);
        if (hasModalContent) {
          setActiveEvent(p);
        } else {
          void p2pSession.sendIntent({
            type: 'FreeRoamInteractIntent',
            controllerId: localControllerId,
            heroId: localHeroId,
            interactKind: 'event_trigger',
            placementId: p.id,
          });
        }
        return;
      }
      if (p.kind === 'savepoint') {
        setActiveSavepoint(p);
        return;
      }
      if (p.refId.startsWith('__floor__')) {
        void p2pSession.sendIntent({
          type: 'FreeRoamInteractIntent',
          controllerId: localControllerId,
          heroId: localHeroId,
          interactKind: 'floor_item',
          placementId: p.refId.replace('__floor__', ''),
        });
        return;
      }
      const interactKind =
        p.kind === 'chest'
          ? 'chest'
          : p.kind === 'door'
          ? 'door'
          : p.kind === 'portal'
          ? 'portal'
          : 'chest';
      void p2pSession.sendIntent({
        type: 'FreeRoamInteractIntent',
        controllerId: localControllerId,
        heroId: localHeroId,
        interactKind,
        placementId: p.id,
      });
      return;
    }
    if (p.refId.startsWith('__floor__')) {
      const flId = p.refId.replace('__floor__', '');
      pickupFloorItem(flId, actingControllerId);
      return;
    }
    if (p.kind === 'chest' && !openedChestIds.includes(p.refId)) {
      openSpecificChest(p.refId, false, actingControllerId, onReject);
    } else if (p.kind === 'shop') {
      openShop(p);
    } else if (p.kind === 'savepoint') {
      setActiveSavepoint(p);
    } else if (p.kind === 'event' && !isEventOrDecoGone(p)) {
      setActiveEvent(p);
    } else if (p.kind === 'decoration' && p.interactable && !isEventOrDecoGone(p)) {
      const hasModalContent =
        Boolean(p.eventNarrative?.trim()) || (p.eventChoices && p.eventChoices.length > 0);
      if (hasModalContent) {
        setActiveEvent(p);
      } else {
        const nextResolved = resolvedEventIds.includes(p.id)
          ? resolvedEventIds
          : [...resolvedEventIds, p.id];
        setResolvedEventIds(nextResolved);
        runPlacementInteractBlocks(p, nextResolved, actingControllerId);
      }
    } else if (p.kind === 'portal') {
      switchMapArea(p.refId, p.targetX, p.targetY);
    } else if (p.kind === 'door' && !isDoorOpen(p)) {
      const cond = p.doorCondition;
      if (cond?.kind === 'has_item') {
        const needed = cond.minQty ?? 1;
        const actorBag = getBagForController(actingControllerId);
        const matching = actorBag.filter((e) => e.item.name.toLowerCase() === cond.itemName.toLowerCase());
        const totalQty = matching.reduce((s, e) => s + e.quantity, 0);
        if (totalQty >= needed) {
          let latestBags: PlayerBagsState | null = multiplayerRole === 'host' ? playerBagsRef.current : null;
          if (cond.consumeKey) {
            for (let i = 0; i < needed; i++) {
              const curBag = getBagForController(actingControllerId);
              const first = curBag.find((e) => e.item.name.toLowerCase() === cond.itemName.toLowerCase());
              if (first) {
                const cRes = consumeForController(actingControllerId, first.item.id, 1);
                if (cRes.nextBags) latestBags = cRes.nextBags;
              }
            }
          }
          const nextUnlocked = unlockedDoorIds.includes(p.id) ? unlockedDoorIds : [...unlockedDoorIds, p.id];
          setUnlockedDoorIds(nextUnlocked);
          const msg = cond.consumeKey
            ? `Unlocked ${p.label ?? 'Door'} using ${cond.itemName}!`
            : `Unlocked ${p.label ?? 'Door'}!`;
          setBanner(msg);
          if (multiplayerRole === 'host') {
            broadcastWorldSnapshot({
              unlockedDoorIds: nextUnlocked,
              playerInventories: latestBags?.inventories,
              playerGold: latestBags?.gold,
              banner: msg,
            });
          }
        } else {
          const lockedMsg = `${p.label ?? 'Door'} is locked! Requires ${needed}x ${cond.itemName} in your bag.`;
          if (onReject) onReject(lockedMsg);
          else setBanner(lockedMsg);
        }
      } else if (cond?.kind === 'enemy_defeated') {
        const sealedMsg = `${p.label ?? 'Door'} is sealed until its guardian is defeated!`;
        if (onReject) onReject(sealedMsg);
        else setBanner(sealedMsg);
      } else if (cond?.kind === 'event_resolved') {
        const sealedMsg = `${p.label ?? 'Door'} is sealed until a nearby event is resolved!`;
        if (onReject) onReject(sealedMsg);
        else setBanner(sealedMsg);
      } else if (cond?.kind === 'global_var') {
        const sealedMsg = `${p.label ?? 'Door'} requires ${cond.varName}${cond.field ? `["${cond.field}"]` : ''} ${cond.op} ${cond.value}.`;
        if (onReject) onReject(sealedMsg);
        else setBanner(sealedMsg);
      } else {
        const nextUnlocked = unlockedDoorIds.includes(p.id) ? unlockedDoorIds : [...unlockedDoorIds, p.id];
        setUnlockedDoorIds(nextUnlocked);
        const msg = `Opened ${p.label ?? 'Door'}!`;
        setBanner(msg);
        if (multiplayerRole === 'host') {
          broadcastWorldSnapshot({
            unlockedDoorIds: nextUnlocked,
            banner: msg,
          });
        }
      }
    }
  };

  // Line-of-Sight raycast blocked by walls, water, closed doors, and sight-blocking decorations
  const hasLineOfSight = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    overrideMap: ScenarioMap | undefined = activeMap
  ): boolean => {
    const map = overrideMap;
    if (!map) return false;
    let cx = x0;
    let cy = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    let steps = 0;
    while ((cx !== x1 || cy !== y1) && steps++ < 100) {
      if (!(cx === x0 && cy === y0)) {
        const door = map.placements.find((p) => p.x === cx && p.y === cy && p.kind === 'door');
        if (door) {
          if (!isDoorOpen(door)) return false;
        } else {
          const tile = map.tiles[cy * map.width + cx];
          if (tile === 'wall' || tile === 'water') return false;
          const ct = liveCustomTerrains.find((c) => c.id === tile);
          if (ct?.blocksSight) return false;
        }
        const sightDeco = map.placements.find(
          (p) =>
            p.x === cx &&
            p.y === cy &&
            p.kind === 'decoration' &&
            !isEventOrDecoGone(p) &&
            p.blocksSight === true
        );
        if (sightDeco) return false;
      }
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
    return true;
  };

  const isLocalInputPaused =
    inCombat ||
    isDefeat ||
    Boolean(
      activeEvent ||
        activeShop ||
        activeSavepoint ||
        visibleDialogueView?.isInitiator ||
        ambushPrompt ||
        bossReadyCheck ||
        rollOverlay ||
        combatTransition ||
        victoryResult ||
        exitFade ||
        bagOpen ||
        aiDmOpen ||
        aiConfigOpen ||
        aiBusyPhase ||
        audioSettingsOpen
    );
  const isMapPaused = multiplayerRole === 'singleplayer' ? isLocalInputPaused : false;
  const resolveEncounterRef = useRef(resolveDirectionalEncounter);
  useEffect(() => {
    resolveEncounterRef.current = resolveDirectionalEncounter;
  });
  useEffect(() => {
    if (isLocalInputPaused) {
      keysHeldRef.current = {};
      joystickVecRef.current = { x: 0, y: 0 };
    } else {
      encounterCooldownRef.current = performance.now() + 1200;
    }
  }, [isLocalInputPaused]);

  // 60fps smooth 2D movement, split-world enemy patrol/chase, and contact encounter loop
  useEffect(() => {
    if (isMapPaused) return;
    const map = activeMap;
    if (!map) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      let px = partyPosRef.current.x;
      let py = partyPosRef.current.y;
      let curPlayerFacing = playerFacingRef.current;
      let playerMoved = false;

      // 1. Local player continuous movement (paused when in combat or modal)
      if (!isLocalInputPaused) {
        const keys = keysHeldRef.current;
        let vx = joystickVecRef.current.x;
        let vy = joystickVecRef.current.y;
        if (keys['w'] || keys['W'] || keys['ArrowUp']) vy -= 1;
        if (keys['s'] || keys['S'] || keys['ArrowDown']) vy += 1;
        if (keys['a'] || keys['A'] || keys['ArrowLeft']) vx -= 1;
        if (keys['d'] || keys['D'] || keys['ArrowRight']) vx += 1;

        const mag = Math.hypot(vx, vy);
        if (mag > 0.08) {
          const nxDir = vx / Math.max(1, mag);
          const nyDir = vy / Math.max(1, mag);
          const curTile = map.tiles[Math.floor(py + 0.5) * map.width + Math.floor(px + 0.5)];
          const curCt = liveCustomTerrains.find((c) => c.id === curTile);
          const speed = 4.8 * (curCt?.speedMultiplier ?? 1);
          const stepX = nxDir * speed * dt;
          const stepY = nyDir * speed * dt;

          if (canStandAt(px + stepX, py, map)) {
            px += stepX;
            playerMoved = true;
          }
          if (canStandAt(px, py + stepY, map)) {
            py += stepY;
            playerMoved = true;
          }
          curPlayerFacing = dirFromDelta(nxDir, nyDir, curPlayerFacing);
          if (curPlayerFacing !== playerFacingRef.current) {
            playerFacingRef.current = curPlayerFacing;
            setPlayerFacing(curPlayerFacing);
          }
          if (playerMoved) {
            partyPosRef.current = { x: px, y: py };

            if (multiplayerRole === 'singleplayer') {
              const nextHwMap = { ...heroWorldsRef.current };
              let hwChanged = false;
              for (const [hid, hw] of Object.entries(nextHwMap)) {
                if (hw.encounterId === null) {
                  nextHwMap[hid] = {
                    ...hw,
                    mapId: map.id,
                    x: px,
                    y: py,
                    facing: curPlayerFacing,
                  };
                  hwChanged = true;
                }
              }
              if (hwChanged) {
                heroWorldsRef.current = nextHwMap;
              }
            } else if (localHeroId && heroWorldsRef.current[localHeroId]) {
              const updatedHw: HeroWorldState = {
                ...heroWorldsRef.current[localHeroId],
                mapId: map.id,
                x: px,
                y: py,
                facing: curPlayerFacing,
              };
              const nextHwMap = { ...heroWorldsRef.current, [localHeroId]: updatedHw };
              heroWorldsRef.current = nextHwMap;

              if (multiplayerRole === 'peer' && p2pSession) {
                lastLocalMoveAtRef.current = now;
                if (now - lastMoveIntentAtRef.current >= 80) {
                  lastMoveIntentAtRef.current = now;
                  pendingMoveFlushRef.current = null;
                  void p2pSession.sendIntent({
                    type: 'MoveIntent',
                    controllerId: localControllerId,
                    heroId: localHeroId,
                    mapId: map.id,
                    x: px,
                    y: py,
                    facing: curPlayerFacing,
                  });
                } else {
                  pendingMoveFlushRef.current = {
                    mapId: map.id,
                    x: px,
                    y: py,
                    facing: curPlayerFacing,
                  };
                }
              }
            }

            if (multiplayerRole !== 'peer') {
              // Trap & custom terrain touch checks
              const tileX = Math.floor(px + 0.5);
              const tileY = Math.floor(py + 0.5);
              const tileKey = `${tileX}_${tileY}`;
              const tile = map.tiles[tileY * map.width + tileX];
              if (tile === 'trap') {
                if (lastTrapTileRef.current !== tileKey) {
                  lastTrapTileRef.current = tileKey;
                  audioEngine.playSound('sfx_trap', scenario.mediaPool ?? []);
                  triggerTrapAtTile(tileX, tileY);
                }
              } else {
                lastTrapTileRef.current = null;
              }

              const ct = liveCustomTerrains.find((c) => c.id === tile);
              if (ct && ((ct.damageOnTouch ?? 0) > 0 || (ct.onTouchBlocks?.length ?? 0) > 0 || ct.onTouchSoundId)) {
                const cdMs = (ct.touchCooldownSec ?? 0) * 1000;
                const prevTouch = lastTerrainTouchRef.current;
                const shouldTrigger =
                  !prevTouch ||
                  prevTouch.key !== tileKey ||
                  (cdMs > 0 && now - prevTouch.at >= cdMs);
                if (shouldTrigger) {
                  lastTerrainTouchRef.current = { key: tileKey, at: now };
                  triggerCustomTerrainTouch(ct);
                }
              } else {
                lastTerrainTouchRef.current = null;
              }
            }
          }
        }
      }

      // 3. Paint the camera/hero directly at RAF speed, then mirror the live
      // movement into React state at a lower cadence so the whole HUD/drawer
      // tree is not reconciled 60 times per second.
      if (playerMoved) {
        const vp = viewportSizeRef.current;
        const tilePx = vp.h <= 520 ? 38 : 52;
        const mapPixelW = map.width * tilePx;
        const mapPixelH = map.height * tilePx;
        const nextCamX =
          mapPixelW <= vp.w
            ? (vp.w - mapPixelW) / 2
            : Math.min(0, Math.max(vp.w - mapPixelW, vp.w / 2 - (px + 0.5) * tilePx));
        const nextCamY =
          mapPixelH <= vp.h
            ? (vp.h - mapPixelH) / 2
            : Math.min(0, Math.max(vp.h - mapPixelH, vp.h / 2 - (py + 0.5) * tilePx));
        mapCamRef.current = { x: nextCamX, y: nextCamY };
        if (mapCameraLayerRef.current) {
          mapCameraLayerRef.current.style.transform = `translate3d(${nextCamX}px, ${nextCamY}px, 0)`;
        }
        if (localHeroTokenRef.current) {
          localHeroTokenRef.current.style.left = `${px * tilePx + 6}px`;
          localHeroTokenRef.current.style.top = `${py * tilePx + 6}px`;
        }
      }

      const shouldCommitParty = playerMoved
        ? now - lastPartyCommitAtRef.current >= OVERWORLD_STATE_COMMIT_MS
        : pendingPartyCommitRef.current;
      if (shouldCommitParty) {
        lastPartyCommitAtRef.current = now;
        pendingPartyCommitRef.current = false;
        setPartyPos({ x: px, y: py });
        setHeroWorlds(heroWorldsRef.current);
      } else if (playerMoved) {
        pendingPartyCommitRef.current = true;
      }

      // 2. Host / Singleplayer authoritative free-roam enemy tick, tile join-ins, & proximity pulls
      if (multiplayerRole !== 'peer') {
        let curEncounters = encountersRef.current;
        let encChanged = false;

        const sightRange = scenario.rules?.enemySightRange ?? 7;
        const useCone =
          (scenario.rules?.directionalAmbushEnabled ?? true) && (scenario.rules?.enemySightConeEnabled ?? true);
        const prevEnemies = liveEnemiesRef.current;

        const activeMapIdsToTick = new Set<string>([map.id]);
        if (multiplayerRole === 'host') {
          for (const hw of Object.values(heroWorldsRef.current)) {
            if (hw.encounterId === null && hw.mapId) {
              activeMapIdsToTick.add(hw.mapId);
            }
          }
        }

        const updatedEnemyById = new Map<string, AiLiveEnemyInstance>();
        const removedEnemyIds = new Set<string>();
        let nextWanderStates = enemyWanderEngineRef.current;

        for (const targetMapId of activeMapIdsToTick) {
          const targetMap =
            targetMapId === map.id
              ? map
              : latestWorldSnapshotDataRef.current.liveMaps.find((m) => m.id === targetMapId);
          if (!targetMap) continue;

          // Check if any free-roaming hero stepped onto an active encounter's combatTile on this map
          for (const hw of Object.values(heroWorldsRef.current)) {
            if (hw.encounterId !== null || hw.mapId !== targetMap.id) continue;
            for (const enc of Object.values(curEncounters)) {
              if (enc.mapId !== targetMap.id || enc.victoryResult != null) continue;
              const escapeKey = `${hw.heroId}:${enc.encounterId}`;
              const escapedAt = escapedFromEncounterRef.current.get(escapeKey);
              if (escapedAt != null) {
                const distFromTile = Math.hypot(hw.x - enc.combatTile.x, hw.y - enc.combatTile.y);
                if (distFromTile >= DEFAULT_TILE_CONTACT_RADIUS + 0.15 && now - escapedAt > 1500) {
                  escapedFromEncounterRef.current.delete(escapeKey);
                } else {
                  continue;
                }
              }
              const joinRes = enqueueHeroTileJoiner(enc, hw, DEFAULT_TILE_CONTACT_RADIUS);
              if (joinRes.enqueued) {
                curEncounters = { ...curEncounters, [enc.encounterId]: joinRes.encounter };
                encChanged = true;
                setBanner(
                  `${heroesRef.current.find((h) => h.instanceId === hw.heroId)?.name ?? 'Hero'} stepped onto battle tile — joining after current action!`
                );
              }
            }
          }

          const mapEnemies = prevEnemies.filter(
            (f) => (!f.mapId || f.mapId === targetMap.id) && !defeatedPlacementIds.includes(f.id)
          );
          if (mapEnemies.length === 0) continue;

          const tickRes = tickFreeRoamEnemies({
            liveEnemies: mapEnemies,
            heroWorlds: heroWorldsRef.current,
            encounters: curEncounters,
            mapId: targetMap.id,
            dtSeconds: dt,
            sightRange,
            useSightCone: useCone,
            chaseGraceSeconds: scenario.rules?.enemyChaseGraceSeconds,
            roamMinRadius: scenario.rules?.enemyRoamMinRadius,
            roamMaxRadius: scenario.rules?.enemyRoamMaxRadius,
            roamWaitMinSeconds: scenario.rules?.enemyRoamWaitMinSeconds,
            roamWaitMaxSeconds: scenario.rules?.enemyRoamWaitMaxSeconds,
            roamMaxRetries: scenario.rules?.enemyRoamMaxRetries,
            tileContactRadius: DEFAULT_TILE_CONTACT_RADIUS,
            canStandAt: (tx, ty) => canStandAt(tx, ty, targetMap, 0.3),
            hasLineOfSight: (x0, y0, x1, y1) => hasLineOfSight(x0, y0, x1, y1, targetMap),
            wanderStates: nextWanderStates,
          });

          nextWanderStates = tickRes.wanderStates;
          if (tickRes.joinedPlacements.length > 0) {
            encChanged = true;
            curEncounters = tickRes.encounters;
            for (const jp of tickRes.joinedPlacements) {
              removedEnemyIds.add(jp.placementId);
            }
            setBanner('A roaming enemy walked onto the battle tile and will join after the current action!');
          }
          for (const updated of tickRes.liveEnemies) {
            updatedEnemyById.set(updated.id, updated);
          }

          // Contact collision check for free-roaming heroes on this map
          if (now > encounterCooldownRef.current) {
            for (const hw of Object.values(heroWorldsRef.current)) {
              if (hw.encounterId !== null || hw.mapId !== targetMap.id) continue;
              const collided = tickRes.liveEnemies.find(
                (foe) => Math.hypot(hw.x - foe.x, hw.y - foe.y) < DEFAULT_TILE_CONTACT_RADIUS
              );
              if (collided) {
                encounterCooldownRef.current = now + 900;
                if (hw.heroId === localHeroId) {
                  const relDx = collided.x - hw.x;
                  const relDy = collided.y - hw.y;
                  let encDir: 'player_behind' | 'enemy_behind' | 'front' = 'front';
                  if (playerMoved && isBackstab(relDx, relDy, collided.facing)) {
                    encDir = 'player_behind';
                  } else if (collided.chasing && isBackstab(-relDx, -relDy, hw.facing)) {
                    encDir = 'enemy_behind';
                  }
                  const awayLen = Math.hypot(hw.x - collided.x, hw.y - collided.y) || 1;
                  const backX = collided.x + ((hw.x - collided.x) / awayLen) * 0.98;
                  const backY = collided.y + ((hw.y - collided.y) / awayLen) * 0.98;
                  const prevSafe = canStandAt(backX, backY, targetMap) ? { x: backX, y: backY } : { x: hw.x, y: hw.y };

                  resolveEncounterRef.current(
                    {
                      id: collided.id,
                      kind: 'enemy',
                      refId: collided.enemyIds[0] ?? '',
                      enemyIds: collided.enemyIds,
                      ambushable: collided.ambushable,
                      x: Math.round(collided.x),
                      y: Math.round(collided.y),
                      label: collided.label,
                    },
                    collided.label,
                    collided.enemyIds,
                    collided.ambushable,
                    prevSafe,
                    encDir
                  );
                } else if (!collided.ambushable && bossReadyCheckRef.current) {
                  // Boss Ready Check already open; wait for players to ready up or cancel
                  continue;
                } else if (!collided.ambushable && Object.keys(heroWorldsRef.current).length > 1) {
                  encounterCooldownRef.current = now + 2200;
                  const nextCheck: WorldSnapshot['bossReadyCheck'] = {
                    placementId: collided.id,
                    mapId: targetMap.id,
                    enemyIds: collided.enemyIds,
                    enemyName: collided.label,
                    readyHeroIds: [hw.heroId],
                    initiatorHeroId: hw.heroId,
                  };
                  bossReadyCheckRef.current = nextCheck;
                  setBossReadyCheck(nextCheck);
                  broadcastWorldSnapshot({ bossReadyCheck: nextCheck, includeStaticWorld: false });
                } else {
                  // Peer hero collided with a roaming enemy: Host starts split-world encounter for that Peer
                  startCombatWithEnemyIds(
                    collided.enemyIds,
                    collided.label,
                    'none',
                    collided.id,
                    undefined,
                    undefined,
                    hw.heroId,
                    { x: Math.round(collided.x), y: Math.round(collided.y) }
                  );
                }
                break;
              }
            }
          }
        }

        enemyWanderEngineRef.current = nextWanderStates;
        if (encChanged) {
          encountersRef.current = curEncounters;
          setEncounters(curEncounters);
        }

        const nextAllEnemies = prevEnemies
          .filter((e) => !defeatedPlacementIds.includes(e.id) && !removedEnemyIds.has(e.id))
          .map((e) => updatedEnemyById.get(e.id) ?? e);

        const enemiesChanged =
          nextAllEnemies.length !== prevEnemies.length ||
          nextAllEnemies.some((e, idx) => {
            const p = prevEnemies[idx];
            return !p || e.x !== p.x || e.y !== p.y || e.chasing !== p.chasing || e.facing !== p.facing;
          });

        if (enemiesChanged) {
          liveEnemiesRef.current = nextAllEnemies;
          setLiveEnemies(nextAllEnemies);
        }

        if (
          multiplayerRole === 'host' &&
          (playerMoved || peerHeroWorldsDirtyRef.current || enemiesChanged || encChanged) &&
          now - lastMoveSyncAtRef.current >= 100
        ) {
          lastMoveSyncAtRef.current = now;
          peerHeroWorldsDirtyRef.current = false;
          broadcastWorldSnapshot({
            heroWorlds: heroWorldsRef.current,
            liveEnemies: nextAllEnemies,
            encounters: encountersRef.current,
            includeStaticWorld: false,
          });
        }
      }

      if (
        !playerMoved &&
        multiplayerRole === 'peer' &&
        p2pSession &&
        localHeroId &&
        pendingMoveFlushRef.current &&
        now - lastMoveIntentAtRef.current >= 50
      ) {
        const flush = pendingMoveFlushRef.current;
        pendingMoveFlushRef.current = null;
        lastMoveIntentAtRef.current = now;
        void p2pSession.sendIntent({
          type: 'MoveIntent',
          controllerId: localControllerId,
          heroId: localHeroId,
          mapId: flush.mapId,
          x: flush.x,
          y: flush.y,
          facing: flush.facing,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMapPaused, isLocalInputPaused, activeMap, defeatedPlacementIds, multiplayerRole, localHeroId]);

  const swingSword = (overrideFacing?: FacingDir, overrideAngleRad?: number) => {
    if (isMapPaused || !activeMap) return;
    const now = performance.now();
    if (now - lastSwingAtRef.current < 340) return;
    lastSwingAtRef.current = now;

    let resolvedAngleRad = overrideAngleRad;
    if (resolvedAngleRad === undefined && !overrideFacing) {
      const jx = joystickVecRef.current.x;
      const jy = joystickVecRef.current.y;
      if (Math.hypot(jx, jy) > 0.08) {
        resolvedAngleRad = Math.atan2(jy, jx);
      }
    }

    const facing =
      overrideFacing ??
      (resolvedAngleRad !== undefined
        ? dirFromDelta(Math.cos(resolvedAngleRad), Math.sin(resolvedAngleRad), playerFacingRef.current)
        : playerFacingRef.current);
    if (overrideFacing || resolvedAngleRad !== undefined) {
      playerFacingRef.current = facing;
      setPlayerFacing(facing);
    }
    const [defaultFx, defaultFy] = FACING_VEC[facing];
    const fxDir = resolvedAngleRad !== undefined ? Math.cos(resolvedAngleRad) : defaultFx;
    const fyDir = resolvedAngleRad !== undefined ? Math.sin(resolvedAngleRad) : defaultFy;
    const angleDeg = resolvedAngleRad !== undefined ? (resolvedAngleRad * 180) / Math.PI + 90 : undefined;
    const swingTs = Date.now();
    setSwordSwing({ facing, angleDeg, key: swingTs });
    if (localHeroId) {
      const nextSwings = {
        ...swordSwingsByHeroRef.current,
        [localHeroId]: { facing, at: swingTs },
      };
      swordSwingsByHeroRef.current = nextSwings;
      setSwordSwingsByHero(nextSwings);
      if (multiplayerRole === 'host') {
        broadcastWorldSnapshot({ swordSwings: nextSwings, includeStaticWorld: false });
      } else if (multiplayerRole === 'peer' && p2pSession) {
        void p2pSession.sendIntent({
          type: 'SwordSwingIntent',
          controllerId: localControllerId,
          heroId: localHeroId,
          facing,
        });
      }
      setTimeout(() => {
        setSwordSwingsByHero((cur) => {
          const entry = cur[localHeroId];
          if (!entry || entry.at !== swingTs) return cur;
          const copy = { ...cur };
          delete copy[localHeroId];
          swordSwingsByHeroRef.current = copy;
          return copy;
        });
      }, 340);
    }
    audioEngine.playSound('sfx_sword', scenario.mediaPool ?? []);
    setTimeout(() => {
      setSwordSwing((cur) => (cur && Date.now() - cur.key >= 300 ? null : cur));
    }, 320);

    if (multiplayerRole !== 'peer') {
      const px = partyPosRef.current.x;
      const py = partyPosRef.current.y;
      const hitFoe = liveEnemiesRef.current.find((foe) => {
        if (foe.mapId && foe.mapId !== activeMap.id) return false;
        if (defeatedPlacementIds.includes(foe.id) || foe.id === localEncounter?.placementId) return false;
        const dx = foe.x - px;
        const dy = foe.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.55) return false;
        const dot = dx * fxDir + dy * fyDir;
        return dist < 0.75 || dot >= 0.15 * dist;
      });

      if (hitFoe) {
        encounterCooldownRef.current = now + 900;
        if (!hitFoe.ambushable) {
          resolveEncounterRef.current(
            {
              id: hitFoe.id,
              kind: 'enemy',
              refId: hitFoe.enemyIds[0] ?? '',
              enemyIds: hitFoe.enemyIds,
              ambushable: false,
              x: Math.round(hitFoe.x),
              y: Math.round(hitFoe.y),
              label: hitFoe.label,
            },
            hitFoe.label,
            hitFoe.enemyIds,
            false,
            { x: px, y: py },
            'front'
          );
        } else if (isBossEnemyIds(hitFoe.enemyIds)) {
          setBanner(`⚔️ Engaged ${hitFoe.label}!`);
          launchCombatWithTransition(hitFoe.enemyIds, hitFoe.label, 'none', hitFoe.id, false);
        } else if (!hitFoe.chasing || isBackstab(hitFoe.x - px, hitFoe.y - py, hitFoe.facing)) {
          setBanner(`⚔️ AMBUSH!! Struck ${hitFoe.label} unaware — All Heroes First!`);
          launchCombatWithTransition(hitFoe.enemyIds, `${hitFoe.label} (AMBUSH!)`, 'hero', hitFoe.id, true);
        } else {
          setBanner(`⚔️ Sword Clash with ${hitFoe.label}!`);
          launchCombatWithTransition(hitFoe.enemyIds, hitFoe.label, 'none', hitFoe.id, false);
        }
      }
    }
  };

  // Keyboard held movement (WASD / Arrows), [E] Interact, and [Space]/[F] Swing Sword
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        activeEvent ||
        activeShop ||
        activeSavepoint ||
        rollOverlay ||
        ambushPrompt ||
        inCombat ||
        visibleDialogueView?.isInitiator
      ) {
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const normKey = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(normKey)) {
        e.preventDefault();
        keysHeldRef.current[normKey] = true;
      } else if (visibleDialogueView) {
        return;
      } else if (normKey === 'e') {
        e.preventDefault();
        const near = getNearbyInteractable(partyPosRef.current.x, partyPosRef.current.y, activeMap);
        if (near) interactWith(near.placement);
      } else if (normKey === ' ' || normKey === 'f') {
        e.preventDefault();
        swingSword();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const normKey = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keysHeldRef.current[normKey] = false;
      keysHeldRef.current[e.key] = false;
    };
    const onBlur = () => {
      keysHeldRef.current = {};
      joystickVecRef.current = { x: 0, y: 0 };
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        keysHeldRef.current = {};
        joystickVecRef.current = { x: 0, y: 0 };
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  });

  const handleMapTileClick = (x: number, y: number) => {
    const map = activeMap;
    if (!map) return;

    if (!inCombat && !visibleDialogueView?.isInitiator) {
      const clickedNpc = effectiveNpcList.find(
        ({ effective }) =>
          effective.visible &&
          effective.mapId === map.id &&
          Math.round(effective.x) === x &&
          Math.round(effective.y) === y
      );
      if (clickedNpc) {
        handleNpcInteract(clickedNpc.npc.id);
        return;
      }
    }

    const token = map.placements.find((p) => p.x === x && p.y === y);

    // Clicking an enemy token in combat targets it
    if (token && token.kind === 'enemy' && inCombat) {
      const nodeIds = token.enemyIds && token.enemyIds.length > 0 ? token.enemyIds : [token.refId];
      const match = livingEnemies.find((e) => nodeIds.includes(e.sourceId));
      if (match) {
        setSelectedTargetId(match.instanceId);
        setBanner(`Targeted ${match.name} on the map!`);
      }
    }
  };

  const triggerAnimatedCheck = (
    kind: 'dice' | 'coin',
    title: string,
    finalValue: string,
    subtitle: string,
    success: boolean,
    onContinue: () => void
  ) => {
    setRollOverlay({
      kind,
      title,
      rolling: true,
      value: kind === 'coin' ? '...' : String(Math.floor(Math.random() * 20) + 1),
      subtitle: kind === 'coin' ? 'Flipping coin...' : 'Rolling d20...',
      success,
      onContinue,
    });

    if (kind === 'dice') {
      let ticks = 0;
      const interval = setInterval(() => {
        ticks += 1;
        setRollOverlay((prev) =>
          prev ? { ...prev, value: String(Math.floor(Math.random() * 20) + 1) } : null
        );
        if (ticks >= 8) {
          clearInterval(interval);
          setRollOverlay((prev) =>
            prev ? { ...prev, rolling: false, value: finalValue, subtitle } : null
          );
        }
      }, 70);
    } else {
      setTimeout(() => {
        setRollOverlay((prev) =>
          prev ? { ...prev, rolling: false, value: finalValue, subtitle } : null
        );
      }, 650);
    }
  };

  const handleEventChoice = (choice: SceneChoice) => {
    const evt = activeEvent;
    setActiveEvent(null);
    if (multiplayerRole === 'peer') {
      if (p2pSession && evt) {
        void p2pSession.sendIntent({
          type: 'FreeRoamInteractIntent',
          controllerId: localControllerId,
          heroId: localHeroId,
          interactKind: 'event_choice',
          placementId: evt.id,
          choiceId: choice.id,
        });
      }
      return;
    }
    if (evt) {
      const nextResolved = resolvedEventIds.includes(evt.id)
        ? resolvedEventIds
        : [...resolvedEventIds, evt.id];
      setResolvedEventIds(nextResolved);
      if (evt.onInteractBlocks && evt.onInteractBlocks.length > 0) {
        runPlacementInteractBlocks(evt, nextResolved);
      }
    }

    const applyOutcome = (succeeded: boolean) => {
      if (succeeded) {
        setBanner(choice.successText);
        if (choice.combatEnemyIds && choice.combatEnemyIds.length > 0) {
          launchCombatWithTransition(choice.combatEnemyIds, evt?.eventTitle ?? 'Ambush', 'none', undefined, false);
        } else if (choice.successMapId) {
          switchMapArea(choice.successMapId, choice.successX, choice.successY);
        }
      } else {
        setBanner(choice.failText ?? 'Failed!');
        if (choice.failEnemyIds && choice.failEnemyIds.length > 0) {
          launchCombatWithTransition(choice.failEnemyIds, `${evt?.eventTitle ?? 'Encounter'} (Caught!)`, 'none', undefined, false);
        }
      }
    };

    if (choice.checkType === 'dice_d20') {
      const dc = choice.dc ?? 12;
      const roll = rollDice(20, 1, 0, 'normal', dc);
      const succeeded = Boolean(roll.success);
      onLog({
        category: 'dice_luck',
        title: `${choice.label}`,
        details: [`Rolled d20: ${roll.total} vs DC ${dc} -> ${succeeded ? 'SUCCESS' : 'FAIL'}`],
      });
      triggerAnimatedCheck(
        'dice',
        evt?.eventTitle ?? 'Luck Check',
        String(roll.total),
        `Rolled ${roll.total} vs DC ${dc} — ${succeeded ? 'SUCCESS!' : 'CAUGHT!'}`,
        succeeded,
        () => applyOutcome(succeeded)
      );
      return;
    }

    if (choice.checkType === 'coin_toss') {
      const leadHero = livingHeroes[0] ?? heroes[0];
      const pct =
        scenario.rules?.coinHeadsFormula && leadHero
          ? evaluateFormula(scenario.rules.coinHeadsFormula, {
              actor: leadHero,
              target: leadHero,
              globalVars,
            }).value
          : 50;
      const flip = tossCoin(Math.random, pct);
      recordCoinFlipTelemetry(runTelemetryRef.current, flip, leadHero);
      const expected = choice.expectedCoin ?? 'Heads';
      const succeeded = flip === expected;
      onLog({
        category: 'coin_toss',
        title: `Fate Coin Toss (${Math.max(0, Math.min(100, pct))}% Heads): ${flip}`,
        details: [`Needed ${expected}, got ${flip} -> ${succeeded ? 'SUCCESS' : 'FAIL'}`],
      });
      triggerAnimatedCheck(
        'coin',
        evt?.eventTitle ?? 'Fate Coin Toss',
        flip.toUpperCase(),
        `Landed on ${flip} (needed ${expected}) — ${succeeded ? 'SUCCESS!' : 'AMBUSH!'}`,
        succeeded,
        () => applyOutcome(succeeded)
      );
      return;
    }

    applyOutcome(true);
  };

  const restartAdventure = () => {
    if (multiplayerRole === 'peer') return;
    const checkpoint = checkpointSaveRef.current;

    clearCombatIntroTimers();
    combatTransitionTokenRef.current += 1;
    setCombatTransition(null);
    setCombatEntryTag(null);
    setCombatHudStage('ready');
    setInspectedCombatantId(null);
    setInspectedSkill(null);
    setHoveredSkill(null);
    setPendingSkillChoices([]);
    setActiveShop(null);
    setActiveSavepoint(null);
    setBagOpen(false);
    setLootToasts([]);
    setAmbushPrompt(null);
    setActiveEvent(null);
    setVictoryResult(null);
    setCampaignResults(null);
    campaignResultsRef.current = null;
    setEncounters({});
    encountersRef.current = {};
    lastTrapTileRef.current = null;
    lastTerrainTouchRef.current = null;
    encounterCooldownRef.current = 0;
    escapedFromEncounterRef.current.clear();

    // Restart restores from the checkpoint by reference (CoW keeps it safe).
    staticDirtyRef.current = { maps: false, enemiesCatalog: false, chests: false, customTerrains: false };

    if (checkpoint) {
      const restoredMaps: ScenarioMap[] = checkpoint.aiSession?.liveMaps ?? baseMaps;
      setLiveMaps(restoredMaps);
      setLiveEnemiesCatalog(checkpoint.aiSession?.liveEnemiesCatalog ?? scenario.monsters ?? []);
      setLiveChests(checkpoint.aiSession?.liveChests ?? scenario.chests ?? []);
      setLiveCustomTerrains(checkpoint.aiSession?.liveCustomTerrains ?? scenario.customTerrains ?? []);
      setFloorItems(checkpoint.aiSession?.floorItems ?? []);
      setWorldSnapshots([]);
      setDmWorldNotes(checkpoint.aiSession?.dmWorldNotes ?? []);
      setRollingSummary(checkpoint.aiSession?.rollingSummary ?? '');
      setLastSummarizedIndex(checkpoint.aiSession?.lastSummarizedIndex ?? 0);
      setAiMessages(checkpoint.aiSession?.messages ?? []);
      setAiErrorMsg(null);

      const restoredHw = initializeHeroWorldStates(checkpoint.heroes, {
        mapId: checkpoint.currentMapId,
        x: checkpoint.playerPos.x,
        y: checkpoint.playerPos.y,
        facing: checkpoint.playerFacing ?? 'E',
        defaultControllerId: 'local',
      });
      setHeroes(restoredHw.heroes);
      heroesRef.current = restoredHw.heroes;
      setHeroWorlds(restoredHw.heroWorlds);
      heroWorldsRef.current = restoredHw.heroWorlds;
      runTelemetryRef.current = createInitialRunTelemetry(restoredHw.heroes, checkpoint.runTelemetry);
      sessionStartMsRef.current = Date.now();
      setCurrentMapId(checkpoint.currentMapId);
      setPartyPos(checkpoint.playerPos);
      partyPosRef.current = checkpoint.playerPos;
      const restoredFacing = checkpoint.playerFacing ?? 'E';
      playerFacingRef.current = restoredFacing;
      setPlayerFacing(restoredFacing);
      setGlobalVars(checkpoint.globalVars ?? {});
      setOpenedChestIds(checkpoint.openedChestIds ?? []);
      setResolvedEventIds(checkpoint.resolvedEventIds ?? []);
      setDefeatedPlacementIds(checkpoint.defeatedPlacementIds ?? []);
      setUnlockedDoorIds(checkpoint.unlockedDoorIds ?? []);
      setRevealedEnemySkills(checkpoint.revealedEnemySkills ?? {});
      setDisabledEmitterIds(checkpoint.disabledEmitterIds ?? []);
      setExploredMinimapByMap(deserializeExploredMinimap(checkpoint.exploredMinimap));
      setRevealedMinimapIds(checkpoint.revealedMinimapIds ?? []);
      setActiveHazards(checkpoint.activeHazards ?? []);
      const restoredNpcStates = initializeNpcStates(scenario, checkpoint.npcStates);
      npcStatesRef.current = restoredNpcStates;
      setNpcStates(restoredNpcStates);
      activeDialoguesRef.current = {};
      setActiveDialogues({});
      setEquippedGear(checkpoint.equippedGear ?? {});

      const targetMap = restoredMaps.find((m) => m.id === checkpoint.currentMapId) ?? restoredMaps[0];
      const rebuiltEnemies =
        multiplayerRole === 'host'
          ? restoredMaps.flatMap((m) => {
              const hp = m.placements.find((p) => p.kind === 'hero');
              return buildLiveEnemiesForMap(m, hp ? { x: hp.x, y: hp.y } : checkpoint.playerPos);
            })
          : targetMap
          ? buildLiveEnemiesForMap(targetMap, checkpoint.playerPos)
          : [];
      liveEnemiesRef.current = rebuiltEnemies;
      setLiveEnemies(rebuiltEnemies);

      const knownCtrlIds = Array.from(
        new Set([
          localControllerId,
          ...(lobbyStateRef.current?.players.map((p) => p.controllerId) ?? []),
          ...restoredHw.heroes.map((h) => h.controllerId).filter((id): id is string => Boolean(id)),
        ])
      );
      const restoredBags = initializePlayerBags({
        controllerIds: knownCtrlIds,
        hostControllerId: lobbyStateRef.current?.hostControllerId || localControllerId,
        fallbackInventory: checkpoint.inventory ?? [],
        fallbackGold: checkpoint.partyGold ?? 0,
        savedInventories: checkpoint.playerInventories,
        savedGold: checkpoint.playerGold,
      });
      updatePlayerBags(restoredBags);
      setBanner('Returned to saved checkpoint!');
      broadcastWorldSnapshot({
        currentMapId: checkpoint.currentMapId,
        heroWorlds: restoredHw.heroWorlds,
        heroes: restoredHw.heroes,
        liveEnemies: rebuiltEnemies,
        encounters: {},
        globalVars: checkpoint.globalVars ?? {},
        openedChestIds: checkpoint.openedChestIds ?? [],
        resolvedEventIds: checkpoint.resolvedEventIds ?? [],
        defeatedPlacementIds: checkpoint.defeatedPlacementIds ?? [],
        unlockedDoorIds: checkpoint.unlockedDoorIds ?? [],
        npcStates: restoredNpcStates,
        activeDialogues: {},
        equippedGear: checkpoint.equippedGear ?? {},
        playerInventories: restoredBags.inventories,
        playerGold: restoredBags.gold,
        banner: 'Returned to saved checkpoint!',
      });
      return;
    }

    const freshMaps: ScenarioMap[] = baseMaps;
    setLiveMaps(freshMaps);
    setLiveEnemiesCatalog(scenario.monsters ?? []);
    setLiveChests(scenario.chests ?? []);
    setLiveCustomTerrains(scenario.customTerrains ?? []);
    setFloorItems([]);
    setWorldSnapshots([]);
    setDmWorldNotes([]);
    setRollingSummary('');
    setLastSummarizedIndex(0);
    setAiMessages([]);
    setAiErrorMsg(null);
    const freshHeroes = buildHeroCombatants(scenario, claimedHeroes);
    const startMapId = freshMaps[0]?.id ?? '';
    const heroPlc = freshMaps[0]?.placements.find((p) => p.kind === 'hero');
    const spawn = {
      x: heroPlc?.x ?? 1,
      y: heroPlc?.y ?? Math.floor((freshMaps[0]?.height ?? 8) / 2),
    };
    const initHw = initializeHeroWorldStates(freshHeroes, {
      mapId: startMapId,
      x: spawn.x,
      y: spawn.y,
      facing: 'E',
      defaultControllerId: 'local',
    });
    setHeroes(initHw.heroes);
    heroesRef.current = initHw.heroes;
    setHeroWorlds(initHw.heroWorlds);
    heroWorldsRef.current = initHw.heroWorlds;
    runTelemetryRef.current = createInitialRunTelemetry(initHw.heroes);
    sessionStartMsRef.current = Date.now();
    setGlobalVars(buildInitialGlobalVars(scenario.variables));
    setOpenedChestIds([]);
    setResolvedEventIds([]);
    setDefeatedPlacementIds([]);
    setUnlockedDoorIds([]);
    setRevealedEnemySkills({});
    setDisabledEmitterIds([]);
    setExploredMinimapByMap({});
    setRevealedMinimapIds([]);
    setActiveHazards([]);
    const resetNpcStates = initializeNpcStates(scenario);
    npcStatesRef.current = resetNpcStates;
    setNpcStates(resetNpcStates);
    activeDialoguesRef.current = {};
    setActiveDialogues({});
    setEquippedGear({});

    const rebuiltEnemies =
      multiplayerRole === 'host'
        ? freshMaps.flatMap((m) => {
            const hp = m.placements.find((p) => p.kind === 'hero');
            return buildLiveEnemiesForMap(m, hp ? { x: hp.x, y: hp.y } : spawn);
          })
        : freshMaps[0]
        ? buildLiveEnemiesForMap(freshMaps[0], spawn)
        : [];
    liveEnemiesRef.current = rebuiltEnemies;
    setLiveEnemies(rebuiltEnemies);

    const knownCtrlIds = Array.from(
      new Set([
        localControllerId,
        ...(lobbyStateRef.current?.players.map((p) => p.controllerId) ?? []),
        ...initHw.heroes.map((h) => h.controllerId).filter((id): id is string => Boolean(id)),
      ])
    );
    const resetBags = initializePlayerBags({
      controllerIds: knownCtrlIds,
      hostControllerId: lobbyStateRef.current?.hostControllerId || localControllerId,
      fallbackInventory: [],
      fallbackGold: 0,
    });
    updatePlayerBags(resetBags);
    setBanner('Adventure restarted!');
    if (freshMaps[0]) {
      setCurrentMapId(freshMaps[0].id);
      partyPosRef.current = spawn;
      setPartyPos(spawn);
      playerFacingRef.current = 'E';
      setPlayerFacing('E');
    }
    broadcastWorldSnapshot({
      currentMapId: startMapId,
      heroWorlds: initHw.heroWorlds,
      heroes: initHw.heroes,
      liveEnemies: rebuiltEnemies,
      encounters: {},
      globalVars: buildInitialGlobalVars(scenario.variables),
      openedChestIds: [],
      resolvedEventIds: [],
      defeatedPlacementIds: [],
      unlockedDoorIds: [],
      npcStates: resetNpcStates,
      activeDialogues: {},
      equippedGear: {},
      playerInventories: resetBags.inventories,
      playerGold: resetBags.gold,
      banner: 'Adventure restarted!',
    });
  };

  const buildCurrentMutableWorldState = (): MutableAiWorldState => ({
    liveMaps,
    liveEnemiesCatalog,
    liveChests,
    liveCustomTerrains,
    liveEnemies,
    floorItems,
    currentMapId,
    partyPos: { ...partyPos },
    playerFacing,
    heroes,
    combatants,
    turnIndex,
    globalVars,
    openedChestIds,
    resolvedEventIds,
    defeatedPlacementIds,
    unlockedDoorIds,
    equippedGear,
    partyGold,
    inventory,
  });

  /**
   * Snapshot builder that shares untouched catalogs by reference instead of
   * serializing full map/catalog copies on every AI checkpoint. Because all
   * writers replace arrays (copy-on-write), sharing is safe for undo.
   */
  const buildWorldSnapshot = (
    state: MutableAiWorldState,
    notes: DmWorldNote[],
    label: string
  ): AiWorldSnapshot => {
    const dirty = staticDirtyRef.current;
    const {
      liveMaps: stateMaps,
      liveEnemiesCatalog: stateCatalog,
      liveChests: stateChests,
      liveCustomTerrains: stateTerrains,
      ...dynamic
    } = state;
    return {
      id: `snap_${Date.now().toString(36)}`,
      label,
      createdAt: new Date().toISOString(),
      ...(JSON.parse(JSON.stringify(dynamic)) as typeof dynamic),
      liveMaps: dirty.maps ? (JSON.parse(JSON.stringify(stateMaps)) as ScenarioMap[]) : stateMaps,
      liveEnemiesCatalog: dirty.enemiesCatalog
        ? (JSON.parse(JSON.stringify(stateCatalog)) as Monster[])
        : stateCatalog,
      liveChests: dirty.chests ? (JSON.parse(JSON.stringify(stateChests)) as Chest[]) : stateChests,
      liveCustomTerrains: dirty.customTerrains
        ? (JSON.parse(JSON.stringify(stateTerrains)) as CustomTerrainDef[])
        : stateTerrains,
      dmWorldNotes: JSON.parse(JSON.stringify(notes)) as DmWorldNote[],
      staticDirty: { ...dirty },
    };
  };

  const handleUndoLastAiEdit = () => {
    if (worldSnapshots.length === 0) return;
    const snap = worldSnapshots[worldSnapshots.length - 1];
    setWorldSnapshots((prev) => prev.slice(0, -1));
    staticDirtyRef.current = snap.staticDirty
      ? { ...snap.staticDirty }
      : { maps: false, enemiesCatalog: false, chests: false, customTerrains: false };
    setLiveMaps(snap.liveMaps);
    setLiveEnemiesCatalog(snap.liveEnemiesCatalog);
    setLiveChests(snap.liveChests);
    setLiveCustomTerrains(snap.liveCustomTerrains);
    setLiveEnemies(snap.liveEnemies);
    liveEnemiesRef.current = snap.liveEnemies;
    setFloorItems(snap.floorItems);
    setCurrentMapId(snap.currentMapId);
    setPartyPos(snap.partyPos);
    partyPosRef.current = snap.partyPos;
    setPlayerFacing(snap.playerFacing);
    setHeroes(snap.heroes);
    if (localEncounterId) {
      setEncounters((prev) => {
        const enc = prev[localEncounterId];
        if (!enc) return prev;
        const next = {
          ...prev,
          [localEncounterId]: { ...enc, combatants: snap.combatants, turnIndex: snap.turnIndex },
        };
        encountersRef.current = next;
        return next;
      });
    }
    setGlobalVars(snap.globalVars);
    setOpenedChestIds(snap.openedChestIds);
    setResolvedEventIds(snap.resolvedEventIds);
    setDefeatedPlacementIds(snap.defeatedPlacementIds);
    setUnlockedDoorIds(snap.unlockedDoorIds);
    setEquippedGear(snap.equippedGear);
    setDmWorldNotes(snap.dmWorldNotes);
    onRestoreState?.(snap.partyGold, snap.inventory);
    setBanner(`Undid AI Edit: "${snap.label}"`);
    setAiMessages((prev) => [
      ...prev,
      {
        id: `sys_${Date.now().toString(36)}`,
        role: 'system',
        text: `Reverted world state to before "${snap.label}".`,
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const maybeUpdateRollingSummary = async (allMsgs: AiDmChatMessage[]) => {
    if (allMsgs.length - lastSummarizedIndex < 10) return;
    const sliceEnd = Math.max(lastSummarizedIndex, allMsgs.length - 10);
    if (sliceEnd <= lastSummarizedIndex) return;
    const older = allMsgs.slice(lastSummarizedIndex, sliceEnd);
    try {
      const nextSum = await requestRollingSummary({
        config: aiConfig,
        previousSummary: rollingSummary,
        olderMessages: older,
      });
      setRollingSummary(nextSum);
      setLastSummarizedIndex(sliceEnd);
    } catch {
      // keep non-fatal if summary summarization fails
    }
  };

  const handleManualOracle = async (locationHint: string) => {
    setAiErrorMsg(null);
    setAiBusyPhase('Rolling 2d6 Oracle...');
    try {
      const oracle = rollWorldOracle();
      audioEngine.playSound('sfx_dice', scenario.mediaPool ?? []);
      const ctxJson = buildWorldContextJson({
        scenarioName: scenario.meta.name,
        worldMarkdown: scenario.worldMarkdown,
        activeMap,
        allMaps: liveMaps,
        partyPos,
        heroes,
        combatants,
        inCombat,
        liveEnemies,
        floorItems,
        inventory,
        partyGold,
        equippedGear,
        globalVars,
        mediaPool: scenario.mediaPool ?? [],
        dmWorldNotes,
        rollingSummary,
        messages: aiMessages,
      });
      const note = await requestOracleNote({
        config: aiConfig,
        locationHint,
        oracleRoll: oracle,
        activeMapId: activeMap?.id ?? currentMapId,
        worldContextJson: ctxJson,
      });
      setDmWorldNotes((prev) => [note, ...prev]);
      setAiMessages((prev) => [
        ...prev,
        {
          id: `sys_${Date.now().toString(36)}`,
          role: 'system',
          text: `2d6 Oracle rolled [${oracle.rolls[0]}+${oracle.rolls[1]}=${oracle.total}] for "${note.locationHint}". Hidden GM World Note recorded behind the screen.`,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setAiErrorMsg((err as Error).message);
    } finally {
      setAiBusyPhase(null);
    }
  };

  const handleAiDmAction = async (actionText: string, overrideActorId?: string) => {
    if (multiplayerRole === 'peer') {
      if (!p2pSession) return;
      void p2pSession.sendIntent({
        type: 'FreeRoamInteractIntent',
        controllerId: localControllerId,
        heroId: localHeroId,
        interactKind: 'ai_dm_prompt',
        promptText: actionText,
      });
      return;
    }

    const targetId = overrideActorId ?? aiSelectedActorId;
    const actor =
      heroes.find((h) => h.instanceId === targetId && h.currentHp > 0) ??
      combatants.find((c) => c.instanceId === targetId && c.kind === 'hero' && c.currentHp > 0) ??
      (inCombat && activeActor?.kind === 'hero' ? activeActor : undefined) ??
      livingHeroes[0] ??
      heroes[0];
    if (!actor) return;

    setAiErrorMsg(null);
    const playerMsg: AiDmChatMessage = {
      id: `pl_${Date.now().toString(36)}`,
      role: 'player',
      actorName: actor.name,
      text: actionText,
      createdAt: new Date().toISOString(),
    };
    const msgsAfterPlayer = [...aiMessages, playerMsg];
    setAiMessages(msgsAfterPlayer);

    try {
      // Auto-trigger 2d6 Oracle when probing unscripted world features
      const probeKeywords = /(inspect|search|look|peer|examine|climb|descend|enter|open|dig|hatch|sewer|basement|tunnel|attic|crack|passage|hidden|secret|behind)/i;
      const oracle = probeKeywords.test(actionText) ? rollWorldOracle() : undefined;

      const ctxStep1 = buildWorldContextJson({
        scenarioName: scenario.meta.name,
        worldMarkdown: scenario.worldMarkdown,
        activeMap,
        allMaps: liveMaps,
        partyPos,
        heroes,
        combatants,
        inCombat,
        liveEnemies,
        floorItems,
        inventory,
        partyGold,
        equippedGear,
        globalVars,
        mediaPool: scenario.mediaPool ?? [],
        dmWorldNotes,
        rollingSummary,
        messages: msgsAfterPlayer,
      });

      setAiBusyPhase('Step 1: Evaluating stakes & world reality...');
      const step1 = await requestStep1Check({
        config: aiConfig,
        actor,
        actionText,
        oracleRoll: oracle,
        worldContextJson: ctxStep1,
      });

      // Establish hidden world truth BEFORE any dice roll resolves
      let updatedNotes = dmWorldNotes;
      if (step1.newWorldNote) {
        const usedOracle = oracle ?? rollWorldOracle();
        const note: DmWorldNote = {
          id: `note_${Date.now().toString(36)}`,
          mapId: activeMap?.id ?? currentMapId,
          locationHint: step1.newWorldNote.locationHint,
          oracleRolls: usedOracle.rolls,
          oracleTotal: usedOracle.total,
          oracleGuide: usedOracle.guide,
          truth: step1.newWorldNote.truth,
          createdAt: new Date().toISOString(),
        };
        updatedNotes = [note, ...dmWorldNotes];
        setDmWorldNotes(updatedNotes);
      }

      if (!step1.plausible) {
        const rejMsg: AiDmChatMessage = {
          id: `dm_${Date.now().toString(36)}`,
          role: 'dm',
          text: step1.rejectionReason || 'That action is not physically possible right now.',
          createdAt: new Date().toISOString(),
        };
        const nextMsgs = [...msgsAfterPlayer, rejMsg];
        setAiMessages(nextMsgs);
        return;
      }

      setAiBusyPhase('Rolling check...');
      const outcome = executeAiDmCheck(step1, actor, globalVars);
      if (outcome.checkType === 'coin_flip') {
        audioEngine.playSound('sfx_coin', scenario.mediaPool ?? []);
      } else if (outcome.checkType === 'dice_d20') {
        audioEngine.playSound('sfx_dice', scenario.mediaPool ?? []);
      }

      setAiBusyPhase('Step 2: Resolving consequences...');
      const ctxStep2 = buildWorldContextJson({
        scenarioName: scenario.meta.name,
        worldMarkdown: scenario.worldMarkdown,
        activeMap,
        allMaps: liveMaps,
        partyPos,
        heroes,
        combatants,
        inCombat,
        liveEnemies,
        floorItems,
        inventory,
        partyGold,
        equippedGear,
        globalVars,
        mediaPool: scenario.mediaPool ?? [],
        dmWorldNotes: updatedNotes,
        rollingSummary,
        messages: msgsAfterPlayer,
      });

      const step2 = await requestStep2Resolution({
        config: aiConfig,
        actor,
        actionText,
        step1,
        outcome,
        worldContextJson: ctxStep2,
      });

      if (step2.newWorldNote) {
        const usedOracle = oracle ?? rollWorldOracle();
        const note2: DmWorldNote = {
          id: `note_${Date.now().toString(36)}`,
          mapId: activeMap?.id ?? currentMapId,
          locationHint: step2.newWorldNote.locationHint,
          oracleRolls: usedOracle.rolls,
          oracleTotal: usedOracle.total,
          oracleGuide: usedOracle.guide,
          truth: step2.newWorldNote.truth,
          createdAt: new Date().toISOString(),
        };
        updatedNotes = [note2, ...updatedNotes];
        setDmWorldNotes(updatedNotes);
      }

      // Auto-inject hazard damage if AI omitted MODIFY_ENTITY_HP on failed check with hazard damage
      const mutations = [...step2.mutations];
      if (!outcome.success && (outcome.failDamageRolled ?? 0) > 0) {
        const alreadyHurt = mutations.some(
          (m) => m.type === 'MODIFY_ENTITY_HP' && m.targetKind === 'hero' && (m.delta ?? 0) < 0
        );
        if (!alreadyHurt) {
          const alivePool = livingHeroes.length > 0 ? livingHeroes : heroes;
          const failTargetMode = step1.failTarget ?? 'actor';
          if (failTargetMode === 'all_allies') {
            for (const h of alivePool) {
              mutations.push({
                type: 'MODIFY_ENTITY_HP',
                targetKind: 'hero',
                targetId: h.instanceId,
                targetName: h.name,
                delta: -(outcome.failDamageRolled ?? 0),
                reason: `${outcome.failDamageNotation || 'Hazard'} fail damage`,
              });
            }
          } else if (failTargetMode === 'random_ally') {
            const others = alivePool.filter((h) => h.instanceId !== actor.instanceId);
            const pool = others.length > 0 ? others : alivePool;
            const picked = pool[Math.floor(Math.random() * pool.length)] ?? actor;
            mutations.push({
              type: 'MODIFY_ENTITY_HP',
              targetKind: 'hero',
              targetId: picked.instanceId,
              targetName: picked.name,
              delta: -(outcome.failDamageRolled ?? 0),
              reason: `${outcome.failDamageNotation || 'Hazard'} fail damage`,
            });
          } else {
            mutations.push({
              type: 'MODIFY_ENTITY_HP',
              targetKind: 'hero',
              targetId: actor.instanceId,
              targetName: actor.name,
              delta: -(outcome.failDamageRolled ?? 0),
              reason: `${outcome.failDamageNotation || 'Hazard'} fail damage`,
            });
          }
        }
      }

      let mutationLogs: string[] = [];
      let combatToStart: { enemyId: string; enemyName: string; placementId: string } | undefined;
      let latestState = buildCurrentMutableWorldState();

      if (mutations.length > 0) {
        // Push snapshot before applying mutations (shares unchanged catalogs).
        const snap = buildWorldSnapshot(latestState, updatedNotes, actionText.slice(0, 36));
        setWorldSnapshots((prev) => [...prev.slice(-19), snap]);

        const previousStatic = {
          liveMaps: latestState.liveMaps,
          liveEnemiesCatalog: latestState.liveEnemiesCatalog,
          liveChests: latestState.liveChests,
          liveCustomTerrains: latestState.liveCustomTerrains,
        };
        const applied = applyAiDmMutations(mutations, latestState, scenario.rules, scenario.mediaPool ?? []);
        latestState = applied.nextState;
        mutationLogs = applied.logs;
        combatToStart = applied.startCombatWithEnemy;

        // Restore references for catalogs the mutation did not touch so the
        // deep-clone done by applyAiDmMutations does not leak into state.
        if (!applied.touched.maps) latestState = { ...latestState, liveMaps: previousStatic.liveMaps };
        if (!applied.touched.enemiesCatalog) {
          latestState = { ...latestState, liveEnemiesCatalog: previousStatic.liveEnemiesCatalog };
        }
        if (!applied.touched.chests) latestState = { ...latestState, liveChests: previousStatic.liveChests };
        if (!applied.touched.customTerrains) {
          latestState = { ...latestState, liveCustomTerrains: previousStatic.liveCustomTerrains };
        }
        if (applied.touched.maps) staticDirtyRef.current.maps = true;
        if (applied.touched.enemiesCatalog) staticDirtyRef.current.enemiesCatalog = true;
        if (applied.touched.chests) staticDirtyRef.current.chests = true;
        if (applied.touched.customTerrains) staticDirtyRef.current.customTerrains = true;

        if (applied.touched.maps) setLiveMaps(latestState.liveMaps);
        if (applied.touched.enemiesCatalog) setLiveEnemiesCatalog(latestState.liveEnemiesCatalog);
        if (applied.touched.chests) setLiveChests(latestState.liveChests);
        if (applied.touched.customTerrains) setLiveCustomTerrains(latestState.liveCustomTerrains);
        setLiveEnemies(latestState.liveEnemies);
        liveEnemiesRef.current = latestState.liveEnemies;
        setFloorItems(latestState.floorItems);
        setCurrentMapId(latestState.currentMapId);
        setPartyPos(latestState.partyPos);
        partyPosRef.current = latestState.partyPos;
        setPlayerFacing(latestState.playerFacing);
        setHeroes(latestState.heroes);
        setCombatants(latestState.combatants);
        setGlobalVars(latestState.globalVars);
        setUnlockedDoorIds(latestState.unlockedDoorIds);
        setEquippedGear(latestState.equippedGear);
        onRestoreState?.(latestState.partyGold, latestState.inventory);

        playScriptSounds(applied.soundTriggers);
        if (applied.bgmTrigger) {
          audioEngine.startBgm(applied.bgmTrigger, scenario.mediaPool ?? []);
        }
      }

      const dmMsg: AiDmChatMessage = {
        id: `dm_${Date.now().toString(36)}`,
        role: 'dm',
        text: step2.narration,
        createdAt: new Date().toISOString(),
        checkOutcome: outcome,
        mutationLogs,
      };
      const finalMsgs = [...msgsAfterPlayer, dmMsg];
      setAiMessages(finalMsgs);

      onLog({
        category: outcome.checkType === 'coin_flip' ? 'coin_toss' : outcome.checkType === 'dice_d20' ? 'dice_luck' : 'system',
        title: `AI GM: ${actor.name} — ${actionText.slice(0, 42)}`,
        details: [step2.narration, ...mutationLogs],
      });

      const placedEnemy =
        !combatToStart && step2.startCombatWithPlacementId
          ? latestState.liveEnemies.find((e) => e.id === step2.startCombatWithPlacementId)
          : undefined;

      if (combatToStart && !inCombat) {
        startCombatWithEnemyIds(
          [combatToStart.enemyId],
          combatToStart.enemyName,
          'none',
          combatToStart.placementId,
          latestState.liveEnemiesCatalog,
          latestState.heroes
        );
      } else if (placedEnemy && !inCombat) {
        startCombatWithEnemyIds(
          placedEnemy.enemyIds,
          placedEnemy.label,
          'none',
          placedEnemy.id,
          latestState.liveEnemiesCatalog,
          latestState.heroes
        );
      } else if (inCombat && step2.consumeCombatTurn && activeActor?.kind === 'hero') {
        runLifecycleAndAdvance(activeActor, latestState.combatants, latestState.globalVars);
      }

      broadcastWorldSnapshot({
        aiMessages: finalMsgs,
        dmWorldNotes: updatedNotes,
        liveEnemies: latestState.liveEnemies,
        floorItems: latestState.floorItems,
        heroes: latestState.heroes,
        globalVars: latestState.globalVars,
        unlockedDoorIds: latestState.unlockedDoorIds,
        equippedGear: latestState.equippedGear,
        partyGold: latestState.partyGold,
        inventory: latestState.inventory,
      });

      void maybeUpdateRollingSummary(finalMsgs);
    } catch (err) {
      setAiErrorMsg((err as Error).message);
    } finally {
      setAiBusyPhase(null);
    }
  };

  const activeCombatPlacement = localEncounter?.placementId
    ? activeMap?.placements.find((p) => p.id === localEncounter.placementId)
    : undefined;
  const isBossCombat =
    localEncounter?.isBoss ||
    activeCombatPlacement?.ambushable === false ||
    combatants.some((c) => {
      if (c.kind !== 'monster') return false;
      const tmpl = liveEnemiesCatalog.find((e) => e.id === c.sourceId);
      return tmpl?.tier === 'boss' || tmpl?.encounterBehavior === 'direct_fight';
    });

  const handleBossReadyAction = (
    action: 'ready' | 'start_now' | 'cancel',
    info?: {
      placementId: string;
      mapId: string;
      enemyIds: string[];
      enemyName: string;
      heroId: string;
    }
  ) => {
    const cur = bossReadyCheckRef.current;
    if (multiplayerRole === 'peer') {
      const payload = info ?? (cur ? { ...cur, heroId: localHeroId } : null);
      if (!payload || !p2pSession) return;
      void p2pSession.sendIntent({
        type: 'BossReadyIntent',
        controllerId: localControllerId,
        heroId: payload.heroId || localHeroId,
        placementId: payload.placementId,
        mapId: payload.mapId,
        enemyIds: payload.enemyIds,
        enemyName: payload.enemyName,
        action,
      });
      return;
    }

    if (action === 'cancel') {
      bossReadyCheckRef.current = null;
      setBossReadyCheck(null);
      broadcastWorldSnapshot({ bossReadyCheck: null, includeStaticWorld: false });
      return;
    }

    if (action === 'start_now') {
      const target = cur ?? (info ? { ...info, readyHeroIds: [info.heroId], initiatorHeroId: info.heroId } : null);
      if (!target) return;
      bossReadyCheckRef.current = null;
      setBossReadyCheck(null);
      startCombatWithEnemyIds(
        target.enemyIds,
        target.enemyName,
        'none',
        target.placementId,
        undefined,
        undefined,
        target.initiatorHeroId,
        undefined,
        target.readyHeroIds
      );
      return;
    }

    // action === 'ready'
    const actorHeroId = info?.heroId || localHeroId;
    const base =
      cur ??
      (info
        ? {
            placementId: info.placementId,
            mapId: info.mapId,
            enemyIds: info.enemyIds,
            enemyName: info.enemyName,
            readyHeroIds: [],
            initiatorHeroId: actorHeroId,
          }
        : null);
    if (!base) return;
    const nextReady = base.readyHeroIds.includes(actorHeroId)
      ? base.readyHeroIds
      : [...base.readyHeroIds, actorHeroId];
    const freeHeroCount = Object.values(heroWorldsRef.current).filter(
      (hw) => hw.encounterId === null
    ).length;

    if (nextReady.length >= Math.max(1, freeHeroCount)) {
      bossReadyCheckRef.current = null;
      setBossReadyCheck(null);
      startCombatWithEnemyIds(
        base.enemyIds,
        base.enemyName,
        'none',
        base.placementId,
        undefined,
        undefined,
        base.initiatorHeroId,
        undefined,
        nextReady
      );
    } else {
      const nextCheck = { ...base, readyHeroIds: nextReady };
      bossReadyCheckRef.current = nextCheck;
      setBossReadyCheck(nextCheck);
      broadcastWorldSnapshot({ bossReadyCheck: nextCheck, includeStaticWorld: false });
    }
  };

  const executeEscapeAttempt = (encId: string, escapingHeroId: string) => {
    const targetEnc = encountersRef.current[encId];
    if (!targetEnc) return;
    const encHeroes = targetEnc.combatants.filter((c) => c.kind === 'hero');
    const encLivingHeroes = encHeroes.filter((c) => c.currentHp > 0);
    const encEnemies = targetEnc.combatants.filter((c) => c.kind === 'monster');
    const encLivingEnemies = encEnemies.filter((c) => c.currentHp > 0);
    const escapingActor = targetEnc.combatants.find((c) => c.instanceId === escapingHeroId);
    if (!escapingActor || escapingActor.kind !== 'hero') return;

    const encIsBoss =
      targetEnc.isBoss ||
      encEnemies.some((c) => {
        const tmpl = liveEnemiesCatalog.find((e) => e.id === c.sourceId);
        return tmpl?.tier === 'boss' || tmpl?.encounterBehavior === 'direct_fight';
      });
    if (encIsBoss) return;

    const totalHeroes = Math.max(1, encHeroes.length);
    const totalEnemies = Math.max(1, encEnemies.length);
    const allyLivingPct = (encLivingHeroes.length / totalHeroes) * 100;
    const enemyLivingPct = (encLivingEnemies.length / totalEnemies) * 100;
    const avgHeroLv = encHeroes.reduce((s, h) => s + (h.level ?? 1), 0) / totalHeroes;
    const avgEnemyLv = encEnemies.reduce((s, e) => s + (e.level ?? 1), 0) / totalEnemies;
    const chancePct = Math.max(
      10,
      Math.min(95, Math.round(50 + (allyLivingPct - enemyLivingPct) * 0.35 + (avgHeroLv - avgEnemyLv) * 6))
    );

    const flip = tossCoin(Math.random, chancePct);
    recordCoinFlipTelemetry(runTelemetryRef.current, flip, escapingActor);
    const succeeded = flip === 'Heads';
    const escapedPlacementId = targetEnc.placementId;
    const escapeLuckEvents: LuckEvent[] = [
      { kind: 'coin', result: flip, chancePct, label: `Escape (${chancePct}% Heads)` },
    ];

    const finishEscape = () => {
      const latestEnc = encountersRef.current[encId];
      if (!latestEnc) return;

      if (succeeded) {
        const remainingHeroes = latestEnc.combatants.filter(
          (c) => c.kind === 'hero' && c.instanceId !== escapingHeroId
        );
        const remainingLivingHeroes = remainingHeroes.filter((c) => c.currentHp > 0);
        const encEnded = multiplayerRole === 'singleplayer' || remainingLivingHeroes.length === 0;

        const combatantHeroMap = new Map<string, CombatantState>();
        for (const c of latestEnc.combatants) {
          if (c.kind === 'hero') combatantHeroMap.set(c.instanceId, c);
        }

        const nextHeroWorlds = { ...heroWorldsRef.current };
        for (const [hid, hw] of Object.entries(nextHeroWorlds)) {
          if (hid === escapingHeroId || (encEnded && hw.encounterId === encId)) {
            nextHeroWorlds[hid] = { ...hw, encounterId: null };
          }
        }
        const nextHeroes = heroesRef.current.map((h) => {
          const synced = combatantHeroMap.get(h.instanceId) ?? h;
          const shouldClear = h.instanceId === escapingHeroId || (encEnded && synced.encounterId === encId);
          return shouldClear ? { ...synced, encounterId: null } : synced;
        });

        let nextDefeated = defeatedPlacementIdsRef.current;
        const nextEncounters = { ...encountersRef.current };
        let escapeMsg = `${escapingActor.name} escaped from battle!`;

        if (!encEnded) {
          // Only the escaping player leaves; other player(s) remain in combat!
          escapedFromEncounterRef.current.set(`${escapingHeroId}:${encId}`, performance.now());
          const nextCombatants = latestEnc.combatants.filter(
            (c) => c.instanceId !== escapingHeroId
          );
          let nextTurnIdx = Math.min(latestEnc.turnIndex, Math.max(0, nextCombatants.length - 1));
          for (let step = 0; step < nextCombatants.length; step++) {
            const cand = (nextTurnIdx + step) % nextCombatants.length;
            if (nextCombatants[cand] && nextCombatants[cand].currentHp > 0) {
              nextTurnIdx = cand;
              break;
            }
          }
          nextEncounters[encId] = {
            ...latestEnc,
            combatants: nextCombatants,
            turnIndex: nextTurnIdx,
            actionSeq: latestEnc.actionSeq + 1,
          };
        } else {
          // Last hero escaped (or singleplayer full-party escape): end encounter
          if (escapedPlacementId && !encIsBoss && !nextDefeated.includes(escapedPlacementId)) {
            nextDefeated = [...nextDefeated, escapedPlacementId];
            defeatedPlacementIdsRef.current = nextDefeated;
            setDefeatedPlacementIds(nextDefeated);
          }
          delete nextEncounters[encId];
          escapeMsg = 'Escaped from battle!';
        }

        encountersRef.current = nextEncounters;
        setEncounters(nextEncounters);
        heroWorldsRef.current = nextHeroWorlds;
        setHeroWorlds(nextHeroWorlds);
        heroesRef.current = nextHeroes;
        setHeroes(nextHeroes);
        if (escapingHeroId === localHeroId || encEnded) {
          setPendingTargetAction(null);
          setPendingConfirmSkill(null);
          setEscapeBonusQueue(null);
          setCombatEntryTag(null);
        }
        setBanner(escapeMsg);
        onLog({
          category: 'coin_toss',
          title: `${escapingActor.name} Escaped Battle (${chancePct}% Heads -> HEADS)`,
          details: [
            `Allies: ${encLivingHeroes.length}/${totalHeroes} (${Math.round(allyLivingPct)}%) vs Enemies: ${encLivingEnemies.length}/${totalEnemies} (${Math.round(enemyLivingPct)}%), Lv gap ${(avgHeroLv - avgEnemyLv).toFixed(1)}`,
            !encEnded && remainingLivingHeroes.length > 0
              ? `${remainingLivingHeroes.length} ally hero(es) remain in combat.`
              : 'Party retreated safely to explore the map.',
          ],
        });
        broadcastWorldSnapshot({
          heroWorlds: nextHeroWorlds,
          heroes: nextHeroes,
          encounters: nextEncounters,
          defeatedPlacementIds: nextDefeated,
          banner: escapeMsg,
        });
      } else {
        const bonusIds = encLivingEnemies.map((e) => e.instanceId);
        const failMsg = `${escapingActor.name}'s escape failed (${chancePct}% Heads -> TAILS)! Enemies get 1 bonus turn!`;
        setBanner(failMsg);
        onLog({
          category: 'coin_toss',
          title: `${escapingActor.name} Escape Failed (${chancePct}% Heads -> TAILS)`,
          details: [
            `Allies: ${encLivingHeroes.length}/${totalHeroes} (${Math.round(allyLivingPct)}%) vs Enemies: ${encLivingEnemies.length}/${totalEnemies} (${Math.round(enemyLivingPct)}%), Lv gap ${(avgHeroLv - avgEnemyLv).toFixed(1)}`,
            `${bonusIds.length} living enemy unit(s) get 1 bonus turn before ${escapingActor.name} acts.`,
          ],
        });
        if (bonusIds.length > 0) {
          if (encId === effectiveEncounterId) {
            setEscapeBonusQueue({ enemyIds: bonusIds, returnTurnIndex: latestEnc.turnIndex });
          } else {
            escapeBonusByEncounterRef.current[encId] = {
              enemyIds: bonusIds,
              returnTurnIndex: latestEnc.turnIndex,
            };
            setEncounters({ ...encountersRef.current });
          }
        }
      }
    };

    if (encId === effectiveEncounterId) {
      playLuckAnimation(escapingActor.name, 'Escape Attempt', escapeLuckEvents, finishEscape);
    } else {
      broadcastWorldSnapshot({
        lastLuckAnim: {
          id: `luck_esc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          encounterId: encId,
          actorName: escapingActor.name,
          skillName: 'Escape Attempt',
          events: escapeLuckEvents,
          at: Date.now(),
        },
        includeStaticWorld: false,
      });
      window.setTimeout(finishEscape, 1020);
    }
  };

  const handleEscapeBattle = () => {
    if (
      !localEncounterId ||
      !inCombat ||
      isBossCombat ||
      battleAnim ||
      luckAnim ||
      actionBusy ||
      escapeBonusQueue ||
      !isLocalPlayersTurn ||
      activeActor?.kind !== 'hero'
    ) {
      return;
    }
    setPendingTargetAction(null);
    setPendingConfirmSkill(null);

    if (multiplayerRole === 'peer') {
      void p2pSession?.sendIntent({
        type: 'CombatActionIntent',
        controllerId: localControllerId,
        encounterId: localEncounterId,
        actorInstanceId: activeActor.instanceId,
        action: { kind: 'escape' },
      });
      return;
    }

    executeEscapeAttempt(localEncounterId, activeActor.instanceId);
  };

  // Host-authoritative PeerIntent handler
  const handlePeerIntentRef = useRef<(intent: PeerIntent, peerId: string) => void>(() => {});
  handlePeerIntentRef.current = (intent: PeerIntent, peerId: string) => {
    if (multiplayerRole !== 'host') return;
    const reject = (reason: string) => {
      void p2pSession?.sendBroadcast(
        { type: 'IntentRejected', targetControllerId: intent.controllerId, reason },
        peerId
      );
    };

    const verifyPeerControllerOwnership = (controllerId: string): boolean => {
      const curLobby = lobbyStateRef.current;
      if (!curLobby) return true;
      return curLobby.players.some(
        (p) => p.peerId === peerId && p.controllerId === controllerId
      );
    };

    if (intent.type === 'BossReadyIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      const hw = heroWorldsRef.current[intent.heroId];
      if (!hw || hw.controllerId !== intent.controllerId) {
        reject('Invalid hero controller for BossReadyIntent');
        return;
      }
      handleBossReadyAction(intent.action, {
        placementId: intent.placementId,
        mapId: intent.mapId,
        enemyIds: intent.enemyIds,
        enemyName: intent.enemyName,
        heroId: intent.heroId,
      });
      return;
    }

    if (intent.type === 'SwordSwingIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      const hw = heroWorldsRef.current[intent.heroId];
      if (!hw || hw.controllerId !== intent.controllerId) {
        reject('Invalid hero controller for SwordSwingIntent');
        return;
      }
      const swingTs = Date.now();
      const nextSwings = {
        ...swordSwingsByHeroRef.current,
        [intent.heroId]: { facing: intent.facing, at: swingTs },
      };
      swordSwingsByHeroRef.current = nextSwings;
      setSwordSwingsByHero(nextSwings);
      broadcastWorldSnapshot({ swordSwings: nextSwings, includeStaticWorld: false });
      window.setTimeout(() => {
        setSwordSwingsByHero((cur) => {
          const entry = cur[intent.heroId];
          if (!entry || entry.at !== swingTs) return cur;
          const copy = { ...cur };
          delete copy[intent.heroId];
          swordSwingsByHeroRef.current = copy;
          return copy;
        });
      }, 360);

      if (hw.encounterId === null) {
        const [fxDir, fyDir] = FACING_VEC[intent.facing];
        const hitFoe = liveEnemiesRef.current.find((foe) => {
          if (foe.mapId && foe.mapId !== hw.mapId) return false;
          if (defeatedPlacementIdsRef.current.includes(foe.id)) return false;
          const dx = foe.x - hw.x;
          const dy = foe.y - hw.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1.55) return false;
          const dot = dx * fxDir + dy * fyDir;
          return dist < 0.75 || dot >= 0.15 * dist;
        });
        if (hitFoe) {
          const isBossFoe = isBossEnemyIds(hitFoe.enemyIds);
          const advMode: 'hero' | 'none' =
            hitFoe.ambushable && !isBossFoe && !hitFoe.chasing ? 'hero' : 'none';
          const reason =
            advMode === 'hero' ? `${hitFoe.label} (AMBUSH!)` : hitFoe.label;
          startCombatWithEnemyIds(
            hitFoe.enemyIds,
            reason,
            advMode,
            hitFoe.id,
            undefined,
            undefined,
            hw.heroId,
            { x: Math.round(hitFoe.x), y: Math.round(hitFoe.y) }
          );
        }
      }
      return;
    }

    if (intent.type === 'MoveIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      const hw = heroWorldsRef.current[intent.heroId];
      if (!hw || hw.controllerId !== intent.controllerId) {
        reject('Invalid hero controller for MoveIntent');
        return;
      }
      if (hw.encounterId !== null) {
        reject('Cannot move while locked in combat');
        return;
      }
      if (
        Object.values(activeDialoguesRef.current).some(
          (s) => s.initiatorControllerId === intent.controllerId
        )
      ) {
        reject('Cannot move while speaking with an NPC');
        return;
      }
      if (intent.mapId !== hw.mapId) {
        reject('Invalid mapId for MoveIntent');
        return;
      }
      const moveMap =
        latestWorldSnapshotDataRef.current.liveMaps.find((m) => m.id === intent.mapId) ??
        activeMapRef.current;
      if (moveMap && !canStandAt(intent.x, intent.y, moveMap)) {
        reject('Blocked or out-of-bounds MoveIntent');
        return;
      }
      const nextHw: HeroWorldState = {
        ...hw,
        mapId: intent.mapId,
        x: intent.x,
        y: intent.y,
        facing: intent.facing,
      };
      const nextHeroWorlds = { ...heroWorldsRef.current, [intent.heroId]: nextHw };
      heroWorldsRef.current = nextHeroWorlds;
      setHeroWorlds(nextHeroWorlds);
      peerHeroWorldsDirtyRef.current = true;

      if (moveMap) {
        const tileX = Math.floor(intent.x + 0.5);
        const tileY = Math.floor(intent.y + 0.5);
        const tileKey = `${moveMap.id}:${tileX}_${tileY}`;
        const tile = moveMap.tiles[tileY * moveMap.width + tileX];
        const nowMs = performance.now();
        if (tile === 'trap') {
          if (lastTrapTileByHeroRef.current[intent.heroId] !== tileKey) {
            lastTrapTileByHeroRef.current[intent.heroId] = tileKey;
            const roll = rollDice(20, 1, 0, 'normal', 12);
            const peerHero = heroesRef.current.find((h) => h.instanceId === intent.heroId);
            if (roll.success) {
              broadcastWorldSnapshot({
                banner: `${peerHero?.name ?? 'Hero'} dodged a trap at (${tileX},${tileY})! (Roll ${roll.total})`,
                includeStaticWorld: false,
              });
            } else {
              const dmg = randomInt(3, 5);
              if (peerHero) {
                recordDirectHeroDamage(runTelemetryRef.current, peerHero, Math.min(peerHero.currentHp, dmg), 0);
              }
              const damagedHeroes = heroesRef.current.map((h) =>
                h.instanceId === intent.heroId && h.currentHp > 0
                  ? { ...h, currentHp: Math.max(0, h.currentHp - dmg) }
                  : h
              );
              heroesRef.current = damagedHeroes;
              setHeroes(damagedHeroes);
              broadcastWorldSnapshot({
                heroes: damagedHeroes,
                banner: `${peerHero?.name ?? 'Hero'} triggered a trap at (${tileX},${tileY}) for ${dmg} damage!`,
                includeStaticWorld: false,
              });
            }
          }
        } else {
          lastTrapTileByHeroRef.current[intent.heroId] = null;
        }

        const ct = latestWorldSnapshotDataRef.current.liveCustomTerrains.find((c) => c.id === tile);
        if (ct && ((ct.damageOnTouch ?? 0) > 0 || (ct.onTouchBlocks?.length ?? 0) > 0)) {
          const cdMs = (ct.touchCooldownSec ?? 0) * 1000;
          const prevTouch = lastTerrainTouchByHeroRef.current[intent.heroId];
          const shouldTrigger =
            !prevTouch || prevTouch.key !== tileKey || (cdMs > 0 && nowMs - prevTouch.at >= cdMs);
          if (shouldTrigger) {
            lastTerrainTouchByHeroRef.current[intent.heroId] = { key: tileKey, at: nowMs };
            const peerHero = heroesRef.current.find((h) => h.instanceId === intent.heroId);
            let nextPeerHeroes = heroesRef.current;
            let nextGvars = globalVarsRef.current;
            let touchBanner = '';
            if ((ct.damageOnTouch ?? 0) > 0 && peerHero && peerHero.currentHp > 0) {
              const dmg = ct.damageOnTouch ?? 0;
              recordDirectHeroDamage(runTelemetryRef.current, peerHero, Math.min(peerHero.currentHp, dmg), 0);
              nextPeerHeroes = nextPeerHeroes.map((h) =>
                h.instanceId === intent.heroId ? { ...h, currentHp: Math.max(0, h.currentHp - dmg) } : h
              );
              touchBanner = `${peerHero.name} took ${dmg} damage from ${ct.name}!`;
            }
            if (ct.onTouchBlocks && ct.onTouchBlocks.length > 0 && peerHero) {
              const res = executeEffectBlocks(
                ct.onTouchBlocks,
                peerHero.instanceId,
                peerHero.instanceId,
                nextPeerHeroes,
                Math.random,
                nextGvars,
                getBagForController(intent.controllerId)
              );
              nextPeerHeroes = res.updatedCombatants;
              nextGvars = res.updatedGlobalVars;
              if (res.goldDelta !== 0) awardForController(intent.controllerId, res.goldDelta, []);
              if (res.logs.length > 0) touchBanner = `${ct.name}: ${res.logs[0]}`;
              consumeScriptResultTelemetry(res, peerHero, nextPeerHeroes);
            }
            heroesRef.current = nextPeerHeroes;
            setHeroes(nextPeerHeroes);
            globalVarsRef.current = nextGvars;
            setGlobalVars(nextGvars);
            if (touchBanner) {
              broadcastWorldSnapshot({
                heroes: nextPeerHeroes,
                globalVars: nextGvars,
                banner: touchBanner,
                includeStaticWorld: false,
              });
            }
          }
        } else {
          lastTerrainTouchByHeroRef.current[intent.heroId] = null;
        }
      }

      let curEncounters = encountersRef.current;
      let encUpdated = false;
      for (const enc of Object.values(curEncounters)) {
        if (enc.mapId !== intent.mapId || enc.victoryResult != null) continue;
        const joinRes = enqueueHeroTileJoiner(enc, nextHw, DEFAULT_TILE_CONTACT_RADIUS);
        if (joinRes.enqueued) {
          curEncounters = { ...curEncounters, [enc.encounterId]: joinRes.encounter };
          encUpdated = true;
        }
      }
      if (encUpdated) {
        encountersRef.current = curEncounters;
        setEncounters(curEncounters);
        peerHeroWorldsDirtyRef.current = false;
        broadcastWorldSnapshot({
          heroWorlds: nextHeroWorlds,
          encounters: curEncounters,
          includeStaticWorld: false,
        });
      }
      return;
    }

    if (intent.type === 'CombatActionIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      if (intent.action.kind === 'equip') {
        const equipAction = intent.action;
        const hero = heroesRef.current.find((h) => h.instanceId === equipAction.heroInstanceId);
        if (!hero || hero.controllerId !== intent.controllerId) {
          reject('You do not control that hero');
          return;
        }
        if (hero.encounterId) {
          reject('Cannot change equipment during combat');
          return;
        }
        const awarded = getBagForController(intent.controllerId).find(
          (e) => e.item.id === equipAction.itemId
        );
        if (!awarded) {
          reject('Item not found in your bag');
          return;
        }
        equipItemOnHero(awarded, hero.instanceId, intent.controllerId);
        return;
      }
      if (intent.action.kind === 'unequip') {
        const unequipAction = intent.action;
        const hero = heroesRef.current.find((h) => h.instanceId === unequipAction.heroInstanceId);
        if (!hero || hero.controllerId !== intent.controllerId) {
          reject('You do not control that hero');
          return;
        }
        if (hero.encounterId) {
          reject('Cannot unequip equipment during combat');
          return;
        }
        unequipItemFromHero(hero.instanceId, unequipAction.slot, intent.controllerId);
        return;
      }

      const enc = encountersRef.current[intent.encounterId];
      if (!enc) {
        reject('Encounter not found');
        return;
      }
      if (
        inFlightEncounterActionsRef.current.has(enc.encounterId) ||
        (enc.encounterId === effectiveEncounterId && Boolean(actionRef.current))
      ) {
        reject('Action already in progress');
        return;
      }
      const actor = enc.combatants[enc.turnIndex];
      if (!actor || actor.instanceId !== intent.actorInstanceId || actor.controllerId !== intent.controllerId) {
        reject('Not your turn');
        return;
      }

      if (intent.action.kind === 'skill') {
        const skillId = intent.action.skillId;
        const skill = actor.skills.find((s) => s.id === skillId);
        if (!skill) {
          reject('Skill not found');
          return;
        }
        const cdLeft = actor.skillCooldowns?.[skill.id] ?? 0;
        if (cdLeft > 0) {
          reject(`${skill.name} is on cooldown (${cdLeft}T remaining)`);
          return;
        }
        const cost = skill.spCost ?? 0;
        const mCost = skill.manaCost ?? 0;
        if ((cost > 0 && (actor.currentSp ?? actor.maxSp ?? 100) < cost) || (actor.currentMana ?? 50) < mCost) {
          reject('Insufficient SP or Mana');
          return;
        }
        inFlightEncounterActionsRef.current.add(enc.encounterId);
        const targetId = intent.action.targetInstanceId;
        const withSpSpent = enc.combatants.map((c) =>
          c.instanceId === actor.instanceId
            ? {
                ...c,
                currentSp: clampSp((c.currentSp ?? c.maxSp ?? 100) - cost, c.minSp ?? 0, c.maxSp ?? 100),
                currentMana: Math.max(0, (c.currentMana ?? 50) - mCost),
                ...(skill.cooldownTurns && skill.cooldownTurns > 0
                  ? { skillCooldowns: { ...(c.skillCooldowns ?? {}), [skill.id]: skill.cooldownTurns + 1 } }
                  : {}),
              }
            : c
        );
        const peerAtkType: SkillAttackType =
          skill.attackType ??
          (skill.target === 'single_monster' || skill.target === 'random_monster' || skill.target === 'all_monsters' || skill.target === 'random_all'
            ? 'melee'
            : 'support');

        if (enc.encounterId === effectiveEncounterId) {
          void executeCombatSkillTurn({
            encounterId: enc.encounterId,
            actor,
            skill,
            targetId,
            attackType: peerAtkType,
            effectBlocks: expandSkillBlocksForTarget(skill.blocks, skill.target),
            beforeUnits: enc.combatants,
            withSpentUnits: withSpSpent,
            globalVarsSnapshot: globalVarsRef.current,
            bagForActor: getBagForController(intent.controllerId),
            onImpactCommit: (res) => {
              const cc = consumeScriptResultTelemetry(res, actor, res.updatedCombatants);
              if (res.goldDelta !== 0) awardForController(intent.controllerId, res.goldDelta, []);
              onLog({
                category: 'auto_skill',
                title: `${actor.name} used "${skill.name}"`,
                details: res.logs.length > 0 ? res.logs : ['Executed.'],
              });
              if (cc) {
                inFlightEncounterActionsRef.current.delete(enc.encounterId);
                const nextHeroMap = new Map(res.updatedCombatants.filter((c) => c.kind === 'hero').map((c) => [c.instanceId, c]));
                const merged = heroesRef.current.map((h) => nextHeroMap.get(h.instanceId) ?? h);
                heroesRef.current = merged;
                setHeroes(merged);
                triggerCampaignComplete(cc, { heroes: merged });
                return;
              }
              runLifecycleAndAdvance(actor, res.updatedCombatants, res.updatedGlobalVars, enc.encounterId);
            },
          });
          return;
        }

        const res = executeEffectBlocks(
          expandSkillBlocksForTarget(skill.blocks, skill.target),
          actor.instanceId,
          targetId,
          withSpSpent,
          Math.random,
          globalVarsRef.current,
          getBagForController(intent.controllerId)
        );
        const cc = consumeScriptResultTelemetry(res, actor, res.updatedCombatants);
        if (res.goldDelta !== 0) awardForController(intent.controllerId, res.goldDelta, []);
        onLog({
          category: 'auto_skill',
          title: `${actor.name} used "${skill.name}"`,
          details: res.logs.length > 0 ? res.logs : ['Executed.'],
        });
        if (cc) {
          inFlightEncounterActionsRef.current.delete(enc.encounterId);
          const nextHeroMap = new Map(res.updatedCombatants.filter((c) => c.kind === 'hero').map((c) => [c.instanceId, c]));
          const merged = heroesRef.current.map((h) => nextHeroMap.get(h.instanceId) ?? h);
          heroesRef.current = merged;
          setHeroes(merged);
          triggerCampaignComplete(cc, { heroes: merged });
          return;
        }
        const dispatchPeerCombatAnim = () => {
          broadcastWorldSnapshot({
            lastCombatAnim: {
              id: `anim_peer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              encounterId: enc.encounterId,
              attackerId: actor.instanceId,
              targetId,
              kind: peerAtkType,
              at: Date.now(),
            },
            includeStaticWorld: false,
          });
          window.setTimeout(() => {
            inFlightEncounterActionsRef.current.delete(enc.encounterId);
            runLifecycleAndAdvance(actor, res.updatedCombatants, res.updatedGlobalVars, enc.encounterId);
          }, 220);
        };

        if (res.luckEvents && res.luckEvents.length > 0) {
          broadcastWorldSnapshot({
            lastLuckAnim: {
              id: `luck_peer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              encounterId: enc.encounterId,
              actorName: actor.name,
              skillName: skill.name,
              events: res.luckEvents,
              at: Date.now(),
            },
            includeStaticWorld: false,
          });
          window.setTimeout(dispatchPeerCombatAnim, 1020);
        } else {
          dispatchPeerCombatAnim();
        }
        return;
      }

      if (intent.action.kind === 'escape') {
        executeEscapeAttempt(enc.encounterId, actor.instanceId);
        return;
      }

      if (intent.action.kind === 'item') {
        const itemId = intent.action.itemId;
        const ownerBag = getBagForController(intent.controllerId);
        const awarded = ownerBag.find((e) => e.item.id === itemId);
        if (!awarded) {
          reject('Item not in your bag');
          return;
        }
        if (!isConsumableItem(awarded.item)) {
          reject('Only consumable items can be used during combat');
          return;
        }
        const blocks = awarded.item.useBlocks ?? [];
        const targetId = intent.action.targetInstanceId ?? actor.instanceId;
        const res = executeEffectBlocks(
          blocks,
          actor.instanceId,
          targetId,
          enc.combatants,
          Math.random,
          globalVarsRef.current,
          ownerBag
        );
        const consumeRes = consumeForController(intent.controllerId, awarded.item.id, 1);
        if (!consumeRes.consumed) {
          reject('Item no longer available');
          return;
        }
        let latestBags = consumeRes.nextBags;
        const cc = consumeScriptResultTelemetry(res, actor, res.updatedCombatants);
        if (res.goldDelta !== 0) {
          latestBags = awardForController(intent.controllerId, res.goldDelta, []) ?? latestBags;
        }
        const nextEncounters = {
          ...encountersRef.current,
          [enc.encounterId]: { ...enc, combatants: res.updatedCombatants },
        };
        encountersRef.current = nextEncounters;
        setEncounters(nextEncounters);
        globalVarsRef.current = res.updatedGlobalVars;
        setGlobalVars(res.updatedGlobalVars);
        if (cc) {
          const nextHeroMap = new Map(res.updatedCombatants.filter((c) => c.kind === 'hero').map((c) => [c.instanceId, c]));
          const merged = heroesRef.current.map((h) => nextHeroMap.get(h.instanceId) ?? h);
          heroesRef.current = merged;
          setHeroes(merged);
          triggerCampaignComplete(cc, { heroes: merged });
          return;
        }
        broadcastWorldSnapshot({
          encounters: nextEncounters,
          globalVars: res.updatedGlobalVars,
          playerInventories: latestBags?.inventories,
          playerGold: latestBags?.gold,
        });
      }
      return;
    }

    if (intent.type === 'BagActionIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      if (intent.action.kind === 'use_item') {
        if (getInCombatControllerIds().has(intent.controllerId)) {
          reject('Use the battle Items menu while in combat');
          return;
        }
        const { itemId, targetHeroInstanceId } = intent.action;
        const awarded = getBagForController(intent.controllerId).find((e) => e.item.id === itemId);
        if (!awarded) {
          reject('Item not found in your bag');
          return;
        }
        if (!isConsumableItem(awarded.item)) {
          reject('That item cannot be consumed directly');
          return;
        }
        handleUseItem(awarded, targetHeroInstanceId, intent.controllerId);
        return;
      }
      if (intent.action.kind === 'learn_scroll') {
        if (getInCombatControllerIds().has(intent.controllerId)) {
          reject('Skill Scrolls can only be learned outside of combat');
          return;
        }
        const { itemId, heroInstanceId } = intent.action;
        const awarded = getBagForController(intent.controllerId).find((e) => e.item.id === itemId);
        if (!awarded || !awarded.item.teachesSkill) {
          reject('Skill Scroll not found in your bag');
          return;
        }
        const targetHero = heroesRef.current.find((h) => h.instanceId === heroInstanceId);
        if (!targetHero) {
          reject('Target hero not found');
          return;
        }
        const sk = awarded.item.teachesSkill;
        if (
          awarded.item.allowedHeroIds &&
          awarded.item.allowedHeroIds.length > 0 &&
          !awarded.item.allowedHeroIds.includes(targetHero.sourceId)
        ) {
          reject(`${targetHero.name} cannot learn "${sk.name}" from ${awarded.item.name}`);
          return;
        }
        if (
          targetHero.skills.some(
            (s) => s.id === sk.id || s.name.toLowerCase() === sk.name.toLowerCase()
          )
        ) {
          reject(`${targetHero.name} already knows "${sk.name}"`);
          return;
        }
        learnScrollForHero(awarded, heroInstanceId, intent.controllerId);
        return;
      }
      if (intent.action.kind === 'transfer_item') {
        const res = executeHostTransferItem(
          intent.controllerId,
          intent.action.toControllerId,
          intent.action.itemId,
          intent.action.quantity
        );
        if (!res.ok) reject(res.reason ?? 'Item transfer rejected');
        return;
      }
      if (intent.action.kind === 'transfer_gold') {
        const res = executeHostTransferGold(
          intent.controllerId,
          intent.action.toControllerId,
          intent.action.amount
        );
        if (!res.ok) reject(res.reason ?? 'Gold transfer rejected');
        return;
      }
      return;
    }

    if (intent.type === 'FreeRoamInteractIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      const hw = heroWorldsRef.current[intent.heroId];
      if (!hw || hw.controllerId !== intent.controllerId) {
        reject('Invalid hero controller for interaction');
        return;
      }
      const targetMap = maps.find((m) => m.id === hw.mapId) ?? activeMap;
      const plc = intent.placementId ? targetMap?.placements.find((p) => p.id === intent.placementId) : undefined;

      if (intent.interactKind === 'ai_dm_prompt' && intent.promptText) {
        void handleAiDmAction(intent.promptText, intent.heroId);
        return;
      }
      if (intent.interactKind === 'floor_item' && intent.placementId) {
        pickupFloorItem(intent.placementId, intent.controllerId);
        return;
      }
      if (intent.interactKind === 'chest' && plc) {
        interactWith(plc, intent.controllerId, reject);
        return;
      }
      if (intent.interactKind === 'door' && plc) {
        interactWith(plc, intent.controllerId, reject);
        return;
      }
      if (intent.interactKind === 'portal' && plc) {
        const destMapId = plc.refId;
        const nextX = plc.targetX ?? 1;
        const nextY = plc.targetY ?? 2;
        const nextHw: HeroWorldState = { ...hw, mapId: destMapId, x: nextX, y: nextY };
        const nextHeroWorlds = { ...heroWorldsRef.current, [intent.heroId]: nextHw };
        heroWorldsRef.current = nextHeroWorlds;
        setHeroWorlds(nextHeroWorlds);
        broadcastWorldSnapshot({ heroWorlds: nextHeroWorlds });
        return;
      }
      if (intent.interactKind === 'event_trigger' && plc) {
        const nextResolved = resolvedEventIds.includes(plc.id)
          ? resolvedEventIds
          : [...resolvedEventIds, plc.id];
        setResolvedEventIds(nextResolved);
        if (plc.onInteractBlocks && plc.onInteractBlocks.length > 0) {
          runPlacementInteractBlocks(plc, nextResolved, intent.controllerId);
        }
        if (plc.enemyIds && plc.enemyIds.length > 0) {
          startCombatWithEnemyIds(plc.enemyIds, plc.eventTitle ?? plc.label ?? 'Ambush', 'none', plc.id, undefined, undefined, intent.heroId);
        } else if (!campaignResultsRef.current) {
          broadcastWorldSnapshot({ resolvedEventIds: nextResolved });
        }
        return;
      }
      if (intent.interactKind === 'event_choice' && plc && intent.choiceId) {
        const choice = (plc.eventChoices ?? []).find((c) => c.id === intent.choiceId);
        if (choice) {
          const nextResolved = resolvedEventIds.includes(plc.id)
            ? resolvedEventIds
            : [...resolvedEventIds, plc.id];
          setResolvedEventIds(nextResolved);
          if (plc.onInteractBlocks && plc.onInteractBlocks.length > 0) {
            runPlacementInteractBlocks(plc, nextResolved, intent.controllerId);
          }

          let succeeded = true;
          let outcomeText = choice.successText ?? '';
          if (choice.checkType === 'dice_d20') {
            const dc = choice.dc ?? 12;
            const roll = rollDice(20, 1, 0, 'normal', dc);
            succeeded = Boolean(roll.success);
            outcomeText =
              (succeeded ? choice.successText : choice.failText) ??
              `${choice.label}: d20 rolled ${roll.total} vs DC ${dc} (${succeeded ? 'SUCCESS' : 'FAIL'})`;
          } else if (choice.checkType === 'coin_toss') {
            const resCoin = tossCoin(Math.random, 50);
            succeeded = resCoin === 'Heads';
            outcomeText =
              (succeeded ? choice.successText : choice.failText) ??
              `${choice.label}: Coin Toss → ${resCoin.toUpperCase()} (${succeeded ? 'SUCCESS' : 'FAIL'})`;
          }

          if (succeeded) {
            let nextHeroWorlds = heroWorldsRef.current;
            if (choice.successMapId) {
              const curHw = nextHeroWorlds[intent.heroId];
              if (curHw) {
                nextHeroWorlds = {
                  ...nextHeroWorlds,
                  [intent.heroId]: {
                    ...curHw,
                    mapId: choice.successMapId,
                    x: choice.successX ?? curHw.x,
                    y: choice.successY ?? curHw.y,
                  },
                };
                heroWorldsRef.current = nextHeroWorlds;
                setHeroWorlds(nextHeroWorlds);
              }
            }
            if (choice.combatEnemyIds && choice.combatEnemyIds.length > 0) {
              startCombatWithEnemyIds(choice.combatEnemyIds, plc.eventTitle ?? 'Event', 'none', plc.id, undefined, undefined, intent.heroId);
            } else if (!campaignResultsRef.current) {
              broadcastWorldSnapshot({
                resolvedEventIds: nextResolved,
                heroWorlds: nextHeroWorlds,
                ...(outcomeText ? { banner: outcomeText } : {}),
              });
            }
          } else {
            if (choice.failEnemyIds && choice.failEnemyIds.length > 0) {
              startCombatWithEnemyIds(choice.failEnemyIds, plc.eventTitle ?? 'Ambush', 'enemy', plc.id, undefined, undefined, intent.heroId);
            } else if (!campaignResultsRef.current) {
              broadcastWorldSnapshot({
                resolvedEventIds: nextResolved,
                ...(outcomeText ? { banner: outcomeText } : {}),
              });
            }
          }
        }
        return;
      }
      if (intent.interactKind === 'shop_buy' && plc && intent.shopItemId) {
        const si = (plc.shopItems ?? []).find((s) => s.item.id === intent.shopItemId);
        if (si && getGoldForController(intent.controllerId) >= si.price) {
          const bought: AwardedItem = { item: si.item, quantity: 1 };
          const nextBags = awardForController(intent.controllerId, -si.price, [bought]);
          emitLootToast(
            buildLootToast({
              targetControllerId: intent.controllerId,
              sourceLabel: plc.shopName ?? plc.label ?? 'Shop',
              items: [bought],
            })
          );
          broadcastWorldSnapshot({
            playerInventories: nextBags?.inventories,
            playerGold: nextBags?.gold,
          });
        } else {
          reject('Not enough gold or item unavailable');
        }
        return;
      }
      if (intent.interactKind === 'shop_sell' && plc && intent.shopItemId) {
        if ((plc.shopMode ?? 'buy') === 'buy') {
          reject('This shop does not buy items');
          return;
        }
        const bag = getBagForController(intent.controllerId);
        const entry = bag.find((e) => e.item.id === intent.shopItemId && e.quantity > 0);
        if (!entry || entry.item.type === 'quest') {
          reject('Item unavailable or cannot be sold');
          return;
        }
        const sellPrice = getItemSellPrice(entry.item, plc.shopItems);
        const consumedRes = consumeForController(intent.controllerId, entry.item.id, 1);
        if (!consumedRes.consumed) {
          reject('Failed to remove item from bag');
          return;
        }
        const nextBags = awardForController(intent.controllerId, sellPrice, []);
        emitLootToast(
          buildLootToast({
            targetControllerId: intent.controllerId,
            sourceLabel: plc.shopName ?? plc.label ?? 'Shop',
            gold: sellPrice,
            items: [],
          })
        );
        broadcastWorldSnapshot({
          playerInventories: nextBags?.inventories,
          playerGold: nextBags?.gold,
        });
      }
      return;
    }

    if (intent.type === 'NpcDialogueIntent') {
      if (!verifyPeerControllerOwnership(intent.controllerId)) {
        reject('Sender peerId does not own controllerId');
        return;
      }
      const hw = heroWorldsRef.current[intent.heroId];
      if (!hw || hw.controllerId !== intent.controllerId) {
        reject('Invalid hero controller for NPC dialogue');
        return;
      }
      handleNpcDialogueAction(intent.controllerId, intent.heroId, intent.action, reject);
      return;
    }

    if (intent.type === 'RequestReconnectSyncIntent') {
      const hero = heroesRef.current.find((h) => h.controllerId === intent.controllerId);
      if (!hero) {
        broadcastWorldSnapshot();
        return;
      }
      const recon = reconnectHeroToHost({
        heroId: hero.instanceId,
        controllerId: intent.controllerId,
        hostHeroId: localHeroId,
        heroWorlds: heroWorldsRef.current,
        heroes: heroesRef.current,
        encounters: encountersRef.current,
      });
      heroWorldsRef.current = recon.heroWorlds;
      setHeroWorlds(recon.heroWorlds);
      heroesRef.current = recon.heroes;
      setHeroes(recon.heroes);
      encountersRef.current = recon.encounters;
      setEncounters(recon.encounters);
      const reconMsg = recon.queuedForEncounterId
        ? `${hero.name} reconnected and is joining Host's active battle!`
        : `${hero.name} reconnected at Host's location.`;
      setBanner(reconMsg);
      broadcastWorldSnapshot({
        heroWorlds: recon.heroWorlds,
        heroes: recon.heroes,
        encounters: recon.encounters,
        banner: reconMsg,
      });
    }
  };

  useEffect(() => {
    if (!onRegisterPeerIntentHandler) return;
    onRegisterPeerIntentHandler((intent, peerId) => {
      handlePeerIntentRef.current(intent, peerId);
    });
    return () => onRegisterPeerIntentHandler(null);
  }, [onRegisterPeerIntentHandler]);

  const displayHeroes =
    combatants.length > 0 ? combatants.filter((c) => c.kind === 'hero') : heroes;
  const battleHeroes = combatants.filter((c) => c.kind === 'hero');
  const battleEnemies = combatants.filter((c) => c.kind === 'monster');
  // At the melee impact the attacker's token lands on the target's center;
  // lift the attacking column so it reads as striking over the enemy.
  const meleeImpactAttackerId =
    battleAnim?.kind === 'melee' && battleAnim.phase === 'impact' ? battleAnim.attackerId : null;
  const heroColumnZ = battleHeroes.some((h) => h.instanceId === meleeImpactAttackerId) ? 8 : 5;
  const enemyColumnZ = battleEnemies.some((c) => c.instanceId === meleeImpactAttackerId) ? 8 : 5;
  const hoveredCombatant = hoveredCombatantId
    ? combatants.find((c) => c.instanceId === hoveredCombatantId) ?? null
    : null;

  useEffect(() => {
    setHoveredCombatantId(null);
    setPendingConfirmSkill(null);
    if (!inCombat) {
      setPendingTargetAction(null);
      setEscapeBonusQueue(null);
    }
  }, [inCombat, turnIndex, activeEvent, pendingTargetAction]);

  useEffect(() => {
    const onBlur = () => setHoveredCombatantId(null);
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  // Map camera math (fixed 52px tile size, smoothly centered on local hero).
  // Read the live ref so throttled movement commits cannot rewind the camera.
  const camPos = partyPosRef.current;
  const isCompactMobile = viewportSize.h <= 520;
  isCompactMobileRef.current = isCompactMobile;
  const isCompactTouch = isCompactMobile || showTouchControls;
  const TILE_PX = isCompactMobile ? 38 : 52;
  const mapPixelW = (activeMap?.width ?? 10) * TILE_PX;
  const mapPixelH = (activeMap?.height ?? 8) * TILE_PX;
  const camX =
    mapPixelW <= viewportSize.w
      ? (viewportSize.w - mapPixelW) / 2
      : Math.min(0, Math.max(viewportSize.w - mapPixelW, viewportSize.w / 2 - (camPos.x + 0.5) * TILE_PX));
  const camY =
    mapPixelH <= viewportSize.h
      ? (viewportSize.h - mapPixelH) / 2
      : Math.min(0, Math.max(viewportSize.h - mapPixelH, viewportSize.h / 2 - (camPos.y + 0.5) * TILE_PX));
  mapCamRef.current = { x: camX, y: camY };

  // Slice visible tile window for 60fps even on 100x100 maps
  const minVisX = Math.max(0, Math.floor(-camX / TILE_PX) - 2);
  const maxVisX = activeMap ? Math.min(activeMap.width - 1, Math.ceil((viewportSize.w - camX) / TILE_PX) + 2) : 0;
  const minVisY = Math.max(0, Math.floor(-camY / TILE_PX) - 2);
  const maxVisY = activeMap ? Math.min(activeMap.height - 1, Math.ceil((viewportSize.h - camY) / TILE_PX) + 2) : 0;

  const resolvedTerrainBgById = useMemo(() => {
    const map = new Map<string, string>();
    for (const ct of liveCustomTerrains) {
      const tex = resolveTextureAsset(ct.textureId, scenario.mediaPool);
      map.set(ct.id, tex ? `url(${tex.dataUrl}) center/cover` : ct.color);
    }
    return map;
  }, [liveCustomTerrains, scenario.mediaPool]);

  const handleMapTileClickRef = useRef<(x: number, y: number) => void>(() => {});
  handleMapTileClickRef.current = handleMapTileClick;
  const stableOnTileClick = useCallback((x: number, y: number) => {
    handleMapTileClickRef.current(x, y);
  }, []);

  return (
    <div
      ref={viewportRef}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100dvh',
        overflow: 'hidden',
        background: '#090d12',
        userSelect: 'none',
      }}
    >
      {/* ===================== FULLSCREEN MAP SCREEN ===================== */}
      {!(inCombat || Boolean(victoryResult)) && activeMap && (
        <>
          <div
            ref={mapCameraLayerRef}
            onPointerDown={(e) => {
              if (e.button !== 0 || e.pointerType === 'touch') return;
              const rect = viewportRef.current?.getBoundingClientRect();
              if (!rect) {
                swingSword();
                return;
              }
              const worldX = (e.clientX - rect.left - mapCamRef.current.x) / TILE_PX;
              const worldY = (e.clientY - rect.top - mapCamRef.current.y) / TILE_PX;
              const dx = worldX - (partyPosRef.current.x + 0.5);
              const dy = worldY - (partyPosRef.current.y + 0.5);
              const aimed = dirFromDelta(dx, dy, playerFacingRef.current);
              const angleRad = Math.hypot(dx, dy) > 0.01 ? Math.atan2(dy, dx) : undefined;
              swingSword(aimed, angleRad);
            }}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: mapPixelW,
              height: mapPixelH,
              transform:
                combatTransition?.preset === 'slash' && combatTransition.phase === 'focus' && combatTransition.focusActive
                  ? `translate3d(${camX}px, ${camY}px, 0) scale(1.14)`
                  : `translate3d(${camX}px, ${camY}px, 0)`,
              willChange: 'transform',
              transformOrigin:
                combatTransition?.preset === 'slash' && combatTransition.focusWorld
                  ? `${combatTransition.focusWorld.x * TILE_PX}px ${combatTransition.focusWorld.y * TILE_PX}px`
                  : '50% 50%',
              transition:
                combatTransition?.preset === 'slash' && combatTransition.phase === 'focus'
                  ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : undefined,
              cursor: 'crosshair',
            }}
          >
            {/* Memoized Visible Terrain Tiles (culled + pre-indexed for 60fps movement) */}
            <OverworldTerrainLayer
              tiles={activeMap.tiles}
              mapWidth={activeMap.width}
              minVisX={minVisX}
              maxVisX={maxVisX}
              minVisY={minVisY}
              maxVisY={maxVisY}
              tilePx={TILE_PX}
              terrainBgById={resolvedTerrainBgById}
              onTileClick={stableOnTileClick}
            />

            {/* Map Entities (Decorations, Chests, Portals, Events, Doors, Shops) — viewport culled */}
            {activeMap.placements
              .filter(
                (p) =>
                  p.kind !== 'hero' &&
                  p.kind !== 'enemy' &&
                  p.kind !== 'spawn_zone' &&
                  p.kind !== 'npc' &&
                  p.x >= minVisX &&
                  p.x <= maxVisX &&
                  p.y >= minVisY &&
                  p.y <= maxVisY
              )
              .map((p) => {
                const chestOpened = p.kind === 'chest' && openedChestIds.includes(p.refId);
                const evtDone = isEventOrDecoGone(p);
                if (chestOpened || evtDone) return null;

                if (p.kind === 'decoration') {
                  const def = DECORATION_BY_ID[p.decorationId ?? p.refId];
                  return (
                    <div
                      key={p.id}
                      onClick={() => handleMapTileClick(p.x, p.y)}
                      title={p.label || def?.name || 'Decoration'}
                      style={{
                        position: 'absolute',
                        left: p.x * TILE_PX + 2,
                        top: p.y * TILE_PX + 2,
                        width: TILE_PX - 4,
                        height: TILE_PX - 4,
                        borderRadius: '50%',
                        background: def?.glowColor
                          ? `radial-gradient(circle, ${def.glowColor} 0%, transparent 72%)`
                          : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: `${Math.max(16, Math.round(TILE_PX * 0.62))}px`,
                        lineHeight: 1,
                        filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.75))',
                        cursor: p.interactable ? 'pointer' : 'default',
                        zIndex: p.passable === false ? 3 : 2,
                      }}
                    >
                      {def?.icon ?? '🪴'}
                    </div>
                  );
                }

                const doorOpen = p.kind === 'door' && isDoorOpen(p);

                return (
                  <div
                    key={p.id}
                    onClick={() => handleMapTileClick(p.x, p.y)}
                    title={p.label ?? p.kind}
                    style={{
                      position: 'absolute',
                      left: p.x * TILE_PX + 6,
                      top: p.y * TILE_PX + 6,
                      width: TILE_PX - 12,
                      height: TILE_PX - 12,
                      borderRadius: p.kind === 'portal' ? '50%' : 8,
                      background:
                        p.kind === 'portal'
                          ? 'radial-gradient(circle, #38bdf8, #0369a1)'
                          : p.kind === 'event'
                          ? 'radial-gradient(circle, #a855f7, #6b21a8)'
                          : p.kind === 'shop'
                          ? 'radial-gradient(circle, #14b8a6, #0f766e)'
                          : p.kind === 'savepoint'
                          ? 'radial-gradient(circle, #34d399, #059669)'
                          : p.kind === 'door'
                          ? doorOpen
                            ? 'radial-gradient(circle, #10b981, #047857)'
                            : 'radial-gradient(circle, #d97706, #92400e)'
                          : 'radial-gradient(circle, #f59e0b, #b45309)',
                      boxShadow:
                        p.kind === 'portal'
                          ? '0 0 14px rgba(56, 189, 248, 0.85)'
                          : p.kind === 'event'
                          ? '0 0 12px rgba(168, 85, 247, 0.8)'
                          : p.kind === 'shop'
                          ? '0 0 12px rgba(20, 184, 166, 0.8)'
                          : p.kind === 'savepoint'
                          ? '0 0 14px rgba(52, 211, 153, 0.85)'
                          : p.kind === 'door' && !doorOpen
                          ? '0 0 12px rgba(245, 158, 11, 0.8)'
                          : '0 4px 10px rgba(0,0,0,0.6)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      border: '2px solid rgba(255,255,255,0.65)',
                    }}
                  >
                    {p.kind === 'portal'
                      ? '🌀'
                      : p.kind === 'event'
                      ? '❗'
                      : p.kind === 'chest'
                      ? '📦'
                      : p.kind === 'shop'
                      ? '🛍️'
                      : p.kind === 'savepoint'
                      ? '💾'
                      : p.kind === 'door'
                      ? doorOpen
                        ? '🔓'
                        : '🔒'
                      : p.kind}
                  </div>
                );
              })}

            {/* Live World-Reactive NPCs */}
            {effectiveNpcList
              .filter(({ effective }) => effective.visible && effective.mapId === activeMap.id)
              .map(({ npc, effective }) => {
                const spriteAsset = (npc.spriteId || npc.portraitId)
                  ? (scenario.mediaPool ?? []).find(
                      (m) => m.id === (npc.spriteId || npc.portraitId)
                    )
                  : undefined;
                const isTalking = Object.values(activeDialogues).some((s) => s.npcId === npc.id);
                const badgeKind = isTalking ? 'chat' : effective.indicator;
                const radius = npc.proximityRadius ?? DEFAULT_NPC_PROXIMITY_RADIUS;
                const isInRange =
                  Math.hypot(effective.x - partyPos.x, effective.y - partyPos.y) <= radius + 0.05;

                return (
                  <div
                    key={`live_npc_${npc.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNpcInteract(npc.id);
                    }}
                    title={`${npc.name}${npc.title ? ` (${npc.title})` : ''} — Click or press [E] to speak`}
                    style={{
                      position: 'absolute',
                      left: effective.x * TILE_PX + 4,
                      top: effective.y * TILE_PX + 4,
                      width: TILE_PX - 8,
                      height: TILE_PX - 8,
                      borderRadius: '50%',
                      background: npc.tokenColor || '#0284c7',
                      border: isInRange
                        ? '2px solid #fde047'
                        : '2px solid rgba(255,255,255,0.85)',
                      boxShadow: isInRange
                        ? '0 0 16px rgba(250, 204, 21, 0.75)'
                        : '0 4px 12px rgba(0,0,0,0.65)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 9,
                      overflow: 'visible',
                    }}
                  >
                    {spriteAsset?.dataUrl ? (
                      <img
                        src={spriteAsset.dataUrl}
                        alt={npc.name}
                        style={{
                          width: '100%',
                          height: '100%',
                          borderRadius: '50%',
                          objectFit: 'cover',
                          pointerEvents: 'none',
                        }}
                      />
                    ) : (
                      <span style={{ fontSize: isCompactMobile ? '0.9rem' : '1.15rem', lineHeight: 1 }}>
                        {npc.tokenIcon || '🗣️'}
                      </span>
                    )}

                    {badgeKind !== 'none' && (
                      <span
                        className="npc-float-indicator"
                        style={{
                          position: 'absolute',
                          top: -10,
                          right: -6,
                          padding: '1px 5px',
                          borderRadius: 999,
                          fontSize: '0.68rem',
                          fontWeight: 900,
                          lineHeight: 1.25,
                          background:
                            badgeKind === 'quest_available'
                              ? '#f59e0b'
                              : badgeKind === 'quest_turnin'
                              ? '#10b981'
                              : '#0284c7',
                          color: '#fff',
                          border: '1px solid rgba(0,0,0,0.75)',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.65)',
                          pointerEvents: 'none',
                        }}
                      >
                        {badgeKind === 'quest_available'
                          ? '!'
                          : badgeKind === 'quest_turnin'
                          ? '?'
                          : '💬'}
                      </span>
                    )}

                    <span
                      style={{
                        position: 'absolute',
                        bottom: -13,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        padding: '1px 5px',
                        borderRadius: 4,
                        background: 'rgba(13, 17, 23, 0.88)',
                        color: '#e0f2fe',
                        fontSize: '0.58rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        pointerEvents: 'none',
                      }}
                    >
                      {npc.name}
                    </span>
                  </div>
                );
              })}

            {/* Dropped Floor Items */}
            {floorItems
              .filter((fi) => fi.mapId === activeMap.id)
              .map((fi) => (
                <div
                  key={fi.id}
                  onClick={() => handleMapTileClick(fi.x, fi.y)}
                  title={`${fi.item.name} (x${fi.quantity}) — Press [E] to pick up`}
                  style={{
                    position: 'absolute',
                    left: fi.x * TILE_PX + 7,
                    top: fi.y * TILE_PX + 7,
                    width: TILE_PX - 14,
                    height: TILE_PX - 14,
                    borderRadius: 6,
                    background: 'radial-gradient(circle, #fde047, #ca8a04)',
                    boxShadow: '0 0 12px rgba(250, 204, 21, 0.85)',
                    border: '2px solid #fef9c3',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: '#0f172a',
                    cursor: 'pointer',
                  }}
                >
                  ✨
                </div>
              ))}

            {/* Live Roaming / Chasing / Guardian Enemies */}
            {liveEnemies
              .filter(
                (e) =>
                  (!e.mapId || e.mapId === activeMap.id) &&
                  !defeatedPlacementIds.includes(e.id)
              )
              .map((foe) => {
                const arrowStyle: React.CSSProperties = {
                  position: 'absolute',
                  fontSize: '0.62rem',
                  lineHeight: 1,
                  color: '#fde047',
                  textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                  pointerEvents: 'none',
                  ...(foe.facing === 'N'
                    ? { top: -8, left: '50%', transform: 'translateX(-50%)' }
                    : foe.facing === 'S'
                    ? { bottom: -8, left: '50%', transform: 'translateX(-50%)' }
                    : foe.facing === 'E'
                    ? { right: -8, top: '50%', transform: 'translateY(-50%)' }
                    : { left: -8, top: '50%', transform: 'translateY(-50%)' }),
                };
                return (
                  <div
                    key={foe.id}
                    data-map-enemy-id={foe.id}
                    onClick={() => handleMapTileClick(foe.x, foe.y)}
                    title={`${foe.label} (Facing ${foe.facing})${foe.chasing ? ' (Chasing!)' : foe.roamMode === 'stationary' ? ' (Guardian)' : ''}`}
                    style={{
                      position: 'absolute',
                      left: foe.x * TILE_PX + 6,
                      top: foe.y * TILE_PX + 6,
                      width: TILE_PX - 12,
                      height: TILE_PX - 12,
                      borderRadius: '50%',
                      background: foe.chasing
                        ? 'radial-gradient(circle, #f87171, #b91c1c)'
                        : 'radial-gradient(circle, #ef4444, #991b1b)',
                      boxShadow: foe.chasing
                        ? '0 0 18px rgba(239, 68, 68, 0.95), 0 0 0 3px rgba(254, 202, 202, 0.7)'
                        : '0 0 14px rgba(239, 68, 68, 0.7)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      border: foe.roamMode === 'stationary' ? '2px solid #fbbf24' : '2px solid rgba(255,255,255,0.65)',
                      zIndex:
                        combatTransition?.preset === 'slash' &&
                        combatTransition.phase === 'focus' &&
                        combatTransition.enemyPlacementId === foe.id
                          ? 42
                          : undefined,
                      filter:
                        combatTransition?.preset === 'slash' &&
                        combatTransition.phase === 'focus' &&
                        combatTransition.enemyPlacementId === foe.id
                          ? 'drop-shadow(0 0 14px rgba(248, 113, 113, 0.95)) drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))'
                          : undefined,
                      transition: multiplayerRole === 'peer' ? 'left 110ms linear, top 110ms linear' : undefined,
                    }}
                  >
                    <span style={arrowStyle}>{FACING_ARROW[foe.facing]}</span>
                    {foe.chasing ? '😡' : foe.enemyIds.length > 1 ? `x${foe.enemyIds.length}` : foe.label.slice(0, 3)}
                  </div>
                );
              })}

            {/* Floating [E] Interact Prompt on Map */}
            {nearbyInteractable && (
              <div
                onClick={() => interactWith(nearbyInteractable.placement)}
                style={{
                  position: 'absolute',
                  left: (nearbyInteractable.placement.x + 0.5) * TILE_PX,
                  top: nearbyInteractable.placement.y * TILE_PX - 10,
                  transform: 'translate(-50%, -100%)',
                  zIndex: 15,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: 'rgba(13, 17, 23, 0.94)',
                  border: '1px solid var(--gold)',
                  color: '#fef08a',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.65)',
                  cursor: 'pointer',
                }}
              >
                <span style={{ color: '#fff', background: 'rgba(250, 204, 21, 0.25)', padding: '1px 5px', borderRadius: 4, marginRight: 5 }}>
                  E
                </span>
                {nearbyInteractable.actionLabel}
              </div>
            )}

            {/* Active Split-World Encounter Markers */}
            {Object.values(encounters)
              .filter((enc) => enc.mapId === activeMap.id && enc.victoryResult == null)
              .map((enc) => (
                <div
                  key={enc.encounterId}
                  style={{
                    position: 'absolute',
                    left: enc.combatTile.x * TILE_PX + 4,
                    top: enc.combatTile.y * TILE_PX + 4,
                    width: TILE_PX - 8,
                    height: TILE_PX - 8,
                    borderRadius: '50%',
                    border: '2px dashed #f59e0b',
                    background: 'rgba(245, 158, 11, 0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.85rem',
                    zIndex: 8,
                    pointerEvents: 'none',
                  }}
                  title={`Active Battle: ${enc.reason} (Step onto tile to join!)`}
                >
                  ⚔️
                </div>
              ))}

            {/* All Active Hero Tokens (Split-World / Co-op) */}
            {(Object.keys(heroWorlds).length > 0
              ? Object.values(heroWorlds).filter(
                  (hw) =>
                    hw.mapId === activeMap.id &&
                    (multiplayerRole !== 'singleplayer' ||
                      hw.heroId === localHeroId ||
                      hw.controllerId !== 'local')
                )
              : [
                  {
                    heroId: localHeroId || 'local_hero',
                    sourceId: '',
                    controllerId: localControllerId,
                    mapId: activeMap.id,
                    x: partyPos.x,
                    y: partyPos.y,
                    facing: playerFacing,
                    encounterId: null,
                  },
                ]
            ).map((hw) => {
              const isLocal = hw.heroId === localHeroId || Object.keys(heroWorlds).length === 0;
              const heroMeta = heroes.find((h) => h.instanceId === hw.heroId);
              const label = isLocal ? 'YOU' : (heroMeta?.name ?? 'P2').slice(0, 4).toUpperCase();
              const visualX = isLocal ? partyPosRef.current.x : hw.x;
              const visualY = isLocal ? partyPosRef.current.y : hw.y;
              return (
                <div
                  key={hw.heroId}
                  ref={isLocal ? localHeroTokenRef : undefined}
                  style={{
                    position: 'absolute',
                    left: visualX * TILE_PX + 6,
                    top: visualY * TILE_PX + 6,
                    width: TILE_PX - 12,
                    height: TILE_PX - 12,
                    borderRadius: '50%',
                    background: isLocal
                      ? 'radial-gradient(circle, #38bdf8, #0284c7)'
                      : 'radial-gradient(circle, #34d399, #059669)',
                    border: hw.encounterId ? '2px solid #f59e0b' : '2px solid #ffffff',
                    boxShadow: isLocal
                      ? '0 0 18px rgba(56, 189, 248, 0.9)'
                      : '0 0 12px rgba(52, 211, 153, 0.75)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: '0.68rem',
                    fontWeight: 900,
                    zIndex:
                      combatTransition?.preset === 'slash' && combatTransition.phase === 'focus' && isLocal
                        ? 42
                        : isLocal
                        ? 12
                        : 11,
                    filter:
                      combatTransition?.preset === 'slash' && combatTransition.phase === 'focus' && isLocal
                        ? 'drop-shadow(0 0 14px rgba(56, 189, 248, 0.95)) drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))'
                        : undefined,
                    pointerEvents: 'none',
                    transition: !isLocal ? 'left 100ms linear, top 100ms linear' : undefined,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      fontSize: '0.62rem',
                      lineHeight: 1,
                      color: isLocal ? '#e0f2fe' : '#d1fae5',
                      textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                      pointerEvents: 'none',
                      ...(hw.facing === 'N'
                        ? { top: -8, left: '50%', transform: 'translateX(-50%)' }
                        : hw.facing === 'S'
                        ? { bottom: -8, left: '50%', transform: 'translateX(-50%)' }
                        : hw.facing === 'E'
                        ? { right: -8, top: '50%', transform: 'translateY(-50%)' }
                        : { left: -8, top: '50%', transform: 'translateY(-50%)' }),
                    }}
                  >
                    {FACING_ARROW[hw.facing]}
                  </span>
                  {(() => {
                    const syncedSwing = swordSwingsByHero[hw.heroId];
                    const activeSwing: { facing: FacingDir; angleDeg?: number; key: number } | null = isLocal
                      ? swordSwing
                        ? { facing: swordSwing.facing, angleDeg: swordSwing.angleDeg, key: swordSwing.key }
                        : null
                      : syncedSwing && Date.now() - syncedSwing.at < 450
                        ? { facing: syncedSwing.facing, key: syncedSwing.at }
                        : null;
                    if (!activeSwing) return null;
                    return (
                    <div
                      key={activeSwing.key}
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        width: TILE_PX * 2.2,
                        height: TILE_PX * 2.2,
                        marginLeft: -(TILE_PX * 1.1),
                        marginTop: -(TILE_PX * 1.1),
                        pointerEvents: 'none',
                        zIndex: 30,
                        transform:
                          activeSwing.angleDeg !== undefined
                            ? `rotate(${activeSwing.angleDeg.toFixed(1)}deg)`
                            : activeSwing.facing === 'N'
                            ? 'rotate(0deg)'
                            : activeSwing.facing === 'E'
                            ? 'rotate(90deg)'
                            : activeSwing.facing === 'S'
                            ? 'rotate(180deg)'
                            : 'rotate(-90deg)',
                      }}
                    >
                      <div
                        className="anim-sword-sweep"
                        style={{
                          width: '100%',
                          height: '100%',
                          position: 'relative',
                          borderRadius: '50%',
                          borderTop: '6px solid #fef08a',
                          borderRight: '4px solid rgba(250, 204, 21, 0.55)',
                          borderLeft: '4px solid transparent',
                          borderBottom: '4px solid transparent',
                          boxShadow: '0 -6px 22px rgba(250, 204, 21, 0.95)',
                        }}
                      >
                        <svg
                          width="32"
                          height="32"
                          viewBox="0 0 24 24"
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: -14,
                            transform: 'translateX(-50%) rotate(-45deg)',
                            filter: 'drop-shadow(0 0 6px #fde047)',
                          }}
                        >
                          <path
                            d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"
                            stroke="#fef08a"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                          />
                        </svg>
                      </div>
                    </div>
                    );
                  })()}
                  {label}
                </div>
              );
            })}
            {(activeMap.ambientParticles?.length ?? 0) > 0 && (
              <>
                <AmbientParticleCanvas
                  layers={activeMap.ambientParticles ?? []}
                  globalParticles={scenario.particles}
                  depthFilter="below_entities"
                  width={mapPixelW}
                  height={mapPixelH}
                  tilePx={TILE_PX}
                />
                <AmbientParticleCanvas
                  layers={activeMap.ambientParticles ?? []}
                  globalParticles={scenario.particles}
                  depthFilter="above_entities"
                  width={mapPixelW}
                  height={mapPixelH}
                  tilePx={TILE_PX}
                />
              </>
            )}
            <canvas
              ref={mapParticleCanvasRef}
              width={mapPixelW}
              height={mapPixelH}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: mapPixelW,
                height: mapPixelH,
                pointerEvents: 'none',
                zIndex: 18,
              }}
            />
            {/* Eye-View Vignette (Phase 1 of Diagonal Slash intro) */}
            {combatTransition?.preset === 'slash' && combatTransition.phase === 'focus' && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: mapPixelW,
                  height: mapPixelH,
                  zIndex: 40,
                  pointerEvents: 'none',
                  opacity: combatTransition.focusActive ? 1 : 0,
                  transition: 'opacity 80ms ease-out',
                  background: `radial-gradient(ellipse 36% 24% at ${
                    combatTransition.focusWorld ? combatTransition.focusWorld.x * TILE_PX : mapPixelW / 2
                  }px ${
                    combatTransition.focusWorld ? combatTransition.focusWorld.y * TILE_PX : mapPixelH / 2
                  }px, rgba(4, 7, 14, 0.24) 0%, rgba(4, 7, 14, 0.68) 60%, rgba(4, 7, 14, 0.84) 100%)`,
                }}
              />
            )}
          </div>

          {/* TOP-LEFT OVERLAY: Area Header + Compact Collapsible Party Stats */}
          <div
            style={{
              position: 'absolute',
              top: isCompactMobile ? 6 : 12,
              left: isCompactMobile ? 6 : 12,
              zIndex: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: isCompactMobile ? 4 : 8,
              maxWidth: isCompactMobile ? 'calc(100vw - 220px)' : 'min(330px, calc(100vw - 24px))',
            }}
          >
            <div
              style={{
                alignSelf: 'flex-start',
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: isCompactMobile ? 4 : 6,
                padding: isCompactMobile ? '4px 7px' : '7px 10px',
                borderRadius: isCompactMobile ? 8 : 10,
                background: 'rgba(13, 17, 23, 0.85)',
                backdropFilter: 'blur(8px)',
                border: '1px solid var(--border)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              }}
            >
              <Compass size={isCompactMobile ? 13 : 15} color="var(--gold)" />
              <strong style={{ fontSize: isCompactMobile ? '0.76rem' : '0.9rem', color: '#f8fafc' }}>
                {activeMap.name}
              </strong>
              <input
                ref={vspInputRef}
                type="file"
                accept=".vsp"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    try {
                      const save = await importSaveVsp(f);
                      const check = validateSaveForScenario(save, scenario);
                      if (!check.valid) {
                        setBanner(check.error ?? 'Savepoint does not match this scenario.');
                        return;
                      }
                      checkpointSaveRef.current = save;
                      setCurrentMapId(save.currentMapId);
                      setPartyPos(save.playerPos);
                      partyPosRef.current = save.playerPos;
                      setPlayerFacing(save.playerFacing ?? 'E');
                      const restoredHw = initializeHeroWorldStates(save.heroes, {
                        mapId: save.currentMapId,
                        x: save.playerPos.x,
                        y: save.playerPos.y,
                        facing: save.playerFacing ?? 'E',
                        defaultControllerId: 'local',
                      });
                      setHeroes(restoredHw.heroes);
                      heroesRef.current = restoredHw.heroes;
                      setHeroWorlds(restoredHw.heroWorlds);
                      heroWorldsRef.current = restoredHw.heroWorlds;
                      runTelemetryRef.current = createInitialRunTelemetry(restoredHw.heroes, save.runTelemetry);
                      sessionStartMsRef.current = Date.now();
                      campaignResultsRef.current = null;
                      setCampaignResults(null);
                      setEncounters({});
                      encountersRef.current = {};
                      setGlobalVars(save.globalVars ?? {});
                      setOpenedChestIds(save.openedChestIds ?? []);
                      setResolvedEventIds(save.resolvedEventIds ?? []);
                      setDefeatedPlacementIds(save.defeatedPlacementIds ?? []);
                      setUnlockedDoorIds(save.unlockedDoorIds ?? []);
                      const restoredNpcStates = initializeNpcStates(scenario, save.npcStates);
                      npcStatesRef.current = restoredNpcStates;
                      setNpcStates(restoredNpcStates);
                      activeDialoguesRef.current = {};
                      setActiveDialogues({});
                      setEquippedGear(save.equippedGear ?? {});
                      setDisabledEmitterIds(save.disabledEmitterIds ?? []);
                      setExploredMinimapByMap(deserializeExploredMinimap(save.exploredMinimap));
                      setRevealedMinimapIds(save.revealedMinimapIds ?? []);
                      setActiveHazards(save.activeHazards ?? []);
                      staticDirtyRef.current = {
                        maps: false,
                        enemiesCatalog: false,
                        chests: false,
                        customTerrains: false,
                      };
                      if (save.aiSession) {
                        setLiveMaps(save.aiSession.liveMaps ?? baseMaps);
                        setLiveEnemiesCatalog(save.aiSession.liveEnemiesCatalog ?? scenario.monsters ?? []);
                        setLiveChests(save.aiSession.liveChests ?? scenario.chests ?? []);
                        setLiveCustomTerrains(
                          save.aiSession.liveCustomTerrains ?? scenario.customTerrains ?? []
                        );
                        setFloorItems(save.aiSession.floorItems ?? []);
                        setDmWorldNotes(save.aiSession.dmWorldNotes ?? []);
                        setRollingSummary(save.aiSession.rollingSummary ?? '');
                        setLastSummarizedIndex(save.aiSession.lastSummarizedIndex ?? 0);
                        setAiMessages(save.aiSession.messages ?? []);
                      } else {
                        setLiveMaps(baseMaps);
                        setLiveEnemiesCatalog(scenario.monsters ?? []);
                        setLiveChests(scenario.chests ?? []);
                        setLiveCustomTerrains(scenario.customTerrains ?? []);
                        setFloorItems([]);
                        setDmWorldNotes([]);
                        setRollingSummary('');
                        setLastSummarizedIndex(0);
                        setAiMessages([]);
                      }
                      setWorldSnapshots([]);
                      setLootToasts([]);
                      const knownCtrlIds = Array.from(
                        new Set([
                          localControllerId,
                          ...(lobbyStateRef.current?.players.map((p) => p.controllerId) ?? []),
                          ...restoredHw.heroes
                            .map((h) => h.controllerId)
                            .filter((id): id is string => Boolean(id)),
                        ])
                      );
                      const restoredBags = initializePlayerBags({
                        controllerIds: knownCtrlIds,
                        hostControllerId: lobbyStateRef.current?.hostControllerId || localControllerId,
                        fallbackInventory: save.inventory ?? [],
                        fallbackGold: save.partyGold ?? 0,
                        savedInventories: save.playerInventories,
                        savedGold: save.playerGold,
                      });
                      playerBagsRef.current = restoredBags;
                      setPlayerBags(restoredBags);
                      if (multiplayerRole === 'singleplayer') {
                        onRestoreState?.(save.partyGold ?? 0, save.inventory ?? []);
                      } else {
                        onRestoreState?.(
                          getPlayerGold(restoredBags, localControllerId),
                          getPlayerBag(restoredBags, localControllerId)
                        );
                      }
                      const loadedMsg = `Loaded save from ${new Date(save.savedAt).toLocaleString()}!`;
                      setBanner(loadedMsg);
                      onLog({
                        category: 'system',
                        title: 'Loaded .vsp Save',
                        details: [`Restored "${save.scenarioName}" at (${save.playerPos.x}, ${save.playerPos.y})`],
                      });
                      if (multiplayerRole === 'host') {
                        broadcastWorldSnapshot({
                          currentMapId: save.currentMapId,
                          heroWorlds: restoredHw.heroWorlds,
                          heroes: restoredHw.heroes,
                          encounters: {},
                          globalVars: save.globalVars ?? {},
                          openedChestIds: save.openedChestIds ?? [],
                          resolvedEventIds: save.resolvedEventIds ?? [],
                          defeatedPlacementIds: save.defeatedPlacementIds ?? [],
                          unlockedDoorIds: save.unlockedDoorIds ?? [],
                          npcStates: restoredNpcStates,
                          activeDialogues: {},
                          equippedGear: save.equippedGear ?? {},
                          playerInventories: restoredBags.inventories,
                          playerGold: restoredBags.gold,
                          banner: loadedMsg,
                        });
                      }
                    } catch (err) {
                      setBanner(`Failed to load .vsp: ${(err as Error).message}`);
                    }
                  }
                  e.target.value = '';
                }}
              />
              {isCompactMobile && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setMobileToolbarExpanded((v) => !v)}
                  title={mobileToolbarExpanded ? 'Collapse Menu' : 'Expand Menu'}
                  aria-expanded={mobileToolbarExpanded}
                  style={{ padding: '4px 6px' }}
                >
                  <ChevronRight
                    size={13}
                    style={{
                      transform: mobileToolbarExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                </button>
              )}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isCompactMobile ? 4 : 6,
                  overflowX: !isCompactMobile || mobileToolbarExpanded ? 'auto' : 'hidden',
                  overflowY: 'hidden',
                  maxWidth: !isCompactMobile || mobileToolbarExpanded ? '100%' : 0,
                  opacity: !isCompactMobile || mobileToolbarExpanded ? 1 : 0,
                  pointerEvents: !isCompactMobile || mobileToolbarExpanded ? 'auto' : 'none',
                  transition:
                    'max-width 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => vspInputRef.current?.click()}
                  title="Load .vsp Save File"
                >
                  <Upload size={13} color="var(--emerald)" />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={restartAdventure}
                  title="Restart / Return to Checkpoint"
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${showTouchControls ? 'btn-primary' : ''}`}
                  onClick={() => setShowTouchControls((v) => !v)}
                  title="Toggle Mobile Joystick & Interact Controls"
                >
                  <Gamepad2 size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const next = !muted;
                    audioEngine.setMuted(next);
                    setMuted(next);
                  }}
                  title={muted ? 'Unmute Audio' : 'Mute Audio'}
                >
                  {muted ? <VolumeX size={13} color="var(--crimson)" /> : <Volume2 size={13} color="var(--emerald)" />}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${audioSettingsOpen ? 'btn-primary' : ''}`}
                  onClick={() => setAudioSettingsOpen((v) => !v)}
                  title="Settings"
                >
                  <Settings size={13} />
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${aiDmOpen ? 'btn-primary' : ''}`}
                  onClick={() => setAiDmOpen((v) => !v)}
                  title="Toggle AI Game Master Drawer"
                >
                  <Bot size={13} color={aiDmOpen ? undefined : '#e9d5ff'} /> AI GM
                </button>
                {onExitToStudio && (
                  <button type="button" className="btn btn-sm" onClick={onExitToStudio} title="Exit to Studio">
                    <LogOut size={13} /> Studio
                  </button>
                )}
              </div>
            </div>

            {/* Compact Collapsible Party Stats (Top-Left) */}
            <div
              style={{
                alignSelf: 'flex-start',
                width: 'fit-content',
                minWidth: statsCollapsed ? 0 : isCompactMobile ? 230 : 280,
                maxWidth: '100%',
                padding: statsCollapsed ? '6px 10px' : '8px 10px',
                borderRadius: 10,
                background: 'rgba(13, 17, 23, 0.88)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(250, 204, 21, 0.4)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: statsCollapsed ? 0 : 6,
                transition: 'gap 0.28s ease, padding 0.25s ease',
              }}
            >
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: 8 }}
                onClick={() => setStatsCollapsed((v) => !v)}
              >
                <strong style={{ fontSize: '0.78rem', color: 'var(--gold)', whiteSpace: 'nowrap' }}>Party Stats</strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  {Object.entries(globalVars).map(([name, v]) => (
                    <span key={name} className="badge badge-purple" style={{ fontSize: '0.65rem' }}>
                      <Flame size={9} /> {name}: {formatVarStateSummary(v)}
                    </span>
                  ))}
                  {statsCollapsed ? <ChevronDown size={14} color="var(--muted)" /> : <ChevronUp size={14} color="var(--muted)" />}
                </div>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateRows: statsCollapsed ? '0fr' : '1fr',
                  opacity: statsCollapsed ? 0 : 1,
                  transition: 'grid-template-rows 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease',
                }}
              >
                <div style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {displayHeroes.map((h) => {
                    const hpPct = h.maxHp > 0 ? Math.max(0, Math.min(100, (h.currentHp / h.maxHp) * 100)) : 0;
                    const spMax = h.maxSp ?? 100;
                    const spCur = h.currentSp ?? spMax;
                    const spPct = computeSpBarPct(spCur, spMax, h.minSp ?? 0);
                    const manaMax = h.maxMana ?? 50;
                    const manaCur = h.currentMana ?? manaMax;
                    const manaPct = manaMax > 0 ? Math.max(0, Math.min(100, (manaCur / manaMax) * 100)) : 0;
                    const gear = equippedGear[h.sourceId];
                    const xpNeeded = evalLevelFormula(
                      scenario.rules?.xpToNextLevelFormula ?? 'level * 100',
                      h.level ?? 1,
                      (h.level ?? 1) * 100
                    );
                    return (
                      <div key={h.instanceId} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', gap: 8 }}>
                          <strong>
                            {h.name} <span style={{ color: 'var(--gold)', fontWeight: 600 }}>Lv.{h.level ?? 1}</span>
                          </strong>
                          <span>
                            <Heart size={10} color="var(--emerald)" style={{ verticalAlign: 'middle' }} /> {h.currentHp}/{h.maxHp}
                            {h.shield > 0 ? ` (+${h.shield})` : ''} • Sanity {spCur}/{spMax} • Mana {manaCur}/{manaMax}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.64rem', color: 'var(--muted)' }}>
                          <span>XP {h.xp ?? 0}/{xpNeeded} • AC {h.ac} • Atk +{h.atkBonus ?? 0}</span>
                          {(gear?.weapon || gear?.armor) && (
                            <span style={{ color: '#fde68a' }}>
                              {gear.weapon ? `⚔ ${gear.weapon.name}` : ''}
                              {gear.weapon && gear.armor ? ' • ' : ''}
                              {gear.armor ? `🛡 ${gear.armor.name}` : ''}
                            </span>
                          )}
                        </div>
                        <div className="hp-bar-bg" style={{ height: 5 }}>
                          <div className="hp-bar-fill" style={{ width: `${hpPct}%` }} />
                        </div>
                        <div className="hp-bar-bg" style={{ height: 3 }}>
                          <div className="hp-bar-fill" style={{ width: `${spPct}%`, background: '#38bdf8' }} />
                        </div>
                        <div className="hp-bar-bg" style={{ height: 3 }}>
                          <div className="hp-bar-fill" style={{ width: `${manaPct}%`, background: '#a855f7' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* TOP-RIGHT OVERLAY: Collapsible Notifications + Bag / Items */}
          <div
            style={{
              position: 'absolute',
              top: isCompactMobile ? 'max(6px, env(safe-area-inset-top, 0px))' : 12,
              right: isCompactMobile ? 'max(6px, env(safe-area-inset-right, 0px))' : 12,
              zIndex: 20,
              width: isCompactMobile ? 'auto' : 'min(320px, calc(100vw - 24px))',
              maxWidth: isCompactMobile ? 'calc(100vw - 12px)' : undefined,
              display: 'flex',
              flexDirection: 'column',
              gap: isCompactMobile ? 4 : 8,
            }}
          >
            <div
              style={{
                padding: isCompactMobile ? '4px 8px' : '8px 10px',
                borderRadius: isCompactMobile ? 8 : 10,
                background: 'rgba(24, 18, 38, 0.88)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(168, 85, 247, 0.55)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: notifCollapsed ? 0 : isCompactMobile ? 3 : 5,
                transition: 'gap 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: isCompactMobile ? 'wrap' : 'nowrap' }}>
                <span
                  onClick={() => setNotifCollapsed((v) => !v)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: isCompactMobile ? '0.72rem' : '0.78rem', fontWeight: 700, color: '#e9d5ff', cursor: 'pointer' }}
                >
                  <Bell size={12} /> Log
                  <ChevronDown
                    size={12}
                    style={{
                      transform: notifCollapsed ? 'rotate(0deg)' : 'rotate(180deg)',
                      transition: 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  <span className="badge badge-gold" style={{ fontSize: isCompactMobile ? '0.68rem' : undefined }}>
                    <Coins size={11} /> {activeGold}g
                  </span>
                  <button
                    type="button"
                    className={`btn btn-sm ${bagOpen && bagInitialTab === 'items' ? 'btn-primary' : ''}`}
                    onClick={() => {
                      if (bagOpen && bagInitialTab === 'items') {
                        setBagOpen(false);
                      } else {
                        setBagInitialTab('items');
                        setBagOpen(true);
                      }
                    }}
                  >
                    <Briefcase size={11} /> Bag ({activeInventory.reduce((acc, i) => acc + i.quantity, 0)})
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${bagOpen && bagInitialTab === 'equip' ? 'btn-primary' : ''}`}
                    onClick={() => {
                      if (bagOpen && bagInitialTab === 'equip') {
                        setBagOpen(false);
                      } else {
                        setBagInitialTab('equip');
                        setBagOpen(true);
                      }
                    }}
                    title="Manage Hero Equipment & Stats"
                  >
                    <Swords size={11} color={bagOpen && bagInitialTab === 'equip' ? undefined : 'var(--gold)'} /> Equip
                  </button>
                </div>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateRows: notifCollapsed ? '0fr' : '1fr',
                  opacity: notifCollapsed ? 0 : 1,
                  pointerEvents: notifCollapsed ? 'none' : 'auto',
                  transition: 'grid-template-rows 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease',
                }}
                aria-hidden={notifCollapsed}
              >
                <div style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: isCompactMobile ? 3 : 5 }}>
                  <div style={{ fontSize: isCompactMobile ? '0.68rem' : '0.76rem', color: '#f3e8ff' }}>
                    {banner ?? (showTouchControls ? 'Use Joystick to move • Tap Interact near objects.' : 'Move with WASD / Arrows • Press [E] near chests, doors & portals.')}
                  </div>
                  {logs.filter((entry) => entry.category !== 'loot_chest').slice(0, 2).map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        fontSize: '0.7rem',
                        color: '#cbd5e1',
                        borderTop: '1px solid rgba(255,255,255,0.08)',
                        paddingTop: 4,
                      }}
                    >
                      <strong style={{ color: '#e9d5ff' }}>{entry.title}</strong>
                      {entry.details[0] ? ` — ${entry.details[0]}` : ''}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* MOBILE TOUCH CONTROLS: Floating Joystick (Bottom-Left, below HUD/modals) & Action Buttons (Bottom-Right) */}
          {!inCombat && !victoryResult && (() => {
            const mmCfg = resolveMinimapConfig(activeMap, scenario.rules);
            if (!mmCfg.enabled) return null;
            const exploredSet = exploredMinimapByMap[activeMap.id] ?? new Set<number>();
            const isRevealed = revealedMinimapIds.includes(activeMap.id);
            const mapEnemies = liveEnemies
              .filter((e) => e.mapId === activeMap.id)
              .map((e) => ({ id: e.id, x: e.x, y: e.y }));
            const mates = Object.values(heroWorlds)
              .filter((hw) => hw.mapId === activeMap.id && hw.heroId !== localHeroId)
              .map((hw) => ({ heroId: hw.heroId, x: hw.x, y: hw.y }));
            return (
              <MinimapWidget
                map={activeMap}
                config={mmCfg}
                explored={exploredSet}
                mapRevealed={isRevealed}
                playerPos={partyPos}
                playerFacing={playerFacing}
                customTerrains={liveCustomTerrains}
                liveEnemies={mapEnemies}
                teammates={mates}
                openedChestIds={new Set(openedChestIds)}
                unlockedDoorIds={new Set(unlockedDoorIds)}
                resolvedEventIds={new Set(resolvedEventIds)}
                visible={minimapVisible}
                expanded={minimapExpanded}
                isCompactMobile={isCompactMobile}
                onToggleVisible={() => setMinimapVisible((v) => !v)}
                onSetExpanded={setMinimapExpanded}
              />
            );
          })()}
          <FloatingJoystick
            enabled={showTouchControls}
            disabled={isLocalInputPaused || Boolean(campaignResults || (inCombat && (inspectedSkill || inspectedCombatantId)))}
            zIndex={17}
            maxRadius={55}
            onVectorChange={handleFloatingJoystickVector}
          />
          {showTouchControls && (
            <>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  swingSword();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    swingSword();
                  }
                }}
                style={{
                  position: 'absolute',
                  bottom: isCompactMobile ? 'max(16px, calc(env(safe-area-inset-bottom, 0px) + 10px))' : 32,
                  right: isCompactMobile ? 'max(88px, calc(env(safe-area-inset-right, 0px) + 82px))' : 118,
                  zIndex: 25,
                  width: isCompactMobile ? 60 : 72,
                  height: isCompactMobile ? 60 : 72,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #ef4444, #991b1b)',
                  border: '2px solid #fecaca',
                  boxShadow: '0 0 18px rgba(239, 68, 68, 0.55)',
                  color: '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  fontSize: isCompactMobile ? '0.6rem' : '0.66rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  touchAction: 'none',
                  userSelect: 'none',
                }}
                title="Swing Sword (Space)"
              >
                <Swords size={isCompactMobile ? 17 : 20} />
                <span>Sword</span>
              </button>

              <button
                type="button"
                disabled={!nearbyInteractable}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (nearbyInteractable) interactWith(nearbyInteractable.placement);
                }}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && nearbyInteractable) {
                    e.preventDefault();
                    interactWith(nearbyInteractable.placement);
                  }
                }}
                style={{
                  position: 'absolute',
                  bottom: isCompactMobile ? 'max(16px, calc(env(safe-area-inset-bottom, 0px) + 10px))' : 32,
                  right: isCompactMobile ? 'max(14px, calc(env(safe-area-inset-right, 0px) + 8px))' : 26,
                  zIndex: 25,
                  width: isCompactMobile ? 66 : 82,
                  height: isCompactMobile ? 66 : 82,
                  borderRadius: '50%',
                  background: nearbyInteractable
                    ? 'radial-gradient(circle, #facc15, #ca8a04)'
                    : 'rgba(13, 17, 23, 0.65)',
                  border: nearbyInteractable ? '2px solid #fef08a' : '2px solid rgba(148, 163, 184, 0.35)',
                  boxShadow: nearbyInteractable
                    ? '0 0 22px rgba(250, 204, 21, 0.65)'
                    : '0 8px 24px rgba(0,0,0,0.45)',
                  color: nearbyInteractable ? '#0f172a' : '#94a3b8',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  fontSize: isCompactMobile ? '0.62rem' : '0.68rem',
                  fontWeight: 800,
                  cursor: nearbyInteractable ? 'pointer' : 'default',
                  touchAction: 'none',
                  userSelect: 'none',
                }}
              >
                <Hand size={isCompactMobile ? 18 : 22} />
                <span>{nearbyInteractable ? nearbyInteractable.actionLabel.split(' ')[0] : 'Interact'}</span>
              </button>
            </>
          )}

          {!visibleDialogueView && nearbyInteractable?.placement.kind === 'npc' && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => interactWith(nearbyInteractable.placement)}
              style={{
                position: 'absolute',
                bottom: showTouchControls
                  ? isCompactMobile
                    ? 96
                    : 126
                  : 'calc(16px + env(safe-area-inset-bottom, 0px))',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 26,
                minHeight: 44,
                padding: '8px 18px',
                borderRadius: 999,
                boxShadow: '0 8px 24px rgba(0,0,0,0.65)',
                fontSize: 'clamp(0.84rem, 2.2vw, 0.96rem)',
              }}
            >
              💬 {nearbyInteractable.actionLabel}
            </button>
          )}
        </>
      )}

      {/* ===================== FULLSCREEN BATTLE SCREEN ===================== */}
      {(inCombat || Boolean(victoryResult)) && (
        <div
          ref={battleContainerRef}
          onPointerDown={(e) => {
            const targetEl = e.target as HTMLElement;
            if (!targetEl.closest('[data-combatant-token]')) {
              setHoveredCombatantId(null);
            }
            if (
              inCombat &&
              !victoryResult &&
              !isBusyAnimating &&
              combatHudStage === 'ready' &&
              !inspectedCombatantId &&
              (e.pointerType !== 'mouse' || e.button === 0) &&
              !targetEl.closest(
                '[data-combat-hud-overlay], .combat-skill-bar, [data-combat-inspect-panel], button, a, input, select, textarea'
              )
            ) {
              panDragRef.current = {
                active: true,
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                startPanX: panTargetRef.current.x,
                startPanY: panTargetRef.current.y,
                didDrag: false,
              };
            }
          }}
          onClickCapture={(e) => {
            if (suppressArenaClickRef.current) {
              e.stopPropagation();
              e.preventDefault();
              suppressArenaClickRef.current = false;
            }
          }}
          onClick={(e) => {
            const targetEl = e.target as HTMLElement;
            if (
              combatHudStyle === 'radial' &&
              inspectedCombatantId &&
              !targetEl.closest('[data-combatant-token]') &&
              !targetEl.closest('[data-combat-inspect-panel]')
            ) {
              closeCombatantInspect();
            }
          }}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            background: 'radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 60%, #090d12 100%)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: isCompactMobile ? '6px 10px' : 20,
            gap: isCompactMobile ? 4 : 8,
            overflow: 'hidden',
            boxSizing: 'border-box',
          }}
        >
          {/* Top-center Battle Banner */}
          <div data-combat-hud-overlay="true" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10, flexShrink: 0, gap: 6, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' }}>
              <span
                className="badge badge-crimson"
                style={{ fontSize: isCompactMobile ? '0.72rem' : '0.82rem', padding: isCompactMobile ? '3px 8px' : '5px 10px' }}
              >
                <Swords size={isCompactMobile ? 11 : 13} />{' '}
                {victoryResult ? 'Victory!' : activeActor ? `${activeActor.name}'s Turn` : 'Combat Ended'}
              </span>
              {(() => {
                const effectiveEntryTag =
                  combatEntryTag ??
                  (localEncounter?.combatEntryTag === 'ambush' || localEncounter?.combatEntryTag === 'danger'
                    ? localEncounter.combatEntryTag
                    : null);
                if (!effectiveEntryTag) return null;
                return (
                <span
                  ref={combatEntryBadgeRef}
                  data-combat-entry-badge="true"
                  style={{
                    transform: 'skewX(-12deg)',
                    padding: isCompactMobile ? '2px 10px' : '4px 18px',
                    background:
                      effectiveEntryTag === 'ambush'
                        ? 'linear-gradient(135deg, rgba(6,78,59,0.96), rgba(16,185,129,0.92))'
                        : 'linear-gradient(135deg, rgba(127,29,29,0.96), rgba(220,38,38,0.92))',
                    border: effectiveEntryTag === 'ambush' ? '2px solid #fde047' : '2px solid #fca5a5',
                    boxShadow:
                      effectiveEntryTag === 'ambush'
                        ? '0 0 16px rgba(250,204,21,0.45), 0 4px 12px rgba(0,0,0,0.65)'
                        : '0 0 16px rgba(239,68,68,0.5), 0 4px 12px rgba(0,0,0,0.65)',
                    color: effectiveEntryTag === 'ambush' ? '#fef08a' : '#fff',
                    fontSize: isCompactMobile ? '0.78rem' : '1.05rem',
                    fontWeight: 900,
                    letterSpacing: '0.1em',
                    textShadow: '0 2px 6px rgba(0,0,0,0.85)',
                    userSelect: 'none',
                    opacity: combatTransition?.preset === 'slash' && combatTransition.variant !== 'normal' ? 0 : 1,
                  }}
                >
                  {effectiveEntryTag === 'ambush' ? 'AMBUSH!!' : 'DANGER!!'}
                </span>
                );
              })()}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${audioSettingsOpen ? 'btn-primary' : ''}`}
                onClick={() => setAudioSettingsOpen((v) => !v)}
                title="Audio & Interface Settings"
              >
                <Settings size={13} />
              </button>
              <button
                type="button"
                className={`btn btn-sm ${aiDmOpen ? 'btn-primary' : ''}`}
                onClick={() => setAiDmOpen((v) => !v)}
                title="Open AI GM Free-Form Action Drawer"
              >
                <Bot size={13} color={aiDmOpen ? undefined : '#e9d5ff'} /> AI GM
              </button>
              {onExitToStudio && (
                <button type="button" className="btn btn-sm" onClick={onExitToStudio}>
                  <LogOut size={13} /> Studio
                </button>
              )}
            </div>
          </div>

          {/* Center Arena: Left Party Tokens vs Right Monster Tokens */}
          <div
            ref={arenaRef}
            style={{
              flex: 1,
              minHeight: 0,
              overflow: 'visible',
              position: 'relative',
              zIndex: 2,
              touchAction: 'none',
              padding: isCompactMobile ? '2px 2vw' : '0 6vw',
              paddingBottom:
                combatHudStage !== 'hidden' &&
                !skillBarHidden &&
                !luckAnim &&
                !(combatHudStyle === 'radial' && Boolean(inspectedCombatantId))
                  ? skillBarHeight + (isCompactMobile ? 12 : 18)
                  : 0,
              gap: isCompactMobile ? 12 : 40,
              boxSizing: 'border-box',
              transform:
                combatHudStyle === 'radial' && inspectedCombatantId
                  ? inspectCameraTransform
                  : 'translate(0px, 0px) scale(1)',
              transition:
                'padding-bottom 0.4s cubic-bezier(0.22, 1, 0.36, 1), transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          >
            <div
              ref={cameraLayerRef}
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                boxSizing: 'border-box',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: isCompactMobile ? 12 : 40,
                transformOrigin: '50% 50%',
                willChange: 'transform',
              }}
            >
            {(() => {
              const resolvedFieldResonance = resolveFieldResonance(
                localEncounter?.fieldResonance ?? scenario.rules?.fieldResonance,
                localEncounter?.advantageState ?? 'normal'
              );
              if (resolvedFieldResonance === 'legacy') return null;
              return (
                <FieldCanvas
                  preset={resolvedFieldResonance}
                  fieldPresets={scenario.fieldPresets}
                  seed={localEncounter?.encounterId ?? 'combat'}
                  style={{ inset: '-18%', width: '136%', height: '136%', zIndex: 0 }}
                />
              );
            })()}
            <canvas
              ref={combatParticleCanvasRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 25,
              }}
            />
            {/* Left Side: Player Party */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: isCompactMobile ? 6 : 28,
                zIndex: heroColumnZ,
                ...(isCompactMobile && battleHeroes.length >= 2
                  ? {
                      transform: `scale(${Math.max(
                        0.48,
                        Math.min(
                          1,
                          (viewportSize.h - 190) / Math.max(1, battleHeroes.length * 102)
                        )
                      ).toFixed(3)})`,
                      transformOrigin: 'left center',
                    }
                  : {}),
              }}
            >
              {battleHeroes.map((h) => {
                const isTurn = activeActor?.instanceId === h.instanceId;
                const isAllyConfirmTarget =
                  pendingConfirmSkill !== null &&
                  (pendingConfirmSkill.target === 'all_heroes' ||
                    pendingConfirmSkill.target === 'random_hero' ||
                    pendingConfirmSkill.target === 'random_all' ||
                    (pendingConfirmSkill.target === 'self' && h.instanceId === activeActor?.instanceId));
                const isAllyPickable =
                  (pendingTargetAction?.targetSide === 'ally' || isAllyConfirmTarget) && h.currentHp > 0;
                const hpPct = h.maxHp > 0 ? Math.max(0, Math.min(100, (h.currentHp / h.maxHp) * 100)) : 0;
                const spMax = h.maxSp ?? 100;
                const spCur = h.currentSp ?? spMax;
                const spPct = computeSpBarPct(spCur, spMax, h.minSp ?? 0);
                const manaMax = h.maxMana ?? 50;
                const manaCur = h.currentMana ?? manaMax;
                const manaPct = manaMax > 0 ? Math.max(0, Math.min(100, (manaCur / manaMax) * 100)) : 0;
                const isHit = battleAnim?.targetId === h.instanceId && battleAnim.phase === 'impact';

                return (
                  <div
                    key={h.instanceId}
                    data-combatant-token="true"
                    data-combatant-row={h.instanceId}
                    onClick={(e) => {
                      if (combatHudStage !== 'ready' || h.currentHp <= 0) return;
                      if (pendingConfirmSkill && isAllyConfirmTarget) {
                        executeHeroSkillOnTarget(pendingConfirmSkill);
                        return;
                      }
                      if (pendingTargetAction?.targetSide === 'ally') {
                        if (pendingTargetAction.kind === 'skill') {
                          executeHeroSkillOnTarget(pendingTargetAction.skill, h.instanceId);
                        } else {
                          handleUseItem(pendingTargetAction.awarded, h.instanceId);
                        }
                        return;
                      }
                      if (combatHudStage === 'ready' && h.currentHp > 0) {
                        e.stopPropagation();
                        openCombatantInspect(h.instanceId, 'hero', e.currentTarget);
                      }
                    }}
                    onMouseEnter={() => {
                      if (combatHudStage === 'ready' && !inspectedCombatantId) {
                        setHoveredCombatantId(h.instanceId);
                      }
                    }}
                    onMouseLeave={() => setHoveredCombatantId((cur) => (cur === h.instanceId ? null : cur))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: isCompactMobile ? 8 : 14,
                      cursor: combatHudStage === 'ready' && h.currentHp > 0 ? 'pointer' : 'default',
                      pointerEvents: combatHudStage === 'ready' ? 'auto' : 'none',
                      opacity: h.currentHp <= 0 ? 0.35 : 1,
                      transform: isHit
                        ? 'translateX(-12px)'
                        : 'translate3d(var(--action-offset-x, 0px), var(--action-offset-y, 0px), 0)',
                      transition: isHit ? 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
                    }}
                  >
                    {combatHudStyle === 'radial' ? (
                      <RadialCombatToken
                        combatant={h}
                        side="hero"
                        compact={isCompactMobile}
                        isTurn={isTurn}
                        isPickable={isAllyPickable}
                        isAiTarget={enemyAiPreview?.targetId === h.instanceId}
                        isAiTargetActive={
                          enemyAiPreview?.targetId === h.instanceId &&
                          (enemyAiPreview.step === 'moving_target' || enemyAiPreview.step === 'clicking_target')
                        }
                        isHit={isHit}
                        hudVisible={combatHudStage !== 'hidden'}
                        hudInteractive={combatHudStage === 'ready' && !inspectedCombatantId}
                        hovered={hoveredCombatantId === h.instanceId}
                        dimmed={Boolean(inspectedCombatantId && inspectedCombatantId !== h.instanceId)}
                        floatingPopups={floatingPopups.filter((p) => p.targetId === h.instanceId)}
                        varBadges={renderVarBadges(h.localVars)}
                        hasActiveVars={Boolean(
                          h.localVars && Object.values(h.localVars).some((v) => isVarStateActive(v))
                        )}
                      />
                    ) : (
                      <>
                    {/* HP / SP / Mana Bars to the left of token */}
                    <div
                      className={`radial-hud-layer ${combatHudStage !== 'hidden' ? 'visible' : ''}`}
                      style={{ width: isCompactMobile ? 96 : 115, textAlign: 'right' }}
                    >
                      <div
                        style={{
                          fontSize: isCompactMobile ? '0.68rem' : '0.82rem',
                          fontWeight: 700,
                          color: '#f8fafc',
                          marginBottom: isCompactMobile ? 1 : 3,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {h.name}
                      </div>
                      <div style={{ fontSize: isCompactMobile ? '0.6rem' : '0.7rem', color: '#86efac', lineHeight: 1.15 }}>
                        HP {h.currentHp}/{h.maxHp} {h.shield > 0 ? `(+${h.shield})` : ''}
                      </div>
                      <div className="hp-bar-bg" style={{ height: isCompactMobile ? 4 : 6, marginBottom: isCompactMobile ? 1 : 3 }}>
                        <div className="hp-bar-fill" style={{ width: `${hpPct}%` }} />
                      </div>
                      <div style={{ fontSize: isCompactMobile ? '0.58rem' : '0.7rem', color: '#7dd3fc', lineHeight: 1.15 }}>
                        SP {spCur}/{spMax}
                      </div>
                      <div className="hp-bar-bg" style={{ height: isCompactMobile ? 3 : 5, marginBottom: isCompactMobile ? 1 : 3 }}>
                        <div className="hp-bar-fill" style={{ width: `${spPct}%`, background: '#38bdf8' }} />
                      </div>
                      <div style={{ fontSize: isCompactMobile ? '0.58rem' : '0.7rem', color: '#d8b4fe', lineHeight: 1.15 }}>
                        MP {manaCur}/{manaMax}
                      </div>
                      <div className="hp-bar-bg" style={{ height: isCompactMobile ? 3 : 4 }}>
                        <div className="hp-bar-fill" style={{ width: `${manaPct}%`, background: '#a855f7' }} />
                      </div>
                    </div>

                    {/* Blue Hero Circle + Active Turn Ring */}
                    <div
                      data-combatant-id={h.instanceId}
                      style={{
                        position: 'relative',
                        width: isCompactMobile ? 42 : 68,
                        height: isCompactMobile ? 42 : 68,
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, #38bdf8, #0284c7)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontWeight: 900,
                        fontSize: isCompactMobile ? '0.64rem' : '0.88rem',
                        flexShrink: 0,
                        boxShadow: isAllyPickable
                          ? '0 0 0 4px #10b981, 0 0 18px rgba(16, 185, 129, 0.85)'
                          : enemyAiPreview?.targetId === h.instanceId &&
                            (enemyAiPreview.step === 'moving_target' || enemyAiPreview.step === 'clicking_target')
                          ? '0 0 0 5px #ef4444, 0 0 24px rgba(239, 68, 68, 0.85)'
                          : isTurn
                          ? isCompactMobile
                            ? '0 0 0 3px #0f172a, 0 0 0 6px #facc15, 0 0 14px rgba(250, 204, 21, 0.7)'
                            : '0 0 0 6px #0f172a, 0 0 0 11px #facc15, 0 0 24px rgba(250, 204, 21, 0.7)'
                          : enemyAiPreview?.targetId === h.instanceId
                          ? '0 0 0 3px #ef4444, 0 0 16px rgba(239, 68, 68, 0.75)'
                          : isHit
                          ? '0 0 22px #ef4444'
                          : '0 6px 18px rgba(0,0,0,0.55)',
                        border: '2px solid #e0f2fe',
                      }}
                    >
                      {h.name.slice(0, isCompactMobile ? 4 : 5)}
                      {floatingPopups
                        .filter((p) => p.targetId === h.instanceId)
                        .map((p, pidx) => (
                          <span
                            key={p.id}
                            style={{
                              position: 'absolute',
                              top: -20 - pidx * 16,
                              left: '50%',
                              transform: 'translateX(-50%)',
                              color: p.color,
                              fontWeight: 900,
                              fontSize: isCompactMobile ? '0.75rem' : '0.9rem',
                              textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                              whiteSpace: 'nowrap',
                              pointerEvents: 'none',
                            }}
                          >
                            {p.text}
                          </span>
                        ))}
                    </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Ranged / Magic Projectile Visual */}
            {battleAnim &&
              (battleAnim.kind === 'ranged' || battleAnim.kind === 'magic') &&
              battleAnim.projStartX !== undefined &&
              (battleAnim.phase === 'stance' ||
                battleAnim.phase === 'travel' ||
                battleAnim.phase === 'impact') && (
              <div
                style={{
                  position: 'absolute',
                  left:
                    battleAnim.projStartX !== undefined && battleAnim.projEndX !== undefined
                      ? battleAnim.phase === 'stance'
                        ? battleAnim.projStartX
                        : battleAnim.projEndX
                      : '50%',
                  top:
                    battleAnim.projStartY !== undefined && battleAnim.projEndY !== undefined
                      ? battleAnim.phase === 'stance'
                        ? battleAnim.projStartY
                        : battleAnim.projEndY
                      : '50%',
                  transform:
                    battleAnim.projStartX !== undefined
                      ? battleAnim.phase === 'impact'
                        ? 'translate(-50%, -50%) scale(1.6)'
                        : 'translate(-50%, -50%) scale(1)'
                      : battleAnim.phase === 'stance'
                      ? 'translate(-120px, -50%) scale(1)'
                      : 'translate(140px, -50%) scale(1.5)',
                  transition: `left ${battleAnim.projDuration ?? PROJECTILE_MS}ms cubic-bezier(0.45, 0, 0.55, 1), top ${
                    battleAnim.projDuration ?? PROJECTILE_MS
                  }ms cubic-bezier(0.45, 0, 0.55, 1), transform 0.16s ease-out`,
                  width: isCompactMobile ? 18 : 24,
                  height: isCompactMobile ? 18 : 24,
                  borderRadius: '50%',
                  background: battleAnim.kind === 'magic' ? '#c084fc' : '#facc15',
                  boxShadow: `0 0 24px ${battleAnim.kind === 'magic' ? '#a855f7' : '#eab308'}`,
                  pointerEvents: 'none',
                  zIndex: 20,
                }}
              />
            )}

            {/* Right Side: Monster Tokens */}
            <div
              style={{
                ...(battleEnemies.length > 3
                  ? {
                      display: 'grid',
                      gridTemplateRows: 'repeat(3, auto)',
                      gridAutoFlow: 'column',
                      columnGap: isCompactTouch ? 10 : 20,
                      rowGap: isCompactTouch ? 6 : 14,
                      zIndex: enemyColumnZ,
                      alignItems: 'center',
                    }
                  : {
                      display: 'flex',
                      flexDirection: 'column',
                      gap: isCompactTouch ? 8 : 28,
                      zIndex: enemyColumnZ,
                    }),
                ...(isCompactMobile && Math.min(3, battleEnemies.length) >= 2
                  ? {
                      transform: `scale(${Math.max(
                        0.48,
                        Math.min(
                          1,
                          (viewportSize.h - 190) / Math.max(1, Math.min(3, battleEnemies.length) * 102)
                        )
                      ).toFixed(3)})`,
                      transformOrigin: 'right center',
                    }
                  : {}),
              }}
            >
              {battleEnemies.map((c) => {
                const isTarget = selectedTargetId === c.instanceId;
                const isTurn = activeActor?.instanceId === c.instanceId;
                const isEnemyConfirmTarget =
                  pendingConfirmSkill !== null &&
                  (pendingConfirmSkill.target === 'all_monsters' ||
                    pendingConfirmSkill.target === 'random_monster' ||
                    pendingConfirmSkill.target === 'random_all');
                const isEnemyPickable =
                  (pendingTargetAction?.targetSide === 'enemy' || isEnemyConfirmTarget) && c.currentHp > 0;
                const hpPct = c.maxHp > 0 ? Math.max(0, Math.min(100, (c.currentHp / c.maxHp) * 100)) : 0;
                const spMax = c.maxSp ?? 100;
                const spCur = c.currentSp ?? spMax;
                const spPct = computeSpBarPct(spCur, spMax, c.minSp ?? 0);
                const isHit = battleAnim?.targetId === c.instanceId && battleAnim.phase === 'impact';

                return (
                  <div
                    key={c.instanceId}
                    data-combatant-token="true"
                    data-combatant-row={c.instanceId}
                    onClick={(e) => {
                      if (combatHudStage !== 'ready' || c.currentHp <= 0) return;
                      if (pendingConfirmSkill && isEnemyConfirmTarget) {
                        executeHeroSkillOnTarget(pendingConfirmSkill);
                        return;
                      }
                      if (pendingTargetAction?.targetSide === 'enemy') {
                        if (pendingTargetAction.kind === 'skill') {
                          executeHeroSkillOnTarget(pendingTargetAction.skill, c.instanceId);
                        } else {
                          handleUseItem(pendingTargetAction.awarded, c.instanceId);
                        }
                        return;
                      }
                      setSelectedTargetId(c.instanceId);
                      if (combatHudStage === 'ready' && c.currentHp > 0) {
                        e.stopPropagation();
                        openCombatantInspect(c.instanceId, 'monster', e.currentTarget);
                      }
                    }}
                    onMouseEnter={() => {
                      if (combatHudStage === 'ready' && !inspectedCombatantId) {
                        setHoveredCombatantId(c.instanceId);
                      }
                    }}
                    onMouseLeave={() => setHoveredCombatantId((cur) => (cur === c.instanceId ? null : cur))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: isCompactMobile ? 8 : 14,
                      cursor: combatHudStage === 'ready' && c.currentHp > 0 ? 'pointer' : 'default',
                      pointerEvents: combatHudStage === 'ready' ? 'auto' : 'none',
                      opacity: c.currentHp <= 0 ? 0.3 : 1,
                      transform: isHit
                        ? 'translateX(14px)'
                        : 'translate3d(var(--action-offset-x, 0px), var(--action-offset-y, 0px), 0)',
                      transition: isHit ? 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
                    }}
                  >
                    {combatHudStyle === 'radial' ? (
                      <RadialCombatToken
                        combatant={c}
                        side="monster"
                        compact={isCompactMobile}
                        isTurn={isTurn}
                        isPickable={isEnemyPickable}
                        isAiTarget={enemyAiPreview?.targetId === c.instanceId}
                        isAiTargetActive={
                          enemyAiPreview?.targetId === c.instanceId &&
                          (enemyAiPreview.step === 'moving_target' || enemyAiPreview.step === 'clicking_target')
                        }
                        isHit={isHit}
                        hudVisible={combatHudStage !== 'hidden'}
                        hudInteractive={combatHudStage === 'ready' && !inspectedCombatantId}
                        hovered={hoveredCombatantId === c.instanceId}
                        dimmed={Boolean(inspectedCombatantId && inspectedCombatantId !== c.instanceId)}
                        floatingPopups={floatingPopups.filter((p) => p.targetId === c.instanceId)}
                        varBadges={renderVarBadges(c.localVars)}
                        hasActiveVars={Boolean(
                          c.localVars && Object.values(c.localVars).some((v) => isVarStateActive(v))
                        )}
                      />
                    ) : (
                      <>
                    {/* Red Monster Circle */}
                    <div
                      data-combatant-id={c.instanceId}
                      style={{
                        position: 'relative',
                        width: isCompactMobile ? 44 : 72,
                        height: isCompactMobile ? 44 : 72,
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, #ef4444, #991b1b)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontWeight: 900,
                        fontSize: isCompactMobile ? '0.64rem' : '0.82rem',
                        flexShrink: 0,
                        boxShadow:
                          isEnemyPickable
                            ? '0 0 0 5px #facc15, 0 0 24px rgba(250, 204, 21, 0.85)'
                            : enemyAiPreview?.targetId === c.instanceId &&
                              (enemyAiPreview.step === 'moving_target' || enemyAiPreview.step === 'clicking_target')
                            ? '0 0 0 5px #10b981, 0 0 24px rgba(16, 185, 129, 0.85)'
                            : isTurn
                            ? isCompactMobile
                              ? '0 0 0 3px #0f172a, 0 0 0 6px #a855f7, 0 0 14px rgba(168, 85, 247, 0.7)'
                              : '0 0 0 5px #0f172a, 0 0 0 9px #a855f7, 0 0 22px rgba(168, 85, 247, 0.7)'
                            : isHit
                            ? '0 0 24px #ffffff'
                            : '0 6px 18px rgba(0,0,0,0.55)',
                        border: '2px solid #fecaca',
                      }}
                    >
                      {c.name.slice(0, isCompactMobile ? 4 : 6)}
                      {floatingPopups
                        .filter((p) => p.targetId === c.instanceId)
                        .map((p, pidx) => (
                          <span
                            key={p.id}
                            style={{
                              position: 'absolute',
                              top: -20 - pidx * 16,
                              left: '50%',
                              transform: 'translateX(-50%)',
                              color: p.color,
                              fontWeight: 900,
                              fontSize: isCompactMobile ? '0.75rem' : '0.9rem',
                              textShadow: '0 2px 6px rgba(0,0,0,0.9)',
                              whiteSpace: 'nowrap',
                              pointerEvents: 'none',
                            }}
                          >
                            {p.text}
                          </span>
                        ))}
                    </div>

                    {/* HP / SP Bars to the right of enemy token */}
                    <div
                      className={`radial-hud-layer ${combatHudStage !== 'hidden' ? 'visible' : ''}`}
                      style={{ width: isCompactMobile ? 100 : 120 }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: isCompactMobile ? 1 : 3 }}>
                        <strong
                          style={{
                            fontSize: isCompactMobile ? '0.68rem' : '0.82rem',
                            color: '#f8fafc',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {c.name}
                        </strong>
                        {isTarget && c.currentHp > 0 && (
                          <span className="badge badge-gold" style={{ fontSize: isCompactMobile ? '0.54rem' : '0.62rem', padding: isCompactMobile ? '1px 4px' : undefined }}>
                            TARGET
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: isCompactMobile ? '0.6rem' : '0.7rem', color: '#fca5a5', lineHeight: 1.15 }}>
                        HP {c.currentHp}/{c.maxHp} {c.shield > 0 ? `(+${c.shield})` : ''}
                      </div>
                      <div className="hp-bar-bg" style={{ height: isCompactMobile ? 4 : 6, marginBottom: isCompactMobile ? 1 : 3 }}>
                        <div className="hp-bar-fill" style={{ width: `${hpPct}%`, background: '#ef4444' }} />
                      </div>
                      <div style={{ fontSize: isCompactMobile ? '0.58rem' : '0.7rem', color: '#7dd3fc', lineHeight: 1.15 }}>
                        SP {spCur}/{spMax}
                      </div>
                      <div className="hp-bar-bg" style={{ height: isCompactMobile ? 3 : 5 }}>
                        <div className="hp-bar-fill" style={{ width: `${spPct}%`, background: '#38bdf8' }} />
                      </div>
                    </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Hover Tooltip (Legacy HUD mode only): Shows full stats, buffs, and Burn/Bleed/etc stacks */}
            {combatHudStyle === 'legacy' && combatHudStage === 'ready' && hoveredCombatant && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 30,
                  minWidth: 260,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(13, 17, 23, 0.95)',
                  border: '1px solid var(--gold)',
                  boxShadow: '0 10px 28px rgba(0,0,0,0.7)',
                  pointerEvents: 'none',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong style={{ color: 'var(--gold)' }}>{hoveredCombatant.name}</strong>
                  <span className="badge badge-cyan">AC {hoveredCombatant.ac}</span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#e2e8f0', marginBottom: 6 }}>
                  HP: {hoveredCombatant.currentHp}/{hoveredCombatant.maxHp} • Shield: {hoveredCombatant.shield} • SP: {hoveredCombatant.currentSp ?? 100}/{hoveredCombatant.maxSp ?? 100}
                </div>
                {hoveredCombatant.buffs.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                    {hoveredCombatant.buffs.map((b, i) => (
                      <span key={i} className="badge badge-emerald" style={{ fontSize: '0.68rem' }}>
                        {b.stat.toUpperCase()} {b.amount >= 0 ? `+${b.amount}` : b.amount} ({b.turnsRemaining}t)
                      </span>
                    ))}
                  </div>
                )}
                {renderVarBadges(hoveredCombatant.localVars)}
                {(!hoveredCombatant.localVars ||
                  Object.values(hoveredCombatant.localVars).every((v) => !isVarStateActive(v))) &&
                  hoveredCombatant.buffs.length === 0 && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>No active status effects.</div>
                  )}
              </div>
            )}
            {luckAnim && (() => {
              return (
                <div
                  key={luckAnim.id}
                  ref={luckCardRef}
                  data-side={luckAnim.anchor?.side ?? 'left'}
                  className={`luck-card${luckAnim.closing ? ' closing' : ''}`}
                  style={{
                    position: 'absolute',
                    ...(luckAnim.anchor
                      ? {
                          left: luckAnim.anchor.x,
                          top: luckAnim.anchor.y,
                          transform:
                            luckAnim.anchor.side === 'below'
                              ? 'translate(-50%, 0)'
                              : luckAnim.anchor.side === 'right'
                              ? 'translate(0, -50%)'
                              : 'translate(-100%, -50%)',
                        }
                      : { bottom: 14, left: '50%', transform: 'translateX(-50%)' }),
                    zIndex: 35,
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    padding: isCompactMobile ? '6px 12px' : '8px 14px',
                    borderRadius: 14,
                    background: 'rgba(15, 23, 42, 0.92)',
                    border: '1px solid rgba(250, 204, 21, 0.5)',
                    boxShadow: '0 10px 28px rgba(0,0,0,0.75)',
                    willChange: 'opacity, filter',
                  }}
                >
                  <div
                    style={{
                      fontSize: isCompactMobile ? '0.72rem' : '0.82rem',
                      fontWeight: 700,
                      color: 'var(--gold)',
                      whiteSpace: 'nowrap',
                      textAlign: 'center',
                      width: '100%',
                    }}
                  >
                    {luckAnim.skillName}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
                    {luckAnim.events.map((ev, idx) =>
                      ev.kind === 'coin' ? (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {(() => {
                            const landed = Boolean(luckAnim.landing || luckAnim.phase === 'settled');
                            const success = ev.result === 'Heads';
                            return (
                              <div
                                style={{
                                  width: 44,
                                  height: 44,
                                  transform: landed ? 'scale(0.75)' : 'scale(1)',
                                  transformOrigin: '50% 50%',
                                  transition: `transform ${COIN_LAND_LEAD_MS}ms cubic-bezier(0.33, 1, 0.68, 1)`,
                                  willChange: 'transform',
                                }}
                              >
                                <div
                                  className={luckAnim.phase === 'rolling' ? 'anim-coin-spin' : ''}
                                  style={{
                                    position: 'relative',
                                    width: '100%',
                                    height: '100%',
                                    transformStyle: 'preserve-3d',
                                  }}
                                >
                                  {/* Stationary copper flip face */}
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      borderRadius: '50%',
                                      background:
                                        'radial-gradient(circle at 34% 30%, #f6c28b 0%, #d98d4f 38%, #a85a29 68%, #6e3417 100%)',
                                      border: '3px solid #e7a86b',
                                      boxShadow:
                                        '0 4px 12px rgba(0,0,0,0.5), inset 0 0 10px rgba(90, 45, 20, 0.55)',
                                      opacity: landed ? 0 : 1,
                                      transition: `opacity ${COIN_LAND_LEAD_MS}ms linear`,
                                    }}
                                  >
                                    <span
                                      style={{
                                        position: 'absolute',
                                        inset: 6,
                                        borderRadius: '50%',
                                        border: '1px solid rgba(255, 226, 196, 0.35)',
                                      }}
                                    />
                                  </div>
                                  {/* Resolved face (gold heads / darker copper tails) */}
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      borderRadius: '50%',
                                      background: success
                                        ? 'radial-gradient(circle at 34% 30%, #fff6cf 0%, #f5d97a 36%, #d4af37 70%, #8a6a12 100%)'
                                        : 'radial-gradient(circle at 34% 30%, #c4845a 0%, #8c4820 38%, #5c2b10 72%, #331506 100%)',
                                      border: success ? '3px solid #f5d97a' : '3px solid #8c4b27',
                                      boxShadow: success
                                        ? '0 0 18px rgba(245, 217, 122, 0.95), inset 0 0 12px rgba(255, 248, 214, 0.55)'
                                        : '0 0 14px rgba(140, 72, 32, 0.65), inset 0 0 12px rgba(32, 12, 4, 0.72)',
                                      opacity: landed ? 1 : 0,
                                      transition: `opacity ${COIN_LAND_LEAD_MS}ms linear`,
                                    }}
                                  >
                                    <span
                                      style={{
                                        position: 'absolute',
                                        inset: 6,
                                        borderRadius: '50%',
                                        border: success
                                          ? '1px solid rgba(255, 248, 214, 0.6)'
                                          : '1px solid rgba(212, 146, 102, 0.4)',
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                          <div
                            className={luckAnim.phase === 'rolling' ? 'anim-dice-tumble' : ''}
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: 10,
                              background:
                                luckAnim.phase === 'rolling'
                                  ? 'linear-gradient(135deg, #6366f1, #4338ca)'
                                  : ev.pass
                                  ? 'linear-gradient(135deg, #10b981, #047857)'
                                  : 'linear-gradient(135deg, #ef4444, #991b1b)',
                              border: '2px solid #e0e7ff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 900,
                              fontSize: '1.05rem',
                              color: '#fff',
                              boxShadow:
                                luckAnim.phase === 'settled'
                                  ? ev.pass
                                    ? '0 0 18px rgba(16, 185, 129, 0.85)'
                                    : '0 0 18px rgba(239, 68, 68, 0.8)'
                                  : '0 4px 12px rgba(0,0,0,0.5)',
                            }}
                          >
                            {luckAnim.phase === 'rolling' ? `d${ev.sides}` : ev.roll}
                          </div>
                          <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                            {ev.label} {luckAnim.phase === 'settled' ? (ev.pass ? '✓' : '✗') : ''}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })()}
            </div>
          </div>


          {/* Bottom-Center HUD: Active Player HP/SP + Usable Skills */}
          <div
            ref={skillBarRef}
            className={`combat-skill-bar ${
              combatHudStage === 'hidden' ||
              skillBarHidden ||
              Boolean(luckAnim) ||
              (combatHudStyle === 'radial' && Boolean(inspectedCombatantId))
                ? 'hidden'
                : ''
            }`}
            style={{
              bottom: isCompactMobile ? 8 : 14,
              width: isCompactMobile ? 'calc(100vw - 16px)' : 'min(760px, calc(100vw - 24px))',
              zIndex: 10,
              pointerEvents:
                combatHudStage === 'ready' &&
                !skillBarHidden &&
                !luckAnim &&
                !(combatHudStyle === 'radial' && Boolean(inspectedCombatantId))
                  ? 'auto'
                  : 'none',
            }}
          >
            {/* PC Skill Hover Drawer — slides up smoothly from underneath the purple bar */}
            {!isCompactTouch && (() => {
              const canShowDrawer =
                combatHudStage === 'ready' &&
                !(combatHudStyle === 'radial' && Boolean(inspectedCombatantId)) &&
                battleSubMenu === 'skills' &&
                activeActor?.kind === 'hero' &&
                isLocalPlayersTurn &&
                !pendingTargetAction &&
                !pendingConfirmSkill &&
                !isBusyAnimating;
              const isDrawerOpen = canShowDrawer && Boolean(hoveredSkill);
              const drawerSkill = (isDrawerOpen ? hoveredSkill : lastHoveredSkill) ?? null;
              const cdLeft = drawerSkill && activeActor ? (activeActor.skillCooldowns?.[drawerSkill.id] ?? 0) : 0;
              const spCost = drawerSkill?.spCost ?? 0;
              const mpCost = drawerSkill?.manaCost ?? 0;
              const lacksSp = Boolean(drawerSkill && activeActor && spCost > 0 && (activeActor.currentSp ?? 100) < spCost);
              const lacksMp = Boolean(drawerSkill && activeActor && (activeActor.currentMana ?? 50) < mpCost);
              return (
                <div
                  ref={skillDrawerRef}
                  aria-hidden={!isDrawerOpen}
                  className={`skill-hover-drawer${isDrawerOpen ? ' open' : ''}`}
                >
                  {drawerSkill && (
                    <div
                      className="card"
                      style={{
                        padding: '10px 14px 16px',
                        borderColor: 'rgba(168, 85, 247, 0.5)',
                        background: 'rgba(15, 23, 42, 0.97)',
                        boxShadow: '0 -10px 28px rgba(0, 0, 0, 0.55)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        maxHeight: '42vh',
                        overflow: 'hidden',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.96rem', color: 'var(--gold)' }}>{drawerSkill.name}</strong>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          <span className="badge badge-purple">{drawerSkill.attackType ?? 'skill'}</span>
                          <span className="badge badge-cyan">{drawerSkill.target.replace(/_/g, ' ')}</span>
                          {cdLeft > 0 ? (
                            <span className="badge badge-red">On CD ({cdLeft}T)</span>
                          ) : (drawerSkill.cooldownTurns ?? 0) > 0 ? (
                            <span className="badge badge-gold">{drawerSkill.cooldownTurns}T CD</span>
                          ) : null}
                          {spCost > 0 && (
                            <span className={`badge ${lacksSp ? 'badge-red' : 'badge-cyan'}`}>{spCost} SP</span>
                          )}
                          {mpCost > 0 && (
                            <span className={`badge ${lacksMp ? 'badge-red' : 'badge-purple'}`}>{mpCost} MP</span>
                          )}
                        </div>
                      </div>
                      {drawerSkill.description && (
                        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)' }}>
                          {drawerSkill.description}
                        </p>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3,
                          padding: '7px 10px',
                          borderRadius: 8,
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#93c5fd', marginBottom: 1 }}>
                          Effect Blocks
                        </div>
                        {formatEffectBlockTree(drawerSkill.blocks).map((line) => (
                          <div
                            key={line.id}
                            style={{
                              paddingLeft: line.depth * 14,
                              fontSize: '0.76rem',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 6,
                              color: line.depth === 0 ? 'var(--text)' : '#cbd5e1',
                            }}
                          >
                            <span>{line.icon}</span>
                            <span>{line.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div
              style={{
                position: 'relative',
                zIndex: 2,
                borderRadius: isCompactMobile ? 8 : 12,
                overflow: 'hidden',
                border: '1px solid var(--border)',
                boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
              }}
            >
            {/* Purple Bar: Active Turn Player HP & SP */}
            <div
              style={{
                background: 'linear-gradient(90deg, #7e22ce, #a855f7)',
                padding: isCompactMobile ? '4px 10px' : '10px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: isCompactMobile ? 6 : 12,
              }}
            >
              <strong style={{ color: '#fff', fontSize: isCompactMobile ? '0.76rem' : '0.92rem' }}>
                {victoryResult
                  ? 'Victory!'
                  : !activeActor
                  ? 'Combat Ended'
                  : activeActor.kind === 'hero'
                  ? isLocalPlayersTurn
                    ? `${activeActor.name} — Ready`
                    : `Waiting for ${activeActor.name}'s player...`
                  : `${activeActor.name} — Monster Turn`}
              </strong>
              {activeActor && (
                <div style={{ display: 'flex', alignItems: 'center', gap: isCompactMobile ? 10 : 14, fontSize: isCompactMobile ? '0.72rem' : '0.82rem', color: '#fff', fontWeight: 700 }}>
                  <span>HP: {activeActor.currentHp}/{activeActor.maxHp}{activeActor.shield > 0 ? ` (+${activeActor.shield})` : ''}</span>
                  <span>SP: {activeActor.currentSp ?? 100}/{activeActor.maxSp ?? 100}</span>
                </div>
              )}
            </div>

            {/* Dark Grey Bar: Usable Skills / Bag / Escape */}
            <div
              style={{
                background: '#1e242c',
                padding: isCompactMobile ? '6px 8px' : 12,
                maxHeight: isCompactMobile ? '34vh' : undefined,
                overflowY: 'auto',
              }}
            >
              {isPendingJoinerInCombat ? (
                <div style={{ padding: '10px 4px', textAlign: 'center', color: '#fde047', fontSize: '0.88rem', fontWeight: 600 }}>
                  ⏳ You stepped into this battle! Joining after the current action completes...
                </div>
              ) : activeActor?.kind === 'hero' && !isLocalPlayersTurn ? (
                <div style={{ padding: '10px 4px', textAlign: 'center', color: 'var(--muted)', fontSize: '0.86rem' }}>
                  Waiting for <strong style={{ color: 'var(--gold)' }}>{activeActor.name}</strong>&apos;s player to act...
                </div>
              ) : activeActor?.kind === 'hero' ? (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: isCompactMobile ? 4 : 6, marginBottom: isCompactMobile ? 6 : 10 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${battleSubMenu === 'skills' ? 'btn-primary' : ''}`}
                      onClick={() => setBattleSubMenu('skills')}
                    >
                      <Swords size={12} /> Skills
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${battleSubMenu === 'items' ? 'btn-primary' : ''}`}
                      onClick={() => setBattleSubMenu('items')}
                    >
                      <Sparkles size={12} /> Items ({activeInventory.filter((e) => isConsumableItem(e.item)).reduce((s, e) => s + e.quantity, 0)})
                    </button>
                    {!isBossCombat && (
                      <button type="button" className="btn btn-sm btn-danger" onClick={handleEscapeBattle} style={{ marginLeft: 'auto' }}>
                        Escape
                      </button>
                    )}
                  </div>

                  {pendingConfirmSkill ? (
                    <div
                      style={{
                        padding: isCompactMobile ? '8px 10px' : '12px 16px',
                        borderRadius: 8,
                        background: 'rgba(250, 204, 21, 0.12)',
                        border: '1px solid var(--gold)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong style={{ color: 'var(--gold)', fontSize: isCompactMobile ? '0.78rem' : '0.9rem' }}>
                        Confirm "{pendingConfirmSkill.name}"? (
                        {pendingConfirmSkill.target === 'all_monsters'
                          ? 'Targets all Monsters — click any Monster or Confirm'
                          : pendingConfirmSkill.target === 'all_heroes'
                          ? 'Targets all Heroes — click any Hero or Confirm'
                          : pendingConfirmSkill.target === 'self'
                          ? 'Targets yourself — click your Hero or Confirm'
                          : pendingConfirmSkill.target === 'random_monster'
                          ? 'Targets a random Monster — click any Monster or Confirm'
                          : pendingConfirmSkill.target === 'random_hero'
                          ? 'Targets a random Hero — click any Hero or Confirm'
                          : 'Targets a random Unit — click any Unit or Confirm'}
                        )
                      </strong>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => executeHeroSkillOnTarget(pendingConfirmSkill)}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setPendingConfirmSkill(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : pendingTargetAction ? (
                    <div
                      style={{
                        padding: isCompactMobile ? '8px 10px' : '14px 16px',
                        borderRadius: 8,
                        background: 'rgba(250, 204, 21, 0.12)',
                        border: '1px solid var(--gold)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <strong style={{ color: 'var(--gold)', fontSize: isCompactMobile ? '0.78rem' : '0.9rem' }}>
                        {pendingTargetAction.targetSide === 'ally'
                          ? 'Click a Hero token on the left to use '
                          : 'Click a Monster token on the right to use '}
                        "{pendingTargetAction.kind === 'skill' ? pendingTargetAction.skill.name : pendingTargetAction.awarded.item.name}"
                      </strong>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setPendingTargetAction(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : battleSubMenu === 'skills' ? (
                    <div
                      className={!isCompactTouch ? 'no-scrollbar' : undefined}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isCompactTouch
                          ? 'repeat(auto-fit, minmax(150px, 1fr))'
                          : 'repeat(auto-fit, minmax(210px, 1fr))',
                        gap: isCompactTouch ? 5 : 8,
                        ...(!isCompactTouch
                          ? {
                              maxHeight: 138,
                              overflowY: 'auto',
                              overscrollBehavior: 'contain',
                            }
                          : {}),
                      }}
                    >
                      {activeActor.skills.map((skill) => {
                        const cost = skill.spCost ?? 0;
                        const mCost = skill.manaCost ?? 0;
                        const cdLeft = activeActor.skillCooldowns?.[skill.id] ?? 0;
                        const canAfford =
                          cdLeft <= 0 &&
                          (cost <= 0 || (activeActor.currentSp ?? 100) >= cost) &&
                          (activeActor.currentMana ?? 50) >= mCost;
                        const atkType =
                          skill.attackType ??
                          (skill.target === 'single_monster' || skill.target === 'random_monster' || skill.target === 'all_monsters' || skill.target === 'random_all'
                            ? 'melee'
                            : 'support');
                        return (
                          <div
                            key={skill.id}
                            onMouseEnter={() => {
                              if (!isCompactTouch) {
                                triggerMotionBlurAnim(skillDrawerRef.current, 'ui', 220);
                                setHoveredSkill(skill);
                                setLastHoveredSkill(skill);
                              }
                            }}
                            onMouseLeave={() => {
                              if (!isCompactTouch) {
                                triggerMotionBlurAnim(skillDrawerRef.current, 'ui', 200);
                                setHoveredSkill((cur) => (cur?.id === skill.id ? null : cur));
                              }
                            }}
                            style={{ position: 'relative', display: 'flex', alignItems: 'stretch' }}
                          >
                            <button
                              type="button"
                              disabled={!canAfford || Boolean(battleAnim)}
                              onClick={() => handleHeroSkill(skill)}
                              style={{
                                flex: 1,
                                textAlign: 'left',
                                padding: isCompactTouch ? '5px 26px 5px 7px' : '8px 10px',
                                borderRadius: 8,
                                border: '1px solid var(--border)',
                                background: canAfford ? 'var(--surface-2)' : 'rgba(15, 23, 42, 0.5)',
                                color: 'var(--text)',
                                cursor: canAfford ? 'pointer' : 'not-allowed',
                                opacity: canAfford ? 1 : 0.5,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: isCompactTouch ? 1 : 3,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                                <strong style={{ fontSize: isCompactTouch ? '0.74rem' : '0.84rem' }}>{skill.name}</strong>
                                <div style={{ display: 'flex', gap: 3 }}>
                                  {!isCompactTouch && (
                                    <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>{atkType}</span>
                                  )}
                                  {cdLeft > 0 ? (
                                    <span className="badge badge-red" style={{ fontSize: '0.62rem' }}>CD {cdLeft}T</span>
                                  ) : (skill.cooldownTurns ?? 0) > 0 ? (
                                    <span className="badge badge-gold" style={{ fontSize: '0.62rem' }}>{skill.cooldownTurns}T CD</span>
                                  ) : null}
                                  {cost > 0 && <span className="badge badge-cyan" style={{ fontSize: '0.62rem' }}>{cost} SP</span>}
                                  {mCost > 0 && <span className="badge badge-purple" style={{ fontSize: '0.62rem' }}>{mCost} MP</span>}
                                </div>
                              </div>
                              <div style={{ fontSize: isCompactTouch ? '0.66rem' : '0.72rem', color: 'var(--gold)' }}>
                                {summarizeOutcomeRange(skill.blocks)}
                              </div>
                              {!isCompactTouch && skill.description && (
                                <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{skill.description}</div>
                              )}
                            </button>
                            {isCompactTouch && (
                              <button
                                type="button"
                                aria-label={`Inspect ${skill.name}`}
                                title={`View ${skill.name} effect blocks`}
                                onClick={() => setInspectedSkill(skill)}
                                style={{
                                  position: 'absolute',
                                  top: isCompactMobile ? 4 : 6,
                                  right: isCompactMobile ? 4 : 6,
                                  width: isCompactMobile ? 18 : 20,
                                  height: isCompactMobile ? 18 : 20,
                                  borderRadius: '999px',
                                  border: '1px solid rgba(148, 163, 184, 0.4)',
                                  background: 'rgba(15, 23, 42, 0.9)',
                                  color: '#93c5fd',
                                  fontSize: isCompactMobile ? '0.66rem' : '0.72rem',
                                  fontWeight: 700,
                                  lineHeight: 1,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  padding: 0,
                                }}
                              >
                                ?
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    (() => {
                      const combatConsumables = activeInventory.filter((e) => isConsumableItem(e.item));
                      return (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {combatConsumables.length === 0 ? (
                            <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                              No usable consumables in bag. (Equipment cannot be changed during combat.)
                            </span>
                          ) : (
                            combatConsumables.map((entry) => (
                              <button
                                key={entry.item.id}
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleUseItem(entry)}
                                title={entry.item.description}
                              >
                                Use {entry.item.name} (×{entry.quantity})
                              </button>
                            ))
                          )}
                        </div>
                      );
                    })()
                  )}
                </>
              ) : (
                <div style={{ position: 'relative' }}>
                  <div style={{ fontSize: '0.76rem', color: '#e9d5ff', marginBottom: 8, fontWeight: 700 }}>
                    {victoryResult || !activeActor ? 'Encounter complete.' : `${activeActor.name} is selecting a skill...`}
                  </div>
                  <div
                    ref={skillGridRef}
                    className={!isCompactTouch ? 'no-scrollbar' : undefined}
                    style={{
                      position: 'relative',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                      gap: 8,
                      ...(!isCompactTouch
                        ? {
                            maxHeight: 138,
                            overflowY: 'auto',
                            overscrollBehavior: 'contain',
                          }
                        : {}),
                    }}
                  >
                    {(activeActor?.skills ?? []).map((skill) => {
                      const isPicked = enemyAiPreview?.skillId === skill.id;
                      const isClicking = isPicked && enemyAiPreview?.step === 'clicking_skill';
                      const cost = skill.spCost ?? 0;
                      const atkType =
                        skill.attackType ??
                        (skill.target === 'single_hero' || skill.target === 'random_hero' || skill.target === 'all_heroes' || skill.target === 'random_all'
                          ? 'melee'
                          : 'support');
                      return (
                        <div
                          key={skill.id}
                          data-skill-id={skill.id}
                          style={{
                            textAlign: 'left',
                            padding: '8px 10px',
                            borderRadius: 8,
                            border: `1px solid ${isPicked ? '#facc15' : 'var(--border)'}`,
                            background: isClicking
                              ? 'rgba(220, 38, 38, 0.35)'
                              : isPicked
                              ? 'rgba(250, 204, 21, 0.14)'
                              : 'var(--surface-2)',
                            transform: isClicking ? 'scale(0.96)' : 'scale(1)',
                            transition: 'all 0.14s ease',
                            color: 'var(--text)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 3,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: '0.84rem' }}>{skill.name}</strong>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>{atkType}</span>
                              {cost > 0 && <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>{cost} SP</span>}
                            </div>
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>{summarizeOutcomeRange(skill.blocks)}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            </div>
          </div>

          {/* Animated Fake Mouse Cursor for Monster AI (spans skill bar + battle stage) */}
          {enemyAiPreview && (
            <div
              style={{
                position: 'absolute',
                left: enemyAiPreview.cursorX,
                top: enemyAiPreview.cursorY,
                transform:
                  enemyAiPreview.step === 'clicking_skill' || enemyAiPreview.step === 'clicking_target'
                    ? 'translate(-4px, -2px) scale(0.82)'
                    : 'translate(-4px, -2px) scale(1)',
                transition: 'left 0.4s cubic-bezier(0.22, 1, 0.36, 1), top 0.4s cubic-bezier(0.22, 1, 0.36, 1), transform 0.12s ease',
                pointerEvents: 'none',
                zIndex: 60,
              }}
            >
              {(enemyAiPreview.step === 'clicking_skill' || enemyAiPreview.step === 'clicking_target') && (
                <span
                  style={{
                    position: 'absolute',
                    left: -8,
                    top: -10,
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    border: `2px solid ${enemyAiPreview.step === 'clicking_target' ? '#ef4444' : '#facc15'}`,
                    boxShadow: `0 0 12px ${enemyAiPreview.step === 'clicking_target' ? '#ef4444' : '#facc15'}`,
                  }}
                />
              )}
              <svg width="24" height="24" viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.85))' }}>
                <path
                  d="M4 2 L4 19 L9 14.5 L12.5 21.5 L15 20.2 L11.5 13.2 L18 13 Z"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}
        </div>
      )}

      {/* Defeat Overlay */}
      {isDefeat && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
          }}
        >
          <div className="card" style={{ borderColor: 'var(--crimson)', background: 'var(--crimson-soft)', textAlign: 'center', padding: 24 }}>
            <h2 style={{ margin: '0 0 12px 0', color: '#fca5a5' }}>Party Defeated!</h2>
            <button type="button" className="btn btn-primary" onClick={restartAdventure}>
              <RotateCcw size={14} /> Restart Adventure
            </button>
          </div>
        </div>
      )}

      {/* Guardian vs Directional Encounter Prompt */}
      {ambushPrompt && (() => {
        const leadHero = livingHeroes[0] ?? heroes[0];
        const heroLevel = leadHero?.level ?? 1;
        const spMax = leadHero?.maxSp ?? 100;
        const spCur = leadHero?.currentSp ?? spMax;
        const spCoinPct = computeSpHeadsChancePct(spCur, spMax, leadHero?.minSp ?? 0);
        const enemyTemplates = ambushPrompt.enemyIds
          .map((id) => liveEnemiesCatalog.find((e) => e.id === id))
          .filter(Boolean);
        const enemyLevel =
          enemyTemplates.length > 0
            ? Math.round(enemyTemplates.reduce((s, e) => s + (e?.level ?? 1), 0) / enemyTemplates.length)
            : 1;
        const levelClashPct = Math.max(15, Math.min(90, 50 + (heroLevel - enemyLevel) * 12));
        const encDir = ambushPrompt.encounterDirection ?? 'front';

        const badgeLabel = !ambushPrompt.isAmbushable
          ? 'GUARDIAN'
          : encDir === 'enemy_behind'
          ? 'AMBUSHED!'
          : encDir === 'player_behind'
          ? 'BACKSTAB!'
          : 'CLASH';

        return (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 55,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 480, width: '100%', borderColor: 'var(--crimson)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span className="badge badge-crimson">{badgeLabel}</span>
              <h3 style={{ margin: 0 }}>{ambushPrompt.enemyName}</h3>
            </div>
            <p style={{ color: '#d0d7de', margin: '0 0 14px 0' }}>
              {!ambushPrompt.isAmbushable ? (
                <>
                  You encountered <strong>{ambushPrompt.enemyName}</strong> ({ambushPrompt.enemyIds.length}{' '}
                  {ambushPrompt.enemyIds.length === 1 ? 'enemy' : 'enemies'}). This Guardian blocks the way — engage in battle or step back?
                </>
              ) : encDir === 'enemy_behind' ? (
                <>
                  <strong>{ambushPrompt.enemyName}</strong> struck you from behind!{' '}
                  <strong style={{ color: '#fca5a5' }}>Monster Advantage — all enemies act first!</strong>
                </>
              ) : encDir === 'player_behind' ? (
                <>
                  You snuck up behind <strong>{ambushPrompt.enemyName}</strong>! Flip a coin (<strong>85% Heads</strong>) for{' '}
                  <strong style={{ color: '#86efac' }}>Hero Ambush (All Heroes First + 3 Shield)</strong>, or try to slip past.
                </>
              ) : (
                <>
                  Face-to-face clash with <strong>{ambushPrompt.enemyName}</strong> (Lv.{enemyLevel} vs your Lv.{heroLevel})! Coin Flip (
                  <strong>{levelClashPct}% Heads</strong>): Heads = Hero Ambush, Tails = Monster Advantage!
                </>
              )}
            </p>
            {!ambushPrompt.isAmbushable && enemyLevel > heroLevel && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  marginBottom: 12,
                  background: 'rgba(239, 68, 68, 0.16)',
                  border: '1px solid rgba(248, 113, 113, 0.55)',
                  color: '#fecaca',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                ⚠️ Danger: This Guardian is Lv.{enemyLevel} (higher than your Lv.{heroLevel}). Consider leveling up or stocking supplies before engaging!
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ambushPrompt.isAmbushable && encDir === 'enemy_behind' && (
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => {
                    const p = ambushPrompt;
                    setAmbushPrompt(null);
                    startCombatWithEnemyIds(p.enemyIds, `${p.enemyName} (Monster Advantage!)`, 'enemy', p.placement.id);
                  }}
                >
                  <span>⚠️ Brace for Ambush! (All Enemies Act First)</span>
                  <span className="badge badge-crimson">Monster Advantage</span>
                </button>
              )}

              {ambushPrompt.isAmbushable && encDir === 'player_behind' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      const flip = tossCoin(Math.random, 85);
                      recordCoinFlipTelemetry(runTelemetryRef.current, flip, livingHeroes[0] ?? heroes[0]);
                      const ok = flip === 'Heads';
                      triggerAnimatedCheck(
                        'coin',
                        `Backstab ${p.enemyName}`,
                        flip.toUpperCase(),
                        ok ? `HEADS (85%)! Hero Ambush — All Heroes First + 3 Shield!` : `TAILS! Normal randomized combat!`,
                        ok,
                        () => startCombatWithEnemyIds(p.enemyIds, p.enemyName, ok ? 'hero' : 'none', p.placement.id)
                      );
                    }}
                  >
                    <span>🗡️ Backstab Ambush! (All Heroes Act First)</span>
                    <span className="badge badge-gold">Coin (85% Heads)</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      const flip = tossCoin(Math.random, spCoinPct);
                      recordCoinFlipTelemetry(runTelemetryRef.current, flip, livingHeroes[0] ?? heroes[0]);
                      const ok = flip === 'Heads';
                      triggerAnimatedCheck(
                        'coin',
                        `Escape ${p.enemyName}`,
                        flip.toUpperCase(),
                        ok ? 'HEADS! Slipped away safely!' : 'TAILS! Caught in battle!',
                        ok,
                        () => {
                          if (ok) {
                            partyPosRef.current = p.prevPos;
                            setPartyPos(p.prevPos);
                            setLiveEnemies((prev) =>
                              prev.map((e) => (e.id === p.placement.id ? { ...e, chasing: false } : e))
                            );
                            setBanner(`Escaped from ${p.enemyName}!`);
                          } else {
                            startCombatWithEnemyIds(p.enemyIds, `${p.enemyName} (Caught!)`, 'none', p.placement.id);
                          }
                        }
                      );
                    }}
                  >
                    <span>🥷 Escape / Slip Past</span>
                    <span className="badge badge-purple">Coin ({spCoinPct}% Heads • SP)</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      startCombatWithEnemyIds(p.enemyIds, p.enemyName, 'none', p.placement.id);
                    }}
                  >
                    <span>⚔️ Fight! (Random Turn Order)</span>
                    <span className="badge badge-crimson">Direct</span>
                  </button>
                </>
              )}

              {ambushPrompt.isAmbushable && encDir === 'front' && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      const flip = tossCoin(Math.random, levelClashPct);
                      recordCoinFlipTelemetry(runTelemetryRef.current, flip, livingHeroes[0] ?? heroes[0]);
                      const ok = flip === 'Heads';
                      triggerAnimatedCheck(
                        'coin',
                        `Clash ${p.enemyName}`,
                        flip.toUpperCase(),
                        ok
                          ? `HEADS (${levelClashPct}%)! Hero Ambush — All Heroes First + 3 Shield!`
                          : `TAILS! Monster Advantage — All Enemies Act First!`,
                        ok,
                        () => startCombatWithEnemyIds(p.enemyIds, p.enemyName, ok ? 'hero' : 'enemy', p.placement.id)
                      );
                    }}
                  >
                    <span>⚔️ Clash for Initiative!</span>
                    <span className="badge badge-gold">Coin ({levelClashPct}% Heads • Lv)</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      const flip = tossCoin(Math.random, spCoinPct);
                      recordCoinFlipTelemetry(runTelemetryRef.current, flip, livingHeroes[0] ?? heroes[0]);
                      const ok = flip === 'Heads';
                      triggerAnimatedCheck(
                        'coin',
                        `Escape ${p.enemyName}`,
                        flip.toUpperCase(),
                        ok ? 'HEADS! Slipped away safely!' : 'TAILS! Caught in battle!',
                        ok,
                        () => {
                          if (ok) {
                            partyPosRef.current = p.prevPos;
                            setPartyPos(p.prevPos);
                            setLiveEnemies((prev) =>
                              prev.map((e) => (e.id === p.placement.id ? { ...e, chasing: false } : e))
                            );
                            setBanner(`Escaped from ${p.enemyName}!`);
                          } else {
                            startCombatWithEnemyIds(p.enemyIds, `${p.enemyName} (Caught!)`, 'none', p.placement.id);
                          }
                        }
                      );
                    }}
                  >
                    <span>🥷 Escape / Slip Past</span>
                    <span className="badge badge-purple">Coin ({spCoinPct}% Heads • SP)</span>
                  </button>
                </>
              )}

              {!ambushPrompt.isAmbushable && (
                <>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      if (
                        multiplayerRole !== 'singleplayer' &&
                        Object.keys(heroWorldsRef.current).length > 1
                      ) {
                        handleBossReadyAction('ready', {
                          placementId: p.placement.id,
                          mapId: currentMapId,
                          enemyIds: p.enemyIds,
                          enemyName: p.enemyName,
                          heroId: localHeroId,
                        });
                      } else {
                        launchCombatWithTransition(p.enemyIds, p.enemyName, 'none', p.placement.id, false);
                      }
                    }}
                  >
                    <span>⚔️ Engage &amp; Fight!</span>
                    <span className="badge badge-crimson">Direct</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      const p = ambushPrompt;
                      setAmbushPrompt(null);
                      partyPosRef.current = p.prevPos;
                      setPartyPos(p.prevPos);
                      setBanner(`Stepped back from ${p.enemyName}.`);
                    }}
                  >
                    <span>↩️ I&apos;m not ready (Step Back)</span>
                    <span className="badge badge-cyan">Retreat</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Multiplayer Boss / Miniboss Ready Check Modal */}
      {bossReadyCheck && !inCombat && (() => {
        const freeHeroes = heroes.filter(
          (h) => heroWorlds[h.instanceId]?.encounterId === null
        );
        const isLocalReady = bossReadyCheck.readyHeroIds.includes(localHeroId);
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.75)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 56,
              padding: 20,
            }}
          >
            <div className="card" style={{ maxWidth: 460, width: '100%', borderColor: 'var(--crimson)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span className="badge badge-crimson">BOSS READY CHECK</span>
                <h3 style={{ margin: 0 }}>{bossReadyCheck.enemyName}</h3>
              </div>
              <p style={{ color: '#d0d7de', margin: '0 0 12px 0', fontSize: '0.9rem' }}>
                {isLocalReady
                  ? 'Waiting for other player(s) to ready up for this fight...'
                  : 'A teammate wants to engage this Guardian! Ready up to join together.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                {freeHeroes.map((h) => {
                  const ready = bossReadyCheck.readyHeroIds.includes(h.instanceId);
                  return (
                    <div
                      key={h.instanceId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderRadius: 8,
                        background: 'var(--surface-2)',
                        border: `1px solid ${ready ? 'rgba(52, 211, 153, 0.55)' : 'var(--border)'}`,
                        fontSize: '0.84rem',
                      }}
                    >
                      <strong>{h.name}{h.instanceId === localHeroId ? ' (You)' : ''}</strong>
                      <span className={`badge ${ready ? 'badge-emerald' : 'badge-gold'}`}>
                        {ready ? 'Ready' : 'Waiting...'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {!isLocalReady ? (
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => handleBossReadyAction('ready')}
                  >
                    <span>⚔️ Ready to Fight!</span>
                    <span className="badge badge-crimson">Join</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => handleBossReadyAction('start_now')}
                  >
                    <span>⚡ Start Fight Immediately</span>
                    <span className="badge badge-gold">Don&apos;t Wait</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => handleBossReadyAction('cancel')}
                >
                  <span>↩️ Cancel / Step Back</span>
                  <span className="badge badge-cyan">Cancel</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Combat Entry Transition (Classic & Diagonal Slash) */}
      {combatTransition && combatTransition.preset === 'classic' && (
        <div
          key={combatTransition.key}
          className={`combat-transition-backdrop${combatTransition.holdActive ? ' holding' : ''}`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            pointerEvents: 'all',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background:
              combatTransition.variant === 'ambush'
                ? 'radial-gradient(circle, rgba(18,32,26,0.97) 0%, rgba(4,6,12,0.99) 75%)'
                : combatTransition.variant === 'danger'
                ? 'radial-gradient(circle, rgba(36,10,14,0.97) 0%, rgba(6,4,8,0.99) 75%)'
                : 'radial-gradient(circle, rgba(14,18,34,0.97) 0%, rgba(4,6,12,0.99) 75%)',
          }}
        >
          {combatTransition.holdActive && (
            <div
              className="combat-hold-pulse"
              style={{ position: 'absolute', inset: 0, zIndex: 7, pointerEvents: 'none' }}
            />
          )}
          {/* Screen flash */}
          <div
            className="combat-transition-flash"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                combatTransition.variant === 'ambush'
                  ? 'rgba(254, 240, 138, 0.85)'
                  : combatTransition.variant === 'danger'
                  ? 'rgba(254, 202, 202, 0.85)'
                  : 'rgba(224, 231, 255, 0.8)',
            }}
          />
          {/* Diagonal slash bars */}
          <div
            className="combat-slash-bar"
            style={{
              position: 'absolute',
              top: '18%',
              left: '-20%',
              width: '140%',
              height: 44,
              background:
                combatTransition.variant === 'ambush'
                  ? 'linear-gradient(90deg, transparent, #facc15, #34d399, transparent)'
                  : combatTransition.variant === 'danger'
                  ? 'linear-gradient(90deg, transparent, #ef4444, #991b1b, transparent)'
                  : 'linear-gradient(90deg, transparent, #60a5fa, #a855f7, transparent)',
              boxShadow: '0 0 28px rgba(0,0,0,0.6)',
            }}
          />
          <div
            className="combat-slash-bar-rev"
            style={{
              position: 'absolute',
              top: '44%',
              left: '-20%',
              width: '140%',
              height: 76,
              background:
                combatTransition.variant === 'ambush'
                  ? 'linear-gradient(90deg, transparent, rgba(16,185,129,0.92), rgba(250,204,21,0.95), transparent)'
                  : combatTransition.variant === 'danger'
                  ? 'linear-gradient(90deg, transparent, rgba(185,28,28,0.95), rgba(248,113,113,0.95), transparent)'
                  : 'linear-gradient(90deg, transparent, rgba(79,70,229,0.9), rgba(56,189,248,0.9), transparent)',
              boxShadow: '0 0 36px rgba(0,0,0,0.75)',
            }}
          />
          <div
            className="combat-slash-bar"
            style={{
              position: 'absolute',
              top: '72%',
              left: '-20%',
              width: '140%',
              height: 36,
              background:
                combatTransition.variant === 'ambush'
                  ? 'linear-gradient(90deg, transparent, #34d399, #facc15, transparent)'
                  : combatTransition.variant === 'danger'
                  ? 'linear-gradient(90deg, transparent, #dc2626, #f87171, transparent)'
                  : 'linear-gradient(90deg, transparent, #818cf8, #38bdf8, transparent)',
              boxShadow: '0 0 24px rgba(0,0,0,0.6)',
            }}
          />
          {/* AMBUSH!! / DANGER!! Banner */}
          {combatTransition.label && (
            <div
              className="combat-banner-slam"
              style={{
                position: 'relative',
                zIndex: 2,
                padding: '14px 44px',
                background:
                  combatTransition.variant === 'ambush'
                    ? 'linear-gradient(135deg, rgba(6,78,59,0.96), rgba(16,185,129,0.92))'
                    : 'linear-gradient(135deg, rgba(127,29,29,0.96), rgba(220,38,38,0.92))',
                border:
                  combatTransition.variant === 'ambush'
                    ? '3px solid #fde047'
                    : '3px solid #fca5a5',
                boxShadow:
                  combatTransition.variant === 'ambush'
                    ? '0 0 48px rgba(250,204,21,0.75), 0 10px 30px rgba(0,0,0,0.8)'
                    : '0 0 48px rgba(239,68,68,0.8), 0 10px 30px rgba(0,0,0,0.8)',
                color: combatTransition.variant === 'ambush' ? '#fef08a' : '#fff',
                fontSize: 'clamp(2.2rem, 6vw, 4rem)',
                fontWeight: 900,
                letterSpacing: '0.1em',
                textShadow: '0 4px 14px rgba(0,0,0,0.85)',
                userSelect: 'none',
              }}
            >
              {combatTransition.label}
            </div>
          )}
        </div>
      )}

      {/* Diagonal Slash Combat Entry Transition */}
      {combatTransition && combatTransition.preset === 'slash' && (
        <div
          key={combatTransition.key}
          data-combat-slash-phase={combatTransition.phase}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            pointerEvents: 'all',
            overflow: 'hidden',
          }}
        >
          {combatTransition.holdActive && (
            <div
              className="combat-hold-pulse"
              style={{ position: 'absolute', inset: 0, zIndex: 7, pointerEvents: 'none' }}
            />
          )}
          {/* Danger crimson-red screen tint (fades in over 80ms during focus, held in split, fades out to 0 as DANGER banner locks in) */}
          {combatTransition.variant === 'danger' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 3,
                pointerEvents: 'none',
                background: 'radial-gradient(circle, rgba(185, 28, 28, 0.28) 0%, rgba(127, 29, 29, 0.48) 100%)',
                opacity:
                  combatTransition.phase === 'focus'
                    ? combatTransition.focusActive
                      ? 1
                      : 0
                    : combatTransition.phase === 'banner' && combatTransition.dangerTintFade
                    ? 0
                    : 1,
                transition:
                  combatTransition.phase === 'focus'
                    ? 'opacity 80ms ease-out'
                    : 'opacity 420ms ease-out',
              }}
            />
          )}

          {/* Phase 1 (0ms -> 1000ms): Instant glowing diagonal slash line across player centroid */}
          {combatTransition.phase === 'focus' && combatTransition.split && (
            <div
              style={{
                position: 'absolute',
                left: `${combatTransition.split.center.x}%`,
                top: `${combatTransition.split.center.y}%`,
                width: '220vmax',
                height: 6,
                zIndex: 6,
                pointerEvents: 'none',
                borderRadius: 999,
                background:
                  combatTransition.variant === 'danger'
                    ? 'linear-gradient(90deg, transparent, #fecaca 15%, #ef4444 50%, #fecaca 85%, transparent)'
                    : 'linear-gradient(90deg, transparent, #fde047 15%, #ffffff 50%, #38bdf8 85%, transparent)',
                boxShadow:
                  combatTransition.variant === 'danger'
                    ? '0 0 28px 8px rgba(239, 68, 68, 0.95)'
                    : '0 0 28px 8px rgba(56, 189, 248, 0.95), 0 0 16px 4px rgba(250, 204, 21, 0.9)',
                transform: combatTransition.focusActive
                  ? `translate(-50%, -50%) rotate(${combatTransition.split.angleDeg}deg) scaleX(1)`
                  : `translate(-50%, -50%) rotate(${combatTransition.split.angleDeg}deg) scaleX(0.45)`,
                opacity: combatTransition.focusActive ? 1 : 0,
                transition: 'opacity 80ms ease-out, transform 80ms ease-out',
              }}
            />
          )}

          {/* Pre-mounted Mid-Top Banner underneath split halves (visible as soon as split opens, held 1.0s, then locks into HUD badge) */}
          {(combatTransition.phase === 'split' || combatTransition.phase === 'banner') && combatTransition.label && (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '25%',
                zIndex: 2,
                padding: '12px 36px',
                background:
                  combatTransition.variant === 'ambush'
                    ? 'linear-gradient(135deg, rgba(6,78,59,0.96), rgba(16,185,129,0.92))'
                    : 'linear-gradient(135deg, rgba(127,29,29,0.96), rgba(220,38,38,0.92))',
                border:
                  combatTransition.variant === 'ambush'
                    ? '3px solid #fde047'
                    : '3px solid #fca5a5',
                boxShadow:
                  combatTransition.variant === 'ambush'
                    ? '0 0 42px rgba(250,204,21,0.75), 0 10px 28px rgba(0,0,0,0.8)'
                    : '0 0 42px rgba(239,68,68,0.82), 0 10px 28px rgba(0,0,0,0.8)',
                color: combatTransition.variant === 'ambush' ? '#fef08a' : '#fff',
                fontSize: 'clamp(2rem, 5.5vw, 3.4rem)',
                fontWeight: 900,
                letterSpacing: '0.1em',
                textShadow: '0 4px 14px rgba(0,0,0,0.85)',
                userSelect: 'none',
                whiteSpace: 'nowrap',
                transform: combatTransition.bannerTarget
                  ? `translate3d(calc(-50% + ${combatTransition.bannerTarget.dx}px), calc(-50% + ${combatTransition.bannerTarget.dy}px), 0) scale(${combatTransition.bannerTarget.scale}) skewX(-12deg)`
                  : 'translate3d(-50%, -50%, 0) scale(1.15) skewX(-12deg)',
                transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                willChange: 'transform',
              }}
            >
              {combatTransition.label}
            </div>
          )}

          {/* Phase 2 (500ms -> 900ms): Left Half goes Left, Right Half goes Right along the center diagonal cut */}
          {combatTransition.phase === 'split' && combatTransition.split && (
            <>
              {/* Left Half (halfA) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 4,
                  clipPath: combatTransition.split.halfAPolygon,
                  transform: combatTransition.splitActive
                    ? `translate3d(calc(-105% + ${combatTransition.split.normalX * 14}vmin), calc(${combatTransition.split.normalY * 14}vmin), 0)`
                    : 'translate3d(0, 0, 0)',
                  transition: 'transform 980ms cubic-bezier(0.16, 1, 0.3, 1)',
                  willChange: 'transform',
                }}
              >
                {combatTransition.snapshotUrl ? (
                  <img
                    src={combatTransition.snapshotUrl}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: 'rgba(9, 13, 18, 0.92)' }} />
                )}
              </div>

              {/* Right Half (halfB) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 4,
                  clipPath: combatTransition.split.halfBPolygon,
                  transform: combatTransition.splitActive
                    ? `translate3d(calc(105% + ${-combatTransition.split.normalX * 14}vmin), calc(${-combatTransition.split.normalY * 14}vmin), 0)`
                    : 'translate3d(0, 0, 0)',
                  transition: 'transform 980ms cubic-bezier(0.16, 1, 0.3, 1)',
                  willChange: 'transform',
                }}
              >
                {combatTransition.snapshotUrl ? (
                  <img
                    src={combatTransition.snapshotUrl}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: 'rgba(9, 13, 18, 0.92)' }} />
                )}
              </div>

              {/* Glowing Cut Seam Streak Left (moves with Left Half) */}
              <div
                style={{
                  position: 'absolute',
                  left: `${combatTransition.split.center.x}%`,
                  top: `${combatTransition.split.center.y}%`,
                  width: '220vmax',
                  height: 5,
                  zIndex: 5,
                  pointerEvents: 'none',
                  background:
                    combatTransition.variant === 'danger'
                      ? 'linear-gradient(90deg, transparent, #fecaca 15%, #ef4444 50%, #fecaca 85%, transparent)'
                      : 'linear-gradient(90deg, transparent, #fde047 15%, #ffffff 50%, #38bdf8 85%, transparent)',
                  boxShadow:
                    combatTransition.variant === 'danger'
                      ? '0 0 22px 5px rgba(239, 68, 68, 0.95)'
                      : '0 0 22px 5px rgba(56, 189, 248, 0.9), 0 0 12px 2px rgba(250, 204, 21, 0.85)',
                  transform: combatTransition.splitActive
                    ? `translate3d(calc(-50% - 105vw + ${combatTransition.split.normalX * 14}vmin), calc(-50% + ${combatTransition.split.normalY * 14}vmin), 0) rotate(${combatTransition.split.angleDeg}deg)`
                    : `translate3d(-50%, -50%, 0) rotate(${combatTransition.split.angleDeg}deg)`,
                  transition: 'transform 980ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />

              {/* Glowing Cut Seam Streak Right (moves with Right Half) */}
              <div
                style={{
                  position: 'absolute',
                  left: `${combatTransition.split.center.x}%`,
                  top: `${combatTransition.split.center.y}%`,
                  width: '220vmax',
                  height: 5,
                  zIndex: 5,
                  pointerEvents: 'none',
                  background:
                    combatTransition.variant === 'danger'
                      ? 'linear-gradient(90deg, transparent, #fecaca 15%, #ef4444 50%, #fecaca 85%, transparent)'
                      : 'linear-gradient(90deg, transparent, #38bdf8 15%, #ffffff 50%, #fde047 85%, transparent)',
                  boxShadow:
                    combatTransition.variant === 'danger'
                      ? '0 0 22px 5px rgba(239, 68, 68, 0.95)'
                      : '0 0 22px 5px rgba(56, 189, 248, 0.9), 0 0 12px 2px rgba(250, 204, 21, 0.85)',
                  transform: combatTransition.splitActive
                    ? `translate3d(calc(-50% + 105vw + ${-combatTransition.split.normalX * 14}vmin), calc(-50% + ${-combatTransition.split.normalY * 14}vmin), 0) rotate(${combatTransition.split.angleDeg}deg)`
                    : `translate3d(-50%, -50%, 0) rotate(${combatTransition.split.angleDeg}deg)`,
                  transition: 'transform 980ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </>
          )}
        </div>
      )}

      {/* Savepoint Node Modal (.vsp) */}
      {activeSavepoint && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 55,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 460, width: '100%', borderColor: '#10b981' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-emerald">SAVEPOINT</span>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <BookmarkCheck size={17} color="#34d399" /> {activeSavepoint.label ?? 'Crystal Savepoint'}
                </h3>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setActiveSavepoint(null)}>
                Close
              </button>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#d0d7de', marginTop: 0 }}>
              {activeSavepoint.eventNarrative ||
                'A warm crystal hums softly. Download your .vsp (VoyageScript Progress) save file to continue later!'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              {(() => {
                const buildSavePayload = (): VoyageScriptSave => ({
                  format: 'voyagescript-save',
                  version: 1,
                  savedAt: new Date().toISOString(),
                  scenarioId: scenario.meta.id,
                  scenarioName: scenario.meta.name,
                  worldChecksum: computeWorldChecksum(scenario),
                  currentMapId,
                  playerPos: { x: Math.round(partyPos.x), y: Math.round(partyPos.y) },
                  playerFacing,
                  heroes,
                  globalVars,
                  openedChestIds,
                  resolvedEventIds,
                  defeatedPlacementIds,
                  unlockedDoorIds,
                  revealedEnemySkills,
                  partyGold:
                    multiplayerRole === 'singleplayer'
                      ? partyGold
                      : Object.values(playerBagsRef.current.gold).reduce((s, g) => s + g, 0),
                  inventory: multiplayerRole === 'singleplayer' ? inventory : activeInventory,
                  playerInventories:
                    multiplayerRole !== 'singleplayer' ? playerBagsRef.current.inventories : undefined,
                  playerGold:
                    multiplayerRole !== 'singleplayer' ? playerBagsRef.current.gold : undefined,
                  equippedGear,
                  disabledEmitterIds,
                  activeHazards,
                  exploredMinimap: serializeExploredMinimap(exploredMinimapByMap),
                  revealedMinimapIds,
                  runTelemetry: snapshotLiveTelemetry(),
                  npcStates: npcStatesRef.current,
                  aiSession: {
                    liveMaps,
                    liveEnemiesCatalog,
                    liveChests,
                    liveCustomTerrains,
                    floorItems,
                    dmWorldNotes,
                    rollingSummary,
                    lastSummarizedIndex,
                    messages: aiMessages,
                  },
                });
                const saveToBrowserCache = (payload: VoyageScriptSave) => {
                  void idbSavePlaySave(scenario.meta.id, payload)
                    .then(() => {
                      onPlaySaveUpdated?.(scenario.meta.id);
                    })
                    .catch(() => {});
                };
                return (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        const savePayload = buildSavePayload();
                        saveToBrowserCache(savePayload);
                        setBanner('Saved progress to browser cache!');
                        onLog({
                          category: 'system',
                          title: 'Saved Progress (Browser Cache)',
                          details: [`Area: ${activeMap?.name ?? currentMapId}`],
                        });
                      }}
                    >
                      <BookmarkCheck size={14} /> Save Progress
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        const savePayload = buildSavePayload();
                        saveToBrowserCache(savePayload);
                        exportSaveVsp(savePayload);
                        setBanner('Saved to browser & downloaded .vsp file!');
                        onLog({
                          category: 'system',
                          title: 'Saved & Exported .vsp Progress',
                          details: [`Area: ${activeMap?.name ?? currentMapId}`],
                        });
                      }}
                    >
                      <BookmarkCheck size={14} /> Download .vsp
                    </button>
                    {onExitToStudio && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          const savePayload = buildSavePayload();
                          saveToBrowserCache(savePayload);
                          setActiveSavepoint(null);
                          onExitToStudio();
                        }}
                      >
                        <LogOut size={14} /> Save &amp; Quit
                      </button>
                    )}
                    <button type="button" className="btn" onClick={() => setActiveSavepoint(null)}>
                      Continue
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Shop Node Modal */}
      {activeShop && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 55,
            padding: 16,
          }}
        >
          <div className="card" style={{ maxWidth: 680, width: '100%', borderColor: '#14b8a6' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {activeShop.shopMode === 'both' && shopScreen !== 'menu' && (
                  <button type="button" className="btn btn-sm" onClick={() => setShopScreen('menu')}>
                    ← Back
                  </button>
                )}
                <span className="badge badge-cyan">
                  {shopScreen === 'sell' ? 'SELL' : shopScreen === 'buy' ? 'BUY' : 'SHOP'}
                </span>
                <h3 style={{ margin: 0 }}>{activeShop.shopName ?? activeShop.label ?? 'Merchant'}</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-gold"><Coins size={12} /> {activeGold}g</span>
                <button type="button" className="btn btn-sm" onClick={() => setActiveShop(null)}>
                  Leave
                </button>
              </div>
            </div>

            {shopScreen === 'menu' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  onClick={() => setShopScreen('buy')}
                  className="card"
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    background: 'var(--surface-2)',
                    borderColor: 'rgba(250, 204, 21, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    padding: 16,
                  }}
                >
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--gold)' }}>Buy Items</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    Browse merchant stock ({(activeShop.shopItems ?? []).length} item{(activeShop.shopItems ?? []).length === 1 ? '' : 's'} available).
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setShopScreen('sell')}
                  className="card"
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    background: 'var(--surface-2)',
                    borderColor: 'rgba(45, 212, 191, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    padding: 16,
                  }}
                >
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#2dd4bf' }}>Sell Items</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    Sell items from your bag ({activeInventory.filter((e) => e.quantity > 0).length} stack{activeInventory.filter((e) => e.quantity > 0).length === 1 ? '' : 's'} in bag).
                  </div>
                </button>
              </div>
            ) : shopScreen === 'buy' ? (
              <div style={{ maxHeight: '62vh', overflowY: 'auto' }}>
                {(activeShop.shopItems ?? []).length === 0 ? (
                  <p className="muted">This merchant has nothing in stock.</p>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))',
                      gap: 10,
                    }}
                  >
                    {(activeShop.shopItems ?? []).map((si) => {
                      const canAfford = activeGold >= si.price;
                      return (
                        <div
                          key={si.id}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 10,
                            padding: 12,
                            borderRadius: 10,
                            background: 'var(--surface-2)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
                              {si.item.name}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                              <span className="badge" style={{ fontSize: '0.65rem', textTransform: 'capitalize' }}>
                                {si.item.type}
                              </span>
                              {si.item.type === 'weapon' && (
                                <span className="badge badge-crimson" style={{ fontSize: '0.65rem' }}>
                                  +{si.item.atkBonus ?? 3} Atk
                                </span>
                              )}
                              {si.item.type === 'armor' && (
                                <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>
                                  +{si.item.acBonus ?? 2} AC
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{si.item.description}</div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            style={{ width: '100%', justifyContent: 'center' }}
                            disabled={!canAfford}
                            onClick={() => {
                              if (!canAfford) return;
                              if (multiplayerRole === 'peer') {
                                void p2pSession?.sendIntent({
                                  type: 'FreeRoamInteractIntent',
                                  controllerId: localControllerId,
                                  heroId: localHeroId,
                                  interactKind: 'shop_buy',
                                  placementId: activeShop.id,
                                  shopItemId: si.item.id,
                                });
                                return;
                              }
                              const bought: AwardedItem = { item: si.item, quantity: 1 };
                              const nextBags = awardForController(localControllerId, -si.price, [bought]);
                              emitLootToast(
                                buildLootToast({
                                  targetControllerId: localControllerId,
                                  sourceLabel: activeShop.shopName ?? activeShop.label ?? 'Shop',
                                  items: [bought],
                                })
                              );
                              setBanner(`Bought ${si.item.name} for ${si.price}g!`);
                              if (multiplayerRole === 'host') {
                                broadcastWorldSnapshot({
                                  playerInventories: nextBags?.inventories,
                                  playerGold: nextBags?.gold,
                                });
                              }
                            }}
                          >
                            Buy ({si.price}g)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ maxHeight: '62vh', overflowY: 'auto' }}>
                {activeInventory.filter((e) => e.quantity > 0).length === 0 ? (
                  <p className="muted">Your bag is empty.</p>
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))',
                      gap: 10,
                    }}
                  >
                    {activeInventory
                      .filter((e) => e.quantity > 0)
                      .map((entry) => {
                        const isQuest = entry.item.type === 'quest';
                        const sellPrice = getItemSellPrice(entry.item, activeShop.shopItems);
                        return (
                          <div
                            key={entry.item.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: 10,
                              padding: 12,
                              borderRadius: 10,
                              background: 'var(--surface-2)',
                              border: '1px solid var(--border)',
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6, marginBottom: 4 }}>
                                <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{entry.item.name}</span>
                                <span className="badge badge-gold" style={{ fontSize: '0.68rem', flexShrink: 0 }}>
                                  x{entry.quantity}
                                </span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                                <span className="badge" style={{ fontSize: '0.65rem', textTransform: 'capitalize' }}>
                                  {entry.item.type}
                                </span>
                                {entry.item.type === 'weapon' && (
                                  <span className="badge badge-crimson" style={{ fontSize: '0.65rem' }}>
                                    +{entry.item.atkBonus ?? 3} Atk
                                  </span>
                                )}
                                {entry.item.type === 'armor' && (
                                  <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>
                                    +{entry.item.acBonus ?? 2} AC
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{entry.item.description}</div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                width: '100%',
                                justifyContent: 'center',
                                borderColor: isQuest ? undefined : 'rgba(45, 212, 191, 0.5)',
                                color: isQuest ? 'var(--muted)' : '#2dd4bf',
                              }}
                              disabled={isQuest}
                              onClick={() => {
                                if (isQuest) return;
                                if (multiplayerRole === 'peer') {
                                  void p2pSession?.sendIntent({
                                    type: 'FreeRoamInteractIntent',
                                    controllerId: localControllerId,
                                    heroId: localHeroId,
                                    interactKind: 'shop_sell',
                                    placementId: activeShop.id,
                                    shopItemId: entry.item.id,
                                  });
                                  return;
                                }
                                const consumedRes = consumeForController(localControllerId, entry.item.id, 1);
                                if (!consumedRes.consumed) return;
                                const nextBags = awardForController(localControllerId, sellPrice, []);
                                emitLootToast(
                                  buildLootToast({
                                    targetControllerId: localControllerId,
                                    sourceLabel: activeShop.shopName ?? activeShop.label ?? 'Shop',
                                    gold: sellPrice,
                                    items: [],
                                  })
                                );
                                setBanner(`Sold ${entry.item.name} for +${sellPrice}g!`);
                                if (multiplayerRole === 'host') {
                                  broadcastWorldSnapshot({
                                    playerInventories: nextBags?.inventories,
                                    playerGold: nextBags?.gold,
                                  });
                                }
                              }}
                            >
                              {isQuest ? 'Key Item' : `Sell (+${sellPrice}g)`}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Animated Dice / Coin Toss Result Overlay */}
      {rollOverlay && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 360, width: '100%', textAlign: 'center', padding: 24 }}>
            <h3 style={{ margin: '0 0 14px 0' }}>{rollOverlay.title}</h3>
            <div
              className={rollOverlay.kind === 'dice' ? 'anim-dice-tumble' : 'anim-coin-spin'}
              style={{
                width: 96,
                height: 96,
                margin: '0 auto 14px auto',
                borderRadius: rollOverlay.kind === 'coin' ? '50%' : 16,
                background: rollOverlay.rolling
                  ? 'var(--gold-soft)'
                  : rollOverlay.success
                  ? 'var(--emerald-soft)'
                  : 'var(--crimson-soft)',
                border: `3px solid ${
                  rollOverlay.rolling
                    ? 'var(--gold)'
                    : rollOverlay.success
                    ? 'var(--emerald)'
                    : 'var(--crimson)'
                }`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: rollOverlay.kind === 'coin' ? '1.1rem' : '2.1rem',
                fontWeight: 900,
                color: rollOverlay.rolling
                  ? 'var(--gold)'
                  : rollOverlay.success
                  ? 'var(--emerald)'
                  : 'var(--crimson)',
              }}
            >
              {rollOverlay.value}
            </div>
            <div style={{ fontSize: '0.95rem', marginBottom: 16, color: '#e6edf3', fontWeight: 600 }}>
              {rollOverlay.subtitle}
            </div>
            {!rollOverlay.rolling && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const fn = rollOverlay.onContinue;
                  setRollOverlay(null);
                  fn();
                }}
              >
                Continue
              </button>
            )}
          </div>
        </div>
      )}

      {/* Map-Triggered Event Popup Modal */}
      {activeEvent && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            padding: 20,
          }}
        >
          <div className="card" style={{ maxWidth: 540, width: '100%', borderColor: 'var(--purple)', boxShadow: '0 12px 40px rgba(0,0,0,0.7)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span className="badge badge-purple">Event</span>
              <h3 style={{ margin: 0 }}>{activeEvent.eventTitle ?? activeEvent.label ?? 'Encounter'}</h3>
            </div>
            <p style={{ color: '#d0d7de', margin: '0 0 14px 0' }}>
              {activeEvent.eventNarrative ?? 'Choose your action:'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(activeEvent.eventChoices ?? []).length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ justifyContent: 'space-between', padding: '10px 12px' }}
                  onClick={() => {
                    const evt = activeEvent;
                    setActiveEvent(null);
                    if (multiplayerRole === 'peer') {
                      if (p2pSession) {
                        void p2pSession.sendIntent({
                          type: 'FreeRoamInteractIntent',
                          controllerId: localControllerId,
                          heroId: localHeroId,
                          interactKind: 'event_trigger',
                          placementId: evt.id,
                        });
                      }
                      return;
                    }
                    const nextResolved = resolvedEventIds.includes(evt.id)
                      ? resolvedEventIds
                      : [...resolvedEventIds, evt.id];
                    setResolvedEventIds(nextResolved);
                    if (evt.onInteractBlocks && evt.onInteractBlocks.length > 0) {
                      runPlacementInteractBlocks(evt, nextResolved);
                    }
                    if (evt.enemyIds && evt.enemyIds.length > 0) {
                      launchCombatWithTransition(evt.enemyIds, evt.eventTitle ?? evt.label ?? 'Ambush', 'none', undefined, false);
                    }
                  }}
                >
                  <span>{activeEvent.enemyIds && activeEvent.enemyIds.length > 0 ? 'Engage!' : 'Continue'}</span>
                  {activeEvent.enemyIds && activeEvent.enemyIds.length > 0 && (
                    <span className="badge badge-crimson">Combat</span>
                  )}
                </button>
              ) : (
                (activeEvent.eventChoices ?? []).map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'space-between', padding: '10px 12px' }}
                    onClick={() => handleEventChoice(choice)}
                  >
                    <span>{choice.label}</span>
                    <span className={`badge ${choice.checkType === 'none' ? 'badge-crimson' : 'badge-purple'}`}>
                      {choice.checkType === 'dice_d20'
                        ? `Luck d20 >= ${choice.dc ?? 12}`
                        : choice.checkType === 'coin_toss'
                        ? `Coin (${choice.expectedCoin ?? 'Heads'})`
                        : 'Engage'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Victory Result Screen */}
      {victoryResult && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 82,
            background: 'rgba(6, 9, 16, 0.84)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isCompactMobile ? 8 : 20,
          }}
        >
          <div
            className="victory-card-slam"
            style={{
              maxWidth: 660,
              width: '100%',
              maxHeight: 'calc(100dvh - 16px)',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(155deg, rgba(16, 22, 36, 0.98) 0%, rgba(10, 14, 24, 0.98) 100%)',
              border: '2px solid rgba(250, 204, 21, 0.75)',
              boxShadow: '0 0 50px rgba(250, 204, 21, 0.2), 0 20px 50px rgba(0, 0, 0, 0.85)',
              borderRadius: 12,
              overflow: 'hidden',
            }}
          >
            {/* Slanted Header */}
            <div
              style={{
                background: 'linear-gradient(105deg, #facc15 0%, #f59e0b 65%, #d97706 100%)',
                padding: isCompactMobile ? '7px 14px' : '14px 24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, transform: 'skewX(-8deg)' }}>
                <Trophy size={isCompactMobile ? 18 : 24} color="#111827" />
                <span
                  style={{
                    color: '#111827',
                    fontSize: isCompactMobile ? '1.1rem' : '1.55rem',
                    fontWeight: 900,
                    letterSpacing: '0.08em',
                  }}
                >
                  VICTORY!!
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: 'rgba(17, 24, 39, 0.88)',
                    color: '#fde047',
                    padding: isCompactMobile ? '2px 8px' : '4px 10px',
                    borderRadius: 6,
                    fontWeight: 800,
                    fontSize: isCompactMobile ? '0.75rem' : '0.88rem',
                  }}
                >
                  +{victoryResult.totalXp} XP
                </span>
                <span
                  style={{
                    background: 'rgba(17, 24, 39, 0.88)',
                    color: '#fbbf24',
                    padding: isCompactMobile ? '2px 8px' : '4px 10px',
                    borderRadius: 6,
                    fontWeight: 800,
                    fontSize: isCompactMobile ? '0.75rem' : '0.88rem',
                  }}
                >
                  +{victoryResult.totalGold} Gold
                </span>
              </div>
            </div>

            <div style={{ padding: isCompactMobile ? '10px 12px' : 20, display: 'flex', flexDirection: 'column', gap: isCompactMobile ? 8 : 16, overflowY: 'auto', minHeight: 0 }}>
              {/* Party Levels & Stat Gains */}
              <div>
                <div
                  style={{
                    fontSize: isCompactMobile ? '0.68rem' : '0.75rem',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                    marginBottom: isCompactMobile ? 5 : 8,
                  }}
                >
                  Party Experience &amp; Growth
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: isCompactMobile ? 5 : 8 }}>
                  {victoryResult.heroSummaries.map((h) => {
                    const leveledUp = h.newLevel > h.prevLevel;
                    const xpPct = Math.max(0, Math.min(100, Math.round((h.xp / Math.max(1, h.xpNeeded)) * 100)));
                    return (
                      <div
                        key={h.instanceId}
                        style={{
                          padding: isCompactMobile ? '6px 10px' : '10px 12px',
                          borderRadius: 8,
                          background: leveledUp ? 'rgba(250, 204, 21, 0.08)' : 'rgba(255, 255, 255, 0.03)',
                          border: leveledUp ? '1px solid rgba(250, 204, 21, 0.45)' : '1px solid rgba(148, 163, 184, 0.16)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: isCompactMobile ? 4 : 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong style={{ color: h.survived ? '#f8fafc' : '#94a3b8', fontSize: isCompactMobile ? '0.82rem' : '0.96rem' }}>
                              {h.name}
                            </strong>
                            {!h.survived && (
                              <span className="badge badge-crimson" style={{ fontSize: '0.65rem' }}>KO (No XP)</span>
                            )}
                            {leveledUp && (
                              <span
                                style={{
                                  background: 'linear-gradient(90deg, #facc15, #f59e0b)',
                                  color: '#111827',
                                  padding: '2px 7px',
                                  borderRadius: 4,
                                  fontWeight: 900,
                                  fontSize: isCompactMobile ? '0.65rem' : '0.72rem',
                                  letterSpacing: '0.06em',
                                  transform: 'skewX(-8deg)',
                                }}
                              >
                                LEVEL UP!
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: isCompactMobile ? '0.75rem' : '0.84rem' }}>
                            {leveledUp ? (
                              <span style={{ color: '#fde047', fontWeight: 800 }}>
                                Lv.{h.prevLevel} → Lv.{h.newLevel}
                              </span>
                            ) : (
                              <span style={{ color: '#cbd5e1', fontWeight: 700 }}>Lv.{h.newLevel}</span>
                            )}
                            {h.hpGain > 0 && (
                              <span style={{ color: '#4ade80', fontWeight: 700 }}>+{h.hpGain} Max HP</span>
                            )}
                            {h.atkGain > 0 && (
                              <span style={{ color: '#fb923c', fontWeight: 700 }}>+{h.atkGain} ATK</span>
                            )}
                            {(h.spGain ?? 0) > 0 && (
                              <span style={{ color: '#fde047', fontWeight: 700 }}>+{h.spGain} SP</span>
                            )}
                            {(h.manaGain ?? 0) > 0 && (
                              <span style={{ color: '#38bdf8', fontWeight: 700 }}>+{h.manaGain} Mana</span>
                            )}
                            {(h.acGain ?? 0) !== 0 && (
                              <span style={{ color: '#c084fc', fontWeight: 700 }}>+{h.acGain} AC</span>
                            )}
                          </div>
                        </div>
                        {/* Persona-style Level-Up Skill & Milestone Rewards */}
                        {((h.learnedSkills?.length ?? 0) > 0 || (h.upgradedSkills?.length ?? 0) > 0 || (h.notes?.length ?? 0) > 0) && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
                            {h.learnedSkills?.map((sk, si) => (
                              <div
                                key={`learn-${si}`}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  flexWrap: 'wrap',
                                  padding: '4px 8px',
                                  borderRadius: 6,
                                  background: 'rgba(34, 211, 238, 0.12)',
                                  border: '1px solid rgba(34, 211, 238, 0.45)',
                                  fontSize: isCompactMobile ? '0.72rem' : '0.8rem',
                                }}
                              >
                                <span
                                  style={{
                                    background: '#22d3ee',
                                    color: '#082f49',
                                    fontWeight: 900,
                                    fontSize: '0.64rem',
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    transform: 'skewX(-8deg)',
                                  }}
                                >
                                  NEW SKILL!
                                </span>
                                <strong style={{ color: '#67e8f9' }}>{sk.name}</strong>
                                {sk.description && (
                                  <span style={{ color: '#cbd5e1', fontSize: '0.72rem' }}>— {sk.description}</span>
                                )}
                              </div>
                            ))}
                            {h.upgradedSkills?.map((up, ui) => (
                              <div
                                key={`upg-${ui}`}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  flexWrap: 'wrap',
                                  padding: '4px 8px',
                                  borderRadius: 6,
                                  background: 'rgba(250, 204, 21, 0.12)',
                                  border: '1px solid rgba(250, 204, 21, 0.45)',
                                  fontSize: isCompactMobile ? '0.72rem' : '0.8rem',
                                }}
                              >
                                <span
                                  style={{
                                    background: '#facc15',
                                    color: '#111827',
                                    fontWeight: 900,
                                    fontSize: '0.64rem',
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    transform: 'skewX(-8deg)',
                                  }}
                                >
                                  UPGRADED!
                                </span>
                                <span style={{ color: '#94a3b8', textDecoration: 'line-through' }}>{up.oldName}</span>
                                <span style={{ color: '#fde047' }}>→</span>
                                <strong style={{ color: '#fef08a' }}>{up.newName}</strong>
                                {up.description && (
                                  <span style={{ color: '#cbd5e1', fontSize: '0.72rem' }}>— {up.description}</span>
                                )}
                              </div>
                            ))}
                            {h.notes?.map((n, ni) => (
                              <div key={`note-${ni}`} style={{ fontSize: '0.72rem', color: '#fde047', fontStyle: 'italic' }}>
                                ★ {n}
                              </div>
                            ))}
                          </div>
                        )}
                        {/* XP Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div
                            style={{
                              flex: 1,
                              height: isCompactMobile ? 5 : 7,
                              borderRadius: 999,
                              background: 'rgba(15, 23, 42, 0.9)',
                              overflow: 'hidden',
                              border: '1px solid rgba(148, 163, 184, 0.2)',
                            }}
                          >
                            <div
                              style={{
                                width: `${xpPct}%`,
                                height: '100%',
                                background: leveledUp
                                  ? 'linear-gradient(90deg, #facc15, #4ade80)'
                                  : 'linear-gradient(90deg, #38bdf8, #818cf8)',
                                transition: 'width 0.35s ease',
                              }}
                            />
                          </div>
                          <span style={{ fontSize: isCompactMobile ? '0.68rem' : '0.75rem', color: '#94a3b8', minWidth: isCompactMobile ? 74 : 88, textAlign: 'right' }}>
                            {h.xp} / {h.xpNeeded} XP
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Loot Obtained */}
              <div>
                <div
                  style={{
                    fontSize: isCompactMobile ? '0.68rem' : '0.75rem',
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                    marginBottom: isCompactMobile ? 4 : 8,
                  }}
                >
                  {victoryResult.lootDistribution ? 'Loot Split' : 'Items Obtained'}
                </div>
                {victoryResult.lootDistribution && victoryResult.lootDistribution.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {victoryResult.lootDistribution.map((share) => (
                      <div
                        key={share.controllerId}
                        style={{
                          padding: isCompactMobile ? '5px 8px' : '7px 10px',
                          borderRadius: 6,
                          background: 'rgba(15, 23, 42, 0.72)',
                          border:
                            share.controllerId === localControllerId
                              ? '1px solid rgba(56, 189, 248, 0.5)'
                              : '1px solid rgba(148, 163, 184, 0.22)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: isCompactMobile ? '0.74rem' : '0.82rem',
                        }}
                      >
                        <strong style={{ color: '#f8fafc', marginRight: 2 }}>
                          {share.playerName}:
                        </strong>
                        {share.gold > 0 && (
                          <span style={{ color: '#fbbf24', fontWeight: 700 }}>
                            +{share.gold}g
                          </span>
                        )}
                        {share.items.map((drop, i) => (
                          <span
                            key={`${share.controllerId}_${drop.item.id}_${i}`}
                            style={{
                              padding: '2px 8px',
                              borderRadius: 999,
                              background: 'rgba(56, 189, 248, 0.12)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              color: '#e0f2fe',
                              fontWeight: 700,
                              fontSize: isCompactMobile ? '0.7rem' : '0.78rem',
                            }}
                          >
                            +{drop.quantity}x {drop.item.name}
                          </span>
                        ))}
                        {share.gold === 0 && share.items.length === 0 && (
                          <span style={{ color: '#64748b', fontStyle: 'italic' }}>No loot share</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : victoryResult.droppedItems.length === 0 ? (
                  <div style={{ fontSize: isCompactMobile ? '0.75rem' : '0.84rem', color: '#64748b', fontStyle: 'italic' }}>
                    No items dropped.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {victoryResult.droppedItems.map((drop, i) => (
                      <div
                        key={`${drop.item.id}_${i}`}
                        style={{
                          padding: isCompactMobile ? '4px 9px' : '6px 12px',
                          borderRadius: 6,
                          background: 'rgba(56, 189, 248, 0.1)',
                          border: '1px solid rgba(56, 189, 248, 0.35)',
                          color: '#e0f2fe',
                          fontSize: isCompactMobile ? '0.75rem' : '0.85rem',
                          fontWeight: 700,
                        }}
                      >
                        {drop.quantity}x {drop.item.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: isCompactMobile ? 0 : 4 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCloseVictoryResult}
                  style={{
                    padding: isCompactMobile ? '7px 18px' : '10px 26px',
                    fontSize: isCompactMobile ? '0.82rem' : undefined,
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                    transform: 'skewX(-6deg)',
                  }}
                >
                  Continue to Map →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-out AI DM Drawer & Config Modal (Host-only BYOK config) */}
      <AiDmDrawer
        open={aiDmOpen}
        config={aiConfig}
        configOpen={multiplayerRole === 'peer' ? false : aiConfigOpen}
        onClose={() => setAiDmOpen(false)}
        onChangeConfig={(next) => {
          if (multiplayerRole === 'peer') return;
          setAiConfig(next);
          saveAiDmConfig(next);
        }}
        onChangeConfigOpen={(open) => {
          if (multiplayerRole === 'peer') return;
          setAiConfigOpen(open);
        }}
        actors={livingHeroes.length > 0 ? livingHeroes : heroes}
        selectedActorId={
          (livingHeroes.some((h) => h.instanceId === aiSelectedActorId)
            ? aiSelectedActorId
            : inCombat && activeActor?.kind === 'hero'
            ? activeActor.instanceId
            : livingHeroes[0]?.instanceId ?? heroes[0]?.instanceId ?? '')
        }
        onChangeActorId={setAiSelectedActorId}
        messages={aiMessages}
        dmWorldNotes={dmWorldNotes}
        rollingSummary={rollingSummary}
        snapshotCount={worldSnapshots.length}
        busyPhase={aiBusyPhase}
        errorMsg={aiErrorMsg}
        onSubmitAction={(txt) => void handleAiDmAction(txt)}
        onManualOracle={(hint) => {
          if (multiplayerRole === 'peer') return;
          void handleManualOracle(hint);
        }}
        onUndoLastAiEdit={() => {
          if (multiplayerRole === 'peer') return;
          handleUndoLastAiEdit();
        }}
        onClearChat={() => {
          if (multiplayerRole === 'peer') return;
          setAiMessages([]);
          setDmWorldNotes([]);
          setRollingSummary('');
          setLastSummarizedIndex(0);
          setAiErrorMsg(null);
        }}
      />

      {/* Persona-style Skill Slots Full Replacement Modal */}
      {!victoryResult && pendingSkillChoices.length > 0 && (() => {
        const choice = pendingSkillChoices[0];
        const targetHero = heroes.find((h) => h.instanceId === choice.heroInstanceId);
        if (!targetHero) return null;
        return (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1300,
              background: 'rgba(6, 8, 16, 0.84)',
              backdropFilter: 'blur(5px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 14,
            }}
          >
            <div
              className="card"
              style={{
                width: 'min(520px, 100%)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                border: '2px solid rgba(250, 204, 21, 0.55)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h3 style={{ margin: 0, color: '#fde047', fontSize: '1rem' }}>
                  {choice.heroName} (Lv.{choice.level}) — Skill Slots Full ({choice.maxSkillSlots})
                </h3>
              </div>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(34, 211, 238, 0.1)',
                  border: '1px solid rgba(34, 211, 238, 0.4)',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: '#67e8f9', fontWeight: 800 }}>NEW SKILL TO LEARN</div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#f8fafc' }}>{choice.newSkill.name}</div>
                <div style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>{choice.newSkill.description}</div>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                Select an existing skill to forget and replace with <strong>{choice.newSkill.name}</strong>:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                {targetHero.skills.map((oldSk) => (
                  <button
                    key={oldSk.id}
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'space-between', textAlign: 'left', padding: '7px 10px' }}
                    onClick={() => {
                      setHeroes((prev) =>
                        prev.map((h) =>
                          h.instanceId === choice.heroInstanceId
                            ? replaceHeroSkillAtSlot(h, oldSk.id, choice.newSkill)
                            : h
                        )
                      );
                      setBanner(`${choice.heroName} forgot ${oldSk.name} and learned ${choice.newSkill.name}!`);
                      setPendingSkillChoices((prev) => prev.slice(1));
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{oldSk.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{oldSk.description}</div>
                    </div>
                    <span className="badge badge-gold" style={{ fontSize: '0.68rem' }}>Replace</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setBanner(`${choice.heroName} kept existing skills and skipped ${choice.newSkill.name}.`);
                  setPendingSkillChoices((prev) => prev.slice(1));
                }}
              >
                Keep Current Skills (Skip {choice.newSkill.name})
              </button>
            </div>
          </div>
        );
      })()}

      {(() => {
        const inCombatCtrls = new Set<string>();
        for (const hw of Object.values(heroWorlds)) {
          if (hw.encounterId !== null && hw.controllerId) inCombatCtrls.add(hw.controllerId);
        }
        for (const h of heroes) {
          if (h.encounterId && h.controllerId) inCombatCtrls.add(h.controllerId);
        }
        const recipientIds = Array.from(
          new Set([
            ...(lobbyState?.players.map((p) => p.controllerId) ?? []),
            ...heroes.map((h) => h.controllerId).filter((id): id is string => Boolean(id)),
          ])
        ).filter((id) => id && id !== localControllerId);
        const transferRecipients: TransferRecipient[] = recipientIds.map((cid) => {
          const player = lobbyState?.players.find((p) => p.controllerId === cid);
          const hero = heroes.find((h) => h.controllerId === cid);
          return {
            controllerId: cid,
            displayName: player?.displayName ?? hero?.name ?? 'Teammate',
            heroName: hero?.name,
            inCombat: inCombatCtrls.has(cid),
          };
        });
        return (
          <PartyMenuModal
            open={bagOpen && !inCombat}
            onClose={() => setBagOpen(false)}
            initialTab={bagInitialTab}
            inCombat={inCombat}
            partyGold={activeGold}
            heroes={heroes}
            inventory={activeInventory}
            equippedGear={equippedGear}
            multiplayerRole={multiplayerRole}
            localControllerId={localControllerId}
            transferRecipients={transferRecipients}
            getBaseAtkForLevel={(lvl) =>
              evalLevelFormula(scenario.rules?.dmgPerLevelFormula ?? 'level * 2', lvl, lvl * 2)
            }
            onUseItem={handleUseItem}
            onLearnScroll={learnScrollForHero}
            onEquipItem={equipItemOnHero}
            onUnequipSlot={unequipItemFromHero}
            onTransferItem={handleTransferItem}
            onTransferGold={handleTransferGold}
          />
        );
      })()}

      {(() => {
        const isDialogueActive = Boolean(!inCombat && visibleDialogueView && activeDialogueNode);
        const sessId = visibleDialogueView?.session.sessionId ?? '';
        const dispatchDialogueAction = (
          actionPayload:
            | { kind: 'advance'; sessionId: string }
            | { kind: 'choose'; sessionId: string; choiceId: string }
            | { kind: 'close'; sessionId: string },
        ) => {
          if (!actionPayload.sessionId) return;
          if (multiplayerRole === 'peer' && p2pSession) {
            void p2pSession.sendIntent(
              buildNpcDialogueIntent(localControllerId, localHeroId || 'hero', actionPayload),
            );
            return;
          }
          handleNpcDialogueAction(localControllerId, localHeroId || 'hero', actionPayload, (reason) => {
            setBanner(reason);
          });
        };
        return (
          <NpcDialogueOverlay
            active={isDialogueActive}
            view={visibleDialogueView}
            node={activeDialogueNode}
            mediaPool={scenario.mediaPool ?? []}
            evalCtx={npcEvalContext}
            onAdvance={() => dispatchDialogueAction({ kind: 'advance', sessionId: sessId })}
            onChoose={(choiceId) => dispatchDialogueAction({ kind: 'choose', sessionId: sessId, choiceId })}
            onClose={() => dispatchDialogueAction({ kind: 'close', sessionId: sessId })}
          />
        );
      })()}

      <LootToastFeed toasts={lootToasts} isCompactMobile={isCompactMobile} />

      {campaignResults && (
        <CampaignResultsModal
          results={campaignResults}
          isMultiplayer={multiplayerRole !== 'singleplayer'}
          onReturnToLobby={() => {
            if (onReturnToLobby) {
              setCampaignResults(null);
              campaignResultsRef.current = null;
              onReturnToLobby();
            } else {
              restartAdventure();
            }
          }}
          onExitToMainMenu={() => {
            setCampaignResults(null);
            campaignResultsRef.current = null;
            (onExitToMainMenu ?? onExitToStudio)?.();
          }}
          onContinueExploring={
            multiplayerRole === 'singleplayer'
              ? () => {
                  campaignResultsRef.current = null;
                  setCampaignResults(null);
                }
              : undefined
          }
        />
      )}

      {inspectedSkill && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInspectedSkill(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 92,
            background: 'rgba(2, 6, 23, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(100%, 440px)',
              maxHeight: '80vh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              borderColor: 'rgba(147, 197, 253, 0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: '1rem', color: 'var(--gold)' }}>{inspectedSkill.name}</strong>
              <button type="button" className="btn btn-sm" onClick={() => setInspectedSkill(null)}>
                Close
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              <span className="badge badge-purple">{inspectedSkill.attackType ?? 'skill'}</span>
              <span className="badge badge-cyan">{inspectedSkill.target.replace(/_/g, ' ')}</span>
              {(inspectedSkill.spCost ?? 0) > 0 && (
                <span className="badge badge-cyan">{inspectedSkill.spCost} SP</span>
              )}
              {(inspectedSkill.manaCost ?? 0) > 0 && (
                <span className="badge badge-purple">{inspectedSkill.manaCost} MP</span>
              )}
              {(inspectedSkill.cooldownTurns ?? 0) > 0 && (
                <span className="badge badge-gold">{inspectedSkill.cooldownTurns}T CD</span>
              )}
            </div>
            {inspectedSkill.description && (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
                {inspectedSkill.description}
              </p>
            )}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#93c5fd', marginBottom: 2 }}>
                Effect Blocks
              </div>
              {formatEffectBlockTree(inspectedSkill.blocks).map((line) => (
                <div
                  key={line.id}
                  style={{
                    paddingLeft: line.depth * 14,
                    fontSize: '0.78rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    color: line.depth === 0 ? 'var(--text)' : '#cbd5e1',
                  }}
                >
                  <span>{line.icon}</span>
                  <span>{line.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {inCombat && (() => {
        const activeInspected = inspectedCombatantId
          ? combatants.find((c) => c.instanceId === inspectedCombatantId) ?? null
          : null;
        const inspected =
          activeInspected ??
          (combatHudStyle === 'radial' && lastInspectedCombatantId
            ? combatants.find((c) => c.instanceId === lastInspectedCombatantId) ?? null
            : null);
        if (!inspected) {
          if (combatHudStyle === 'radial') {
            return (
              <>
                <div className="combat-inspect-panel from-right" data-combat-inspect-panel="true" aria-hidden="true" />
                <div className="combat-inspect-panel from-left" data-combat-inspect-panel="true" aria-hidden="true" />
              </>
            );
          }
          return null;
        }
        const isHero = inspected.kind === 'hero';
        const learnedIds = isHero ? null : new Set(revealedEnemySkills[inspected.sourceId] ?? []);
        const totalSkills = inspected.skills.length;
        const learnedCount = isHero
          ? totalSkills
          : inspected.skills.filter((s) => learnedIds!.has(s.id)).length;

        const statusEntries: Array<{ key: string; label: string; detail: string }> = [];
        for (const [k, st] of Object.entries(inspected.localVars ?? {})) {
          if (st.mode === 'dict') {
            const nonZero = Object.entries(st.dict ?? {}).filter(([, v]) => v !== 0);
            if (nonZero.length > 0) {
              statusEntries.push({
                key: `var_${k}`,
                label: k,
                detail: nonZero.map(([dk, dv]) => `${dk}: ${dv}`).join(', '),
              });
            }
          } else if (st.value !== 0) {
            statusEntries.push({
              key: `var_${k}`,
              label: k,
              detail: String(st.value),
            });
          }
        }
        (inspected.buffs ?? []).forEach((b, bIdx) => {
          statusEntries.push({
            key: `buff_${bIdx}_${b.stat}`,
            label: b.stat.toUpperCase(),
            detail: `${b.amount >= 0 ? `+${b.amount}` : b.amount} (${b.turnsRemaining}T)`,
          });
        });

        const panelInner = (
          <div
            className="card"
            data-combat-inspect-panel="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: combatHudStyle === 'radial' ? '100%' : 'min(100%, 460px)',
              height: combatHudStyle === 'radial' ? '100%' : undefined,
              maxHeight: combatHudStyle === 'radial' ? '100%' : '82vh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: 'rgba(13, 17, 23, 0.96)',
              backdropFilter: 'blur(10px)',
              borderColor: isHero ? 'rgba(56, 189, 248, 0.5)' : 'rgba(248, 113, 113, 0.5)',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.72)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <strong style={{ fontSize: '1.04rem', color: isHero ? '#7dd3fc' : '#fca5a5' }}>
                  {inspected.name} {inspected.level ? `Lv.${inspected.level}` : ''}
                </strong>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  {isHero ? 'Hero Details & Equipped Skills' : 'Monster Details & Skills / Intents'}
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={closeCombatantInspect}>
                {combatHudStyle === 'radial' ? 'Back' : 'Close'}
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              <span className="badge badge-emerald">
                HP {inspected.currentHp}/{inspected.maxHp}
              </span>
              <span className="badge badge-cyan">
                SP {inspected.currentSp ?? 0}/{inspected.maxSp ?? 100}
              </span>
              {(isHero || (inspected.maxMana ?? 0) > 0) && (
                <span className="badge badge-purple">
                  MN {inspected.currentMana ?? 0}/{inspected.maxMana ?? 50}
                </span>
              )}
              {inspected.shield > 0 && (
                <span className="badge badge-purple">Shield {inspected.shield}</span>
              )}
              <span className="badge badge-gold">
                {isHero ? `${totalSkills} Skills` : `${learnedCount}/${totalSkills} Skills Learned`}
              </span>
            </div>

            <div
              style={{
                padding: '7px 10px',
                borderRadius: 8,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#fde047' }}>
                Status Effects &amp; Buffs
              </div>
              {statusEntries.length === 0 ? (
                <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>None active</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {statusEntries.map((st) => (
                    <span
                      key={st.key}
                      className="badge badge-purple"
                      style={{ fontSize: '0.72rem', padding: '3px 7px' }}
                    >
                      {st.label}: {st.detail}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isHero ? '#7dd3fc' : '#fca5a5' }}>
              {isHero ? 'Equipped Skills' : 'Enemy Skills & Intents'}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {inspected.skills.map((sk, idx) => {
                const isKnown = isHero || learnedIds!.has(sk.id);
                if (!isKnown) {
                  return (
                    <div
                      key={sk.id || idx}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(15, 23, 42, 0.65)',
                        border: '1px dashed rgba(148, 163, 184, 0.3)',
                        fontSize: '0.78rem',
                        color: 'var(--muted)',
                      }}
                    >
                      🔒 <strong>???</strong> — Hidden Skill (revealed once the enemy uses it)
                    </div>
                  );
                }
                return (
                  <div
                    key={sk.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--surface-2)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.84rem', color: 'var(--gold)' }}>{sk.name}</strong>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {(sk.manaCost ?? 0) > 0 && (
                          <span className="badge badge-purple" style={{ fontSize: '0.62rem' }}>
                            {sk.manaCost} MP
                          </span>
                        )}
                        {(sk.spCost ?? 0) > 0 && (
                          <span className="badge badge-cyan" style={{ fontSize: '0.62rem' }}>
                            {sk.spCost} SP
                          </span>
                        )}
                        <span className="badge badge-purple" style={{ fontSize: '0.64rem' }}>
                          {sk.attackType ?? sk.target.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                    {sk.description && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{sk.description}</div>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 }}>
                      {formatEffectBlockTree(sk.blocks).map((line) => (
                        <div
                          key={line.id}
                          style={{
                            paddingLeft: line.depth * 14,
                            fontSize: '0.75rem',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 6,
                            color: line.depth === 0 ? 'var(--text)' : '#cbd5e1',
                          }}
                        >
                          <span>{line.icon}</span>
                          <span>{line.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

        if (combatHudStyle === 'radial') {
          const isOpen = Boolean(activeInspected);
          return (
            <>
              <div
                ref={inspectRightRef}
                role="dialog"
                aria-modal="false"
                aria-hidden={!(isOpen && isHero)}
                aria-label={isHero ? `${inspected.name} Details` : undefined}
                data-combat-inspect-panel="true"
                className={`combat-inspect-panel from-right${isOpen && isHero ? ' open' : ''}`}
              >
                {isHero ? panelInner : null}
              </div>
              <div
                ref={inspectLeftRef}
                role="dialog"
                aria-modal="false"
                aria-hidden={!(isOpen && !isHero)}
                aria-label={!isHero ? `${inspected.name} Details` : undefined}
                data-combat-inspect-panel="true"
                className={`combat-inspect-panel from-left${isOpen && !isHero ? ' open' : ''}`}
              >
                {!isHero ? panelInner : null}
              </div>
            </>
          );
        }

        return (
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setInspectedCombatantId(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 92,
              background: 'rgba(2, 6, 23, 0.78)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            {panelInner}
          </div>
        );
      })()}

      {/* In-Game Settings Modal (Audio & Interface) */}
      {audioSettingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          onClick={() => setAudioSettingsOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 93,
            background: 'rgba(2, 6, 23, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(100%, 420px)',
              height: isCompactMobile ? 'min(88vh, 410px)' : 'min(86vh, 450px)',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              gap: isCompactMobile ? 10 : 14,
              borderColor: 'rgba(56, 189, 248, 0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Settings size={16} color="var(--cyan)" />
                <strong style={{ fontSize: '1rem', color: 'var(--text)' }}>Settings</strong>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setAudioSettingsOpen(false)}
                title="Close Settings"
              >
                <X size={14} />
              </button>
            </div>

            {/* Section Tabs: Audio | Interface | Video */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className={`btn btn-sm ${settingsTab === 'audio' ? 'btn-primary' : ''}`}
                onClick={() => setSettingsTab('audio')}
              >
                <Volume2 size={13} /> Audio
              </button>
              <button
                type="button"
                className={`btn btn-sm ${settingsTab === 'interface' ? 'btn-primary' : ''}`}
                onClick={() => setSettingsTab('interface')}
              >
                <Swords size={13} /> Interface
              </button>
              <button
                type="button"
                className={`btn btn-sm ${settingsTab === 'video' ? 'btn-primary' : ''}`}
                onClick={() => setSettingsTab('video')}
              >
                <Monitor size={13} /> Video
              </button>
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 2 }}>
            {settingsTab === 'audio' && (
              <>
                {/* Master Mute */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>All Audio</span>
                  <button
                    type="button"
                    className={`btn btn-sm ${muted ? 'btn-danger' : ''}`}
                    onClick={() => {
                      const next = !muted;
                      audioEngine.setMuted(next);
                      setMuted(next);
                    }}
                  >
                    {muted ? (
                      <>
                        <VolumeX size={13} /> Muted
                      </>
                    ) : (
                      <>
                        <Volume2 size={13} color="var(--emerald)" /> Active
                      </>
                    )}
                  </button>
                </div>

                {/* Music Volume */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    opacity: muted ? 0.55 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600 }}>
                      <Music size={14} color="var(--gold)" /> Music (BGM)
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="badge badge-gold" style={{ fontSize: '0.72rem', minWidth: 44, textAlign: 'center' }}>
                        {musicMuted ? 'Muted' : `${Math.round(musicVolume * 100)}%`}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const next = !musicMuted;
                          audioEngine.setMusicMuted(next);
                          setMusicMuted(next);
                        }}
                        title={musicMuted ? 'Unmute Music' : 'Mute Music'}
                      >
                        {musicMuted ? <VolumeX size={13} color="var(--crimson)" /> : <Volume2 size={13} color="var(--emerald)" />}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="Music Volume"
                    min={0}
                    max={100}
                    value={Math.round(musicVolume * 100)}
                    onChange={(e) => {
                      const v = Number(e.target.value) / 100;
                      audioEngine.setMusicVolume(v);
                      setMusicVolume(v);
                      if (v > 0 && musicMuted) {
                        audioEngine.setMusicMuted(false);
                        setMusicMuted(false);
                      }
                    }}
                    style={{ width: '100%', accentColor: 'var(--gold)', cursor: 'pointer' }}
                  />
                </div>

                {/* SFX Volume */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    opacity: muted ? 0.55 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600 }}>
                      <Volume2 size={14} color="var(--cyan)" /> Sound Effects (SFX)
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="badge badge-cyan" style={{ fontSize: '0.72rem', minWidth: 44, textAlign: 'center' }}>
                        {sfxMuted ? 'Muted' : `${Math.round(sfxVolume * 100)}%`}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => audioEngine.playSound('sfx_coin', scenario.mediaPool ?? [])}
                        title="Test SFX Volume"
                        disabled={muted || sfxMuted || sfxVolume <= 0}
                      >
                        Test
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const next = !sfxMuted;
                          audioEngine.setSfxMuted(next);
                          setSfxMuted(next);
                        }}
                        title={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
                      >
                        {sfxMuted ? <VolumeX size={13} color="var(--crimson)" /> : <Volume2 size={13} color="var(--emerald)" />}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    aria-label="SFX Volume"
                    min={0}
                    max={100}
                    value={Math.round(sfxVolume * 100)}
                    onChange={(e) => {
                      const v = Number(e.target.value) / 100;
                      audioEngine.setSfxVolume(v);
                      setSfxVolume(v);
                      if (v > 0 && sfxMuted) {
                        audioEngine.setSfxMuted(false);
                        setSfxMuted(false);
                      }
                    }}
                    style={{ width: '100%', accentColor: 'var(--cyan)', cursor: 'pointer' }}
                  />
                </div>
              </>
            )}

            {settingsTab === 'interface' && (
              <>
                {/* Combat HUD Style Dropdown */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600 }}>
                      <Swords size={14} color="var(--cyan)" /> Combat HUD
                    </span>
                    <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>
                      {combatHudStyle === 'radial' ? 'Radial' : 'Legacy'}
                    </span>
                  </div>
                  <select
                    aria-label="Combat HUD Style"
                    value={combatHudStyle}
                    onChange={(e) => {
                      const next = e.target.value as CombatHudStyle;
                      setSavedCombatHudStyle(next);
                      setCombatHudStyle(next);
                    }}
                    style={{ width: '100%' }}
                  >
                    <option value="radial">Radial (Rings, Curved MN &amp; Inspect Camera)</option>
                    <option value="legacy">Legacy (Classic HP / SP / MN Bars)</option>
                  </select>
                </div>
              </>
            )}

            {settingsTab === 'video' && (
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', fontWeight: 600 }}>
                      <Monitor size={14} color="var(--cyan)" /> Motion Blur
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                      Combat animations, particles &amp; HUD transitions
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={videoSettings.enabled}
                    aria-label="Combat Motion Blur"
                    onClick={() => updateVideoSettings({ enabled: !videoSettings.enabled })}
                    style={{
                      position: 'relative',
                      width: 46,
                      height: 26,
                      borderRadius: 999,
                      border: '1px solid rgba(148, 163, 184, 0.35)',
                      background: videoSettings.enabled ? 'var(--cyan)' : 'rgba(15, 23, 42, 0.85)',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'background 0.22s ease',
                      padding: 0,
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: videoSettings.enabled ? 22 : 2,
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: '#ffffff',
                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
                        transition: 'left 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  </button>
                </div>
              </>
            )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                {APP_VERSION}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const defaults = audioEngine.resetSettings();
                  setMuted(defaults.muted);
                  setMusicVolume(defaults.musicVolume);
                  setSfxVolume(defaults.sfxVolume);
                  setMusicMuted(defaults.musicMuted);
                  setSfxMuted(defaults.sfxMuted);
                  setCombatHudStyle(resetCombatHudStyle());
                  const resetVid = resetVideoSettings();
                  videoSettingsRef.current = resetVid;
                  setVideoSettings(resetVid);
                }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Screen Cross-Fade Curtain (Result Screen -> Map) */}
      {exitFade && (
        <div
          key={exitFade}
          className="screen-cross-fade"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            background: 'rgba(4, 6, 12, 0.98)',
            pointerEvents: 'all',
          }}
        />
      )}
    </div>
  );
};
