/**
 * Portal 1: The Basement — Sub-Level Zero (`tcs_p1_basement`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, MINIBOSS_BGM, PX } from './core';
import { HUB_ID, PORTAL_META, type PortalContent } from './contract';
import { linearTree, npc } from './dlg';
import { SCR_BREAKER } from './hero';
import { ITEMS } from './items';
import { chest, enemy, MapBuilder, P, seq, skill, stack } from './lib';
import { T } from './tiles';

const META = PORTAL_META[1];

// ---------------------------------------------------------------------------
// Enemies (Wing 1: standard HP ~32, miniboss ~42, boss ~64)
// ---------------------------------------------------------------------------

const EN_SLIME = enemy({
  id: 'en_p1_slime',
  name: 'Sump Ooze',
  kind: 'standard',
  wing: 1,
  hp: 28,
  description: 'Congealed boiler runoff animated by threshold static.',
  loot: [stack(ITEMS.tcsScrap, [1, 2], 70)],
  skills: [
    skill({
      id: 'sk_p1_ooze_slap',
      name: 'Sludge Slap',
      description: '1 coin. Heads: 5 dmg, -3 SP. Tails: 2 dmg.',
      attackType: 'melee',
      script: `
        flip_coins(1, "${COIN}"):
          if_heads:
            dmg(5, target)
            heal_sp(-3, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p1_ooze_coat',
      name: 'Damp Chill',
      description: 'Restores 4 HP and chills the target (-4 SP).',
      attackType: 'ranged',
      script: `
        heal(4, self)
        heal_sp(-4, target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_PIPE_MITE = enemy({
  id: 'en_p1_mite',
  name: 'Copper Mite',
  kind: 'standard',
  wing: 1,
  hp: 20,
  description: 'A chittering conduit parasite that arcs static on contact.',
  loot: [stack(ITEMS.tcsScrap, 1, 60)],
  skills: [
    skill({
      id: 'sk_p1_mite_bite',
      name: 'Spark Nip',
      description: '2 coins. Heads: 3 dmg. Tails: 1 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(3, target)
          if_tails:
            dmg(1, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p1_mite_screech',
      name: 'Static Screech',
      description: 'Drains 5 SP and deals 2 dmg.',
      attackType: 'ranged',
      script: `
        dmg(2, target)
        heal_sp(-5, target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_MINIBOSS = enemy({
  id: 'en_p1_miniboss',
  name: 'Surge Gremlin',
  kind: 'miniboss',
  wing: 1,
  hp: 38,
  startSp: 5,
  description: 'A high-voltage anomaly nesting in the sub-station breaker.',
  loot: [stack(ITEMS.coldBrew, 1, 100)],
  skills: [
    skill({
      id: 'sk_p1_mb_arc',
      name: 'Arc Whip',
      description: '2 coins. Heads: 4–5 dmg, -3 SP. Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d2 + 3, target)
            heal_sp(-3, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p1_mb_overload',
      name: 'Breaker Overload',
      description: 'Builds 6 Shield and +5 SP.',
      target: 'self',
      script: `
        shield(6, self)
        heal_sp(5, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p1_mb_jolt',
      name: 'Ground Fault',
      description: '7 dmg + Burn (2 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(7, target)
        var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_BOSS = enemy({
  id: 'en_p1_boss',
  name: 'The Boiler Wraith',
  kind: 'boss',
  wing: 1,
  hp: 58,
  startSp: 10,
  description: 'A towering silhouette of pressurized steam and rusted iron.',
  loot: [stack(ITEMS.breakerKey, 1, 100), stack(ITEMS.firstAid, 1, 100)],
  onCombatEnd: `
    set_var(\"global\", \"Wing\", 1)
    move_npc("npc_p1_janitor", "${HUB_ID}", 14, 23)
    set_npc_dialogue("npc_p1_janitor", "dlg_p1_janitor_hub")
  `,
  skills: [
    skill({
      id: 'sk_p1_boss_piston',
      name: 'Piston Slam',
      description: '2 coins. Heads: 5–6 dmg. Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d2 + 4, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p1_boss_steam',
      name: 'Scalding Vent',
      description: '6 dmg + Burn (2 dmg, 2 turns) and -4 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.steam, mode: 'impact' },
      script: `
        dmg(6, target)
        var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
        heal_sp(-4, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p1_boss_pressurize',
      name: 'Pressurize',
      description: 'Gains 8 Shield and +2 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(8, self)
        buff("atk", 2, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p1_boss_shriek',
      name: 'Pipe Resonance',
      description: 'Drains 7 SP and deals 4 dmg.',
      attackType: 'ranged',
      script: `
        dmg(4, target)
        heal_sp(-7, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p1_boss_purge',
      name: 'Furnace Purge',
      description: '2 coins. Heads: 6 dmg + Burn (2 dmg, 2 turns). Tails: 3 dmg.',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(6, target)
            var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

// ---------------------------------------------------------------------------
// Chests
// ---------------------------------------------------------------------------

const CHESTS: Chest[] = [
  chest({
    id: 'ch_p1_locker',
    name: 'Basement Maintenance Locker',
    description: 'Left unlocked during the evacuation.',
    gold: [12, 18],
    items: [stack(ITEMS.vendingSandwich, 1), stack(ITEMS.coldBrew, 1)],
  }),
  chest({
    id: 'ch_p1_scroll',
    name: 'Sub-Level Breaker Case',
    description: 'Contains a TCS tactical manual and emergency salt.',
    gold: [15, 22],
    items: [stack(SCR_BREAKER, 1), stack(ITEMS.saltPacket, 1)],
  }),
  chest({
    id: 'ch_p1_supply',
    name: 'Pre-Vault Supply Crate',
    description: 'Emergency rations stashed outside the boiler room.',
    gold: [14, 20],
    items: [stack(ITEMS.firstAid, 1), stack(ITEMS.calmingTea, 1)],
  }),
  chest({
    id: 'ch_p1_boss',
    name: 'Boiler Containment Cache',
    description: 'Sealed cache behind the Boiler Wraith.',
    gold: [30, 40],
    items: [stack(ITEMS.traumaKit, 1), stack(ITEMS.flareCanister, 1)],
  }),
];

// ---------------------------------------------------------------------------
// NPCs & Dialogues
// ---------------------------------------------------------------------------

const DIALOGUES: DialogueTree[] = [
  linearTree('dlg_p1_janitor_in', 'Caretaker Pete (Basement)', 'Caretaker Pete', 'TCS Facilities', [
    'Thank goodness—a real Containment Agent! The steam vents went haywire and locked me in the boiler alcove.',
    'The Surge Gremlin in the northeast sub-station holds the override to the main boiler door.',
    'Clear out the Boiler Wraith and I will meet you back upstairs in the Hub!',
  ]),
  linearTree('dlg_p1_janitor_hub', 'Caretaker Pete (Hub)', 'Caretaker Pete', 'TCS Facilities', [
    'Made it back upstairs in one piece! Thanks for clearing Sub-Level Zero, Trainee.',
    'I left a few spare fuses with Quartermaster Mags—might come in handy in Lot B-4.',
  ]),
];

const NPCS: NpcDefinition[] = [
  npc({
    id: 'npc_p1_janitor',
    name: 'Caretaker Pete',
    title: 'TCS Facilities',
    mapId: META.mapId,
    x: 12,
    y: 11,
    dialogueId: 'dlg_p1_janitor_in',
    icon: '🔧',
    color: '#fb923c',
    voice: 'sfx_blip_low',
  }),
];

// ---------------------------------------------------------------------------
// Map (44 x 30)
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 44, 30, T.bsmt_wall, BGM.normal1);

  // Room 1: Entry Alcove
  m.fill({ x: 2, y: 21, w: 7, h: 7 }, T.bsmt_floor);
  // Room 2: Maintenance Hall
  m.fill({ x: 11, y: 20, w: 10, h: 8 }, T.bsmt_floor);
  m.fill({ x: 13, y: 22, w: 6, h: 4 }, T.bsmt_grate);
  // Room 3: Boiler Room
  m.fill({ x: 10, y: 8, w: 12, h: 10 }, T.bsmt_floor);
  m.fill({ x: 14, y: 12, w: 4, h: 2 }, T.bsmt_steam);
  // Room 4: Sump Pump Annex
  m.fill({ x: 24, y: 18, w: 10, h: 9 }, T.bsmt_floor);
  m.fill({ x: 27, y: 21, w: 4, h: 3 }, T.bsmt_grate);
  // Room 5: Sub-Station Vault (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 24, y: 4, w: 9, h: 11 }, T.bsmt_floor);
  // Room 6: Boiler Wraith Chamber (gated by 1-tile door at x=33, y=9)
  m.fill({ x: 34, y: 4, w: 8, h: 11 }, T.bsmt_floor);
  m.fill({ x: 33, y: 4, w: 1, h: 11 }, T.bsmt_wall);
  m.set(33, 9, T.bsmt_grate);

  // Corridors
  m.corridor(8, 24, 11, 24, T.bsmt_floor, 2); // R1 -> R2
  m.corridor(15, 18, 15, 20, T.bsmt_floor, 2); // R2 -> R3
  m.corridor(21, 23, 24, 23, T.bsmt_floor, 2); // R2 -> R4
  m.corridor(28, 15, 28, 18, T.bsmt_floor, 2); // R4 -> R5
  m.corridor(22, 11, 24, 11, T.bsmt_floor, 2); // R3 -> R5

  // Return portal to Hub
  m.place(
    P.portal('p1_return', HUB_ID, 2, 24, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p1_lore_log',
      6,
      22,
      'Sub-Level Zero Incident Log',
      '02:14 AM — Pressure gauges spiked across all boilers. Sump runoff began moving against the drain slope. Do not approach the Boiler Wraith without clearing the sub-station surge.',
      'Read Log'
    )
  );
  m.place(P.deco('p1_dec_crate1', 'crate', 12, 26));
  m.place(P.deco('p1_dec_barrel1', 'barrel', 19, 10, { particleRef: { emitterId: PX.steam } }));
  m.place(P.deco('p1_dec_grate1', 'iron_grate', 26, 20));

  // One-use recovery node
  m.place(
    P.recovery(
      'p1_rec_valve',
      'fountain',
      11,
      15,
      'Coolant Tap',
      'You flush the tap and splash cold water over your face. (+25 HP, +10 Mana)',
      'heal(25, self)\nheal_mana(10, self)\nplay_sound("sfx_heal")',
      'Drink Coolant Water'
    )
  );

  // Chests
  m.place(P.chest('p1_pl_ch1', 'ch_p1_locker', 19, 26, 'Maintenance Locker'));
  m.place(P.chest('p1_pl_ch2', 'ch_p1_scroll', 32, 25, 'Breaker Case'));
  m.place(P.chest('p1_pl_ch3', 'ch_p1_supply', 25, 6, 'Pre-Vault Supply Crate'));
  m.place(P.chest('p1_pl_ch4', 'ch_p1_boss', 40, 6, 'Boiler Containment Cache'));

  // Patrols (no battleBgmId override so Ambush / Danger tracks play!)
  m.place(
    P.patrol('p1_pl_pat1', [EN_SLIME.id], 15, 24, 'Sump Ooze', {
      enemySkillSequences: [seq('p1p1', ['sk_p1_ooze_slap', 'sk_p1_ooze_slap', 'sk_p1_ooze_coat'])],
    })
  );
  m.place(
    P.patrol('p1_pl_pat2', [EN_PIPE_MITE.id, EN_PIPE_MITE.id], 17, 13, 'Copper Mite Pair', {
      enemySkillSequences: [
        seq('p1p2a', ['sk_p1_mite_bite', 'sk_p1_mite_screech']),
        seq('p1p2b', ['sk_p1_mite_screech', 'sk_p1_mite_bite']),
      ],
    })
  );
  m.place(
    P.patrol('p1_pl_pat3', [EN_SLIME.id, EN_PIPE_MITE.id], 29, 22, 'Sump Patrol', {
      enemySkillSequences: [
        seq('p1p3a', ['sk_p1_ooze_slap', 'sk_p1_ooze_coat']),
        seq('p1p3b', ['sk_p1_mite_bite', 'sk_p1_mite_screech']),
      ],
    })
  );

  // Miniboss + Door + Pre-Boss Savepoint + Main Boss
  m.place(
    P.guardian(META.minibossPlacementId, [EN_MINIBOSS.id], 28, 9, 'Surge Gremlin (Miniboss)', MINIBOSS_BGM[1], {
      enemySkillSequences: [seq('p1mb', ['sk_p1_mb_arc', 'sk_p1_mb_jolt', 'sk_p1_mb_overload'])],
    })
  );
  m.place({
    id: 'p1_door_boss',
    kind: 'door',
    refId: 'door',
    x: 33,
    y: 9,
    label: 'Boiler Bulkhead (Defeat Surge Gremlin)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint('p1_sp_boss', 31, 6, 'Sub-Station Savepoint', 'Save before confronting The Boiler Wraith.'),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(META.bossPlacementId, [EN_BOSS.id], 38, 9, 'The Boiler Wraith (Boss)', BOSS_BGM[1], {
      particleRef: { emitterId: PX.bossAura },
      enemySkillSequences: [
        seq('p1b', ['sk_p1_boss_piston', 'sk_p1_boss_steam', 'sk_p1_boss_pressurize', 'sk_p1_boss_shriek', 'sk_p1_boss_purge']),
      ],
    })
  );

  return m.build();
}

export function buildPortal1(): PortalContent {
  return {
    wing: 1,
    map: buildMap(),
    enemies: [EN_SLIME, EN_PIPE_MITE, EN_MINIBOSS, EN_BOSS],
    chests: CHESTS,
    npcs: NPCS,
    dialogues: DIALOGUES,
  };
}
