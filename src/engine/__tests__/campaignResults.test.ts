import { describe, expect, it } from 'vitest';
import type {
  CombatantState,
  EffectBlock,
  Enemy,
  Scenario,
  ScenarioMap,
  VoyageScriptSave,
} from '../../types/scenario';
import type { LobbyState } from '../../types/multiplayer';
import { blocksToScript, scriptToBlocks, summarizeOutcomeRange } from '../scriptCodec';
import { executeEffectBlocks } from '../scriptRunner';
import {
  assignPartyMvpTags,
  buildCampaignResultsPayload,
  computeCampaignRank,
  computeQuestProgress,
  createInitialRunTelemetry,
  formatDiscordRunSummary,
  formatRunDuration,
  recordScriptExecutionTelemetry,
} from '../campaignTelemetry';
import { buildCampaignCompletedBroadcast, resetLobbyToWaiting } from '../p2pTransport';
import { importSaveVsp } from '../scenarioIO';

function makeHero(id: string, name: string, controllerId = 'local'): CombatantState {
  return {
    instanceId: id,
    sourceId: id.replace(/^hero_/, ''),
    kind: 'character',
    name,
    level: 5,
    xp: 0,
    maxHp: 60,
    currentHp: 60,
    maxSp: 100,
    currentSp: 100,
    maxMana: 40,
    currentMana: 40,
    shield: 0,
    ac: 14,
    initiative: 12,
    buffs: [],
    skills: [],
    controllerId,
  };
}

function makeEnemy(id: string, name: string): CombatantState {
  return {
    instanceId: id,
    sourceId: 'goblin',
    kind: 'enemy',
    name,
    level: 3,
    maxHp: 50,
    currentHp: 50,
    shield: 0,
    ac: 12,
    initiative: 8,
    buffs: [],
    skills: [],
  };
}

