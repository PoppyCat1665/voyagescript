/**
 * Portal 5: The Graveyard — Ashen Hollow (`tcs_p5_graveyard`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, PX } from './core';
import { HUB_ID, PORTAL_META, type PortalContent } from './contract';
import { linearTree, npc } from './dlg';
import { SCR_LAST_RITES } from './hero';
import { ITEMS } from './items';
import { chest, enemy, MapBuilder, P, seq, skill, stack } from './lib';
import { T } from './tiles';

const META = PORTAL_META[5];

// ---------------------------------------------------------------------------
// Enemies (Wing 5: encounter total HP ~122, miniboss ~158, boss ~245)
// ---------------------------------------------------------------------------

const EN_REVENANT = enemy({
  id: 'en_p5_revenant',
  name: 'Ashen Revenant',
  kind: 'standard',
  wing: 5,
  hp: 62,
  description: 'A charred sentinel risen from the outer crypts, bound by threshold ash.',
  loot: [stack(ITEMS.trP5Obol, [1, 2], 80)],
  onDefeat: `
    var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", target)
    log("The Ashen Revenant's dying wail inflicts Sorrow (-3 SP/turn for 3 turns)!")
  `,
  skills: [
    skill({
      id: 'sk_p5_rev_cleave',
      name: 'Grave Cleave',
      description: '2 coins. Heads: 5 dmg + Bleed (2 dmg, 2 turns). Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(5, target)
            var_apply(\"local\", \"Bleed\", { dmg: 2, count: 2 }, \"add\", target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p5_rev_chill',
      name: 'Crypt Chill',
      description: 'Deals 6 dmg and drains 6 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.spirits, mode: 'impact' },
      script: `
        dmg(6, target)
        heal_sp(-6, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p5_rev_ember',
      name: 'Ashen Brand',
      description: 'Deals 7 dmg + Burn (2 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(7, target)
        var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p5_rev_guard',
      name: 'Bone Ward',
      description: 'Gains 8 Shield and restores 5 HP.',
      target: 'self',
      script: `
        shield(8, self)
        heal(5, self)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

const EN_HOUND = enemy({
  id: 'en_p5_hound',
  name: 'Cinder Hound',
  kind: 'standard',
  wing: 5,
  hp: 60,
  description: 'A gaunt, ember-eyed beast that stalks the cobblestone paths.',
  loot: [stack(ITEMS.trP5Fang, [1, 2], 75)],
  skills: [
    skill({
      id: 'sk_p5_hound_bite',
      name: 'Searing Bite',
      description: '2 coins. Heads: 5 dmg + Burn (2 dmg, 2 turns). Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(5, target)
            var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p5_hound_howl',
      name: 'Hollow Howl',
      description: 'Deals 5 dmg and drains 7 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.spirits, mode: 'impact' },
      script: `
        dmg(5, target)
        heal_sp(-7, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p5_hound_maul',
      name: 'Rending Pounce',
      description: 'Deals 8 dmg + Bleed (2 dmg, 2 turns).',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        dmg(8, target)
        var_apply(\"local\", \"Bleed\", { dmg: 2, count: 2 }, \"add\", target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p5_hound_ash',
      name: 'Cinder Shroud',
      description: 'Gains 7 Shield and +2 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(7, self)
        buff("atk", 2, 2, self)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

const EN_MINIBOSS = enemy({
  id: 'en_p5_miniboss',
  name: 'The Pale Sexton',
  kind: 'miniboss',
  wing: 5,
  hp: 168,
  startSp: 10,
  description: 'Keeper of the inner iron gate, swinging a heavy spade and a cinder lantern.',
  loot: [stack(ITEMS.nerveTonic, 1, 100), stack(ITEMS.trP5Lantern, 1, 100)],
  skills: [
    skill({
      id: 'sk_p5_mb_spade',
      name: 'Iron Spade',
      description: '2 coins. Heads: 10–12 dmg. Tails: 4 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 9, target)
          if_tails:
            dmg(4, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p5_mb_bell',
      name: 'Toll the Knell',
      description: 'Deals 14 dmg, drains 8 SP, and inflicts Bleed (3, 2) + Sorrow (3 SP/T, 3T).',
      attackType: 'ranged',
      particle: { emitterId: PX.spirits, mode: 'impact' },
      script: `
        dmg(14, target)
        heal_sp(-8, target)
        var_apply("local", "Bleed", { dmg: 3, count: 2 }, "add", target)
        var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p5_mb_cinder',
      name: 'Cinder Lantern',
      description: 'Deals 12 dmg + Burn (3 dmg, 2 turns) and Rupture (3 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(12, target)
        var_apply("local", "Burn", { dmg: 3, count: 2 }, "add", target)
        var_apply("local", "Rupture", { dmg: 3, count: 2 }, "add", target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p5_mb_shroud',
      name: 'Ashen Shroud',
      description: 'Gains 16 Shield, +2 ATK for 2 turns, and +6 SP.',
      target: 'self',
      script: `
        shield(16, self)
        buff("atk", 2, 2, self)
        heal_sp(6, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p5_mb_reckoning',
      name: 'Grave Reckoning',
      description: '2 coins. Heads: 12 dmg and -5 SP. Tails: 5 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(12, target)
            heal_sp(-5, target)
          if_tails:
            dmg(5, target)
        play_sound("sfx_hit")
      `,
    }),
  ],
});

const EN_BOSS = enemy({
  id: 'en_p5_boss',
  name: 'The Ash Sovereign',
  kind: 'boss',
  wing: 5,
  hp: 235,
  startSp: 15,
  description: 'The crowned anomaly at the heart of Ashen Hollow, wreathed in funerary embers.',
  loot: [stack(ITEMS.hollowKey, 1, 100), stack(ITEMS.traumaKit, 1, 100), stack(ITEMS.trP5Seal, 1, 100)],
  onCombatEnd: `
    set_var("global", "Wing", 5)
    complete_campaign("Ashen Hollow Sealed!", "All five Threshold breaches have been contained. Threshold Containment Services promotes you to Senior Field Agent.", "sfx_victory")
  `,
  skills: [
    skill({
      id: 'sk_p5_boss_scythe',
      name: 'Ashen Scythe',
      description: '2 coins. Heads: 12–14 dmg. Tails: 5 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 11, target)
          if_tails:
            dmg(5, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p5_boss_funeral',
      name: 'Funeral Pyre',
      description: 'Deals 16 dmg + Burn (4 dmg, 2 turns) and drains 6 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(16, target)
        var_apply("local", "Burn", { dmg: 4, count: 2 }, "add", target)
        heal_sp(-6, target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p5_boss_wail',
      name: "Sovereign's Dirge",
      description: 'Deals 12 dmg, drains 10 SP, and inflicts Sinking (3, 2) + Sorrow (3 SP/T, 3T).',
      attackType: 'ranged',
      particle: { emitterId: PX.spirits, mode: 'impact' },
      script: `
        dmg(12, target)
        heal_sp(-10, target)
        var_apply("local", "Sinking", { dmg: 3, count: 2 }, "add", target)
        var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p5_boss_crown',
      name: 'Crown of Cinders',
      description: 'Gains 16 Shield, +2 ATK for 2 turns, and +8 SP.',
      target: 'self',
      script: `
        shield(16, self)
        buff("atk", 2, 2, self)
        heal_sp(8, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p5_boss_maim',
      name: 'Rending Sepulcher',
      description: 'Deals 15 dmg + Bleed (4 dmg, 2 turns) and Rupture (3 dmg, 2 turns).',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        dmg(15, target)
        var_apply(\"local\", \"Bleed\", { dmg: 4, count: 2 }, \"add\", target)
        var_apply(\"local\", \"Rupture\", { dmg: 3, count: 2 }, \"add\", target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p5_boss_drain',
      name: 'Soul Harvest',
      description: 'Deals 14 dmg, restores 12 HP to self, and drains 6 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.spirits, mode: 'impact' },
      script: `
        dmg(14, target)
        heal(12, self)
        heal_sp(-6, target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p5_boss_judgment',
      name: 'Final Breach',
      description: '3 coins. Heads: 9 dmg. Tails: 3 dmg.',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        flip_coins(3, "${COIN}"):
          if_heads:
            dmg(9, target)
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
    id: 'ch_p5_crypt_locker',
    name: 'Caretaker Iron Box',
    description: 'An old cemetery lockbox tucked beside the headstones.',
    gold: [35, 50],
    items: [stack(ITEMS.firstAid, 1), stack(ITEMS.saltPacket, 1)],
  }),
  chest({
    id: 'ch_p5_scroll',
    name: 'Sunken Reliquary',
    description: 'Contains a sealed TCS containment rite and restorative tonic.',
    gold: [45, 60],
    items: [stack(SCR_LAST_RITES, 1), stack(ITEMS.nerveTonic, 1)],
  }),
  chest({
    id: 'ch_p5_supply',
    name: 'Sanctum Field Pack',
    description: 'Emergency trauma supplies left by an earlier expedition.',
    gold: [40, 55],
    items: [stack(ITEMS.traumaKit, 1), stack(ITEMS.calmingTea, 1)],
  }),
  chest({
    id: 'ch_p5_boss',
    name: 'Sovereign Containment Vault',
    description: 'The final sealed cache behind The Ash Sovereign.',
    gold: [80, 110],
    items: [stack(ITEMS.traumaKit, 1), stack(ITEMS.flareCanister, 2)],
  }),
];

// ---------------------------------------------------------------------------
// NPCs & Dialogues
// ---------------------------------------------------------------------------

const DIALOGUES: DialogueTree[] = [
  linearTree('dlg_p5_chaplain_in', 'Archivist-Chaplain Ward (Ashen Hollow)', 'Archivist-Chaplain Ward', 'TCS Liturgical Division', [
    'Easy, Agent. Keep your lantern low—the ash here remembers every breach we have ever closed.',
    'The Pale Sexton guards the iron gate to the Sanctum. Defeat him to break the seal on the final door.',
    'Beyond lies The Ash Sovereign. Bring Salt Packets for its Bleed and Burn, and may your coins land Heads.',
  ]),
];

const NPCS: NpcDefinition[] = [
  npc({
    id: 'npc_p5_chaplain',
    name: 'Archivist-Chaplain Ward',
    title: 'TCS Liturgical Division',
    mapId: META.mapId,
    x: 14,
    y: 18,
    dialogueId: 'dlg_p5_chaplain_in',
    icon: '🕯️',
    color: '#c4b5fd',
    voice: 'sfx_blip_low',
  }),
];

// ---------------------------------------------------------------------------
// Map (80 x 44) — Processional Cemetery Avenue & Flanking Crypts
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 80, 44, T.grv_wall, BGM.dungeon);

  // Zone 1: West Iron Gatehouse
  m.fill({ x: 2, y: 18, w: 8, h: 9 }, T.grv_grass);
  m.fill({ x: 2, y: 21, w: 8, h: 3 }, T.grv_path);
  // Zone 2: Outer Graveyard Courtyard
  m.fill({ x: 12, y: 16, w: 13, h: 13 }, T.grv_grass);
  m.fill({ x: 15, y: 19, w: 7, h: 7 }, T.grv_dirt);
  // Zone 3: West-South Caretaker Alcove
  m.fill({ x: 12, y: 31, w: 11, h: 9 }, T.grv_grass);
  m.fill({ x: 14, y: 33, w: 7, h: 5 }, T.grv_path);
  // Zone 4: North Caretaker Crypts
  m.fill({ x: 13, y: 4, w: 15, h: 9 }, T.grv_grass);
  m.fill({ x: 16, y: 6, w: 9, h: 5 }, T.grv_dirt);
  // Zone 5: North-East Ossuary Chapel
  m.fill({ x: 31, y: 4, w: 17, h: 9 }, T.grv_path);
  m.fill({ x: 36, y: 6, w: 7, h: 5 }, T.grv_ash);
  // Zone 6: Central Funerary Plaza
  m.fill({ x: 33, y: 17, w: 14, h: 10 }, T.grv_path);
  m.fill({ x: 37, y: 20, w: 6, h: 4 }, T.grv_ash);
  // Zone 7: South Sunken Mausoleum
  m.fill({ x: 26, y: 31, w: 17, h: 9 }, T.grv_dirt);
  m.fill({ x: 29, y: 33, w: 11, h: 5 }, T.grv_grass);
  // Zone 8: South-East Ash Ridge
  m.fill({ x: 46, y: 31, w: 14, h: 9 }, T.grv_dirt);
  m.fill({ x: 49, y: 33, w: 8, h: 5 }, T.grv_ash);
  // Zone 9: Ashen Vestibule (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 56, y: 16, w: 11, h: 12 }, T.grv_grass);
  m.fill({ x: 58, y: 19, w: 7, h: 6 }, T.grv_ash);
  // Zone 10: Ashen Sanctum (gated by 1-tile door at x=67, y=22)
  m.fill({ x: 68, y: 15, w: 10, h: 14 }, T.grv_dirt);
  m.fill({ x: 70, y: 18, w: 6, h: 8 }, T.grv_ash);
  m.fill({ x: 67, y: 15, w: 1, h: 14 }, T.grv_wall);
  m.set(67, 22, T.grv_path);

  // Corridors (2-tile wide)
  m.corridor(9, 21, 12, 21, T.grv_path, 2); // Z1 -> Z2
  m.corridor(17, 28, 17, 31, T.grv_path, 2); // Z2 -> Z3
  m.corridor(17, 12, 17, 16, T.grv_path, 2); // Z2 -> Z4
  m.corridor(27, 8, 31, 8, T.grv_path, 2); // Z4 -> Z5
  m.corridor(39, 12, 39, 17, T.grv_path, 2); // Z5 -> Z6
  m.corridor(39, 26, 39, 31, T.grv_path, 2); // Z6 -> Z7
  m.corridor(42, 35, 46, 35, T.grv_path, 2); // Z7 -> Z8
  m.corridor(58, 27, 58, 31, T.grv_path, 2); // Z8 -> Z9

  // Return portal to Hub
  m.place(
    P.portal('p5_return', HUB_ID, 3, 22, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p5_lore_gate',
      7,
      19,
      'Iron Gate Inscription',
      'Ashen Hollow — Sector 5. Residual threshold energy has fused the old cemetery stones with funerary ash. Seal the Ash Sovereign to close the final breach.',
      'Read Inscription'
    )
  );
  m.place(
    P.lore(
      'p5_lore_ossuary',
      28,
      38,
      'Sexton Ledger Fragment',
      'Entry 419 — The bells tolled without wind at midnight. Only those who silence the Pale Sexton may cross into the Ash Sanctum.',
      'Read Ledger'
    )
  );
  m.place(P.deco('p5_dec_cobweb1', 'cobweb', 3, 19));
  m.place(P.deco('p5_dec_grave1', 'gravestone', 8, 25));
  m.place(P.deco('p5_dec_grave2', 'gravestone', 16, 17));
  m.place(P.deco('p5_dec_grave3', 'gravestone', 21, 17));
  m.place(P.deco('p5_dec_bones1', 'bone_pile', 14, 27));
  m.place(P.deco('p5_dec_skel1', 'skeleton', 33, 5));
  m.place(P.deco('p5_dec_cobweb2', 'cobweb', 14, 5));
  m.place(P.deco('p5_dec_obelisk1', 'obelisk', 39, 5, { particleRef: { emitterId: PX.spirits } }));
  m.place(P.deco('p5_dec_bones2', 'bone_pile', 35, 18));
  m.place(P.deco('p5_dec_skel2', 'skeleton', 41, 38));
  m.place(P.deco('p5_dec_obelisk2', 'obelisk', 57, 17, { particleRef: { emitterId: PX.spirits } }));
  m.place(P.deco('p5_dec_obelisk3', 'obelisk', 69, 16));
  m.place(P.deco('p5_dec_obelisk4', 'obelisk', 69, 27));
  m.place(P.deco('p5_dec_altar1', 'altar', 76, 27));

  // One-use recovery node
  m.place(
    P.recovery(
      'p5_rec_font',
      'altar',
      46,
      5,
      'Consecrated Basin',
      'You wash the ash from your hands in the cool basin water. (+55 HP, +20 Mana, +10 SP)',
      'heal(55, self)\nheal_mana(20, self)\nheal_sp(10, self)\nplay_sound("sfx_heal")',
      'Wash in Basin'
    )
  );

  // Chests
  m.place(P.chest('p5_pl_ch1', 'ch_p5_crypt_locker', 21, 38, 'Caretaker Iron Box'));
  m.place(P.chest('p5_pl_ch2', 'ch_p5_scroll', 27, 32, 'Sunken Reliquary'));
  m.place(P.chest('p5_pl_ch3', 'ch_p5_supply', 57, 26, 'Sanctum Field Pack'));
  m.place(P.chest('p5_pl_ch4', 'ch_p5_boss', 76, 16, 'Sovereign Containment Vault'));

  // Spawn Zones for roaming patrols (strictly outside Boss Chamber x >= 67)
  m.place(
    P.spawnZone(
      'p5_zone_patrol',
      [[EN_REVENANT.id, EN_HOUND.id], [EN_HOUND.id, EN_HOUND.id], [EN_REVENANT.id, EN_REVENANT.id], [EN_REVENANT.id, EN_HOUND.id]],
      20,
      8,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Graveyard North Crypt Patrol Zone' }
    )
  );
  m.place(
    P.spawnZone(
      'p5_zone_patrol_plaza',
      [[EN_REVENANT.id, EN_HOUND.id], [EN_REVENANT.id, EN_REVENANT.id]],
      40,
      21,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Graveyard Plaza Patrol Zone' }
    )
  );
  m.place(
    P.spawnZone(
      'p5_zone_patrol_south',
      [[EN_HOUND.id, EN_HOUND.id], [EN_REVENANT.id, EN_HOUND.id]],
      44,
      35,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Graveyard Mausoleum Patrol Zone' }
    )
  );

  // Miniboss + Door + Pre-Boss Savepoint + Final Main Boss
  m.place(
    P.guardian(META.minibossPlacementId, [EN_MINIBOSS.id], 61, 22, 'The Pale Sexton (Miniboss)', undefined, {
      enemySkillSequences: [
        seq('p5mb', ['sk_p5_mb_spade', 'sk_p5_mb_bell', 'sk_p5_mb_cinder', 'sk_p5_mb_shroud', 'sk_p5_mb_reckoning']),
      ],
    })
  );
  m.place({
    id: 'p5_door_boss',
    kind: 'door',
    refId: 'door',
    x: 67,
    y: 22,
    label: 'Sanctum Iron Gate (Defeat The Pale Sexton)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint('p5_sp_boss', 64, 17, 'Sanctum Gate Savepoint', 'Save before confronting The Ash Sovereign.'),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(META.bossPlacementId, [EN_BOSS.id], 73, 22, 'The Ash Sovereign (Final Boss)', BOSS_BGM[5], {
      particleRef: { emitterId: PX.bossAura },
      enemySkillSequences: [
        seq('p5b', [
          'sk_p5_boss_scythe',
          'sk_p5_boss_funeral',
          'sk_p5_boss_wail',
          'sk_p5_boss_crown',
          'sk_p5_boss_maim',
          'sk_p5_boss_drain',
          'sk_p5_boss_judgment',
        ]),
      ],
    })
  );

  return m.build();
}

export function buildPortal5(): PortalContent {
  return {
    wing: 5,
    map: buildMap(),
    enemies: [EN_REVENANT, EN_HOUND, EN_MINIBOSS, EN_BOSS],
    chests: CHESTS,
    npcs: NPCS,
    dialogues: DIALOGUES,
  };
}
