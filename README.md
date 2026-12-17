# VoyageScript

An interactive **2D RPG Campaign Studio + Playable Engine** built with React, TypeScript, and Vite. Design multi-area maps, custom heroes, enemies, loot drops, merchant shops, savepoints, conditional locked doors, and Python-like combat/lifecycle scripts — export them as **`.vss`** (VoyageScript Scenario) packages, and play them live at 60fps on desktop or mobile with **`.vsp`** (VoyageScript Progress) save files.

- **Live (Main):** https://poppycat1665.github.io/voyagescript/
- **Repository:** https://github.com/PoppyCat1665/voyagescript

---

## Core Features

### 1. Player Movement & Controls (PC & Mobile/iPad)
- **Smooth 60fps 2D Movement:** Continuous movement (`4.8 tiles/sec × terrain.speedMultiplier`) with independent X/Y axis sliding collision against walls, water, closed doors, and impassable props.
- **PC Controls:** `WASD` or Arrow Keys to move, `[E]` to interact with nearby objects, and `Left-Click (M1)` / `Space` / `[F]` to swing your sword.
- **Mobile / iPad Floating Joystick:** Touch devices and compact mobile viewports use a bottom-left **Floating Joystick** (`45% W × 50% H`, strictly layered below all HUD/modals at `zIndex 17`). On first load, a dashed zone & pulsing ghost joystick appear; your first touch permanently fades them out (`0.25s`) and spawns the active ring (`55px` max radius, `10%` center deadzone, `>=95%` boundary glow) at your exact finger origin, tracked by `pointerId` so tapping right-side buttons never hijacks movement.
- **`[E]` / Interact Button:** Chests, Shops, Savepoints, Event Triggers, Locked Doors, NPCs, and Portals show a floating `[E]` prompt on PC and activate the **Interact** button on mobile.

### 2. Enemy AI, Vision & Spawn Zones
- **Directional Facing & 90° Sight Cones:** Roaming enemies (`wander_chase`) display facing arrows (`▲ ▼ ◀ ▶`) and only aggro when a free-roaming hero enters their forward 90° sight cone within `sightRange` (default `7`) with unobstructed **Line of Sight** (blocked by walls, water, closed doors, and `blocksSight` props).
- **Stationary Guardians & Bosses:** Guardians, Minibosses, and Bosses (`direct_fight`) stay stationary and show an **Engage / Step Back** confirmation modal (with a Danger level warning if enemy Lv > hero Lv).
- **Enemy Spawn Zones:** Populate up to `spawnCount` solo or multi-enemy patrol packs (`spawnGroups`), evenly spread across passable tiles (`pickSpreadCandidate`) outside `minPlayerDist`. Supports `spawnRespawnSeconds` for timed respawns and `spawnDisabledWhenDefeatedId` to clear existing zone enemies and stop respawns once a linked Boss is defeated.
- **Enemy Combat AI:** Follows per-slot **Skill Sequences** and Target Rules configured on Map Enemy Nodes, falling back to Smart AI (healing allies `<60% HP`, buffing/shielding teammates, or tactically attacking heroes) with a two-step cursor preview.

### 3. Turn-Based Combat, Resources & Progression
- **Encounter Types:** **Ambush (`AMBUSH!!`)** (striking unaware patrols or winning a clash/join coin flip), **Normal**, or **Danger (`DANGER!!`)** (caught from behind), with configurable `initiative` (`d20 + Lv`) or `round_robin` turn order.
- **HP, Shield, Sanity (SP), Mana & Status Effects:** Shield absorbs damage before HP. **Sanity (`SP`, `-45..+45`)** shifts Coin Flip odds (`50 + SP% Heads`). Skills and items support cooldowns, Mana/SP costs, stacking/timed status effects (Burn, Bleed, Stun/`skip_turn`, Stat/AC buffs), and synced center-screen Coin Toss / `d20` animations.
- **Escape & Party Menu:** Non-Boss/non-Guardian fights allow **Escape** via coin flip (in co-op, only the escaping player leaves while teammates keep fighting; failing grants enemies 1 bonus turn). Out of combat, open the **Party Menu** for `Items` (Consumables, Skill Scrolls, Key/Treasure) and `Equip` (Weapon/Armor ATK & AC), plus custom Hero **Level-Up Rewards**.

