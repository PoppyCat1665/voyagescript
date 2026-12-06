import { describe, expect, it } from 'vitest';
import type {
  ActiveNpcDialogueSession,
  AwardedItem,
  CombatantState,
  DialogueTree,
  EffectBlock,
  NpcDefinition,
  NpcRuntimeState,
  Scenario,
  VariableState,
} from '../../types/scenario';
import { blocksToScript, scriptToBlocks } from '../scriptCodec';
import { executeEffectBlocks } from '../scriptRunner';
import { importScenarioZip, scenarioToZipBlob } from '../scenarioIO';
import {
  applyNpcScriptActions,
  canControllerOperateDialogue,
  evaluateDialogueChoiceAvailability,
  getVisibleDialogueForController,
  initializeNpcStates,
  resolveEffectiveNpcState,
  stepDialogueGraph,
  type WorldEvaluationContext,
} from '../npcDialogueEngine';

function makeHero(id = 'hero_1', controllerId = 'ctrl_1', overrides: Partial<CombatantState> = {}): CombatantState {
  return {
    instanceId: id,
    sourceId: 'char_knight',
    kind: 'character',
    name: 'Alden',
    level: 3,
    maxHp: 35,
    currentHp: 35,
    maxSp: 100,
    currentSp: 60,
    shield: 0,
    ac: 14,
    initiative: 12,
    buffs: [],
    skills: [],
    localVars: {},
    controllerId,
    ...overrides,
  };
}

