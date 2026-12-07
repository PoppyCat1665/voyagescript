/**
 * Assembles the complete "Threshold Containment Services: Field Trainee" Scenario,
 * preserving any existing audio/customTerrains from a base `.vss` (e.g. `untitled-scenario(1).vss`).
 */
import type { DialogueTree, Scenario } from '../../types/scenario';
import {
  buildTcsHooks,
  buildTcsMusicAssets,
  buildTcsParticles,
  buildTcsRules,
  TCS_VARIABLES,
} from './core';
import { HUB_HERO_SPAWN, HUB_ID } from './contract';
import { HERO_SUPPORT, HERO_VANGUARD } from './coopHeroes';
import { HERO_TRAINEE } from './hero';
import { buildHubMap, HUB_CHESTS, HUB_DIALOGUES, HUB_NPCS } from './hub';
import { P } from './lib';
import { buildPortal1 } from './portal1';
import { buildPortal2 } from './portal2';
import { buildPortal3 } from './portal3';
import { buildPortal4 } from './portal4';
import { buildPortal5 } from './portal5';
import { TCS_TERRAINS } from './tiles';

const WORLD_MARKDOWN = `# Threshold Containment Services (TCS)

You are a newly hired **Field Trainee** fresh out of TCS basic training. Five pocket-dimension breaches have opened in the Containment Hall of your facility:

1. **The Basement** (*Sub-Level Zero*)
2. **The Empty Parking Lot** (*Lot B-4*)
3. **The Abandoned Mall** (*Starlight Galleria*)
4. **The Deep Forest** (*Whispering Timber*)
5. **The Graveyard** (*Ashen Hollow* — Final Breach)

## Field Rules
- **Normal World (TCS Hub)** is 100% threat-free. Visit **Medic Ortiz** in the Infirmary for full triage and SP reset, **Quartermaster Mags** for supplies and upgraded batons, and **Save Terminals** to download \`.vsp\` backups.
- **Sanity / Poise (SP)** ranges from **-45 to +45** (starts at 0). Coin Heads% = \`50 + SP\`.
- **Ambush** patrols to start at **+10 SP**; getting caught in **Danger** starts you at **-10 SP**.
- **Guard** mitigates damage and restores Mana, but does **not** recover SP.
- Build **Resonance** with Baton Strikes and Salt-Line Guard, then spend it on **Containment Net**, **Cascade Baton**, or **Resonance Haymaker**.
`;

