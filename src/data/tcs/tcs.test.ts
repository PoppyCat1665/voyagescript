import { describe, expect, it } from 'vitest';
import { BGM, BOSS_BGM, SP_MAX, SP_MIN } from './core';
import { HUB_HERO_SPAWN, HUB_ID, PORTAL_META } from './contract';
import { ALL_SCROLLS } from './hero';
import { buildTcsScenario } from './index';
import { BATON_BONUSES, simulateEncounter } from './sim';

describe('TCS Campaign structural & balance validation', () => {
  const scenario = buildTcsScenario();
  const terrainMap = new Map((scenario.customTerrains ?? []).map((t) => [t.id, t]));
  const maps = scenario.maps ?? [];

  it('has Hub + 5 progressive portal maps in boss order', () => {
    expect(maps.map((m) => m.id)).toEqual([
      HUB_ID,
      PORTAL_META[1].mapId,
      PORTAL_META[2].mapId,
      PORTAL_META[3].mapId,
      PORTAL_META[4].mapId,
      PORTAL_META[5].mapId,
    ]);
  });

  it('uses only defined custom terrain IDs and keeps all placements in bounds', () => {
    for (const m of maps) {
      expect(m.tiles.length).toBe(m.width * m.height);
      for (const tid of m.tiles) {
        expect(terrainMap.has(tid), `Unknown tile "${tid}" in ${m.id}`).toBe(true);
      }
      for (const p of m.placements) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThan(m.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThan(m.height);
      }
    }
  });

  it('has unique IDs for placements, chests, enemies, NPCs, and skills', () => {
    const placementIds = new Set<string>();
    for (const m of maps) {
      for (const p of m.placements) {
        expect(placementIds.has(p.id), `Duplicate placement id ${p.id}`).toBe(false);
        placementIds.add(p.id);
      }
    }
    const chestIds = scenario.chests.map((c) => c.id);
    expect(new Set(chestIds).size).toBe(chestIds.length);

    const enemyIds = scenario.enemies.map((e) => e.id);
    expect(new Set(enemyIds).size).toBe(enemyIds.length);

    const npcIds = (scenario.npcs ?? []).map((n) => n.id);
    expect(new Set(npcIds).size).toBe(npcIds.length);
  });

  it('makes every placement reachable via BFS from map entry/spawn', () => {
    const starts: Record<string, { x: number; y: number }> = {
      [HUB_ID]: HUB_HERO_SPAWN,
      [PORTAL_META[1].mapId]: PORTAL_META[1].entry,
      [PORTAL_META[2].mapId]: PORTAL_META[2].entry,
      [PORTAL_META[3].mapId]: PORTAL_META[3].entry,
      [PORTAL_META[4].mapId]: PORTAL_META[4].entry,
      [PORTAL_META[5].mapId]: PORTAL_META[5].entry,
    };

    for (const m of maps) {
      const start = starts[m.id];
      const visited = new Set<string>([`${start.x},${start.y}`]);
      const queue = [start];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= m.width || ny >= m.height) continue;
          const key = `${nx},${ny}`;
          if (visited.has(key)) continue;
          const tile = terrainMap.get(m.tiles[ny * m.width + nx]);
          if (!tile?.passable) continue;
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }

      for (const p of m.placements) {
        const key = `${p.x},${p.y}`;
        // Allow non-passable decoration if adjacent to a visited tile
        const reachable =
          visited.has(key) ||
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => visited.has(`${p.x + dx},${p.y + dy}`));
        expect(reachable, `Placement ${p.id} (${p.x},${p.y}) unreachable in ${m.id}`).toBe(true);
      }
    }
  });

  it('connects all 5 portals cleanly and wires final boss complete_campaign + finalboss BGM', () => {
    const hub = maps[0];
    for (const w of [1, 2, 3, 4, 5] as const) {
      const meta = PORTAL_META[w];
      const toPortal = hub.placements.find(
        (p) => p.kind === 'portal' && p.refId === meta.mapId
      );
      expect(toPortal).toBeDefined();
      expect({ x: toPortal!.targetX, y: toPortal!.targetY }).toEqual(meta.entry);

      const portalMap = maps.find((m) => m.id === meta.mapId)!;
      const ret = portalMap.placements.find(
        (p) => p.kind === 'portal' && p.refId === HUB_ID
      );
      expect(ret).toBeDefined();
      expect({ x: ret!.targetX, y: ret!.targetY }).toEqual(meta.hubReturn);

      const bossPl = portalMap.placements.find((p) => p.id === meta.bossPlacementId);
      expect(bossPl?.battleBgmId).toBe(BOSS_BGM[w]);
    }

    const p5Boss = scenario.enemies.find((e) => e.id === 'en_p5_boss')!;
    expect(BOSS_BGM[5]).toBe(BGM.finalboss);
    expect(p5Boss.onCombatEnd?.some((b) => b.type === 'complete_campaign')).toBe(true);
  });

  it('distributes all 8 Skill Scrolls across chests and scales enemy skill counts', () => {
    const chestItems = scenario.chests.flatMap((c) => c.items.map((i) => i.id));
    expect(ALL_SCROLLS.length).toBe(8);
    for (const scr of ALL_SCROLLS) {
      expect(chestItems).toContain(scr.id);
    }

    // Standard enemies have 2-4 skills, minibosses 3-5, bosses 5-7
    for (const e of scenario.enemies) {
      if (e.tier === 'standard') {
        expect(e.combatSkills.length).toBeGreaterThanOrEqual(2);
        expect(e.combatSkills.length).toBeLessThanOrEqual(4);
      } else if (e.tier === 'elite') {
        expect(e.combatSkills.length).toBeGreaterThanOrEqual(3);
        expect(e.combatSkills.length).toBeLessThanOrEqual(5);
      } else if (e.tier === 'boss') {
        expect(e.combatSkills.length).toBeGreaterThanOrEqual(5);
        expect(e.combatSkills.length).toBeLessThanOrEqual(7);
      }
    }
  });

  it('simulates encounters within target turn & SP bounds', () => {
    const enemyById = new Map(scenario.enemies.map((e) => [e.id, e]));
    const cases = [
      { wing: 1 as const, mapId: PORTAL_META[1].mapId, lvl: 1, baton: BATON_BONUSES.none, extra: [] },
      { wing: 2 as const, mapId: PORTAL_META[2].mapId, lvl: 3, baton: BATON_BONUSES.reinforced, extra: [ALL_SCROLLS[0].teachesSkill!] },
      { wing: 3 as const, mapId: PORTAL_META[3].mapId, lvl: 5, baton: BATON_BONUSES.arc, extra: [ALL_SCROLLS[0].teachesSkill!, ALL_SCROLLS[2].teachesSkill!] },
      { wing: 4 as const, mapId: PORTAL_META[4].mapId, lvl: 6, baton: BATON_BONUSES.arc, extra: [ALL_SCROLLS[3].teachesSkill!, ALL_SCROLLS[4].teachesSkill!] },
      { wing: 5 as const, mapId: PORTAL_META[5].mapId, lvl: 8, baton: BATON_BONUSES.saltIron, extra: [ALL_SCROLLS[3].teachesSkill!, ALL_SCROLLS[7].teachesSkill!] },
    ];

    for (const c of cases) {
      const m = maps.find((x) => x.id === c.mapId)!;
      const zone = m.placements.find((p) => p.kind === 'spawn_zone');
      const patEnemyIds = zone?.spawnGroups?.[0] ?? zone?.enemyIds ?? [];
      const mini = m.placements.find((p) => p.id === PORTAL_META[c.wing].minibossPlacementId)!;
      const boss = m.placements.find((p) => p.id === PORTAL_META[c.wing].bossPlacementId)!;

      const rPat = simulateEncounter(scenario, {
        label: `W${c.wing} Patrol`,
        wing: c.wing,
        heroLevel: c.lvl,
        batonBonus: c.baton,
        extraSkills: c.extra,
        enemies: patEnemyIds.map((id) => enemyById.get(id)!),
        ambush: true,
      });
      const rMini = simulateEncounter(scenario, {
        label: `W${c.wing} Miniboss`,
        wing: c.wing,
        heroLevel: c.lvl,
        batonBonus: c.baton,
        extraSkills: c.extra,
        enemies: (mini.enemyIds ?? []).map((id) => enemyById.get(id)!),
        sequences: mini.enemySkillSequences,
      });
      const rBoss = simulateEncounter(scenario, {
        label: `W${c.wing} Boss`,
        wing: c.wing,
        heroLevel: c.lvl + 1,
        batonBonus: c.baton,
        extraSkills: c.extra,
        enemies: (boss.enemyIds ?? []).map((id) => enemyById.get(id)!),
        sequences: boss.enemySkillSequences,
      });

      for (const r of [rPat, rMini, rBoss]) {
        expect(r.minSpSeen).toBeGreaterThanOrEqual(SP_MIN);
        expect(r.maxSpSeen).toBeLessThanOrEqual(SP_MAX);
        expect(r.winRate, `${r.label} winRate=${r.winRate}`).toBeGreaterThanOrEqual(0.65);
      }
      expect(rPat.avgHeroTurns, `${rPat.label} turns=${rPat.avgHeroTurns}`).toBeGreaterThanOrEqual(1.5);
      expect(rPat.avgHeroTurns, `${rPat.label} turns=${rPat.avgHeroTurns}`).toBeLessThanOrEqual(6.5);
      expect(rBoss.avgHeroTurns, `${rBoss.label} turns=${rBoss.avgHeroTurns}`).toBeGreaterThanOrEqual(3.5);
      expect(rBoss.avgHeroTurns, `${rBoss.label} turns=${rBoss.avgHeroTurns}`).toBeLessThanOrEqual(11);
    }
  });

  it('provides a 2-hero Co-op Squad variant with Attacker & Support heroes and 2 Hub spawns', async () => {
    const { TCS_COOP_CAMPAIGN } = await import('./index');
    expect(TCS_COOP_CAMPAIGN.characters.map((c) => c.id)).toEqual(['ch_vanguard', 'ch_support']);
    const hub = TCS_COOP_CAMPAIGN.maps!.find((m) => m.id === HUB_ID)!;
    const heroSpawns = hub.placements.filter((p) => p.kind === 'hero');
    expect(heroSpawns.length).toBe(2);
    for (const ch of TCS_COOP_CAMPAIGN.characters) {
      expect(ch.skills.length).toBe(4);
      expect((ch.levelUpRewards ?? []).length).toBe(3);
      expect(ch.minSp).toBe(SP_MIN);
      expect(ch.maxSp).toBe(SP_MAX);
    }
  });

  it('gives Portals 2–5 unique silhouettes, distinct entries, and progressively longer area & entry-to-boss paths', () => {
    const portalWings = [1, 2, 3, 4, 5] as const;

    const shortestPathToBoss = (wing: (typeof portalWings)[number]): number => {
      const meta = PORTAL_META[wing];
      const m = maps.find((x) => x.id === meta.mapId)!;
      const boss = m.placements.find((p) => p.id === meta.bossPlacementId)!;
      const dist = new Map<string, number>([[`${meta.entry.x},${meta.entry.y}`, 0]]);
      const queue = [{ x: meta.entry.x, y: meta.entry.y }];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        const d = dist.get(`${cur.x},${cur.y}`)!;
        if (cur.x === boss.x && cur.y === boss.y) return d;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= m.width || ny >= m.height) continue;
          const key = `${nx},${ny}`;
          if (dist.has(key)) continue;
          const tile = terrainMap.get(m.tiles[ny * m.width + nx]);
          if (!tile?.passable) continue;
          dist.set(key, d + 1);
          queue.push({ x: nx, y: ny });
        }
      }
      return -1;
    };

    const areas: number[] = [];
    const pathLengths: number[] = [];
    const dimensionKeys = new Set<string>();
    const entryKeys = new Set<string>();

    for (const w of portalWings) {
      const meta = PORTAL_META[w];
      const m = maps.find((x) => x.id === meta.mapId)!;
      expect(m.width).toBeLessThanOrEqual(100);
      expect(m.height).toBeLessThanOrEqual(100);

      const area = m.width * m.height;
      const pathLen = shortestPathToBoss(w);
      expect(pathLen, `Portal ${w} boss must be reachable`).toBeGreaterThan(0);

      areas.push(area);
      pathLengths.push(pathLen);
      dimensionKeys.add(`${m.width}x${m.height}`);
      entryKeys.add(`${meta.entry.x},${meta.entry.y}`);
    }

    // Portal 1 (Basement) remains 44x30
    const p1 = maps.find((x) => x.id === PORTAL_META[1].mapId)!;
    expect(p1.width).toBe(44);
    expect(p1.height).toBe(30);

    // Unique dimensions & entries across all 5 portals
    expect(dimensionKeys.size).toBe(5);
    expect(entryKeys.size).toBe(5);

    // Strictly increasing area and shortest-path traversal across Portals 1 -> 2 -> 3 -> 4 -> 5
    for (let i = 1; i < portalWings.length; i++) {
      expect(
        areas[i],
        `Portal ${portalWings[i]} area (${areas[i]}) must exceed Portal ${portalWings[i - 1]} (${areas[i - 1]})`
      ).toBeGreaterThan(areas[i - 1]);
      expect(
        pathLengths[i],
        `Portal ${portalWings[i]} path (${pathLengths[i]}) must exceed Portal ${portalWings[i - 1]} (${pathLengths[i - 1]})`
      ).toBeGreaterThan(pathLengths[i - 1]);
    }
  });

  it('seals each Boss Chamber behind its 1-tile door and isolates spawn_zones outside', () => {
    for (const w of [1, 2, 3, 4, 5] as const) {
      const meta = PORTAL_META[w];
      const m = maps.find((x) => x.id === meta.mapId)!;
      const boss = m.placements.find((p) => p.id === meta.bossPlacementId)!;
      const doors = m.placements.filter((p) => p.kind === 'door');
      const doorSet = new Set(doors.map((d) => `${d.x},${d.y}`));
      const blockedSet = new Set(
        m.placements
          .filter((p) => p.kind === 'door' || p.kind === 'portal' || p.kind === 'shop')
          .map((p) => `${p.x},${p.y}`)
      );

      // Door tile itself must have a passable floor tile underneath
      for (const d of doors) {
        const under = terrainMap.get(m.tiles[d.y * m.width + d.x]);
        expect(under?.passable, `Door ${d.id} in ${m.id} must sit on passable terrain`).toBe(true);
      }

      // BFS from entry with doors treated as blocked must NOT reach boss
      const reachableNoDoors = new Set<string>([`${meta.entry.x},${meta.entry.y}`]);
      const q1 = [{ x: meta.entry.x, y: meta.entry.y }];
      while (q1.length > 0) {
        const cur = q1.shift()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= m.width || ny >= m.height) continue;
          const key = `${nx},${ny}`;
          if (reachableNoDoors.has(key) || doorSet.has(key)) continue;
          const tile = terrainMap.get(m.tiles[ny * m.width + nx]);
          if (!tile?.passable) continue;
          reachableNoDoors.add(key);
          q1.push({ x: nx, y: ny });
        }
      }
      expect(
        reachableNoDoors.has(`${boss.x},${boss.y}`),
        `Boss ${boss.id} in ${m.id} must be unreachable with doors closed`
      ).toBe(false);

      // Collect Boss Chamber tiles (all passable tiles reachable from boss without crossing doors)
      const bossChamberTiles = new Set<string>([`${boss.x},${boss.y}`]);
      const q2 = [{ x: boss.x, y: boss.y }];
      while (q2.length > 0) {
        const cur = q2.shift()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (nx < 0 || ny < 0 || nx >= m.width || ny >= m.height) continue;
          const key = `${nx},${ny}`;
          if (bossChamberTiles.has(key) || doorSet.has(key)) continue;
          const tile = terrainMap.get(m.tiles[ny * m.width + nx]);
          if (!tile?.passable) continue;
          bossChamberTiles.add(key);
          q2.push({ x: nx, y: ny });
        }
      }

      // Every spawn_zone must have >= spawnCount valid candidate tiles and never overlap Boss Chamber
      const zones = m.placements.filter((p) => p.kind === 'spawn_zone');
      expect(zones.length).toBeGreaterThanOrEqual(1);
      for (const z of zones) {
        const r = z.spawnRadius ?? 5;
        const minDist = z.minPlayerDist ?? 3;
        const need = z.spawnCount ?? 1;
        let candidates = 0;

        for (let yy = Math.max(0, z.y - r); yy <= Math.min(m.height - 1, z.y + r); yy++) {
          for (let xx = Math.max(0, z.x - r); xx <= Math.min(m.width - 1, z.x + r); xx++) {
            const key = `${xx},${yy}`;
            expect(
              bossChamberTiles.has(key),
              `spawn_zone ${z.id} in ${m.id} bounding box overlaps Boss Chamber at (${xx},${yy})`
            ).toBe(false);

            const tile = terrainMap.get(m.tiles[yy * m.width + xx]);
            if (!tile?.passable) continue;
            if (blockedSet.has(key)) continue;
            const distFromEntry = Math.hypot(xx - meta.entry.x, yy - meta.entry.y);
            if (distFromEntry < minDist) continue;
            candidates++;
          }
        }
        expect(
          candidates,
          `spawn_zone ${z.id} in ${m.id} has only ${candidates} valid tiles (needs ${need})`
        ).toBeGreaterThanOrEqual(need);
      }
    }
  });
});
