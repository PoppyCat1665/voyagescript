import type {
  AwardedItem,
  CampaignCompletionTrigger,
  CombatantState,
  CompareOp,
  ConditionExpr,
  EffectBlock,
  NpcScriptAction,
  TargetScope,
  VariableState,
} from '../types/scenario';
import { randomInt, rollDice, tossCoin } from './dice';
import { evaluateDiceFormula } from './formula';

export type LuckEvent =
  | { kind: 'coin'; result: 'Heads' | 'Tails'; chancePct: number; label: string }
  | { kind: 'dice'; sides: number; roll: number; threshold?: number; pass?: boolean; label: string };

export interface ScriptCombatMetrics {
  byActor: Record<string, { damageDealt: number }>;
  byTarget: Record<string, { damageTaken: number; damageMitigated: number }>;
}

export interface ScriptExecutionResult {
  updatedCombatants: CombatantState[];
  updatedGlobalVars: Record<string, VariableState>;
  updatedInventory: AwardedItem[];
  goldDelta: number;
  logs: string[];
  soundTriggers?: Array<{ soundId: string; volume?: number }>;
  luckEvents?: LuckEvent[];
  combatMetrics?: ScriptCombatMetrics;
  campaignComplete?: CampaignCompletionTrigger;
  revealedMinimapIds?: string[];
  npcActions?: NpcScriptAction[];
}

function getVarEntry(
  map: Record<string, VariableState> | undefined,
  name: string,
  mode: 'single' | 'dict' = 'single'
): VariableState {
  if (map && map[name]) return { ...map[name], dict: { ...(map[name].dict ?? {}) } };
  return { mode, value: 0, dict: {} };
}

function readVarField(entry: VariableState, field: string): number {
  if (entry.mode === 'dict') {
    const dict = entry.dict ?? {};
    if (field && field.toLowerCase() !== 'value') {
      if (field in dict) return dict[field];
      const lower = field.toLowerCase();
      const foundKey = Object.keys(dict).find((k) => k.toLowerCase() === lower);
      return foundKey !== undefined ? dict[foundKey] : 0;
    }
    return dict.value ?? dict.dmg ?? Object.values(dict)[0] ?? 0;
  }
  return entry.value;
}

function compareNum(actual: number, op: CompareOp, target: number): boolean {
  switch (op) {
    case '>=': return actual >= target;
    case '>': return actual > target;
    case '<=': return actual <= target;
    case '<': return actual < target;
    case '==': return actual === target;
  }
}

function pickRandom<T>(pool: T[], rng: () => number): T[] {
  if (pool.length === 0) return [];
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return [pool[idx]];
}

