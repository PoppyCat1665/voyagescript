# Survey Explorer 2 Handoff — TCS Map & Portal Room Layouts

**Core Summary:** All five portal maps in the Threshold Containment Services (TCS) campaign (`src/data/tcs/portal1.ts`–`portal5.ts`) currently share the exact same `44×30` 6-room + 5-corridor layout template, differing only in terrain tiles, props, NPCs, chests, and enemies. Because `PORTAL_META` (`src/data/tcs/contract.ts`) and `buildHubMap()` (`src/data/tcs/hub.ts`) decouple portal entry/return coordinates and boss/miniboss placement IDs from internal room geometry, `portal1.ts` (The Basement) can remain untouched while `portal2.ts`–`portal5.ts` are redesigned with unique topologies and progressively larger dimensions.

---

## 1. Observation

### 1.1 Git Branch State
- Command: `git status -sb && git branch -a && git log -n 5 --oneline`
- Result: Current `HEAD` is on `vdev-1` at `d9ab475 Split Docs modal into Game Guide and Scripting API header tabs` (only untracked `.agents/` in working tree).

### 1.2 TCS Campaign Architecture & Portal Progression
- **`src/data/tcs/index.ts:43-147`**: `buildTcsScenario()` assembles `TCS_CAMPAIGN` (and `buildTcsCoopScenario()` derives `TCS_COOP_CAMPAIGN`) from:
  - `buildHubMap()` (`src/data/tcs/hub.ts:193-335`), a `44×30` threat-free Hub (`tcs_hub`) containing 5 portal alcoves (`hub_portal_1`..`hub_portal_5`).
  - `buildPortal1()`..`buildPortal5()` (`src/data/tcs/portal1.ts`–`portal5.ts`).
  - Portals 2–5 in `hub.ts:297-332` are gated by `door` placements (`hub_door_p2`..`hub_door_p5`) with `doorCondition: { kind: 'enemy_defeated', placementId: PORTAL_META[wing].bossPlacementId }`.
- **`src/data/tcs/contract.ts:15-77`**: `PORTAL_META` defines per-wing contracts:
  - `mapId`, `entry: { x, y }`, `hubReturn: { x, y }`, `minibossPlacementId: 'p{1..5}_pl_miniboss'`, `bossPlacementId: 'p{1..5}_pl_boss'`.
  - Currently, **every** portal has `entry: { x: 4, y: 24 }`.
- **`src/data/tcs/lib.ts:243-319`**: `MapBuilder` constructs static `ScenarioMap` objects (`tiles: TerrainType[]` initialized to `wall`, `fill(rect, tile)`, `corridor(x1, y1, x2, y2, tile, thickness)`, `set(x, y, tile)`, `place(MapPlacement)`). There is **no** procedural dungeon generator — every TCS map is hand-built in TypeScript.
- **`src/data/tcs/tiles.ts:219-290`**: `TCS_TERRAINS` defines 5 custom terrains per wing (floor, variant/hazard floor, wall, etc.).
- **`src/App.tsx:30,153,160,175,241`** & **`scripts/build-tcs-vss.ts:11,29`**: `TCS_CAMPAIGN` and `TCS_COOP_CAMPAIGN` are imported directly into the app's official scenarios and `.vss` build script.

### 1.3 Identical `44×30` 6-Room Layout Across All 5 Portals
Comparing `buildMap()` across all five portal files reveals nearly identical room coordinates, sizes, corridors, and key placement positions:

