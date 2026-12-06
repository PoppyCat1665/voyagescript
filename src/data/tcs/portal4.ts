/**
 * Portal 4: The Deep Forest — Whispering Timber (`tcs_p4_forest`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, MINIBOSS_BGM, PX } from './core';
import { HUB_ID, PORTAL_META, type PortalContent } from './contract';
import { linearTree, npc } from './dlg';
import { SCR_SALT_CIRCLE, SCR_WHISTLE } from './hero';
import { ITEMS } from './items';
import { chest, enemy, MapBuilder, P, seq, skill, stack } from './lib';
import { T } from './tiles';

const META = PORTAL_META[4];

// ---------------------------------------------------------------------------
// Enemies (Wing 4: encounter total HP ~95, miniboss ~122, boss ~190)
// ---------------------------------------------------------------------------

const EN_STALKER = enemy({
  id: 'en_p4_stalker',
  name: 'Bramble Stalker',
  kind: 'standard',
  wing: 4,
  hp: 50,
  description: 'A knotted tangle of iron-hard briars that hunts by vibration.',
  loot: [stack(ITEMS.tcsScrap, [2, 3], 75)],
  skills: [
    skill({
      id: 'sk_p4_stalker_lash',
      name: 'Thorn Lash',
      description: '2 coins. Heads: 5 dmg + Bleed (3 dmg, 2 turns). Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(5, target)
            var_apply(\"local\", \"Bleed\", { dmg: 3, count: 2 }, \"add\", target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p4_stalker_sap',
      name: 'Sap Drain',
      description: 'Deals 8 dmg and drains 6 SP.',
      attackType: 'ranged',
      script: `
        dmg(8, target)
        heal_sp(-6, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p4_stalker_coil',
      name: 'Bramble Coil',
      description: 'Gains 8 Shield and +2 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(8, self)
        buff("atk", 2, 2, self)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

const EN_WISP = enemy({
  id: 'en_p4_wisp',
  name: 'Embercap Wisp',
  kind: 'standard',
  wing: 4,
  hp: 45,
  description: 'A drifting fungal lantern radiating feverish heat and static whispers.',
  loot: [stack(ITEMS.tcsScrap, [1, 3], 70)],
  skills: [
    skill({
      id: 'sk_p4_wisp_spores',
      name: 'Cinder Spores',
      description: '7 dmg + Burn (3 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(7, target)
        var_apply(\"local\", \"Burn\", { dmg: 3, count: 2 }, \"add\", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p4_wisp_wail',
      name: 'Hollow Whisper',
      description: 'Deals 5 dmg and drains 8 SP.',
      attackType: 'ranged',
      script: `
        dmg(5, target)
        heal_sp(-8, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p4_wisp_flare',
      name: 'Spore Burst',
      description: '2 coins. Heads: 5–6 dmg. Tails: 2 dmg + Burn (2 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.poison, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d2 + 4, target)
          if_tails:
            dmg(2, target)
            var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

const EN_MINIBOSS = enemy({
  id: 'en_p4_miniboss',
  name: 'Hollowbark Stag',
  kind: 'miniboss',
  wing: 4,
  hp: 122,
  startSp: 10,
  description: 'An ancient timber guardian whose antlers crackle with wildfire sap.',
  loot: [stack(ITEMS.nerveTonic, 1, 100), stack(ITEMS.saltPacket, 1, 100)],
  skills: [
    skill({
      id: 'sk_p4_mb_antler',
      name: 'Gnarled Antler Charge',
      description: '2 coins. Heads: 8–10 dmg + Bleed (3 dmg, 2 turns). Tails: 4 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 7, target)
            var_apply(\"local\", \"Bleed\", { dmg: 3, count: 2 }, \"add\", target)
          if_tails:
            dmg(4, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p4_mb_bellow',
      name: 'Timber Bellow',
      description: 'Deals 12 dmg and drains 9 SP.',
      attackType: 'ranged',
      script: `
        dmg(10, target)
        heal_sp(-9, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p4_mb_bark',
      name: 'Ironwood Bark',
      description: 'Gains 14 Shield and +3 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(14, self)
        buff("atk", 3, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p4_mb_cinder',
      name: 'Wildfire Sap',
      description: '14 dmg + Burn (3 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(11, target)
        var_apply(\"local\", \"Burn\", { dmg: 3, count: 2 }, \"add\", target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_BOSS = enemy({
  id: 'en_p4_boss',
  name: 'The Whispering Sovereign',
  kind: 'boss',
  wing: 4,
  hp: 175,
  startSp: 15,
  description: 'A colossal heartwood entity weaving thorny roots and smoldering canopy mist.',
  loot: [stack(ITEMS.timberKey, 1, 100), stack(ITEMS.traumaKit, 1, 100)],
  onCombatEnd: `
    set_var(\"global\", \"Wing\", 4)
    move_npc("npc_p4_ranger", "${HUB_ID}", 19, 21)
    set_npc_dialogue("npc_p4_ranger", "dlg_p4_ranger_hub")
  `,
  skills: [
    skill({
      id: 'sk_p4_boss_root',
      name: 'Root Lash',
      description: '2 coins. Heads: 9–11 dmg + Bleed (3 dmg, 2 turns). Tails: 4 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 6, target)
            var_apply(\"local\", \"Bleed\", { dmg: 3, count: 2 }, \"add\", target)
          if_tails:
            dmg(4, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p4_boss_ember',
      name: 'Heartwood Wildfire',
      description: '16 dmg + Burn (4 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(10, target)
        var_apply(\"local\", \"Burn\", { dmg: 4, count: 2 }, \"add\", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p4_boss_howl',
      name: 'Canopy Whisper',
      description: 'Deals 12 dmg and drains 12 SP.',
      attackType: 'ranged',
      script: `
        dmg(10, target)
        heal_sp(-12, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p4_boss_canopy',
      name: 'Living Canopy',
      description: 'Gains 18 Shield and +3 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(18, self)
        buff("atk", 3, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p4_boss_thorn',
      name: 'Bramble Barrage',
      description: '3 coins. Heads: 6–7 dmg + Bleed (2 dmg, 2 turns). Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(3, "${COIN}"):
          if_heads:
            dmg(1d2 + 5, target)
            var_apply(\"local\", \"Bleed\", { dmg: 2, count: 2 }, \"add\", target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p4_boss_rot',
      name: 'Deepwood Mire',
      description: '14 dmg + Burn (3 dmg, 2 turns) and -6 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.poison, mode: 'impact' },
      script: `
        dmg(11, target)
        var_apply(\"local\", \"Burn\", { dmg: 3, count: 2 }, \"add\", target)
        heal_sp(-6, target)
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
    id: 'ch_p4_pack',
    name: 'Overgrown Ranger Pack',
    description: 'Waterproof field pack tangled in moss.',
    gold: [30, 42],
    items: [stack(ITEMS.firstAid, 1), stack(ITEMS.coldBrew, 1), stack(ITEMS.saltPacket, 1)],
  }),
  chest({
    id: 'ch_p4_scroll1',
    name: 'Hollow Stump Cache',
    description: 'Contains a protective Salt Circle scroll and calming tea.',
    gold: [35, 48],
    items: [stack(SCR_SALT_CIRCLE, 1), stack(ITEMS.calmingTea, 1)],
  }),
  chest({
    id: 'ch_p4_scroll2',
    name: "Warden's Signal Box",
    description: 'Locked brass box holding a Warden Whistle scroll and Nerve Tonic.',
    gold: [40, 55],
    items: [stack(SCR_WHISTLE, 1), stack(ITEMS.nerveTonic, 1)],
  }),
  chest({
    id: 'ch_p4_boss',
    name: 'Timber Heart Reliquary',
    description: 'Sealed cache behind The Whispering Sovereign.',
    gold: [65, 85],
    items: [stack(ITEMS.traumaKit, 1), stack(ITEMS.flareCanister, 1), stack(ITEMS.saltPacket, 1)],
  }),
];

// ---------------------------------------------------------------------------
// NPCs & Dialogues
// ---------------------------------------------------------------------------

const DIALOGUES: DialogueTree[] = [
  linearTree('dlg_p4_ranger_in', 'Ranger Hollis (Deep Forest)', 'Ranger Hollis', 'TCS Forestry Liaison', [
    'Keep your boots out of the bog mud, Agent—the brambles here react to every heavy step.',
    'The Hollowbark Stag in the northeast grove holds the barrier to the Sovereign clearing.',
    'Pack salt for the Bleed and Burn, and once the Sovereign falls I will hike back to the Hub.',
  ]),
  linearTree('dlg_p4_ranger_hub', 'Ranger Hollis (Hub)', 'Ranger Hollis', 'TCS Forestry Liaison', [
    'Fresh air never smelled so good. Whispering Timber is quiet again thanks to you.',
    'Only Ashen Hollow remains—stay stocked on Trauma Kits before you step through Portal 5.',
  ]),
];

const NPCS: NpcDefinition[] = [
  npc({
    id: 'npc_p4_ranger',
    name: 'Ranger Hollis',
    title: 'TCS Forestry Liaison',
    mapId: META.mapId,
    x: 12,
    y: 10,
    dialogueId: 'dlg_p4_ranger_in',
    icon: '🌲',
    color: '#4ade80',
    voice: 'sfx_blip_low',
  }),
];

// ---------------------------------------------------------------------------
// Map (44 x 30)
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 44, 30, T.for_trees, BGM.normal4);

  // Clearing 1: Trailhead Entry
  m.fill({ x: 2, y: 21, w: 7, h: 7 }, T.for_dirt);
  // Clearing 2: Mossy Hollow
  m.fill({ x: 11, y: 20, w: 10, h: 8 }, T.for_moss);
  m.fill({ x: 14, y: 23, w: 4, h: 3 }, T.for_mud);
  // Clearing 3: Glowcap Glade
  m.fill({ x: 10, y: 8, w: 12, h: 10 }, T.for_moss);
  m.fill({ x: 13, y: 11, w: 6, h: 4 }, T.for_glow);
  // Clearing 4: Bog Crossing
  m.fill({ x: 24, y: 18, w: 10, h: 9 }, T.for_dirt);
  m.fill({ x: 27, y: 21, w: 4, h: 3 }, T.for_mud);
  // Clearing 5: Warden's Grove (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 24, y: 4, w: 9, h: 11 }, T.for_moss);
  m.fill({ x: 26, y: 7, w: 5, h: 5 }, T.for_glow);
  // Clearing 6: Sovereign's Heartwood (gated by 1-tile door at x=33, y=9)
  m.fill({ x: 34, y: 4, w: 8, h: 11 }, T.for_moss);
  m.fill({ x: 36, y: 7, w: 4, h: 5 }, T.for_glow);
  m.fill({ x: 33, y: 4, w: 1, h: 11 }, T.for_trees);
  m.set(33, 9, T.for_dirt);

  // 2-tile Corridors
  m.corridor(8, 24, 11, 24, T.for_dirt, 2); // R1 -> R2
  m.corridor(15, 18, 15, 20, T.for_dirt, 2); // R2 -> R3
  m.corridor(21, 23, 24, 23, T.for_dirt, 2); // R2 -> R4
  m.corridor(28, 15, 28, 18, T.for_dirt, 2); // R4 -> R5
  m.corridor(22, 11, 24, 11, T.for_dirt, 2); // R3 -> R5

  // Return portal to Hub
  m.place(
    P.portal('p4_return', HUB_ID, 2, 24, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p4_lore_trail',
      6,
      22,
      'Ranger Station Incident Log',
      '04:40 AM — Canopy acoustics began repeating radio transmissions word for word. Bog mud thickened overnight, and embercaps ignited along the north ridge.',
      'Read Log'
    )
  );
  m.place(
    P.lore(
      'p4_lore_ranger',
      15,
      9,
      'Whispering Timber Field Note',
      'Salt circles break the Sovereign’s briar-bleed and ember-rot. Defeat the Hollowbark Stag in the northeast grove to unseal the inner heartwood.',
      'Read Note'
    )
  );
  m.place(P.deco('p4_dec_pine1', 'tree_pine', 3, 22));
  m.place(P.deco('p4_dec_log1', 'fallen_log', 12, 26));
  m.place(P.deco('p4_dec_mush1', 'mushroom', 19, 10, { particleRef: { emitterId: PX.fireflies } }));
  m.place(P.deco('p4_dec_boulder1', 'boulder', 25, 20));
  m.place(P.deco('p4_dec_mush2', 'mushroom', 31, 13, { particleRef: { emitterId: PX.fireflies } }));
  m.place(P.deco('p4_dec_pine2', 'tree_pine', 40, 13, { particleRef: { emitterId: PX.fireflies } }));

  // One-use recovery node
  m.place(
    P.recovery(
      'p4_rec_spring',
      'fountain',
      11,
      15,
      'Moss-Filtered Spring',
      'You cup cold mineral water from the glowing moss basin. (+40 HP, +15 Mana)',
      'heal(40, self)\nheal_mana(15, self)\nplay_sound("sfx_heal")',
      'Drink Spring Water'
    )
  );

  // Chests
  m.place(P.chest('p4_pl_ch1', 'ch_p4_pack', 19, 26, 'Overgrown Ranger Pack'));
  m.place(P.chest('p4_pl_ch2', 'ch_p4_scroll1', 32, 25, 'Hollow Stump Cache'));
  m.place(P.chest('p4_pl_ch3', 'ch_p4_scroll2', 25, 6, "Warden's Signal Box"));
  m.place(P.chest('p4_pl_ch4', 'ch_p4_boss', 40, 6, 'Timber Heart Reliquary'));

  // Patrols (no battleBgmId override so Ambush / Danger tracks play!)
  m.place(
    P.patrol('p4_pl_pat1', [EN_STALKER.id, EN_WISP.id], 15, 24, 'Timberline Patrol', {
      enemySkillSequences: [
        seq('p4p1a', ['sk_p4_stalker_lash', 'sk_p4_stalker_sap', 'sk_p4_stalker_coil']),
        seq('p4p1b', ['sk_p4_wisp_spores', 'sk_p4_wisp_wail', 'sk_p4_wisp_flare']),
      ],
    })
  );
  m.place(
    P.patrol('p4_pl_pat2', [EN_WISP.id, EN_WISP.id], 17, 12, 'Embercap Pair', {
      enemySkillSequences: [
        seq('p4p2a', ['sk_p4_wisp_spores', 'sk_p4_wisp_wail', 'sk_p4_wisp_flare']),
        seq('p4p2b', ['sk_p4_wisp_wail', 'sk_p4_wisp_flare', 'sk_p4_wisp_spores']),
      ],
    })
  );
  m.place(
    P.patrol('p4_pl_pat3', [EN_STALKER.id, EN_STALKER.id], 29, 22, 'Briar Stalker Pair', {
      enemySkillSequences: [
        seq('p4p3a', ['sk_p4_stalker_lash', 'sk_p4_stalker_coil', 'sk_p4_stalker_sap']),
        seq('p4p3b', ['sk_p4_stalker_sap', 'sk_p4_stalker_lash', 'sk_p4_stalker_coil']),
      ],
    })
  );
  m.place(
    P.patrol('p4_pl_pat4', [EN_STALKER.id, EN_WISP.id], 19, 16, 'Glade Ambushers', {
      enemySkillSequences: [
        seq('p4p4a', ['sk_p4_stalker_sap', 'sk_p4_stalker_lash', 'sk_p4_stalker_coil']),
        seq('p4p4b', ['sk_p4_wisp_flare', 'sk_p4_wisp_spores', 'sk_p4_wisp_wail']),
      ],
    })
  );

  // Miniboss + Door + Pre-Boss Savepoint + Main Boss
  m.place(
    P.guardian(META.minibossPlacementId, [EN_MINIBOSS.id], 28, 9, 'Hollowbark Stag (Miniboss)', MINIBOSS_BGM[4], {
      enemySkillSequences: [
        seq('p4mb', ['sk_p4_mb_antler', 'sk_p4_mb_cinder', 'sk_p4_mb_bark', 'sk_p4_mb_bellow']),
      ],
    })
  );
  m.place({
    id: 'p4_door_boss',
    kind: 'door',
    refId: 'door',
    x: 33,
    y: 9,
    label: 'Heartwood Gate (Defeat Hollowbark Stag)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint('p4_sp_boss', 31, 6, 'Grove Savepoint', 'Save before confronting The Whispering Sovereign.'),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(META.bossPlacementId, [EN_BOSS.id], 38, 9, 'The Whispering Sovereign (Boss)', BOSS_BGM[4], {
      particleRef: { emitterId: PX.bossAura },
      enemySkillSequences: [
        seq('p4b', [
          'sk_p4_boss_root',
          'sk_p4_boss_ember',
          'sk_p4_boss_canopy',
          'sk_p4_boss_howl',
          'sk_p4_boss_thorn',
          'sk_p4_boss_rot',
        ]),
      ],
    })
  );

  return m.build();
}

export function buildPortal4(): PortalContent {
  return {
    wing: 4,
    map: buildMap(),
    enemies: [EN_STALKER, EN_WISP, EN_MINIBOSS, EN_BOSS],
    chests: CHESTS,
    npcs: NPCS,
    dialogues: DIALOGUES,
  };
}