### 4. P2P Co-op Multiplayer & World-Reactive NPCs
- **Host-Authoritative WebRTC Co-op:** Host a room to generate a 6-character code and shareable invite link. Players can set and save their display name before joining or rename inline in the lobby, claim heroes, or resume a `.vsp` savepoint with `worldChecksum` locking.
- **Split-World Multi-Map Sync:** Players can explore different maps simultaneously; the Host ticks all occupied maps, broadcasts lightweight 10Hz snapshots with 60fps CSS interpolation, and syncs sword swings, combat animations, coin tosses, and round-robin loot splits + item/gold transfers.
- **Co-op Boss Ready Check & Mid-Combat Joining:** Engaging a Boss/Miniboss in multiplayer opens a **Boss Ready Check** modal (with a **Start Fight Immediately** option). Stepping onto an active teammate's `⚔️` battle tile opens the battle screen in a waiting state and flips an SP coin at the next post-action boundary.
- **World-Reactive NPCs & Branching Dialogue:** NPCs evaluate world-state override rules to swap portraits, badges (`!`/`?`/💬), or dialogue trees. Teammates in proximity can spectate typewriter dialogue synced to the initiator's progress without skipping or controlling choices.

### 5. Scenario Studio & Save Files
- **Complete Creation Suite:** Multi-area **Map Editor**, **Entity Creator**, **Chest/Loot/Shop Manager**, **NPC & Visual Dialogue Graph**, **2D Particle Editor**, **Media & Audio Pool** (with zero-key CC0 SFX browser & offline synth), and **Visual / Python-style / Node Graph Script Builder**.
- **`.vss` & `.vsp` Persistence:** Export scenarios as `.vss` ZIP packages, download `.vsp` progress savepoints at Savepoints, and rely on automatic IndexedDB + `localStorage` dual autosave.
- **In-App Guide:** Click **Docs** in Scenario Studio for the full **VoyageScript Complete Guide & API Reference** covering both game mechanics and scripting APIs.

---

## Development

```bash
npm install
npm run dev      # Start Vite dev server
npm run lint     # Run oxlint
npm run build    # TypeScript check + production build
npm test         # Run Vitest suite
```

### Versioning Guide (App & Scenarios)
- **App Version** (`vMajor.Mini.Fix` — e.g. `v3.3.1`, or `-devN` on `vdev-1`):
  - **Always check the current `APP_VERSION` in `src/data/changelog.ts` (and `"version"` in `package.json`) before updating.**
  - **Major** (`1.x.x`): Big milestone / overhaul (`type: 'major'`).
  - **Mini / Small Update** (`x.2.0`): New feature or enhancement (`type: 'mini'`).
  - **Fix** (`x.x.3`): Bug fixes / polish only (`type: 'fix'`).
  1. Update `"version"` in `package.json`.
  2. Update `APP_VERSION` and prepend an entry to `CHANGELOG` in `src/data/changelog.ts`.
  3. Add the matching release notes under `## Changelog` below.
- **Scenario Versions** (always bump on every scenario/campaign change):
  1. **TCS Solo & Co-op** (`src/data/tcs/index.ts`): Bump `meta.version` and prepend a `ScenarioChangelogEntry` to `meta.changelog` for **both** `scn_tcs_field_trainee` (Solo) and `scn_tcs_coop_squad` (Co-op).
  2. **Veridian Campaign** (`src/data/veridianCampaign.ts`): Bump `meta.version` (and optional `meta.changelog`).
  3. **Custom Scenarios**: Edit the **Version** field in Studio → **World Settings** (`src/components/WorldEditor.tsx`). Tapping any scenario's `vX.Y.Z` badge in the Lobby opens its Scenario Changelog.

