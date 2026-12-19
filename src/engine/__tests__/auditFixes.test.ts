import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { applyHeroLevelUpMilestones } from '../levelUpEngine';
import { computeSpHeadsChancePct, reconnectHeroToHost } from '../encounterEngine';
import { executeEffectBlocks } from '../scriptRunner';
import { scenarioToZipBlob, importScenarioZip, importSaveVsp } from '../scenarioIO';
import { migrateLegacyScenario } from '../scenarioMigration';
import { decodeVsf, validateFieldPresetsRecord, VSF_FORMAT, VSF_SCHEMA_VERSION } from '../fieldCodec';
import type { CombatantState, CombatEncounter, Hero, HeroWorldState, Scenario } from '../../types/scenario';

function makeHero(overrides: Partial<CombatantState> = {}): CombatantState {
  return {
    instanceId: 'hero_1',
    sourceId: 'h1',
    kind: 'hero',
    name: 'Hero',
    level: 1,
    maxHp: 30,
    currentHp: 30,
    maxSp: 45,
    minSp: -45,
    currentSp: 0,
    spRegen: 5,
    maxMana: 20,
    currentMana: 20,
    shield: 0,
    ac: 12,
    initiative: 10,
    buffs: [],
    skills: [],
    ...overrides,
  };
}

