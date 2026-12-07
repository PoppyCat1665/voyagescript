# Survey Explorer 1 Handoff Report

**Core Finding:** Branch `vdev-1` is already checked out locally (matching `main` at `d9ab475`, with no `origin/vdev-1` remote). All five TCS portal maps (`src/data/tcs/portal1.ts`–`portal5.ts`) currently share an identical `44 x 30` 6-room layout template; keeping `portal1.ts` (Basement) unchanged and redesigning `portal2.ts`–`portal5.ts` with progressively larger dimensions and unique room/corridor topologies will directly fulfill the request.

---

## 1. Observation

### 1.1 Original User Request
From `/home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/ORIGINAL_REQUEST.md`:
> `about tcs map, they all look the same, i mean the room layout, can you make it unique and longer with each portal? you can keep the basement the same, update on vdev-1`

### 1.2 Git & Branch State
Executed `git status`, `git branch -a`, `git log -n 10 --oneline`, and `git rev-list --left-right --count main...vdev-1` in `/home/antigravity/PoppyCat1665/voyagescript`:
- Currently checked out branch: `vdev-1` (`On branch vdev-1`, only untracked `.agents/`).
- Local branches: `main`, `vdev-1`.
- Remote branches: `remotes/origin/HEAD -> origin/main`, `remotes/origin/main` (no `origin/vdev-1`).
- `git rev-list --left-right --count main...vdev-1` returned `0\t0` — `main` and `vdev-1` are at the exact same commit `d9ab475` (`Split Docs modal into Game Guide and Scripting API header tabs`).

### 1.3 Repository Tech Stack & Commands
From `package.json`:
- Stack: TypeScript (`~7.0.2`), React (`^19.3.1`), Vite (`^8.4.0`), Vitest (`^5.1.2`), oxlint (`^1.94.0`).
- Scripts:
  - Build: `npm run build` (`tsc -b && vite build`) — verified passing in 3.72s.
  - Test: `npm test` (`vitest run`) — verified passing (22 test files, 142 tests; `src/data/tcs/tcs.test.ts` has 8 tests).
  - Lint: `npm run lint` (`oxlint`).

### 1.4 TCS Campaign File Map
All TCS campaign files reside in `src/data/tcs/`:
- `src/data/tcs/contract.ts`: `HUB_ID = 'tcs_hub'`, `HUB_HERO_SPAWN`, and `PORTAL_META` (`1..5`) defining `mapId`, `name`, `entry`, `hubReturn`, `minibossPlacementId`, `bossPlacementId`.
- `src/data/tcs/lib.ts`: `MapBuilder` (`fill`, `corridor`, `set`, `place`, `build`) and placement helpers `P` (`portal`, `chest`, `lore`, `deco`, `recovery`, `spawnZone`, `guardian`, `savepoint`).
- `src/data/tcs/tiles.ts`: `TCS_TERRAINS` & `T` terrain IDs (`bsmt_*`, `lot_*`, `mall_*`, `for_*`, `grv_*`).
- `src/data/tcs/hub.ts`: `buildHubMap()` connecting `hub_portal_1`..`hub_portal_5` to `PORTAL_META[w].entry`.
- `src/data/tcs/portal1.ts`: Portal 1 — *The Basement — Sub-Level Zero* (`tcs_p1_basement`). **Keep unchanged.**
- `src/data/tcs/portal2.ts`: Portal 2 — *The Empty Parking Lot — Lot B-4* (`tcs_p2_parking`).
- `src/data/tcs/portal3.ts`: Portal 3 — *The Abandoned Mall — Starlight Galleria* (`tcs_p3_mall`).
- `src/data/tcs/portal4.ts`: Portal 4 — *The Deep Forest — Whispering Timber* (`tcs_p4_forest`).
- `src/data/tcs/portal5.ts`: Portal 5 — *The Graveyard — Ashen Hollow* (`tcs_p5_graveyard`).
- `src/data/tcs/index.ts`: Assembles `TCS_CAMPAIGN` and `TCS_COOP_CAMPAIGN` (both call `buildPortal1()`..`buildPortal5()`).
- `src/data/tcs/tcs.test.ts`: Structural & balance tests validating map IDs, tile bounds, unique placement IDs, **BFS reachability of every placement from `PORTAL_META[w].entry`**, portal round-trip coordinates, and encounter simulations.

