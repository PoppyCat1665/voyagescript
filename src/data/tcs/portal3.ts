/**
 * Portal 3: The Abandoned Mall — Starlight Galleria (`tcs_p3_mall`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, MINIBOSS_BGM, PX } from './core';
import { HUB_ID, PORTAL_META, type PortalContent } from './contract';
import { linearTree, npc } from './dlg';
import { SCR_CLEARANCE, SCR_HAYMAKER } from './hero';
import { ITEMS } from './items';
import { chest, enemy, MapBuilder, P, seq, skill, stack } from './lib';
import { T } from './tiles';

const META = PORTAL_META[3];

// ---------------------------------------------------------------------------
// Enemies (Wing 3: encounter HP ~70, incoming ~11/rd; miniboss ~90; boss ~140)
// ---------------------------------------------------------------------------

const EN_MANNEQUIN = enemy({
  id: 'en_p3_mannequin',
  name: 'Window Mannequin',
  kind: 'standard',
  wing: 3,
  hp: 36,
  description: 'A resin boutique figure that only moves when the mall muzak skips.',
  loot: [stack(ITEMS.tcsScrap, [1, 2], 75)],
  skills: [
    skill({
      id: 'sk_p3_mann_swipe',
      name: 'Porcelain Swipe',
      description: '2 coins. Heads: 4 dmg. Tails: 1 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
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
      id: 'sk_p3_mann_glare',
      name: 'Glass-Eye Glare',
      description: 'Deals 6 dmg and drains 5 SP.',
      attackType: 'ranged',
      script: `
        dmg(6, target)
        heal_sp(-5, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p3_mann_pose',
      name: 'Rigid Stance',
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

const EN_DRONE = enemy({
  id: 'en_p3_drone',
  name: 'Security Drone',
  kind: 'standard',
  wing: 3,
  hp: 24,
  description: 'A hovering galleria patrol unit still enforcing curfew after midnight.',
  loot: [stack(ITEMS.tcsScrap, 1, 70)],
  skills: [
    skill({
      id: 'sk_p3_drone_taser',
      name: 'Taser Arc',
      description: '2 coins. Heads: 3 dmg, -2 SP. Tails: 1 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(3, target)
            heal_sp(-2, target)
          if_tails:
            dmg(1, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_drone_laser',
      name: 'Scanner Beam',
      description: 'Deals 4 dmg + Burn (2 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(4, target)
        var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p3_drone_siren',
      name: 'Mall Siren',
      description: 'Deals 3 dmg and drains 5 SP.',
      attackType: 'ranged',
      script: `
        dmg(3, target)
        heal_sp(-5, target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_MINIBOSS = enemy({
  id: 'en_p3_miniboss',
  name: 'Escalator Sentinel',
  kind: 'miniboss',
  wing: 3,
  hp: 90,
  startSp: 10,
  description: 'A fused tangle of brass escalator steps and shuttered security gates.',
  loot: [stack(ITEMS.nerveTonic, 1, 100)],
  skills: [
    skill({
      id: 'sk_p3_mb_gear',
      name: 'Gear Crush',
      description: '2 coins. Heads: 7–9 dmg. Tails: 3 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 6, target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_mb_rail',
      name: 'Handrail Whip',
      description: 'Deals 11 dmg + Bleed (2 dmg, 2 turns).',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        dmg(11, target)
        var_apply(\"local\", \"Bleed\", { dmg: 2, count: 2 }, \"add\", target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_mb_lock',
      name: 'Security Lockdown',
      description: 'Gains 12 Shield and +2 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(12, self)
        buff("atk", 2, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p3_mb_surge',
      name: 'Neon Surge',
      description: '2 coins. Heads: 6 dmg, -4 SP. Tails: 3 dmg.',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(6, target)
            heal_sp(-4, target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

const EN_BOSS = enemy({
  id: 'en_p3_boss',
  name: 'The Velvet Mannequin',
  kind: 'boss',
  wing: 3,
  hp: 175,
  startSp: 15,
  description: 'A twelve-foot couture effigy draped in crimson velvet and buzzing neon.',
  loot: [stack(ITEMS.galleriaKey, 1, 100), stack(ITEMS.traumaKit, 1, 100)],
  onCombatEnd: `
    set_var(\"global\", \"Wing\", 3)
    move_npc("npc_p3_clerk", "${HUB_ID}", 18, 23)
    set_npc_dialogue("npc_p3_clerk", "dlg_p3_clerk_hub")
  `,
  skills: [
    skill({
      id: 'sk_p3_boss_shear',
      name: "Tailor's Shear",
      description: '2 coins. Heads: 8–10 dmg + Bleed (2 dmg, 2 turns). Tails: 4 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 7, target)
            var_apply(\"local\", \"Bleed\", { dmg: 2, count: 2 }, \"add\", target)
          if_tails:
            dmg(4, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_boss_spotlight',
      name: 'Strobe Spotlight',
      description: 'Deals 14 dmg and drains 8 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(14, target)
        heal_sp(-8, target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p3_boss_drape',
      name: 'Velvet Drape',
      description: 'Gains 14 Shield and +3 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(14, self)
        buff("atk", 3, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p3_boss_runway',
      name: 'Runway Lunge',
      description: '3 coins. Heads: 6 dmg. Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(3, "${COIN}"):
          if_heads:
            dmg(6, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_boss_static',
      name: 'Display Static',
      description: 'Deals 12 dmg + Burn (3 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(12, target)
        var_apply(\"local\", \"Burn\", { dmg: 3, count: 2 }, \"add\", target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p3_boss_encore',
      name: 'Closing Bell',
      description: 'Deals 16 dmg and drains 6 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.portal, mode: 'impact' },
      script: `
        dmg(16, target)
        heal_sp(-6, target)
        play_sound("sfx_trap")
      `,
    }),
  ],
});

// ---------------------------------------------------------------------------
// Chests
// ---------------------------------------------------------------------------

const CHESTS: Chest[] = [
  chest({
    id: 'ch_p3_kiosk',
    name: 'Information Kiosk Drawer',
    description: 'Left half-open beside the concourse directory.',
    gold: [24, 34],
    items: [stack(ITEMS.firstAid, 1), stack(ITEMS.coldBrew, 1)],
  }),
  chest({
    id: 'ch_p3_arcade',
    name: 'Arcade Prize Counter',
    description: 'Contains a tactical Clearance Sweep scroll behind the glass.',
    gold: [28, 38],
    items: [stack(SCR_CLEARANCE, 1), stack(ITEMS.calmingTea, 1)],
  }),
  chest({
    id: 'ch_p3_security',
    name: 'Security Mezzanine Locker',
    description: 'Holds a Resonance Haymaker manual and emergency rations.',
    gold: [30, 42],
    items: [stack(SCR_HAYMAKER, 1), stack(ITEMS.nerveTonic, 1)],
  }),
  chest({
    id: 'ch_p3_boss',
    name: 'Anchor Store Vault',
    description: 'Sealed display vault behind The Velvet Mannequin.',
    gold: [55, 75],
    items: [stack(ITEMS.traumaKit, 1), stack(ITEMS.flareCanister, 1), stack(ITEMS.saltPacket, 1)],
  }),
];

// ---------------------------------------------------------------------------
// NPCs & Dialogues
// ---------------------------------------------------------------------------

const DIALOGUES: DialogueTree[] = [
  linearTree('dlg_p3_clerk_in', 'Night Clerk Devon (Mall)', 'Night Clerk Devon', 'Galleria Night Shift', [
    'Keep your voice down—every time the mall intercom clicks on, those mannequins take another step.',
    'The Escalator Sentinel locked down the Anchor Store wing. Take it out and the roll-down gate will unlatch.',
    'If you clear The Velvet Mannequin out of the vault, I am clocking out to the TCS Hub for good!',
  ]),
  linearTree('dlg_p3_clerk_hub', 'Night Clerk Devon (Hub)', 'Night Clerk Devon', 'Galleria Night Shift', [
    'Never thought I would miss fluorescent office lights, yet here we are.',
    'Thanks for shutting down Starlight Galleria, Agent. Keep that Security Office Card handy.',
  ]),
];

const NPCS: NpcDefinition[] = [
  npc({
    id: 'npc_p3_clerk',
    name: 'Night Clerk Devon',
    title: 'Galleria Night Shift',
    mapId: META.mapId,
    x: 12,
    y: 11,
    dialogueId: 'dlg_p3_clerk_in',
    icon: '🪪',
    color: '#f472b6',
    voice: 'sfx_blip',
  }),
];

// ---------------------------------------------------------------------------
// Map (44 x 30)
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 44, 30, T.mall_wall, BGM.normal3);

  // Room 1: Galleria Entrance
  m.fill({ x: 2, y: 21, w: 7, h: 7 }, T.mall_tile);
  m.fill({ x: 4, y: 22, w: 3, h: 5 }, T.mall_carpet);
  // Room 2: Main Concourse
  m.fill({ x: 11, y: 19, w: 11, h: 9 }, T.mall_tile);
  m.fill({ x: 14, y: 22, w: 5, h: 3 }, T.mall_neon);
  // Room 3: Starlight Fountain Atrium
  m.fill({ x: 10, y: 6, w: 12, h: 11 }, T.mall_tile);
  m.fill({ x: 14, y: 10, w: 4, h: 3 }, T.mall_glass);
  // Room 4: Food Court & Arcade
  m.fill({ x: 24, y: 18, w: 10, h: 9 }, T.mall_carpet);
  m.fill({ x: 26, y: 20, w: 6, h: 5 }, T.mall_neon);
  // Room 5: Security Mezzanine (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 24, y: 4, w: 9, h: 11 }, T.mall_tile);
  m.fill({ x: 26, y: 7, w: 5, h: 5 }, T.mall_carpet);
  // Room 6: Anchor Store Vault (gated by 1-tile door at x=33, y=9)
  m.fill({ x: 34, y: 4, w: 8, h: 11 }, T.mall_carpet);
  m.fill({ x: 36, y: 6, w: 4, h: 7 }, T.mall_neon);
  m.fill({ x: 33, y: 4, w: 1, h: 11 }, T.mall_wall);
  m.set(33, 9, T.mall_tile);

  // Corridors (2-tile)
  m.corridor(8, 24, 11, 24, T.mall_tile, 2); // R1 -> R2
  m.corridor(15, 16, 15, 19, T.mall_tile, 2); // R2 -> R3
  m.corridor(21, 23, 24, 23, T.mall_tile, 2); // R2 -> R4
  m.corridor(28, 14, 28, 18, T.mall_tile, 2); // R4 -> R5
  m.corridor(21, 10, 24, 10, T.mall_tile, 2); // R3 -> R5

  // Return portal to Hub
  m.place(
    P.portal('p3_return', HUB_ID, 2, 24, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p3_lore_directory',
      6,
      22,
      'Starlight Galleria Directory',
      'WELCOME TO STARLIGHT GALLERIA — ALL STORES CLOSED AFTER 11:00 PM. Report any unauthorized mannequin movement or hovering patrol units to Night Clerk Devon at the Fountain Atrium.',
      'Read Directory'
    )
  );
  m.place(
    P.lore(
      'p3_lore_receipt',
      25,
      25,
      'Arcade Security Memo',
      'MEMO: The Escalator Sentinel has sealed the Anchor Store roll-down gate. Multiple Security Drones are swarming the Food Court—sweep them all at once if you can.',
      'Read Memo'
    )
  );
  m.place(P.deco('p3_dec_stall1', 'stall', 12, 20));
  m.place(P.deco('p3_dec_crate1', 'crate', 19, 26));
  m.place(P.deco('p3_dec_statue1', 'statue', 19, 8));
  m.place(P.deco('p3_dec_stall2', 'stall', 25, 19));
  m.place(P.deco('p3_dec_crate2', 'crate', 32, 19));
  m.place(P.deco('p3_dec_statue2', 'statue', 40, 12));

  // One-use recovery node
  m.place(
    P.recovery(
      'p3_rec_fountain',
      'fountain',
      11,
      15,
      'Atrium Wishing Fountain',
      'You scoop cool filtered water from the starlit basin. (+35 HP, +15 Mana)',
      'heal(35, self)\nheal_mana(15, self)\nplay_sound("sfx_heal")',
      'Drink Fountain Water'
    )
  );

  // Chests
  m.place(P.chest('p3_pl_ch1', 'ch_p3_kiosk', 20, 20, 'Information Kiosk Drawer'));
  m.place(P.chest('p3_pl_ch2', 'ch_p3_arcade', 32, 25, 'Arcade Prize Counter'));
  m.place(P.chest('p3_pl_ch3', 'ch_p3_security', 25, 5, 'Security Mezzanine Locker'));
  m.place(P.chest('p3_pl_ch4', 'ch_p3_boss', 40, 6, 'Anchor Store Vault'));

  // Patrols (no battleBgmId override so Ambush / Danger tracks play!)
  m.place(
    P.patrol('p3_pl_pat1', [EN_MANNEQUIN.id, EN_DRONE.id], 16, 23, 'Concourse Patrol', {
      enemySkillSequences: [
        seq('p3p1a', ['sk_p3_mann_swipe', 'sk_p3_mann_glare', 'sk_p3_mann_pose']),
        seq('p3p1b', ['sk_p3_drone_taser', 'sk_p3_drone_laser', 'sk_p3_drone_siren']),
      ],
    })
  );
  m.place(
    P.patrol('p3_pl_pat2', [EN_MANNEQUIN.id, EN_MANNEQUIN.id], 17, 13, 'Mannequin Pair', {
      enemySkillSequences: [
        seq('p3p2a', ['sk_p3_mann_swipe', 'sk_p3_mann_glare', 'sk_p3_mann_pose']),
        seq('p3p2b', ['sk_p3_mann_glare', 'sk_p3_mann_swipe', 'sk_p3_mann_pose']),
      ],
    })
  );
  m.place(
    P.patrol('p3_pl_pat3', [EN_DRONE.id, EN_DRONE.id, EN_DRONE.id], 29, 22, 'Security Drone Swarm', {
      enemySkillSequences: [
        seq('p3p3a', ['sk_p3_drone_taser', 'sk_p3_drone_laser', 'sk_p3_drone_siren']),
        seq('p3p3b', ['sk_p3_drone_laser', 'sk_p3_drone_siren', 'sk_p3_drone_taser']),
        seq('p3p3c', ['sk_p3_drone_siren', 'sk_p3_drone_taser', 'sk_p3_drone_laser']),
      ],
    })
  );
  m.place(
    P.patrol('p3_pl_pat4', [EN_MANNEQUIN.id, EN_DRONE.id], 29, 13, 'Mezzanine Guard', {
      enemySkillSequences: [
        seq('p3p4a', ['sk_p3_mann_glare', 'sk_p3_mann_swipe', 'sk_p3_mann_pose']),
        seq('p3p4b', ['sk_p3_drone_laser', 'sk_p3_drone_taser', 'sk_p3_drone_siren']),
      ],
    })
  );

  // Miniboss + Door + Pre-Boss Savepoint + Main Boss
  m.place(
    P.guardian(
      META.minibossPlacementId,
      [EN_MINIBOSS.id],
      28,
      9,
      'Escalator Sentinel (Miniboss)',
      MINIBOSS_BGM[3],
      {
        enemySkillSequences: [
          seq('p3mb', ['sk_p3_mb_gear', 'sk_p3_mb_rail', 'sk_p3_mb_lock', 'sk_p3_mb_surge']),
        ],
      }
    )
  );
  m.place({
    id: 'p3_door_boss',
    kind: 'door',
    refId: 'door',
    x: 33,
    y: 9,
    label: 'Anchor Store Gate (Defeat Escalator Sentinel)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint(
      'p3_sp_boss',
      31,
      6,
      'Mezzanine Savepoint',
      'Save before confronting The Velvet Mannequin.'
    ),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(
      META.bossPlacementId,
      [EN_BOSS.id],
      38,
      9,
      'The Velvet Mannequin (Boss)',
      BOSS_BGM[3],
      {
        particleRef: { emitterId: PX.bossAura },
        enemySkillSequences: [
          seq('p3b', [
            'sk_p3_boss_shear',
            'sk_p3_boss_spotlight',
            'sk_p3_boss_drape',
            'sk_p3_boss_runway',
            'sk_p3_boss_static',
            'sk_p3_boss_encore',
          ]),
        ],
      }
    )
  );

  return m.build();
}

export function buildPortal3(): PortalContent {
  return {
    wing: 3,
    map: buildMap(),
    enemies: [EN_MANNEQUIN, EN_DRONE, EN_MINIBOSS, EN_BOSS],
    chests: CHESTS,
    npcs: NPCS,
    dialogues: DIALOGUES,
  };
}
