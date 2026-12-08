# Dynamic Combat Camera + Cinematic Attack Choreography

## Goal
Add a frame-rate-independent combat camera, a `0.8s` approach choreography, contextual in-arena SP coin toss placement, skill-bar auto-hide, and a peak-speed whip-zoom/rebound/retreat sequence to the live battle screen in `src/components/PlayAdventure.tsx`, then bump the app version and publish to `vdev-1`.

## Constraints / Non-Goals
- **Do not modify** anything under `src/data/tcs/` or any built-in campaign `.ts` / `.vss` data. No scenario version bumps.
- **Do not run `npm test` or `npm run build`** at the end.
- `src/components/EncounterRunner.tsx` is intentionally untouched: it is the sandbox turn-list runner and has no combat stage/arena/token animation surface.
- Stay on the session branch except for the explicitly requested publish step.

## Files
- `src/components/PlayAdventure.tsx` — all engine work.
- `src/data/changelog.ts` — `APP_VERSION` + changelog entry.
- `package.json` — matching `"version"`.
- `README.md` — matching `## Changelog` release note.
- `.kilo/plans/1796743393075-dynamic-combat-camera.md` — this plan.

## Versioning & Publish
1. `src/data/changelog.ts`: `APP_VERSION = 'v3.7.0-dev1'`; prepend a `type: 'mini'` entry dated `2026-12-08`.
2. `package.json`: `"version": "3.7.0-dev1"`.
3. `README.md`: add `### v3.7.0-dev1 (2026-12-08)` above `v3.6.2` with a short feature list.
4. Commit only the four files above and push to the requested branch:
   ```bash
   git add src/components/PlayAdventure.tsx src/data/changelog.ts package.json README.md
   git commit -m "feat(combat): dynamic camera, 0.8s attack choreography & in-arena coin toss"
   git push origin HEAD:vdev-1
   ```
   If rejected, `git fetch origin vdev-1 && git rebase origin/vdev-1` then retry. Never force-push.

## Existing Code Anchors
- `playSkillAnimation` — `PlayAdventure.tsx:2818-2952` (current lunge/projectile/impact/return + broadcast).
- Hero skill flow — `executeHeroSkillOnTarget` `:3594-3625` (coin currently plays **before** the lunge).
- Enemy AI flow — `tExecute`/`finishEnemySkill` `:3356-3383`.
- Peer-hosted flow — `finishPeerSkill` `:7048-7096`.
- Remote animation trigger — snapshot handling `:1444-1452`; `triggerCombatAnimationRef` assigned at `:2952`.
- Arena + tokens — `:8700-9100`; projectile visual `:8886-8921`.
- `luckAnim` overlay — state `:656-661`, render `:9139-9234`.
- Bottom skill HUD — `:9238-9248` (outer wrapper).
- Unit inspection modal — `:11444+`; guard currently at `:2016-2021`.
- `battleAnim` state — `:637-648`; `isBusyAnimating` `:3115`.

## Design Decisions
- **Render camera on a GPU layer, not React state.** Insert a `cameraLayerRef` div inside `arenaRef` (before the two token columns) with `position: relative; width/height: 100%; display:flex; justifyContent:space-between; alignItems:center; transform-origin: 50% 50%; will-change: transform`. Mutate `style.transform = translate3d(x,y,0) scale(s)` directly in the rAF loop. **Never** call `setState` per frame.
- Move the two token columns, the combat particle canvas, the projectile element, and the coin overlay inside the camera layer so they zoom together.
- Keep the enemy-AI fake cursor where it is (battle-container coordinates). Its `getBoundingClientRect` math still points at the visually transformed token, so no change is required there.
- **Token walk motion uses CSS custom properties**, not React state: set attacker token `transform: translate3d(var(--action-offset-x, 0px), var(--action-offset-y, 0px), 0)`; the camera rAF writes both vars on the attacker element each frame. React re-renders preserve unknown custom properties, so hit popups/recoil do not snap the walker home.
- Hit recoil keeps the existing `battleAnim.phase === 'impact'` `translateX(±12/14px)` on the target token.
- Click-to-inspect is an override, not a second camera mode: while `inspectedCombatantId` is set, the rAF targets `{x:0,y:0,scale:1}` and ignores the action target. On close the active action target resumes naturally; if the action already ended, neutral framing remains.