export function buildTcsScenario(base?: Partial<Scenario>): Scenario {
  const portals = [
    buildPortal1(),
    buildPortal2(),
    buildPortal3(),
    buildPortal4(),
    buildPortal5(),
  ];

  const hubMap = buildHubMap();
  const maps = [hubMap, ...portals.map((p) => p.map)];

  const allDialogues: DialogueTree[] = [
    ...HUB_DIALOGUES,
    ...portals.flatMap((p) => p.dialogues),
  ];
  const dialogues: Record<string, DialogueTree> = {};
  for (const d of allDialogues) {
    dialogues[d.id] = d;
  }

  // Preserve base custom terrains (e.g. author's "Ground 1") and append TCS terrains without duplicates
  const seenTerrains = new Set<string>();
  const customTerrains = [...(base?.customTerrains ?? []), ...TCS_TERRAINS].filter((t) => {
    if (seenTerrains.has(t.id)) return false;
    seenTerrains.add(t.id);
    return true;
  });

  // Preserve base mediaPool (base64 tracks when packing .vss) and fall back to static ./audio/tcs/*.mp3
  // (Built-in pixel textures are resolved globally via BUILTIN_TEXTURES to keep scenario size small.)
  const seenMedia = new Set<string>();
  const mediaPool = [
    ...(base?.mediaPool ?? []),
    ...buildTcsMusicAssets(),
  ].filter((m) => {
    if (seenMedia.has(m.id)) return false;
    seenMedia.add(m.id);
    return true;
  });

  const hooks = buildTcsHooks();

  return {
    meta: {
      id: base?.meta?.id || 'scn_tcs_field_trainee',
      name: 'Threshold Containment Services: Field Trainee',
      author: base?.meta?.author || 'TCS Operations',
      version: '1.0.10',
      summary:
        'A 1–1.5 hour solo pocket-dimension dungeon campaign. Clear 5 progressive breaches from Sub-Level Zero to Ashen Hollow.',
      changelog: [
        {
          version: '1.0.10',
          date: '2026-12-07',
          title: 'All-Hero Ambush SP Boost',
          changes: [
            'Updated `globalHeroAmbush` so ambushing grants +SP to `all_heroes` instead of only the lead hero (`self`).',
          ],
        },
        {
          version: '1.0.9',
          date: '2026-12-07',
          title: 'Hero & Monster Schema Standardization',
          changes: [
            'Updated scenario data to the standardized `heroes`, `monsters`, and `globalMonsterDefeat` (`all_monsters`) schema.',
          ],
        },
        {
          version: '1.0.8',
          date: '2026-12-07',
          title: 'Global Monster Defeat Sorrow',
          changes: [
            'Wired `globalMonsterDefeat` so whenever an enemy is defeated in combat, surviving foes are afflicted with Sorrow (-3 SP at turn start for 3 turns).',
          ],
        },
        {
          version: '1.0.7',
          date: '2026-12-07',
          title: 'Milestone Level-Ups, Boss Rebalance & Sorrow Status',
          changes: [
            'Streamlined level-ups to +HP per level with 3 milestone skill upgrades at Levels 3, 5, and 7.',
            'Buffed Miniboss and Main Boss HP and Shield pressure across Portals 1–5 for longer, more tactical boss encounters.',
            'Added the Sorrow status (-3 SP at turn start for 3 turns) to Portal 2–5 bosses and Ashen Revenant On Defeat.',
            'Shields now clear automatically at the end of each combat encounter.',
          ],
        },
        {
          version: '1.0.6',
          date: '2026-12-06',
          title: 'Unique Monster Treasures & Quartermaster Buy/Sell Shop',
          changes: [
            'Added 20 unique, portal-tiered treasure drops across all Portal 1–5 enemies, Minibosses, and Bosses (selling from 9g up to 140g).',
            'Enabled Buy & Sell mode on the TCS Quartermaster Depot so trainees can sell containment treasures for higher payouts.',
          ],
        },
        {
          version: '1.0.5',
          date: '2026-12-06',
          title: 'Shared Built-in Pixel Textures & Smaller Scenario Size',
          changes: [
            'Promoted all 30 TCS 16×16 pixel-art textures to the global Built-in Texture Library so every scenario can use them in Map Editor.',
            'Removed duplicate embedded texture PNGs from TCS mediaPool, reducing scenario size.',
          ],
        },
        {
          version: '1.0.4',
          date: '2026-12-06',
          title: 'Unique & Progressively Longer Portal Layouts',
          changes: [
            'Kept Portal 1 (Basement, 44×30) unchanged while redesigning Portals 2–5 with distinct floorplans and increasing lengths.',
          ],
        },
        {
          version: '1.0.2',
          date: '2026-12-06',
          title: 'Boss-Clear Zone Cleanup',
          changes: [
            'Linked Portal 1–5 patrol spawn zones to their Main Bosses so defeating the Portal Boss clears remaining zone enemies and stops respawns.',
          ],
        },
        {
          version: '1.0.0',
          date: '2026-12-05',
          title: 'Initial Solo Campaign Release',
          changes: [
            'Released Threshold Containment Services: Field Trainee across 5 progressive breach portals and the TCS Hub.',
          ],
        },
      ],
    },
    worldMarkdown: WORLD_MARKDOWN,
    heroes: [HERO_TRAINEE],
    monsters: portals.flatMap((p) => p.enemies),
    chests: [...HUB_CHESTS, ...portals.flatMap((p) => p.chests)],
    maps,
    customTerrains,
    mediaPool,
    particles: { ...(base?.particles ?? {}), ...buildTcsParticles() },
    variables: TCS_VARIABLES,
    rules: buildTcsRules(),
    npcs: [...HUB_NPCS, ...portals.flatMap((p) => p.npcs)],
    dialogues,
    globalTurnStart: hooks.globalTurnStart,
    globalTurnEnd: hooks.globalTurnEnd,
    globalCombatStart: hooks.globalCombatStart,
    globalCombatEnd: hooks.globalCombatEnd,
    globalHeroAmbush: hooks.globalHeroAmbush,
    globalEnemyDanger: hooks.globalEnemyDanger,
    globalMonsterDefeat: hooks.globalMonsterDefeat,
  };
}

export const TCS_CAMPAIGN: Scenario = buildTcsScenario();

