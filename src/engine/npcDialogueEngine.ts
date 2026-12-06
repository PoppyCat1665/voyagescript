import type {
  ActiveNpcDialogueSession,
  AwardedItem,
  CampaignCompletionTrigger,
  CombatantState,
  ConditionExpr,
  DialogueChoiceOption,
  DialogueNode,
  DialogueTree,
  MapPlacement,
  NpcDefinition,
  NpcIndicatorKind,
  NpcRuntimeState,
  NpcScriptAction,
  Scenario,
  ScenarioMap,
  VariableState,
} from '../types/scenario';
import { evaluateFormula } from './formula';
import { evaluateCondition, executeEffectBlocks } from './scriptRunner';

export const DEFAULT_NPC_PROXIMITY_RADIUS = 2.5;
const MAX_DIALOGUE_AUTO_STEPS = 32;

export interface WorldEvaluationContext {
  globalVars: Record<string, VariableState>;
  defeatedPlacementIds: string[];
  defeatedEnemyIds?: string[];
  resolvedEventIds: string[];
  openedChestIds?: string[];
  inventory: AwardedItem[];
  actor?: CombatantState;
  npcStates?: Record<string, NpcRuntimeState>;
  currentNpcId?: string;
}

export interface EffectiveNpcState {
  npcId: string;
  mapId: string;
  x: number;
  y: number;
  visible: boolean;
  activeDialogueId?: string;
  activeEntryNodeId?: string;
  indicator: Exclude<NpcIndicatorKind, 'auto'>;
  talkedTo: boolean;
  flags: Record<string, boolean | number | string>;
  matchedRuleIds: string[];
}

export interface NpcParticleBurstTrigger {
  npcId: string;
  mapId: string;
  x: number;
  y: number;
  emitterId: string;
}

export interface NpcActionBatchResult {
  npcStates: Record<string, NpcRuntimeState>;
  particleBursts: NpcParticleBurstTrigger[];
  logs: string[];
}

export interface VisibleNpcDialogueView {
  session: ActiveNpcDialogueSession;
  npc?: NpcDefinition;
  effectiveNpc?: EffectiveNpcState;
  isInitiator: boolean;
  canControl: boolean;
  spectatorLabel?: string;
}

export interface DialogueStepResult {
  ended: boolean;
  session: ActiveNpcDialogueSession | null;
  node: DialogueNode | null;
  npcStates: Record<string, NpcRuntimeState>;
  updatedGlobalVars: Record<string, VariableState>;
  updatedInventory: AwardedItem[];
  updatedCombatants: CombatantState[];
  goldDelta: number;
  soundTriggers: Array<{ soundId: string; volume?: number }>;
  particleBursts: NpcParticleBurstTrigger[];
  unlockedDoorIds: string[];
  triggerEnemyIds: string[];
  combatReason?: string;
  campaignComplete?: CampaignCompletionTrigger;
  logs: string[];
}

const FALLBACK_ACTOR: CombatantState = {
  instanceId: 'npc_eval_actor',
  sourceId: 'npc_eval_actor',
  kind: 'character',
  name: 'Party',
  level: 1,
  maxHp: 20,
  currentHp: 20,
  maxSp: 100,
  currentSp: 100,
  shield: 0,
  ac: 10,
  initiative: 10,
  buffs: [],
  skills: [],
  localVars: {},
};

function getScenarioMaps(scenario: Scenario): ScenarioMap[] {
  if (scenario.maps && scenario.maps.length > 0) return scenario.maps;
  if (scenario.map) return [scenario.map];
  return [];
}

function findNpcPlacementFallback(
  npcId: string,
  maps: ScenarioMap[]
): { mapId: string; x: number; y: number } | undefined {
  for (const m of maps) {
    const plc = m.placements.find(
      (p: MapPlacement) => p.kind === 'npc' && (p.npcId === npcId || p.refId === npcId)
    );
    if (plc) {
      return { mapId: m.id, x: plc.x, y: plc.y };
    }
  }
  return undefined;
}

