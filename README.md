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
- **New / Experimental Features:** Develop, test, and **push on `vdev-1` (dev)** without merging to `main` until ready. After merging a release cycle into `main` (e.g. `v3.7.0`), start the next `vdev-1` cycle on the next minor version at `-dev1` (e.g. `v3.8.0-dev1`) instead of continuing the old `-devN` counter.
- **Update Project Download Button on `main` on Every Dev Release:** Whenever pushing a new dev release on `vdev-1`, also update the Project ZIP download button version on `main` (`latestDevZipVersion` in `src/components/FileManager.tsx`) to match the new `vdev-1` dev version and push `main` (`.github/workflows/deploy.yml` publishes `vdev-1`'s ZIP to both `_site/downloads/` and `_site/vdev-1/downloads/`).
- **Scenario Updates (e.g. TCS Solo/Co-op, Veridian):** Bump scenario version + changelog, verify build & tests, and **push to both `vdev-1` and `main`**.
- **Docs Sync:** Whenever adding a new feature or Scripting API (effect blocks, lifecycle hooks, or syntax), document it in `src/data/apiDocs.ts` (shown in the in-app **Docs** modal) and `README.md` if user-facing.
- **No App Updates:** Do **not** update or rebuild the native/desktop app wrappers (Capacitor Android/iOS or Tauri) anymore; target the web app only.

---

## Changelog

### v3.8.0-dev3 (2026-12-26)
- **Single-Row Editor Hub (`EditorHub.tsx`, `index.css`)**: Placed all 4 Editor Hub buttons in a single 4-column row on desktop.
- **Per-Map Ambient Particles & Unified Trail System (`MapParticlesTab.tsx`, `AmbientParticleCanvas.tsx`, `trailEngine.ts`, `TrailConfigEditor.tsx`, `particleEngine.ts`, `ParticleEditorModal.tsx`, `EntityCreator.tsx`, `PlayAdventure.tsx`)**: Added a dedicated **Particles** tab inside Map Editor with 6 weather presets (Snow, Falling Leaves, Wind Streaks, Rain, Embers/Fireflies, Fog/Dust Motes), sinusoidal sway, anchored/screen modes, live map preview, and a reusable Ribbon/Ghost/Breadcrumb **Trail** system attachable to particles, heroes, monsters, and combat skills.
- **Minimap & Fog of War (`minimapEngine.ts`, `MinimapWidget.tsx`, `VariablesEditor.tsx`, `MapEditor.tsx`, `scriptCodec.ts`, `scriptRunner.ts`, `EffectBuilder.tsx`, `PlayAdventure.tsx`)**: Added configurable corner HUD minimap (`M` toggle + expand overlay) with Fog of War / All Visible / Reveal on Script modes, optional wall LoS (default off), `reveal_minimap()` script block, co-op teammate visibility across all tiles, and `.vsp` persistence.

### v3.8.0-dev2 (2026-12-18)
- **Full Audit Fixes — Combat Flow, Field/IO Validation, P2P Multiplayer & Mobile UI**: Fixed all 36 confirmed bugs from the v3.8.0-dev1 audit across combat (`CombatActionIntent` action lock, `.radial-hud-svg` coin card alignment, `clearLuckTimers`, melee walk-up ordering, enemy AI AoE expansion, signed `-45..45` SP clamping & formulas, post-victory HUD labels), Field/IO (`.vss` filename collisions & `globalMonsterDefeat`, macOS `._*` skip, `.vsp` checksum/`playerPos` validation, `.vsf` color/URL/prototype-key hardening, trigger looping, `extractVideoFrames` hangs, particle `NaN` safety, SFX import serialization), P2P multiplayer (relay reconnect `peer-leave`, `resetReadyWaiter`, split-world hero wipe, idle host `MoveIntent` sync, Boss Ready Check guard, per-controller `inCombat`, peer events/traps/escape bonus turns, orphaned encounter cleanup, stale closures), and mobile UI (`FloatingJoystick` unmount/blur/edge fixes & toggle sync, spectator dialogue pass-through, `100dvh` + `viewport-fit=cover` safe-area insets, responsive `FieldEditor`, `844×390` HUD & compact radial row scaling, touch `MapEditor` painting, `PartyMenuModal` SP bar, disabled button & modal CSS, `SettingsModal` `Escape`, and `ChunkErrorBoundary`).

### v3.8.0-dev1 (2026-12-17)
- **Standalone Field Resonance System, Field Editor & `.vsf` Format (`fieldCodec.ts`, `fieldRenderer.ts`, `FieldCanvas.tsx`, `FieldEditor.tsx`, `FieldResonancePicker.tsx`, `EditorHub.tsx`, `PlayAdventure.tsx`)**: Added versioned `.vsf` envelope codec, HTML5 `<canvas>` renderer (3D Rotating Cylinder, 2D/radial particles, video/frame dot-matrix silhouettes, tactical grid/rings, keyframes, and triggers), standalone **Field Editor** in the Editor Start Menu, `.vss` `fieldPresets.json` persistence, `'legacy'` default for all encounters, and cleaned up unrelated `.agents/`/`.kilo/` scratch files.

### v3.7.0-dev56 (2026-12-17)
- **Fixed Viewport Backdrop (`App.tsx`, `index.css`)**: Moved `AnimatedBackdrop` outside transformed `.view-fade-enter` containers so the 45° moving grid background stays fixed to the viewport and does not scroll with the menu/lists.

### v3.7.0-dev55 (2026-12-17)
- **Menu Title Descender Fix (`index.css`)**: Increased `.main-menu-title` line-height and bottom padding so descenders (`y`, `g`, `p`) are no longer clipped.

### v3.7.0-dev54 (2026-12-17)
- **45° Moving Grid Backdrop, Editor Hub Split & Menu Polish (`AnimatedBackdrop.tsx`, `EditorHub.tsx`, `MainMenu.tsx`, `FileManager.tsx`, `App.tsx`)**: Added a 45° tilted moving grid with floating particles, scan beam, and glowing orbs across all non-gameplay screens; split **Editor** into a 3-card hub (**Create Blank**, **From Template**, **Clone & Manage**); and removed the duplicate Changelog button on the Main Menu.

### v3.7.0-dev53 (2026-12-17)
- **Animated Main Menu, Play Select & Settings Modal (`MainMenu.tsx`, `SettingsModal.tsx`, `FileManager.tsx`, `App.tsx`)**: Added an animated **VoyageScript** Menu Screen with **Settings** (left), **Play** (middle), and **Editor** (right). **Play** opens a clean Adventure Select view with Co-op Join/Host & `.vsp` resume, **Editor** opens the Scenario File Manager with **Edit in Studio** promoted and a **← Menu** button, and **Settings** centralizes Audio volumes/mute, Player Name, and Co-op Relay settings.

### v3.7.0-dev52 (2026-12-16)
- **Enemy AI Chase Grace & Straight-Line Roaming (`encounterEngine.ts`, `VariablesEditor.tsx`, `MapEditor.tsx`, `PlayAdventure.tsx`)**: Enemies now chase toward a hero's last-seen position for a customizable `1.0s` grace window after line of sight breaks, roam by picking random points and verifying straight-line walkability (retrying or waiting if blocked), and expose scenario-wide + per-enemy/spawn-zone tuning in the editor.

### v3.7.0-dev51 (2026-12-16)
- **Consistent Party Menu Modal Sizing (`PartyMenuModal.tsx`)**: Fixed the Party Menu modal height (`min(540px, calc(100dvh - 20px))`) and unified the 2-column grid sizing across **Items** (*Consumables*, *Skill Scrolls*, *Key & Treasure*) and **Equip** so switching tabs never causes the modal to jump or shrink.

### v3.7.0-dev50 (2026-12-15)
- **Cloudflare Workers + Durable Objects WebSocket Relay (`cloudflare-relay/`, `p2pTransport.ts`, `TurnConnectionSettings.tsx`, `.github/workflows/deploy.yml`)**: Added a free-tier Cloudflare Workers + SQLite Durable Objects `wss://` room relay with WebSocket Hibernation, automatic reconnect, `/health` test, and `VITE_CF_RELAY_URL` build integration so co-op connects across strict NAT/CGNAT with no player API keys.

### v3.7.0-dev49 (2026-12-15)
- **Co-op Lobby TURN Connection Settings (`TurnConnectionSettings.tsx`, `MultiplayerLobby.tsx`, `PlayerWindow.tsx`, `p2pTransport.ts`)**: Replaced unreachable `staticauth.openrelay.metered.ca` endpoints with healthy STUN defaults and an in-lobby / join-screen **Connection Settings** panel where Host and Peer can paste, test, and persist a free Metered.ca TURN Credential API key (50 GB/mo free) with instant live room reconnect.

### v3.7.0-dev48 (2026-12-15)
- **Reliable Co-op Lobby Handshake, Scenario Chunk Pacing & HMAC TURN (`PlayerWindow.tsx`, `p2pTransport.ts`)**: Host now re-sends `ScenarioPayload` on `JoinLobbyIntent`, Peer retries `JoinLobbyIntent` every `2.5s` until both lobby state and scenario arrive (with live status badges), chunked scenario transfers are paced for mobile WebRTC stability, and TURN uses fresh 24h HMAC-SHA1 credentials on `staticauth.openrelay.metered.ca`.

### v3.7.0-dev47 (2026-12-15)
- **WebRTC Co-op TURN Relay Fallback (`p2pTransport.ts`)**: Added default STUN + Open Relay TURN/TURNS (`turnConfig` + `rtcConfig.iceServers`) to Trystero room joins so co-op multiplayer connects across strict NATs and mobile/iPad devices after SDP exchange.

### v3.7.0-dev46 (2026-12-15)
- **Natural Enemy Cursor Timing & Singleplayer Full-Party Escape (`combatHud.ts`, `PlayAdventure.tsx`)**: Enemy virtual cursor now mixes immediate picks (~55%) with occasional hesitation (~45%), and succeeding an Escape flip in singleplayer escapes all heroes and ends the encounter immediately (while co-op preserves per-player escape).

### v3.7.0-dev45 (2026-12-14)
- **Field Resonance 3D Combat Backdrop (`FieldResonanceBackdrop.tsx`, `fieldResonance.ts`, `VariablesEditor.tsx`, `MapEditor.tsx`, `PlayAdventure.tsx`)**: Added configurable **Field Resonance** combat backdrops (`Classic (Legacy)`, `Auto-Sync`, `Pulse Dots`, `Tactical Reticles`, `Prism Shards`, `Gale Streaks`, `Danger Alert (!)`) in Scenario Combat Rules (defaulting to `Auto-Sync`) and per-encounter Enemy / Spawn Zone overrides, featuring a parallax radially masked tactical floor grid + centered geometric ring and a full-screen 3D rotating cylinder sweep (`perspective: 1650px`).

### v3.7.0-dev44 (2026-12-14)
- **In-Front Projectile Coin Card & Remove Gameplay Map Switcher (`PlayAdventure.tsx`)**: Anchored projectile/non-melee coin toss cards in front of the acting unit (`right` for heroes, `left` for enemies) and removed the manual map switcher dropdown from the PlayAdventure top-left HUD bar.

### v3.7.0-dev43 (2026-12-14)
- **Combat Drag-to-Pan, Skill Auto-Zoom & 3s Enemy Cursor (`PlayAdventure.tsx`, `combatHud.ts`)**: Added mouse/touch drag-to-pan (`6px` threshold, zoom-proportional clamping, HUD exclusion, auto-reset), skill-side `1.2x` auto-zoom with hover-token focus, and human-like enemy cursor deliberation with decoy hovers hard-capped at `≤ 3.0s`.

### v3.7.0-dev42 (2026-12-14)
- **Mid-Left / Mid-Right Coin Card Alignment (`PlayAdventure.tsx`)**: Fixed scale-aware viewport clamping and live painted-token tracking in the 60fps combat loop so the skill/coin card stays vertically centered (`mid-left` for heroes, `mid-right` for monsters) even as the bottom skill bar collapses and the camera zooms in.

### v3.7.0-dev41 (2026-12-14)
- **Smooth Melee Lunge & Rebound (`PlayAdventure.tsx`)**: Replaced instant 1-frame token jumps during melee strike and rebound with smooth 60fps RAF interpolation so the attacker lunges into the target, deals damage on contact, and smoothly rebounds/retreats.

### v3.7.0-dev40 (2026-12-13)
- **Darker Copper Tails Coin (`PlayAdventure.tsx`)**: Combat coins remain copper when untossed/flipping, turn gold on **Heads**, and turn darker copper on **Tails** (replacing silver).

### v3.7.0-dev39 (2026-12-09)
- **Built-in TCS Terrains & Textures (`MapEditor.tsx`, `MediaPoolManager.tsx`)**: Added a **TCS Terrains (30)** preset picker (with 1-click individual add/paint and **Add All**) plus live texture preview swatches in the Map Editor, and a collapsible **Built-in TCS Pixel Textures (30)** browser with **Remix in Pool** in the Media Pool.

### v3.7.0-dev38 (2026-12-09)
- **Melee Card Token Tracking (`PlayAdventure.tsx`)**: The melee skill/coin card now appears when the unit starts walking and tracks the moving token 1:1 in the 60fps RAF loop until it stops at melee range to toss, then blurs/fades out after the strike.

### v3.7.0-dev37 (2026-12-09)
- **Melee Combat Sequence (`PlayAdventure.tsx`)**: Melee skills now follow **Approach → Coin Toss → Strike** (showing the side-anchored card while walking up, awaiting the full coin toss at melee range, then striking, applying HP/SP, and blurring/fading out the card before retreating); ranged/stationary skills still toss before firing.

### v3.7.0-dev36 (2026-12-09)
- **Scrollable PC Combat Skill Grid (`PlayAdventure.tsx`, `index.css`)**: Capped the PC skill grid at `138px` with `overflowY: auto` and hidden scrollbars (`.no-scrollbar`), keeping the bottom bar compact while showing a peek of row 2 so players know it is scrollable.

### v3.7.0-dev35 (2026-12-09)
- **Sequential Coin Toss, Side-Anchored Card & Clean Coin UI (`PlayAdventure.tsx`)**: Unified player, Enemy AI, and peer skill execution through `executeCombatSkillTurn` so coin tosses always mount (1 `rAF`), flip, and settle (shrinking to 75% `0.2s` before landing) before any attack/HP/SP changes; anchored cards outside the outer radial HUD ring (`left` of heroes, `right` of monsters, viewport-clamped) and removed `"Coin #N"` labels below coins.

### v3.7.0-dev34 (2026-12-09)
- **Always-Small Combat Coin (`PlayAdventure.tsx`)**: The coin is rendered at a constant `0.25x` scale in idle, flipping, and landed states; landing only crossfades copper → gold/silver over the final 200ms (no shrink-on-exit).

### v3.7.0-dev33 (2026-12-09)
- **Fix Project ZIP Download (`FileManager.tsx`, `deploy.yml`):** Replaced the async `fetch()` click handler with a synchronous `<a download>` link (fixing mobile/iPad Safari downloads), published `vdev-1` ZIPs to `_site/downloads/` as well as `_site/vdev-1/downloads/`, and enabled the Project ZIP button on `main`.

### v3.7.0-dev32 (2026-12-09)
- **Combat Coin & Skill Card Timing (`PlayAdventure.tsx`, `index.css`)**: Skill coin cards appear with a stationary copper coin and only flip at the strike impact; the final 200ms crossfades to gold (Heads/Success) or silver (Tails/Fail) while scaling to 0.25x. Melee keeps the card/coin visible through the whole strike/retreat, and the card now enters with a clearing blur and exits with a blur-led fade.

### v3.7.0-dev31 (2026-12-09)
- **Combat Attack Alignment (`PlayAdventure.tsx`)**: Projectile start/end points and melee impact positions are now measured from the painted token rects through the live camera matrix, so attacks land on token centers; melee finishes on the enemy and the striking column lifts for the impact frame.
- **In-Arena Coin Toss (`PlayAdventure.tsx`)**: Coin/dice tosses render inside the combat camera layer next to the attacking token, show only the skill name, and use a text-free copper coin face.

### v3.7.0-dev30 (2026-12-09)
- **Joystick / Overworld Movement Lag Fix (`PlayAdventure.tsx`, `FloatingJoystick.tsx`)**: The overworld camera and local hero are now painted directly every RAF frame while React state (position, hero worlds, HUD) syncs at ~20 Hz, so fast joystick movement no longer reconciles the entire map/HUD tree 60×/s. The joystick also drops per-move `getBoundingClientRect()` layout reads and per-move state updates, using a cached origin plus a direct `translate3d` knob transform.

### v3.7.0-dev29 (2026-12-09)
- **Lazy Map Media Preloading & LRU Caps (`PlayAdventure.tsx`, `mediaCache.ts`, `audioEngine.ts`)**: Play Mode now only decodes the active map’s BGM, painted terrain textures, NPC art/voices, and placement sprites instead of the whole scenario media pool. Decoded textures/audio are capped by LRU caches (24 images / 8 audio buffers) so earlier maps are evicted and garbage-collected on mobile.
- **Combat Asset-Ready Intro Hold (`PlayAdventure.tsx`, `index.css`)**: Combat intros preload the encounter’s BGM, skill SFX, and particle sprites in parallel, always play their normal minimum duration, and hold their dramatic pose with a subtle pulse if assets are still decoding. Combat begins once both the animation and assets are ready, with a 2.5s hard fallback for broken URLs.
- **Copy-on-Write Catalogs & Slimmer AI Snapshots (`aiDmEngine.ts`, `aiDm.ts`, `PlayAdventure.tsx`)**: Maps, monsters, chests, and custom terrains are shared by reference on mount/restart and cloned only when an AI GM mutation touches them; undo snapshots share unchanged catalogs instead of storing full map copies on every checkpoint.

### v3.7.0-dev28 (2026-12-09)
- **Fix NPC Dialogue Freeze (`NpcDialogueOverlay.tsx`)**: Fixed an infinite re-render loop when opening NPC dialogue caused by unstable callback/state dependencies in the slide-in/out `useEffect`.

### v3.7.0-dev27 (2026-12-09)
- **Smooth NPC Dialogue & Log Transitions (`NpcDialogueOverlay.tsx`, `PlayAdventure.tsx`, `index.css`)**: NPC dialogue now slides smoothly up from the bottom when opening and slides back down when closing; the top-right **Log** panel now expands and collapses smoothly using `grid-template-rows`, opacity, and chevron rotation.

### v3.7.0-dev26 (2026-12-08)
- **Single Motion Blur Switch (Combat Only) (`videoSettings.ts`, `PlayAdventure.tsx`)**: Replaced the Video tab slider and Gameplay/UI toggles with a single **Motion Blur** switch, and restricted motion blur exclusively to combat (removing overworld map/player/enemy blur).

### v3.7.0-dev25 (2026-12-08)
- **Scrollable Fixed-Size Settings & Danger Intro Wait (`PlayAdventure.tsx`)**: Made the Settings modal consistent in size across Audio/Interface/Video with a scrollable body on mobile, and ensured **DANGER!!** enemies wait until the combat intro and `0.4s` HUD/skill bar slide-in finish before acting.

### v3.7.0-dev24 (2026-12-08)
- **Visible Combat Arena Centering (`PlayAdventure.tsx`)**: Dynamically reserves `skillBarHeight` as `paddingBottom` on `arenaRef` when the bottom skill bar is shown and transitions it smoothly to `0` when hidden, keeping tokens centered in the visible combat arena at all times.

### v3.7.0-dev23 (2026-12-08)
- **Full Reset & Save Checkpoint Restore (`PlayAdventure.tsx`)**: Reset now reloads all enemies, positions, and world state—or restores directly to the loaded `.vsp` save checkpoint.
- **Mobile `>` Toolbar & Compact Party Stats**: Added a smooth `>` collapsible toggle for the top-left map toolbar on mobile, and compacted `Party Stats` to text width with a smooth accordion on both PC and mobile.
- **Combat Banner & Melee Stance Spacing**: Removed the combat top bar banner pill and increased melee walk `stopGap` so radial HP rings never clip together until the strike lunge.

### v3.7.0-dev22 (2026-12-08)
- **Radial Inspect Outside-Click Fix (`PlayAdventure.tsx`)**: Moved `closeCombatantInspect()` from `onPointerDown` to `onClick` (with `stopPropagation` on tokens) so tapping empty space to the right of a monster or left of a hero closes the inspect panel cleanly without reopening.

### v3.7.0-dev21 (2026-12-08)
- **Side-Aligned Coin Toss & Fixed Bottom Skill Bar (`index.css`, `PlayAdventure.tsx`)**: Made `.combat-skill-bar` a fixed bottom overlay (hiding completely during `luckAnim` without reserving flex space or clipping `arenaRef`), moved the coin/dice toss overlay to the actor's side (left for hero, right for monster), and formatted the actor/skill name as a single line aligned toward the token.

### v3.7.0-dev20 (2026-12-08)
- **Dynamic Frame-Rate-Independent Combat Camera (`PlayAdventure.tsx`)**: Wrapped the battle stage in a GPU `translate3d(x, y, 0) scale(s)` layer driven by `requestAnimationFrame` with `deltaTime` exponential damping (`1 - Math.exp(-lambda * dt)`), clamped arena-edge translation, and neutral framing while a unit inspection modal is open.
- **Cinematic `0.8s` Attack Choreography**: Melee attackers walk to their target over `800ms` while the camera follows their live position (`1.12 -> 1.18`) and tightens to `~1.24x`; ranged/magic skills track the projectile (`1.13 -> 1.24`, `lambda = 16`) until impact.
- **Contextual In-Arena SP Coin Toss**: Coin tosses appear under the attacker for melee, to the right of Hero tokens for ranged/stationary skills, and to the left of monster tokens — facing the arena center — before the strike.
- **Peak-Speed Whip-Zoom & Rebound**: Impact computes `peakScale = 1.32 + 0.34 * (1 - Math.exp(-3.5 * ratio))`, accelerates inward over `135ms` (`u^2.2`) with hit recoil, rebounds to `~1.12x` centered on the enemy (`lambda = 9.5`), waits `340ms`, then retreats and resets the camera to `{ x: 0, y: 0, scale: 1 }` (`lambda = 5.2`).
- **Bottom Skill Bar Auto-Hide & Cleanup**: The skill HUD slides down (`translateY(140%)`) during actions and returns after the retreat; all camera rAF loops, coin timers, and sequence timeouts are cleaned up on combat exit/unmount.

### v3.7.0-dev19 (2026-12-08)
- **Exact 360° Sword Swing Aiming (`PlayAdventure.tsx`, `index.css`)**: Left-clicking on PC aims the sword swing arc and hit cone at the exact mouse cursor angle (`Math.atan2`), and mobile Sword swings follow the exact active joystick direction (`-75deg` to `+75deg` symmetric sweep).

### v3.7.0-dev18 (2026-12-08)
- **Signed Dynamic SP Color (`combatHud.ts`, `RadialCombatToken.tsx`)**: Updated radial SP text color so `0` is grey (`#8e96a4`), `+` SP scales from grey toward vivid blue (`maxSp`), and `-` SP scales from grey toward crimson red (`minSp`).

### v3.7.0-dev17 (2026-12-08)
- **Skill Hover Drawer Auto-Close (`PlayAdventure.tsx`)**: Clicking a combat skill now clears `hoveredSkill` and closes `.skill-hover-drawer` during target selection, confirmation, and attack animations.

### v3.7.0-dev16 (2026-12-08)
- **Inspect Camera Centering Fix (`PlayAdventure.tsx`)**: Switched `openCombatantInspect` from `getBoundingClientRect()` to untransformed `offsetLeft`/`offsetTop` layout offsets so clicking another hero or monster while already inspecting centers the new unit accurately in the visible play area.

### v3.7.0-dev15 (2026-12-08)
- **Combat Token Turn Highlights (`RadialCombatToken.tsx`, `PlayAdventure.tsx`)**: Removed the passive `selectedTargetId` yellow glow ring so enemies no longer look highlighted during a hero's turn (highlighting only on their own turn or during active skill target selection).

### v3.7.0-dev14 (2026-12-08)
- **True Screen-Space Motion Blur (`PlayAdventure.tsx`, `particleEngine.ts`)**: Map background now blurs only when the camera actually scrolls (remaining crisp when clamped at map edges), while the player token, moving enemies, and moving particles each receive velocity-based directional motion blur.

### v3.7.0-dev13 (2026-12-08)
- **Video Settings Tab & Motion Blur (`videoSettings.ts`, `PlayAdventure.tsx`)**: Added a **Video** tab in Settings with an adjustable **Motion Blur** slider (`0%–100%`, default `40%`) and independent **Gameplay** & **UI** toggles (both ON by default). Applies dynamic directional blur during 2D map movement and combat camera zoom (**Gameplay**), plus transition blur pulses on sliding skill drawers and inspect panels (**UI**), remaining crisp (`0px`) when still.

### v3.7.0-dev12 (2026-12-08)
- **PC Skill Hover Drawer (`index.css`, `PlayAdventure.tsx`)**: Removed the `?` inspect button on PC (kept on touch/mobile) and added a `.skill-hover-drawer` that smoothly slides full skill details & Effect Blocks up from underneath the purple skill bar header on hover (including cooldown/unaffordable skills, in both Radial and Legacy HUD modes).

### v3.7.0-dev11 (2026-12-08)
- **Smooth Inspect Panel Slide & Centered 1.65x Zoom (`PlayAdventure.tsx`)**: Kept radial inspect panel slots persistently mounted so the side skills panel smoothly slides both in and out, and dynamically centered the inspected hero/monster token in the visible play area at `1.65x` scale (`1.35x` on mobile).

### v3.7.0-dev10 (2026-12-08)
- **Scenario-Only Combat Intro Transition (`PlayAdventure.tsx`)**: Removed the **Combat Intro Transition** selector from the in-game Settings → Interface tab so transitions (`Diagonal Slash` / `Classic` / `Instant`) are configured strictly per scenario in **Rules, Vars & Hooks**.

### v3.7.0-dev9 (2026-12-08)
- **Radial Combat HUD & Inspect Camera (`RadialCombatToken.tsx`, `combatHud.ts`, `PlayAdventure.tsx`)**: Added SVG radial token HUD (CW HP ring + current HP number, curved Mana arc + curved `<textPath>` number, dynamic-color SP number), synchronized `0.4s` HUD pop-out & skill bar slide-in, center-sliding PC hover cards, and click-to-inspect camera zoom with opposite-side Skills panel (`Back` / outside click / `Escape`).
- **Audio & Interface Settings Sections**: Split in-game Settings into **Audio** and **Interface**, with a persisted **Combat HUD** dropdown (`Radial` vs `Legacy`).

### v3.7.0-dev8 (2026-12-08)
- **Settings Modal Version Footer (`PlayAdventure.tsx`)**: Replaced `"Saved automatically to this browser."` with the live `APP_VERSION` string.

### v3.7.0-dev7 (2026-12-08)
- **Player-Centered 1.0s Diagonal Split (`combatIntro.ts`, `PlayAdventure.tsx`)**: Anchored the diagonal slash line and split centroid directly on the player's zoomed screen position and extended the screen-splitting animation to `1.0s` (`1000ms`).

### v3.7.0-dev6 (2026-12-08)
- **Diagonal Slash Timing Tune (`PlayAdventure.tsx`)**: Extended the eye-view + slash-line hold to `1.0s` (`1000ms`) and the left/right diagonal screen-split animation to `0.6s` (`600ms`).

### v3.7.0-dev5 (2026-12-08)
- **Diagonal Slash Intro Timing & Layering Fix (`PlayAdventure.tsx`, `combatIntro.ts`)**: Captures the map frame immediately at `t = 0ms`, fades in the glowing diagonal slash line and eye-view focus within `80ms` for a `0.5s` hold, mounts `EncounterRunner` and the mid-top banner underneath at `500ms`, slices the map left/right (`500ms–900ms`), and holds the revealed banner for `1.0s` before settling into the HUD badge.

### v3.7.0-dev4 (2026-12-08)
- **Fix Add Hero & Add Monster Buttons (`App.tsx`)**: Fixed `EntityCreator` callbacks (`onChangeCharacters`, `onChangeEnemies`) writing to `scenario.heroes` and `scenario.monsters` instead of legacy `characters`/`enemies` keys.

### v3.7.0-dev3 (2026-12-08)
- **Inline Particles Studio Tab (`App.tsx`, `ParticleEditorModal.tsx`)**: Converted **Particles** into an inline Studio tab alongside the other editors (while preserving modal-open from skill/effect editors).
- **Rules, Vars & Hooks Cleanup (`VariablesEditor.tsx`)**: Removed legacy Backstab Check Mode / thresholds and Battle BGM fields, and added **Combat Intro Transition** (`Diagonal Slash` / `Classic` / `Instant`) to the Rules tab.

### v3.7.0-dev2 (2026-12-08)
- **Diagonal Slash Combat Intro & Presets (`combatIntro.ts`, `PlayAdventure.tsx`)**: Added selectable `combatIntroPreset` (`slash` | `classic` | `instant`, default `slash`) in Audio & Visual Settings (`localStorage`), featuring an eye-view vignette + entity glow + camera zoom, a center-anchored random diagonal split with glowing cut streaks sliding apart, and mid-top `AMBUSH!!` / `DANGER!!` banner slams (with crimson tint fade for `danger`).

### v3.7.0-dev1 (2026-12-07)
- **In-Game Music & SFX Audio Settings (`PlayAdventure.tsx`, `audioEngine.ts`)**: Added an in-game Audio Settings modal (accessible via the `⚙` button next to the HUD Mute button) with independent **Music (BGM)** and **Sound Effects (SFX)** volume sliders, per-channel mute toggles, master mute, an SFX **Test** button, and **Reset**.
- **Saved Audio Preferences**: Persisted music/SFX volume and mute settings automatically in `localStorage` (`voyagescript_audio_settings_v1`).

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

### v2.10.0-dev17 (2026-12-06)
- **World-Reactive NPCs & Branching Dialogue Node System**: Added `NpcDefinition` & `DialogueTree` schema (`.vss` & `.vsp` persisted), the `NPCs` Studio editor (`src/components/NpcEditor.tsx`) with ordered World-State Override Rules, NPC map token placement with floating `!`/`?`/💬 badges (`src/components/MapEditor.tsx`), scriptable NPC actions (`move_npc`, `set_npc_dialogue`, `set_npc_visibility` in `scriptCodec.ts`/`scriptRunner.ts`/`EffectBuilder.tsx`), mobile/tablet-friendly 4-node Visual Dialogue Graph (`src/components/DialogueNodeGraphModal.tsx`), responsive typewriter dialogue overlay (`src/components/NpcDialogueOverlay.tsx`), and proximity-based P2P dialogue sync with initiator-only locking.

### v2.10.0-dev16 (2026-12-06)
- **Fading Bottom Loot Feed, Local Per-Player Bags, Combat Loot Split & Transfers**: Replaced intrusive chest/pickup notification banners with `src/components/LootToastFeed.tsx` fading "+Gold / +Items" pills at bottom-center (silently logged in Log history). Moved multiplayer rooms to per-player local bags & Gold wallets (`src/engine/multiplayerLootEngine.ts`, persisted in `.vsp` savepoints), added fair round-robin combat loot splitting (`splitCombatLoot`) with targeted `LootToast` P2P broadcasts, and added out-of-combat item & Gold Transfer controls in `src/components/PartyMenuModal.tsx` (`BagActionIntent`).

### v2.10.0-dev15 (2026-12-06)
- **2-Column Party Menu (`Items` & `Equip`), Unequip & Combat Rules**: Replaced top-bar inline bag pickers with `src/components/PartyMenuModal.tsx`, separating `Items` (`Consumables`, `Skill Scrolls`, `Key & Treasure`) from the dedicated `Equip` tab with Hero selector bar, live ATK/AC diff previews, and `Unequip` buttons (`src/engine/equipmentEngine.ts`). Enforced combat locks on gear swaps/unequips (including P2P Host validation) and restricted the battle `Items` submenu to `Consumables` only.

### v2.10.0-dev14 (2026-12-06)
- **Campaign Finished & Total Results Screen**: Added cumulative `.vsp`-persisted Run Telemetry (`src/engine/campaignTelemetry.ts`), dynamic `S`/`A`/`B`/`C` rank scoring, Party Breakdown with MVP badges, the `complete_campaign` script trigger (`EffectBuilder`, `scriptCodec`, `scriptRunner`, `MapEditor`), real-time `CampaignCompleted` P2P broadcast sync (`p2pTransport.ts`, `PlayerWindow.tsx`), celebratory particle bursts, and Discord run summary export (`src/components/CampaignResultsModal.tsx`).

### v2.10.0-dev13 (2026-12-06)
- **Project ZIP Download Fix**: Updated `.github/workflows/deploy.yml` to bundle `dist/downloads/voyagescript-<version>.zip` for `vdev-1` builds and updated `FileManager.tsx` to fall back to the GitHub `vdev-1` archive ZIP when running locally.

### v2.10.0-dev12 (2026-12-06)
- **Persona-Style Custom Hero Level-Up Rewards**: Added `Character.levelUpRewards` and optional `maxSkillSlots` in `EntityCreator`, `levelUpEngine.ts`, and `PlayAdventure.tsx` so creators can define per-level milestones per hero (Learn New Skill, Upgrade/Replace Existing Skill, and Bonus Stats `+HP/+SP/+Mana/+AC/+ATK`), showcased in the Victory Screen with `NEW SKILL!` / `UPGRADED!` badges and a Forget/Replace picker when skill slots are full.

### v2.10.0-dev11 (2026-12-06)
- **Zero-API-Key Direct SFX Browser & Offline Synth Importer**: Added `SfxBrowserModal` in the Media & Audio tab with 3 key-free sources: a curated CC0 Game Audio Library (jsDelivr CDN), Internet Archive public-domain audio search (`archive.org/advancedsearch.php`), and an offline `jsfxr`-style procedural `.wav` synthesizer (Hit, Magic Cast, Explosion, Coin/Pickup, UI Click + Pitch/Decay sliders), each with instant Play/Stop preview and one-click **Import to Scenario** by clean editable ID.

### v2.10.0-dev10 (2026-12-06)
- **IndexedDB Autosave Hydration Fix**: Fixed a mount-time race condition in `App.tsx` where `localStorage` autosave timestamps were overwritten before `idbLoadAutosave()` finished, causing uploaded music and large Media Pool assets to disappear on page refresh.

### v2.10.0-dev9 (2026-12-06)
- **Skill Scrolls & `teach_skill` Script Block**: Added **Skill Scroll** items (`LootItem.teachesSkill` + `allowedHeroIds`) in `ChestManager` and Party Bag (`Learn` button with hero compatibility & duplicate checks) plus a `teach_skill` `EffectBlock` in `EffectBuilder` / `scriptRunner` to teach new skills to specific heroes mid-adventure.

### v2.10.0-dev8 (2026-12-06)
- **Batch Media Upload Fix**: Fixed multi-file upload in `MediaPoolManager` so batch-uploading multiple **Textures**, **SFX**, or **Music** files at once adds all selected files cleanly.

### v2.10.0-dev7 (2026-12-06)
- **2D Particle Editor & Engine**: Added an object-pooled Canvas 2D particle engine (`src/engine/particleEngine.ts`), Studio **2D Particle Editor Modal** with a live mini grid preview, 5 starter presets, and Motion/Visuals/Color tabs saved in `.vss` `particles.json` (with lightweight runtime emitter/hazard state in `.vsp`), plus emitter pickers on Map Props, Custom Tiles, and Skills.
- **Lobby `.vsp` Savepoint Matching & Lock**: Added `worldChecksum` validation for `.vsp` savepoints in the Multiplayer Lobby, a *"Savepoint Loaded — Heroes & Loadouts Locked"* mode that auto-maps joining P2P peers to saved hero slots, and an **Unload Savepoint** option for fresh runs.

### v2.10.0-dev6 (2026-12-06)
- **Target-Directed Combat Animations**: Melee skills now lunge directly toward the target's actual position (stopping right in front of the target), and ranged/magic projectiles launch from the attacker and land directly on the target.

### v2.10.0-dev5 (2026-12-06)
- **Global On Hero Ambush & On Enemy Danger Scripts**: Removed the hardcoded `+3` Shield on hero ambush (defaults to nothing), and added **Global On Hero Ambush (AMBUSH!!)** and **Global On Enemy Danger (DANGER!!)** `EffectBuilder` scripts in **Variables & Rules** that run after `On Combat Start`.

### v2.10.0-dev4 (2026-12-06)
- **Compact Victory Result Screen**: Bounded the Victory Result Screen to `calc(100dvh - 16px)` with a pinned header, scrollable body, and compact mobile landscape spacing so the `VICTORY!!` banner and **Continue to Map** button are never clipped.

### v2.10.0-dev3 (2026-12-06)
- **Multi-Touch Controls**: Tracked active joystick pointer ID and triggered **Sword** & **Interact** on `pointerdown` so you can move and swing/interact simultaneously on mobile.
- **Mobile Layout & Top Bar Cleanup**: Moved `AMBUSH!!`/`DANGER!!` inline in the combat top bar, redesigned the Scenario File Manager hero/action grid and scenario cards (`minmax(min(100%, 270px), 1fr)`) so mobile doesn't zoom out, and removed the redundant **Host Multiplayer** button from the top P2P Co-op bar.

### v2.10.0-dev2 (2026-12-05)
- **Lobby Skill Inspector**: Clicking the `N skills` badge on any hero card in the Multiplayer Lobby expands a list of that hero's skills, costs, targets, and descriptions.
- **Per-Scenario Host Multiplayer**: Added a **Host Multiplayer** button right next to **Start** on every scenario card.
- **Official vs. Custom Scenarios**: Separated **Official Scenarios** (with **Clone** to copy into Custom Scenarios) from **Custom Scenarios**.

### v2.10.0-dev1 (2026-12-05)
- **Serverless P2P Multiplayer:** Host-authoritative WebRTC (`trystero`) rooms with shareable room codes / invite links, a 1-hero-per-player lobby, and reconnect recovery that re-binds your hero and teleports it to the Host tile.
- **Proximity Combat Encounters:** Single-tile encounters pull heroes and enemies within `aggroRadius`; free-roam enemies chase free-roamers; mid-combat hero (SP coin-flip ambush) and enemy join-ins are buffered until the current action ends and inserted by advantage state.
- **New Character Scripts:** `On Combat Enter` and `On Ambush` slots.
- **Hardening & Sync:** Merged all `v2.10.0` features, prevented peers from hijacking the Host `controllerId`, and sanitized non-finite SP, turn-index, and timestep inputs.

### v2.8.0-dev13 (2026-12-04)
- **Gemini Presets & Fetch Models:** Replaced deprecated Gemini 2.5 presets with `gemini-4-hydrogen` (default), `gemini-3.8-flash`, `gemini-3.5-flash-lite`, and `gemini-2.5-flash-lite`, and added a **Fetch Models** button in **AI GM Config** to dynamically list text `generateContent` models.
- **Reasoning Tier Toggle:** Added a `Low` / `Medium` / `High` Reasoning Tier toggle (`localStorage`) that sends `generationConfig.thinkingConfig.thinkingLevel` for Gemini 3+ / 4 models and omits it for legacy 2.5 models and non-Gemini providers.
- **AI GM Rename & Icon Swap:** Replaced all user-facing **DM / Dungeon Master** references with **GM / Game Master**, and swapped **Import `.vss / .json`** (`Download` icon) and **Export `.vss`** (`Upload` icon) icons in the studio header.
- **VoyageScript GitHub Pages Paths:** Updated favicon to relative `./favicon.svg` and updated live URLs for the `voyagescript` GitHub Pages repository.

### v2.8.0-dev12 (2026-12-04)
- **Mobile Studio UI Overhaul:** Collapsed the studio topbar into a single compact row on mobile (`←`, title, `Play`, and a `⋯` overflow menu for Mode/Docs/Changelog/Import/Export/Reset), turned studio tabs into a single-row horizontally scrollable strip, and converted split-pane editors (Heroes & Monsters, Loot Chests, Map Editor, Sandbox Combat, API Docs) to responsive stacked layouts with horizontal picker strips and tighter card/EffectBuilder padding.
- **Hero / Monster Scopes & Random Targets:** Replaced relative `Enemy`/`Ally` scopes and skill targets everywhere with absolute Hero/Monster targeting (`all_monsters`, `all_heroes`, `ran_monster`, `ran_hero`, `ran_all`, plus `random_all` skill target and Sandbox Combat support), while keeping legacy script aliases.
- **Target Variables & Faction Checks:** Added `var Target1 = ran_monster` (store & reuse a picked unit across multiple blocks) and `IsHero(unit)` / `IsMonster(unit)` conditions across Blocks, VoyageScript, Visual Node Graph, Runtime, and API Docs.

### v2.8.0-dev11 (2026-12-04)
- Added automatic **Compact Mobile Landscape Mode** (`height <= 520px`) in Play Mode: `38px` map tiles, slim Exploration HUD, auto-collapsed `Party Stats` & `Log`, and compact touch controls (`92×92` Joystick, `66×66` Interact).
- Overhauled **Mobile Battle Screen**: pinned bottom Action Bar (`maxHeight: 34vh`, scrollable compact skill cards), scrollable center arena, smaller tokens (`42px` heroes / `44px` enemies), tighter HP/SP/MP bars, and `Sanity` → `SP` label cleanup.
- Fixed **Mobile Portrait** studio layout and enforced **Landscape Mode** when playing.
- Compacted **EffectBuilder** add-block buttons into a categorized dropdown menu.

### v2.8.0-dev10 (2026-12-04)
- Added **AI Game Master Mode** slide-out drawer in Play Mode supporting **Google Gemini API**, **OpenAI-Compatible (OpenRouter)**, and **Local Ollama** (`localStorage` only), with tone presets and **Rolling Campaign Summary** memory.
- Added **Organic World Reality** (`dmWorldNotes` + **2d6 Oracle**), **Two-Step Free-Form Action Loop**, and live session-local world mutations (`MODIFY_ENTITY_HP`, `ADD_STATUS`, `TRANSFER_ITEM`, `UPDATE_MAP_TILE`, `SPAWN_ENTITY`, `SPAWN_CHEST`, `CREATE_CONNECTED_MAP`, `PLAY_AUDIO`) with an **Undo Last AI Edit** snapshot stack.

### v2.8.0-dev9 (2026-12-04)
- Rebranded the studio to **VoyageScript**, introduced native **`.vss`** scenario files, and added **Savepoint** nodes with **`.vsp`** progress save/load.

### v2.8.0-dev8 (2026-12-04)
- Added **Custom Ground Creator**, **Media & Audio Pool** with a built-in **Pixel Art Texture Painter**, **Web Audio Starter Sounds & Music**, `play_sound()` script block, and downloadable Project ZIPs for dev builds.

### v2.10.0 (2026-12-05)
- **Combat Transitions & Victory Result Screen**: Two-phase diagonal slash + cross-fade transitions into and out of combat, persistent `AMBUSH!!` / `DANGER!!` top-center battle banners, and an angular Victory Result Screen showing XP, Gold, dropped items, and level-up stat gains (`+Max HP`, `+ATK`).
- **Overworld Sword & Escape Overhaul**: Directional `M1` / `Space` / `F` sword swing with animated sweep SVG and `sfx_sword` audio; unaware non-boss strikes trigger `AMBUSH!!`, chasing strikes trigger Normal combat, enemy catches trigger `DANGER!!` (no pre-combat coin tosses). Escape uses a coin toss (bonus enemy turns on failure), removes escaped non-bosses from the map, and is disabled for Bosses & Guardians.
- **Map Decorations & Event Persistence**: 50-prop Decorations tab in the Map Editor with passability, sight-blocking, and interaction support, plus Stay vs. Disappear options for Events.
- **Scripting & Editor Upgrades**: `var_apply` + unit-exclusive `var` blocks, `lowest_hp_ally`/`lowest_sp_ally`/`lowest_mana_ally` scopes, `dmgDealt`/`lastDmg` formula vars, skill copy/paste, right-click map node deletion, 6-dot drag reordering, enemy skill sequences with AI cursor previews, and IndexedDB + localStorage dual autosave.

### v2.9.0-dev15 (2026-12-05)
- **In-Combat AMBUSH!! / DANGER!! Banner**: Added a slanted `AMBUSH!!` / `DANGER!!` callout banner at the top-center of the Combat Screen matching the combat entry transition style.

### v2.9.0-dev14 (2026-12-05)
- **Victory Result Screen**: Added a stylish combat result screen displaying XP gained, Gold earned, items obtained, and each hero's level, XP bar, and level-up stat gains (`+Max HP`, `+ATK`).
- **Fused Cross-Fade Transitions**: Added a smooth dark cross-fade curtain when exiting the Result Screen to the map and deepened the combat entry backdrop so screens blend seamlessly.
- **Boss & Guardian Escape Removal**: Removed the Escape button and blocked escaping for both Boss-tier enemies and non-ambushable Guardians (`direct_fight`).

### v2.9.0-dev13 (2026-12-05)
- **Two-Phase Combat Curtain Transition**: Upgraded combat entry to cover the map with the flash/diagonal slash wipe, switch to Combat behind the curtain at midpoint, and wipe open to reveal the battle.
- **Event Combat Transitions**: Event-triggered combat encounters now also use the combat entry transition.

### v2.9.0-dev12 (2026-12-05)
- **Combat Entry Transitions**: Added a Persona/JRPG-style flash and diagonal slash wipe transition when entering combat.
- **AMBUSH!! / DANGER!! Overhaul**: Removed pre-combat coin/dice tosses. Striking an unaware non-boss enemy with your sword triggers **AMBUSH!!** (`Heroes First + 3 Shield`); striking a chasing enemy triggers **Normal** combat; getting caught by a non-boss enemy triggers **DANGER!!** (`Enemies First`). Bosses and Guardians enter normal combat without AMBUSH!!/DANGER!! callouts.
- **Escape Rules**: Escaping from a non-boss enemy removes it from the map, and escaping is disabled during Boss battles.

### v2.9.0-dev11 (2026-12-05)
- **Escape Coin Toss**: Escaping combat now flips a coin with success odds based on living ally vs. living enemy percentage and average level gap, with the coin flip animation.
- **Failed Escape Penalty**: Failing to escape (Tails) grants all living enemies 1 bonus turn before returning control to the active hero.
- **Target Selection Fix**: Fixed escaping while on the target-selection screen leaving the skill tab stuck on select-target when returning to combat.

### v2.9.0-dev10 (2026-12-05)
- Added animated **320ms Sword Sweep SVG + glowing arc** (`.anim-sword-sweep`) and dedicated **`sfx_sword`** whoosh SFX in `audioEngine.ts`.

### v2.9.0-dev9 (2026-12-05)
- Bound **M1 (Left-Click)** on the map to swing your sword toward the cursor direction (alongside `[Space]` / `[F]` and mobile **Sword** button).

### v2.9.0-dev8 (2026-12-05)
- Added **Overworld Sword Swing** (`[Space]` / `[F]` or mobile **Sword** button) to strike enemies on the map with a directional slash arc for **Hero Ambush** (First Strike + 3 Shield), replacing passive walk-in backstabs.

### v2.9.0-dev7 (2026-12-05)
- Added a **3-tab Map Editor palette** (`Terrain`, `Tokens`, `Deco (50)`) with a searchable, categorized grid of **50 built-in decorations** (Torches, Trees, Fountains, Sewage Covers, Altars, Barrels, etc.).
- Decorations support per-node **Passable**, **Blocks Enemy Sight**, and **Interactable (`[E]`)** with Narrative, Choices, On-Interact Scripts, and glow effects in Play Mode.
- Added **After Resolving: Disappear / Stay on Map** (`persistAfterResolve`) to both Event Triggers and Interactable Decorations.

### v2.9.0-dev6 (2026-12-05)
- Replaced `var_mod` and `var_damage` in `EffectBuilder` with **`var_apply`** (applies variables declared in Variables & Rules, editing all dict keys in one block) and **`var`** (unit-exclusive local counters/tags like `Charge` or `Marked`).

### v2.9.0-dev5 (2026-12-05)
- Restored categorized block-type picker dropdowns for `coin_flip` (`ON HEADS:` / `ON TAILS:`) and `repeat` blocks in `EffectBuilder`.
- Fixed text selection in inputs triggering card dragging by arming `draggable` only on the 6-dot `GripVertical` handle across `EffectBuilder`, `EntityCreator`, and `MapEditor`.

### v2.9.0-dev4 (2026-12-05)
- Added `lowest_hp_ally`, `lowest_sp_ally`, and `lowest_mana_ally` target scopes across `EffectBuilder`, `scriptCodec`, and `scriptRunner`.
- Added `dmgDealt` and `lastDmg` formula identifiers so follow-up/coin-flip blocks can scale off damage dealt (e.g. `dmgDealt * 0.2`).

### v2.9.0-dev3 (2026-12-05)
- Added **Copy & Paste Skill** in `EntityCreator` to duplicate abilities across Heroes and Enemies with fresh block IDs.
- New variables in `VariablesEditor` now start blank (`name`, `initialDict`, `description`).
- Added **Right-Click to Delete Node** in `MapEditor`.

### v2.9.0-dev2 (2026-12-05)
- Added **Coin Flip & Dice Roll animations** above the bottom battle action bar whenever a Hero or Enemy skill executes `coin_flip`, `coin_toss`, or `dice_gte`.
- Added **6-dot drag handles (`GripVertical`)** for dragging and reordering blocks in `EffectBuilder`, skills in `EntityCreator`, and enemy skill sequence steps in `MapEditor`.
- Fixed dictionary key input losing focus after each keystroke in `VariablesEditor`.
- Added **IndexedDB + `localStorage` dual autosave** (`autosave.ts`) with a live `Autosaved` badge in the top bar.

### v2.9.0-dev1 (2026-12-05)
- Added per-enemy slot **Skill Sequences** with optional **Target Rules** on Map Enemy Nodes (`MapEditor.tsx`).
- Upgraded Enemy AI in `PlayAdventure.tsx` to execute looping skill sequences or fall back to priority-based Smart AI (heal/shield injured allies, buff unbuffed teammates/self, and tactically target heroes).
- Added **two-step fake mouse cursor animation** that moves from the skill bar up onto the battle stage to highlight and click the chosen hero or teammate/self token.

### v2.9.0 (2026-12-04)
- Merged all dev features into `main`: VoyageScript rebrand, `.vss`/`.vsp` formats, Custom Ground Creator, Media & Audio Pool, SP/Mana, `skip_turn()`, mobile landscape Play Mode, and compact EffectBuilder dropdown.

### v2.8.0-dev7 (2026-12-04)
- Updated `apiDocs.ts` and `README.md` with full documentation for all latest features and changelog history.

### v2.8.0-dev6 (2026-12-04)
- Unified `Sanity` -> `SP` across formulas, scripts, and campaigns (`50 + SP * 2`), while displaying `Sanity` on the player HUD & battle bars.
- Added a dedicated **Mana** resource & API: `maxMana`, `currentMana`, skill `manaCost`, `heal_mana(amount, scope)` EffectBlock, and `Mana` / `maxMana` formula identifiers.

### v2.8.0-dev5 (2026-12-04)
- Removed hardcoded per-turn SP regeneration in favor of a customizable `heal_sp` EffectBlock in Turn Start Scripts (configured in `globalTurnStart` for Astral Labyrinth).
- Added `skip_turn` EffectBlock with optional `Spend Stack` variable & cost so skills can skip a target's upcoming turn(s) by spending stacks.

### v2.8.0-dev4 (2026-12-04)
- Added `Random Enemy` and `Random Ally` skill targeting in Entity Creator & Combat with a **Confirm / Cancel** prompt before rolling the random target.

### v2.8.0-dev3 (2026-12-04)
- Fixed post-combat `requestAnimationFrame` loop termination bug so movement & roaming enemies resume reliably after Victory or Escape.

### v2.8.0-dev2 (2026-12-04)
- Fixed post-combat movement lock when Victory banner is displayed and guarded `activeCombatPlacementId` during the 1-frame victory transition.

### v2.8.0-dev1 (2026-12-04)
- Replaced grid-stepped Play Mode movement with 60fps smooth continuous 2D movement and wall/water/door sliding collision (grid is Editor-only).
- Added `[E]` interactable prompts on PC and a **Virtual Analog Joystick + Interact Button** on mobile/touch devices.
- Moved Party Stats to Top-Left and Notifications/Bag to Top-Right (both collapsible).
- Added d20 Backstab rolls and full Editor customizability in Adjustable Scenario Rules.

### v2.8.0 (2026-12-04)
- Added directional facing (`▲ ▼ ◀ ▶`), forward 90° enemy sight cones, and directional encounter outcomes.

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

