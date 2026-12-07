/**
 * Threshold Containment Services (TCS) — Normal World Hub (`tcs_hub`).
 * 100% threat-free: Quartermaster shop, Infirmary Medic (full restore + SP reset),
 * Archives, Break Room supply chests, 2 Savepoints, and 5 progressive Portal alcoves.
 */
import type { Chest, DialogueTree, NpcDefinition, ScenarioMap } from '../../types/scenario';
import { BGM, PX } from './core';
import { HUB_HERO_SPAWN, HUB_ID, PORTAL_META } from './contract';
import { linearTree, npc, serviceTree } from './dlg';
import { HERO_TRAINEE } from './hero';
import { ITEMS } from './items';
import { chest, MapBuilder, P, stack } from './lib';
import { T } from './tiles';

// ---------------------------------------------------------------------------
// Hub Chests
// ---------------------------------------------------------------------------

export const HUB_CHESTS: Chest[] = [
  chest({
    id: 'ch_hub_welcome',
    name: 'Trainee Locker #07',
    description: 'Your issued locker. Contains basic rations and petty cash.',
    gold: [20, 20],
    items: [stack(ITEMS.vendingSandwich, 2), stack(ITEMS.coldBrew, 1)],
  }),
  chest({
    id: 'ch_hub_breakroom',
    name: 'Break-Room Fridge',
    description: 'Unclaimed snacks from the night shift.',
    gold: [10, 15],
    items: [stack(ITEMS.calmingTea, 1), stack(ITEMS.saltPacket, 1)],
  }),
];

// ---------------------------------------------------------------------------
// Hub Dialogues
// ---------------------------------------------------------------------------

export const HUB_DIALOGUES: DialogueTree[] = [
  linearTree('dlg_disp_0', 'Dispatcher Intro', 'Dispatcher Vance', 'TCS Operations', [
    'Morning, Trainee. Badge is still warm off the laminator, I see.',
    'Five pocket-dimension breaches are active in the Containment Hall to the east. Sub-Level Zero is unsealed first.',
    'Keep an eye on your Sanity/Poise (SP): Ambush patrols to start at +10 SP, and never let them jump you first.',
    'If you take a beating, report to Medic Ortiz in the Infirmary before heading back in.',
  ]),
  linearTree('dlg_disp_1', 'Dispatcher After Wing 1', 'Dispatcher Vance', 'TCS Operations', [
    'Boiler anomaly in Sub-Level Zero is stabilized. Nice work for day one.',
    'Portal 2 — Lot B-4 — just unsealed. Watch for headlight glares; they rattle your SP fast.',
  ]),
  linearTree('dlg_disp_2', 'Dispatcher After Wing 2', 'Dispatcher Vance', 'TCS Operations', [
    'Lot B-4 is quiet again. Quartermaster Mags cleared you for higher-tier gear if you have the requisition gold.',
    'Portal 3 opens into Starlight Galleria. Expect multi-target encounters in the concourse.',
  ]),
  linearTree('dlg_disp_3', 'Dispatcher After Wing 3', 'Dispatcher Vance', 'TCS Operations', [
    'Starlight Galleria cleared. Half the night shift owes you coffee.',
    'Portal 4 — Whispering Timber — is next. Pack Salt Packets for Bleed and Burn.',
  ]),
  linearTree('dlg_disp_4', 'Dispatcher After Wing 4', 'Dispatcher Vance', 'TCS Operations', [
    'Only one breach left: Ashen Hollow, Portal 5.',
    'Use the Infirmary, stock up on Trauma Kits, and hit the Savepoint before stepping through.',
  ]),
  linearTree('dlg_disp_5', 'Dispatcher After Wing 5', 'Dispatcher Vance', 'TCS Operations', [
    'All five thresholds sealed. Not bad for a provisional hire — HQ is already drafting your promotion.',
  ]),

  linearTree('dlg_qm_greet', 'Quartermaster Greeting', 'Quartermaster Mags', 'Requisitions', [
    'Check the requisition terminal right beside me for supplies and upgraded batons.',
    'Pro tip: upgraded batons add their ATK bonus to every coin hit, so multi-coin skills scale fast.',
  ]),

  serviceTree({
    id: 'dlg_medic',
    name: 'Infirmary Triage',
    speakerName: 'Medic Ortiz',
    speakerTitle: 'TCS Medical Bay',
    greeting:
      'Back from a breach? Hop on the exam table and I will patch your HP, Mana, statuses, and steady your SP back to 0.',
    acceptLabel: 'Patch me up (Full Restore + Reset SP)',
    declineLabel: 'I am good for now',
    actionScript: `
      heal(999, self)
      heal_mana(999, self)
      cure("all", self)
      heal_sp("0 - SP", self)
      play_sound("sfx_heal")
    `,
    afterText: 'All patched up and vitals baseline. Stay sharp out there.',
    declineText: 'Door is always open if a threshold bites back.',
    voiceSfxId: 'sfx_blip_high',
  }),

  linearTree('dlg_archivist', 'Archivist Briefing', 'Archivist Lin', 'TCS Archives', [
    'Every coin flip in a breach uses 50 + SP% Heads chance, where SP runs from -45 to +45.',
    'Guard mitigates damage and restores Mana for your tech skills, but it never restores SP — only landing Heads, Field Dressing, or Tea does.',
    'Watch your Resonance meter: Baton Heads build it, and skills like Containment Net or Cascade Baton spend it.',
  ]),

  linearTree('dlg_cole_0', 'Rival Cole Intro', 'Agent Cole', 'Field Trainee (Batch 14)', [
    'Oh, another trainee? Try not to trip over your own baton in Sub-Level Zero.',
    'I would clear it myself, obviously, but my paperwork is... very demanding.',
  ]),
  linearTree('dlg_cole_2', 'Rival Cole Mid', 'Agent Cole', 'Field Trainee (Batch 14)', [
    'Wait, you actually cleared Lot B-4? Beginners luck. Definitely.',
  ]),
  linearTree('dlg_cole_4', 'Rival Cole Late', 'Agent Cole', 'Field Trainee (Batch 14)', [
    'Okay, fine — you are carrying the whole wing. Just come back in one piece from Ashen Hollow, alright?',
  ]),
];