function resolveTargets(
  scope: TargetScope,
  actor: CombatantState,
  primaryTarget: CombatantState | undefined,
  allCombatants: CombatantState[],
  rng: () => number,
  savedTargets: Record<string, string | undefined> = {}
): CombatantState[] {
  const livingAllies = () => allCombatants.filter((c) => c.kind === actor.kind && c.currentHp > 0);
  switch (scope) {
    case 'self':
      return [actor];
    case 'target':
      return primaryTarget ? [primaryTarget] : [actor];
    case 'all_monsters':
      return allCombatants.filter((c) => c.kind === 'monster' && c.currentHp > 0);
    case 'all_heroes':
      return allCombatants.filter((c) => c.kind === 'hero' && c.currentHp > 0);
    case 'ran_monster':
      return pickRandom(
        allCombatants.filter((c) => c.kind === 'monster' && c.currentHp > 0),
        rng
      );
    case 'ran_hero':
      return pickRandom(
        allCombatants.filter((c) => c.kind === 'hero' && c.currentHp > 0),
        rng
      );
    case 'ran_all':
      return pickRandom(
        allCombatants.filter((c) => c.currentHp > 0),
        rng
      );
    // Legacy fallbacks for older saved scenarios
    case 'all_enemies':
      return allCombatants.filter((c) => c.kind !== actor.kind && c.currentHp > 0);
    case 'all_allies':
      return livingAllies();
    case 'lowest_hp_ally': {
      const allies = livingAllies();
      if (allies.length === 0) return [];
      const sorted = [...allies].sort((a, b) => {
        const pctDiff = (a.maxHp > 0 ? a.currentHp / a.maxHp : 0) - (b.maxHp > 0 ? b.currentHp / b.maxHp : 0);
        return pctDiff !== 0 ? pctDiff : a.currentHp - b.currentHp;
      });
      return [sorted[0]];
    }
    case 'lowest_sp_ally': {
      const allies = livingAllies();
      if (allies.length === 0) return [];
      const sorted = [...allies].sort((a, b) => {
        const aMax = a.maxSp ?? 100;
        const bMax = b.maxSp ?? 100;
        const aMin = a.minSp ?? 0;
        const bMin = b.minSp ?? 0;
        const aCur = a.currentSp ?? aMax;
        const bCur = b.currentSp ?? bMax;
        const aPct = (aCur - aMin) / Math.max(1, aMax - aMin);
        const bPct = (bCur - bMin) / Math.max(1, bMax - bMin);
        const pctDiff = aPct - bPct;
        return pctDiff !== 0 ? pctDiff : aCur - bCur;
      });
      return [sorted[0]];
    }
    case 'lowest_mana_ally': {
      const allies = livingAllies();
      if (allies.length === 0) return [];
      const sorted = [...allies].sort((a, b) => {
        const aMax = a.maxMana ?? 50;
        const bMax = b.maxMana ?? 50;
        const aCur = a.currentMana ?? aMax;
        const bCur = b.currentMana ?? bMax;
        const pctDiff = (aMax > 0 ? aCur / aMax : 0) - (bMax > 0 ? bCur / bMax : 0);
        return pctDiff !== 0 ? pctDiff : aCur - bCur;
      });
      return [sorted[0]];
    }
    default: {
      const savedId = savedTargets[scope];
      if (!savedId) return [];
      const found = allCombatants.find((c) => c.instanceId === savedId && c.currentHp > 0);
      return found ? [found] : [];
    }
  }
}

function resolveSubjectUnit(
  subject: string,
  actor: CombatantState,
  primaryTarget: CombatantState | undefined,
  savedTargets?: Record<string, string | undefined>,
  allCombatants?: CombatantState[]
): CombatantState | undefined {
  if (subject === 'actor' || subject === 'self') return actor;
  if (subject === 'target') return primaryTarget ?? actor;
  const savedId = savedTargets?.[subject];
  if (savedId && allCombatants) {
    return allCombatants.find((c) => c.instanceId === savedId);
  }
  return undefined;
}

