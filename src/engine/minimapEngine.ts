import type {
  CustomTerrainDef,
  MinimapConfig,
  ScenarioMap,
  ScenarioRules,
  TerrainType,
} from '../types/scenario';

export const DEFAULT_MINIMAP_CONFIG: MinimapConfig = {
  enabled: true,
  visibilityMode: 'fog',
  revealRadius: 6,
  respectWalls: false,
};

export function resolveMinimapConfig(
  map: Pick<ScenarioMap, 'minimap'> | undefined,
  rules: Pick<ScenarioRules, 'minimap'> | undefined
): MinimapConfig {
  const source = map?.minimap ?? rules?.minimap;
  if (!source) return DEFAULT_MINIMAP_CONFIG;
  return {
    enabled: typeof source.enabled === 'boolean' ? source.enabled : true,
    visibilityMode:
      source.visibilityMode === 'revealed' || source.visibilityMode === 'condition'
        ? source.visibilityMode
        : 'fog',
    revealRadius:
      typeof source.revealRadius === 'number' && Number.isFinite(source.revealRadius)
        ? Math.max(1, Math.min(30, Math.round(source.revealRadius)))
        : 6,
    respectWalls: Boolean(source.respectWalls),
  };
}

function tileBlocksMinimapSight(
  tile: TerrainType | undefined,
  customTerrains: CustomTerrainDef[] | undefined
): boolean {
  if (!tile) return true;
  if (tile === 'wall') return true;
  const ct = customTerrains?.find((c) => c.id === tile);
  return Boolean(ct?.blocksSight);
}

/**
 * Checks line-of-sight between two tile coordinates using Bresenham stepping.
 * Blocks on tiles after encountering a wall / blocksSight tile (the wall tile itself is revealed).
 */
export function hasMinimapLineOfSight(
  map: Pick<ScenarioMap, 'width' | 'height' | 'tiles'>,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  customTerrains?: CustomTerrainDef[]
): boolean {
  let cx = Math.round(x0);
  let cy = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  while (cx !== tx || cy !== ty) {
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
    if (cx === tx && cy === ty) return true;
    if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) return false;
    const tile = map.tiles[cy * map.width + cx];
    if (tileBlocksMinimapSight(tile, customTerrains)) {
      return false;
    }
  }
  return true;
}

/**
 * Reveals tiles around (centerX, centerY) within radius.
 * When respectWalls is false (default), ignores walls so exploration matches
 * the top-down 2D view.
 */
export function revealTilesAround(
  map: Pick<ScenarioMap, 'width' | 'height' | 'tiles'>,
  explored: ReadonlySet<number>,
  centerX: number,
  centerY: number,
  radius: number,
  customTerrains?: CustomTerrainDef[],
  respectWalls = false
): { next: Set<number>; changed: boolean } {
  const r = Math.max(1, Math.min(30, Math.round(radius)));
  const rSq = r * r;
  const cx = Math.round(centerX);
  const cy = Math.round(centerY);

  const minX = Math.max(0, cx - r);
  const maxX = Math.min(map.width - 1, cx + r);
  const minY = Math.max(0, cy - r);
  const maxY = Math.min(map.height - 1, cy + r);

  let next: Set<number> | null = null;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > rSq) continue;
      const idx = y * map.width + x;
      if (explored.has(idx)) continue;
      if (respectWalls && !hasMinimapLineOfSight(map, cx, cy, x, y, customTerrains)) {
        continue;
      }
      if (!next) next = new Set(explored);
      next.add(idx);
    }
  }

  return next ? { next, changed: true } : { next: explored as Set<number>, changed: false };
}

export function isMinimapTileVisible(
  tileIndex: number,
  config: MinimapConfig,
  explored: ReadonlySet<number>,
  mapRevealed: boolean
): boolean {
  if (mapRevealed || config.visibilityMode === 'revealed') return true;
  return explored.has(tileIndex);
}

export type MinimapMarkerKind =
  | 'player'
  | 'coop_teammate'
  | 'portal'
  | 'door'
  | 'savepoint'
  | 'shop'
  | 'chest'
  | 'npc'
  | 'event'
  | 'enemy';

/**
 * Rule: Co-op teammates are visible on ALL tiles (even unexplored).
 * All other markers only appear on explored/revealed tiles.
 */
export function isMinimapMarkerVisible(
  kind: MinimapMarkerKind,
  x: number,
  y: number,
  mapWidth: number,
  config: MinimapConfig,
  explored: ReadonlySet<number>,
  mapRevealed: boolean
): boolean {
  if (kind === 'coop_teammate') return true;
  if (mapRevealed || config.visibilityMode === 'revealed') return true;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= mapWidth) return false;
  return explored.has(ty * mapWidth + tx);
}

export function serializeExploredMinimap(
  exploredByMap: Record<string, Set<number>>
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const [mapId, set] of Object.entries(exploredByMap)) {
    if (set.size > 0) {
      out[mapId] = Array.from(set);
    }
  }
  return out;
}

export function deserializeExploredMinimap(
  raw: Record<string, number[]> | undefined
): Record<string, Set<number>> {
  const out: Record<string, Set<number>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [mapId, list] of Object.entries(raw)) {
    if (Array.isArray(list)) {
      out[mapId] = new Set(list.filter((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0));
    }
  }
  return out;
}