export function initializeNpcStates(
  scenario: Scenario,
  savedStates?: Record<string, NpcRuntimeState>
): Record<string, NpcRuntimeState> {
  const maps = getScenarioMaps(scenario);
  const fallbackMapId = maps[0]?.id ?? 'map_1';
  const result: Record<string, NpcRuntimeState> = {};

  for (const npc of scenario.npcs ?? []) {
    const placed = findNpcPlacementFallback(npc.id, maps);
    const saved = savedStates?.[npc.id];
    result[npc.id] = {
      npcId: npc.id,
      mapId: saved?.mapId ?? npc.defaultMapId ?? placed?.mapId ?? fallbackMapId,
      x: saved?.x ?? npc.defaultX ?? placed?.x ?? 1,
      y: saved?.y ?? npc.defaultY ?? placed?.y ?? 1,
      visible: saved?.visible ?? npc.defaultVisible ?? true,
      activeDialogueId: saved?.activeDialogueId ?? npc.defaultDialogueId,
      activeEntryNodeId: saved?.activeEntryNodeId,
      talkedTo: saved?.talkedTo ?? false,
      flags: saved?.flags ? { ...saved.flags } : {},
      scriptOverrideFields: saved?.scriptOverrideFields ? [...saved.scriptOverrideFields] : undefined,
    };
  }

  if (savedStates) {
    for (const [id, st] of Object.entries(savedStates)) {
      if (!result[id]) {
        result[id] = {
          ...st,
          flags: { ...(st.flags ?? {}) },
          scriptOverrideFields: st.scriptOverrideFields ? [...st.scriptOverrideFields] : undefined,
        };
      }
    }
  }

  return result;
}

function splitTopLevelLogical(expr: string, sep: '||' | '&&'): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let depth = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      current += ch;
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);

    if (depth === 0 && expr.slice(i, i + sep.length) === sep) {
      parts.push(current.trim());
      current = '';
      i += sep.length - 1;
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0) parts.push(current.trim());
  return parts;
}

