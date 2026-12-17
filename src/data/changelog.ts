export const APP_VERSION = 'v3.7.0';

export interface ChangelogEntry {
  version: string;
  date: string;
  type: 'major' | 'mini' | 'fix';
  title: string;
  highlights: string[];
  downloadZip?: string;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v3.7.0',
    date: '2026-12-17',
    type: 'major',
    title: 'VoyageScript v3.7.0 — Animated Main Menu, Dynamic Combat Camera, Field Resonance & Cloudflare Co-op Relay',
    highlights: [
      '**Animated Main Menu, Play Select, Editor Hub & Settings:** Added a dedicated title screen with a fixed 45° drifting grid backdrop, separate **Play Select** and **Editor Hub** (**Create Blank** | **From Template** | **Clone & Manage**), and a unified **Settings** modal for Music/SFX, Co-op Display Name, Connection/Relay, Docs, and Changelog.',
      '**Dynamic Combat Camera, Radial HUD & Field Resonance:** Added Limbus-style drag-to-pan, skill/inspect auto-zoom, radial combat HUD, scrollable PC skill grid + hover drawer, 60fps melee Approach -> Coin Toss -> Strike sequences, sequential coin tosses with copper/gold/silver flips, signed SP color scaling, and the animated 3D Field Resonance combat backdrop.',
      '**Diagonal Slash Combat Intro & Screen-Space Motion Blur:** Added selectable Combat Intro presets (`slash` | `classic` | `instant`) with Ambush/Danger overlays, plus a Video Settings tab with combat-only screen-space motion blur.',
      '**Audio Settings, Overworld Aiming & Enemy AI:** Added independent Music & SFX sliders with `localStorage` persistence, exact 360° sword swing aiming, lazy map media preloading, smooth NPC dialogue transitions, 1s LoS chase grace, and straight-line random enemy roaming.',
      '**Cloudflare Co-op WebSocket Relay & TURN Settings:** Added a zero-API-key Cloudflare Workers + Durable Objects WebSocket relay alongside Metered.ca TURN/TURNS fallback, reliable chunked lobby handshakes, and in-lobby connection testing.',
      '**Studio, Party Menu & Native Play Mode Polish:** Added Built-in TCS Terrains & Textures browsers, inline Particles Studio tab, locked responsive Party Menu sizing, and in-app Play mode launching without blank popup windows.',
    ],
  },
  {
    version: 'v3.6.2',
    date: '2026-12-08',
    type: 'fix',
    title: 'Fix Add Hero & Add Monster Buttons in Studio',
    highlights: [
      '**Heroes & Monsters Editor Fix (`App.tsx`):** Fixed `EntityCreator` callbacks (`onChangeCharacters`, `onChangeEnemies`) writing to `scenario.heroes` and `scenario.monsters` instead of legacy `characters`/`enemies` keys so **Add Hero**, **Add Monster**, and edits/deletes update immediately.',
    ],
  },
  {
    version: 'v3.6.1',
    date: '2026-12-08',
    type: 'fix',
    title: 'Remove Project ZIP Button & vdev-1 GitHub Pages Link from Main',
    highlights: [
      '**Clean Main Build:** Removed the Project ZIP download button from `FileManager.tsx` and `ChangelogModal.tsx` on `main`.',
      '**GitHub Pages Cleanup:** Removed the `vdev-1` preview deployment and link from `.github/workflows/deploy.yml` and `README.md`, and documented not including the Project ZIP download button on `main`.',
    ],
  },
  {
    version: 'v3.6.0',
    date: '2026-12-07',
    type: 'mini',
    title: 'Standardized Hero & Monster Schema, Scopes, UI & Migration',
    highlights: [
      '**Full Hero & Monster Standardization:** Standardized TypeScript types (`Hero`, `Monster`), scenario schema (`heroes`, `monsters`, `onMonsterDefeat`, `globalMonsterDefeat`), combatant kinds (`hero` | `monster`), and canonical script scopes (`all_monsters`, `all_heroes`, `ran_monster`, `ran_hero`).',
      '**Backward-Compatible Migration (`scenarioMigration.ts`):** Legacy `.vss` scenarios, `.json` files, `.vsp` saves, and IndexedDB autosaves (`characters`, `enemies`, `onEnemyDefeat`, `globalEnemyDefeat`, `all_enemies`, `all_allies`, `character`, `enemy`) automatically migrate on load.',
      '**UI & Docs Sync:** Updated Studio, EffectBuilder dropdowns, Play Mode, and in-app Docs (`apiDocs.ts`) to consistently use Hero and Monster terminology.',
    ],
  },
  {
    version: 'v3.5.3',
    date: '2026-12-07',
    type: 'fix',
    title: 'Full-Turn Skill Cooldown Fix',
    highlights: [
      '**Full-Turn Skill Cooldowns:** Fixed `skillCooldowns` so an `N`-turn cooldown (`N`T CD) locks the skill for `N` full turns after the turn it was cast (e.g. `2T CD` cast on Turn 1 stays locked on Turns 2 & 3 and becomes usable on Turn 4, and `1T CD` locks for 1 turn instead of 0).',
    ],
  },
  {
    version: 'v3.5.2',
    date: '2026-12-07',
    type: 'fix',
    title: 'Post-Combat Joystick Lock, Intro Hint & Monster-Defeat Sorrow Fixes',
    highlights: [
      '**Post-Combat Joystick Fix:** Cleared `inspectedCombatantId` and `inspectedSkill` when exiting combat so inspecting an enemy or skill during battle no longer leaves `FloatingJoystick` disabled after combat.',
      '**Joystick Intro Persistence:** Persisted first-use joystick state in `sessionStorage` so the `"Touch & drag to move"` intro hint does not reappear every time combat ends.',
      '**TCS `globalMonsterDefeat` Sorrow (Solo v1.0.8 / Co-op v1.0.6):** Wired `globalMonsterDefeat` so when an enemy falls in combat, surviving foes receive `Sorrow` (`-3 SP` at turn start for 3 turns).',
    ],
  },
  {
    version: 'v3.5.1',
    date: '2026-12-07',
    type: 'fix',
    title: 'Ambush First-Strike & Escape Party Sync Fixes',
    highlights: [
      '**Ambush First-Strike Fix:** Approaching an enemy from behind (`player_behind`) or landing a backstab sword slash now reliably grants **Hero Ambush** (`All Heroes First`) instead of triggering `DANGER!!` or normal initiative.',
      '**Escape Party Defeat Fix:** Synced combatant hero HP/status back into party `heroes` and cleared `encounterId` across all encounter heroes when escaping combat so escaping never leaves stale `0` HP state that triggers `Party Defeated!`.',
    ],
  },
  {
    version: 'v3.5.0',
    date: '2026-12-07',
    type: 'mini',
    title: 'Author Mode (Official Scenario Publishing) & Scenario Changelog Editor',
    highlights: [
      '**Author Mode (`?author=1` / `#/author`):** Hidden from players by default and unlocked via SHA-256 passphrase + GitHub PAT (`AuthorModal.tsx`, `authorPublish.ts`). Reveals Author-only **Edit Official**, **Publish**, and **Revert** controls in the Lobby and **Publish Official** in Studio.',
      '**Hybrid Local Drafts + GitHub Publishing:** Official Scenario edits auto-save to IndexedDB (`official_overrides`) for instant Playtest/Start, and **Publish Official** commits `public/official/<id>.json` directly to `main` (and optionally `vdev-1`) so all players receive the update.',
      '**Scenario Changelog Editor:** Added a **Scenario Changelog & Update Logs** editor in Studio → **World & Lore** (`WorldEditor.tsx`) with one-click version bumping and bullet-point log editing.',
    ],
  },
  {
    version: 'v3.4.0',
    date: '2026-12-07',
    type: 'mini',
    title: 'AoE Target Confirmation, On Defeat Hooks, Sorrow & TCS Combat Rebalance',
    highlights: [
      '**AoE Skill Fix & Click-Any-Valid-Target Confirmation:** Fixed `all_monsters` / `all_heroes` skills to hit all valid targets instead of 1, and highlighted all valid targets on the battlefield for `all_monsters`, `all_heroes`, `self`, and `random_*` skills so clicking any highlighted target (or Confirm) casts the skill.',
      '**On Defeat / On Monster Defeat Lifecycle Hooks & `clear_shield`:** Added `Monster.onDefeat`, `Hero.onMonsterDefeat`, `Scenario.globalMonsterDefeat` (plus Studio EffectBuilders and runtime execution in `PlayAdventure.tsx`), and `clear_shield(scope)` so shields clear at the end of each combat.',
      '**TCS Solo (v1.0.7) & Co-op (v1.0.5) Rebalance:** Made Threshold Medic mana-restoring skills (`Resonant Barrier`, `Threshold Bastion`) cost `0 Mana` (+10 Mana on `Threshold Bastion`, +3 Mana on Heads for `Taser Probe` / `Arc Disruptor`), streamlined hero level-ups to `+HP` with 3 milestone upgrades (L3/L5/L7), buffed Miniboss & Boss HP/Shield pressure, and added the `Sorrow` status (`-3 SP` for 3 turn starts).',
    ],
  },
  {
    version: 'v3.3.2',
    date: '2026-12-06',
    type: 'fix',
    title: 'Performance Optimizations, Asset Preloading & Browser-Cached Savepoints',
    highlights: [
      '**Browser-Cached Savepoints & Load Save:** Saving at a Savepoint now stores progress directly in IndexedDB (`play_saves`), and scenarios with a cached save show a **Load Save** button next to **Start** in the Lobby (with `.vsp` download kept optional).',
      '**Instant Battle Music & Asset Preloading:** `audioEngine.preloadMediaPool()` and texture preloading run on Play Mode entry so battle music starts immediately without first-encounter buffering.',
      '**60fps Overworld & Viewport Culling:** Extracted memoized `OverworldTerrainLayer` with pre-indexed terrain backgrounds, added viewport culling for off-screen Map Entities (decorations, chests, doors, portals, shops, savepoints), lazy-loaded heavy Studio/Play chunks via `vite.config.ts` `manualChunks`, and debounced Studio autosave (400ms).',
    ],
  },
  {
    version: 'v3.3.1',
    date: '2026-12-06',
    type: 'fix',
    title: 'Render Inline Markdown in Update Log',
    highlights: [
      'Fixed `ChangelogModal.tsx` rendering literal `**bold**` and `` `code` `` markers by parsing inline bold and code spans cleanly.',
    ],
  },
  {
    version: 'v3.3.0',
    date: '2026-12-06',
    type: 'mini',
    title: 'Shop Buy/Sell/Both & Card Grid UI + TCS Tiered Monster Treasures',
    highlights: [
      '**Shop Mode Toggle (`shopMode`):** Shops in `MapEditor.tsx` can now be set to **Buy Only**, **Sell Only**, or **Both**.',
      '**Two-Step Buy / Sell Flow & Card Grid:** Opening a **Both** shop shows a **Buy Items** / **Sell Items** choice screen first before entering the responsive **Card Grid** listing, with full P2P `shop_sell` host validation & sync.',
      '**20 Unique TCS Treasures (`src/data/tcs/items.ts`):** Every normal enemy, Miniboss, and Boss across Portals 1–5 now drops its own unique treasure with tiered `sellPrice` payouts (9g in Basement up to 140g for the Hollow Architect’s Seal), and **TCS Quartermaster Depot** (`hub.ts`) uses `shopMode: \'both\'` (TCS Solo `1.0.6`, Co-op `1.0.4`).',
    ],
  },
  {
    version: 'v3.1.2',
    date: '2026-12-06',
    type: 'mini',
    title: 'Custom BGM Playlists, Compact Music Tab & Mobile Docs Dropdown',
    highlights: [
      '**Custom Playlists (`CustomBgmPlaylist`):** Create named multi-track playlists in **Media & Audio** and assign them to any Map BGM or Monster Battle BGM in `MapEditor` — picks 1 track at random to loop per map visit or encounter.',
      '**Compact Music Tab UI:** Replaced the 5 stacked full-height track pill lists under **Base Scenario Music** with compact category tabs, removable track chips, and an `+ Add track` dropdown.',
      '**Mobile-Only Docs Topic Dropdown:** Replaced the tall stacked topic sidebar in `ScriptingDocsModal.tsx` on mobile (`<=768px`) with a compact `<select>` topic dropdown + filter input, keeping the full 2-pane sidebar on tablet/desktop.',
    ],
  },
  {
    version: 'v3.0.1',
    date: '2026-12-06',
    type: 'mini',
    title: 'Shared Built-in Pixel Textures, Unique TCS Portals 2–5, Scenario Changelogs & Tabbed Docs',
    highlights: [
      '**Shared Built-in Pixel Textures (`src/data/builtinTextures.ts`):** Promoted all 30 16×16 pixel-art textures to the global Built-in Texture Library so every scenario can pick them in Map Editor, and stripped duplicate PNGs from TCS `mediaPool` to shrink scenario size.',
      '**Unique & Progressively Longer TCS Portals 2–5:** Redesigned Portals 2–5 (`56×32` Lot B-4, `64×36` Starlight Galleria, `72×40` Whispering Timber, `80×44` Ashen Hollow) with distinct floorplans while keeping Basement (`44×30`) unchanged (TCS Solo `1.0.5`, Co-op `1.0.3`).',
      '**Clickable Scenario Changelogs & Tabbed Docs:** Tapping any scenario’s `vX.Y.Z` badge in the Lobby opens its Scenario Changelog modal; Docs modal now separates **Game Guide** and **Scripting API** into top header tabs.',
    ],
  },
  {
    version: 'v3.0.0',
    date: '2026-12-06',
    type: 'major',
    title: 'VoyageScript v3.0.0 — P2P Co-op Split-World, Floating Joystick, TCS Co-op & Complete Guide',
    highlights: [
      '**Full P2P Co-op Split-World Multiplayer:** Host-authoritative WebRTC rooms, clean invite links, saved player names & in-lobby renaming, multi-map enemy/hero sync with 60fps interpolation, synced sword swings, combat animations, and coin tosses.',
      '**Co-op Combat & Boss Flow:** Mid-combat joining battle screen with SP coin-flip Ambush, Boss/Miniboss Ready Check with **Start Fight Immediately**, individual per-player **Escape**, and round-robin loot splits + item/gold transfers.',
      '**Mobile Floating Joystick & iPad Combat UI:** One-time visible activation zone + ghost hint, `pointerId` tracking, `>=95%` boundary glow, strict UI-on-top layering, compact touch skill buttons, and multi-column enemy wrapping.',
      '**Spawn Zones, TCS Co-op & Complete Docs:** Evenly spread patrols, `spawnRespawnSeconds`, `spawnDisabledWhenDefeatedId` boss-clear cleanup, 2-hero TCS Co-op Squad, and an expanded **VoyageScript Complete Guide & API Reference** covering every game system.',
    ],
  },
    {
    version: 'v2.10.0',
    date: '2026-12-06',
    type: 'major',
    title: 'VoyageScript v2.10.0 — P2P Co-op Split-World, TCS Campaigns, Particle Engine & Telemetry',
    highlights: [
      '**Serverless P2P Co-op & Split-World Multiplayer:** Added WebRTC P2P rooms with clean invite links, saved player names, multi-map monster/hero sync with 60fps interpolation, synced sword swings, coin tosses, boss ready checks, and individual co-op escape.',
      '**Official TCS & TCS Co-op Campaigns + Signed SP:** Added the Threshold Containment Services solo and 2-player co-op campaigns with multi-track random BGM playlists and signed Sanity (-45..+45).',
      '**World-Reactive NPCs, Skill Scrolls & 2D Particle Engine:** Added branching dialogue node graphs, skill scrolls (`teach_skill`), Persona-style level-up rewards, a 2D particle editor, and `.vsp` lobby savepoint validation.',
      '**Combat Inspector, Cooldowns, Loot & Mobile Controls:** Added hero/monster/skill inspectors, `cooldownTurns`, grouped spawn zones (`spawnGroups`), 2-column Party Menu, local per-player bags with loot splitting, and a mobile floating joystick.',
    ],
  },
  {
    version: 'v2.9.0',
    date: '2026-12-05',
    type: 'major',
    title: 'VoyageScript v2.9.0 — Overworld Sword Swing, Combat Transitions, Decorations & Local Variables',
    highlights: [
      '**Overworld Sword Swing & Map Decorations:** Added directional M1/joystick sword swings with animated SVG sweep and SFX, plus a 50-prop Map Decorations tab and persistent event triggers.',
      '**Combat Transitions, Victory Screen & Escape Rules:** Added two-phase combat curtain transitions, `AMBUSH!!` / `DANGER!!` header banners, escape coin tosses, and the Victory Result screen.',
      '**Monster Skill Sequences & Scripting Upgrades:** Added smart target selection, lowest HP/SP/Mana ally scopes, `dmgDealt` formula variable, `var_apply` / `var` local variables, copy/paste skills, and 6-dot drag reordering.',
    ],
  },
  {
    version: 'v2.8.0',
    date: '2026-12-04',
    type: 'major',
    title: 'VoyageScript v2.8.0 — VoyageScript Rebrand, Media Pool, Audio Engine & AI Game Master',
    highlights: [
      '**VoyageScript Rebrand & File Formats:** Rebranded to VoyageScript with `.vss` scenario archives and `.vsp` savepoint saves.',
      '**Custom Grounds, Media Pool & Audio Engine:** Added custom ground types, pixel texture painter, Media Pool (textures, SFX, music), and Web Audio + custom BGM playback.',
      '**AI Game Master Mode & Mobile Studio Overhaul:** Added AI GM (Gemini 4/3 & DeepSeek) with 2d6 oracle and live world mutations, Sanity (SP) & Mana APIs, coin flip block picker, dice formulas, and responsive mobile Studio UI.',
    ],
  },
{
    version: 'v2.7.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Wandering/LOS Chasing Enemies, Safe Spawn Zones, Shop Nodes, Scripted Drops & Astral Labyrinth',
    highlights: [
      'Enemies set to "Wander & Chase" patrol the map and chase you when in Line of Sight (7 tiles) — duck behind walls or closed doors to break aggro!',
      'Added Monster Spawn Zones (spawnCount, spawnRadius, minPlayerDist) so enemies never spawn right next to the player.',
      'Guardians offer "I\'m not ready (Step Back)"; normal enemies use SP-scaled Coin Flips for Ambush (All Heroes First) or Escape, with randomized individual turn order in normal fights.',
      'Added Merchant Shop Nodes (kind: "shop"), On-Use Script editors on Monster Loot Drops & Shop Items, and the new "Chronicles of the Astral Labyrinth" maze campaign.',
    ],
  },
  {
    version: 'v2.6.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Level & XP Scaling, Monster Loot Drops, Equippable Gear & Retreat Prompt',
    highlights: [
      'Removed legacy STR/DEX/CON/INT/WIS/CHA stats in favor of Level + XP scaling with editable formulas (XP to Next Level, HP Gain/Level, Dmg Bonus/Level) in Rules.',
      'Enemies now have Level, XP Reward, Gold Reward, and configurable Loot Drops (including Weapons with +Atk and Armor with +AC that can be equipped on Heroes from the Bag).',
      'Approaching any enemy (including Direct Fight guards/bosses) now offers an "I\'m not ready (Step Back)" option to retreat to your previous tile.',
    ],
  },
  {
    version: 'v2.5.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Conditional Locked Doors, Python-Dict Variables & 10-Area Mega Campaign',
    highlights: [
      'Added Conditional Locked Doors (kind: "door") in Map Editor & Play Mode that unlock via Key/Item (with optional key consumption), Monster/Boss Defeated, Event Resolved, or Global Variable/Dict checks.',
      'Replaced Potency & Count with Python-style Dictionary variables (e.g. target.Burn["dmg"] += 3, dmg(10 * Burn["dmg"], target)) and fixed sticky iPad/touch hover highlights.',
      'Added a massive new 10-area showcase campaign: "The Shattered Crown of Aethelgard" featuring 4 Heroes, 12 Enemies, 10 Chests, Locked Doors, and Python-Dict mechanics.',
    ],
  },
  {
    version: 'v2.4.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Full-Width Workspace & Enhanced Event Trigger Editor',
    highlights: [
      'Removed the right-hand Luck Dice & Coin Toss / Session Log side panel so the Map Editor and workspace tabs use the full screen width.',
      'New Event Triggers now start with 0 actions (narrative-only) and show a Continue button in Play Mode.',
      'Added "+ Add Action" presets (Direct Action, Luck d20, Coin Toss, Combat Action), action deletion, and On-Event / On-Success / On-Fail enemy combat pickers.',
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Interactive Ally & Monster Target Selection',
    highlights: [
      'Clicking a single-target skill (single_enemy or single_ally) or using an item in combat now prompts you to click the exact Ally or Monster token you want to target.',
      'Using an item from the Bag on the Map Screen lets you pick which party member receives the effect.',
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-12-03',
    type: 'mini',
    title: '8-Area Extended Campaign & New Script Functions (cure, revive, give_gold)',
    highlights: [
      'Added cure("var"|"all", scope), revive(hp, scope), and give_gold(n)/take_gold(n) to the Python script engine, visual blocks, autocomplete, and API Docs.',
      'Expanded Chronicles of Emberfall into an 8-area campaign (Oakhaven Outpost, Whispering Woods, Moonlit Ruins, Ashen Crossroads, Obsidian Cavern, Sunken Foundry, Inner Forge, Emberfall Sanctum) with 8 enemy types and 6 chests.',
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'New 10-Minute Showcase Campaign: Chronicles of Emberfall',
    highlights: [
      'Added a built-in 3-area campaign ("Chronicles of Emberfall") with 3 heroes, 4 enemy types, multi-enemy nodes, ambush vs direct fights, SP/Mana skills, melee/magic/ranged animations, Burn/Bleed/Sanity/Doom variables, and item checks.',
    ],
  },
  {
    version: 'v2.0.1',
    date: '2026-12-03',
    type: 'fix',
    title: 'Fix Monster Turn Freeze & Visual Monster AI',
    highlights: [
      'Fixed an animation timing bug where enemies could get stuck on "is acting..." after a player attack.',
      'Monster turns now display the enemy skill bar with an animated cursor that glides to and clicks the chosen skill, highlights the target hero, and shows floating HP/Shield popups.',
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-12-03',
    type: 'major',
    title: 'Fullscreen Playfield & Battle Screen Revamp',
    highlights: [
      'Play Mode is now a true 100vw × 100vh fullscreen experience; removed the manual Dice/Coin tray.',
      'Map Screen features floating Area Name (top-left), Notifications + expandable Bag (top-right), Party Stats (bottom-left), and a player-centered camera supporting maps up to 100×100.',
      'Map Editor now supports map dimensions up to 100×100 with a Zoom slider.',
      'Battle Screen revamped with left-side Party tokens, right-side Monster tokens, active-turn ring indicator, hover stat/stack tooltips (Burn, Bleed, Buffs, AC, SP), and bottom-center Active Player HP/SP + Usable Skills bar.',
      'Added configurable Max SP / Mana, SP Regen / Turn, and Skill Attack Type (Melee Slide, Ranged Bolt, Magic Spell, Support Aura) + SP Cost in the Scenario Editor.',
    ],
  },
  {
    version: 'v1.5.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'Unified Monster Nodes & Clean Terminology',
    highlights: [
      'Replaced individual enemy brushes in Map Editor with a single Monster Node brush.',
      'Click any Monster Node on the map to configure multiple enemies in the encounter and toggle Ambushable on/off.',
      'Removed all external game references from UI labels, docs, and changelog.',
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'VS Code Scripting QoL & Context-Aware Autocomplete',
    highlights: [
      'Parameter-aware autocomplete now pops up immediately inside function arguments (e.g., dmg(5..8, |) suggests target, self, all_enemies, all_allies) and shows a live signature hint bar.',
      'Context-aware suggestions added for all functions: dmg/deal/heal/shield, buff, add_stack/set_stack, add_var/set_var, deal_var, has_item/give_item/take_item, flip_coins, log, and if/elif conditions.',
      'Added VS Code editor QoL: auto-closing ( ) and quotes (" / \'), selection wrapping, skip-over closing chars, Backspace pair deletion, smart Enter auto-indent after :, and Ctrl+Space manual trigger.',
    ],
  },
  {
    version: 'v1.3.1',
    date: '2026-12-03',
    type: 'fix',
    title: 'Remove Duplicate Docs Button',
    highlights: [
      'Removed the duplicate Docs / Script Docs button from the File Manager and Studio headers.',
    ],
  },
  {
    version: 'v1.3.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'Reworked Portals & World Portal Graph',
    highlights: [
      'Replaced per-area portal brushes with a single Portal brush in Map Editor.',
      'Placed portals auto-name uniquely (Portal 1, Portal 2...) and enforce unique names per map.',
      'Added the World Portal Graph modal: drag wires from any Portal OUT pin to another Map Area or Portal IN pin.',
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'Roblox-Style Creator Scripting API Reference',
    highlights: [
      'Upgraded the Docs modal into a 2-pane Roblox Creator Docs-style API Reference.',
      'Added live API search, categorized sidebar, function signatures, parameter tables, and one-click Copy buttons for every function, condition, stack, and property.',
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'Scripting Documentation Modal',
    highlights: [
      'Added a dedicated "Docs" button in the File Manager, Studio header, and Script Builder.',
      'Includes full Python-style reference for dmg/heal/shield formulas, if/elif/else, Potency & Count stacks, item checks, and weighted coin flips.',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-12-03',
    type: 'major',
    title: 'VoyageScript — Full Release',
    highlights: [
      'Scenario File Manager landing page with Blank Template, Starter Clone, and Folder/ZIP import & export.',
      'Seamless 2D multi-area Game Map with WASD/Arrow movement, Area Portals, and Map-Triggered Event Popups.',
      'Tactical Combat UI with Sneak/Ambush vs. Direct Fight enemies, On Combat/Turn Start & End hooks, and auto-executing skills.',
      'Potency & Count stacks, Global/Local variables, stack-weighted multi-coin flips, and adjustable Scenario Rules.',
      'Node-Graph Visual Scripting Popup with draggable Bezier wires + Python-style Script Editor with VS Code-style prefix autocomplete and unified dmg()/heal()/shield() formulas.',
      'Animated Dice Roll (d4–d100 + custom sides) and Coin Toss visuals.',
    ],
  },
];