describe('Campaign Results, Telemetry, Scripting & P2P Sync', () => {
  it('round-trips complete_campaign and parses campaign_victory alias in scriptCodec', () => {
    const blocks: EffectBlock[] = [
      {
        id: 'cmp_1',
        type: 'complete_campaign',
        title: 'Darkness Extinguished!',
        epilogue: 'Peace returned to the realm.',
        victorySoundId: 'sfx_victory',
      },
    ];
    const code = blocksToScript(blocks);
    expect(code).toBe(
      'complete_campaign("Darkness Extinguished!", "Peace returned to the realm.", "sfx_victory")'
    );
    expect(summarizeOutcomeRange(blocks)).toContain('Campaign Victory');

    const parsed = scriptToBlocks(code);
    expect(parsed.errors).toEqual([]);
    expect(parsed.blocks).toHaveLength(1);
    expect(parsed.blocks[0]).toMatchObject({
      type: 'complete_campaign',
      title: 'Darkness Extinguished!',
      epilogue: 'Peace returned to the realm.',
      victorySoundId: 'sfx_victory',
    });

    const aliasParsed = scriptToBlocks('campaign_victory("Final Clear")');
    expect(aliasParsed.errors).toEqual([]);
    expect(aliasParsed.blocks[0]).toMatchObject({
      type: 'complete_campaign',
      title: 'Final Clear',
    });
  });

  it('tracks damageDealt, damageTaken, damageMitigated via shield, and campaignComplete in scriptRunner', () => {
    const hero = { ...makeHero('hero_knight', 'Arthur'), shield: 6 };
    const boss = makeEnemy('enemy_boss', 'Obsidian Dragon');

    const heroRes = executeEffectBlocks(
      [
        { id: 'b1', type: 'damage', min: 18, max: 18, scope: 'target' },
        {
          id: 'b2',
          type: 'complete_campaign',
          title: 'Dragon Slain!',
          epilogue: 'The citadel stands free.',
          victorySoundId: 'sfx_victory',
        },
      ],
      hero.instanceId,
      boss.instanceId,
      [hero, boss]
    );
    expect(heroRes.campaignComplete).toEqual({
      title: 'Dragon Slain!',
      epilogue: 'The citadel stands free.',
      victorySoundId: 'sfx_victory',
    });
    expect(heroRes.combatMetrics?.byActor[hero.instanceId]?.damageDealt).toBe(18);

    const enemyRes = executeEffectBlocks(
      [{ id: 'b3', type: 'damage', min: 14, max: 14, scope: 'target' }],
      boss.instanceId,
      hero.instanceId,
      [hero, boss]
    );
    expect(enemyRes.combatMetrics?.byTarget[hero.instanceId]).toEqual({
      damageTaken: 8,
      damageMitigated: 6,
    });

    const telemetry = createInitialRunTelemetry([hero]);
    recordScriptExecutionTelemetry(telemetry, {
      metrics: heroRes.combatMetrics,
      actorHero: hero,
      combatants: heroRes.updatedCombatants,
    });
    recordScriptExecutionTelemetry(telemetry, {
      metrics: enemyRes.combatMetrics,
      combatants: enemyRes.updatedCombatants,
    });
    expect(telemetry.damageDealt).toBe(18);
    expect(telemetry.damageTaken).toBe(8);
    expect(telemetry.damageMitigated).toBe(6);
    expect(telemetry.perHero[hero.instanceId].damageMitigated).toBe(6);
  });

  it('computes duration MM:SS, quest progress, dynamic S/A/B/C ranks, MVP tags, and Discord summary', () => {
    expect(formatRunDuration(0)).toBe('00:00');
    expect(formatRunDuration(125)).toBe('02:05');

    const maps: ScenarioMap[] = [
      {
        id: 'm1',
        name: 'Citadel',
        width: 10,
        height: 10,
        tiles: [],
        placements: [
          { id: 'ev_main', kind: 'event', refId: '', x: 2, y: 2, questKind: 'main', eventTitle: 'Seal Rift' },
          { id: 'ev_side', kind: 'event', refId: '', x: 4, y: 4, questKind: 'side', eventTitle: 'Rescue Baker' },
        ],
      },
    ];
    const catalog: Enemy[] = [
      {
        id: 'boss_1',
        name: 'Lich',
        tier: 'boss',
        maxHp: 100,
        ac: 14,
        initiativeBonus: 2,
        description: '',
        combatSkills: [],
      },
    ];

    const qDone = computeQuestProgress(maps, catalog, ['ev_main'], [], true);
    expect(qDone).toEqual({
      mainQuestsCompleted: 1,
      mainQuestsTotal: 1,
      sideQuestsCompleted: 0,
      sideQuestsTotal: 1,
    });

    const heroes = [makeHero('hero_1', 'Valen', 'c1'), makeHero('hero_2', 'Lyra', 'c2')];
    const highTelemetry = createInitialRunTelemetry(heroes);
    highTelemetry.elapsedSeconds = 240;
    highTelemetry.ambushCount = 4;
    highTelemetry.dangerCount = 0;
    highTelemetry.damageTaken = 10;
    highTelemetry.damageMitigated = 20;
    highTelemetry.mainQuestsCompleted = 1;
    highTelemetry.mainQuestsTotal = 1;
    highTelemetry.sideQuestsCompleted = 1;
    highTelemetry.sideQuestsTotal = 1;

    expect(computeCampaignRank(highTelemetry, heroes).rank).toBe('S');

    const weakHeroes = heroes.map((h) => ({ ...h, currentHp: 0 }));
    const lowTelemetry = createInitialRunTelemetry(heroes);
    lowTelemetry.elapsedSeconds = 3600;
    lowTelemetry.ambushCount = 0;
    lowTelemetry.dangerCount = 6;
    lowTelemetry.damageTaken = 200;
    lowTelemetry.damageMitigated = 0;
    lowTelemetry.mainQuestsCompleted = 0;
    lowTelemetry.mainQuestsTotal = 2;
    expect(computeCampaignRank(lowTelemetry, weakHeroes).rank).toBe('C');

    const mvps = assignPartyMvpTags(
      [
        {
          heroInstanceId: 'h1',
          sourceId: '1',
          heroName: 'Arthur',
          controllerId: 'c1',
          playerName: 'Alice',
          finalLevel: 5,
          survived: true,
          damageDealt: 45,
          damageTaken: 10,
          damageMitigated: 30,
          ambushesTriggered: 1,
          coinFlipsTotal: 2,
          coinFlipsHeads: 1,
          mvpTags: [],
        },
        {
          heroInstanceId: 'h2',
          sourceId: '2',
          heroName: 'Elena',
          controllerId: 'c2',
          playerName: 'Bob',
          finalLevel: 5,
          survived: true,
          damageDealt: 90,
          damageTaken: 0,
          damageMitigated: 5,
          ambushesTriggered: 3,
          coinFlipsTotal: 2,
          coinFlipsHeads: 2,
          mvpTags: [],
        },
      ],
      true
    );
    expect(mvps[0].mvpTags).toContain('Vanguard Wall');
    expect(mvps[1].mvpTags).toContain('Heavy Hitter');
    expect(mvps[1].mvpTags).toContain('Apex Ambusher');
    expect(mvps[1].mvpTags).toContain('Coin Master');
    expect(mvps[1].mvpTags).toContain('Unbreakable');

    const scenario: Scenario = {
      meta: { id: 'scn_1', name: 'Crownfall', author: 'Dev', version: '1.0', summary: '' },
      worldMarkdown: '',
      characters: [],
      enemies: catalog,
      chests: [],
      maps,
    };
    const lobby: LobbyState = {
      roomCode: 'ROOM1',
      hostPeerId: 'p1',
      hostControllerId: 'c1',
      scenarioId: 'scn_1',
      scenarioName: 'Crownfall',
      phase: 'playing',
      players: [
        { peerId: 'p1', controllerId: 'c1', displayName: 'Alice', isHost: true, connected: true, claimedHeroId: '1', joinedAt: '' },
        { peerId: 'p2', controllerId: 'c2', displayName: 'Bob', isHost: false, connected: true, claimedHeroId: '2', joinedAt: '' },
      ],
      heroClaims: { '1': 'c1', '2': 'c2' },
    };

    const payload = buildCampaignResultsPayload({
      scenario,
      maps,
      enemiesCatalog: catalog,
      heroes,
      telemetry: highTelemetry,
      resolvedEventIds: ['ev_main', 'ev_side'],
      defeatedPlacementIds: [],
      openedChestIds: ['ch1'],
      lobbyState: lobby,
      isMultiplayer: true,
      trigger: { title: 'Crown Reclaimed!', epilogue: 'All Hail.' },
    });

    expect(payload.isMultiplayer).toBe(true);
    expect(payload.partyBreakdown[0].playerName).toBe('Alice');
    expect(payload.partyBreakdown[1].playerName).toBe('Bob');

    const md = formatDiscordRunSummary(payload);
    expect(md).toContain('Crownfall — Crown Reclaimed!');
    expect(md).toContain('Rank S');
    expect(md).toContain('04:00');
    expect(md).toContain('Alice');
    expect(md).toContain('Bob');
  });

  it('preserves runTelemetry in .vsp savepoint JSON and supports CampaignCompleted / lobby reset broadcasts', async () => {
    const hero = makeHero('hero_1', 'Valkyrie');
    const telemetry = createInitialRunTelemetry([hero]);
    telemetry.elapsedSeconds = 315;
    telemetry.damageMitigated = 42;
    telemetry.bossesDefeated = 1;

    const save: VoyageScriptSave = {
      format: 'voyagescript-save',
      version: 1,
      savedAt: '2026-12-06T00:00:00Z',
      scenarioId: 'scn_test',
      scenarioName: 'Test World',
      currentMapId: 'm1',
      playerPos: { x: 2, y: 3 },
      playerFacing: 'S',
      heroes: [hero],
      globalVars: {},
      openedChestIds: ['c1'],
      resolvedEventIds: [],
      defeatedPlacementIds: [],
      unlockedDoorIds: [],
      partyGold: 100,
      inventory: [],
      equippedGear: {},
      runTelemetry: telemetry,
    };

    const fakeFile = {
      text: async () => JSON.stringify(save),
    } as File;

    const loaded = await importSaveVsp(fakeFile);
    expect(loaded.runTelemetry?.elapsedSeconds).toBe(315);
    expect(loaded.runTelemetry?.damageMitigated).toBe(42);
    expect(loaded.runTelemetry?.bossesDefeated).toBe(1);

    const lobby: LobbyState = {
      roomCode: 'XYZ123',
      hostPeerId: 'host',
      hostControllerId: 'c1',
      scenarioId: 'scn_test',
      scenarioName: 'Test World',
      phase: 'playing',
      players: [],
      heroClaims: {},
    };
    expect(resetLobbyToWaiting(lobby).phase).toBe('lobby');

    const results = buildCampaignResultsPayload({
      scenario: {
        meta: { id: 'scn_test', name: 'Test World', author: 'A', version: '1.0', summary: '' },
        worldMarkdown: '',
        characters: [],
        enemies: [],
        chests: [],
      },
      maps: [],
      enemiesCatalog: [],
      heroes: [hero],
      telemetry,
      resolvedEventIds: [],
      defeatedPlacementIds: [],
      openedChestIds: ['c1'],
      isMultiplayer: false,
      trigger: { title: 'Cleared!' },
    });
    const packet = buildCampaignCompletedBroadcast(results);
    expect(packet.type).toBe('CampaignCompleted');
    if (packet.type === 'CampaignCompleted') {
      expect(packet.results.title).toBe('Cleared!');
    }
  });
});