// ---------------------------------------------------------------------------
// Hub NPCs
// ---------------------------------------------------------------------------

export const HUB_NPCS: NpcDefinition[] = [
  npc({
    id: 'npc_dispatcher',
    name: 'Dispatcher Vance',
    title: 'TCS Operations',
    mapId: HUB_ID,
    x: 10,
    y: 21,
    dialogueId: 'dlg_disp_0',
    icon: '📋',
    color: '#38bdf8',
    voice: 'sfx_blip_low',
    overrides: [
      { id: 'ov_d1', requiredDefeatedPlacementId: PORTAL_META[1].bossPlacementId, setDialogueId: 'dlg_disp_1' },
      { id: 'ov_d2', requiredDefeatedPlacementId: PORTAL_META[2].bossPlacementId, setDialogueId: 'dlg_disp_2' },
      { id: 'ov_d3', requiredDefeatedPlacementId: PORTAL_META[3].bossPlacementId, setDialogueId: 'dlg_disp_3' },
      { id: 'ov_d4', requiredDefeatedPlacementId: PORTAL_META[4].bossPlacementId, setDialogueId: 'dlg_disp_4' },
      { id: 'ov_d5', requiredDefeatedPlacementId: PORTAL_META[5].bossPlacementId, setDialogueId: 'dlg_disp_5' },
    ],
  }),
  npc({
    id: 'npc_quartermaster',
    name: 'Quartermaster Mags',
    title: 'Requisitions',
    mapId: HUB_ID,
    x: 6,
    y: 5,
    dialogueId: 'dlg_qm_greet',
    icon: '🧰',
    color: '#f59e0b',
    voice: 'sfx_blip',
  }),
  npc({
    id: 'npc_medic',
    name: 'Medic Ortiz',
    title: 'TCS Medical Bay',
    mapId: HUB_ID,
    x: 18,
    y: 6,
    dialogueId: 'dlg_medic',
    icon: '🩺',
    color: '#22c55e',
    voice: 'sfx_blip_high',
  }),
  npc({
    id: 'npc_archivist',
    name: 'Archivist Lin',
    title: 'TCS Archives',
    mapId: HUB_ID,
    x: 15,
    y: 16,
    dialogueId: 'dlg_archivist',
    icon: '📖',
    color: '#a78bfa',
    voice: 'sfx_blip',
  }),
  npc({
    id: 'npc_cole',
    name: 'Agent Cole',
    title: 'Field Trainee (Batch 14)',
    mapId: HUB_ID,
    x: 20,
    y: 16,
    dialogueId: 'dlg_cole_0',
    icon: '🕶️',
    color: '#94a3b8',
    voice: 'sfx_blip',
    overrides: [
      { id: 'ov_c2', requiredDefeatedPlacementId: PORTAL_META[2].bossPlacementId, setDialogueId: 'dlg_cole_2' },
      { id: 'ov_c4', requiredDefeatedPlacementId: PORTAL_META[4].bossPlacementId, setDialogueId: 'dlg_cole_4' },
    ],
  }),
];