describe('Audit Fixes Regression Suite', () => {
  it('preserves negative SP when clamping during level-up rewards', () => {
    const hero = makeHero({ currentSp: -30, minSp: -45, maxSp: 45 });
    const tmpl: Hero = {
      id: 'h1',
      name: 'Hero',
      role: 'Fighter',
      level: 1,
      maxHp: 30,
      ac: 12,
      backstory: '',
      skills: [],
      levelUpRewards: [{ id: 'r1', level: 2, kind: 'stat_boost', bonusSp: 5 }],
    };
    const res = applyHeroLevelUpMilestones(hero, tmpl, 2);
    expect(res.unit.currentSp).toBe(-25);
    expect(res.unit.maxSp).toBe(50);
  });

  it('normalizes computeSpHeadsChancePct across signed SP ranges (-45..45)', () => {
    expect(computeSpHeadsChancePct(-45, 45, -45)).toBe(25);
    expect(computeSpHeadsChancePct(0, 45, -45)).toBe(55);
    expect(computeSpHeadsChancePct(45, 45, -45)).toBe(85);
    // Backward compatible default spMin = 0 and [15, 90] output clamps
    expect(computeSpHeadsChancePct(50, 100)).toBe(55);
    expect(computeSpHeadsChancePct(-50, 100)).toBe(15);
    expect(computeSpHeadsChancePct(200, 100)).toBe(90);
  });

  it('normalizes lowest_sp_ally ordering across mixed signed and unsigned SP ranges', () => {
    // signedHero: 0 in [-45, 45] => 50%
    // unsignedHero: 40 in [0, 100] => 40% (lower ratio)
    const signedHero = makeHero({ instanceId: 'h_signed', currentSp: 0, minSp: -45, maxSp: 45 });
    const unsignedHero = makeHero({ instanceId: 'h_unsigned', sourceId: 'h2', currentSp: 40, minSp: 0, maxSp: 100 });
    const res = executeEffectBlocks(
      [{ id: 'b1', type: 'heal_sp', scope: 'lowest_sp_ally', min: 10, max: 10 }],
      'h_signed',
      undefined,
      [signedHero, unsignedHero],
      () => 0.5,
      {},
      []
    );
    const updatedUnsigned = res.updatedCombatants.find((c) => c.instanceId === 'h_unsigned');
    const updatedSigned = res.updatedCombatants.find((c) => c.instanceId === 'h_signed');
    expect(updatedUnsigned?.currentSp).toBe(50);
    expect(updatedSigned?.currentSp).toBe(0);
  });

  it('deletes orphaned 0-hero encounters in reconnectHeroToHost', () => {
    const hostHero = makeHero({ instanceId: 'hero_host', controllerId: 'host', encounterId: null });
    const peerHero = makeHero({ instanceId: 'hero_peer', sourceId: 'h2', controllerId: 'peer', encounterId: 'enc_peer' });
    const monster = makeHero({ instanceId: 'mon_1', sourceId: 'm1', kind: 'monster', encounterId: 'enc_peer' });

    const heroWorlds: Record<string, HeroWorldState> = {
      hero_host: { heroId: 'hero_host', sourceId: 'h1', controllerId: 'host', mapId: 'map_a', x: 1, y: 1, facing: 'S', encounterId: null },
      hero_peer: { heroId: 'hero_peer', sourceId: 'h2', controllerId: 'peer', mapId: 'map_b', x: 5, y: 5, facing: 'S', encounterId: 'enc_peer' },
    };
    const encPeer: CombatEncounter = {
      encounterId: 'enc_peer',
      mapId: 'map_b',
      placementId: 'plc_1',
      reason: 'Ambush',
      combatTile: { x: 5, y: 5 },
      combatants: [peerHero, monster],
      turnIndex: 0,
      advantageState: 'normal',
      pendingJoiners: [],
      isBoss: false,
      actionSeq: 1,
      pulledPlacementIds: [],
    };
    const res = reconnectHeroToHost({
      heroId: 'hero_peer',
      controllerId: 'peer',
      hostHeroId: 'hero_host',
      heroWorlds,
      heroes: [hostHero, peerHero],
      encounters: { enc_peer: encPeer },
    });
    expect(res.encounters.enc_peer).toBeUndefined();
  });

  it('disambiguates duplicate/non-ASCII .vss entity filenames and round-trips globalMonsterDefeat', async () => {
    const scn: Scenario = {
      meta: { id: 'scn_test', name: 'Test', author: 'A', version: '1.0.0', summary: '' },
      worldMarkdown: '# World',
      heroes: [
        { id: 'h1', name: '勇者', role: 'Fighter', level: 1, maxHp: 20, ac: 10, backstory: '', skills: [] },
        { id: 'h2', name: '法师', role: 'Mage', level: 1, maxHp: 15, ac: 10, backstory: '', skills: [] },
      ],
      monsters: [
        { id: 'm1', name: 'Goblin', tier: 'minion', maxHp: 10, ac: 10, initiativeBonus: 0, xpReward: 5, goldReward: 5, description: '', combatSkills: [] },
        { id: 'm2', name: 'Goblin', tier: 'minion', maxHp: 20, ac: 12, initiativeBonus: 1, xpReward: 10, goldReward: 10, description: '', combatSkills: [] },
      ],
      chests: [],
      maps: [],
      globalMonsterDefeat: [{ id: 'log1', type: 'log', message: 'A foe fell!' }],
    };
    const blob = await scenarioToZipBlob(scn);
    const loaded = await importScenarioZip(blob);
    expect(loaded.heroes).toHaveLength(2);
    expect(loaded.monsters).toHaveLength(2);
    expect(loaded.globalMonsterDefeat).toEqual([{ id: 'log1', type: 'log', message: 'A foe fell!' }]);
  });

  it('skips macOS AppleDouble files and rejects empty .vss archives', async () => {
    const zip = new JSZip();
    zip.file('__MACOSX/._scenario.json', 'binary-junk');
    zip.file('scn/characters/._hero.json', 'binary-junk');
    const emptyBlob = await zip.generateAsync({ type: 'blob' });
    await expect(importScenarioZip(emptyBlob)).rejects.toThrow(/no scenario files/i);

    zip.file('heroes/h1.json', JSON.stringify({ id: 'h1', name: 'Flat Hero', role: 'Rogue', level: 1, maxHp: 20, ac: 12, skills: [] }));
    const flatBlob = await zip.generateAsync({ type: 'blob' });
    const loaded = await importScenarioZip(flatBlob);
    expect(loaded.heroes).toHaveLength(1);
    expect(loaded.heroes[0].name).toBe('Flat Hero');
  });

  it('sanitizes invalid .vsf colors, cross-origin URLs, prototype keys, and strips corrupt fieldPresets in migration', () => {
    const res = decodeVsf({
      format: VSF_FORMAT,
      schemaVersion: VSF_SCHEMA_VERSION,
      fieldId: 'f1',
      name: 'Unsafe',
      layers: [
        {
          id: 'l1',
          name: 'Particles',
          type: 'particle',
          color: 'not-a-color',
          colorStart: 'bad-color',
          colorEnd: '#00ffaa',
        },
      ],
      assets: {
        __proto__: { kind: 'image', dataUrl: 'data:image/png;base64,abc' },
        ext: { id: 'ext', name: 'External', kind: 'image', dataUrl: 'https://evil.example/a.png' },
      },
      keyframes: [],
      triggers: [],
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      const layer = res.preset.layers[0];
      expect(layer.color).toBe('#22d3ee');
      if (layer.type === 'particle') {
        expect(layer.colorStart).toBe('#22d3ee');
        expect(layer.colorEnd).toBe('#00ffaa');
      }
      expect(res.preset.assets.ext).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(res.preset.assets, '__proto__')).toBe(false);
    }

    expect(validateFieldPresetsRecord({ __proto__: {} })).toBeUndefined();
    const migrated = migrateLegacyScenario({
      meta: { id: 's1', name: 'S', author: 'A', version: '1', summary: '' },
      worldMarkdown: '',
      heroes: [null, { id: 'h1', name: 'OK', skills: [null] }],
      monsters: [],
      chests: [],
      fieldPresets: 'corrupt-string',
    });
    expect(migrated.fieldPresets).toBeUndefined();
    expect(migrated.heroes).toHaveLength(1);
    expect(migrated.heroes[0].skills).toHaveLength(0);
  });

  it('rejects .vsp save files missing finite numeric playerPos', async () => {
    const badFile = new File(
      [JSON.stringify({ format: 'voyagescript-save', scenarioId: 's1', currentMapId: 'm1' })],
      'bad.vsp',
      { type: 'application/json' }
    );
    await expect(importSaveVsp(badFile)).rejects.toThrow(/Invalid \.vsp/i);
  });
});
