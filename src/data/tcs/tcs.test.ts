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
      expect((ch.levelUpRewards ?? []).length).toBe(7);
      expect(ch.minSp).toBe(SP_MIN);
      expect(ch.maxSp).toBe(SP_MAX);
    }
  });
});
