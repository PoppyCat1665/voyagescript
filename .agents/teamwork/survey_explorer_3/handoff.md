# Survey Explorer 3 Handoff Report

**Core Summary:** All existing unit (`npm test`: 22 files, 142 tests), E2E (`vitest.e2e.config.ts`: 7 files, 144 tests), and build (`npm run build`) checks pass on branch `vdev-1`. All five TCS portal maps (`portal1.ts`–`portal5.ts`) currently share identical `44x30` dimensions and nearly identical 6-room coordinates; Portals 2–5 can be redesigned with unique, progressively longer layouts while keeping `portal1.ts` (The Basement) untouched and preserving `PORTAL_META` / `tcs.test.ts` / `PlayAdventure.tsx` invariants.

---

## 1. Observation

### A. Original Request & Branch State
- `.agents/teamwork/ORIGINAL_REQUEST.md:3`: `"about tcs map, they all look the same, i mean the room layout, can you make it unique and longer with each portal? you can keep the basement the same, update on vdev-1"`
- `git branch -a`: currently on `* vdev-1` (`d9ab475 Split Docs modal into Game Guide and Scripting API header tabs`).

### B. Test Runners, Linters, Typecheckers & Build Scripts
- `package.json:6-12`:
  - `"dev": "vite"`
  - `"build": "tsc -b && vite build"`
  - `"test": "vitest run"`
  - `"lint": "oxlint"`
  - `"preview": "vite preview"`
- `vitest.config.ts:3-9`: runs `src/**/*.test.ts` in `node` environment, excluding `tests/**`, `node_modules/**`, `dist/**`.
- `vitest.e2e.config.ts:3-14`: runs `tests/e2e/**/*.test.ts` in `node` environment (`testTimeout: 10000`, `shuffle: false`).
- `.oxlintrc.json:1-8`: `plugins: ["react", "typescript", "oxc"]`, `react/rules-of-hooks: "error"`, `react/only-export-components: "warn"`.
- `PROJECT.md:5` & `TEST_INFRA.md:81-86`: `tsconfig.app.json` enforces `erasableSyntaxOnly: true`, `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`.
- Baseline command results observed:
  - `npm test`: exited 0 — **22 passed (22), 142 passed (142)** (includes `src/data/tcs/tcs.test.ts` with 8 tests).
  - `npx vitest run --config vitest.e2e.config.ts`: exited 0 — **7 passed (7), 144 passed (144)**.
  - `npm run build`: exited 0 — `tsc -b && vite build` succeeded (`dist/` built in 5.48s).
  - `npx oxlint src/data/tcs/`: exited 0 — **0 errors, 244 warnings** (existing `no-useless-escape` in `\"` inside template literals).

### C. TCS Architecture, Maps, Portals & Basement Specs
- `src/data/tcs/index.ts:43-148`: `buildTcsScenario()` assembles `hubMap` + `portals[1..5]` (`TCS_CAMPAIGN`) and `buildTcsCoopScenario()` (`TCS_COOP_CAMPAIGN`, 2-hero variant sharing the same portal maps).
- `src/data/tcs/contract.ts:12-77`:
  - `HUB_ID = 'tcs_hub'`, `HUB_HERO_SPAWN = { x: 6, y: 22 }`.
  - `PORTAL_META[1..5]` defines `mapId`, `entry`, `hubReturn`, `minibossPlacementId`, `bossPlacementId`. Currently **all 5 portals** use `entry: { x: 4, y: 24 }`.
- `src/data/tcs/hub.ts:193-335`: `buildHubMap()` (`44x30`) places `hub_portal_1`..`hub_portal_5` targeting `PORTAL_META[w].entry`, plus `hub_door_p2`..`hub_door_p5` gated by `enemy_defeated` on prior wing's `bossPlacementId`.
- `src/data/tcs/lib.ts:243-471`:
  - `MapBuilder(id, name, width, height, wall, bgmId)`: initializes `width * height` array filled with `wall`; provides `set(x,y,tile)`, `fill({x,y,w,h}, tile)`, `corridor(x1,y1,x2,y2,tile,thickness=2)`, `place(p)`, `build()`.
  - `P` helpers: `portal`, `savepoint`, `deco`, `lore`, `recovery`, `patrol`, `spawnZone`, `guardian`.
