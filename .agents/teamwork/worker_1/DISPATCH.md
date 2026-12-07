## 2026-12-06T17:38:43Z

You are Worker 1 (`teamwork_preview_worker`) for Iteration 1 of the Project Orchestrator.

Project working directory: /home/antigravity/PoppyCat1665/voyagescript
Your state folder: /home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/worker_1
Original request file (READ THIS FIRST): /home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/ORIGINAL_REQUEST.md
Project scope document: /home/antigravity/PoppyCat1665/voyagescript/PROJECT.md

Baseline Survey Reports (read these for exact file/line findings and constraints):
- /home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/survey_explorer_1/handoff.md
- /home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/survey_explorer_2/handoff.md
- /home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/survey_explorer_3/handoff.md

DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_preview_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Exclusive File Ownership (ONLY modify these files):
- `src/data/tcs/contract.ts`
- `src/data/tcs/portal2.ts`
- `src/data/tcs/portal3.ts`
- `src/data/tcs/portal4.ts`
- `src/data/tcs/portal5.ts`
- `src/data/tcs/tcs.test.ts`

HARD CONSTRAINTS:
1. Do NOT modify `src/data/tcs/portal1.ts` or `PORTAL_META[1]` — The Basement must remain 100% identical (`44x30`, 6 rooms).
2. Work on the currently checked out `vdev-1` branch. Do NOT switch branches.
3. Keep all map dimensions `<= 100` (e.g. progressively larger from Portal 1's `44x30`: Portal 2 `~56x32`, Portal 3 `~64x36`, Portal 4 `~72x40`, Portal 5 `~80x44`), with strictly increasing map area (`width * height`) AND strictly longer shortest-path traversal from `entry` to `boss` across Portals 1 -> 2 -> 3 -> 4 -> 5.
4. Make each of Portals 2–5 genuinely **unique** in room layout, entry location, and corridor topology (matching their themes: Parking Lot switchback/lanes, Mall central atrium + store wings, Deep Forest winding/forked trails, Graveyard processional avenue + flanking crypts). Vary `PORTAL_META[2..5].entry` in `contract.ts` appropriately so they don't all start at `(4, 24)`.
5. Preserve all existing placement IDs (`p{w}_return`, `p{w}_pl_miniboss`, `p{w}_pl_boss`, `p{w}_door_boss`, `p{w}_sp_boss`, `p{w}_pl_ch1..4`, lore, recovery, decorations, NPCs) and chest/enemy definitions. Update NPC coordinates and any directional dialogue hints (e.g., in `portal2.ts`, `portal4.ts`) so they match the new layouts.
6. Ensure each Boss Chamber is completely sealed by wall/impassable tiles except for the single 1-tile `p{w}_door_boss` doorway (with a passable floor tile underneath the door).
7. Distribute `P.spawnZone(...)` placements along the progression route (e.g. 2–3 zones with smaller radii on larger maps, each with unique IDs and `disabledWhenDefeatedId: META.bossPlacementId`) so patrols populate the longer maps AND no `spawn_zone` bounding box `[x - radius, x + radius] x [y - radius, y + radius]` overlaps any Boss Chamber tile behind `p{w}_door_boss`.
8. Expand `src/data/tcs/tcs.test.ts` with genuine structural tests verifying:
   - Progressive length/area and entry-to-boss shortest-path distance across Portals 1–5
   - Unique layout dimensions/silhouettes across Portals 1–5
   - Boss-gate sealing (BFS with `door` blocked cannot reach `bossPlacementId`)
   - `spawn_zone` validity (at least `spawnCount` candidate passable tiles within `spawnRadius` outside `minPlayerDist` of `entry`, and none inside the door-gated Boss Chamber).
9. If you encounter any needed unexplored module, flag it in `handoff.md`.
10. Before running long builds/tests, timestamp them in `/home/antigravity/PoppyCat1665/voyagescript/.agents/teamwork/worker_1/progress.md` (and mark done when finished).