### Git Branch, Docs & Push Workflow
- **Bug Fix on `main`:** Fix, bump `fix` version, verify build & tests, and **push to `main` right away** (and sync `vdev-1` if needed).
- **New / Experimental Features:** Develop, test, and **push on `vdev-1` (dev)** without merging to `main` until ready.
- **No Project ZIP on `main`:** Do **not** include the Project ZIP download button (or any `vdev-1` GitHub Pages link) on `main`.
- **Scenario Updates (e.g. TCS Solo/Co-op, Veridian):** Bump scenario version + changelog, verify build & tests, and **push to both `vdev-1` and `main`**.
- **Docs Sync:** Whenever adding a new feature or Scripting API (effect blocks, lifecycle hooks, or syntax), document it in `src/data/apiDocs.ts` (shown in the in-app **Docs** modal) and `README.md` if user-facing.

---

## Changelog

### v3.7.0 (2026-12-17)
- **Animated Main Menu, Play Select, Editor Hub & Settings**: Added a dedicated title screen with a fixed 45° drifting grid backdrop, separate **Play Select** and **Editor Hub** (**Create Blank** | **From Template** | **Clone & Manage**), and a unified **Settings** modal for Music/SFX, Co-op Display Name, Connection/Relay, Docs, and Changelog.
- **Dynamic Combat Camera, Radial HUD & Field Resonance**: Added Limbus-style drag-to-pan, skill/inspect auto-zoom, radial combat HUD, scrollable PC skill grid + hover drawer, 60fps melee Approach -> Coin Toss -> Strike sequences, sequential coin tosses with copper/gold/silver flips, signed SP color scaling, and the animated 3D Field Resonance combat backdrop.
- **Diagonal Slash Combat Intro & Screen-Space Motion Blur**: Added selectable Combat Intro presets (`slash` | `classic` | `instant`) with Ambush/Danger overlays, plus a Video Settings tab with combat-only screen-space motion blur.
- **Audio Settings, Overworld Aiming & Enemy AI**: Added independent Music & SFX sliders with `localStorage` persistence, exact 360° sword swing aiming, lazy map media preloading, smooth NPC dialogue transitions, 1s LoS chase grace, and straight-line random enemy roaming.
- **Cloudflare Co-op WebSocket Relay & TURN Settings**: Added a zero-API-key Cloudflare Workers + Durable Objects WebSocket relay alongside Metered.ca TURN/TURNS fallback, reliable chunked lobby handshakes, and in-lobby connection testing.
- **Studio, Party Menu & Native Play Mode Polish**: Added Built-in TCS Terrains & Textures browsers, inline Particles Studio tab, locked responsive Party Menu sizing, and in-app Play mode launching without blank popup windows.

### v3.6.2 (2026-12-08)
- **Fix Add Hero & Add Monster Buttons (`App.tsx`)**: Fixed `EntityCreator` callbacks (`onChangeCharacters`, `onChangeEnemies`) writing to `scenario.heroes` and `scenario.monsters` instead of legacy `characters`/`enemies` keys.

### v3.6.1 (2026-12-08)
- **Main Build & GitHub Pages Cleanup**: Removed the Project ZIP download button from `FileManager.tsx` and `ChangelogModal.tsx` on `main`, removed the `vdev-1` preview deployment and link from `.github/workflows/deploy.yml` and `README.md`, and documented not including the Project ZIP download button on `main`.

### v3.6.0 (2026-12-07)
- **Standardized Hero & Monster Schema & Migration**: Renamed `Character` → `Hero`, `Enemy` → `Monster`, `characters`/`enemies` → `heroes`/`monsters`, `onEnemyDefeat`/`globalEnemyDefeat` → `onMonsterDefeat`/`globalMonsterDefeat`, and canonicalized script scopes (`all_monsters`, `all_heroes`, `ran_monster`, `ran_hero`), with automatic backward-compatible migration in `src/engine/scenarioMigration.ts` for legacy `.vss`/`.vsp`/IndexedDB files.
- **UI & Docs Sync**: Standardized Studio, EffectBuilder, Play Mode, and `src/data/apiDocs.ts` to Hero & Monster terminology.