- `src/data/tcs/tiles.ts:219-256`: defines wing-specific terrains (`bsmt_*`, `lot_*`, `mall_*`, `for_*`, `grv_*`). Wall/impassable terrains (`passable: false, blocksSight: true`): `bsmt_wall`, `lot_wall`, `mall_wall`, `for_trees`, `grv_wall`. Hazard/slow terrains: `bsmt_wet` (`speed: 0.8`), `bsmt_steam` (`damage: 3`), `lot_oil` (`speed: 0.65`), `mall_glass` (`speed: 0.75`), `for_mud` (`speed: 0.55`).
- Current portal room layouts (all 5 are `44x30` with 6 rooms at nearly identical coordinates):
  - `src/data/tcs/portal1.ts:301-409` (**The Basement — KEEP UNCHANGED**): `44x30`, R1 `(2,21,7x7)`, R2 `(11,20,10x8)`, R3 `(10,8,12x10)`, R4 `(24,18,10x9)`, R5 `(24,4,9x11)` (miniboss `(28,9)`, savepoint `(31,6)`, door `(33,9)`), R6 `(34,4,8x11)` (boss `(38,9)`).
  - `src/data/tcs/portal2.ts:342-474` (**Lot B-4**): `44x30`, same 6-room grid (`R1`..`R6`, miniboss `(28,9)`, door `(33,9)`, boss `(38,9)`).
  - `src/data/tcs/portal3.ts:350-507` (**Starlight Galleria**): `44x30`, same 6-room grid (`R1`..`R6`, miniboss `(28,9)`, door `(33,9)`, boss `(38,9)`).
  - `src/data/tcs/portal4.ts:350-482` (**Whispering Timber**): `44x30`, same 6-room grid (`R1`..`R6`, miniboss `(28,9)`, door `(33,9)`, boss `(38,9)`).
  - `src/data/tcs/portal5.ts:404-546` (**Ashen Hollow**): `44x30`, same 6-room grid (`R1`..`R6`, miniboss `(28,9)`, door `(33,9)`, boss `(38,9)`).
- `src/data/tcs/tcs.test.ts:8-225`: validates map IDs/order, `tiles.length === width * height`, defined terrain IDs, placement bounds, unique placement/chest/enemy/NPC IDs, BFS reachability from `PORTAL_META[w].entry`, Hub↔Portal `targetX/targetY` round-trip, boss `battleBgmId` & `complete_campaign`, all 8 skill scrolls in chests, enemy skill counts, encounter combat simulation bounds, and 2-hero Co-op Hub spawns.