## Camera Controller
Add refs near the existing animation refs:
```ts
type CameraMode =
  | { type: 'neutral'; lambda: number }
  | { type: 'follow'; point: { x: number; y: number }; scale: number; lambda: number }
  | { type: 'centered'; point: { x: number; y: number }; scale: number; lambda: number }
  | { type: 'whip'; from: { x: number; y: number; scale: number }; toPoint: { x: number; y: number }; toScale: number; startAt: number; duration: number };
```
- `cameraStateRef = { x: 0, y: 0, scale: 1 }`
- `cameraModeRef`, `cameraRafRef`, `cameraLastTsRef`, `inspectedCombatantIdRef` (mirror state each render).
- `cameraLayerRef`.

Per-frame math:
1. `dt = Math.min(0.05, (now - last) / 1000)`; `last = now`.
2. `alpha = 1 - Math.exp(-lambda * dt)`; damp `scale` (and damped point for `follow`, lambda ~10).
3. Center a local point `p` at scale `s`: `cx = layer.clientWidth / 2`, `cy = layer.clientHeight / 2`; `tx = -(p.x - cx) * s`, `ty = -(p.y - cy) * s`.
4. **Clamp** to the arena: `maxX = Math.max(0, (s - 1) * cx)`, `maxY = Math.max(0, (s - 1) * cy)`; clamp `tx/ty`. At `s = 1` this forces `0,0`.
5. `centered` mode derives x/y from the live damped scale every frame so the enemy stays centered during rebound.
6. `whip` mode sets camera directly: `u = clamp((now - startAt)/duration, 0, 1)`, `e = Math.pow(u, 2.2)`, lerp x/y/scale from `from` to target-at-peak. Add attack-direction camera recoil `dir * 10 * (1 - e)` px so it decays to zero at the apex.
7. Inspection override short-circuits step 2-6 to neutral.
8. Write `cameraLayerRef.current.style.transform` and set `--camera-scale`/`--camera-inv-scale` if useful.

Camera rAF lifecycle:
- Start when `inCombat || victoryResult`; cancel and reset to neutral on cleanup and when leaving combat.
- Reset function clears transform, cancels rAF, clears walk CSS vars, resets `skillBarHidden=false`, `coinAnchor=null`.

## Choreography State Machine
Replace `playSkillAnimation` with `runAttackSequence(opts)` while keeping a thin `playSkillAnimation` wrapper for `triggerCombatAnimationRef` / remote calls.
```ts
type AttackSequenceOptions = {
  attackerId: string;
  targetId?: string;
  attackType: SkillAttackType;
  onImpact: () => void;
  particleRef?: SkillParticleRef;
  luckEvents?: LuckEvent[];
  luckActorName: string;
  luckSkillName: string;
  beforeUnits: CombatantState[];
  afterUnits: CombatantState[];
  remote?: boolean; // remote snapshot playback: no walk/coin, quick strike
};
```
State/refs:
- `const [actionBusy, setActionBusy] = useState(false)`; add it to `isBusyAnimating` (`:3115`) so hero/enemy effects stay blocked through the retreat.
- `const [skillBarHidden, setSkillBarHidden] = useState(false)`.
- `const [coinAnchor, setCoinAnchor] = useState<{ x:number; y:number; side:'below'|'left'|'right' } | null>(null)` (or put it in `luckAnim`).
- `actionRef: { id, attackerId, targetId, phase, walkStartAt, walkDx, walkDy, startPoint, stopPoint, attackerRadius, targetPoint, projectile?: { start, end, startAt, duration } }`.
- `sequenceTimersRef: number[]` + `schedule(fn, ms)` / `clearSequenceTimers()`.
- `seqIdRef`; every scheduled callback checks its sequence id before mutating.

Ordered phases (local/host):

