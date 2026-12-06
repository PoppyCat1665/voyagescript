/**
 * Portal 2: The Empty Parking Lot — Lot B-4 (`tcs_p2_parking`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, MINIBOSS_BGM, PX } from './core';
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
  loot: [stack(ITEMS.tcsScrap, [1, 2], 70)],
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
  loot: [stack(ITEMS.tcsScrap, 1, 65)],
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
  hp: 64,
  startSp: 5,
  description: 'A spectral lot attendant guarding the upper-deck toll barrier.',
  loot: [stack(ITEMS.calmingTea, 1, 100)],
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
      description: 'Deals 10 dmg and drains 7 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(8, target)
        heal_sp(-7, target)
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
        var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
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
  hp: 88,
  startSp: 10,
  description: 'An idling black coupe with no driver, revving out of the asphalt haze.',
  loot: [stack(ITEMS.lotPass, 1, 100), stack(ITEMS.firstAid, 1, 100)],
  onCombatEnd: `
    set_var(\"global\", \"Wing\", 2)
    move_npc("npc_p2_attendant", "${HUB_ID}", 16, 23)
    set_npc_dialogue("npc_p2_attendant", "dlg_p2_attendant_hub")
  `,
  skills: [
    skill({
      id: 'sk_p2_boss_ram',
      name: 'Phantom Bumper',
      description: '2 coins. Heads: 7–9 dmg. Tails: 4 dmg.',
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
    skill({
      id: 'sk_p2_boss_highbeam',
      name: 'Blinding High-Beams',
      description: '6 dmg, -6 SP, and -1 ATK for 2 turns.',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(6, target)
        heal_sp(-6, target)
        buff("atk", -1, 2, target)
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
    'Thank goodness—another TCS agent! The barrier arm dropped on its own and trapped me down on the lower ramp.',
    'The Valet Phantasm at the northeast toll plaza holds the override to the upper deck.',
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
    y: 22,
    dialogueId: 'dlg_p2_attendant_in',
    icon: '🚧',
    color: '#facc15',
    voice: 'sfx_blip_high',
  }),
];

// ---------------------------------------------------------------------------
// Map (44 x 30)
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 44, 30, T.lot_wall, BGM.normal2);

  // Room 1: Entry Ramp & Booth
  m.fill({ x: 2, y: 20, w: 8, h: 8 }, T.lot_asphalt);
  m.fill({ x: 3, y: 20, w: 6, h: 1 }, T.lot_curb);
  // Room 2: Lower Parking Bay
  m.fill({ x: 12, y: 19, w: 10, h: 9 }, T.lot_asphalt);
  m.fill({ x: 14, y: 20, w: 6, h: 1 }, T.lot_lines);
  m.fill({ x: 14, y: 26, w: 6, h: 1 }, T.lot_lines);
  m.fill({ x: 16, y: 22, w: 3, h: 2 }, T.lot_oil);
  // Room 3: Oil-Slicked Concourse
  m.fill({ x: 11, y: 6, w: 11, h: 10 }, T.lot_asphalt);
  m.fill({ x: 13, y: 8, w: 7, h: 1 }, T.lot_lines);
  m.fill({ x: 14, y: 11, w: 4, h: 2 }, T.lot_oil);
  // Room 4: Valet Overflow Deck
  m.fill({ x: 24, y: 18, w: 10, h: 9 }, T.lot_asphalt);
  m.fill({ x: 26, y: 20, w: 6, h: 1 }, T.lot_curb);
  m.fill({ x: 26, y: 24, w: 6, h: 1 }, T.lot_lines);
  // Room 5: Toll Plaza (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 24, y: 4, w: 9, h: 11 }, T.lot_asphalt);
  m.fill({ x: 26, y: 13, w: 5, h: 1 }, T.lot_lines);
  // Room 6: Upper Deck Boss Chamber (gated by 1-tile door at x=33, y=9)
  m.fill({ x: 34, y: 4, w: 8, h: 11 }, T.lot_asphalt);
  m.fill({ x: 33, y: 4, w: 1, h: 11 }, T.lot_wall);
  m.set(33, 9, T.lot_lines);

  // Corridors (2-tile)
  m.corridor(9, 23, 12, 23, T.lot_asphalt, 2); // R1 -> R2
  m.corridor(16, 15, 16, 19, T.lot_asphalt, 2); // R2 -> R3
  m.corridor(21, 22, 24, 22, T.lot_asphalt, 2); // R2 -> R4
  m.corridor(21, 10, 24, 10, T.lot_asphalt, 2); // R3 -> R5
  m.corridor(28, 14, 28, 18, T.lot_asphalt, 2); // R4 -> R5

  // Return portal to Hub
  m.place(
    P.portal('p2_return', HUB_ID, 2, 24, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p2_lore_ticket',
      6,
      22,
      'Lot B-4 Gate Log',
      '03:40 AM — Automated ticket dispenser printed 400 blank stubs before the sodium lamps flickered out. A black sedan with no plates has been circling the upper deck.',
      'Read Gate Log'
    )
  );
  m.place(
    P.lore(
      'p2_lore_notice',
      20,
      7,
      'Valet Dispatch Clipboard',
      'Note to night shift: oil slicks slow your footing, and headlight flashes rattle your SP. Ambush patrols from behind whenever possible.',
      'Read Clipboard'
    )
  );
  m.place(P.deco('p2_dec_crate1', 'crate', 13, 20));
  m.place(P.deco('p2_dec_barrel1', 'barrel', 19, 14, { particleRef: { emitterId: PX.steam } }));
  m.place(P.deco('p2_dec_sign1', 'signpost', 25, 19));

  // One-use recovery node
  m.place(
    P.recovery(
      'p2_rec_cooler',
      'fountain',
      12,
      7,
      'Emergency Water Cooler',
      'You crack open a chilled jug from the attendant’s cooler. (+30 HP, +12 Mana)',
      'heal(30, self)\nheal_mana(12, self)\nplay_sound("sfx_heal")',
      'Drink Water'
    )
  );

  // Chests
  m.place(P.chest('p2_pl_ch1', 'ch_p2_glovebox', 20, 26, 'Security Booth'));
  m.place(P.chest('p2_pl_ch2', 'ch_p2_toolbox', 12, 14, 'Valet Toolbox'));
  m.place(P.chest('p2_pl_ch3', 'ch_p2_trunk', 32, 25, 'Unmarked Sedan Trunk'));
  m.place(P.chest('p2_pl_ch4', 'ch_p2_boss', 40, 6, 'Impound Safe'));

  // Patrols (no battleBgmId override so Ambush / Danger tracks play!)
  m.place(
    P.patrol('p2_pl_pat1', [EN_HOUND.id, EN_METER.id], 16, 23, 'Lower Bay Patrol', {
      enemySkillSequences: [
        seq('p2p1a', ['sk_p2_hound_glare', 'sk_p2_hound_lunge', 'sk_p2_hound_snarl']),
        seq('p2p1b', ['sk_p2_meter_zap', 'sk_p2_meter_charge', 'sk_p2_meter_clamp']),
      ],
    })
  );
  m.place(
    P.patrol('p2_pl_pat2', [EN_METER.id, EN_METER.id], 17, 10, 'Concourse Meter Pair', {
      enemySkillSequences: [
        seq('p2p2a', ['sk_p2_meter_zap', 'sk_p2_meter_clamp', 'sk_p2_meter_charge']),
        seq('p2p2b', ['sk_p2_meter_clamp', 'sk_p2_meter_zap', 'sk_p2_meter_charge']),
      ],
    })
  );
  m.place(
    P.patrol('p2_pl_pat3', [EN_HOUND.id, EN_METER.id], 28, 22, 'Overflow Deck Patrol', {
      enemySkillSequences: [
        seq('p2p3a', ['sk_p2_hound_lunge', 'sk_p2_hound_glare', 'sk_p2_hound_snarl']),
        seq('p2p3b', ['sk_p2_meter_charge', 'sk_p2_meter_zap', 'sk_p2_meter_clamp']),
      ],
    })
  );

  // Miniboss + Door + Pre-Boss Savepoint + Main Boss
  m.place(
    P.guardian(META.minibossPlacementId, [EN_MINIBOSS.id], 28, 9, 'Valet Phantasm (Miniboss)', MINIBOSS_BGM[2], {
      enemySkillSequences: [
        seq('p2mb', ['sk_p2_mb_gate', 'sk_p2_mb_flash', 'sk_p2_mb_exhaust', 'sk_p2_mb_slick']),
      ],
    })
  );
  m.place({
    id: 'p2_door_boss',
    kind: 'door',
    refId: 'door',
    x: 33,
    y: 9,
    label: 'Upper Deck Barrier (Defeat Valet Phantasm)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint('p2_sp_boss', 31, 6, 'Toll Plaza Savepoint', 'Save before confronting The Phantom Sedan.'),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(META.bossPlacementId, [EN_BOSS.id], 38, 9, 'The Phantom Sedan (Boss)', BOSS_BGM[2], {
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