| Feature / Room | Portal 1: Basement (`portal1.ts:301-409`) | Portal 2: Parking (`portal2.ts:342-474`) | Portal 3: Mall (`portal3.ts:352-507`) | Portal 4: Forest (`portal4.ts:350-482`) | Portal 5: Graveyard (`portal5.ts:404-546`) |
|---|---|---|---|---|---|
| **Map Size** | `44 × 30` | `44 × 30` | `44 × 30` | `44 × 30` | `44 × 30` |
| **Room 1 (Entry)** | `{x:2,y:21,w:7,h:7}` | `{x:2,y:20,w:8,h:8}` | `{x:2,y:21,w:7,h:7}` | `{x:2,y:21,w:7,h:7}` | `{x:2,y:21,w:7,h:7}` |
| **Room 2 (Main)** | `{x:11,y:20,w:10,h:8}` | `{x:12,y:19,w:10,h:9}` | `{x:11,y:19,w:11,h:9}` | `{x:11,y:20,w:10,h:8}` | `{x:11,y:19,w:11,h:9}` |
| **Room 3 (Top-Mid)** | `{x:10,y:8,w:12,h:10}` | `{x:11,y:6,w:11,h:10}` | `{x:10,y:6,w:12,h:11}` | `{x:10,y:8,w:12,h:10}` | `{x:10,y:6,w:12,h:10}` |
| **Room 4 (Bot-Right)** | `{x:24,y:18,w:10,h:9}` | `{x:24,y:18,w:10,h:9}` | `{x:24,y:18,w:10,h:9}` | `{x:24,y:18,w:10,h:9}` | `{x:24,y:18,w:11,h:9}` |
| **Room 5 (Miniboss)** | `{x:24,y:4,w:9,h:11}` | `{x:24,y:4,w:9,h:11}` | `{x:24,y:4,w:9,h:11}` | `{x:24,y:4,w:9,h:11}` | `{x:24,y:4,w:9,h:11}` |
| **Room 6 (Boss)** | `{x:34,y:4,w:8,h:11}` | `{x:34,y:4,w:8,h:11}` | `{x:34,y:4,w:8,h:11}` | `{x:34,y:4,w:8,h:11}` | `{x:34,y:4,w:8,h:11}` |
| **Boss Gate Door** | `(33, 9)` | `(33, 9)` | `(33, 9)` | `(33, 9)` | `(33, 9)` |
| **Return Portal** | `(2, 24)` | `(2, 24)` | `(2, 24)` | `(2, 24)` | `(2, 24)` |
| **Miniboss Pos** | `(28, 9)` | `(28, 9)` | `(28, 9)` | `(28, 9)` | `(28, 9)` |
| **Boss Pos** | `(38, 9)` | `(38, 9)` | `(38, 9)` | `(38, 9)` | `(38, 9)` |
| **Savepoint Pos** | `(31, 6)` | `(31, 6)` | `(31, 6)` | `(31, 6)` | `(31, 6)` |
| **Spawn Zone** | `(19, 18), r=10, cnt=3` | `(19, 18), r=10, cnt=3` | `(20, 18), r=10, cnt=4` | `(19, 18), r=10, cnt=4` | `(20, 18), r=10, cnt=4` |

### 1.4 Engine & Test Constraints
- **`src/components/PlayAdventure.tsx:1634-1670`**: `spawn_zone` scans a square bounding box `[p.x - radius, p.x + radius] × [p.y - radius, p.y + radius]` for passable tiles (not checking door-locked connectivity). In `portal1.ts`, `p1_zone_patrol` at `(19, 18)` with `radius: 10` reaches `x <= 29`, safely outside the Boss Chamber (`x >= 34`).
- **`src/components/PlayAdventure.tsx:7171`**: Viewport rendering dynamically clips to `activeMap.width` / `activeMap.height`; no hardcoded `44×30` limit exists in `PlayAdventure.tsx` or `MapEditor.tsx`.
- **`src/data/tcs/tcs.test.ts:13-210`**: Structural & balance tests verify:
  1. Map order `[HUB_ID, tcs_p1_basement, ..., tcs_p5_graveyard]`.
  2. `m.tiles.length === m.width * m.height`, all terrain IDs valid, all placements in bounds.
  3. Unique placement/chest/enemy/NPC IDs.
  4. **BFS reachability** from `PORTAL_META[w].entry` across passable tiles to every placement (note: `door` tiles are on passable floor tiles, so BFS passes through the 1-tile boss gate).
  5. Hub ↔ Portal coordinate matching via `PORTAL_META[w].entry` and `PORTAL_META[w].hubReturn`, plus `bossPlacementId` and `BOSS_BGM[w]`.
  6. All 8 Skill Scrolls present in chests; encounter balance simulations pass.