function findTopLevelComparison(clause: string): { lhs: string; op: string; rhs: string } | null {
  const ops = ['<=', '>=', '!=', '==', '<', '>', '='];
  let quote: '"' | "'" | null = null;
  let depth = 0;

  for (let i = 0; i < clause.length; i++) {
    const ch = clause[i];
    if (quote) {
      if (ch === quote && clause[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (depth > 0) continue;

    for (const op of ops) {
      if (clause.slice(i, i + op.length) === op) {
        return {
          lhs: clause.slice(0, i).trim(),
          op,
          rhs: clause.slice(i + op.length).trim(),
        };
      }
    }
  }
  return null;
}

export function evaluateFormulaBoolean(formula: string, ctx: WorldEvaluationContext): boolean {
  const trimmed = formula.trim();
  if (!trimmed) return true;

  const orBranches = splitTopLevelLogical(trimmed, '||');
  const actor = ctx.actor ?? FALLBACK_ACTOR;
  const fCtx = { actor, target: actor, globalVars: ctx.globalVars };

  for (const branch of orBranches) {
    const andClauses = splitTopLevelLogical(branch, '&&');
    let branchPass = true;
    for (const clause of andClauses) {
      const clean = clause.replace(/^[(](.*)[)]$/, '$1').trim();
      if (!clean) continue;
      if (clean.toLowerCase() === 'true') continue;
      if (clean.toLowerCase() === 'false') {
        branchPass = false;
        break;
      }
      const cmp = findTopLevelComparison(clean);
      if (cmp) {
        const lRes = evaluateFormula(cmp.lhs, fCtx);
        const rRes = evaluateFormula(cmp.rhs, fCtx);
        if (lRes.error || rRes.error) {
          branchPass = false;
          break;
        }
        const a = lRes.value;
        const b = rRes.value;
        let ok = false;
        switch (cmp.op) {
          case '==':
          case '=':
            ok = a === b;
            break;
          case '!=':
            ok = a !== b;
            break;
          case '>=':
            ok = a >= b;
            break;
          case '<=':
            ok = a <= b;
            break;
          case '>':
            ok = a > b;
            break;
          case '<':
            ok = a < b;
            break;
        }
        if (!ok) {
          branchPass = false;
          break;
        }
      } else {
        const valRes = evaluateFormula(clean, fCtx);
        if (valRes.error || valRes.value === 0) {
          branchPass = false;
          break;
        }
      }
    }
    if (branchPass) return true;
  }
  return false;
}

function checkNpcFlag(
  flagRef: string,
  npcStates: Record<string, NpcRuntimeState> | undefined,
  currentNpcId?: string
): boolean {
  if (!npcStates || !flagRef.trim()) return false;
  const colonIdx = flagRef.indexOf(':');
  if (colonIdx > 0) {
    const targetNpcId = flagRef.slice(0, colonIdx).trim();
    const flagKey = flagRef.slice(colonIdx + 1).trim();
    const val = npcStates[targetNpcId]?.flags?.[flagKey];
    return Boolean(val);
  }
  const key = flagRef.trim();
  if (currentNpcId && npcStates[currentNpcId]?.flags?.[key]) return true;
  return Object.values(npcStates).some((st) => Boolean(st.flags?.[key]));
}

export function evaluateWorldCondition(
  spec: {
    conditionFormula?: string;
    condition?: ConditionExpr;
    requiredDefeatedPlacementId?: string;
    requiredDefeatedEnemyId?: string;
    requiredResolvedEventId?: string;
    requiredItemId?: string;
    requiredNpcFlag?: string;
  },
  ctx: WorldEvaluationContext
): boolean {
  if (spec.requiredDefeatedPlacementId?.trim()) {
    if (!ctx.defeatedPlacementIds.includes(spec.requiredDefeatedPlacementId.trim())) {
      return false;
    }
  }
  if (spec.requiredDefeatedEnemyId?.trim()) {
    const targetId = spec.requiredDefeatedEnemyId.trim();
    const hitEnemy = ctx.defeatedEnemyIds?.includes(targetId);
    const hitPlc = ctx.defeatedPlacementIds.includes(targetId);
    if (!hitEnemy && !hitPlc) {
      return false;
    }
  }
  if (spec.requiredResolvedEventId?.trim()) {
    if (!ctx.resolvedEventIds.includes(spec.requiredResolvedEventId.trim())) {
      return false;
    }
  }
  if (spec.requiredItemId?.trim()) {
    const needle = spec.requiredItemId.trim().toLowerCase();
    const hasQty = ctx.inventory.some(
      (entry) =>
        entry.quantity > 0 &&
        (entry.item.id.toLowerCase() === needle || entry.item.name.toLowerCase() === needle)
    );
    if (!hasQty) return false;
  }
  if (spec.requiredNpcFlag?.trim()) {
    if (!checkNpcFlag(spec.requiredNpcFlag, ctx.npcStates, ctx.currentNpcId)) {
      return false;
    }
  }
  if (spec.condition) {
    const logs: string[] = [];
    const actor = ctx.actor ?? FALLBACK_ACTOR;
    const pass = evaluateCondition(
      spec.condition,
      actor,
      actor,
      ctx.globalVars,
      ctx.inventory,
      logs,
      () => 0.5,
      {},
      [actor]
    );
    if (!pass) return false;
  }
  if (spec.conditionFormula?.trim()) {
    if (!evaluateFormulaBoolean(spec.conditionFormula, ctx)) {
      return false;
    }
  }
  return true;
}

export function resolveEffectiveNpcState(
  npc: NpcDefinition,
  runtime: NpcRuntimeState | undefined,
  ctx: WorldEvaluationContext
): EffectiveNpcState {
  const baseMapId = runtime?.mapId ?? npc.defaultMapId ?? 'map_1';
  const baseX = runtime?.x ?? npc.defaultX ?? 1;
  const baseY = runtime?.y ?? npc.defaultY ?? 1;
  const baseVisible = runtime?.visible ?? npc.defaultVisible ?? true;
  const baseDialogueId = runtime?.activeDialogueId ?? npc.defaultDialogueId;
  const baseEntryNodeId = runtime?.activeEntryNodeId;
  const baseIndicator: NpcIndicatorKind = npc.indicator ?? 'auto';

  let ruleMapId: string | undefined;
  let ruleX: number | undefined;
  let ruleY: number | undefined;
  let ruleVisible: boolean | undefined;
  let ruleDialogueId: string | undefined;
  let ruleEntryNodeId: string | undefined;
  let ruleIndicator: Exclude<NpcIndicatorKind, 'auto'> | undefined;
  const matchedRuleIds: string[] = [];

  const evalCtx: WorldEvaluationContext = {
    ...ctx,
    currentNpcId: npc.id,
  };

  for (const rule of npc.overrideRules ?? []) {
    if (rule.enabled === false) continue;
    if (evaluateWorldCondition(rule, evalCtx)) {
      matchedRuleIds.push(rule.id);
      if (rule.setMapId !== undefined && rule.setMapId !== '') ruleMapId = rule.setMapId;
      if (rule.setX !== undefined) ruleX = rule.setX;
      if (rule.setY !== undefined) ruleY = rule.setY;
      if (rule.setVisible !== undefined) ruleVisible = rule.setVisible;
      if (rule.setDialogueId !== undefined && rule.setDialogueId !== '') ruleDialogueId = rule.setDialogueId;
      if (rule.setEntryNodeId !== undefined && rule.setEntryNodeId !== '') ruleEntryNodeId = rule.setEntryNodeId;
      if (rule.setIndicator !== undefined) ruleIndicator = rule.setIndicator;
    }
  }

  const overrides = new Set(runtime?.scriptOverrideFields ?? []);
  const finalMapId = overrides.has('position') ? baseMapId : (ruleMapId ?? baseMapId);
  const finalX = overrides.has('position') ? baseX : (ruleX ?? baseX);
  const finalY = overrides.has('position') ? baseY : (ruleY ?? baseY);
  const finalVisible = overrides.has('visibility') ? baseVisible : (ruleVisible ?? baseVisible);
  const finalDialogueId = overrides.has('dialogue') ? baseDialogueId : (ruleDialogueId ?? baseDialogueId);
  const finalEntryNodeId = overrides.has('dialogue') ? baseEntryNodeId : (ruleEntryNodeId ?? baseEntryNodeId);

  let resolvedIndicator: Exclude<NpcIndicatorKind, 'auto'>;
  if (ruleIndicator) {
    resolvedIndicator = ruleIndicator;
  } else if (baseIndicator !== 'auto') {
    resolvedIndicator = baseIndicator;
  } else {
    resolvedIndicator = finalDialogueId ? 'chat' : 'none';
  }

  return {
    npcId: npc.id,
    mapId: finalMapId,
    x: finalX,
    y: finalY,
    visible: finalVisible,
    activeDialogueId: finalDialogueId,
    activeEntryNodeId: finalEntryNodeId,
    indicator: resolvedIndicator,
    talkedTo: runtime?.talkedTo ?? false,
    flags: runtime?.flags ?? {},
    matchedRuleIds,
  };
}

export function applyNpcScriptActions(
  currentStates: Record<string, NpcRuntimeState>,
  actions: NpcScriptAction[] | undefined,
  scenario: Scenario
): NpcActionBatchResult {
  const nextStates: Record<string, NpcRuntimeState> = {};
  for (const [k, v] of Object.entries(currentStates)) {
    nextStates[k] = {
      ...v,
      flags: { ...(v.flags ?? {}) },
      scriptOverrideFields: v.scriptOverrideFields ? [...v.scriptOverrideFields] : undefined,
    };
  }
  const particleBursts: NpcParticleBurstTrigger[] = [];
  const logs: string[] = [];

  if (!actions || actions.length === 0) {
    return { npcStates: nextStates, particleBursts, logs };
  }

  const maps = getScenarioMaps(scenario);
  const defaultMapId = maps[0]?.id ?? 'map_1';

  const ensureState = (npcId: string): NpcRuntimeState => {
    if (!nextStates[npcId]) {
      const def = (scenario.npcs ?? []).find((n) => n.id === npcId);
      nextStates[npcId] = {
        npcId,
        mapId: def?.defaultMapId ?? defaultMapId,
        x: def?.defaultX ?? 1,
        y: def?.defaultY ?? 1,
        visible: def?.defaultVisible ?? true,
        activeDialogueId: def?.defaultDialogueId,
        talkedTo: false,
        flags: {},
      };
    }
    return nextStates[npcId];
  };

  const addOverrideField = (
    st: NpcRuntimeState,
    field: 'position' | 'visibility' | 'dialogue'
  ) => {
    const existing = st.scriptOverrideFields ?? [];
    if (!existing.includes(field)) {
      st.scriptOverrideFields = [...existing, field];
    }
  };

  for (const action of actions) {
    if (!action.npcId) continue;
    const st = ensureState(action.npcId);
    const npcName = (scenario.npcs ?? []).find((n) => n.id === action.npcId)?.name ?? action.npcId;

    if (action.kind === 'move_npc') {
      if (action.mapId) st.mapId = action.mapId;
      st.x = Math.round(action.x);
      st.y = Math.round(action.y);
      addOverrideField(st, 'position');
      logs.push(`🧭 ${npcName} moved to ${st.mapId} (${st.x}, ${st.y}).`);
    } else if (action.kind === 'set_npc_dialogue') {
      st.activeDialogueId = action.dialogueId;
      st.activeEntryNodeId = action.entryNodeId;
      addOverrideField(st, 'dialogue');
      logs.push(`💬 ${npcName} dialogue switched to "${action.dialogueId}".`);
    } else if (action.kind === 'set_npc_visibility') {
      st.visible = action.visible;
      addOverrideField(st, 'visibility');
      logs.push(`✨ ${npcName} is now ${action.visible ? 'visible' : 'hidden'}.`);
      if (action.particleEmitterId) {
        particleBursts.push({
          npcId: action.npcId,
          mapId: st.mapId,
          x: st.x,
          y: st.y,
          emitterId: action.particleEmitterId,
        });
      }
    }
  }

  return { npcStates: nextStates, particleBursts, logs };
}

function readActorStat(actor: CombatantState, stat: NonNullable<DialogueChoiceOption['requiredStat']>['stat']): number {
  switch (stat) {
    case 'hp':
      return actor.currentHp;
    case 'maxHp':
      return actor.maxHp;
    case 'sp':
      return actor.currentSp ?? actor.maxSp ?? 100;
    case 'maxSp':
      return actor.maxSp ?? 100;
    case 'atk':
      return actor.atkBonus ?? 0;
    case 'ac':
      return actor.ac;
    case 'level':
      return actor.level ?? 1;
  }
}

export function evaluateDialogueChoiceAvailability(
  choice: DialogueChoiceOption,
  ctx: WorldEvaluationContext
): { visible: boolean; locked: boolean; reason?: string } {
  let failReason = '';

  if (choice.requiredStat) {
    const actor = ctx.actor ?? FALLBACK_ACTOR;
    const actual = readActorStat(actor, choice.requiredStat.stat);
    const { op, value, stat } = choice.requiredStat;
    const ok =
      op === '>='
        ? actual >= value
        : op === '>'
        ? actual > value
        : op === '<='
        ? actual <= value
        : op === '<'
        ? actual < value
        : actual === value;
    if (!ok) {
      failReason = `Requires ${stat.toUpperCase()} ${op} ${value}`;
    }
  }

  if (!failReason && choice.requiredItemId?.trim()) {
    const needle = choice.requiredItemId.trim().toLowerCase();
    const hasQty = ctx.inventory.some(
      (entry) =>
        entry.quantity > 0 &&
        (entry.item.id.toLowerCase() === needle || entry.item.name.toLowerCase() === needle)
    );
    if (!hasQty) {
      failReason = `Requires ${choice.requiredItemId}`;
    }
  }

  if (!failReason && choice.condition) {
    const ok = evaluateWorldCondition({ condition: choice.condition }, ctx);
    if (!ok) {
      failReason = 'Condition not met';
    }
  }

  if (!failReason && choice.conditionFormula?.trim()) {
    const ok = evaluateFormulaBoolean(choice.conditionFormula, ctx);
    if (!ok) {
      failReason = `Requires: ${choice.conditionFormula}`;
    }
  }

  if (!failReason) {
    return { visible: true, locked: false };
  }

  return {
    visible: choice.lockMode !== 'hide',
    locked: true,
    reason: choice.lockedReason?.trim() || failReason,
  };
}

export function stepDialogueGraph(params: {
  scenario: Scenario;
  tree: DialogueTree;
  startNodeId?: string | null;
  session: ActiveNpcDialogueSession;
  npcStates: Record<string, NpcRuntimeState>;
  evalCtx: WorldEvaluationContext;
  combatants: CombatantState[];
  rng?: () => number;
}): DialogueStepResult {
  const { scenario, tree, startNodeId, session, evalCtx, rng = Math.random } = params;
  let currentNpcStates: Record<string, NpcRuntimeState> = {};
  for (const [k, v] of Object.entries(params.npcStates)) {
    currentNpcStates[k] = {
      ...v,
      flags: { ...(v.flags ?? {}) },
      scriptOverrideFields: v.scriptOverrideFields ? [...v.scriptOverrideFields] : undefined,
    };
  }

  let globalVars = { ...evalCtx.globalVars };
  let inventory = [...evalCtx.inventory];
  let combatants = [...params.combatants];
  let goldDelta = 0;
  const soundTriggers: Array<{ soundId: string; volume?: number }> = [];
  const particleBursts: NpcParticleBurstTrigger[] = [];
  const unlockedDoorIds: string[] = [];
  const triggerEnemyIds: string[] = [];
  let combatReason: string | undefined;
  let campaignComplete: CampaignCompletionTrigger | undefined;
  const logs: string[] = [];

  const nodeMap = new Map<string, DialogueNode>();
  for (const n of tree.nodes) {
    nodeMap.set(n.id, n);
  }

  let cursorId: string | null | undefined = startNodeId;
  let steps = 0;

  while (cursorId && steps < MAX_DIALOGUE_AUTO_STEPS) {
    steps += 1;
    const node = nodeMap.get(cursorId);
    if (!node) {
      cursorId = null;
      break;
    }

    if (node.kind === 'line' || node.kind === 'choice') {
      return {
        ended: false,
        session: {
          ...session,
          currentNodeId: node.id,
          updatedAt: Date.now(),
        },
        node,
        npcStates: currentNpcStates,
        updatedGlobalVars: globalVars,
        updatedInventory: inventory,
        updatedCombatants: combatants,
        goldDelta,
        soundTriggers,
        particleBursts,
        unlockedDoorIds,
        triggerEnemyIds,
        combatReason,
        campaignComplete,
        logs,
      };
    }

    if (node.kind === 'condition') {
      const pass = evaluateWorldCondition(node, {
        ...evalCtx,
        globalVars,
        inventory,
        npcStates: currentNpcStates,
        currentNpcId: session.npcId,
      });
      cursorId = pass ? node.trueNodeId : node.falseNodeId;
      continue;
    }

    if (node.kind === 'action') {
      if (node.effects && node.effects.length > 0) {
        const res = executeEffectBlocks(
          node.effects,
          session.initiatorHeroId,
          undefined,
          combatants,
          rng,
          globalVars,
          inventory
        );
        combatants = res.updatedCombatants;
        globalVars = res.updatedGlobalVars;
        inventory = res.updatedInventory;
        goldDelta += res.goldDelta;
        logs.push(...res.logs);
        if (res.soundTriggers) soundTriggers.push(...res.soundTriggers);
        if (res.campaignComplete) campaignComplete = res.campaignComplete;
        if (res.npcActions && res.npcActions.length > 0) {
          const applied = applyNpcScriptActions(currentNpcStates, res.npcActions, scenario);
          currentNpcStates = applied.npcStates;
          particleBursts.push(...applied.particleBursts);
          logs.push(...applied.logs);
        }
      }

      if (node.setNpcFlag?.flag?.trim()) {
        const targetNpcId = node.setNpcFlag.npcId?.trim() || session.npcId;
        if (!currentNpcStates[targetNpcId]) {
          const def = (scenario.npcs ?? []).find((n) => n.id === targetNpcId);
          currentNpcStates[targetNpcId] = {
            npcId: targetNpcId,
            mapId: def?.defaultMapId ?? session.mapId,
            x: def?.defaultX ?? session.npcX,
            y: def?.defaultY ?? session.npcY,
            visible: def?.defaultVisible ?? true,
            activeDialogueId: def?.defaultDialogueId,
            talkedTo: true,
            flags: {},
          };
        }
        currentNpcStates[targetNpcId] = {
          ...currentNpcStates[targetNpcId],
          flags: {
            ...(currentNpcStates[targetNpcId].flags ?? {}),
            [node.setNpcFlag.flag.trim()]: node.setNpcFlag.value,
          },
        };
      }

      if (node.unlockDoorId?.trim()) {
        unlockedDoorIds.push(node.unlockDoorId.trim());
      }

      if (node.triggerEnemyIds && node.triggerEnemyIds.length > 0) {
        triggerEnemyIds.push(...node.triggerEnemyIds);
        if (node.combatReason) combatReason = node.combatReason;
        // Close dialogue cleanly when an encounter erupts mid-conversation
        cursorId = null;
        break;
      }

      if (campaignComplete) {
        cursorId = null;
        break;
      }

      cursorId = node.nextNodeId;
    }
  }

  return {
    ended: true,
    session: null,
    node: null,
    npcStates: currentNpcStates,
    updatedGlobalVars: globalVars,
    updatedInventory: inventory,
    updatedCombatants: combatants,
    goldDelta,
    soundTriggers,
    particleBursts,
    unlockedDoorIds,
    triggerEnemyIds,
    combatReason,
    campaignComplete,
    logs,
  };
}

export function isHeroWithinNpcProximity(
  heroPos: { mapId: string; x: number; y: number } | undefined,
  npcPos: { mapId: string; x: number; y: number },
  proximityRadius = DEFAULT_NPC_PROXIMITY_RADIUS
): boolean {
  if (!heroPos) return false;
  if (heroPos.mapId !== npcPos.mapId) return false;
  const dist = Math.hypot(heroPos.x - npcPos.x, heroPos.y - npcPos.y);
  return dist <= Math.max(0.5, proximityRadius) + 0.05;
}

export function canControllerOperateDialogue(
  session: ActiveNpcDialogueSession,
  controllerId: string
): boolean {
  return session.initiatorControllerId === controllerId;
}

export function getVisibleDialogueForController(params: {
  activeDialogues: Record<string, ActiveNpcDialogueSession>;
  npcStates: Record<string, NpcRuntimeState>;
  npcs: NpcDefinition[];
  localControllerId: string;
  localHeroPos?: { mapId: string; x: number; y: number };
  evalCtx: WorldEvaluationContext;
}): VisibleNpcDialogueView | null {
  const { activeDialogues, npcStates, npcs, localControllerId, localHeroPos, evalCtx } = params;
  const sessions = Object.values(activeDialogues);
  if (sessions.length === 0) return null;

  // 1. Initiator always sees their own active session immediately (private by default)
  const initiated = sessions.find((s) => s.initiatorControllerId === localControllerId);
  if (initiated) {
    const npc = npcs.find((n) => n.id === initiated.npcId);
    const effectiveNpc = npc ? resolveEffectiveNpcState(npc, npcStates[npc.id], evalCtx) : undefined;
    return {
      session: initiated,
      npc,
      effectiveNpc,
      isInitiator: true,
      canControl: true,
    };
  }

  // 2. Dynamic Proximity Join/Leave: spectators only see an active dialogue if standing within proximityRadius
  if (!localHeroPos) return null;
  for (const session of sessions) {
    const npc = npcs.find((n) => n.id === session.npcId);
    const effectiveNpc = npc ? resolveEffectiveNpcState(npc, npcStates[npc.id], evalCtx) : undefined;
    const npcPos = effectiveNpc
      ? { mapId: effectiveNpc.mapId, x: effectiveNpc.x, y: effectiveNpc.y }
      : { mapId: session.mapId, x: session.npcX, y: session.npcY };
    const radius = npc?.proximityRadius ?? session.proximityRadius ?? DEFAULT_NPC_PROXIMITY_RADIUS;
    if (isHeroWithinNpcProximity(localHeroPos, npcPos, radius)) {
      return {
        session,
        npc,
        effectiveNpc,
        isInitiator: false,
        canControl: false,
        spectatorLabel: `${session.initiatorHeroName} is speaking...`,
      };
    }
  }

  return null;
}

export function createStarterDialogueTree(
  id: string,
  name: string,
  speakerName = 'Villager',
  portraitId?: string,
  voiceSfxId = 'sfx_blip'
): DialogueTree {
  const lineId = `dn_${Date.now().toString(36)}_1`;
  const choiceId = `dn_${Date.now().toString(36)}_2`;
  const endLineId = `dn_${Date.now().toString(36)}_3`;
  return {
    id,
    name,
    entryNodeId: lineId,
    nodes: [
      {
        id: lineId,
        kind: 'line',
        x: 60,
        y: 120,
        title: 'Greeting',
        speakerName,
        portraitId,
        voiceSfxId,
        text: 'Traveler! The ruins to the north grow restless.',
        nextNodeId: choiceId,
      },
      {
        id: choiceId,
        kind: 'choice',
        x: 370,
        y: 120,
        title: 'Ask Player',
        speakerName,
        portraitId,
        promptText: 'How would you like to respond?',
        choices: [
          { id: 'c_yes', label: 'We will investigate right away.', nextNodeId: endLineId },
          { id: 'c_later', label: 'Maybe later.', nextNodeId: null },
        ],
      },
      {
        id: endLineId,
        kind: 'line',
        x: 690,
        y: 120,
        title: 'Farewell',
        speakerName,
        portraitId,
        voiceSfxId,
        text: 'Thank you. May fortune favor your steps!',
        nextNodeId: null,
      },
    ],
  };
}