### v3.5.3 (2026-12-07)
- **Full-Turn Skill Cooldown Fix**: Fixed `skillCooldowns` in `PlayAdventure.tsx` so an `N`-turn cooldown locks the skill for `N` full turns after the cast turn (`2T CD` cast on Turn 1 is locked on Turns 2 & 3 and usable on Turn 4).

### v3.5.2 (2026-12-07)
- **Post-Combat Joystick & Intro Hint Fix**: Cleared `inspectedCombatantId` and `inspectedSkill` on combat exit in `PlayAdventure.tsx` so the mobile joystick is never left disabled after inspecting a unit, and persisted `hasUsedJoystick` in `sessionStorage` (`FloatingJoystick.tsx`) so the intro hint does not reappear after combat.
- **Enemy-Defeat Sorrow (TCS Solo v1.0.8 / Co-op v1.0.6)**: Wired `globalEnemyDefeat` in `src/data/tcs/core.ts` and `src/data/tcs/index.ts` so surviving enemies receive `Sorrow` (`-3 SP` at turn start for 3 turns) when an ally enemy falls.

### v3.5.1 (2026-12-07)
- **Ambush First-Strike Fix**: Fixed `resolveEncounter` and `handleOverworldSlash` in `PlayAdventure.tsx` so approaching from behind (`player_behind`) or landing a backstab sword slash reliably grants Hero Ambush (`All Heroes First`).
- **Escape Party Sync Fix**: Fixed `executeEscapeAttempt` in `PlayAdventure.tsx` to sync combatant hero state back into `heroes` and clear `encounterId` for all encounter heroes on escape, preventing false `Party Defeated!` triggers.

### v3.5.0 (2026-12-07)
- **Author Mode & Direct Official Scenario Publishing**: Secret URL (`?author=1` / `#/author`) + SHA-256 passphrase & GitHub PAT (`src/engine/authorPublish.ts`, `src/components/AuthorModal.tsx`) unlocks Author-only **Edit Official**, **Publish**, and **Revert** controls in `FileManager.tsx` and `App.tsx`, saving drafts locally in IndexedDB and committing `public/official/<id>.json` to `main`/`vdev-1`.
- **Scenario Changelog Editor**: Added **Scenario Changelog & Update Logs** in `WorldEditor.tsx` with automatic patch version bumping and bullet-point log editing.

### v3.4.0 (2026-12-07)
- **AoE Skill Fix & Click-Any-Valid-Target Confirmation**: Fixed `all_monsters` / `all_heroes` skills to hit all valid targets (`PlayAdventure.tsx` + `coopHeroes.ts`), and highlighted all valid battlefield targets for `all_monsters`, `all_heroes`, `self`, and `random_*` skills so clicking any valid target (or Confirm) casts the skill.
- **On Defeat / On Enemy Defeat Hooks & `clear_shield`**: Added `Enemy.onDefeat`, `Character.onEnemyDefeat`, `Scenario.globalEnemyDefeat` (Schema, `EntityCreator.tsx`, `VariablesEditor.tsx`, `PlayAdventure.tsx`), and `clear_shield(scope)` (`scriptCodec.ts`, `scriptRunner.ts`).
- **TCS Solo (v1.0.7) & Co-op (v1.0.5) Rebalance**: Free mana-restoring Medic skills (`Resonant Barrier`, `Threshold Bastion`), `+HP` level-ups with 3 milestone upgrades (L3/L5/L7), buffed Miniboss & Boss HP/Shield pressure, and the `Sorrow` status (`-3 SP` for 3 turn starts).

### v3.3.2 (2026-12-06)
- **Browser-Cached Savepoints & Load Save**: Saving at a Savepoint stores progress directly in IndexedDB (`src/engine/autosave.ts`), and scenario cards in `FileManager.tsx` show a **Load Save** button next to **Start** when a cached save exists.
- **Asset Preloading, 60fps Map Culling & Code Splitting**: Added `audioEngine.preloadMediaPool()` + texture preloading on Play entry, memoized `OverworldTerrainLayer` + off-screen Map Entity viewport culling in `PlayAdventure.tsx`, `React.lazy` + `vite.config.ts` `manualChunks`, and 400ms debounced Studio autosave in `App.tsx`.

