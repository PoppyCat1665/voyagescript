/**
 * Portal 2: The Empty Parking Lot — Lot B-4 (`tcs_p2_parking`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, PX } from './core';
import { HUB_ID, PORTAL_META, type PortalContent } from './contract';
import { linearTree, npc } from './dlg';
import { SCR_DAZZLE, SCR_WRENCH } from './hero';
import { ITEMS } from './items';
import { chest, enemy, MapBuilder, P, seq, skill, stack } from './lib';
import { T } from './tiles';

const META = PORTAL_META[2];

// ---------------------------------------------------------------------------
// Enemies (Wing 2: encounter HP ~49, miniboss ~64, boss ~100)
// ---------------------------------------------------------------------------

const EN_HOUND = enemy({
  id: 'en_p2_hound',
  name: 'Headlight Stalker',
  kind: 'standard',
  wing: 2,
  hp: 26,
  description: 'A low-slung shadow with twin halogen eyes that rattle a trainee’s poise.',
  loot: [stack(ITEMS.trP2Bulb, [1, 2], 75)],
  skills: [
    skill({
      id: 'sk_p2_hound_glare',
      name: 'High-Beam Glare',
      description: '1 coin. Heads: 6 dmg, -6 SP. Tails: 3 dmg.',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        flip_coins(1, "${COIN}"):
          if_heads:
            dmg(6, target)
            heal_sp(-6, target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p2_hound_lunge',
      name: 'Fender Lunge',
      description: '2 coins. Heads: 4 dmg. Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(4, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p2_hound_snarl',
      name: 'Oil Snarl',
      description: 'Deals 4 dmg and drains 4 SP.',
      attackType: 'ranged',
      script: `
        dmg(4, target)
        heal_sp(-4, target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_METER = enemy({
  id: 'en_p2_meter',
  name: 'Meter Wraith',
  kind: 'standard',
  wing: 2,
  hp: 23,
  description: 'A hovering parking kiosk phantom that issues blinding citations.',
  loot: [stack(ITEMS.trP2Ticket, 1, 70)],
  skills: [
    skill({
      id: 'sk_p2_meter_zap',
      name: 'Scanner Flash',
      description: 'Deals 5 dmg and drains 5 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(5, target)
        heal_sp(-5, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p2_meter_clamp',
      name: 'Wheel Clamp',
      description: '2 coins. Heads: 4 dmg. Tails: 1 dmg.',
      attackType: 'melee',
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(4, target)
          if_tails:
            dmg(1, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p2_meter_charge',
      name: 'Meter Tick',
      description: 'Gains 5 Shield and +4 SP.',
      target: 'self',
      script: `
        shield(5, self)
        heal_sp(4, self)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

const EN_MINIBOSS = enemy({
  id: 'en_p2_miniboss',
  name: 'Valet Phantasm',
  kind: 'miniboss',
  wing: 2,
  hp: 96,
  startSp: 5,
  description: 'A spectral lot attendant guarding the upper-deck toll barrier.',
  loot: [stack(ITEMS.calmingTea, 1, 100), stack(ITEMS.trP2Fob, 1, 100)],
  skills: [
    skill({
      id: 'sk_p2_mb_gate',
      name: 'Barrier Slam',
      description: '2 coins. Heads: 6–8 dmg. Tails: 3 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 5, target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p2_mb_flash',
      name: 'Strobe Toll',
      description: 'Deals 8 dmg, drains 7 SP, and inflicts Sorrow (3 SP/T, 3T).',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(8, target)
        heal_sp(-7, target)
        var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p2_mb_exhaust',
      name: 'Exhaust Cloud',
      description: '9 dmg + Burn (2 dmg, 2 turns) and -4 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.steam, mode: 'impact' },
      script: `
        dmg(9, target)
        var_apply("local", "Burn", { dmg: 2, count: 2 }, "add", target)
        heal_sp(-4, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p2_mb_slick',
      name: 'Slick Coating',
      description: 'Deals 6 dmg, gains 7 Shield and +5 SP.',
      attackType: 'ranged',
      script: `
        dmg(6, target)
        shield(7, self)
        heal_sp(5, self)
        play_sound("sfx_magic")
      `,
    }),
  ],
});

const EN_BOSS = enemy({
  id: 'en_p2_boss',
  name: 'The Phantom Sedan',
  kind: 'boss',
  wing: 2,
  hp: 108,
  startSp: 10,
  description: 'An idling black coupe with no driver, revving out of the asphalt haze.',
  loot: [stack(ITEMS.lotPass, 1, 100), stack(ITEMS.firstAid, 1, 100), stack(ITEMS.trP2Emblem, 1, 100)],
  onCombatEnd: `
    set_var("global", "Wing", 2)
    move_npc("npc_p2_attendant", "${HUB_ID}", 16, 23)
    set_npc_dialogue("npc_p2_attendant", "dlg_p2_attendant_hub")
  `,
  skills: [
    skill({
      id: 'sk_p2_boss_ram',
      name: 'Phantom Bumper',
      description: '2 coins. Heads: 5–7 dmg. Tails: 3 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 4, target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p2_boss_highbeam',
      name: 'Blinding High-Beams',
      description: '6 dmg, -6 SP, -1 ATK (2T), and inflicts Sorrow (3 SP/T, 3T).',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(6, target)
        heal_sp(-6, target)
        buff("atk", -1, 2, target)
        var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p2_boss_rev',
      name: 'Overdrive Rev',
      description: 'Deals 4 dmg, gains 8 Shield and +1 ATK for 2 turns.',
      attackType: 'melee',
      script: `
        dmg(4, target)
        shield(8, self)
        buff("atk", 1, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p2_boss_exhaust',
      name: 'Catalytic Burn',
      description: '7 dmg + Burn (2 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(7, target)
        var_apply("local", "Burn", { dmg: 2, count: 2 }, "add", target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p2_boss_drift',
      name: 'Donut Drift',
      description: '2 coins. Heads: 4–5 dmg. Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d2 + 3, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
  ],
});

// ---------------------------------------------------------------------------
// Chests
// ---------------------------------------------------------------------------

const CHESTS: Chest[] = [
  chest({
    id: 'ch_p2_glovebox',
    name: 'Abandoned Security Booth',
    description: 'Left open when the night-shift barrier jammed.',
    gold: [16, 24],
    items: [stack(ITEMS.vendingSandwich, 1), stack(ITEMS.coldBrew, 1)],
  }),
  chest({
    id: 'ch_p2_toolbox',
    name: 'Valet Mechanic Toolbox',
    description: 'Contains a heavy-duty TCS field manual and blessed salt.',
    gold: [18, 26],
    items: [stack(SCR_WRENCH, 1), stack(ITEMS.saltPacket, 1)],
  }),
  chest({
    id: 'ch_p2_trunk',
    name: 'Unmarked Sedan Trunk',
    description: 'Stashed behind the overflow curb with tactical optics.',
    gold: [20, 28],
    items: [stack(SCR_DAZZLE, 1), stack(ITEMS.calmingTea, 1)],
  }),
  chest({
    id: 'ch_p2_boss',
    name: 'Upper Deck Impound Safe',
    description: 'Sealed cache recovered behind The Phantom Sedan.',
    gold: [38, 50],
    items: [stack(ITEMS.traumaKit, 1), stack(ITEMS.nerveTonic, 1)],
  }),
];

// ---------------------------------------------------------------------------
// NPCs & Dialogues
// ---------------------------------------------------------------------------

const DIALOGUES: DialogueTree[] = [
  linearTree('dlg_p2_attendant_in', 'Parking Attendant Mira (Lot B-4)', 'Parking Attendant Mira', 'Lot B-4 Security', [
    'Thank goodness—another TCS agent! The barrier arm dropped on its own and trapped me up on the entry ramp.',
    'The Valet Phantasm at the southeast toll plaza holds the override to the upper deck.',
    'Watch your poise when those headlights flare—take down The Phantom Sedan and I will meet you back in the Hub!',
  ]),
  linearTree('dlg_p2_attendant_hub', 'Parking Attendant Mira (Hub)', 'Parking Attendant Mira', 'Lot B-4 Security', [
    'Made it out of Lot B-4 without a scratch! Thanks for towing that thing back into containment.',
    'If you are heading into Starlight Galleria next, stock up on tea—those mall acoustics are no joke.',
  ]),
];

const NPCS: NpcDefinition[] = [
  npc({
    id: 'npc_p2_attendant',
    name: 'Parking Attendant Mira',
    title: 'Lot B-4 Security',
    mapId: META.mapId,
    x: 8,
    y: 6,
    dialogueId: 'dlg_p2_attendant_in',
    icon: '🚧',
    color: '#facc15',
    voice: 'sfx_blip_high',
  }),
];

// ---------------------------------------------------------------------------
// Map (56 x 32) — Multi-lane parking deck & switchback ramps
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 56, 32, T.lot_wall, BGM.dungeon);

  // Zone 1: Top-West Entry Ramp & Booth
  m.fill({ x: 2, y: 2, w: 8, h: 7 }, T.lot_asphalt);
  m.fill({ x: 3, y: 2, w: 6, h: 1 }, T.lot_curb);
  // Zone 2: North Driving Lane
  m.fill({ x: 12, y: 2, w: 18, h: 7 }, T.lot_asphalt);
  m.fill({ x: 14, y: 3, w: 14, h: 1 }, T.lot_lines);
  m.fill({ x: 14, y: 7, w: 14, h: 1 }, T.lot_lines);
  m.fill({ x: 20, y: 4, w: 3, h: 2 }, T.lot_oil);
  // Zone 3: East Valet Switchback Ramp
  m.fill({ x: 32, y: 3, w: 10, h: 12 }, T.lot_asphalt);
  m.fill({ x: 34, y: 4, w: 6, h: 1 }, T.lot_curb);
  m.fill({ x: 34, y: 12, w: 6, h: 1 }, T.lot_lines);
  m.fill({ x: 35, y: 8, w: 3, h: 2 }, T.lot_oil);
  // Zone 4: Central Oil-Slicked Concourse
  m.fill({ x: 18, y: 14, w: 12, h: 8 }, T.lot_asphalt);
  m.fill({ x: 20, y: 15, w: 8, h: 1 }, T.lot_lines);
  m.fill({ x: 22, y: 17, w: 4, h: 2 }, T.lot_oil);
  // Zone 5: West Lower Bay & Valet Overflow
  m.fill({ x: 4, y: 15, w: 12, h: 12 }, T.lot_asphalt);
  m.fill({ x: 6, y: 17, w: 8, h: 1 }, T.lot_curb);
  m.fill({ x: 6, y: 24, w: 8, h: 1 }, T.lot_lines);
  // Zone 6: South Driving Lane
  m.fill({ x: 18, y: 24, w: 14, h: 6 }, T.lot_asphalt);
  m.fill({ x: 20, y: 25, w: 10, h: 1 }, T.lot_lines);
  m.fill({ x: 20, y: 28, w: 10, h: 1 }, T.lot_lines);
  // Zone 7: Southeast Toll Plaza (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 34, y: 20, w: 10, h: 10 }, T.lot_asphalt);
  m.fill({ x: 36, y: 28, w: 6, h: 1 }, T.lot_lines);
  // Zone 8: Upper Deck Boss Chamber (gated by 1-tile door at x=44, y=25)
  m.fill({ x: 45, y: 20, w: 9, h: 10 }, T.lot_asphalt);
  m.fill({ x: 44, y: 20, w: 1, h: 10 }, T.lot_wall);
  m.set(44, 25, T.lot_lines);

  // Corridors (2-tile)
  m.corridor(9, 5, 12, 5, T.lot_asphalt, 2); // Z1 -> Z2
  m.corridor(29, 5, 32, 5, T.lot_asphalt, 2); // Z2 -> Z3
  m.corridor(29, 13, 32, 13, T.lot_asphalt, 2); // Z3 -> Z4
  m.corridor(15, 17, 18, 17, T.lot_asphalt, 2); // Z4 -> Z5
  m.corridor(15, 25, 18, 25, T.lot_asphalt, 2); // Z5 -> Z6
  m.corridor(23, 21, 23, 24, T.lot_asphalt, 2); // Z4 -> Z6
  m.corridor(31, 25, 34, 25, T.lot_asphalt, 2); // Z6 -> Z7

  // Return portal to Hub
  m.place(
    P.portal('p2_return', HUB_ID, 3, 5, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p2_lore_ticket',
      6,
      3,
      'Lot B-4 Gate Log',
      '03:40 AM — Automated ticket dispenser printed 400 blank stubs before the sodium lamps flickered out. A black sedan with no plates has been circling the upper deck.',
      'Read Gate Log'
    )
  );
  m.place(
    P.lore(
      'p2_lore_notice',
      33,
      14,
      'Valet Dispatch Clipboard',
      'Note to night shift: oil slicks slow your footing, and headlight flashes rattle your SP. Ambush patrols from behind whenever possible.',
      'Read Clipboard'
    )
  );
  m.place(P.deco('p2_dec_crate1', 'crate', 13, 3));
  m.place(P.deco('p2_dec_barrel1', 'barrel', 20, 15, { particleRef: { emitterId: PX.steam } }));
  m.place(P.deco('p2_dec_sign1', 'signpost', 6, 22));

  // One-use recovery node
  m.place(
    P.recovery(
      'p2_rec_cooler',
      'fountain',
      40,
      4,
      'Emergency Water Cooler',
      'You crack open a chilled jug from the attendant’s cooler. (+30 HP, +12 Mana)',
      'heal(30, self)\nheal_mana(12, self)\nplay_sound("sfx_heal")',
      'Drink Water'
    )
  );

  // Chests
  m.place(P.chest('p2_pl_ch1', 'ch_p2_glovebox', 28, 7, 'Security Booth'));
  m.place(P.chest('p2_pl_ch2', 'ch_p2_toolbox', 19, 20, 'Valet Toolbox'));
  m.place(P.chest('p2_pl_ch3', 'ch_p2_trunk', 6, 25, 'Unmarked Sedan Trunk'));
  m.place(P.chest('p2_pl_ch4', 'ch_p2_boss', 52, 21, 'Impound Safe'));

  // Spawn Zones for roaming patrols (distributed along lanes, strictly outside Boss Chamber x >= 44)
  m.place(
    P.spawnZone(
      'p2_zone_patrol',
      [[EN_HOUND.id, EN_METER.id], [EN_METER.id, EN_METER.id], [EN_HOUND.id, EN_METER.id]],
      26,
      9,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Lot B-4 North Patrol Zone' }
    )
  );
  m.place(
    P.spawnZone(
      'p2_zone_patrol_south',
      [[EN_HOUND.id, EN_METER.id], [EN_METER.id, EN_METER.id], [EN_HOUND.id, EN_METER.id]],
      18,
      25,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Lot B-4 South Patrol Zone' }
    )
  );

  // Miniboss + Door + Pre-Boss Savepoint + Main Boss
  m.place(
    P.guardian(META.minibossPlacementId, [EN_MINIBOSS.id], 39, 25, 'Valet Phantasm (Miniboss)', undefined, {
      enemySkillSequences: [
        seq('p2mb', ['sk_p2_mb_gate', 'sk_p2_mb_flash', 'sk_p2_mb_exhaust', 'sk_p2_mb_slick']),
      ],
    })
  );
  m.place({
    id: 'p2_door_boss',
    kind: 'door',
    refId: 'door',
    x: 44,
    y: 25,
    label: 'Upper Deck Barrier (Defeat Valet Phantasm)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint('p2_sp_boss', 41, 21, 'Toll Plaza Savepoint', 'Save before confronting The Phantom Sedan.'),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(META.bossPlacementId, [EN_BOSS.id], 49, 25, 'The Phantom Sedan (Boss)', BOSS_BGM[2], {
      particleRef: { emitterId: PX.bossAura },
      enemySkillSequences: [
        seq('p2b', [
          'sk_p2_boss_ram',
          'sk_p2_boss_highbeam',
          'sk_p2_boss_rev',
          'sk_p2_boss_exhaust',
          'sk_p2_boss_drift',
        ]),
      ],
    })
  );

  return m.build();
}

export function buildPortal2(): PortalContent {
  return {
    wing: 2,
    map: buildMap(),
    enemies: [EN_HOUND, EN_METER, EN_MINIBOSS, EN_BOSS],
    chests: CHESTS,
    npcs: NPCS,
    dialogues: DIALOGUES,
  };
}