// ---------------------------------------------------------------------------
// Hub Map (44 x 30)
// ---------------------------------------------------------------------------

export function buildHubMap(): ScenarioMap {
  const m = new MapBuilder(HUB_ID, 'TCS Facility — Normal World', 44, 30, T.hub_wall, BGM.hub);

  // Quartermaster Depot (top-left)
  m.fill({ x: 2, y: 2, w: 10, h: 9 }, T.hub_floor);
  // Infirmary (top-mid)
  m.fill({ x: 13, y: 2, w: 10, h: 9 }, T.hub_floor);
  // Archives & Break Room (mid-left)
  m.fill({ x: 13, y: 13, w: 10, h: 7 }, T.hub_carpet);
  // Reception Lobby (bottom-left)
  m.fill({ x: 2, y: 18, w: 20, h: 9 }, T.hub_floor);
  m.fill({ x: 4, y: 20, w: 14, h: 5 }, T.hub_carpet);

  // Containment Hall (right half)
  m.fill({ x: 24, y: 9, w: 18, h: 11 }, T.hub_floor);

  // Portal alcoves along top (y: 4..7) — 1-tile doorway at y=8
  for (const px of [26, 32, 38]) {
    m.fill({ x: px - 1, y: 4, w: 3, h: 4 }, T.hub_carpet);
    m.set(px, 8, T.hub_floor);
  }
  // Portal alcoves along bottom (y: 21..24) — 1-tile doorway at y=20
  for (const px of [29, 35]) {
    m.fill({ x: px - 1, y: 21, w: 3, h: 4 }, T.hub_carpet);
    m.set(px, 20, T.hub_floor);
  }

  // Corridors connecting rooms
  m.corridor(6, 11, 6, 18, T.hub_floor, 2); // Quartermaster <-> Lobby
  m.corridor(17, 11, 17, 13, T.hub_floor, 2); // Infirmary <-> Archives
  m.corridor(17, 20, 17, 21, T.hub_floor, 2); // Archives <-> Lobby
  m.corridor(12, 6, 13, 6, T.hub_floor, 2); // Quartermaster <-> Infirmary
  m.corridor(22, 14, 24, 14, T.hub_floor, 2); // Archives <-> Containment Hall
  m.corridor(21, 21, 25, 18, T.hub_floor, 2); // Lobby <-> Containment Hall

  // Hero spawn & Savepoints
  m.place(P.hero('hub_hero', HERO_TRAINEE.id, HUB_HERO_SPAWN.x, HUB_HERO_SPAWN.y));
  m.place({
    ...P.savepoint('hub_sp_lobby', 4, 21, 'Lobby Save Terminal', 'Download a .vsp backup before entering a breach.'),
    particleRef: { emitterId: PX.saveGlow },
  });
  m.place({
    ...P.savepoint('hub_sp_infirmary', 21, 4, 'Infirmary Save Terminal', 'Save your progress after patching up.'),
    particleRef: { emitterId: PX.saveGlow },
  });

  // Quartermaster Shop Terminal
  m.place({
    id: 'tcs_shop_qm',
    kind: 'shop',
    refId: 'tcs_shop_qm',
    x: 8,
    y: 5,
    label: 'TCS Requisition Terminal',
    shopName: 'TCS Quartermaster Depot',
    shopMode: 'both',
    shopItems: [
      { id: 'si_sandwich', price: 10, item: ITEMS.vendingSandwich },
      { id: 'si_firstaid', price: 24, item: ITEMS.firstAid },
      { id: 'si_trauma', price: 48, item: ITEMS.traumaKit },
      { id: 'si_coldbrew', price: 16, item: ITEMS.coldBrew },
      { id: 'si_tea', price: 18, item: ITEMS.calmingTea },
      { id: 'si_salt', price: 14, item: ITEMS.saltPacket },
      { id: 'si_tonic', price: 22, item: ITEMS.nerveTonic },
      { id: 'si_flare', price: 20, item: ITEMS.flareCanister },
      { id: 'si_baton1', price: 45, item: ITEMS.reinforcedBaton },
      { id: 'si_baton2', price: 95, item: ITEMS.arcBaton },
      { id: 'si_baton3', price: 165, item: ITEMS.saltIronBaton },
    ],
  });

  // Supply chests
  m.place(P.chest('hub_pl_ch1', 'ch_hub_welcome', 3, 25, 'Trainee Locker #07'));
  m.place(P.chest('hub_pl_ch2', 'ch_hub_breakroom', 21, 14, 'Break-Room Fridge'));

  // Lore & decorations
  m.place(
    P.lore(
      'hub_lore_board',
      12,
      20,
      'TCS Orientation Board',
      'Welcome to Threshold Containment Services. Clear all 5 pocket-dimension breaches in order. Normal World is 100% threat-free — return anytime to heal with Medic Ortiz or buy supplies.',
      'Read Board'
    )
  );
  m.place(P.deco('hub_dec_table1', 'table', 15, 4));
  m.place(P.deco('hub_dec_bed1', 'bed', 15, 3));
  m.place(P.deco('hub_dec_crate1', 'crate', 3, 3));
  m.place(P.deco('hub_dec_books1', 'bookshelf', 14, 13));
  m.place(P.deco('hub_dec_fountain', 'fountain', 32, 14, { particleRef: { emitterId: PX.saveGlow } }));

  // 5 Progressive Portals + Doors on Portals 2..5
  const p1 = PORTAL_META[1];
  const p2 = PORTAL_META[2];
  const p3 = PORTAL_META[3];
  const p4 = PORTAL_META[4];
  const p5 = PORTAL_META[5];

  m.place(P.portal('hub_portal_1', p1.mapId, 26, 6, p1.entry.x, p1.entry.y, 'Portal 1: The Basement'));
  m.place(P.portal('hub_portal_2', p2.mapId, 32, 6, p2.entry.x, p2.entry.y, 'Portal 2: Lot B-4'));
  m.place(P.portal('hub_portal_3', p3.mapId, 38, 6, p3.entry.x, p3.entry.y, 'Portal 3: Starlight Galleria'));
  m.place(P.portal('hub_portal_4', p4.mapId, 29, 22, p4.entry.x, p4.entry.y, 'Portal 4: Whispering Timber'));
  m.place(P.portal('hub_portal_5', p5.mapId, 35, 22, p5.entry.x, p5.entry.y, 'Portal 5: Ashen Hollow'));

  m.place({
    id: 'hub_door_p2',
    kind: 'door',
    refId: 'door',
    x: 32,
    y: 8,
    label: 'Seal: Clear Sub-Level Zero',
    doorCondition: { kind: 'enemy_defeated', placementId: p1.bossPlacementId },
  });
  m.place({
    id: 'hub_door_p3',
    kind: 'door',
    refId: 'door',
    x: 38,
    y: 8,
    label: 'Seal: Clear Lot B-4',
    doorCondition: { kind: 'enemy_defeated', placementId: p2.bossPlacementId },
  });
  m.place({
    id: 'hub_door_p4',
    kind: 'door',
    refId: 'door',
    x: 29,
    y: 20,
    label: 'Seal: Clear Starlight Galleria',
    doorCondition: { kind: 'enemy_defeated', placementId: p3.bossPlacementId },
  });
  m.place({
    id: 'hub_door_p5',
    kind: 'door',
    refId: 'door',
    x: 35,
    y: 20,
    label: 'Seal: Clear Whispering Timber',
    doorCondition: { kind: 'enemy_defeated', placementId: p4.bossPlacementId },
  });

  return m.build();
}