### 1.5 Identical Layout Evidence Across Portals 1–5
All 5 portals currently build a `44 x 30` map with the exact same 6-room grid and corridor topology:
| Portal | File & Lines | Size | Rooms (x, y, w, h) & Boss Door |
|---|---|---|---|
| 1 (Basement) | `portal1.ts:302-327` | `44 x 30` | R1 `(2,21,7,7)`, R2 `(11,20,10,8)`, R3 `(10,8,12,10)`, R4 `(24,18,10,9)`, R5 `(24,4,9,11)`, R6 `(34,4,8,11)`, door `(33,9)` |
| 2 (Parking Lot) | `portal2.ts:343-374` | `44 x 30` | R1 `(2,20,8,8)`, R2 `(12,19,10,9)`, R3 `(11,6,11,10)`, R4 `(24,18,10,9)`, R5 `(24,4,9,11)`, R6 `(34,4,8,11)`, door `(33,9)` |
| 3 (Mall) | `portal3.ts:353-381` | `44 x 30` | R1 `(2,21,7,7)`, R2 `(11,19,11,9)`, R3 `(10,6,12,11)`, R4 `(24,18,10,9)`, R5 `(24,4,9,11)`, R6 `(34,4,8,11)`, door `(33,9)` |
| 4 (Forest) | `portal4.ts:351-378` | `44 x 30` | R1 `(2,21,7,7)`, R2 `(11,20,10,8)`, R3 `(10,8,12,10)`, R4 `(24,18,10,9)`, R5 `(24,4,9,11)`, R6 `(34,4,8,11)`, door `(33,9)` |
| 5 (Graveyard) | `portal5.ts:405-433` | `44 x 30` | R1 `(2,21,7,7)`, R2 `(11,19,11,9)`, R3 `(10,6,12,10)`, R4 `(24,18,11,9)`, R5 `(24,4,9,11)`, R6 `(34,4,8,11)`, door `(33,9)` |

Furthermore, `PORTAL_META[1..5].entry` (`contract.ts:32,42,52,62,72`) is `{ x: 4, y: 24 }` for all 5 portals, and return portals `p1_return`..`p5_return` are all at `(2, 24)`.

---

## 2. Logic Chain

1. Because `portal1.ts` through `portal5.ts` all instantiate `new MapBuilder(..., 44, 30, ...)` and carve the same 6 rectangles in the same quadrants with the same 5 `corridor(...)` calls, every portal plays identically spatially despite having different terrain art.
2. `hub.ts` (`lines 291-295`) and `tcs.test.ts` (`lines 58-65, 115`) derive portal target coordinates from `PORTAL_META[w].entry`, and `tcs.test.ts` (`lines 57-105`) verifies reachability via BFS from `PORTAL_META[w].entry`. Thus, as long as `PORTAL_META[w].entry` matches the entry room of `portal{w}.ts` (and `p{w}_return` is placed cleanly in that entry room), `hub.ts` and `index.ts` require zero structural changes.
3. Making each portal progressively **longer** (larger map dimensions + more rooms/zones) and **unique** in topology (different progression axes, loops, side wings, and chamber shapes) for Portals 2–5 while leaving `portal1.ts` untouched directly satisfies the user's request.
4. Because `vdev-1` is already the active local branch, edits made directly on `vdev-1` satisfy `"update on vdev-1"`.

---

## 3. Concrete Fix Strategy (For Worker)

Keep `src/data/tcs/portal1.ts` **completely unchanged**. Redesign `buildMap()` (and update NPC `x, y` + `PORTAL_META[w].entry` if moved) in `portal2.ts`, `portal3.ts`, `portal4.ts`, and `portal5.ts`:

1. **Progressive Dimensions & Unique Layouts:**
   - **Portal 1 (`portal1.ts` — Basement):** `44 x 30`, 6 rooms (**unchanged**).
   - **Portal 2 (`portal2.ts` — Lot B-4):** Expand to e.g. `56 x 34`, 7–8 zones structured as a **multi-deck parking switchback / serpentine ramp** (e.g., West Entry Ramp -> South Lower Bay -> East Valet Overflow -> North-East Spiral/Chicane -> North-West Oil Concourse -> Central/West Toll Plaza Miniboss -> Far-West or Far-North Upper Deck Boss Chamber, or left-to-right S-curve).
   - **Portal 3 (`portal3.ts` — Starlight Galleria):** Expand to e.g. `64 x 38`, 8–9 rooms structured as a **grand central mall spine with branching store wings & mezzanine** (Entrance -> South Concourse -> Central Starlight Fountain Atrium -> West Boutique Wing + East Food Court/Arcade side wings -> North Escalator Hall -> Security Mezzanine Miniboss -> Anchor Store Vault Boss Chamber).
   - **Portal 4 (`portal4.ts` — Whispering Timber):** Expand to e.g. `72 x 42`, 9–10 clearings structured as a **winding woodland trail with North/South forked paths** (Trailhead -> Mossy Hollow -> Forked Creek/Bog Crossing & Glowcap Glade -> Brambled Ridge -> Elder Canopy Clearing -> Warden's Grove Miniboss -> Sovereign's Heartwood Boss Chamber).
   - **Portal 5 (`portal5.ts` — Ashen Hollow):** Expand to e.g. `80 x 46`, 10–11 zones structured as a **grand processional cemetery avenue with flanking crypts & inner sanctum gauntlet** (Iron Gatehouse -> Outer Courtyard -> West Caretaker Crypts & East Ossuary Chapel -> Sunken Mausoleum -> Belltower/Ash Ridge -> Ashen Vestibule Miniboss -> Ashen Sanctum Final Boss Chamber).

2. **Placement & Invariant Checklist per Portal:**
   - Update `PORTAL_META[w].entry` in `src/data/tcs/contract.ts` if the entry room moves; keep `p{w}_return` portal at a nearby passable tile in Room 1.
   - Update NPC `x, y` (`NPCS` array in each `portal{w}.ts`) to a passable tile in an appropriate early/mid room, and update any directional hints in `DIALOGUES` (e.g., `"northeast toll plaza"` in `portal2.ts:314`, `"northeast grove"` in `portal4.ts:322`) so they match the new layout.
   - Keep all existing placement IDs (`META.minibossPlacementId`, `META.bossPlacementId`, `p{w}_door_boss`, `p{w}_sp_boss`, chests `p{w}_pl_ch1..4`, lore, recovery, decorations) so `hub.ts` door conditions, `tcs.test.ts` scroll/boss checks, and `TCS_COOP_CAMPAIGN` continue to work seamlessly.
   - **Boss Door Gating:** Surround the Boss Chamber with wall tiles (`T.*_wall` / `T.for_trees`) except for the single 1-tile doorway where `p{w}_door_boss` sits (with a passable floor tile underneath it so `tcs.test.ts` BFS passes).
   - **Spawn Zones:** Scale `spawnRadius` (and optionally `spawnCount` or add a second `P.spawnZone` with a unique ID and `disabledWhenDefeatedId: META.bossPlacementId`) so the larger maps have well-distributed patrols. Keep the first `spawn_zone` valid for `tcs.test.ts:167`.

---

## 4. Caveats

- **LocalStorage Caching (`src/App.tsx:150-163`):** Existing browser sessions with `voyagescript_tcs_seeded_v1` / `voyagescript_tcs_coop_seeded_v1` in `localStorage` keep their previously seeded scenario copy unless cleared or re-seeded. This is existing app behavior; do not alter `App.tsx` unless requested.
- **No `origin/vdev-1` remote branch:** `vdev-1` currently exists only locally (`git push` was not tested and is out of scope for read-only survey).
- **Oxlint output:** `npm run lint` was launched in the same command after `npm run build && npm test` (which both passed); its final exit code was not yet printed in the log snapshot at handoff time, though `npm run build` (`tsc -b`) passed with zero errors.

---

## 5. Conclusion

The codebase is clean, builds and passes all 142 tests on `vdev-1`, and all TCS map layout logic is cleanly isolated in `src/data/tcs/portal2.ts`–`portal5.ts` (plus `PORTAL_META[w].entry` in `contract.ts` if entry coordinates change). A single Worker can implement unique, progressively longer layouts for Portals 2–5 while preserving `portal1.ts` and all `tcs.test.ts` invariants.

---

## 6. Verification Method

After editing `portal2.ts`–`portal5.ts` (and `contract.ts` if needed):
1. Run `npm run build` (`tsc -b && vite build`) — must exit 0.
2. Run `npm test` (`vitest run`) — all 22 test files / 142 tests must pass, especially `src/data/tcs/tcs.test.ts` (bounds, unique IDs, BFS reachability, portal connections, boss BGM, simulations).
3. Run `npm run lint` (`oxlint`) — must exit 0.
4. Inspect `m.width` / `m.height` and room/corridor structure across `portal1.ts`–`portal5.ts` to confirm Portal 1 is unchanged and Portals 2–5 are progressively larger and structurally distinct.
