import { describe, expect, it } from 'vitest';
import { migrateLegacySave, migrateLegacyScenario } from '../scenarioMigration';

describe('scenarioMigration', () => {
  it('migrates legacy characters, enemies, onEnemyDefeat, globalEnemyDefeat, and all_enemies/all_allies scopes', () => {
    const legacy = {
      meta: { id: 'scn_legacy', name: 'Legacy', author: 'A', version: '1.0.0', summary: '' },
      worldMarkdown: '# Hi',
      characters: [
        {
          id: 'c1',
          name: 'Hero',
          role: 'Fighter',
          level: 1,
          maxHp: 30,
          ac: 12,
          backstory: '',
          skills: [
            {
              id: 'sk1',
              name: 'Sweep',
              description: '',
              target: 'single_enemy',
              blocks: [
                { id: 'b1', type: 'damage', min: 4, max: 6, scope: 'all_enemies' },
                { id: 'b2', type: 'heal', min: 2, max: 4, scope: 'all_allies' },
                {
                  id: 'b3',
                  type: 'coin_flip',
                  coins: 1,
                  headsChanceFormula: '50',
                  onHeads: [{ id: 'b4', type: 'heal_sp', min: 2, max: 2, scope: 'ran_ally' }],
                  onTails: [{ id: 'b5', type: 'damage', min: 1, max: 2, scope: 'ran_enemy' }],
                },
              ],
            },
          ],
          onEnemyDefeat: [{ id: 'b6', type: 'heal', min: 5, max: 5, scope: 'self' }],
        },
      ],
      enemies: [
        {
          id: 'e1',
          name: 'Slime',
          tier: 'standard',
          maxHp: 12,
          ac: 10,
          initiativeBonus: 1,
          description: '',
          combatSkills: [],
        },
      ],
      chests: [],
      globalEnemyDefeat: [
        {
          id: 'g1',
          type: 'var_apply',
          varScope: 'local',
          varName: 'Sorrow',
          op: 'add',
          dictValues: { sp: 3, count: 3 },
          targetScope: 'all_enemies',
        },
      ],
    };

    const migrated = migrateLegacyScenario(legacy);
    expect(migrated.heroes.length).toBe(1);
    expect(migrated.monsters.length).toBe(1);
    expect(migrated.heroes[0].onMonsterDefeat?.[0]).toMatchObject({ scope: 'self' });
    expect(migrated.heroes[0].skills[0].target).toBe('single_monster');
    expect(migrated.heroes[0].skills[0].blocks[0]).toMatchObject({ scope: 'all_monsters' });
    expect(migrated.heroes[0].skills[0].blocks[1]).toMatchObject({ scope: 'all_heroes' });
    const flip = migrated.heroes[0].skills[0].blocks[2] as { onHeads: Array<{ scope: string }>; onTails: Array<{ scope: string }> };
    expect(flip.onHeads[0].scope).toBe('ran_hero');
    expect(flip.onTails[0].scope).toBe('ran_monster');
    expect(migrated.globalMonsterDefeat?.[0]).toMatchObject({ targetScope: 'all_monsters' });
  });

  it('migrates legacy VoyageScriptSave combatant kinds', () => {
    const legacySave = {
      format: 'voyagescript-save',
      savedAt: '2026-12-06T00:00:00Z',
      scenarioId: 'scn_1',
      scenarioName: 'Test',
      currentMapId: 'map_1',
      partyPos: { x: 1, y: 1 },
      partyGold: 10,
      inventory: [],
      openedChestIds: [],
      resolvedEventIds: [],
      defeatedPlacementIds: [],
      unlockedDoorIds: [],
      heroes: [
        {
          instanceId: 'h1',
          sourceId: 'c1',
          kind: 'character',
          name: 'Hero',
          maxHp: 30,
          currentHp: 30,
          shield: 0,
          ac: 12,
          initiative: 10,
          buffs: [],
          skills: [],
        },
      ],
    };

    const migrated = migrateLegacySave(legacySave);
    expect(migrated.heroes[0].kind).toBe('hero');
  });
});