export function buildTcsCoopScenario(base?: Partial<Scenario>): Scenario {
  const solo = buildTcsScenario(base);
  const maps = (solo.maps ?? []).map((m) => {
    if (m.id !== HUB_ID) return m;
    const updatedPlacements = m.placements.map((pl) =>
      pl.kind === 'hero' ? { ...pl, refId: HERO_VANGUARD.id, label: HERO_VANGUARD.name } : pl
    );
    updatedPlacements.push(
      P.hero('hub_hero_2', HERO_SUPPORT.id, HUB_HERO_SPAWN.x + 1, HUB_HERO_SPAWN.y)
    );
    updatedPlacements[updatedPlacements.length - 1].label = HERO_SUPPORT.name;
    return { ...m, placements: updatedPlacements };
  });

  return {
    ...solo,
    meta: {
      id: 'scn_tcs_coop_squad',
      name: 'Threshold Containment Services: Co-op Squad',
      author: solo.meta.author,
      version: '1.0.8',
      summary:
        '2-Player Co-op edition of TCS! Team up as Breach Vanguard (Attacker) & Threshold Medic (Support) across all 5 pocket-dimension breaches.',
      changelog: [
        {
          version: '1.0.8',
          date: '2026-12-07',
          title: 'All-Hero Ambush SP Boost',
          changes: [
            'Updated `globalHeroAmbush` so ambushing grants +SP to `all_heroes` (both Vanguard and Medic) instead of only the lead hero (`self`).',
          ],
        },
        {
          version: '1.0.7',
          date: '2026-12-07',
          title: 'Hero & Monster Schema Standardization',
          changes: [
            'Updated scenario data to the standardized `heroes`, `monsters`, and `globalMonsterDefeat` (`all_monsters`) schema.',
          ],
        },
        {
          version: '1.0.6',
          date: '2026-12-07',
          title: 'Global Monster Defeat Sorrow',
          changes: [
            'Wired `globalMonsterDefeat` so whenever an enemy is defeated in combat, surviving foes are afflicted with Sorrow (-3 SP at turn start for 3 turns).',
          ],
        },
        {
          version: '1.0.5',
          date: '2026-12-07',
          title: 'AoE Fixes, Free Mana-Restoring Skills & Boss Rebalance',
          changes: [
            'Fixed all AoE skills (Rending Sweep, Executioner Cleave, Stabilizing Pulse, Resonant Barrier, Sanctuary Beacon, Threshold Bastion, Containment Lockdown) to hit all valid targets.',
            'Made Resonant Barrier and Threshold Bastion cost 0 Mana (Threshold Bastion also restores +10 Mana to self), and added +3 Mana on Heads to Taser Probe and Arc Disruptor.',
            'Streamlined level-ups to +HP per level with 3 milestone skill upgrades at L3, L5, and L7, and buffed Miniboss/Boss HP and Sorrow pressure.',
          ],
        },
        {
          version: '1.0.4',
          date: '2026-12-06',
          title: 'Unique Monster Treasures & Quartermaster Buy/Sell Shop',
          changes: [
            'All Portal 1–5 enemies, Minibosses, and Bosses now drop unique tiered treasures (9g–140g) that can be sold at the TCS Quartermaster Depot.',
          ],
        },
        {
          version: '1.0.3',
          date: '2026-12-06',
          title: 'Shared Built-in Pixel Textures & Smaller Scenario Size',
          changes: [
            'Uses the global Built-in Pixel Texture Library instead of embedding 30 duplicate PNGs in mediaPool, reducing scenario size.',
          ],
        },
        {
          version: '1.0.2',
          date: '2026-12-06',
          title: 'Unique & Progressively Longer Portal Layouts',
          changes: [
            'Updated Portals 2–5 to the new unique, progressively longer floorplans (56×32 up to 80×44) while keeping Basement (44×30) unchanged.',
            'Synced boss-clear spawn zone cleanup across all 5 portals.',
          ],
        },
        {
          version: '1.0.0',
          date: '2026-12-06',
          title: 'Initial Co-op Squad Release',
          changes: [
            'Released 2-Player Co-op Squad edition featuring Breach Vanguard (Attacker) and Threshold Medic (Support).',
          ],
        },
      ],
    },
    heroes: [HERO_VANGUARD, HERO_SUPPORT],
    maps,
  };
}

export const TCS_COOP_CAMPAIGN: Scenario = buildTcsCoopScenario();