function makeScenario(): Scenario {
  const dlgIntro: DialogueTree = {
    id: 'dlg_intro',
    name: 'Elder Intro',
    entryNodeId: 'n_line1',
    nodes: [
      {
        id: 'n_line1',
        kind: 'line',
        x: 40,
        y: 80,
        speakerName: 'Elder Mira',
        text: 'The crypt gate awaits.',
        voiceSfxId: 'sfx_blip_low',
        nextNodeId: 'n_choice',
      },
      {
        id: 'n_choice',
        kind: 'choice',
        x: 320,
        y: 80,
        promptText: 'What will you ask?',
        choices: [
          {
            id: 'c_secret',
            label: 'Show the Guild Seal',
            requiredItemId: 'Guild Seal',
            lockMode: 'disable',
            lockedReason: 'Needs Guild Seal',
            nextNodeId: 'n_cond',
          },
          {
            id: 'c_sp',
            label: 'Channel Inner Focus (SP >= 80)',
            conditionFormula: 'SP >= 80',
            lockMode: 'hide',
            nextNodeId: 'n_action',
          },
          {
            id: 'c_leave',
            label: 'Farewell',
            nextNodeId: null,
          },
        ],
      },
      {
        id: 'n_cond',
        kind: 'condition',
        x: 620,
        y: 40,
        conditionFormula: 'Quest["stage"] >= 2',
        trueNodeId: 'n_action',
        falseNodeId: 'n_early',
      },
      {
        id: 'n_early',
        kind: 'line',
        x: 920,
        y: 180,
        speakerName: 'Elder Mira',
        text: 'Return once Quest stage reaches 2!',
        nextNodeId: null,
      },
      {
        id: 'n_action',
        kind: 'action',
        x: 920,
        y: 40,
        effects: [
          { id: 'e1', type: 'item_mod', op: 'give', itemName: 'Sunblade Scroll', quantity: 1 },
          { id: 'e2', type: 'gold_mod', op: 'give', amount: 50 },
          { id: 'e3', type: 'var_mod', varScope: 'global', varName: 'QuestStage', op: 'set', amount: 3, targetScope: 'self' },
          { id: 'e4', type: 'move_npc', npcId: 'npc_mira', mapId: 'map_sanctum', x: 5, y: 4 },
          { id: 'e5', type: 'set_npc_dialogue', npcId: 'npc_mira', dialogueId: 'dlg_post' },
          { id: 'e6', type: 'set_npc_visibility', npcId: 'npc_mira', visible: true, particleEmitterId: 'preset_healing_sparkles' },
        ],
        setNpcFlag: { npcId: 'npc_mira', flag: 'bestowed_relic', value: true },
        unlockDoorId: 'plc_crypt_door',
        nextNodeId: 'n_after',
      },
      {
        id: 'n_after',
        kind: 'line',
        x: 1200,
        y: 40,
        speakerName: 'Elder Mira',
        text: 'Take this scroll and meet me in the Sanctum!',
        nextNodeId: null,
      },
    ],
  };

  const dlgPost: DialogueTree = {
    id: 'dlg_post',
    name: 'Sanctum Dialogue',
    entryNodeId: 'p_1',
    nodes: [
      {
        id: 'p_1',
        kind: 'line',
        x: 40,
        y: 80,
        speakerName: 'Elder Mira',
        text: 'We meet again in the Sanctum.',
        nextNodeId: null,
      },
    ],
  };

  const npc: NpcDefinition = {
    id: 'npc_mira',
    name: 'Elder Mira',
    title: 'Keeper',
    proximityRadius: 2.5,
    defaultMapId: 'map_town',
    defaultX: 3,
    defaultY: 3,
    defaultVisible: true,
    defaultDialogueId: 'dlg_intro',
    indicator: 'auto',
    overrideRules: [
      {
        id: 'r_boss',
        label: 'Boss Defeated',
        enabled: true,
        requiredDefeatedPlacementId: 'plc_boss_warden',
        setDialogueId: 'dlg_post',
        setMapId: 'map_sanctum',
        setX: 7,
        setY: 2,
        setIndicator: 'quest_turnin',
      },
      {
        id: 'r_var',
        label: 'High Doom Hides',
        enabled: true,
        conditionFormula: 'Doom >= 5',
        setVisible: false,
      },
    ],
  };

  return {
    meta: { id: 'scn_npc_test', name: 'NPC Test Scenario', author: 'Test', version: '1.0.0', summary: '' },
    worldMarkdown: '# World',
    characters: [],
    enemies: [],
    chests: [],
    maps: [
      { id: 'map_town', name: 'Town', width: 10, height: 10, tiles: Array(100).fill('stone'), placements: [] },
      { id: 'map_sanctum', name: 'Sanctum', width: 10, height: 10, tiles: Array(100).fill('stone'), placements: [] },
    ],
    npcs: [npc],
    dialogues: { dlg_intro: dlgIntro, dlg_post: dlgPost },
  };
}