| Phase | Timing | Behavior |
|---|---|---|
| Hide UI / start | `0ms` | `setSkillBarHidden(true)`, `setActionBusy(true)`, cancel prior timers, measure local token centers via `offsetLeft/offsetTop` walk to the camera layer. Reset attacker CSS vars. |
| 1. Approach | `800ms` | Only for `attackType === 'melee'` with a different living target. `walkDx/Dy = unitVec * max(0, dist - stopGap)`, `stopGap = (atkWidth + tgtWidth) * 0.48`. rAF drives attacker `--action-offset-*` with `easeInOutCubic`; camera `follow` attacker live point, scale `1.12 -> 1.18`, lambda ~8. |
| 2. Stance + coin | until coin done | Camera `follow` attacker final point at scale `1.24` (melee) / `1.13` (ranged/support), lambda ~9. Compute `coinAnchor` (see below). If `luckEvents` has a coin/dice: `playLuckAnimation(..., anchor, onDone)` and wait; otherwise hold ~`300ms`. |
| 3. Strike | `~90-440ms` | Melee/support: 90ms anticipation, then impact. Ranged/magic: set `battleAnim.phase='travel'` with local `projStart/projEnd`, `PROJECTILE_MS = 440`, linear/eased CSS transition; camera `follow` the interpolated point, scale `1.13 -> 1.24`, `lambda = 16`; impact at end. |
| 4a. Peak whip | `135ms` | On impact: set `battleAnim.phase='impact'`, call `onImpact()`, compute `ratio = clamp(damage / max(1,targetMaxHp), 0, 1)` where `damage = max(0, beforeHp-afterHp) + max(0, beforeShield-afterShield)`. `peakScale = 1.32 + 0.34 * (1 - Math.exp(-3.5 * ratio))`. Camera `whip` from current state onto target center, `u^2.2`, 135ms, directional recoil. |
| 4b. Rebound | `~340ms` | Immediately switch to `centered` target point at `1.12`, `lambda = 9.5`. No freeze at peak. Target token recoil for ~180ms via `battleAnim.phase='impact'`, then clear `battleAnim`. |
| 5. Retreat | `~460ms` | After `340ms`, camera `neutral` (`{0,0,1}`, `lambda = 5.2`); rAF tweens attacker offset back to `0`. At **sequence end** set `setSkillBarHidden(false)`, `setActionBusy(false)`, clear timers/action ref. |

Remote path (`remote: true`): no walk and no coin; `setSkillBarHidden(true)`, camera follow attacker ~1.2, 120ms anticipation, impact/whip/rebound as above, then neutral + bar visible. `playLuckAnimationRef` still handles the separately broadcast coin (centered fallback).

Damage must be passed from each caller (`combatants`/`latestCombatants` before vs `res.updatedCombatants` after). `onImpact` keeps all existing side effects: sounds, popups, telemetry, banner/log, `runLifecycleAndAdvance`, campaign completion.

Update call sites:
- Hero: remove the pre-luck `playLuckAnimation` branch at `:3620-3624`; call `runAttackSequence` once with `luckEvents`.
- Enemy: same at `:3378-3382`.
- Peer: same at `:7077-7096` for the local-encounter branch; keep the background broadcast branch unchanged.
- `triggerCombatAnimationRef` (`:2952` / `:1451`): thin wrapper with `remote: true`, `onImpact: () => {}` and no luck.

## Contextual In-Arena Coin Toss
- Extend `luckAnim` state with `anchor?: { x; y; side } | null`; extend `playLuckAnimation(actorName, skillName, events, onDone, anchor?)`.
- Keep the no-anchor fallback as the current bottom-center placement for escape/remote.
- Anchor after the walk/stance:
  - **Melee** (hero or enemy): `x = attackerPoint.x`, `y = attackerPoint.y + attackerRadius + 10`, `side = 'below'`.
  - **Ranged / magic / support Hero**: `x = attackerPoint.x + attackerRadius + 14`, `y = attackerPoint.y`, `side = 'right'`.
  - **Ranged / magic / support Enemy**: `x = attackerPoint.x - attackerRadius - 14`, `y = attackerPoint.y`, `side = 'left'`.
- Render at `left: anchor.x`, `top: anchor.y` with `translate(-50%, 0)` / `translate(0, -50%)` / `translate(-100%, -50%)`; otherwise keep `bottom:14; left:50%; translateX(-50%)`.
- Place the overlay **inside the camera layer** so it stays directly under/next to the token while zooming.
- Only anchor when the luck events contain a coin/dice; otherwise play centered.

## Bottom Skill Bar
- Add to the outer bottom HUD wrapper (`:9238`):
  ```tsx
  transform: skillBarHidden ? 'translateY(140%)' : 'translateY(0)',
  transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
  willChange: 'transform',
  pointerEvents: skillBarHidden ? 'none' : 'auto',
  ```
