import type { AiDmChatMessage, AiLiveEnemyInstance, DmWorldNote, FloorItem } from './aiDm';
import type {
  AwardedItem,
  CampaignResultsPayload,
  Chest,
  CombatantState,
  CombatEncounter,
  CustomTerrainDef,
  Monster,
  FacingDir,
  HeroWorldState,
  ItemRarity,
  LootItem,
  NpcRuntimeState,
  Scenario,
  ScenarioMap,
  SessionLogEntry,
  VariableState,
  ActiveNpcDialogueSession,
} from './scenario';
import type { LuckEvent } from '../engine/scriptRunner';

export type MultiplayerRole = 'singleplayer' | 'host' | 'peer';
export type LobbyPhase = 'lobby' | 'playing';

export interface RoomPlayer {
  peerId: string;
  controllerId: string;
  displayName: string;
  isHost: boolean;
  connected: boolean;
  claimedHeroId: string | null;
  joinedAt: string;
}

export interface LootToastPayload {
  id: string;
  targetControllerId: string;
  sourceLabel?: string;
  gold?: number;
  items: Array<{ name: string; quantity: number; rarity?: ItemRarity }>;
  createdAt: number;
}

export interface LobbyLockedSaveInfo {
  savedAt: string;
  scenarioName: string;
  worldChecksum?: string;
  currentMapId: string;
  partyGold: number;
  heroCount: number;
  savedHeroIds: string[];
}

export interface LobbyState {
  roomCode: string;
  hostPeerId: string;
  hostControllerId: string;
  scenarioId: string;
  scenarioName: string;
  phase: LobbyPhase;
  players: RoomPlayer[];
  heroClaims: Record<string, string>;
  lockedSaveInfo?: LobbyLockedSaveInfo | null;
}

// --- Peer -> Host Intents ---
export type PeerIntent =
  | {
      type: 'JoinLobbyIntent';
      controllerId: string;
      displayName: string;
    }
  | {
      type: 'ClaimHeroIntent';
      controllerId: string;
      characterId: string | null;
    }
  | {
      type: 'MoveIntent';
      controllerId: string;
      heroId: string;
      mapId: string;
      x: number;
      y: number;
      facing: FacingDir;
    }
  | {
      type: 'CombatActionIntent';
      controllerId: string;
      encounterId: string;
      actorInstanceId: string;
      action:
        | { kind: 'skill'; skillId: string; targetInstanceId?: string }
        | { kind: 'item'; itemId: string; targetInstanceId?: string }
        | { kind: 'equip'; itemId: string; heroInstanceId: string }
        | { kind: 'unequip'; slot: 'weapon' | 'armor'; heroInstanceId: string }
        | { kind: 'luck_strike' }
        | { kind: 'escape' };
    }
  | {
      type: 'BagActionIntent';
      controllerId: string;
      action:
        | { kind: 'use_item'; itemId: string; targetHeroInstanceId?: string }
        | { kind: 'learn_scroll'; itemId: string; heroInstanceId: string }
        | { kind: 'transfer_item'; toControllerId: string; itemId: string; quantity: number }
        | { kind: 'transfer_gold'; toControllerId: string; amount: number };
    }
  | {
      type: 'FreeRoamInteractIntent';
      controllerId: string;
      heroId: string;
      interactKind: 'chest' | 'floor_item' | 'door' | 'portal' | 'event_choice' | 'event_trigger' | 'savepoint' | 'shop_buy' | 'shop_sell' | 'ai_dm_prompt';
      placementId?: string;
      choiceId?: string;
      shopItemId?: string;
      promptText?: string;
    }
  | {
      type: 'NpcDialogueIntent';
      controllerId: string;
      heroId: string;
      action:
        | { kind: 'start'; npcId: string }
        | { kind: 'advance'; sessionId: string }
        | { kind: 'choose'; sessionId: string; choiceId: string }
        | { kind: 'close'; sessionId: string };
    }
  | {
      type: 'RequestReconnectSyncIntent';
      controllerId: string;
      displayName: string;
    }
  | {
      type: 'SwordSwingIntent';
      controllerId: string;
      heroId: string;
      facing: FacingDir;
    }
  | {
      type: 'BossReadyIntent';
      controllerId: string;
      heroId: string;
      placementId: string;
      mapId: string;
      enemyIds: string[];
      enemyName: string;
      action: 'ready' | 'start_now' | 'cancel';
    };

// --- Host -> Peer Broadcasts ---
export interface AmbushEventPayload {
  id: string;
  encounterId: string;
  heroId: string;
  heroName: string;
  targetEnemyId: string;
  targetEnemyName: string;
  coinResult: 'Heads' | 'Tails';
  headsChancePct: number;
  ambushTriggered: boolean;
  logs: string[];
}

export interface WorldSnapshot {
  seq: number;
  timestamp: number;
  currentMapId: string;
  heroWorlds: Record<string, HeroWorldState>;
  heroes: CombatantState[];
  liveEnemies: AiLiveEnemyInstance[];
  encounters: Record<string, CombatEncounter>;
  globalVars: Record<string, VariableState>;
  partyGold: number;
  inventory: AwardedItem[];
  playerInventories?: Record<string, AwardedItem[]>;
  playerGold?: Record<string, number>;
  equippedGear: Record<string, { weapon?: LootItem; armor?: LootItem }>;
  openedChestIds: string[];
  resolvedEventIds: string[];
  defeatedPlacementIds: string[];
  unlockedDoorIds: string[];
  floorItems: FloorItem[];
  liveMaps?: ScenarioMap[];
  liveEnemiesCatalog?: Monster[];
  liveChests?: Chest[];
  liveCustomTerrains?: CustomTerrainDef[];
  logs: SessionLogEntry[];
  aiMessages?: AiDmChatMessage[];
  dmWorldNotes?: DmWorldNote[];
  ambushEvent?: AmbushEventPayload | null;
  campaignResults?: CampaignResultsPayload | null;
  banner?: string | null;
  npcStates?: Record<string, NpcRuntimeState>;
  activeDialogues?: Record<string, ActiveNpcDialogueSession>;
  swordSwings?: Record<string, { facing: FacingDir; at: number }>;
  lastCombatAnim?: {
    id: string;
    encounterId: string;
    attackerId: string;
    targetId?: string;
    kind: 'melee' | 'ranged' | 'magic' | 'support';
    at: number;
  } | null;
  lastLuckAnim?: {
    id: string;
    encounterId: string;
    actorName: string;
    skillName: string;
    events: LuckEvent[];
    at: number;
  } | null;
  bossReadyCheck?: {
    placementId: string;
    mapId: string;
    enemyIds: string[];
    enemyName: string;
    readyHeroIds: string[];
    initiatorHeroId: string;
  } | null;
}

export type HostBroadcast =
  | { type: 'LobbySnapshot'; lobby: LobbyState }
  | {
      type: 'ScenarioChunk';
      transferId: string;
      index: number;
      total: number;
      chunk: string;
    }
  | { type: 'ScenarioPayload'; scenario: Scenario }
  | { type: 'WorldSnapshot'; snapshot: WorldSnapshot }
  | { type: 'LootToast'; toast: LootToastPayload }
  | { type: 'CampaignCompleted'; results: CampaignResultsPayload }
  | { type: 'IntentRejected'; targetControllerId: string; reason: string };
