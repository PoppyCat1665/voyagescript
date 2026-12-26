import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MINIMAP_CONFIG,
  deserializeExploredMinimap,
  isMinimapMarkerVisible,
  isMinimapTileVisible,
  resolveMinimapConfig,
  revealTilesAround,
  serializeExploredMinimap,
} from '../minimapEngine';
import { blocksToScript, scriptToBlocks } from '../scriptCodec';
import { executeEffectBlocks } from '../scriptRunner';
import type { ScenarioMap, TerrainType } from '../../types/scenario';

function makeTestMap(width = 7, height = 7): ScenarioMap {
  const tiles: TerrainType[] = Array(width * height).fill('stone');
  // Put a vertical wall column at x = 3
  for (let y = 0; y < height; y += 1) {
    tiles[y * width + 3] = 'wall';
  }
  return {
    id: 'm_test',
    name: 'Test Map',
    width,
    height,
    tiles,
    placements: [],
  };
}

describe('Minimap Engine & reveal_minimap script integration', () => {
  it('defaults to fog mode, radius 6, and respectWalls=false, with per-map override', () => {
    expect(resolveMinimapConfig(undefined, undefined)).toEqual(DEFAULT_MINIMAP_CONFIG);
    expect(DEFAULT_MINIMAP_CONFIG.respectWalls).toBe(false);

    const scenarioDefault = resolveMinimapConfig(
      {},
      { minimap: { enabled: true, visibilityMode: 'revealed', revealRadius: 10, respectWalls: false } }
    );
    expect(scenarioDefault.visibilityMode).toBe('revealed');
    expect(scenarioDefault.revealRadius).toBe(10);

    const mapOverride = resolveMinimapConfig(
      { minimap: { enabled: false, visibilityMode: 'condition', revealRadius: 4, respectWalls: true } },
      { minimap: { enabled: true, visibilityMode: 'revealed', revealRadius: 10, respectWalls: false } }
    );
    expect(mapOverride.enabled).toBe(false);
    expect(mapOverride.visibilityMode).toBe('condition');
    expect(mapOverride.revealRadius).toBe(4);
    expect(mapOverride.respectWalls).toBe(true);
  });

  it('reveals through walls when respectWalls is false (default) and blocks behind walls when true', () => {
    const map = makeTestMap(7, 7);
    const explored = new Set<number>();

    const openRes = revealTilesAround(map, explored, 1, 3, 4, undefined, false);
    expect(openRes.changed).toBe(true);
    // Tile at (5, 3) is beyond the wall at x=3, should be revealed when respectWalls=false
    expect(openRes.next.has(3 * 7 + 5)).toBe(true);

    const losRes = revealTilesAround(map, explored, 1, 3, 4, undefined, true);
    expect(losRes.changed).toBe(true);
    // Wall tile itself (3, 3) is revealed, tile beyond wall (5, 3) is blocked
    expect(losRes.next.has(3 * 7 + 3)).toBe(true);
    expect(losRes.next.has(3 * 7 + 5)).toBe(false);
  });

  it('shows co-op teammates on ALL tiles while gating all other markers to explored tiles', () => {
    const cfg = { enabled: true, visibilityMode: 'fog' as const, revealRadius: 4, respectWalls: false };
    const explored = new Set<number>([0]); // only tile (0,0) explored

    expect(isMinimapTileVisible(0, cfg, explored, false)).toBe(true);
    expect(isMinimapTileVisible(5, cfg, explored, false)).toBe(false);
    expect(isMinimapTileVisible(5, cfg, explored, true)).toBe(true);

    // Non-coop marker hidden on unexplored tile (5, 0)
    expect(isMinimapMarkerVisible('enemy', 5, 0, 10, cfg, explored, false)).toBe(false);
    expect(isMinimapMarkerVisible('chest', 5, 0, 10, cfg, explored, false)).toBe(false);
    expect(isMinimapMarkerVisible('portal', 5, 0, 10, cfg, explored, false)).toBe(false);

    // Co-op teammate ALWAYS visible even on unexplored blacked-out tile
    expect(isMinimapMarkerVisible('coop_teammate', 5, 0, 10, cfg, explored, false)).toBe(true);

    // Once map is revealed, all markers show
    expect(isMinimapMarkerVisible('enemy', 5, 0, 10, cfg, explored, true)).toBe(true);
  });

  it('serializes and deserializes explored minimap sets cleanly for .vsp saves', () => {
    const serialized = serializeExploredMinimap({
      map_a: new Set([1, 2, 5]),
      map_empty: new Set(),
    });
    expect(serialized).toEqual({ map_a: [1, 2, 5] });

    const restored = deserializeExploredMinimap(serialized);
    expect(Array.from(restored.map_a)).toEqual([1, 2, 5]);
    expect(restored.map_empty).toBeUndefined();
  });

  it('round-trips reveal_minimap through scriptCodec and executes via scriptRunner', () => {
    const script = blocksToScript([
      { id: 'r1', type: 'reveal_minimap' },
      { id: 'r2', type: 'reveal_minimap', mapId: 'map_dungeon' },
    ]);
    expect(script).toBe('reveal_minimap()\nreveal_minimap("map_dungeon")');

    const { blocks, errors } = scriptToBlocks(script);
    expect(errors).toEqual([]);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].type).toBe('reveal_minimap');
    expect(blocks[1].type).toBe('reveal_minimap');

    const res = executeEffectBlocks(blocks, 'h1', 'h1', [
      {
        instanceId: 'h1',
        sourceId: 'hero_1',
        kind: 'hero',
        name: 'Hero',
        maxHp: 20,
        currentHp: 20,
        ac: 12,
        initiative: 10,
        atkBonus: 2,
        skills: [],
        buffs: [],
        shield: 0,
      },
    ]);

    expect(res.revealedMinimapIds).toEqual(['__current__', 'map_dungeon']);
  });
});