export function evaluateCondition(
  cond: ConditionExpr,
  actor: CombatantState,
  primaryTarget: CombatantState | undefined,
  globalVars: Record<string, VariableState>,
  inventory: AwardedItem[],
  logs: string[],
  rng: () => number,
  savedTargets?: Record<string, string | undefined>,
  allCombatants?: CombatantState[],
  luckEvents?: LuckEvent[]
): boolean {
  switch (cond.kind) {
    case 'is_hero': {
      const subject = resolveSubjectUnit(cond.subject, actor, primaryTarget, savedTargets, allCombatants);
      const pass = subject ? subject.kind === 'hero' : false;
      logs.push(`Condition IsHero(${cond.subject}${subject ? `=${subject.name}` : ''}) -> ${pass ? 'TRUE' : 'FALSE'}`);
      return pass;
    }
    case 'is_monster': {
      const subject = resolveSubjectUnit(cond.subject, actor, primaryTarget, savedTargets, allCombatants);
      const pass = subject ? subject.kind === 'monster' : false;
      logs.push(`Condition IsMonster(${cond.subject}${subject ? `=${subject.name}` : ''}) -> ${pass ? 'TRUE' : 'FALSE'}`);
      return pass;
    }
    case 'hp_below_pct': {
      const subject = resolveSubjectUnit(cond.subject, actor, primaryTarget, savedTargets, allCombatants);
      if (!subject) {
        logs.push(`Condition ${cond.subject}.hp < ${cond.percent}% (no unit) -> FALSE`);
        return false;
      }
      const pct = subject.maxHp > 0 ? (subject.currentHp / subject.maxHp) * 100 : 0;
      const pass = pct < cond.percent;
      logs.push(`Condition ${cond.subject}.hp (${Math.round(pct)}%) < ${cond.percent}% -> ${pass ? 'TRUE' : 'FALSE'}`);
      return pass;
    }
    case 'hp_above_pct': {
      const subject = resolveSubjectUnit(cond.subject, actor, primaryTarget, savedTargets, allCombatants);
      if (!subject) {
        logs.push(`Condition ${cond.subject}.hp > ${cond.percent}% (no unit) -> FALSE`);
        return false;
      }
      const pct = subject.maxHp > 0 ? (subject.currentHp / subject.maxHp) * 100 : 0;
      const pass = pct > cond.percent;
      logs.push(`Condition ${cond.subject}.hp (${Math.round(pct)}%) > ${cond.percent}% -> ${pass ? 'TRUE' : 'FALSE'}`);
      return pass;
    }
    case 'coin_toss': {
      const flip = tossCoin(rng);
      const pass = flip === cond.expected;
      logs.push(`Fate Coin Toss: ${flip} (needed ${cond.expected}) -> ${pass ? 'TRUE' : 'FALSE'}`);
      luckEvents?.push({ kind: 'coin', result: flip, chancePct: 50, label: `Fate Coin (${cond.expected})` });
      return pass;
    }
    case 'dice_gte': {
      const roll = rollDice(cond.sides, 1, 0, 'normal', cond.threshold, rng);
      const pass = roll.total >= cond.threshold;
      logs.push(`Luck Roll d${cond.sides}: ${roll.total} >= ${cond.threshold} -> ${pass ? 'TRUE' : 'FALSE'}`);
      luckEvents?.push({
        kind: 'dice',
        sides: cond.sides,
        roll: roll.total,
        threshold: cond.threshold,
        pass,
        label: `d${cond.sides} ≥ ${cond.threshold}`,
      });
      return pass;
    }
    case 'var_cmp': {
      const source =
        cond.subject === 'global'
          ? globalVars
          : resolveSubjectUnit(cond.subject, actor, primaryTarget, savedTargets, allCombatants)?.localVars;
      const entry = getVarEntry(source, cond.varName);
      const actual = readVarField(entry, cond.field);
      const pass = compareNum(actual, cond.op, cond.value);
      logs.push(
        `Var ${cond.subject}.${cond.varName}["${cond.field}"] (${actual}) ${cond.op} ${cond.value} -> ${pass ? 'TRUE' : 'FALSE'}`
      );
      return pass;
    }
    case 'has_item': {
      const totalQty = inventory
        .filter((e) => e.item.name.toLowerCase() === cond.itemName.toLowerCase())
        .reduce((sum, e) => sum + e.quantity, 0);
      const pass = totalQty >= cond.minQty;
      logs.push(`Item "${cond.itemName}" (${totalQty} >= ${cond.minQty}) -> ${pass ? 'TRUE' : 'FALSE'}`);
      return pass;
    }
  }
}

