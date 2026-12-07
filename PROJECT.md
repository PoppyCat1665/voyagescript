# Project: TCS Map Unique & Progressive Portal Room Layouts (`vdev-1`)

## Architecture
- **Target Branch**: `vdev-1` (currently checked out at `d9ab475`).
- **Compiler & Lint Constraints**: `tsconfig.app.json` (`erasableSyntaxOnly: true`, `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`), `oxlint` (`0` errors).
- **TCS Campaign Structure**: `src/data/tcs/index.ts` assembles `TCS_CAMPAIGN` and `TCS_COOP_CAMPAIGN` from `buildHubMap()` (`src/data/tcs/hub.ts`) and `buildPortal1()`–`buildPortal5()` (`src/data/tcs/portal1.ts`–`portal5.ts`).
- **Contract Coupling**: `PORTAL_META[1..5]` in `src/data/tcs/contract.ts` defines `mapId`, `entry`, `hubReturn`, `minibossPlacementId`, and `bossPlacementId`. `hub.ts` and `tcs.test.ts` read `PORTAL_META[w].entry` and `hubReturn` directly.
- **Map Engine**: `MapBuilder` (`src/data/tcs/lib.ts`) creates `ScenarioMap` with `width * height` tiles (`MapEditor.tsx` supports `6..100`). `PlayAdventure.tsx:1634-1670` spawns `spawn_zone` patrols in `[x - radius, x + radius] × [y - radius, y + radius]` without checking door connectivity.

## Code Layout
- `src/data/tcs/contract.ts`: `PORTAL_META[1..5]` (update `entry` for Portals 2–5; keep `PORTAL_META[1]` unchanged).
- `src/data/tcs/portal1.ts`: Portal 1 — *The Basement — Sub-Level Zero* (`44×30`, 6 rooms). **MUST REMAIN UNCHANGED.**
- `src/data/tcs/portal2.ts`: Portal 2 — *The Empty Parking Lot — Lot B-4*.
- `src/data/tcs/portal3.ts`: Portal 3 — *The Abandoned Mall — Starlight Galleria*.
- `src/data/tcs/portal4.ts`: Portal 4 — *The Deep Forest — Whispering Timber*.
- `src/data/tcs/portal5.ts`: Portal 5 — *The Graveyard — Ashen Hollow*.
- `src/data/tcs/tcs.test.ts`: Structural, BFS reachability, portal linkage, boss-gate, spawn-zone, and balance tests.

## Feature Inventory
Every Survey feature assigned a milestone (none unassigned).
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Keep Basement Unchanged | Leave `src/data/tcs/portal1.ts` (`44×30`, 6 rooms) and `PORTAL_META[1]` untouched | M1 | `ORIGINAL_REQUEST.md`, Survey 1–3 |
| 2 | Portal 2 Unique & Longer Layout | Redesign `portal2.ts` (e.g. `54×32`–`56×34`, 7–8 zones, multi-lane parking deck & switchback ramps) | M1 | `ORIGINAL_REQUEST.md`, Survey 1–3 |
| 3 | Portal 3 Unique & Longer Layout | Redesign `portal3.ts` (e.g. `60×36`–`64×38`, 8–9 rooms, grand central mall spine/atrium with branching store wings & mezzanine) | M1 | `ORIGINAL_REQUEST.md`, Survey 1–3 |
| 4 | Portal 4 Unique & Longer Layout | Redesign `portal4.ts` (e.g. `66×40`–`72×42`, 9–10 clearings, winding woodland trail with forked paths & bog/ridge routes) | M1 | `ORIGINAL_REQUEST.md`, Survey 1–3 |
| 5 | Portal 5 Unique & Longer Layout | Redesign `portal5.ts` (e.g. `72×44`–`80×46`, 10–11 zones, grand processional cemetery avenue with flanking crypts & inner sanctum) | M1 | `ORIGINAL_REQUEST.md`, Survey 1–3 |
| 6 | Contracts, Spawn Zones & Tests | Update `PORTAL_META[2..5].entry` in `contract.ts`, keep Boss Chambers sealed except at `p{w}_door_boss`, distribute `spawn_zone`s outside Boss Chambers, update NPC/dialogue hints, and add progressive length/uniqueness/gate/spawn-zone tests in `tcs.test.ts` | M1 | Survey 1–3 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Unique & Progressive Portal 2–5 Layouts | `contract.ts`, `portal2.ts`–`portal5.ts`, `tcs.test.ts` (single 2B cycle; `portal1.ts` untouched) | none | DONE (Gate PASS: `portal2.ts`–`portal5.ts`, `contract.ts`, `tcs.test.ts` verified; `npm run build`, `npm test` 144/144, E2E 144/144, `oxlint` 0 errors) |

## Interface Contracts
### `contract.ts` ↔ `hub.ts` & `portal{1..5}.ts`
- `PORTAL_META[w].entry`: Must point to a passable tile in Portal `w`'s entry room; `p{w}_return` sits on/adjacent to `entry`.
- `PORTAL_META[w].minibossPlacementId` / `bossPlacementId`: Preserve exact IDs (`p{w}_pl_miniboss`, `p{w}_pl_boss`) and `p{w}_door_boss` / `p{w}_sp_boss` / `p{w}_pl_ch1..4`.
- **Boss Gate Sealing**: Boss Chamber tiles behind `p{w}_door_boss` must be unreachable via BFS from `entry` when `door` placements are treated as blocked.
- **Spawn Zone Isolation**: Every `spawn_zone` bounding box `[x - radius, x + radius] × [y - radius, y + radius]` must not overlap Boss Chamber tiles and must contain ≥ `spawnCount` valid candidate tiles outside `minPlayerDist` of `entry`.
