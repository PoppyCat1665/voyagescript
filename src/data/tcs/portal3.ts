/**
 * Portal 3: The Abandoned Mall — Starlight Galleria (`tcs_p3_mall`).
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, BOSS_BGM, COIN, PX } from './core';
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
  loot: [stack(ITEMS.trP3Porcelain, [1, 2], 75)],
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
  loot: [stack(ITEMS.trP3Lens, 1, 75)],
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
  hp: 135,
  startSp: 10,
  description: 'A fused tangle of brass escalator steps and shuttered security gates.',
  loot: [stack(ITEMS.nerveTonic, 1, 100), stack(ITEMS.trP3Gear, 1, 100)],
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
        var_apply("local", "Bleed", { dmg: 2, count: 2 }, "add", target)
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
  hp: 150,
  startSp: 15,
  description: 'A twelve-foot couture effigy draped in crimson velvet and buzzing neon.',
  loot: [stack(ITEMS.galleriaKey, 1, 100), stack(ITEMS.traumaKit, 1, 100), stack(ITEMS.trP3Velvet, 1, 100)],
  onCombatEnd: `
    set_var("global", "Wing", 3)
    move_npc("npc_p3_clerk", "${HUB_ID}", 18, 23)
    set_npc_dialogue("npc_p3_clerk", "dlg_p3_clerk_hub")
  `,
  skills: [
    skill({
      id: 'sk_p3_boss_shear',
      name: "Tailor's Shear",
      description: '2 coins. Heads: 5–7 dmg + Bleed (2 dmg, 2 turns). Tails: 3 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(2, "${COIN}"):
          if_heads:
            dmg(1d3 + 4, target)
            var_apply("local", "Bleed", { dmg: 2, count: 2 }, "add", target)
          if_tails:
            dmg(3, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_boss_spotlight',
      name: 'Strobe Spotlight',
      description: 'Deals 10 dmg, drains 8 SP, and inflicts Sorrow (3 SP/T, 3T).',
      attackType: 'ranged',
      particle: { emitterId: PX.zap, mode: 'impact' },
      script: `
        dmg(10, target)
        heal_sp(-8, target)
        var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", target)
        play_sound("sfx_trap")
      `,
    }),
    skill({
      id: 'sk_p3_boss_drape',
      name: 'Velvet Drape',
      description: 'Gains 14 Shield and +2 ATK for 2 turns.',
      target: 'self',
      script: `
        shield(14, self)
        buff("atk", 2, 2, self)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p3_boss_runway',
      name: 'Runway Lunge',
      description: '3 coins. Heads: 4 dmg. Tails: 2 dmg.',
      attackType: 'melee',
      particle: { emitterId: PX.slash, mode: 'impact' },
      script: `
        flip_coins(3, "${COIN}"):
          if_heads:
            dmg(4, target)
          if_tails:
            dmg(2, target)
        play_sound("sfx_hit")
      `,
    }),
    skill({
      id: 'sk_p3_boss_static',
      name: 'Display Static',
      description: 'Deals 9 dmg + Burn (2 dmg, 2 turns).',
      attackType: 'ranged',
      particle: { emitterId: PX.torch, mode: 'impact' },
      script: `
        dmg(9, target)
        var_apply("local", "Burn", { dmg: 2, count: 2 }, "add", target)
        play_sound("sfx_magic")
      `,
    }),
    skill({
      id: 'sk_p3_boss_encore',
      name: 'Closing Bell',
      description: 'Deals 11 dmg and drains 6 SP.',
      attackType: 'ranged',
      particle: { emitterId: PX.portal, mode: 'impact' },
      script: `
        dmg(11, target)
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
    x: 25,
    y: 14,
    dialogueId: 'dlg_p3_clerk_in',
    icon: '🪪',
    color: '#f472b6',
    voice: 'sfx_blip',
  }),
];

// ---------------------------------------------------------------------------
// Map (64 x 36) — Central Atrium & Branching Store Wings
// ---------------------------------------------------------------------------

function buildMap(): ScenarioMap {
  const m = new MapBuilder(META.mapId, META.name, 64, 36, T.mall_wall, BGM.dungeon);

  // Room 1: Galleria South Entrance
  m.fill({ x: 26, y: 28, w: 11, h: 6 }, T.mall_tile);
  m.fill({ x: 29, y: 29, w: 5, h: 5 }, T.mall_carpet);
  // Room 2: South Concourse
  m.fill({ x: 25, y: 22, w: 13, h: 5 }, T.mall_tile);
  m.fill({ x: 28, y: 23, w: 7, h: 3 }, T.mall_neon);
  // Room 3: Starlight Fountain Atrium (Central Hub)
  m.fill({ x: 23, y: 12, w: 17, h: 9 }, T.mall_tile);
  m.fill({ x: 29, y: 15, w: 5, h: 3 }, T.mall_glass);
  // Room 4: East Food Court & Arcade (Side Wing)
  m.fill({ x: 42, y: 13, w: 17, h: 12 }, T.mall_carpet);
  m.fill({ x: 45, y: 15, w: 11, h: 8 }, T.mall_neon);
  // Room 5: West Boutique Wing
  m.fill({ x: 4, y: 12, w: 16, h: 9 }, T.mall_tile);
  m.fill({ x: 6, y: 14, w: 12, h: 5 }, T.mall_carpet);
  // Room 6: North-West Escalator Hall
  m.fill({ x: 4, y: 3, w: 13, h: 7 }, T.mall_tile);
  m.fill({ x: 7, y: 5, w: 7, h: 3 }, T.mall_neon);
  // Room 7: North Promenade
  m.fill({ x: 19, y: 3, w: 20, h: 7 }, T.mall_tile);
  m.fill({ x: 21, y: 5, w: 16, h: 3 }, T.mall_neon);
  // Room 8: Security Mezzanine (Miniboss + Pre-Boss Savepoint)
  m.fill({ x: 41, y: 2, w: 10, h: 9 }, T.mall_tile);
  m.fill({ x: 43, y: 4, w: 6, h: 5 }, T.mall_carpet);
  // Room 9: Anchor Store Vault (gated by 1-tile door at x=51, y=6)
  m.fill({ x: 52, y: 2, w: 10, h: 9 }, T.mall_carpet);
  m.fill({ x: 54, y: 4, w: 6, h: 5 }, T.mall_neon);
  m.fill({ x: 51, y: 2, w: 1, h: 9 }, T.mall_wall);
  m.set(51, 6, T.mall_tile);

  // Corridors (2-tile)
  m.corridor(30, 27, 30, 28, T.mall_tile, 2); // R1 -> R2
  m.corridor(30, 20, 30, 22, T.mall_tile, 2); // R2 -> R3
  m.corridor(39, 16, 42, 16, T.mall_tile, 2); // R3 -> R4
  m.corridor(19, 16, 23, 16, T.mall_tile, 2); // R3 -> R5
  m.corridor(9, 9, 9, 12, T.mall_tile, 2); // R5 -> R6
  m.corridor(16, 5, 19, 5, T.mall_tile, 2); // R6 -> R7
  m.corridor(38, 5, 41, 5, T.mall_tile, 2); // R7 -> R8

  // Return portal to Hub
  m.place(
    P.portal('p3_return', HUB_ID, 31, 33, META.hubReturn.x, META.hubReturn.y, 'Return to TCS Hub')
  );

  // Lore & decorations
  m.place(
    P.lore(
      'p3_lore_directory',
      35,
      30,
      'Starlight Galleria Directory',
      'WELCOME TO STARLIGHT GALLERIA — ALL STORES CLOSED AFTER 11:00 PM. Report any unauthorized mannequin movement or hovering patrol units to Night Clerk Devon at the Fountain Atrium.',
      'Read Directory'
    )
  );
  m.place(
    P.lore(
      'p3_lore_receipt',
      44,
      23,
      'Arcade Security Memo',
      'MEMO: The Escalator Sentinel has sealed the Anchor Store roll-down gate. Multiple Security Drones are swarming the Food Court—sweep them all at once if you can.',
      'Read Memo'
    )
  );
  m.place(P.deco('p3_dec_stall1', 'stall', 26, 23));
  m.place(P.deco('p3_dec_crate1', 'crate', 5, 19));
  m.place(P.deco('p3_dec_statue1', 'statue', 37, 13));
  m.place(P.deco('p3_dec_stall2', 'stall', 43, 14));
  m.place(P.deco('p3_dec_crate2', 'crate', 57, 14));
  m.place(P.deco('p3_dec_statue2', 'statue', 60, 9));

  // One-use recovery node
  m.place(
    P.recovery(
      'p3_rec_fountain',
      'fountain',
      31,
      13,
      'Atrium Wishing Fountain',
      'You scoop cool filtered water from the starlit basin. (+35 HP, +15 Mana)',
      'heal(35, self)\nheal_mana(15, self)\nplay_sound("sfx_heal")',
      'Drink Fountain Water'
    )
  );

  // Chests
  m.place(P.chest('p3_pl_ch1', 'ch_p3_kiosk', 36, 23, 'Information Kiosk Drawer'));
  m.place(P.chest('p3_pl_ch2', 'ch_p3_arcade', 57, 23, 'Arcade Prize Counter'));
  m.place(P.chest('p3_pl_ch3', 'ch_p3_security', 42, 3, 'Security Mezzanine Locker'));
  m.place(P.chest('p3_pl_ch4', 'ch_p3_boss', 60, 3, 'Anchor Store Vault'));

  // Spawn Zones for roaming patrols (strictly outside Boss Chamber x >= 51, y <= 10)
  m.place(
    P.spawnZone(
      'p3_zone_patrol',
      [[EN_MANNEQUIN.id, EN_DRONE.id], [EN_MANNEQUIN.id, EN_MANNEQUIN.id], [EN_DRONE.id, EN_DRONE.id, EN_DRONE.id], [EN_MANNEQUIN.id, EN_DRONE.id]],
      31,
      18,
      { count: 2, radius: 7, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Galleria Atrium Patrol Zone' }
    )
  );
  m.place(
    P.spawnZone(
      'p3_zone_patrol_east',
      [[EN_MANNEQUIN.id, EN_DRONE.id], [EN_DRONE.id, EN_DRONE.id, EN_DRONE.id]],
      50,
      19,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Galleria Food Court Patrol Zone' }
    )
  );
  m.place(
    P.spawnZone(
      'p3_zone_patrol_north',
      [[EN_MANNEQUIN.id, EN_MANNEQUIN.id], [EN_MANNEQUIN.id, EN_DRONE.id]],
      20,
      7,
      { count: 2, radius: 6, minPlayerDist: 4, respawnSeconds: 20, disabledWhenDefeatedId: META.bossPlacementId, label: 'Galleria North Promenade Patrol Zone' }
    )
  );

  // Miniboss + Door + Pre-Boss Savepoint + Main Boss
  m.place(
    P.guardian(
      META.minibossPlacementId,
      [EN_MINIBOSS.id],
      46,
      6,
      'Escalator Sentinel (Miniboss)',
      undefined,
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
    x: 51,
    y: 6,
    label: 'Anchor Store Gate (Defeat Escalator Sentinel)',
    doorCondition: { kind: 'enemy_defeated', placementId: META.minibossPlacementId },
  });
  m.place({
    ...P.savepoint(
      'p3_sp_boss',
      49,
      3,
      'Mezzanine Savepoint',
      'Save before confronting The Velvet Mannequin.'
    ),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place(
    P.guardian(
      META.bossPlacementId,
      [EN_BOSS.id],
      57,
      6,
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