- Hide at sequence start (before any walk/coin), show only after the retreat/neutral reset completes.
- Reset to visible on combat exit, victory, defeat, and unmount.

## Cleanup
- Central `sequenceTimersRef` used by the sequence and `playLuckAnimation`; `clearSequenceTimers()` on unmount, `!inCombat`, victory/defeat, and before starting a new sequence.
- Camera rAF cancelled via its effect cleanup and on combat exit; layer transform reset.
- Clear attacker `--action-offset-x/y` CSS vars on finish/cleanup.
- Reset `battleAnim`, `luckAnim`, `coinAnchor`, `actionBusy`, `skillBarHidden`, and camera state on combat exit.
- Existing `useEffect` at `:2016-2021` already clears inspection on exit; extend the same effect to reset the camera rig.

## Implementation Checklist
1. Add camera/choreography types, constants, refs, state.
2. Add helpers: `clamp`, `easeInOutCubic`, `getLocalCenter(el, layer)`, `centerTranslation(point, scale, layer)`, `clampTranslation`.
3. Add camera rAF effect + reset; verify it runs only during combat/victory and never calls React state per frame.
4. Wrap arena content in `cameraLayerRef`; move tokens/canvas/projectile/coin inside it.
5. Refactor `playSkillAnimation` into `runAttackSequence` + thin remote wrapper; update the four call sites.
6. Update token JSX: attacker uses CSS-var translation; remove old melee lunge references; keep hit recoil.
7. Update projectile rendering timing to `PROJECTILE_MS` and feed its interpolated local point to the camera.
8. Extend `luckAnim`/`playLuckAnimation` with anchor and repositioned render.
9. Add skill-bar slide-down/up.
10. Add inspection override via `inspectedCombatantIdRef`.
11. Add cleanup/timeouts/rAF cancellation.
12. Bump versions + README.
13. Commit and push `HEAD:vdev-1`.

## Acceptance Criteria
- Camera uses `requestAnimationFrame` + `1 - Math.exp(-lambda*dt)` damping and `translate3d(...) scale(...)`; no per-frame React re-render.
- Camera translation is clamped so arena edges never show background.
- Inspecting a unit forces neutral framing and safely resumes/closes.
- Melee approach takes `800ms`; camera rides the actor (`1.12 -> 1.18`) and tightens to ~`1.24` at the stop.
- Coin appears under the melee attacker after the walk; ranged hero coin sits to its right; ranged enemy coin sits to its left.
- Projectile impact computes the exact `ratio`/`peakScale` formula, whips inward over `135ms` with `u^2.2`, then immediately rebounds to `1.12` centered on the enemy.
- Retreat starts only after `340ms`; camera returns to `{0,0,1}` with `lambda 5.2`; skill bar returns only at sequence end.
- All rAF loops, coin timers, and sequence timeouts are cancelled on combat exit/unmount.
- No files under `src/data/tcs/` or any campaign `.ts`/`.vss` are modified.

## Risks / Notes
- **Layout transform side effects**: all token measurement must use layout offsets relative to the camera layer, not `getBoundingClientRect` screen deltas, or zoom will corrupt walk/projectile math.
- **React re-renders**: token walk must use CSS custom properties; otherwise HP popups or state updates will reset the walker.
- **Multiplayer**: full walk/coin choreography is authoritative on the acting client/host. Remote snapshots are intentionally quick-playback (`remote: true`) and get the coin via `lastLuckAnim` without an anchor; do not expand `WorldSnapshot` types unless required.
- **Longer action lock**: total local sequence is roughly `0.8s + coin (~1.0s) + strike + 0.135s + 0.34s + 0.46s`. `actionBusy` must remain true through retreat so AI/hero inputs cannot interleave.
- **Strict mode**: rAF and timer refs must be idempotent across double-mount.

## Validation
- Do **not** run `npm test` or `npm run build` per the request.
- Optional targeted typecheck only if it stays well under the 3.5-minute command limit: `npx tsc -p tsconfig.app.json --noEmit`; otherwise skip and report.
- Manual smoke check if a dev server is already running: melee hero skill, ranged hero skill, enemy melee attack, unit inspection during an action, and combat exit during an action.
- Report any validation not run.