### v3.3.1 (2026-12-06)
- **Update Log Markdown Formatting**: Fixed `ChangelogModal.tsx` rendering literal `**bold**` and `` `code` `` markers by rendering inline bold and code spans cleanly.

### v3.3.0 (2026-12-06)
- **Shop Buy/Sell/Both & Card Grid UI**: Added `shopMode` (`buy` | `sell` | `both`) in `MapEditor.tsx`, a two-step **Buy Items** / **Sell Items** landing screen for `both` shops, a responsive **Card Grid** shop listing, and P2P `shop_sell` support in `PlayAdventure.tsx`.
- **TCS Tiered Treasures & Buy/Sell Depot**: Added 20 unique enemy/miniboss/boss treasures (`sellPrice` 9g–140g) across Portals 1–5 (`src/data/tcs/items.ts`, `portal1.ts`–`portal5.ts`) and set `tcs_shop_qm` (`hub.ts`) to `shopMode: 'both'` (TCS Solo `1.0.6`, Co-op `1.0.4`).

### v3.1.2 (2026-12-06)
- **Custom BGM Playlists & Compact Music Tab**: Added `CustomBgmPlaylist` in `ScenarioRules`, a compact tabbed **Base Scenario Music** + **Custom Playlists** editor in `MediaPoolManager.tsx`, and `[Playlist]` options for both Map BGM and Enemy Battle BGM in `MapEditor.tsx` & `PlayAdventure.tsx`.
- **Mobile Docs Dropdown**: Replaced the tall stacked sidebar in `ScriptingDocsModal.tsx` with a compact `<select>` topic dropdown on mobile (`<=768px`) while keeping the 2-pane sidebar on tablet/desktop.

### v3.0.1 (2026-12-06)
- **Shared Built-in Pixel Textures (`src/data/builtinTextures.ts`)**: Promoted all 30 16×16 pixel-art textures to the global Built-in Texture Library so every scenario can use them in `MapEditor`, and removed duplicate embedded PNGs from TCS `mediaPool` to reduce scenario size.
- **Unique & Progressively Longer TCS Portals 2–5**: Redesigned Portals 2–5 (`56×32` Lot B-4, `64×36` Starlight Galleria, `72×40` Whispering Timber, `80×44` Ashen Hollow) with distinct floorplans while keeping Basement (`44×30`) unchanged (TCS Solo `1.0.5`, Co-op `1.0.3`).
- **Clickable Scenario Changelogs & Tabbed Docs**: Tapping any scenario's `vX.Y.Z` badge in the Lobby opens its Scenario Changelog modal, and `ScriptingDocsModal` separates **Game Guide** and **Scripting API** into top header tabs.

### v3.0.0 (2026-12-06)
- **Full P2P Co-op Split-World Multiplayer**: Host-authoritative WebRTC rooms, invite links (`role=host` stripped), saved player names & in-lobby renaming, multi-map split-world enemy/hero tracking with 60fps interpolation, synced sword swings, combat animations, coin tosses, mid-combat joining with waiting battle screen & Ambush coin flip, Boss/Miniboss Ready Check (with **Start Fight Immediately**), and individual per-player Escape.
- **Mobile Floating Joystick & iPad Combat Layout**: Bottom-left Floating Joystick with one-time visible zone + ghost hint fade-out, `pointerId` multi-touch isolation, `>=95%` boundary ring glow, strict `zIndex 17` UI-on-top layering, compact touch skill buttons, and multi-column enemy wrapping.
- **TCS Co-op Campaign & Spawn Zone Enhancements**: Added 2-hero TCS Co-op Squad (`Threshold Vanguard` & `Threshold Medic`), `spawnRespawnSeconds` timed respawns, evenly spread patrol placement, `spawnDisabledWhenDefeatedId` to clear & disable zones on Boss defeat, Boss/Miniboss higher-level warnings, and expanded Complete Guide & API Reference docs.