- Running `npx vitest run src/data/tcs/tcs.test.ts` on current `vdev-1` passed (`8 passed`).

---

## 2. Logic Chain

1. **Why they all look the same:** Every portal (`portal1.ts`–`portal5.ts`) was authored by copying the exact same `44×30` 6-room diamond/loop blueprint (`R1` bottom-left → `R2` lower-mid → `R3` top-mid & `R4` bottom-right → `R5` top-right Miniboss → `R6` far-right Boss behind `(33, 9)`). Even the return portal `(2, 24)`, entry `(4, 24)`, miniboss `(28, 9)`, savepoint `(31, 6)`, boss `(38, 9)`, and patrol zone `(19, 18)` sit on identical coordinates across all five wings.
2. **Why the Basement can stay identical:** `portal1.ts` is self-contained. `hub.ts` only depends on `PORTAL_META[1]` (`mapId`, `entry`, `hubReturn`, `bossPlacementId`). Leaving `portal1.ts` and `PORTAL_META[1]` untouched preserves Sub-Level Zero 100% as-is.
3. **Why Portals 2–5 can be freely redesigned:**
   - `hub.ts` reads `PORTAL_META[w].entry` when placing `hub_portal_1`..`hub_portal_5` (`hub.ts:291-295`).
   - `portal{2..5}.ts` read `META.hubReturn` for `p{2..5}_return` and `META.minibossPlacementId` / `META.bossPlacementId` for guardians and `p{2..5}_door_boss`.
   - Therefore, changing map `width`/`height`, room count, corridor topology, `PORTAL_META[w].entry`, and internal placement coordinates in `portal2.ts`–`portal5.ts` requires **zero** changes to `hub.ts`, `core.ts`, `tiles.ts`, `enemies`, or `items`.
4. **Why `spawn_zone` placement matters on longer maps:** Since `PlayAdventure.tsx:1650-1661` picks any passable tile inside `[p.x - radius, p.x + radius] × [p.y - radius, p.y + radius]`, larger/longer maps should use **2–3 smaller `spawn_zone`s** (or carefully bounded radii) distributed along the wing's progression path so patrols populate the extra rooms without ever overlapping the gated Boss Chamber.

---

## 3. Caveats

- `tcs.test.ts` checks `zone = m.placements.find((p) => p.kind === 'spawn_zone')` (line 167) only to grab a sample patrol enemy group for `simulateEncounter()`, so adding a second `spawn_zone` to longer wings is safe for tests, provided each `spawn_zone` has unique `id` and `spawnId` prefixes (`${p.id}_sp_${i}`).
- `scripts/build-tcs-vss.ts` packs `.vss` from `buildTcsScenario()`; if `.vss` artifacts are distributed, they would need rebuilding after edits, though the in-app `TCS_CAMPAIGN` and `TCS_COOP_CAMPAIGN` update automatically from `src/data/tcs/`.
- No other files (`MapEditor.tsx`, `WorldPortalGraphModal.tsx`, `e2e` tests) hardcode `tcs_p2..p5` coordinates (verified via `rg`).

---

## 4. Conclusion & Concrete Fix Strategy

Keep **`portal1.ts` (The Basement)** and `PORTAL_META[1]` completely unchanged (`44×30`, 6 rooms). Redesign **`portal2.ts`–`portal5.ts`** so each portal has a **distinct room topology, thematic architecture, and progressively longer traversal**:

| Wing | File | Size (vs 44×30) | Rooms | Distinct Layout Concept | Entry (`PORTAL_META[w].entry`) | Spawn Zones |
|---|---|---|---|---|---|---|
| **1. Basement** | `portal1.ts` | `44 × 30` (unchanged) | 6 | Compact 2×3 boiler loop *(keep as-is)* | `(4, 24)` | 1 zone `(19, 18), r=10` |
| **2. Parking Lot** | `portal2.ts` | `54 × 32` (+10w) | 7 | **Multi-lane Parking Deck & Switchback Ramps**: long horizontal driving lanes with oil-slick chicanes, central pillar dividers, side toll booths, and an upper-deck ramp leading east to Toll Plaza & Impound Boss | e.g. `(4, 27)` (bottom-left ramp) | 2 zones (Lower Bays + Upper Lanes), `count: 2` each |
| **3. Mall** | `portal3.ts` | `60 × 36` (+16w, +6h) | 8 | **Grand Atrium & Winged Storefronts**: central Fountain Atrium hub branching into North Arcade, South Food Court, East/West Boutique Wings, Escalator Mezzanine (Miniboss), and Anchor Store Vault (Boss) | e.g. `(5, 31)` (south entrance) | 2–3 zones (Concourse, Food Court, Arcade), `count: 2` each |
| **4. Deep Forest** | `portal4.ts` | `66 × 40` (+22w, +10h) | 9 | **Winding Woodland Trail & Bog Islands**: organic S-curve/forking forest clearings, bog-mud shortcut vs. longer dry ridge trail, Glowcap Glade, Warden's Grove (Miniboss), and Heartwood (Boss) | e.g. `(4, 5)` (NW trailhead — varies entry direction!) | 3 zones along trail clearings, `count: 2` each |
| **5. Graveyard** | `portal5.ts` | `72 × 44` (+28w, +14h) | 10 | **Processional Catacomb & Ash Gauntlet**: long west-to-east funerary avenue with flanking crypts, Ossuary Chapel, Sunken Mausoleum, twin guardian alcoves, Pale Sexton Vestibule (Miniboss), and Ashen Sanctum (Final Boss) | e.g. `(4, 22)` (west iron gate, symmetrical avenue) | 3–4 zones across avenue & crypts, `count: 2` each |

### Implementation Checklist for Downstream Agents
1. **Update `PORTAL_META[2..5].entry`** in `src/data/tcs/contract.ts` to match each redesigned map's entry room coordinates (keep `hubReturn`, `minibossPlacementId`, `bossPlacementId`, and `PORTAL_META[1]` unchanged).
2. **Leave `src/data/tcs/portal1.ts` untouched.**
3. **Redesign `buildMap()` in `portal2.ts`, `portal3.ts`, `portal4.ts`, `portal5.ts`**:
   - Use larger `MapBuilder` dimensions (`54×32`, `60×36`, `66×40`, `72×44`) and distinct room shapes/corridors/entry locations.
   - Reposition all existing placements (`p{w}_return`, NPCs, lore, decorations, recovery nodes, chests `p{w}_pl_ch1..4`, miniboss `META.minibossPlacementId`, `p{w}_door_boss`, `p{w}_sp_boss`, boss `META.bossPlacementId`) inside the new rooms, keeping all placement IDs and chest/enemy definitions intact.
   - Split/place `P.spawnZone(...)` nodes so their `[x±radius, y±radius]` squares stay strictly outside the gated Boss Chamber.
   - Ensure the Boss Chamber is reachable **only** through the 1-tile `p{w}_door_boss` wall gap.
4. **Update `src/data/tcs/tcs.test.ts` (optional enhancement):** Add a structural assertion verifying that portals 2–5 have distinct dimensions/sizes and are strictly larger than portal 1 (`m.width * m.height` increasing with wing), while existing BFS reachability, portal linkage, and balance tests continue to pass.

---

## 5. Verification Method

Run after implementing changes on `vdev-1`:
1. **TCS structural, BFS reachability & balance suite:**
   ```bash
   npx vitest run src/data/tcs/tcs.test.ts
   ```
   Must pass all tests (confirms every placement in every redesigned map is reachable from `PORTAL_META[w].entry` via passable tiles, all IDs are unique, and `PORTAL_META` links match `hub.ts`).
2. **Full test suite, lint, and build:**
   ```bash
   npm test
   npm run lint
   npm run build
   ```
3. **Manual/Visual check:** Verify `spawn_zone` bounding boxes `[x - radius, x + radius] × [y - radius, y + radius]` in `portal2.ts`–`portal5.ts` do not overlap the Boss Chamber tiles behind `p{w}_door_boss`.