### D. Edge Cases, Invariants & Engine Constraints
1. **Map Dimensions**: `MapEditor.tsx:346-360` bounds UI editing to `6..100` for `width` and `height`. `PlayAdventure.tsx:4167` indexes `map.tiles[ty * map.width + tx]` with no hardcoded max beyond `0 <= x < width`, `0 <= y < height`.
2. **Portal Entry & Return Coordinates**: `PlayAdventure.tsx:4032-4065` (`switchMapArea`) teleports the player(s) to `(entryX, entryY)` from the Hub portal's `(targetX, targetY)`. `tcs.test.ts:115` asserts `hub_portal_w` targets `PORTAL_META[w].entry`, and `p{w}_return` targets `PORTAL_META[w].hubReturn`. If `entry` moves on Portals 2–5, `PORTAL_META[w].entry` in `contract.ts` must be updated (which automatically updates `hub.ts` and `tcs.test.ts`), and `p{w}_return` should be on/adjacent to `PORTAL_META[w].entry`.
3. **Door Gating & Passability**: `PlayAdventure.tsx:4168-4172` (`canStandAt`) checks `door` placements; a closed door blocks movement, and an open door overrides an underlying wall tile. Boss chambers gated by a 1-tile door must have a `wall` barrier separating the miniboss room from the boss room except at the door tile `(door.x, door.y)` (which should have a passable tile underneath for BFS/visuals, as `portal1.ts:319-320` does).
4. **Spawn Zone Coverage on Longer Maps**: `PlayAdventure.tsx:1646-1668` spawns `spawnCount` patrols within `±spawnRadius` (default 6; TCS uses `radius: 10`) of `(zone.x, zone.y)`, skipping tiles within `minPlayerDist` (TCS uses `4`) of `safeOrigin` and skipping `door`/`portal`/`shop` tiles. Note: `tcs.test.ts:167-168` looks up `m.placements.find(p => p.kind === 'spawn_zone')` for patrol combat simulation. On larger/longer maps (e.g., 60–90 tiles), a single `spawn_zone` with `radius: 10` only covers a 21x21 area; either increase `spawnRadius` (note `MapEditor.tsx:2612` caps UI input at `max={20}`, though engine has no cap) or place multiple `spawn_zone`s along the longer route with unique IDs and `disabledWhenDefeatedId: META.bossPlacementId`.
5. **Decoration & Interaction Ranges**: `PlayAdventure.tsx:4645-4660` requires Euclidean distance `<= 1.15` for `portal`, `<= 1.25` for `event`/`decoration`, `<= 1.35` for `door`. `P.recovery` sets `passable: false` (`lib.ts:390`), so it must not block 1-tile doorways/corridors.
6. **NPC Move Targets**: `portal1.ts`–`portal4.ts` bosses run `move_npc(..., HUB_ID, x, y)` on `onCombatEnd`, which targets `HUB_ID` (unchanged). In-portal NPCs (`npc_p2_attendant`, `npc_p3_clerk`, `npc_p4_ranger`, `npc_p5_chaplain`) must be placed inside passable rooms of their redesigned portal maps.
7. **Savepoint Checksum & P2P Chunking**:
   - `src/engine/worldChecksum.ts:15-19`: `computeWorldChecksum` hashes `{ id: m.id, w: m.width, h: m.height }` for all maps. Resizing Portals 2–5 changes the `.vsp` checksum (expected, prevents stale `.vsp` saves from loading into new layouts).
   - `src/engine/p2pTransport.ts:12`: `SCENARIO_CHUNK_SIZE = 16384`. Larger `width * height` tile arrays are automatically chunked in multiplayer; keeping maps within ~`100x100` (e.g., progressive lengths from ~54 to ~84 tiles wide/tall) keeps serialization fast.

---

## 2. Logic Chain
1. Observation C shows `portal1.ts`–`portal5.ts` all build `44x30` maps with the same 6-room topology (`R1` bottom-left → `R2` → `R3`/`R4` → `R5` miniboss → `R6` boss), which directly matches the user complaint in Observation A (`"they all look the same"`).
2. Observation A explicitly constrains `"you can keep the basement the same"`, so `portal1.ts` must not have its layout altered.
3. Observation D.2 & D.7 show that `PORTAL_META` in `contract.ts` is the single source of truth for `hub.ts` portals and `tcs.test.ts` BFS/portal checks, while `MapBuilder` in `lib.ts` and `PlayAdventure.tsx` support arbitrary `width`/`height` (within `6..100` for `MapEditor.tsx` compatibility).
4. Observation D.4 shows that longer maps with `spawn_zone` patrols will leave later sections empty unless `spawnRadius` is scaled or additional `spawn_zone` placements are added along the progression path.

---

## 3. Caveats
- No source files were modified (read-only survey).
- `npm run lint` across the entire repo was launched in background (`task-23`) and did not complete before `npx oxlint src/data/tcs/` was run directly; `npx oxlint src/data/tcs/` completed in 234ms with 0 errors and 244 pre-existing `no-useless-escape` warnings.
- Browser-rendered visual verification (canvas/tile rendering in `PlayAdventure.tsx`) was not executed; structural/BFS/simulation checks run in Node via Vitest.

---

## 4. Conclusion & Recommendations