### v2.10.0 (2026-12-06)
- **Serverless P2P Co-op & Split-World Multiplayer:** Added WebRTC P2P rooms with clean invite links, saved player names, multi-map monster/hero sync with 60fps interpolation, synced sword swings, coin tosses, boss ready checks, and individual co-op escape.
- **Official TCS & TCS Co-op Campaigns + Signed SP:** Added the Threshold Containment Services solo and 2-player co-op campaigns with multi-track random BGM playlists and signed Sanity (-45..+45).
- **World-Reactive NPCs, Skill Scrolls & 2D Particle Engine:** Added branching dialogue node graphs, skill scrolls (`teach_skill`), Persona-style level-up rewards, a 2D particle editor, and `.vsp` lobby savepoint validation.
- **Combat Inspector, Cooldowns, Loot & Mobile Controls:** Added hero/monster/skill inspectors, `cooldownTurns`, grouped spawn zones (`spawnGroups`), 2-column Party Menu, local per-player bags with loot splitting, and a mobile floating joystick.

### v2.9.0 (2026-12-05)
- **Overworld Sword Swing & Map Decorations:** Added directional M1/joystick sword swings with animated SVG sweep and SFX, plus a 50-prop Map Decorations tab and persistent event triggers.
- **Combat Transitions, Victory Screen & Escape Rules:** Added two-phase combat curtain transitions, `AMBUSH!!` / `DANGER!!` header banners, escape coin tosses, and the Victory Result screen.
- **Monster Skill Sequences & Scripting Upgrades:** Added smart target selection, lowest HP/SP/Mana ally scopes, `dmgDealt` formula variable, `var_apply` / `var` local variables, copy/paste skills, and 6-dot drag reordering.

### v2.8.0 (2026-12-04)
- **VoyageScript Rebrand & File Formats:** Rebranded to VoyageScript with `.vss` scenario archives and `.vsp` savepoint saves.
- **Custom Grounds, Media Pool & Audio Engine:** Added custom ground types, pixel texture painter, Media Pool (textures, SFX, music), and Web Audio + custom BGM playback.
- **AI Game Master Mode & Mobile Studio Overhaul:** Added AI GM (Gemini 4/3 & DeepSeek) with 2d6 oracle and live world mutations, Sanity (SP) & Mana APIs, coin flip block picker, dice formulas, and responsive mobile Studio UI.

### v2.7.0 (2026-12-04)
- Added Wandering & Line-of-Sight chasing enemies, safe Spawn Zones (`minPlayerDist`), Merchant Shop Nodes, scripted loot/shop items, and **Chronicles of the Astral Labyrinth**.

### v2.6.0 (2026-12-04)
- Replaced legacy D&D stats with Level + XP scaling formulas, enemy loot drops, equippable Weapons (`+Atk`) and Armor (`+AC`), and Guardian retreat (`I'm not ready`).

### v2.5.0 (2026-12-04)
- Added Conditional Locked Doors, Python-dict variables (`target.Burn["dmg"]`), and the 10-area **Chronicles of Aethelgard** campaign.

---

## Versioning & Update Guide

### 1. Game / Engine Updates (`v2.10.0-devN`)
Whenever you modify the VoyageScript engine, UI, or editor and push to `vdev-1`:
1. Bump `APP_VERSION` and prepend a `CHANGELOG` entry in `src/data/changelog.ts`.
2. Bump `"version"` in `package.json` to match (without the leading `v`, e.g. `"2.10.0-dev30"`).
3. Run `npx tsc -b && npx vitest run` before committing and pushing.

### 2. Scenario-Only Updates (e.g. `Threshold Containment Services`)
Whenever you only update a built-in scenario's maps, enemies, chests, dialogues, or balance **without** changing game/engine code:
1. Bump `meta.version` in `src/data/tcs/index.ts` (e.g. `'1.0.0'` → `'1.0.1'`), leaving `APP_VERSION` and `package.json` unchanged.
2. Run `npx tsc -b && npx vitest run` to verify structural reachability and Monte Carlo balance.
3. (Optional) Rebuild the standalone `.vss` archive with embedded audio:
   ```bash
   npx tsx scripts/build-tcs-vss.ts <base.vss> <out.vss>
   ```