describe('NPC & Branching Dialogue System', () => {
  it('round-trips move_npc, set_npc_dialogue, and set_npc_visibility through scriptCodec & scriptRunner', () => {
    const blocks: EffectBlock[] = [
      { id: 'b1', type: 'move_npc', npcId: 'npc_mira', mapId: 'map_sanctum', x: 6, y: 4 },
      { id: 'b2', type: 'move_npc', npcId: 'npc_guard', x: 2, y: 7 },
      { id: 'b3', type: 'set_npc_dialogue', npcId: 'npc_mira', dialogueId: 'dlg_post', entryNodeId: 'p_1' },
      { id: 'b4', type: 'set_npc_visibility', npcId: 'npc_mira', visible: false, particleEmitterId: 'preset_smoke' },
    ];

    const script = blocksToScript(blocks);
    expect(script).toContain('move_npc("npc_mira", "map_sanctum", 6, 4)');
    expect(script).toContain('move_npc("npc_guard", 2, 7)');
    expect(script).toContain('set_npc_dialogue("npc_mira", "dlg_post", "p_1")');
    expect(script).toContain('set_npc_visibility("npc_mira", false, "preset_smoke")');

    const parsed = scriptToBlocks(script);
    expect(parsed.errors).toEqual([]);
    expect(parsed.blocks).toHaveLength(4);
    expect(parsed.blocks[0]).toMatchObject({ type: 'move_npc', npcId: 'npc_mira', mapId: 'map_sanctum', x: 6, y: 4 });
    expect(parsed.blocks[1]).toMatchObject({ type: 'move_npc', npcId: 'npc_guard', x: 2, y: 7 });
    expect(parsed.blocks[2]).toMatchObject({ type: 'set_npc_dialogue', npcId: 'npc_mira', dialogueId: 'dlg_post', entryNodeId: 'p_1' });
    expect(parsed.blocks[3]).toMatchObject({ type: 'set_npc_visibility', npcId: 'npc_mira', visible: false, particleEmitterId: 'preset_smoke' });

    const hero = makeHero();
    const res = executeEffectBlocks(parsed.blocks, hero.instanceId, undefined, [hero]);
    expect(res.npcActions).toHaveLength(4);
    expect(res.npcActions?.[0]).toEqual({ kind: 'move_npc', npcId: 'npc_mira', mapId: 'map_sanctum', x: 6, y: 4 });
    expect(res.npcActions?.[2]).toEqual({ kind: 'set_npc_dialogue', npcId: 'npc_mira', dialogueId: 'dlg_post', entryNodeId: 'p_1' });
    expect(res.npcActions?.[3]).toEqual({ kind: 'set_npc_visibility', npcId: 'npc_mira', visible: false, particleEmitterId: 'preset_smoke' });
  });

  it('persists npcs and dialogues across .vss ZIP export and import', async () => {
    const scenario = makeScenario();
    const blob = await scenarioToZipBlob(scenario);
    const buf = await blob.arrayBuffer();
    const imported = await importScenarioZip(buf);

    expect(imported.npcs).toHaveLength(1);
    expect(imported.npcs?.[0].id).toBe('npc_mira');
    expect(imported.npcs?.[0].overrideRules).toHaveLength(2);
    expect(Object.keys(imported.dialogues ?? {})).toEqual(['dlg_intro', 'dlg_post']);
    expect(imported.dialogues?.dlg_intro.nodes).toHaveLength(6);
  });

  it('evaluates world-state override rules, .vsp restore state, and script overrides cleanly', () => {
    const scenario = makeScenario();
    const npc = scenario.npcs![0];

    const savedStates: Record<string, NpcRuntimeState> = {
      npc_mira: {
        npcId: 'npc_mira',
        mapId: 'map_town',
        x: 4,
        y: 5,
        visible: true,
        activeDialogueId: 'dlg_intro',
        talkedTo: true,
        flags: { greeted: true },
      },
    };
    const initialized = initializeNpcStates(scenario, savedStates);
    expect(initialized.npc_mira.x).toBe(4);
    expect(initialized.npc_mira.talkedTo).toBe(true);
    expect(initialized.npc_mira.flags.greeted).toBe(true);

    // Base state without boss defeat
    const baseCtx: WorldEvaluationContext = {
      globalVars: { Doom: { mode: 'single', value: 1, dict: {} } },
      defeatedPlacementIds: [],
      resolvedEventIds: [],
      inventory: [],
      actor: makeHero(),
      npcStates: initialized,
    };
    const beforeBoss = resolveEffectiveNpcState(npc, initialized.npc_mira, baseCtx);
    expect(beforeBoss.activeDialogueId).toBe('dlg_intro');
    expect(beforeBoss.mapId).toBe('map_town');
    expect(beforeBoss.indicator).toBe('chat');

    // Boss defeated -> override rule switches dialogue, location, and '?' indicator
    const afterBossCtx: WorldEvaluationContext = {
      ...baseCtx,
      defeatedPlacementIds: ['plc_boss_warden'],
    };
    const afterBoss = resolveEffectiveNpcState(npc, initialized.npc_mira, afterBossCtx);
    expect(afterBoss.activeDialogueId).toBe('dlg_post');
    expect(afterBoss.mapId).toBe('map_sanctum');
    expect(afterBoss.x).toBe(7);
    expect(afterBoss.y).toBe(2);
    expect(afterBoss.indicator).toBe('quest_turnin');

    // Doom >= 5 -> second rule hides NPC
    const doomCtx: WorldEvaluationContext = {
      ...afterBossCtx,
      globalVars: { Doom: { mode: 'single', value: 6, dict: {} } },
    };
    expect(resolveEffectiveNpcState(npc, initialized.npc_mira, doomCtx).visible).toBe(false);
  });

  it('traverses Dialogue Line -> Choice -> Condition -> Action executing scripts and combat trigger', () => {
    const scenario = makeScenario();
    const hero = makeHero('hero_1', 'ctrl_1', { currentSp: 60 });
    const runtimeStates = initializeNpcStates(scenario);
    const sealItem: AwardedItem = {
      item: {
        id: 'it_seal',
        name: 'Guild Seal',
        type: 'quest',
        rarity: 'rare',
        description: 'Royal seal',
        quantityMin: 1,
        quantityMax: 1,
        dropChance: 100,
      },
      quantity: 1,
    };
    const globalVars: Record<string, VariableState> = {
      Quest: { mode: 'dict', value: 0, dict: { stage: 2 } },
    };
    const evalCtx: WorldEvaluationContext = {
      globalVars,
      defeatedPlacementIds: [],
      resolvedEventIds: [],
      inventory: [sealItem],
      actor: hero,
      npcStates: runtimeStates,
    };

    const session: ActiveNpcDialogueSession = {
      sessionId: 'sess_1',
      npcId: 'npc_mira',
      dialogueId: 'dlg_intro',
      currentNodeId: 'n_line1',
      initiatorControllerId: 'ctrl_1',
      initiatorHeroId: hero.instanceId,
      initiatorHeroName: hero.name,
      mapId: 'map_town',
      npcX: 3,
      npcY: 3,
      proximityRadius: 2.5,
      startedAt: 1000,
      updatedAt: 1000,
    };

    const tree = scenario.dialogues!.dlg_intro;
    // Step 1: advance from line1 to choice node
    const s1 = stepDialogueGraph({
      scenario,
      tree,
      startNodeId: tree.nodes[0].nextNodeId,
      session,
      npcStates: runtimeStates,
      evalCtx,
      combatants: [hero],
    });
    expect(s1.ended).toBe(false);
    expect(s1.node?.id).toBe('n_choice');

    // Verify choice availability gating (c_sp hidden at 60 SP, c_secret unlocked with seal)
    const choices = s1.node!.choices!;
    expect(evaluateDialogueChoiceAvailability(choices[0], evalCtx)).toMatchObject({ visible: true, locked: false });
    expect(evaluateDialogueChoiceAvailability(choices[1], evalCtx)).toMatchObject({ visible: false, locked: true });

    // Choose c_secret -> Condition (Quest["stage"] >= 2 TRUE) -> Action -> Line n_after
    const s2 = stepDialogueGraph({
      scenario,
      tree,
      startNodeId: choices[0].nextNodeId,
      session: s1.session!,
      npcStates: s1.npcStates,
      evalCtx,
      combatants: [hero],
    });
    expect(s2.ended).toBe(false);
    expect(s2.node?.id).toBe('n_after');
    expect(s2.goldDelta).toBe(50);
    expect(s2.updatedInventory.some((e) => e.item.name === 'Sunblade Scroll')).toBe(true);
    expect(s2.updatedGlobalVars.QuestStage?.value).toBe(3);
    expect(s2.unlockedDoorIds).toContain('plc_crypt_door');
    expect(s2.npcStates.npc_mira.mapId).toBe('map_sanctum');
    expect(s2.npcStates.npc_mira.activeDialogueId).toBe('dlg_post');
    expect(s2.npcStates.npc_mira.flags.bestowed_relic).toBe(true);
    expect(s2.particleBursts).toEqual([
      { npcId: 'npc_mira', mapId: 'map_sanctum', x: 5, y: 4, emitterId: 'preset_healing_sparkles' },
    ]);

    // Check script action node triggering combat directly ends dialogue cleanly
    const combatTree: DialogueTree = {
      id: 'dlg_ambush',
      name: 'Trap Talk',
      entryNodeId: 'a_node',
      nodes: [
        {
          id: 'a_node',
          kind: 'action',
          x: 0,
          y: 0,
          triggerEnemyIds: ['en_goblin'],
          combatReason: 'Betrayed in dialogue!',
          nextNodeId: null,
        },
      ],
    };
    const sCombat = stepDialogueGraph({
      scenario,
      tree: combatTree,
      startNodeId: 'a_node',
      session,
      npcStates: runtimeStates,
      evalCtx,
      combatants: [hero],
    });
    expect(sCombat.ended).toBe(true);
    expect(sCombat.triggerEnemyIds).toEqual(['en_goblin']);
    expect(sCombat.combatReason).toBe('Betrayed in dialogue!');
  });

  it('enforces P2P proximity join/leave and initiator-only dialogue control', () => {
    const scenario = makeScenario();
    const npcStates = initializeNpcStates(scenario);
    const evalCtx: WorldEvaluationContext = {
      globalVars: {},
      defeatedPlacementIds: [],
      resolvedEventIds: [],
      inventory: [],
      npcStates,
    };
    const session: ActiveNpcDialogueSession = {
      sessionId: 'sess_p2p',
      npcId: 'npc_mira',
      dialogueId: 'dlg_intro',
      currentNodeId: 'n_line1',
      initiatorControllerId: 'ctrl_p1',
      initiatorHeroId: 'hero_p1',
      initiatorHeroName: 'Lyra',
      mapId: 'map_town',
      npcX: 3,
      npcY: 3,
      proximityRadius: 2.5,
      startedAt: 1000,
      updatedAt: 1000,
    };
    const activeDialogues = { [session.sessionId]: session };

    // Initiator control check
    expect(canControllerOperateDialogue(session, 'ctrl_p1')).toBe(true);
    expect(canControllerOperateDialogue(session, 'ctrl_p2')).toBe(false);

    // Distant peer cannot see private conversation
    const farView = getVisibleDialogueForController({
      activeDialogues,
      npcStates,
      npcs: scenario.npcs!,
      localControllerId: 'ctrl_p2',
      localHeroPos: { mapId: 'map_town', x: 9, y: 9 },
      evalCtx,
    });
    expect(farView).toBeNull();

    // Peer walks within proximityRadius -> dynamically sees read-only spectator overlay
    const nearView = getVisibleDialogueForController({
      activeDialogues,
      npcStates,
      npcs: scenario.npcs!,
      localControllerId: 'ctrl_p2',
      localHeroPos: { mapId: 'map_town', x: 4, y: 4 },
      evalCtx,
    });
    expect(nearView).not.toBeNull();
    expect(nearView?.isInitiator).toBe(false);
    expect(nearView?.canControl).toBe(false);
    expect(nearView?.spectatorLabel).toBe('Lyra is speaking...');

    // Peer walks onto a different map -> leaves dialogue dynamically
    const otherMapView = getVisibleDialogueForController({
      activeDialogues,
      npcStates,
      npcs: scenario.npcs!,
      localControllerId: 'ctrl_p2',
      localHeroPos: { mapId: 'map_sanctum', x: 3, y: 3 },
      evalCtx,
    });
    expect(otherMapView).toBeNull();

    // Script visibility + move helper check
    const batch = applyNpcScriptActions(
      npcStates,
      [{ kind: 'move_npc', npcId: 'npc_mira', x: 8, y: 8 }],
      scenario
    );
    expect(batch.npcStates.npc_mira.x).toBe(8);
  });
});