export function executeEffectBlocks(
  blocks: EffectBlock[],
  actorInstanceId: string,
  primaryTargetId: string | undefined,
  combatants: CombatantState[],
  rng: () => number = Math.random,
  initialGlobalVars: Record<string, VariableState> = {},
  initialInventory: AwardedItem[] = []
): ScriptExecutionResult {
  const stateMap = new Map<string, CombatantState>(
    combatants.map((c) => [
      c.instanceId,
      {
        ...c,
        buffs: c.buffs.map((b) => ({ ...b })),
        localVars: c.localVars ? { ...c.localVars } : {},
      },
    ])
  );
  const globalVars: Record<string, VariableState> = {};
  for (const [k, v] of Object.entries(initialGlobalVars)) {
    globalVars[k] = { ...v, dict: { ...(v.dict ?? {}) } };
  }
  let inventory: AwardedItem[] = initialInventory.map((e) => ({ ...e }));
  let goldDelta = 0;
  let totalDmgDealt = 0;
  let lastDmgDealt = 0;
  const logs: string[] = [];
  const soundTriggers: Array<{ soundId: string; volume?: number }> = [];
  const savedTargets: Record<string, string | undefined> = {};
  const luckEvents: LuckEvent[] = [];
  const combatMetrics: ScriptCombatMetrics = { byActor: {}, byTarget: {} };
  let campaignComplete: CampaignCompletionTrigger | undefined;
  const revealedMinimapIds: string[] = [];
  const npcActions: NpcScriptAction[] = [];

  const getActor = () => stateMap.get(actorInstanceId)!;
  const getTarget = () => (primaryTargetId ? stateMap.get(primaryTargetId) : undefined);

  const applyDamage = (t: CombatantState, raw: number, label: string) => {
    const safeDmg = Math.max(0, raw);
    totalDmgDealt += safeDmg;
    lastDmgDealt = safeDmg;
    let remaining = safeDmg;
    const absorbed = Math.min(t.shield, remaining);
    t.shield -= absorbed;
    remaining -= absorbed;
    t.currentHp = Math.max(0, t.currentHp - remaining);

    const curActor = getActor();
    if (curActor?.kind === 'hero' && t.kind === 'monster' && safeDmg > 0) {
      const entry = (combatMetrics.byActor[curActor.instanceId] ??= { damageDealt: 0 });
      entry.damageDealt += safeDmg;
    }
    if (t.kind === 'hero' && (remaining > 0 || absorbed > 0)) {
      const tEntry = (combatMetrics.byTarget[t.instanceId] ??= { damageTaken: 0, damageMitigated: 0 });
      tEntry.damageTaken += remaining;
      tEntry.damageMitigated += absorbed;
    }

    logs.push(
      `${t.name} takes ${safeDmg} damage (${label})${
        absorbed > 0 ? ` [${absorbed} absorbed by shield]` : ''
      } -> ${t.currentHp}/${t.maxHp} HP`
    );
  };

  const runBlocks = (list: EffectBlock[]) => {
    for (const block of list) {
      const actor = getActor();
      const target = getTarget();
      const allList = Array.from(stateMap.values());

      switch (block.type) {
        case 'target_var': {
          const pickedList = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          const picked = pickedList[0];
          savedTargets[block.varName] = picked?.instanceId;
          logs.push(`var ${block.varName} = ${picked ? picked.name : 'None'} (${block.scope})`);
          break;
        }
        case 'damage': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          const atkBuffSum = actor.buffs
            .filter((b) => b.stat === 'atk' && b.turnsRemaining > 0)
            .reduce((s, b) => s + b.amount, 0);
          const bonusAtk = (actor.atkBonus ?? 0) + atkBuffSum;
          for (const t of targets) {
            if (block.formula) {
              const res = evaluateDiceFormula(block.formula, { actor, target: t, globalVars, dmgDealt: totalDmgDealt, lastDmg: lastDmgDealt }, rng);
              const rollInfo = res.rolls.length > 0 ? ` [${res.rolls.map((r) => `${r.notation}=${r.total}`).join(', ')}]` : '';
              applyDamage(t, res.value + bonusAtk, `formula ${block.formula}${rollInfo}${bonusAtk ? ` + ${bonusAtk} atk` : ''}`);
            } else {
              const raw = randomInt(block.min, block.max, rng);
              applyDamage(t, raw + bonusAtk, `range ${block.min}–${block.max}${bonusAtk ? ` + ${bonusAtk} atk` : ''}`);
            }
          }
          break;
        }
        case 'var_damage': {
          const targets = resolveTargets(block.targetScope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            const source = block.varScope === 'global' ? globalVars : t.localVars;
            const entry = getVarEntry(source, block.varName);
            const raw = readVarField(entry, block.field);
            if (raw > 0) {
              applyDamage(t, raw, `${block.varScope} ${block.varName}["${block.field}"]`);
            }
          }
          break;
        }
        case 'heal': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            const fRes = block.formula ? evaluateDiceFormula(block.formula, { actor, target: t, globalVars, dmgDealt: totalDmgDealt, lastDmg: lastDmgDealt }, rng) : null;
            const amount = fRes ? Math.max(0, fRes.value) : randomInt(block.min, block.max, rng);
            const before = t.currentHp;
            t.currentHp = Math.min(t.maxHp, t.currentHp + amount);
            const rollInfo = fRes && fRes.rolls.length > 0 ? ` [${fRes.rolls.map((r) => `${r.notation}=${r.total}`).join(', ')}]` : '';
            logs.push(
              `${t.name} heals ${t.currentHp - before} HP (${
                block.formula ? `formula ${block.formula}${rollInfo} = ${amount}` : `rolled ${amount}, range ${block.min}–${block.max}`
              }) -> ${t.currentHp}/${t.maxHp} HP`
            );
          }
          break;
        }
        case 'heal_sp': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            // Signed amount: positive restores SP, negative drains SP (e.g. Danger / Unnerve effects).
            const amount = block.formula
              ? evaluateDiceFormula(block.formula, { actor, target: t, globalVars, dmgDealt: totalDmgDealt, lastDmg: lastDmgDealt }, rng).value
              : randomInt(block.min, block.max, rng);
            const maxSp = t.maxSp ?? 100;
            const minSp = t.minSp ?? 0;
            const before = Math.max(minSp, t.currentSp ?? maxSp);
            const after = Math.max(minSp, Math.min(maxSp, before + amount));
            t.currentSp = after;
            const delta = after - before;
            logs.push(
              delta >= 0
                ? `${t.name} restores ${delta} SP (Sanity) -> ${after}/${maxSp} SP`
                : `${t.name} loses ${-delta} SP (Sanity) -> ${after}/${maxSp} SP`
            );
          }
          break;
        }
        case 'heal_mana': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            const amount = block.formula
              ? Math.max(0, evaluateDiceFormula(block.formula, { actor, target: t, globalVars, dmgDealt: totalDmgDealt, lastDmg: lastDmgDealt }, rng).value)
              : randomInt(block.min, block.max, rng);
            const maxMana = t.maxMana ?? 50;
            const before = t.currentMana ?? maxMana;
            const after = Math.min(maxMana, before + amount);
            t.currentMana = after;
            logs.push(`${t.name} restores ${after - before} Mana -> ${after}/${maxMana} Mana`);
          }
          break;
        }
        case 'skip_turn': {
          const cost = block.stackCost ?? 0;
          if (block.stackVar && cost > 0) {
            const source = (block.stackScope ?? 'local') === 'global' ? globalVars : (actor.localVars ??= {});
            const entry = getVarEntry(source, block.stackVar);
            const curVal = readVarField(entry, 'value');
            if (curVal < cost) {
              logs.push(
                `${actor.name} needs ${cost} ${block.stackVar} stacks (has ${curVal}) — Skip Turn failed!`
              );
              break;
            }
            if (entry.mode === 'single') {
              entry.value = Math.max(0, entry.value - cost);
            } else {
              entry.dict.value = Math.max(0, (entry.dict.value ?? 0) - cost);
            }
            logs.push(`${actor.name} spent ${cost} ${block.stackVar} stacks!`);
          }
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            t.skipTurns = (t.skipTurns ?? 0) + Math.max(1, block.turns);
            logs.push(`⏭️ ${t.name} will skip ${block.turns} turn(s)!`);
          }
          break;
        }
        case 'shield': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            const fRes = block.formula ? evaluateDiceFormula(block.formula, { actor, target: t, globalVars, dmgDealt: totalDmgDealt, lastDmg: lastDmgDealt }, rng) : null;
            const amount = fRes ? Math.max(0, fRes.value) : randomInt(block.min, block.max, rng);
            t.shield += amount;
            logs.push(
              `${t.name} gains +${amount} shield (${
                block.formula ? `formula ${block.formula}` : `range ${block.min}–${block.max}`
              }) -> ${t.shield} Shield`
            );
          }
          break;
        }
        case 'buff': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            t.buffs.push({
              stat: block.stat,
              amount: block.amount,
              turnsRemaining: block.turns,
            });
            const sign = block.amount >= 0 ? `+${block.amount}` : `${block.amount}`;
            logs.push(`${t.name} gains ${block.stat.toUpperCase()} ${sign} for ${block.turns} turn(s)`);
          }
          break;
        }
        case 'var_apply': {
          const applyDictOrSingle = (
            map: Record<string, VariableState>,
            ownerLabel: string
          ) => {
            const entries = block.dictValues ? Object.entries(block.dictValues) : [];
            if (entries.length > 0) {
              const cur = getVarEntry(map, block.varName, 'dict');
              cur.mode = 'dict';
              cur.dict = { ...(cur.dict ?? {}) };
              const parts: string[] = [];
              for (const [k, delta] of entries) {
                const prev = cur.dict[k] ?? 0;
                const nextVal = block.op === 'add' ? Math.max(0, prev + delta) : Math.max(0, delta);
                cur.dict[k] = nextVal;
                if (delta !== 0 || block.op === 'set') {
                  parts.push(`${k}=${nextVal}`);
                }
              }
              map[block.varName] = cur;
              logs.push(`${ownerLabel} ${block.varName} {${parts.join(', ')}}`);
            } else {
              const cur = getVarEntry(map, block.varName, 'single');
              const delta = block.amount ?? 0;
              cur.value = block.op === 'add' ? cur.value + delta : delta;
              map[block.varName] = cur;
              logs.push(`${ownerLabel} ${block.varName} = ${cur.value}`);
            }
          };

          if (block.varScope === 'global') {
            applyDictOrSingle(globalVars, 'Global');
          } else {
            const targets = resolveTargets(block.targetScope, actor, target, allList, rng, savedTargets);
            for (const t of targets) {
              t.localVars = t.localVars ?? {};
              applyDictOrSingle(t.localVars, t.name);
            }
          }
          break;
        }
        case 'var': {
          const targets = resolveTargets(block.targetScope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            t.localVars = t.localVars ?? {};
            const cur = getVarEntry(t.localVars, block.varName, 'single');
            cur.value = block.op === 'add' ? cur.value + block.amount : block.amount;
            t.localVars[block.varName] = cur;
            logs.push(`${t.name}.${block.varName} = ${cur.value}`);
          }
          break;
        }
        case 'var_mod': {
          if (block.varScope === 'global') {
            const cur = getVarEntry(globalVars, block.varName, 'single');
            cur.value = block.op === 'add' ? cur.value + block.amount : block.amount;
            globalVars[block.varName] = cur;
            logs.push(`Global ${block.varName} = ${cur.value}`);
          } else {
            const targets = resolveTargets(block.targetScope, actor, target, allList, rng, savedTargets);
            for (const t of targets) {
              t.localVars = t.localVars ?? {};
              const cur = getVarEntry(t.localVars, block.varName, 'single');
              cur.value = block.op === 'add' ? cur.value + block.amount : block.amount;
              t.localVars[block.varName] = cur;
              logs.push(`${t.name}'s ${block.varName} = ${cur.value}`);
            }
          }
          break;
        }
        case 'dict_mod': {
          if (block.varScope === 'global') {
            const cur = getVarEntry(globalVars, block.varName, 'dict');
            cur.mode = 'dict';
            cur.dict = { ...(cur.dict ?? {}) };
            const prev = cur.dict[block.dictKey] ?? 0;
            const nextVal = block.op === 'add' ? Math.max(0, prev + block.amount) : Math.max(0, block.amount);
            cur.dict[block.dictKey] = nextVal;
            globalVars[block.varName] = cur;
            logs.push(`Global ${block.varName}["${block.dictKey}"] = ${nextVal}`);
          } else {
            const targets = resolveTargets(block.targetScope, actor, target, allList, rng, savedTargets);
            for (const t of targets) {
              t.localVars = t.localVars ?? {};
              const cur = getVarEntry(t.localVars, block.varName, 'dict');
              cur.mode = 'dict';
              cur.dict = { ...(cur.dict ?? {}) };
              const prev = cur.dict[block.dictKey] ?? 0;
              const nextVal = block.op === 'add' ? Math.max(0, prev + block.amount) : Math.max(0, block.amount);
              cur.dict[block.dictKey] = nextVal;
              t.localVars[block.varName] = cur;
              logs.push(`${t.name} ${block.varName}["${block.dictKey}"] = ${nextVal}`);
            }
          }
          break;
        }
        case 'item_mod': {
          if (block.op === 'give') {
            const idx = inventory.findIndex(
              (e) => e.item.name.toLowerCase() === block.itemName.toLowerCase()
            );
            if (idx >= 0) {
              inventory[idx] = { ...inventory[idx], quantity: inventory[idx].quantity + block.quantity };
            } else {
              inventory.push({
                item: {
                  id: `item_${Date.now().toString(36)}`,
                  name: block.itemName,
                  type: 'quest',
                  rarity: 'common',
                  description: 'Scripted item',
                  quantityMin: 1,
                  quantityMax: 1,
                  dropChance: 100,
                },
                quantity: block.quantity,
              });
            }
            logs.push(`Received +${block.quantity}x "${block.itemName}"`);
          } else {
            let rem = block.quantity;
            inventory = inventory
              .map((e) => {
                if (rem > 0 && e.item.name.toLowerCase() === block.itemName.toLowerCase()) {
                  const take = Math.min(e.quantity, rem);
                  rem -= take;
                  return { ...e, quantity: e.quantity - take };
                }
                return e;
              })
              .filter((e) => e.quantity > 0);
            logs.push(`Removed ${block.quantity}x "${block.itemName}"`);
          }
          break;
        }
        case 'coin_flip': {
          const chanceRes = evaluateDiceFormula(
            block.headsChanceFormula,
            {
              actor,
              target,
              globalVars,
              dmgDealt: totalDmgDealt,
              lastDmg: lastDmgDealt,
            },
            rng
          );
          const pct = Math.max(0, Math.min(100, chanceRes.value));
          for (let c = 0; c < block.coins; c++) {
            const res = tossCoin(rng, pct);
            logs.push(`Coin #${c + 1} (${pct}% Heads): ${res}`);
            luckEvents.push({
              kind: 'coin',
              result: res,
              chancePct: Math.round(pct),
              label: block.coins > 1 ? `Coin #${c + 1} (${Math.round(pct)}%)` : `${Math.round(pct)}% Heads`,
            });
            runBlocks(res === 'Heads' ? block.onHeads : block.onTails);
          }
          break;
        }
        case 'gold_mod': {
          const delta = block.op === 'give' ? block.amount : -block.amount;
          goldDelta += delta;
          logs.push(`${block.op === 'give' ? '+' : '-'}${block.amount} Gold`);
          break;
        }
        case 'cure': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            if (!t.localVars) continue;
            if (block.varName.toLowerCase() === 'all') {
              t.localVars = {};
              logs.push(`Cured all status stacks on ${t.name}`);
            } else if (t.localVars[block.varName]) {
              t.localVars[block.varName] = { ...t.localVars[block.varName], value: 0, dict: {} };
              logs.push(`Cured ${block.varName} on ${t.name}`);
            }
          }
          break;
        }
        case 'clear_shield': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            if (t.shield > 0) {
              t.shield = 0;
              logs.push(`Cleared shield on ${t.name}`);
            }
          }
          break;
        }
        case 'teach_skill': {
          const targets = resolveTargets(block.scope, actor, target, allList, rng, savedTargets);
          for (const t of targets) {
            if (t.kind !== 'hero') continue;
            if (block.allowedHeroIds && block.allowedHeroIds.length > 0 && !block.allowedHeroIds.includes(t.sourceId)) {
              logs.push(`${t.name} cannot learn "${block.skill.name}" (incompatible hero).`);
              continue;
            }
            const alreadyKnown = t.skills.some(
              (s) => s.id === block.skill.id || s.name.toLowerCase() === block.skill.name.toLowerCase()
            );
            if (alreadyKnown) {
              logs.push(`${t.name} already knows "${block.skill.name}".`);
              continue;
            }
            t.skills = [...t.skills, JSON.parse(JSON.stringify(block.skill))];
            logs.push(`${t.name} learned "${block.skill.name}"!`);
          }
          break;
        }
        case 'revive': {
          const allUnits = Array.from(stateMap.values());
          let fallen: CombatantState[] = [];
          switch (block.scope) {
            case 'self':
              fallen = allUnits.filter((c) => c.currentHp <= 0 && c.instanceId === actor.instanceId);
              break;
            case 'target':
              fallen = allUnits.filter((c) => c.currentHp <= 0 && c.instanceId === target?.instanceId);
              break;
            case 'all_heroes':
              fallen = allUnits.filter((c) => c.currentHp <= 0 && c.kind === 'hero');
              break;
            case 'all_monsters':
              fallen = allUnits.filter((c) => c.currentHp <= 0 && c.kind === 'monster');
              break;
            case 'ran_hero':
              fallen = pickRandom(
                allUnits.filter((c) => c.currentHp <= 0 && c.kind === 'hero'),
                rng
              );
              break;
            case 'ran_monster':
              fallen = pickRandom(
                allUnits.filter((c) => c.currentHp <= 0 && c.kind === 'monster'),
                rng
              );
              break;
            case 'ran_all':
              fallen = pickRandom(
                allUnits.filter((c) => c.currentHp <= 0),
                rng
              );
              break;
            case 'all_allies':
              fallen = allUnits.filter((c) => c.currentHp <= 0 && c.kind === actor.kind);
              break;
            case 'all_enemies':
              fallen = allUnits.filter((c) => c.currentHp <= 0 && c.kind !== actor.kind);
              break;
            default: {
              const savedId = savedTargets[block.scope];
              fallen = savedId ? allUnits.filter((c) => c.currentHp <= 0 && c.instanceId === savedId) : [];
              break;
            }
          }
          for (const t of fallen) {
            t.currentHp = Math.min(t.maxHp, Math.max(1, block.hp));
            logs.push(`Revived ${t.name} with ${t.currentHp} HP!`);
          }
          break;
        }
        case 'play_sound': {
          soundTriggers.push({ soundId: block.soundId, volume: block.volume });
          logs.push(`🔊 Played sound: ${block.soundId}`);
          break;
        }
        case 'complete_campaign': {
          campaignComplete = {
            title: block.title,
            epilogue: block.epilogue,
            victorySoundId: block.victorySoundId,
          };
          logs.push(`🏆 Campaign Completed: ${block.title || 'Victory!'}`);
          break;
        }
        case 'reveal_minimap': {
          const targetId = block.mapId?.trim() || '__current__';
          if (!revealedMinimapIds.includes(targetId)) {
            revealedMinimapIds.push(targetId);
          }
          logs.push(`🗺️ Minimap revealed${block.mapId ? `: ${block.mapId}` : ' (current area)'}`);
          break;
        }
        case 'move_npc': {
          npcActions.push({
            kind: 'move_npc',
            npcId: block.npcId,
            mapId: block.mapId || undefined,
            x: block.x,
            y: block.y,
          });
          logs.push(
            `🧭 Moved NPC "${block.npcId}" to ${block.mapId ? `${block.mapId} ` : ''}(${block.x}, ${block.y})`
          );
          break;
        }
        case 'set_npc_dialogue': {
          npcActions.push({
            kind: 'set_npc_dialogue',
            npcId: block.npcId,
            dialogueId: block.dialogueId,
            entryNodeId: block.entryNodeId || undefined,
          });
          logs.push(
            `💬 Updated dialogue for NPC "${block.npcId}" -> "${block.dialogueId}"`
          );
          break;
        }
        case 'set_npc_visibility': {
          npcActions.push({
            kind: 'set_npc_visibility',
            npcId: block.npcId,
            visible: block.visible,
            particleEmitterId: block.particleEmitterId || undefined,
          });
          logs.push(
            `✨ Set NPC "${block.npcId}" visibility -> ${block.visible ? 'Visible' : 'Hidden'}`
          );
          break;
        }
        case 'log': {
          logs.push(block.message);
          break;
        }
        case 'repeat': {
          for (let i = 0; i < block.times; i++) {
            runBlocks(block.children);
          }
          break;
        }
        case 'if': {
          const pass = evaluateCondition(
            block.condition,
            actor,
            target,
            globalVars,
            inventory,
            logs,
            rng,
            savedTargets,
            allList,
            luckEvents
          );
          if (pass) {
            runBlocks(block.thenBlocks);
          } else {
            let matchedElif = false;
            for (const el of block.elifBranches ?? []) {
              if (
                evaluateCondition(
                  el.condition,
                  actor,
                  target,
                  globalVars,
                  inventory,
                  logs,
                  rng,
                  savedTargets,
                  allList,
                  luckEvents
                )
              ) {
                runBlocks(el.blocks);
                matchedElif = true;
                break;
              }
            }
            if (!matchedElif) {
              runBlocks(block.elseBlocks);
            }
          }
          break;
        }
      }
    }
  };

  runBlocks(blocks);

  return {
    updatedCombatants: Array.from(stateMap.values()),
    updatedGlobalVars: globalVars,
    updatedInventory: inventory,
    goldDelta,
    logs,
    soundTriggers,
    luckEvents,
    combatMetrics,
    ...(campaignComplete ? { campaignComplete } : {}),
    ...(revealedMinimapIds.length > 0 ? { revealedMinimapIds } : {}),
    ...(npcActions.length > 0 ? { npcActions } : {}),
  };
}