### Fix Strategy Notes (for `vdev-1`)
1. **Keep `portal1.ts` (The Basement) unchanged** (`44x30`, 6 rooms).
2. **Redesign `portal2.ts`–`portal5.ts` with unique topologies and progressively larger/longer layouts** (staying within `MapEditor.tsx`'s `<= 100` dimension bound for studio compatibility):
   - **Portal 2 (Lot B-4)**: e.g., ~`56x32` — multi-lane parking deck / switchback ramps (linear-with-bypass S-curve or multi-aisle lot) instead of the 2x3 box grid.
   - **Portal 3 (Starlight Galleria)**: e.g., ~`64x36` — long central concourse/atrium spine with branching side storefronts/food court & loop-back escalators.
   - **Portal 4 (Whispering Timber)**: e.g., ~`72x40` — winding forest trail with forked glades, bog shortcuts, and circling ridge path to the Heartwood.
   - **Portal 5 (Ashen Hollow)**: e.g., ~`82x42` — grand cemetery processional: outer gatehouse → twin mausoleum wings / catacomb loop → ossuary bridge → inner vestibule → Ash Sanctum.
3. **Preserve all contracts**:
   - Update `PORTAL_META[2..5].entry` in `src/data/tcs/contract.ts` if entry rooms move from `(4, 24)`.
   - Keep all placement IDs (`p{w}_pl_boss`, `p{w}_pl_miniboss`, chest IDs, NPC IDs, scroll placements) and `doorCondition` links intact.
   - Ensure boss chambers remain sealed by `wall` tiles except at the 1-tile `door` placement.
   - Scale patrol coverage on longer maps (e.g., multiple `spawn_zone`s along the route, each with `disabledWhenDefeatedId: META.bossPlacementId`, or increased `spawnRadius` within `<= 20` if single-zone).
   - Avoid `no-useless-escape` (`\"`) in any newly written/edited script strings.

### Testing & Verification Plan
1. **Unit / Structural (`src/data/tcs/tcs.test.ts` + `npm test`)**:
   - Existing tests already verify `tiles.length === width * height`, valid terrain IDs, in-bounds placements, unique IDs, BFS reachability from `PORTAL_META[w].entry`, portal `targetX/Y` round-trips, boss BGM, and combat simulations.
   - **Recommended new unit assertions in `tcs.test.ts`**:
     - Assert **progressive length/size** across Portals 1–5 (e.g., `portal2`..`portal5` dimensions/area or shortest-path BFS distance from `entry` to `boss` strictly increases or exceeds Portal 1's `44x30` / path length).
     - Assert **layout uniqueness** across Portals 1–5 (e.g., distinct `{width, height}` or distinct room/passable-tile silhouettes so they cannot regress to identical layouts).
     - Assert **boss-gate integrity**: BFS from `entry` with `door` tiles treated as blocked *cannot* reach the boss placement (proving the miniboss door actually gates the boss room).
     - Assert **spawn_zone validity**: every `spawn_zone` has at least `spawnCount` passable candidate tiles within `spawnRadius` outside `minPlayerDist` of `entry`.
2. **E2E (`npx vitest run --config vitest.e2e.config.ts`)**:
   - Re-run all 144 E2E tests to ensure no regressions in scenario IO / encounter / P2P harnesses.
3. **Lint & Build (`npx oxlint src/data/tcs/` and `npm run build`)**:
   - Verify 0 oxlint errors and clean `tsc -b && vite build`.
4. **Optional `.vss` Pack Verification**:
   - If a base `.vss` is present, `scripts/build-tcs-vss.ts` can verify ZIP export/re-import round-trip.

---

## 5. Verification Method
Run the following commands in `/home/antigravity/PoppyCat1665/voyagescript`:
- `npm test` — runs Vitest unit/integration suite (`src/**/*.test.ts`, including `src/data/tcs/tcs.test.ts`).
- `npx vitest run --config vitest.e2e.config.ts` — runs E2E suite (`tests/e2e/**/*.test.ts`).
- `npm run build` — runs `tsc -b && vite build`.
- `npx oxlint src/data/tcs/` — lints TCS data/test files.
- **Invalidation conditions**: Any failure in `tcs.test.ts` (unreachable placements, out-of-bounds coordinates, broken portal `entry`/`hubReturn` targets, or boss room reachable without opening the miniboss door).
