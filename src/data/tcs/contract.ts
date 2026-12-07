/**
 * Shared portal contract & hub/portal coordinate registry (prevents circular imports).
 */
import type {
  Chest,
  DialogueTree,
  Monster,
  NpcDefinition,
  ScenarioMap,
} from '../../types/scenario';

export const HUB_ID = 'tcs_hub';
export const HUB_HERO_SPAWN = { x: 6, y: 22 } as const;

export interface PortalMeta {
  wing: 1 | 2 | 3 | 4 | 5;
  mapId: string;
  name: string;
  shortName: string;
  entry: { x: number; y: number };
  hubReturn: { x: number; y: number };
  minibossPlacementId: string;
  bossPlacementId: string;
}

export const PORTAL_META: Record<1 | 2 | 3 | 4 | 5, PortalMeta> = {
  1: {
    wing: 1,
    mapId: 'tcs_p1_basement',
    name: 'The Basement — Sub-Level Zero',
    shortName: 'Sub-Level Zero',
    entry: { x: 4, y: 24 },
    hubReturn: { x: 26, y: 9 },
    minibossPlacementId: 'p1_pl_miniboss',
    bossPlacementId: 'p1_pl_boss',
  },
  2: {
    wing: 2,
    mapId: 'tcs_p2_parking',
    name: 'The Empty Parking Lot — Lot B-4',
    shortName: 'Lot B-4',
    entry: { x: 5, y: 5 },
    hubReturn: { x: 32, y: 9 },
    minibossPlacementId: 'p2_pl_miniboss',
    bossPlacementId: 'p2_pl_boss',
  },
  3: {
    wing: 3,
    mapId: 'tcs_p3_mall',
    name: 'The Abandoned Mall — Starlight Galleria',
    shortName: 'Starlight Galleria',
    entry: { x: 31, y: 31 },
    hubReturn: { x: 38, y: 9 },
    minibossPlacementId: 'p3_pl_miniboss',
    bossPlacementId: 'p3_pl_boss',
  },
  4: {
    wing: 4,
    mapId: 'tcs_p4_forest',
    name: 'The Deep Forest — Whispering Timber',
    shortName: 'Whispering Timber',
    entry: { x: 5, y: 6 },
    hubReturn: { x: 29, y: 19 },
    minibossPlacementId: 'p4_pl_miniboss',
    bossPlacementId: 'p4_pl_boss',
  },
  5: {
    wing: 5,
    mapId: 'tcs_p5_graveyard',
    name: 'The Graveyard — Ashen Hollow',
    shortName: 'Ashen Hollow',
    entry: { x: 5, y: 22 },
    hubReturn: { x: 35, y: 19 },
    minibossPlacementId: 'p5_pl_miniboss',
    bossPlacementId: 'p5_pl_boss',
  },
};

export interface PortalContent {
  wing: 1 | 2 | 3 | 4 | 5;
  map: ScenarioMap;
  enemies: Monster[];
  chests: Chest[];
  npcs: NpcDefinition[];
  dialogues: DialogueTree[];
}
