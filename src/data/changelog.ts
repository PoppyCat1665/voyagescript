export const APP_VERSION = 'v3.3.2';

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
    title: 'Shop Buy/Sell/Both & Card Grid UI + TCS Tiered Enemy Treasures',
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
      '**Custom Playlists (`CustomBgmPlaylist`):** Create named multi-track playlists in **Media & Audio** and assign them to any Map BGM or Enemy Battle BGM in `MapEditor` — picks 1 track at random to loop per map visit or encounter.',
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
    version: 'v2.10.0-dev51',
    date: '2026-12-06',
    type: 'mini',
    title: 'Stop Spawn Zones & Clear Zone Enemies When Linked Boss Is Defeated',
    highlights: [
      'Added `spawnDisabledWhenDefeatedId` to `MapPlacement` and a **Stop When Defeated** selector in `MapEditor.tsx` for `spawn_zone` nodes.',
      'When the linked Boss/Enemy is defeated, `PlayAdventure.tsx` immediately removes all existing roaming enemies from that `spawn_zone` and stops future respawns.',
      'Linked TCS Portals 1–5 patrol zones to their respective Portal Main Bosses (TCS scenario v1.0.2).',
    ],
  },
  {
    version: 'v2.10.0-dev50',
    date: '2026-12-06',
    type: 'mini',
    title: 'Multiplayer Boss / Miniboss Ready Check with Start Immediately Option',
    highlights: [
      'Pressing **Engage & Fight!** on a Boss or Miniboss in multiplayer now opens a synchronized **Boss Ready Check** (`bossReadyCheck` + `BossReadyIntent`) showing who is ready and waiting for other players.',
      'Includes a **Start Fight Immediately** button so ready players can launch the fight right away without waiting.',
    ],
  },
  {
    version: 'v2.10.0-dev49',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Peer Sword Swing Playing Twice Locally',
    highlights: [
      'Prevented Peer’s local hero token from falling back to the Host-echoed `swordSwings` entry after the local `swordSwing` animation ended, so sword swings play once instead of twice.',
    ],
  },
  {
    version: 'v2.10.0-dev48',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Cross-Map Sword Swing Pulls & Add Individual Co-op Escape',
    highlights: [
      'Filtered `swingSword` and `createEncounterFromProximity()` by `mapId` so swinging a sword no longer hits or pulls enemies from other maps, and routed Peer sword-swing hits authoritatively through Host `SwordSwingIntent`.',
      'Enabled the **Escape** button for both Host and Peers (`CombatActionIntent` `{ kind: "escape" }`); escaping now removes only the escaping player from combat so remaining teammates keep fighting.',
    ],
  },
  {
    version: 'v2.10.0-dev47',
    date: '2026-12-06',
    type: 'fix',
    title: 'Wait for Coin Toss Before Executing Peer Attack Animation',
    highlights: [
      'Chained `playLuckAnimation` -> `playSkillAnimation` -> `runLifecycleAndAdvance` sequentially for Peer `CombatActionIntent` skills and background Auto-AI so the coin toss finishes before the attack animation and damage apply.',
    ],
  },
  {
    version: 'v2.10.0-dev46',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Peer Coin Toss & Attack Animation Sync Across All Paths',
    highlights: [
      'Removed cross-device clock skew check (`Date.now() - .at < 2500`) in `applyWorldSnapshot` and resolved pending-joiner encounter IDs directly from `snap.encounters`.',
      'Broadcast `lastLuckAnim` and `lastCombatAnim` from Host `CombatActionIntent` (Peer skills) and background Auto-AI (Peer-only encounters) so Peers see every coin toss, dice roll, and attack animation.',
    ],
  },
  {
    version: 'v2.10.0-dev45',
    date: '2026-12-06',
    type: 'fix',
    title: 'Remove Redundant Mid-Combat Join Dismiss Bar',
    highlights: [
      'Removed the redundant dismissible `activeAmbushEvent` bar above the combat skill bar now that join coin tosses display in the center-screen coin animation and top banner.',
    ],
  },
  {
    version: 'v2.10.0-dev44',
    date: '2026-12-06',
    type: 'mini',
    title: 'Center-Screen Coin Toss Animation for Mid-Combat Joiners',
    highlights: [
      'When a player joins an active battle mid-combat, all players in that encounter now see the large center-screen spinning coin toss (`luckAnim`) showing the Heads/Tails Ambush result.',
    ],
  },
  {
    version: 'v2.10.0-dev43',
    date: '2026-12-06',
    type: 'fix',
    title: 'Sync Combat Coin Toss & Dice Roll Animations Across Peers',
    highlights: [
      'Added `WorldSnapshot.lastLuckAnim` so Host and Peers see each other’s combat coin toss and dice roll animations in real time.',
    ],
  },
  {
    version: 'v2.10.0-dev42',
    date: '2026-12-06',
    type: 'fix',
    title: 'Dialogue Peeker Sync/Lock, Spread Enemy Spawns, & iPad Combat Layout',
    highlights: [
      'Synced `NpcDialogueOverlay` typewriter progress to `session.updatedAt` so re-entering proximity resumes where the initiator is, and removed all peeker skip/control actions.',
      'Added `pickSpreadCandidate()` for `spawn_zone` placement and respawns so enemies spread evenly instead of clustering on the same spot.',
      'Wrapped combat enemies into multi-column grids when >3 enemies are present and used compact skill buttons (`isCompactTouch`) across all touch/iPad devices.',
    ],
  },
  {
    version: 'v2.10.0-dev41',
    date: '2026-12-06',
    type: 'fix',
    title: 'Sync Sword Swings, Attack Animations, Pending-Joiner Battle Screen, BGM, & Ambush Banner',
    highlights: [
      'Synced free-roam sword swings (`SwordSwingIntent` + `WorldSnapshot.swordSwings`) and combat attack animations (`WorldSnapshot.lastCombatAnim`) so Host and Peers see each other’s swings and battle animations.',
      'Stepping onto an active battle tile now immediately opens the battle screen in a waiting state ("Joining after the current action completes...") while queued in `pendingJoiners`.',
      'Stored `musicContext` on `CombatEncounter` so Peers and mid-combat joiners play the exact Boss / Ambush / Danger / Battle BGM.',
      'Broadcast the Ambush/Join banner and `AMBUSH!!` entry tag so joining players see the ambush text at the top of the screen.',
    ],
  },
  {
    version: 'v2.10.0-dev40',
    date: '2026-12-06',
    type: 'fix',
    title: 'Split-World Multi-Map Enemy Tracking, Peer Aggro, & Smooth 60fps Interpolation',
    highlights: [
      'Added `mapId` to `AiLiveEnemyInstance` and initialized/ticked enemies across all `liveMaps` occupied by heroes in Host mode, so enemies no longer leak onto a Peer’s screen when Host and Peer are on different maps.',
      'Updated Host `tickFreeRoamEnemies` and `hasLineOfSight` to tick every map with a free-roaming hero so enemies on a Peer’s map properly see, chase, and engage the Peer even when the Host is elsewhere.',
      'Added smooth linear CSS interpolation (`100–110ms`) for remote hero tokens and Peer-side enemy tokens so 10Hz network updates glide smoothly instead of stepping choppily.',
    ],
  },
  {
    version: 'v2.10.0-dev39',
    date: '2026-12-06',
    type: 'mini',
    title: 'Mobile Floating Joystick with First-Touch Zone & Boundary Feedback',
    highlights: [
      'Replaced the fixed bottom-left joystick with `FloatingJoystick.tsx` (`maxRadius: 55px`, 10% deadzone, clamped thumb knob, `pointerId` multi-touch isolation, and 0.15s fade-out on release).',
      'Added a one-time visible bottom-left activation zone + pulsing ghost joystick hint on initial load that permanently fades out (`0.25s`) on first touch.',
      'Added >=95% boundary ring glow/brightening feedback and strict `zIndex: 17` stacking below all HUD elements, action buttons, and modals.',
    ],
  },
  {
    version: 'v2.10.0-dev38',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Peer Movement Teleporting & WebRTC Snapshot Bloat',
    highlights: [
      'Stopped sending full `liveMaps`, `liveEnemiesCatalog`, `liveChests`, `liveCustomTerrains`, and `logs` on every Host movement/patrol `WorldSnapshot` tick (`includeStaticWorld: false` at 10Hz), eliminating WebRTC DataChannel congestion.',
      'Updated peer `applyWorldSnapshot()` reconciliation in `PlayAdventure.tsx` so active peer movement is not snapped backwards by in-flight latency; only snaps on map change, combat entry, >4 tile desync, or >0.35 tile idle drift after 450ms.',
      'Added trailing `MoveIntent` flush when a peer stops moving so the Host always receives the exact final resting position.',
    ],
  },
  {
    version: 'v2.10.0-dev37',
    date: '2026-12-06',
    type: 'fix',
    title: 'Persist Player Name Immediately While Typing',
    highlights: [
      'Saved `joinNameInput` to `localStorage` (`voyagescript_player_name`) immediately on change in the Home bar and Join Room modal so refreshing the page preserves the entered name.',
    ],
  },
  {
    version: 'v2.10.0-dev36',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix P2P Invite Links & Add Saved Player Name / In-Lobby Rename',
    highlights: [
      'Fixed `buildInviteUrl()` in `p2pTransport.ts` to strip `role=host` and `name=` query params so invite links always join as a Peer instead of opening a separate 1-player Host room.',
      'Added a pre-join "Join Co-op Room" name confirmation screen when opening an invite link, pre-filled from `localStorage` (`voyagescript_player_name`).',
      'Added inline name editing in `MultiplayerLobby` (for both Host and Peers) without reconnecting the WebRTC session, and persisted player names across sessions.',
    ],
  },
  {
    version: 'v2.10.0-dev35',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Spawn Zone Respawn Counting Defeated Enemies',
    highlights: [
      'Fixed `PlayAdventure.tsx` `spawn_zone` respawn timer counting defeated enemies still in `liveEnemiesRef` instead of filtering out `defeatedPlacementIds`, and cleared respawned slot IDs from `defeatedPlacementIds` so defeated patrols actually respawn after `spawnRespawnSeconds`.',
    ],
  },
  {
    version: 'v2.10.0-dev34',
    date: '2026-12-06',
    type: 'mini',
    title: 'New Official 2-Player Co-op Scenario: TCS Co-op Squad',
    highlights: [
      'Added **Threshold Containment Services: Co-op Squad** (`TCS_COOP_CAMPAIGN`, `src/data/tcs/coopHeroes.ts`) to Official Scenarios with 2 specialized heroes and 2 Hub spawns:',
      '**Breach Vanguard** (Attacker): Multi-coin kinetic baton combos (`Overdrive Combo`), `Thermite Charge` / `Napalm Breach` Burn pressure, `Rending Sweep` / `Executioner Cleave` AoE Bleed, and `+ATK` stances.',
      '**Threshold Medic** (Support): `Field Triage` / `Trauma Surge` ally heals + status cures + SP restoration, `Aegis Ward` / `Threshold Bastion` squad shields + Resonance buffs, `Stabilizing Pulse` / `Sanctuary Beacon` party healing, and `Dampening Field` / `Containment Lockdown` enemy ATK/SP debuffs.',
    ],
  },
  {
    version: 'v2.10.0-dev33',
    date: '2026-12-06',
    type: 'mini',
    title: 'Guardian Level Warning in Fight / Retreat Prompt',
    highlights: [
      'Added a red level warning banner in the Guardian Fight / Retreat modal (`PlayAdventure.tsx`) whenever a Miniboss or Boss (`!isAmbushable`) has a higher level than the party (`enemyLevel > heroLevel`).',
    ],
  },
  {
    version: 'v2.10.0-dev32',
    date: '2026-12-06',
    type: 'mini',
    title: 'Spawn Zone Respawn Frequency (`spawnRespawnSeconds`)',
    highlights: [
      'Added `spawnRespawnSeconds` to `MapPlacement` (`scenario.ts`), `MapEditor.tsx`, and `PlayAdventure.tsx`: when `> 0`, an Enemy Spawn Zone spawns up to `spawnCount` enemies initially and respawns 1 replacement enemy every `N` seconds relative to the zone node while exploring until back at `spawnCount`.',
      'Updated Threshold Containment Services (`v1.0.1`, Portals 1–5) patrol spawn zones with a 20-second respawn frequency.',
    ],
  },
  {
    version: 'v2.10.0-dev31',
    date: '2026-12-06',
    type: 'mini',
    title: 'Show All 3 Bars (HP, SP, MP) in Bag Use-on-Hero Picker',
    highlights: [
      'Updated the `Use on Hero` consumable picker in `PartyMenuModal.tsx` to display HP, SP (with signed `minSp` scaling via `computeSpBarPct`), and MP values alongside all 3 resource bars.',
    ],
  },
  {
    version: 'v2.10.0-dev30',
    date: '2026-12-06',
    type: 'mini',
    title: 'Grouped Enemy Spawn Zones (spawnGroups) & TCS Patrol Conversion',
    highlights: [
      'Spawn Zone Enemy Groups (`MapPlacement.spawnGroups`, `PlayAdventure.tsx`, `MapEditor.tsx`): Enemy Spawn Zones now support multi-enemy encounter groups (`spawnGroups?: string[][]`), custom terrain passability checks when picking spawn tiles, and a Spawn Groups editor in Studio.',
      'TCS Portals 1–5: Converted all roaming dungeon patrols into `spawn_zone` placements with `spawnGroups` while keeping Minibosses and Main Bosses as stationary guardians.',
    ],
  },
  {
    version: 'v2.10.0-dev29',
    date: '2026-12-06',
    type: 'mini',
    title: 'Remove Luck Strike Button & Clarify Additive Burn/Bleed Labels',
    highlights: [
      'Removed the standalone `Luck Strike` button from the combat action bar in `PlayAdventure.tsx`.',
      'Updated `formatEffectBlockTree` (`scriptCodec.ts`) to clearly label additive status effects (e.g. `Add Burn (dmg: +2, count: +2)`) vs `Set`, matching the engine’s additive stacking behavior.',
    ],
  },
  {
    version: 'v2.10.0-dev28',
    date: '2026-12-06',
    type: 'fix',
    title: 'Implement Skill Cooldowns (cooldownTurns) in Combat Engine & UI',
    highlights: [
      'Added per-combatant `skillCooldowns` tracking (`CombatantState.skillCooldowns` in `scenario.ts`) and turn-based cooldown ticking in `PlayAdventure.tsx` so skills with `cooldownTurns` (e.g. `Field Dressing`, `Containment Net`, `Triage Protocol`) actually go on cooldown when cast.',
      'Hero skill cards now display `XT CD` (gold) when ready and `CD XT` (red, disabled) while on cooldown, enforced across single-player, enemy AI, and P2P multiplayer.',
    ],
  },
  {
    version: 'v2.10.0-dev27',
    date: '2026-12-06',
    type: 'mini',
    title: 'Hero & Enemy Combatant Inspector with Active Status Effects',
    highlights: [
      'Unified Combatant Inspector (`PlayAdventure.tsx`): Clicking either a Hero or an Enemy in combat (when not targeting a skill or item) opens the Inspector modal showing live HP/SP/MP/Shield, active status effects & key-values (e.g. `Burn: dmg: 2, count: 2`, `Bleed`, `Resonance`, `ATK` buffs), and skills with Effect Block breakdowns (enemy skills stay `???` until used).',
    ],
  },
  {
    version: 'v2.10.0-dev26',
    date: '2026-12-06',
    type: 'mini',
    title: 'Click-to-Inspect Enemy Skill Discovery',
    highlights: [
      'Clicking an enemy in combat (when not targeting a skill or item) now targets it and opens the Enemy Inspector modal (`PlayAdventure.tsx`), showing live HP/SP/Shield and its skill list.',
      'Enemy skills stay hidden (`???`) until the enemy uses them in combat, at which point they are permanently learned for that enemy type (`revealedEnemySkills` persisted across encounters and `.vsp` saves) with full Effect Block breakdowns.',
    ],
  },
  {
    version: 'v2.10.0-dev25',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Enemy AI Shield Spam & Self-Targeting on Enemy Attack Skills',
    highlights: [
      'Fixed `enemy()` in `src/data/tcs/lib.ts` normalizing enemy offensive skill targets from `single_monster` to `single_hero` so enemies never attack their own allies.',
      'Fixed `PlayAdventure.tsx` enemy AI so defensive heal/shield skills are not spammed every turn when below 60% HP (only considered when unshielded with a 45% chance) and damage-dealing skills always target heroes.',
    ],
  },
  {
    version: 'v2.10.0-dev24',
    date: '2026-12-06',
    type: 'mini',
    title: 'Combat Skill ? Inspector (Effect Block Breakdown)',
    highlights: [
      'Added a `?` button on every hero skill card in combat (`PlayAdventure.tsx`) that opens a Skill Inspector modal displaying its description, costs/cooldown, and a human-readable indented Effect Block tree (`formatEffectBlockTree` in `scriptCodec.ts`) without casting the skill.',
    ],
  },
  {
    version: 'v2.10.0-dev23',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Zero-SP-Cost Skills Disabled at Negative SP & Official Scenario Audio Sync',
    highlights: [
      'Fixed `PlayAdventure.tsx` treating `spCost === 0` skills as unaffordable whenever a character had negative SP (e.g. `-10/45` after `DANGER!!`), and updated SP spending clamps to respect `minSp`.',
      'Fixed `App.tsx` resolving `OFFICIAL_SCENARIOS` before stale `localStorage`/`IndexedDB` copies so official campaigns always load the latest built-in music assets and playlists, plus added an autoplay-gesture retry for HTML5 BGM in `audioEngine.ts`.',
    ],
  },
  {
    version: 'v2.10.0-dev22',
    date: '2026-12-06',
    type: 'mini',
    title: 'Multi-Track Random BGM Playlists & Official TCS Soundtrack',
    highlights: [
      'Multi-Track Base Scenario Music (`ScenarioRules`, `MediaPoolManager.tsx`, `PlayAdventure.tsx`): All 5 Base Scenario Music categories (Base Explore, Normal Battle, Advantage/Ambush, Disadvantage/Caught, Boss Battle) now support selecting multiple tracks. One track is chosen at random when an encounter starts, loops for the entire encounter, and re-randomizes on the next encounter.',
      'Official TCS Soundtrack (`public/audio/tcs/*.mp3`, `src/data/tcs/`): Added all 11 campaign MP3 tracks (`normal1`–`normal4` randomized for patrols & minibosses, `ambush` on hero ambush, `danger` on enemy advantage, `boss1`–`boss4` for Portals 1–4 bosses, and `finalboss` for Portal 5).',
    ],
  },
  {
    version: 'v2.10.0-dev21',
    date: '2026-12-06',
    type: 'mini',
    title: 'Media Pool Audio Download Buttons',
    highlights: [
      'Added a Download button right beside the Play/Test button on every Music / BGM track and custom SFX entry in `MediaPoolManager.tsx` so creators can export individual audio assets directly.',
    ],
  },
  {
    version: 'v2.10.0-dev20',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Official Scenario Launch on Large Libraries (?scenario= URL Param)',
    highlights: [
      'Fixed `handleStartScenario` and `handleHostMultiplayer` (`App.tsx`) writing `ACTIVE_KEY` after `LIBRARY_KEY` (which could fail on 5 MB `localStorage` quota) and added `?scenario=<id>` directly to the play URL so new tabs always launch the clicked scenario instead of falling back to an older IndexedDB `activeId`.',
    ],
  },
  {
    version: 'v2.10.0-dev19',
    date: '2026-12-06',
    type: 'mini',
    title: 'Official Campaign: Threshold Containment Services (TCS) & Signed SP (-45..+45)',
    highlights: [
      'New Official Solo Campaign — Threshold Containment Services: Field Trainee (`src/data/tcs/`): A 1–1.5 hour pocket-dimension dungeon campaign featuring a 100% threat-free Normal World Hub (Quartermaster shop, Infirmary Medic full restore & SP reset, Archivist, Rival Cole, 2 Save Terminals) and 5 progressively gated portals (*Sub-Level Zero*, *Lot B-4*, *Starlight Galleria*, *Whispering Timber*, and *Ashen Hollow*).',
      'Signed SP Range (`minSp` / `startSp` & Signed `heal_sp`): Characters and enemies now support negative SP bounds (`-45` to `+45`, starting at `0`), coin Heads% scaling (`50 + SP`), Ambush/Danger `±10 SP` hooks, and accurate SP bar percentage rendering (`computeSpBarPct`).',
      'Dual Skill Progression & Boss Encounters: Hero levels 1–8 with skill upgrades (`Resonant Strike`, `Cascade Baton`, `Salt-Line Guard`, `Threshold Bulwark`, `Phosphor Flare`, `Triage Protocol`), 8 discoverable Skill Scrolls, Resonance stack mechanics, 30 custom 16×16 Tile Maker terrains, custom particle emitters, world-reactive NPCs, and final boss `complete_campaign` victory flow.',
    ],
  },
  {
    version: 'v2.10.0-dev17',
    date: '2026-12-06',
    type: 'mini',
    title: 'World-Reactive NPCs, Branching Dialogue Node Graph & Proximity P2P Sync',
    highlights: [
      'NPC Roster & World-State Override Engine (`NpcEditor.tsx`, `npcDialogueEngine.ts`): Create NPCs with portraits, text-blip voice SFX, proximity radii, map placements with floating `!` / `?` / 💬 badges, `.vss` & `.vsp` persistence, and ordered override rules that dynamically update dialogue, map location, visibility, and quest markers when world variables, boss defeats, items, or branch flags change.',
      'Scriptable NPC Actions (`scriptCodec.ts`, `scriptRunner.ts`, `EffectBuilder.tsx`): Added `move_npc`, `set_npc_dialogue`, and `set_npc_visibility` (with optional particle burst FX) usable across world triggers, events, combat hooks, and dialogue nodes.',
      'Visual Branching Dialogue Graph (`DialogueNodeGraphModal.tsx`): Added 4-node graph editor (`Dialogue Line`, `Player Choice` with stat/item/formula locks, `Condition Branch`, and `Script Action` with door/flag/encounter triggers), touch pan/pinch-zoom, tap-to-wire pins, and a collapsible mobile/tablet inspector drawer.',
      'Responsive Dialogue Overlay & Proximity P2P Sync (`NpcDialogueOverlay.tsx`, `PlayAdventure.tsx`): Bottom-anchored typewriter dialogue box with built-in Web Audio blips (`sfx_blip*`), compact mobile portrait framing, `clamp()` typography, safe-area padding, and private-by-default multiplayer dialogue with dynamic proximity join/leave and initiator-only controls.',
    ],
  },
  {
    version: 'v2.10.0-dev16',
    date: '2026-12-06',
    type: 'mini',
    title: 'Fading Bottom Loot Feed, Local Per-Player Bags, Combat Loot Split & Direct Transfers',
    highlights: [
      'Fading Bottom Loot Feed (`LootToastFeed.tsx`): Chests, floor pickups, shop purchases, combat shares, and incoming teammate transfers appear as floating "+Xg / +Nx Item" pills at the bottom center of the screen before fading out, keeping the top-right notification box clean while recording entries silently in Log history.',
      'Local Per-Player Bags & Gold Wallets (`multiplayerLootEngine.ts`): Each P2P player now carries their own inventory bag and Gold wallet (`playerInventories` / `playerGold` persisted in `.vsp` savepoints with hero controller remapping on lobby resume), with strict personal bag checks for key-locked doors and per-player shop purchases.',
      'Fair Combat Loot Splitting: Victory Gold divides evenly across encounter participants and dropped items distribute fairly round-robin in `splitCombatLoot`, shown in the Victory screen Loot Split breakdown and delivered via targeted `LootToast` broadcasts.',
      'Instant Item & Gold Transfer (`PartyMenuModal.tsx`): Added inline Transfer controls in both the Items inspector and Equip gear cards plus a Header Gold Transfer bar via `BagActionIntent`, blocked cleanly whenever either sender or recipient is in combat.',
    ],
  },
  {
    version: 'v2.10.0-dev15',
    date: '2026-12-06',
    type: 'mini',
    title: '2-Column Party Menu (Items & Equip), Unequip Slots & Combat Consumables Only',
    highlights: [
      '2-Column Items & Equip Party Menu: Replaced top-bar inline pickers with a centered 2-column Party Menu modal (`PartyMenuModal`) where selecting an item, scroll, or gear opens its hero picker and ATK/AC diff preview directly beside it.',
      'Categorized Inventory & Dedicated Equip Tab: Split `Items` into `Consumables`, `Skill Scrolls`, and `Key & Treasure` sub-tabs, and moved Weapons & Armor to the `Equip` tab with a Hero selector bar and slot cards.',
      'Unequip & Clean Stat Calculations: Added `Unequip` buttons for Weapon and Armor slots via `equipmentEngine.ts`, restoring base ATK/AC cleanly and returning removed gear to the shared bag across single-player and P2P sessions.',
      'Strict Combat Item & Gear Rules: Locked Weapon/Armor equip and unequip during combat (including P2P Host rejection) and filtered the battle `Items` menu to usable `Consumables` only.',
    ],
  },
  {
    version: 'v2.10.0-dev14',
    date: '2026-12-06',
    type: 'major',
    title: 'Campaign Finished & Total Results Screen, Telemetry & P2P Sync',
    highlights: [
      'Cumulative Run Telemetry (.vsp Persisted): Tracks elapsed run time (MM:SS), combat turns, damage dealt/taken/mitigated via shields/Guard, hero Ambushes (+SP) vs enemy Dangers (-SP), peak SP, coin-flip Heads%, Main/Side quests, chests, Skill Scrolls, and enemies/elites/bosses defeated across saves.',
      'Dynamic Run Rank & Party MVPs: Calculates an S/A/B/C campaign rank with category breakdown and awards MVP badges (Vanguard Wall, Apex Ambusher, Coin Master, Heavy Hitter, Unbreakable).',
      'complete_campaign Script Trigger: Added Complete Campaign action block (custom title, epilogue summary, victory music/SFX) in EffectBuilder, scriptCodec, scriptRunner, and Map Events (with Main/Side Quest classification).',
      'Total Results Overlay & P2P Sync: Celebratory Canvas 2D particle burst overlay synchronized over P2P broadcasts (CampaignCompleted + WorldSnapshot), with one-click Discord Markdown Run Summary copy, Return to Lobby, and Exit to Main Menu.',
    ],
  },
  {
    version: 'v2.10.0-dev13',
    date: '2026-12-06',
    type: 'fix',
    title: 'Fix Project ZIP Download Button',
    highlights: [
      'Project ZIP Packaging & Fallback: GitHub Pages deploy workflow now packages dist/downloads/voyagescript-<version>.zip on vdev-1 builds, and FileManager falls back to the live GitHub vdev-1 source archive when running locally.',
    ],
  },
  {
    version: 'v2.10.0-dev12',
    date: '2026-12-06',
    type: 'mini',
    title: 'Persona-Style Custom Hero Level-Up Rewards & Skill Upgrades',
    highlights: [
      'Per-Hero Level-Up Milestones: Added a Level-Up Rewards builder in EntityCreator for each Hero to configure custom level milestones (Learn New Skill, Upgrade/Replace Existing Skill with "Clone Base Skill", Bonus Stats +HP/+SP/+Mana/+AC/+ATK, and flavor notes).',
      'Optional Max Skill Slots & Forget/Replace Modal: Heroes can optionally set Max Skill Slots (0 = unlimited); learning a new skill when full opens a Persona-style replacement picker after victory.',
      'Victory Screen Showcase: Level-up cards in the Victory Screen now highlight NEW SKILL!, UPGRADED! (Old → New), and +SP / +Mana / +AC stat gains.',
    ],
  },
  {
    version: 'v2.10.0-dev11',
    date: '2026-12-06',
    type: 'mini',
    title: 'Zero-API-Key Direct SFX Browser & Offline Synth Importer',
    highlights: [
      'Bundled CC0 Game Audio Library: Added a searchable, categorized CC0 SFX index (Combat, Magic, Footsteps, UI, Ambient) hosted on jsDelivr with instant preview and one-click "Import to Scenario" by clean editable ID.',
      'Internet Archive Online Search: Added a key-free Internet Archive public-domain audio search tab (archive.org/advancedsearch.php) with clip streaming and direct import.',
      'Offline Synth Generator (jsfxr): Added an offline procedural WAV synthesizer with Hit, Magic Cast, Explosion, Coin/Pickup, and UI Click presets, pitch/decay sliders, randomization, .wav download, and one-click scenario import.',
    ],
  },
  {
    version: 'v2.10.0-dev10',
    date: '2026-12-06',
    type: 'fix',
    title: 'IndexedDB Autosave Hydration Fix for Large Media Pools',
    highlights: [
      'Autosave Fix: Prevented the mount-time dual-autosave effect in App.tsx from overwriting the localStorage autosave timestamp before IndexedDB hydration finishes, ensuring uploaded music and large Media Pool assets persist across page refreshes.',
    ],
  },
  {
    version: 'v2.10.0-dev9',
    date: '2026-12-06',
    type: 'mini',
    title: 'Skill Scrolls & teach_skill Script Block',
    highlights: [
      'Skill Scrolls (LootItem): Added a Skill Scroll item type in Chests & Loot with an inline skill editor (plus "Copy from Hero Skill"), optional hero restrictions (allowedHeroIds), duplicate-learning prevention, and a "Learn" button in the Party Bag.',
      'teach_skill EffectBlock: Added a Teach Skill script block in EffectBuilder & scriptRunner so Events, Dialogs, and Quests can grant new skills to specific heroes mid-adventure (persisted in .vsp saves).',
    ],
  },
  {
    version: 'v2.10.0-dev8',
    date: '2026-12-06',
    type: 'fix',
    title: 'Batch Upload Fix for Textures, SFX & Music',
    highlights: [
      'Media Pool Batch Upload: Fixed multi-file upload in MediaPoolManager so selecting multiple Textures, SFX, or Music files at once reads and adds every file in the batch instead of overwriting earlier files.',
    ],
  },
  {
    version: 'v2.10.0-dev7',
    date: '2026-12-06',
    type: 'major',
    title: '2D Particle Editor & Engine + Lobby .vsp Savepoint Validation & Lock',
    highlights: [
      'Object-Pooled 2D Particle Engine: Added a pre-allocated Canvas 2D particle renderer supporting continuous map emitters, one-shot/projectile skill VFX, source-over and additive (lighter) blending, and lightweight .vsp runtime hazard/toggle state.',
      '2D Particle Editor Modal: Added a Studio Particle Editor with a live 7x5 mini grid preview (with Hero/Foe tokens), 5 starter presets (Torch Fire, Slash Impact, Healing Sparkles, Poison Cloud, Portal Swirl), and Motion/Visuals/Color tabs saved to .vss particles.',
      'Lobby .vsp Savepoint Matching & Lock: Added deterministic worldChecksum validation in .vsp/.vss, Host savepoint upload/unload in Multiplayer Lobby, automatic peer assignment to saved hero slots, and hero/loadout locking when a savepoint is loaded.',
    ],
  },
  {
    version: 'v2.10.0-dev6',
    date: '2026-12-06',
    type: 'mini',
    title: 'Target-Directed Melee Lunges & Ranged/Magic Projectiles',
    highlights: [
      'Melee Lunges: Attackers now dash directly toward their actual target (in 2D, stopping right in front of the target circle) instead of only lunging horizontally.',
      'Ranged & Magic Projectiles: Projectiles now launch from the attacker token center and travel directly to land on the target token center.',
    ],
  },
  {
    version: 'v2.10.0-dev5',
    date: '2026-12-06',
    type: 'mini',
    title: 'Global On Hero Ambush & On Enemy Danger Scripts (No Default Ambush Shield)',
    highlights: [
      'Removed Hardcoded +3 Ambush Shield: Hero ambushes now grant first-turn initiative with no default shield unless customized.',
      'Global On Hero Ambush & On Enemy Danger Hooks: Added Global On Hero Ambush (AMBUSH!!) and Global On Enemy Danger (DANGER!!) EffectBuilder scripts in Variables & Rules (serialized in hooks.json), running after On Combat Start.',
    ],
  },
  {
    version: 'v2.10.0-dev4',
    date: '2026-12-06',
    type: 'fix',
    title: 'Compact Scrollable Victory Result Screen on Mobile',
    highlights: [
      'Victory Result Screen: Bounded card height to calc(100dvh - 16px) with a pinned header, scrollable body, and compact mobile spacing/font sizes so the VICTORY!! header and Continue to Map button never clip off-screen.',
    ],
  },
  {
    version: 'v2.10.0-dev3',
    date: '2026-12-06',
    type: 'fix',
    title: 'Mobile Layout Polish, Multi-Touch Joystick/Action Fix & Top Bar Cleanup',
    highlights: [
      'Multi-Touch Controls: Tracked active joystick pointer ID and triggered Sword & Interact on pointerdown so mobile players can move and swing/interact simultaneously.',
      'Combat & Mobile Layout: Moved AMBUSH!!/DANGER!! inline in the combat top bar to prevent overlap, scaled Sword button for compact screens, and updated File Manager & P2P Co-op bar layouts so mobile screens fit cleanly without zooming out.',
      'Top Bar Cleanup: Removed the redundant Host Multiplayer button from the top P2P Co-op bar (keeping per-scenario Host Multiplayer buttons on each card).',
    ],
  },
  {
    version: 'v2.10.0-dev2',
    date: '2026-12-05',
    type: 'mini',
    title: 'Lobby Skill Inspector, Per-Scenario Host Multiplayer & Official Scenarios',
    highlights: [
      'Multiplayer Lobby: Clicking the "N skills" pill on any hero card now expands an inline skill list showing each skill’s name, SP/Mana cost, target scope, and description/outcome.',
      'Scenario Cards: Added a Host Multiplayer button right next to Start on every Official and Custom scenario card.',
      'Official vs. Custom Scenarios: Separated Official Scenarios (with Start, Host Multiplayer, Clone, and .vss export) from Custom Scenarios.',
    ],
  },
  {
    version: 'v2.10.0-dev1',
    date: '2026-12-05',
    type: 'major',
    title: 'Serverless P2P Multiplayer, Proximity Encounters & v2.10.0 Sync',
    highlights: [
      'Host-authoritative WebRTC (trystero) multiplayer with shareable room codes / invite links, a 1-hero-per-player lobby that locks claimed heroes, and reconnect recovery that re-binds your hero and teleports it to the Host tile (buffering into an active encounter).',
      'Localized single-tile combat encounters: heroes and enemies inside aggroRadius are pulled into an encounter while everyone else stays free-roaming; free-roam enemies chase free-roamers and ignore heroes locked in combat.',
      'Mid-combat join-ins buffered until the current action ends: hero tile entry flips an SP-weighted ambush coin; enemy walk-ins join silently. Joiners are inserted by advantage / normal / disadvantage rules.',
      'New character script slots: On Combat Enter and On Ambush. Merged all v2.10.0 features (Combat Transitions, Victory Result Screen, Overworld Sword Swing, Map Decorations, var_apply) and hardened controllerId/SP/timestep validation.',
    ],
  },
  {
    version: 'v2.8.0-dev20',
    date: '2026-12-05',
    type: 'fix',
    title: 'Clean Atomic Autocomplete (No Boilerplate Presets)',
    highlights: [
      'Formula autocomplete inside dmg/heal/shield now suggests atomic dice (d4, d6, d8, d10, d12, d20, d100), variables, and stats—and works mid-expression (e.g. dmg(d20 * d -> suggests d4..d100).',
      'Tabbing flip_coins, for _ in range, skip_turn, or play_sound now inserts clean empty parentheses with the cursor inside instead of pre-filled example code.',
    ],
  },
  {
    version: 'v2.8.0-dev19',
    date: '2026-12-05',
    type: 'mini',
    title: 'Coin Flip Block Picker & Dice Formulas (dmg(d20 * 10, target))',
    highlights: [
      'ON HEADS and ON TAILS inside Coin Flip blocks now let you add any effect type (Heal, Shield, Buff, Skip Turn, Var Mod, Item, Gold, Cure, Revive, Play Sound, If, Repeat, Log, etc.).',
      'Action formulas (dmg, heal, shield, heal_sp, heal_mana, coin flip %) now support live dice rolls like dmg(d20 * 10, target) and heal(2d6 + 4, self), logging the rolled dice results.',
    ],
  },
  {
    version: 'v2.8.0-dev18',
    date: '2026-12-05',
    type: 'fix',
    title: 'Include Uploaded Music in Rules Battle BGM Dropdown',
    highlights: [
      'The Battle BGM selector in Variables & Rules now lists all custom music uploaded in the Media Pool.',
    ],
  },
  {
    version: 'v2.8.0-dev17',
    date: '2026-12-05',
    type: 'mini',
    title: 'Media Pool Overhaul: Texture Edit/Rename, SFX/Music Split & Dynamic Battle BGM',
    highlights: [
      'Textures in the Media Pool can now be renamed inline and loaded back into the pixel-art painter to edit and update in-place.',
      'Separated + SFX and + Music uploads with inline rename, test playback, and non-destructive audio file replacement.',
      'Added Base Scenario Music settings and Starter Sound Overrides in the Media Pool, plus per-Enemy Node Battle BGM overrides in the Map Editor.',
      'Added Advantage, Normal, Disadvantage, and Boss battle music (with built-in starter synth themes and automatic combat-state detection).',
    ],
  },
  {
    version: 'v2.8.0-dev16',
    date: '2026-12-05',
    type: 'mini',
    title: 'DeepSeek API Provider for AI GM',
    highlights: [
      'Added dedicated DeepSeek API provider option (https://api.deepseek.com/v1) in AI GM Config.',
      'Added quick preset pills for deepseek-chat and deepseek-reasoner, plus Fetch Models support.',
    ],
  },
  {
    version: 'v2.8.0-dev15',
    date: '2026-12-05',
    type: 'fix',
    title: 'Walk Through Unlocked Doors & Legacy Target Selection',
    highlights: [
      'Fixed movement collision and line-of-sight checks so open doors placed on wall tiles allow the party to walk and see through.',
      'Target selection now supports both single_monster/single_hero and legacy single_enemy/single_ally skill targets, and highlights pickable monster tokens.',
    ],
  },
  {
    version: 'v2.8.0-dev14',
    date: '2026-12-05',
    type: 'fix',
    title: 'AI GM Door Unlocking Fix',
    highlights: [
      'Added the UNLOCK_DOOR AI GM mutation and synced unlockedDoorIds in Play Mode so doors pried open, picked, or broken via AI GM actually open on the map.',
      'UPDATE_MAP_TILE also automatically unlocks any door placement on a newly cleared tile.',
    ],
  },
  {
    version: 'v2.8.0-dev13',
    date: '2026-12-04',
    type: 'mini',
    title: 'AI GM Rename, Gemini 4/3 Presets, Reasoning Tier Toggle, Fetch Models & Icon Swap',
    downloadZip: './downloads/voyagescript-v2.8.0-dev13.zip',
    highlights: [
      'Updated Google Gemini presets to `gemini-4-hydrogen` (default), `gemini-3.8-flash`, `gemini-3.5-flash-lite`, and `gemini-2.5-flash-lite` while keeping custom Model ID entry.',
      'Added a **Reasoning Tier** toggle (`Low` / `Medium` / `High`, persisted in `localStorage`) that sends `generationConfig.thinkingConfig.thinkingLevel` for Gemini 3+ and 4 models and omits it for legacy 2.5 models and non-Gemini providers.',
      'Added a **Fetch Models** button in **AI GM Config** to query `/models` and display selectable quick-pick pills filtered to text `generateContent` models.',
      'Swapped **Import `.vss / .json`** (`Download` icon) and **Export `.vss`** (`Upload` icon) icons in the studio header and renamed all user-facing **DM / Dungeon Master** references to **GM / Game Master**.',
      'Prepared relative GitHub Pages asset paths (`./favicon.svg` + `base: "./"`) and updated live preview URLs for the renamed `voyagescript` repository.',
    ],
  },
  {
    version: 'v2.8.0-dev12',
    date: '2026-12-04',
    type: 'mini',
    title: 'Mobile Studio UI Overhaul + Hero/Monster Scopes, Random Targets, var Target & IsHero/IsMonster',
    downloadZip: './downloads/voyagescript-v2.8.0-dev12.zip',
    highlights: [
      'Fixed chunky **Mobile Studio UI**: collapsed topbar into a single compact row (`←`, title, `Play`, and `⋯` overflow menu for Mode/Docs/Changelog/Import/Export/Reset) and made studio tabs a single-row horizontally scrollable strip.',
      'Made all split-pane editors (**Heroes & Monsters**, **Loot Chests**, **Map Editor**, **Sandbox Combat**, **API Docs**) responsive on mobile, converting entity/chest sidebars into compact horizontal picker strips with tighter card & **EffectBuilder** padding.',
      'Replaced relative `Enemy`/`Ally` targeting everywhere with absolute **Hero / Monster** scopes (`all_monsters`, `all_heroes`, `ran_monster`, `ran_hero`, `ran_all`) and **Skill Targets** (`single_monster`, `random_monster`, `all_monsters`, `single_hero`, `random_hero`, `all_heroes`, `random_all`), including Sandbox Combat support and legacy script aliases.',
      'Added **Target Variables** (`var Target1 = ran_monster`) and **`IsHero(unit)` / `IsMonster(unit)`** conditions across Blocks, VoyageScript, Visual Node Graph, Runtime, and API Docs.',
    ],
  },
  {
    version: 'v2.8.0-dev11',
    date: '2026-12-04',
    type: 'fix',
    title: 'Mobile Landscape & Portrait UI Overhaul + EffectBuilder Dropdown',
    downloadZip: './downloads/voyagescript-v2.8.0-dev11.zip',
    highlights: [
      'Added automatic **Compact Mobile Landscape Mode** (`viewport height <= 520px`) in Play Mode: shrinks map tiles (`52px` → `38px`), slims top-left/top-right Exploration HUD bars, hides duplicate map title when area selector is shown, and auto-collapses `Party Stats` and `Log` by default.',
      'Shrunk mobile touch controls on compact landscape screens: Virtual Joystick `92×92` (knob `36×36`) and Interact button `66×66` so they no longer block the map.',
      'Reworked the **Mobile Battle Screen**: pinned bottom Action Bar (`flexShrink: 0`, `maxHeight: 34vh`, scrollable compact skill cards) so Skills & Items stay visible and tappable, added scrollable center arena, shrunk combatant tokens (`42px` heroes / `44px` enemies), tightened HP/SP/MP bars, and renamed `Sanity` → `SP` on battle hero bars.',
      'Fixed **Mobile Portrait** studio layout and enforced **Landscape Mode** while playing (with a rotate-device prompt when entering Play Mode in portrait).',
      'Compacted **EffectBuilder** `+ Add Block` buttons into a single categorized dropdown menu.',
    ],
  },
  {
    version: 'v2.8.0-dev10',
    date: '2026-12-04',
    type: 'mini',
    title: 'AI Game Master Mode, 2d6 Oracle & Live World Mutations',
    downloadZip: './downloads/voyagescript-v2.8.0-dev10.zip',
    highlights: [
      'Added **AI GM Slide-Out Drawer** in Play Mode (both Exploration & Combat) supporting **Google Gemini API**, **OpenAI-Compatible (OpenRouter)**, and **Local Ollama** stored strictly in client-side `localStorage`, with `Story`, `Neutral Referee`, and `Brutal OSR` tone presets and **Rolling Campaign Summary** memory.',
      'Implemented **Organic World Reality** (`dmWorldNotes` behind-the-screen panel hidden by default + automatic/manual **2d6 Oracle**) and **Two-Step Free-Form Action Loop** (pure-luck `d20`, stat-weighted coin flips, and dice/formula hazard damage).',
      'Added live session-local AI world mutations (`MODIFY_ENTITY_HP`, `ADD_STATUS`, `TRANSFER_ITEM` floor drops & pickups, `UPDATE_MAP_TILE`, `formula.ts`-scaled `SPAWN_ENTITY` & `SPAWN_CHEST`, `CREATE_CONNECTED_MAP`, and `PLAY_AUDIO`) with an **Undo Last AI Edit** snapshot stack and full `.vsp` persistence.',
    ],
  },
  {
    version: 'v2.10.0',
    date: '2026-12-05',
    type: 'major',
    title: 'Combat Transitions, Overworld Sword Combat, Map Decorations & Scripting Overhaul',
    highlights: [
      'Combat Transitions & Victory Result Screen: Added two-phase diagonal slash + cross-fade transitions into/out of combat, persistent AMBUSH!! / DANGER!! in-combat banners, and an angular Victory Result Screen showing XP, Gold, dropped items, and hero level-ups/stat gains.',
      'Overworld Sword & Escape Overhaul: Added directional M1/Space/F sword swing with animated sweep SVG & sfx_sword audio, directional AMBUSH!!/Normal/DANGER!! rules without pre-combat coin tosses, Escape Coin Toss with bonus enemy turns on failure, non-boss map removal on escape, and disabled escaping from Bosses & Guardians.',
      'Map Decorations & Event Persistence: Added 50-prop Map Decorations tab (torches, trees, fountains, traps, statues, etc.) with passability/sight/interaction toggles and Stay vs. Disappear options for Events.',
      'Scripting & Editor Upgrades: Replaced var_mod/var_damage with var_apply and unit-exclusive local var blocks, added lowest_hp/sp/mana_ally scopes and dmgDealt/lastDmg formula vars, skill copy/paste, right-click map node delete, 6-dot drag reordering, enemy skill sequences with AI cursor animations, and IndexedDB + localStorage dual autosave.',
    ],
  },
  {
    version: 'v2.9.0-dev15',
    date: '2026-12-05',
    type: 'mini',
    title: 'In-Combat AMBUSH!! / DANGER!! Header Banner',
    highlights: [
      'Added a persistent slanted AMBUSH!! (gold/emerald) or DANGER!! (crimson) callout banner at the top-center of the Combat Screen matching the entry transition style.',
    ],
  },
  {
    version: 'v2.9.0-dev14',
    date: '2026-12-05',
    type: 'mini',
    title: 'Victory Result Screen, Screen Cross-Fades & Boss Escape Fix',
    highlights: [
      'Added an angular Victory Result Screen on combat clear showing XP gained, Gold earned, dropped items, and each hero’s current level, XP progress bar, and level-up stat gains (+Max HP / +ATK).',
      'Added a smooth dark cross-fade curtain when exiting the Result Screen back to the map, and deepened the combat entry transition backdrop so map and combat screens fuse cleanly.',
      'Removed the Escape button and blocked escaping for both Boss-tier enemies and non-ambushable Guardians (ambushable === false / direct_fight).',
    ],
  },
  {
    version: 'v2.9.0-dev13',
    date: '2026-12-05',
    type: 'fix',
    title: 'Two-Phase Combat Curtain Transition & Event Encounters',
    highlights: [
      'Upgraded the combat entry transition to a true two-phase curtain wipe: the flash, diagonal slash bars, and AMBUSH!!/DANGER!! banner cover the map, switch into the Combat screen behind the curtain, and wipe open to reveal the battle.',
      'Applied the combat entry transition to Event-triggered combat encounters as well.',
    ],
  },
  {
    version: 'v2.9.0-dev12',
    date: '2026-12-05',
    type: 'mini',
    title: 'Combat Entry Transitions, AMBUSH!!/DANGER!! & Escape Rules',
    highlights: [
      'Added a Persona/JRPG-style diagonal slash + flash combat transition when entering battle.',
      'Removed pre-combat coin/dice tosses: sword-striking an unaware non-boss enemy triggers AMBUSH!! (Heroes First + 3 Shield), striking a chasing enemy triggers Normal combat, and getting caught by a non-boss enemy triggers DANGER!! (Enemies First). Bosses and Guardians always use the clean normal transition.',
      'Escaping from a non-boss enemy now removes that enemy from the map, and the Escape button is disabled/removed during Boss battles.',
    ],
  },
  {
    version: 'v2.9.0-dev11',
    date: '2026-12-05',
    type: 'mini',
    title: 'Escape Coin Toss & Combat Polish',
    highlights: [
      'Escape Combat now triggers a coin toss based on living ally vs. living enemy percentage and average level gap, complete with the coin flip animation.',
      'On a failed escape (Tails), all living enemies immediately take 1 bonus turn before control returns to the current hero.',
      'Fixed an issue where escaping while on the target-selection screen left the skill tab stuck on select-target upon re-entering combat.',
    ],
  },
  {
    version: 'v2.9.0-dev10',
    date: '2026-12-05',
    type: 'mini',
    title: 'Animated Sword Sweep SVG & Sword Whoosh SFX',
    highlights: [
      'Replaced the static slash border with a full **320ms sweeping Sword SVG + glowing golden arc** (`.anim-sword-sweep`) pivoting in front of `YOU` toward the clicked M1 / facing direction.',
      'Added a dedicated **`sfx_sword`** Web Audio whoosh & blade shimmer sound in `audioEngine.ts` when swinging.',
    ],
  },
  {
    version: 'v2.9.0-dev9',
    date: '2026-12-05',
    type: 'mini',
    title: 'M1 (Left-Click) Directional Sword Swing',
    highlights: [
      'Bound **M1 (Left-Click)** on the Play Mode map to swing your sword directly toward the clicked cursor direction (`N`/`S`/`E`/`W`), while keeping `[Space]`/`[F]` and the mobile **Sword** button active.',
    ],
  },
  {
    version: 'v2.9.0-dev8',
    date: '2026-12-05',
    type: 'mini',
    title: 'Overworld Sword Swing Mechanic',
    highlights: [
      'Changed map enemy initiation to an active **Sword Swing** (`[Space]` / `[F]` on PC or the **Sword** touch button on mobile): swinging renders a directional slash arc in front of `YOU` and strikes enemies within reach for an immediate **Hero Ambush** (First Strike + 3 Shield).',
      'Passive walking contact with enemies no longer grants a free backstab—enemies bumping into you trigger a Front Clash or Enemy Advantage (if they catch you from behind).',
    ],
  },
  {
    version: 'v2.9.0-dev7',
    date: '2026-12-05',
    type: 'mini',
    title: '50-Prop Map Decorations Tab & Persistent Event Triggers',
    highlights: [
      'Reorganized the `MapEditor` left palette into **Terrain**, **Tokens**, and **Deco (50)** tabs, featuring a searchable, categorized 4-column icon grid of **50 built-in decorations** (Nature, Dungeon & Ruins, Town & Interior, Magic & Shrines, Lighting & Utility).',
      'Each placed decoration supports **Passable (Walk Through)**, **Blocks Enemy Sight**, and **Interactable (`[E]`)** with optional Narrative, Choices, On-Interact `EffectBuilder` scripts, and glowing lighting effects in Play Mode.',
      'Added **After Resolving: Disappear / Stay on Map** (`persistAfterResolve`) to both **Event Triggers** and **Interactable Decorations**.',
    ],
  },
  {
    version: 'v2.9.0-dev6',
    date: '2026-12-05',
    type: 'mini',
    title: 'var_apply (Declared Variables) & var (Unit-Exclusive Local Variables)',
    highlights: [
      'Replaced `var_mod` and `var_damage` in `EffectBuilder` dropdowns with **`var_apply`** and **`var`** (keeping legacy `var_mod`/`var_damage` working silently for older campaigns).',
      '**`var_apply`**: Pick any variable declared in the **Variables & Rules** tab (e.g. `Burn`, `Wound`, `Doom`), and for Dictionary variables, edit all its keys (`dmg`, `count`, etc.) in a single block.',
      '**`var`**: Declare and modify unit-exclusive local counters or tags (such as `Charge` or `Marked`) directly on `self`, `target`, or allies.',
    ],
  },
  {
    version: 'v2.9.0-dev5',
    date: '2026-12-05',
    type: 'fix',
    title: 'Coin Flip Block Type Picker & Drag-Handle-Only Reordering',
    highlights: [
      'Restored full categorized block-type dropdown (`+ Add Heads Effect...`, `+ Add Tails Effect...`, `+ Add Nested Effect...`) inside `coin_flip` and `repeat` blocks in `EffectBuilder` so any effect (`Heal SP`, `Heal HP`, `Shield`, `Buff`, etc.) can be added.',
      'Fixed text selection inside input boxes triggering card dragging: `draggable` is now armed only when grabbing the 6-dot `GripVertical` handle in `EffectBuilder`, `EntityCreator`, and `MapEditor`.',
    ],
  },
  {
    version: 'v2.9.0-dev4',
    date: '2026-12-05',
    type: 'mini',
    title: 'Lowest HP/SP/Mana Ally Scopes & dmgDealt Formula Variable',
    highlights: [
      'Added **`lowest_hp_ally`**, **`lowest_sp_ally`**, and **`lowest_mana_ally`** target scopes to `EffectBuilder`, `scriptCodec`, and `scriptRunner` so Heal, Heal SP, Heal Mana, Shield, and Buff blocks can automatically target the neediest living ally.',
      'Added **`dmgDealt`** (cumulative damage dealt so far in the skill) and **`lastDmg`** (most recent hit damage) to formula evaluation (`formula.ts` + `scriptRunner.ts`), enabling effects like healing 20% of damage dealt (`dmgDealt * 0.2`) on coin flip or follow-up blocks.',
    ],
  },
  {
    version: 'v2.9.0-dev3',
    date: '2026-12-05',
    type: 'mini',
    title: 'Copy/Paste Skills, Blank New Variables & Right-Click Node Delete',
    highlights: [
      'Added **Copy & Paste Skill** buttons in `EntityCreator` so you can copy any Hero or Enemy ability (including all nested effect blocks) and paste it onto any other Hero or Enemy with fresh IDs.',
      'New variables created via **+ Add Variable** in `VariablesEditor` now start completely blank (`name`, `initialDict`, and `description`).',
      'Added **Right-Click to Delete Node** on the `MapEditor` grid (suppressing the browser context menu and removing any placed node at the clicked tile).',
    ],
  },
  {
    version: 'v2.9.0-dev2',
    date: '2026-12-05',
    type: 'mini',
    title: 'Skill Coin/Dice Animations Above Battle Bar & 6-Dot Drag Reordering',
    highlights: [
      'Added live **Coin Flip & Dice Roll animations** above the bottom battle action bar whenever a Hero or Enemy skill triggers `coin_flip`, `coin_toss`, or `dice_gte`, revealing the Heads/Tails or dice result before impact.',
      'Added **6-dot drag handles (`GripVertical`)** with drag-and-drop reordering to `EffectBuilder` script blocks (including nested blocks), `EntityCreator` skill cards, and `MapEditor` enemy skill sequence steps.',
      'Fixed dictionary key input losing focus after typing one character in `VariablesEditor` by using a stable row key and `onBlur` empty-key fallback.',
      'Added **IndexedDB + `localStorage` dual autosave** (`autosave.ts`) with a live `Autosaved` status badge in the top bar so large campaigns never silently lose edits on refresh.',
    ],
  },
  {
    version: 'v2.9.0-dev1',
    date: '2026-12-05',
    type: 'mini',
    title: 'Enemy Skill Sequences, Smart Target Selection & Two-Step Cursor Animation',
    highlights: [
      'Added per-enemy slot **Skill Sequence** configuration on Map Enemy Nodes (`MapEditor`), with ordered steps, looping execution, and optional per-step **Target Rules** (`Auto`, `Lowest HP`, `Highest HP`, `Random`, `Self`, `Lowest HP Ally`, `Unbuffed Ally`).',
      'Upgraded Enemy AI in Play Mode (`PlayAdventure`): falls back to priority-based Smart AI (heals/shields injured allies `< 60%` HP, ~30% chance to buff/shield unbuffed allies or self, otherwise attacks tactical hero targets) and deducts both `SP` and `Mana`.',
      'Added **two-step enemy mouse cursor animation** across the battle arena: cursor glides to and clicks the chosen skill card, then glides onto the battle stage to highlight and click the chosen hero or ally/self token before executing.',
    ],
  },
  {
    version: 'v2.9.0',
    date: '2026-12-04',
    type: 'major',
    title: 'VoyageScript 2.9.0 — Custom Grounds, Audio/BGM, Media Pool, SP/Mana, .vss & .vsp',
    highlights: [
      'Rebranded to **VoyageScript** with native **`.vss`** scenario export/import (backward-compatible `.json`/`.zip`) and **Savepoint** nodes (`💾`) for **`.vsp`** save/load.',
      'Added **Custom Ground Creator**, **Media & Audio Pool** with built-in **16×16 / 32×32 Pixel Texture Painter**, and **Web Audio Starter SFX & BGM Engine** (`play_sound()`).',
      'Unified **Sanity (`SP`)** & **Mana** resources, `skip_turn()` with optional stack spending, `random_enemy` / `random_ally` targeting with confirmation, smooth 60fps exploration + mobile virtual joystick + landscape Play Mode enforcement, and compact **EffectBuilder** block dropdown.',
    ],
  },
  {
    version: 'v2.8.0-dev9',
    date: '2026-12-04',
    type: 'mini',
    title: 'VoyageScript Rebrand, .vss Scenario Format & Savepoint .vsp Saves',
    downloadZip: './downloads/voyagescript-v2.8.0-dev9.zip',
    highlights: [
      'Rebranded the entire application, UI headers, HTML title, package metadata, and starter campaigns to **VoyageScript** (with automatic `localStorage` migration from legacy keys).',
      'Native **`.vss`** (VoyageScript Scenario) export/import format (preserving custom ground types & media pool), with backward-compatible `.json` and `.zip` file picker support.',
      'Added **Savepoint** map nodes (`💾`) in Map Editor and Play Mode to download **`.vsp`** (VoyageScript Progress) save files, plus **Load Save (`.vsp`)** in both File Manager and Play Mode.',
    ],
  },
  {
    version: 'v2.8.0-dev8',
    date: '2026-12-04',
    type: 'mini',
    title: 'Custom Ground Types, Pixel Texture Painter, Media Pool & Audio Engine',
    downloadZip: './downloads/dnd-scenario-studio-v2.8.0-dev8.zip',
    highlights: [
      'Added **Custom Ground Creator** in Map Editor: create unlimited ground types with `passable`, `passableCondition` (e.g. item required), `blocksSight`, `speedMultiplier`, `damageOnTouch`, `touchCooldownSec`, `onTouchSoundId`, and full `onTouch` EffectBuilder scripts.',
      'Added **Media & Audio Pool** tab with a built-in **16×16 / 32×32 Pixel Art Texture Painter** (brush, fill bucket, eraser, palette) and Image/Audio file upload.',
      'Added **Web Audio Starter Sounds & Music** (`sfx_hit`, `sfx_magic`, `sfx_heal`, `sfx_coin`, `sfx_dice`, `sfx_chest`, `sfx_door`, `sfx_trap`, `sfx_victory`, `sfx_ambush`, `bgm_dungeon`, `bgm_battle`, `bgm_town`), Map & Battle BGM selectors, `play_sound()` Script Block, and a HUD Mute toggle.',
    ],
  },
  {
    version: 'v2.8.0-dev7',
    date: '2026-12-04',
    type: 'mini',
    title: 'Updated Scripting API Docs & README with Full Changelog',
    highlights: [
      'Updated in-app Scripting API Docs (`apiDocs.ts`) for `heal_sp`, `heal_mana`, `skip_turn`, `SP`/`Mana` formula identifiers, and 2D Exploration / Sight Cones.',
      'Rewrote `README.md` with full feature documentation, dev setup, preview links, and complete version changelog.',
    ],
  },
  {
    version: 'v2.8.0-dev6',
    date: '2026-12-04',
    type: 'mini',
    title: 'Sanity (SP) Unification, Dedicated Mana API, Turn-Start Heal SP & Skip Turn',
    highlights: [
      'Unified `Sanity` -> `SP` across formulas, scripts, and campaigns (`50 + SP * 2`), while displaying `Sanity` on the player HUD & battle bars.',
      'Added a dedicated **Mana** resource & API: `maxMana`, `currentMana`, skill `manaCost`, `heal_mana(amount, scope)` EffectBlock, and `Mana` / `maxMana` formula identifiers.',
      'Removed hardcoded per-turn SP regeneration in favor of `heal_sp` in Turn Start Scripts, and added `skip_turn` with optional stack spending.',
      'Added "Random Enemy" and "Random Ally" skill targeting with Confirm / Cancel, 60fps 2D movement, [E] interactables, and Mobile Joystick.',
    ],
  },
  {
    version: 'v2.7.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Wandering/LOS Chasing Enemies, Safe Spawn Zones, Shop Nodes, Scripted Drops & Astral Labyrinth',
    highlights: [
      'Enemies set to "Wander & Chase" patrol the map and chase you when in Line of Sight (7 tiles) — duck behind walls or closed doors to break aggro!',
      'Added Enemy Spawn Zones (spawnCount, spawnRadius, minPlayerDist) so enemies never spawn right next to the player.',
      'Guardians offer "I\'m not ready (Step Back)"; normal enemies use SP-scaled Coin Flips for Ambush (All Heroes First) or Escape, with randomized individual turn order in normal fights.',
      'Added Merchant Shop Nodes (kind: "shop"), On-Use Script editors on Enemy Loot Drops & Shop Items, and the new "Chronicles of the Astral Labyrinth" maze campaign.',
    ],
  },
  {
    version: 'v2.6.0',
    date: '2026-12-04',
    type: 'mini',
    title: 'Level & XP Scaling, Enemy Loot Drops, Equippable Gear & Retreat Prompt',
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
      'Added Conditional Locked Doors (kind: "door") in Map Editor & Play Mode that unlock via Key/Item (with optional key consumption), Enemy/Boss Defeated, Event Resolved, or Global Variable/Dict checks.',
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
    title: 'Interactive Ally & Enemy Target Selection',
    highlights: [
      'Clicking a single-target skill (single_enemy or single_ally) or using an item in combat now prompts you to click the exact Ally or Enemy token you want to target.',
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
    title: 'Fix Enemy Turn Freeze & Visual Enemy AI',
    highlights: [
      'Fixed an animation timing bug where enemies could get stuck on "is acting..." after a player attack.',
      'Enemy turns now display the enemy skill bar with an animated cursor that glides to and clicks the chosen skill, highlights the target hero, and shows floating HP/Shield popups.',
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
      'Battle Screen revamped with left-side Party tokens, right-side Enemy tokens, active-turn ring indicator, hover stat/stack tooltips (Burn, Bleed, Buffs, AC, SP), and bottom-center Active Player HP/SP + Usable Skills bar.',
      'Added configurable Max SP / Mana, SP Regen / Turn, and Skill Attack Type (Melee Slide, Ranged Bolt, Magic Spell, Support Aura) + SP Cost in the Scenario Editor.',
    ],
  },
  {
    version: 'v1.5.0',
    date: '2026-12-03',
    type: 'mini',
    title: 'Unified Enemy Nodes & Clean Terminology',
    highlights: [
      'Replaced individual enemy brushes in Map Editor with a single Enemy Node brush.',
      'Click any Enemy Node on the map to configure multiple enemies in the encounter and toggle Ambushable on/off.',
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
