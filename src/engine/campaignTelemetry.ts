import type { LobbyState } from '../types/multiplayer';
import type {
  CampaignCompletionTrigger,
  CampaignRank,
  CampaignRankBreakdown,
  CampaignResultsPayload,
  CombatantState,
  EffectBlock,
  Enemy,
  HeroTelemetry,
  PartyMemberResult,
  RunTelemetry,
  Scenario,
  ScenarioMap,
} from '../types/scenario';
import type { LuckEvent, ScriptCombatMetrics } from './scriptRunner';

export function formatRunDuration(elapsedSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ensureHeroTelemetry(
  telemetry: RunTelemetry,
  hero: Pick<CombatantState, 'instanceId' | 'sourceId' | 'name' | 'controllerId' | 'level' | 'currentSp' | 'maxSp'>
): HeroTelemetry {
  const existing = telemetry.perHero[hero.instanceId];
  const spVal = hero.currentSp ?? hero.maxSp ?? 100;
  if (existing) {
    existing.name = hero.name;
    existing.sourceId = hero.sourceId;
    if (hero.controllerId) existing.controllerId = hero.controllerId;
    existing.finalLevel = Math.max(existing.finalLevel, hero.level ?? 1);
    existing.peakSp = Math.max(existing.peakSp, spVal);
    return existing;
  }
  const created: HeroTelemetry = {
    heroInstanceId: hero.instanceId,
    sourceId: hero.sourceId,
    name: hero.name,
    controllerId: hero.controllerId,
    finalLevel: hero.level ?? 1,
    damageDealt: 0,
    damageTaken: 0,
    damageMitigated: 0,
    ambushesTriggered: 0,
    dangerTriggered: 0,
    peakSp: spVal,
    coinFlipsTotal: 0,
    coinFlipsHeads: 0,
    turnsTaken: 0,
    enemiesDefeated: 0,
    scrollsLearned: 0,
  };
  telemetry.perHero[hero.instanceId] = created;
  return created;
}

export function cloneRunTelemetry(t: RunTelemetry): RunTelemetry {
  const perHero: Record<string, HeroTelemetry> = {};
  for (const [k, v] of Object.entries(t.perHero ?? {})) {
    perHero[k] = { ...v };
  }
  return {
    ...t,
    perHero,
  };
}

export function createInitialRunTelemetry(
  heroes: CombatantState[],
  saved?: RunTelemetry
): RunTelemetry {
  const base: RunTelemetry = saved
    ? {
        elapsedSeconds: saved.elapsedSeconds ?? 0,
        combatTurns: saved.combatTurns ?? 0,
        damageDealt: saved.damageDealt ?? 0,
        damageTaken: saved.damageTaken ?? 0,
        damageMitigated: saved.damageMitigated ?? 0,
        ambushCount: saved.ambushCount ?? 0,
        dangerCount: saved.dangerCount ?? 0,
        peakSp: saved.peakSp ?? 100,
        coinFlipsTotal: saved.coinFlipsTotal ?? 0,
        coinFlipsHeads: saved.coinFlipsHeads ?? 0,
        enemiesDefeated: saved.enemiesDefeated ?? 0,
        minibossesDefeated: saved.minibossesDefeated ?? 0,
        bossesDefeated: saved.bossesDefeated ?? 0,
        chestsOpened: saved.chestsOpened ?? 0,
        scrollsDiscovered: saved.scrollsDiscovered ?? 0,
        mainQuestsCompleted: saved.mainQuestsCompleted ?? 0,
        mainQuestsTotal: saved.mainQuestsTotal ?? 0,
        sideQuestsCompleted: saved.sideQuestsCompleted ?? 0,
        sideQuestsTotal: saved.sideQuestsTotal ?? 0,
        perHero: {},
      }
    : {
        elapsedSeconds: 0,
        combatTurns: 0,
        damageDealt: 0,
        damageTaken: 0,
        damageMitigated: 0,
        ambushCount: 0,
        dangerCount: 0,
        peakSp: 100,
        coinFlipsTotal: 0,
        coinFlipsHeads: 0,
        enemiesDefeated: 0,
        minibossesDefeated: 0,
        bossesDefeated: 0,
        chestsOpened: 0,
        scrollsDiscovered: 0,
        mainQuestsCompleted: 0,
        mainQuestsTotal: 0,
        sideQuestsCompleted: 0,
        sideQuestsTotal: 0,
        perHero: {},
      };

  if (saved?.perHero) {
    for (const [k, v] of Object.entries(saved.perHero)) {
      base.perHero[k] = { ...v };
    }
  }

  for (const h of heroes) {
    if (h.kind === 'character') {
      const ht = ensureHeroTelemetry(base, h);
      base.peakSp = Math.max(base.peakSp, ht.peakSp);
    }
  }

  return base;
}

export function recordPeakSp(telemetry: RunTelemetry, combatants: CombatantState[]): void {
  for (const c of combatants) {
    if (c.kind !== 'character') continue;
    const sp = c.currentSp ?? c.maxSp ?? 100;
    const ht = ensureHeroTelemetry(telemetry, c);
    ht.peakSp = Math.max(ht.peakSp, sp);
    ht.finalLevel = Math.max(ht.finalLevel, c.level ?? 1);
    telemetry.peakSp = Math.max(telemetry.peakSp, ht.peakSp);
  }
}

export function recordDirectHeroDamage(
  telemetry: RunTelemetry,
  hero: CombatantState,
  hpLost: number,
  mitigated = 0
): void {
  if (hero.kind !== 'character') return;
  const taken = Math.max(0, Math.round(hpLost));
  const blocked = Math.max(0, Math.round(mitigated));
  if (taken === 0 && blocked === 0) return;
  const ht = ensureHeroTelemetry(telemetry, hero);
  ht.damageTaken += taken;
  ht.damageMitigated += blocked;
  telemetry.damageTaken += taken;
  telemetry.damageMitigated += blocked;
}

export function recordCoinFlipTelemetry(
  telemetry: RunTelemetry,
  result: 'Heads' | 'Tails',
  hero?: CombatantState
): void {
  telemetry.coinFlipsTotal += 1;
  if (result === 'Heads') telemetry.coinFlipsHeads += 1;
  if (hero && hero.kind === 'character') {
    const ht = ensureHeroTelemetry(telemetry, hero);
    ht.coinFlipsTotal += 1;
    if (result === 'Heads') ht.coinFlipsHeads += 1;
  }
}

export function recordScriptExecutionTelemetry(
  telemetry: RunTelemetry,
  params: {
    metrics?: ScriptCombatMetrics;
    luckEvents?: LuckEvent[];
    actorHero?: CombatantState;
    combatants: CombatantState[];
  }
): void {
  const { metrics, luckEvents, actorHero, combatants } = params;
  const byId = new Map<string, CombatantState>(combatants.map((c) => [c.instanceId, c]));

  if (metrics) {
    for (const [actorId, m] of Object.entries(metrics.byActor)) {
      if (m.damageDealt <= 0) continue;
      telemetry.damageDealt += m.damageDealt;
      const unit = byId.get(actorId);
      if (unit && unit.kind === 'character') {
        const ht = ensureHeroTelemetry(telemetry, unit);
        ht.damageDealt += m.damageDealt;
      } else if (telemetry.perHero[actorId]) {
        telemetry.perHero[actorId].damageDealt += m.damageDealt;
      }
    }
    for (const [targetId, m] of Object.entries(metrics.byTarget)) {
      if (m.damageTaken <= 0 && m.damageMitigated <= 0) continue;
      telemetry.damageTaken += m.damageTaken;
      telemetry.damageMitigated += m.damageMitigated;
      const unit = byId.get(targetId);
      if (unit && unit.kind === 'character') {
        const ht = ensureHeroTelemetry(telemetry, unit);
        ht.damageTaken += m.damageTaken;
        ht.damageMitigated += m.damageMitigated;
      } else if (telemetry.perHero[targetId]) {
        telemetry.perHero[targetId].damageTaken += m.damageTaken;
        telemetry.perHero[targetId].damageMitigated += m.damageMitigated;
      }
    }
  }

  if (luckEvents && luckEvents.length > 0) {
    for (const ev of luckEvents) {
      if (ev.kind === 'coin') {
        recordCoinFlipTelemetry(
          telemetry,
          ev.result,
          actorHero && actorHero.kind === 'character' ? actorHero : undefined
        );
      }
    }
  }

  recordPeakSp(telemetry, combatants);
}

function blocksContainCompleteCampaign(blocks: EffectBlock[] | undefined): boolean {
  if (!blocks) return false;
  for (const b of blocks) {
    if (b.type === 'complete_campaign') return true;
    if (b.type === 'repeat' && blocksContainCompleteCampaign(b.children)) return true;
    if (b.type === 'if') {
      if (blocksContainCompleteCampaign(b.thenBlocks)) return true;
      if (blocksContainCompleteCampaign(b.elseBlocks)) return true;
      for (const el of b.elifBranches ?? []) {
        if (blocksContainCompleteCampaign(el.blocks)) return true;
      }
    }
    if (b.type === 'coin_flip') {
      if (blocksContainCompleteCampaign(b.onHeads)) return true;
      if (blocksContainCompleteCampaign(b.onTails)) return true;
    }
  }
  return false;
}

export function computeQuestProgress(
  maps: ScenarioMap[],
  enemiesCatalog: Enemy[],
  resolvedEventIds: string[],
  defeatedPlacementIds: string[],
  completedByTrigger: boolean
): {
  mainQuestsCompleted: number;
  mainQuestsTotal: number;
  sideQuestsCompleted: number;
  sideQuestsTotal: number;
} {
  let mainTotal = 0;
  let mainDone = 0;
  let sideTotal = 0;
  let sideDone = 0;

  for (const m of maps) {
    for (const p of m.placements) {
      if (p.kind !== 'event') continue;
      const isExplicitMain = p.questKind === 'main';
      const isExplicitSide = p.questKind === 'side';
      const hasCampaignEnd = blocksContainCompleteCampaign(p.onInteractBlocks);
      const label = `${p.eventTitle ?? ''} ${p.label ?? ''}`;
      const isMain =
        isExplicitMain || (!isExplicitSide && (hasCampaignEnd || /\b(main|boss|final|campaign|finale)\b/i.test(label)));
      const done = resolvedEventIds.includes(p.id);
      if (isMain) {
        mainTotal += 1;
        if (done) mainDone += 1;
      } else {
        sideTotal += 1;
        if (done) sideDone += 1;
      }
    }
  }

  if (mainTotal === 0) {
    for (const m of maps) {
      for (const p of m.placements) {
        if (p.kind !== 'enemy') continue;
        const ids = p.enemyIds && p.enemyIds.length > 0 ? p.enemyIds : p.refId ? [p.refId] : [];
        const hasBoss = ids.some((eid) => enemiesCatalog.find((e) => e.id === eid)?.tier === 'boss');
        if (hasBoss) {
          mainTotal += 1;
          if (defeatedPlacementIds.includes(p.id)) mainDone += 1;
        }
      }
    }
  }

  if (mainTotal === 0 && completedByTrigger) {
    mainTotal = 1;
    mainDone = 1;
  } else if (completedByTrigger && mainDone === 0 && mainTotal > 0) {
    mainDone = Math.max(1, mainDone);
  }

  return {
    mainQuestsCompleted: Math.min(mainTotal, mainDone),
    mainQuestsTotal: mainTotal,
    sideQuestsCompleted: Math.min(sideTotal, sideDone),
    sideQuestsTotal: sideTotal,
  };
}

export function computeCampaignRank(
  telemetry: RunTelemetry,
  heroes: CombatantState[]
): { rank: CampaignRank; score: number; breakdown: CampaignRankBreakdown } {
  // 1. Quest completion (0-35)
  let questScore = 30;
  if (telemetry.mainQuestsTotal > 0 && telemetry.sideQuestsTotal > 0) {
    const mainRatio = Math.min(1, telemetry.mainQuestsCompleted / telemetry.mainQuestsTotal);
    const sideRatio = Math.min(1, telemetry.sideQuestsCompleted / telemetry.sideQuestsTotal);
    questScore = Math.round(mainRatio * 25 + sideRatio * 10);
  } else if (telemetry.mainQuestsTotal > 0) {
    const mainRatio = Math.min(1, telemetry.mainQuestsCompleted / telemetry.mainQuestsTotal);
    questScore = Math.round(mainRatio * 35);
  } else if (telemetry.sideQuestsTotal > 0) {
    const sideRatio = Math.min(1, telemetry.sideQuestsCompleted / telemetry.sideQuestsTotal);
    questScore = Math.round(20 + sideRatio * 15);
  }

  // 2. Ambush-to-Danger ratio (0-25)
  const totalInitiations = telemetry.ambushCount + telemetry.dangerCount;
  let ambushScore = 18;
  if (totalInitiations > 0) {
    const ratio = telemetry.ambushCount / totalInitiations;
    ambushScore = Math.min(
      25,
      Math.round(ratio * 25) + (telemetry.dangerCount === 0 && telemetry.ambushCount > 0 ? 2 : 0)
    );
  }

  // 3. Survival & Mitigation (0-25)
  const heroCount = Math.max(1, heroes.length);
  const livingHeroes = heroes.filter((h) => h.currentHp > 0).length;
  const survivalPart = Math.round((livingHeroes / heroCount) * 15);
  const totalIncoming = telemetry.damageMitigated + telemetry.damageTaken;
  const mitigationPart =
    totalIncoming === 0
      ? 10
      : Math.min(10, Math.round((telemetry.damageMitigated / totalIncoming) * 10) + (telemetry.damageMitigated > 0 ? 2 : 0));
  const survivalScore = Math.min(25, survivalPart + mitigationPart);

  // 4. Clear Time (0-15)
  const sec = Math.max(0, telemetry.elapsedSeconds);
  const timeScore = sec <= 600 ? 15 : sec <= 1200 ? 12 : sec <= 2100 ? 9 : 6;

  const score = Math.max(0, Math.min(100, questScore + ambushScore + survivalScore + timeScore));
  const rank: CampaignRank =
    score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 50 ? 'B' : 'C';

  return {
    rank,
    score,
    breakdown: {
      questScore,
      ambushScore,
      survivalScore,
      timeScore,
    },
  };
}

export function assignPartyMvpTags(
  members: PartyMemberResult[],
  hadCombatActivity: boolean
): PartyMemberResult[] {
  if (members.length === 0) return [];
  const next = members.map((m) => ({ ...m, mvpTags: [] as string[] }));

  // Heavy Hitter: highest damageDealt >= 1
  const maxDmg = Math.max(...next.map((m) => m.damageDealt));
  if (maxDmg >= 1) {
    const winner = next.find((m) => m.damageDealt === maxDmg);
    winner?.mvpTags.push('Heavy Hitter');
  }

  // Vanguard Wall: highest damageMitigated >= 1
  const maxGuard = Math.max(...next.map((m) => m.damageMitigated));
  if (maxGuard >= 1) {
    const winner = next.find((m) => m.damageMitigated === maxGuard);
    winner?.mvpTags.push('Vanguard Wall');
  }

  // Apex Ambusher: highest ambushesTriggered >= 1
  const maxAmbush = Math.max(...next.map((m) => m.ambushesTriggered));
  if (maxAmbush >= 1) {
    const winner = next.find((m) => m.ambushesTriggered === maxAmbush);
    winner?.mvpTags.push('Apex Ambusher');
  }

  // Coin Master: highest Heads% with at least 1 Heads
  const coinQualified = next.filter((m) => m.coinFlipsTotal >= 1 && m.coinFlipsHeads >= 1);
  if (coinQualified.length > 0) {
    coinQualified.sort((a, b) => {
      const rateDiff = b.coinFlipsHeads / b.coinFlipsTotal - a.coinFlipsHeads / a.coinFlipsTotal;
      return rateDiff !== 0 ? rateDiff : b.coinFlipsHeads - a.coinFlipsHeads;
    });
    coinQualified[0].mvpTags.push('Coin Master');
  }

  // Unbreakable: survived with 0 damage taken after combat
  if (hadCombatActivity) {
    for (const m of next) {
      if (m.survived && m.damageTaken === 0 && !m.mvpTags.includes('Unbreakable')) {
        m.mvpTags.push('Unbreakable');
        break;
      }
    }
  }

  return next;
}

export function buildCampaignResultsPayload(params: {
  scenario: Scenario;
  maps: ScenarioMap[];
  enemiesCatalog: Enemy[];
  heroes: CombatantState[];
  telemetry: RunTelemetry;
  resolvedEventIds: string[];
  defeatedPlacementIds: string[];
  openedChestIds: string[];
  lobbyState?: LobbyState | null;
  isMultiplayer: boolean;
  trigger?: CampaignCompletionTrigger;
  completedAt?: string;
}): CampaignResultsPayload {
  const {
    scenario,
    maps,
    enemiesCatalog,
    heroes,
    telemetry,
    resolvedEventIds,
    defeatedPlacementIds,
    openedChestIds,
    lobbyState,
    isMultiplayer,
    trigger,
    completedAt = new Date().toISOString(),
  } = params;

  const finalTelemetry = cloneRunTelemetry(telemetry);
  finalTelemetry.chestsOpened = Math.max(finalTelemetry.chestsOpened, openedChestIds.length);
  recordPeakSp(finalTelemetry, heroes);

  const quests = computeQuestProgress(
    maps,
    enemiesCatalog,
    resolvedEventIds,
    defeatedPlacementIds,
    Boolean(trigger)
  );
  finalTelemetry.mainQuestsCompleted = quests.mainQuestsCompleted;
  finalTelemetry.mainQuestsTotal = quests.mainQuestsTotal;
  finalTelemetry.sideQuestsCompleted = quests.sideQuestsCompleted;
  finalTelemetry.sideQuestsTotal = quests.sideQuestsTotal;

  const { rank, score, breakdown } = computeCampaignRank(finalTelemetry, heroes);

  const playerByController = new Map<string, string>();
  if (lobbyState?.players) {
    for (const p of lobbyState.players) {
      playerByController.set(p.controllerId, p.displayName);
    }
  }

  const rawParty: PartyMemberResult[] = heroes
    .filter((h) => h.kind === 'character')
    .map((h) => {
      const ht = ensureHeroTelemetry(finalTelemetry, h);
      const ctrlId = h.controllerId ?? 'local';
      const playerName =
        playerByController.get(ctrlId) ?? (isMultiplayer ? ctrlId : 'Solo Player');
      return {
        heroInstanceId: h.instanceId,
        sourceId: h.sourceId,
        heroName: h.name,
        controllerId: ctrlId,
        playerName,
        finalLevel: h.level ?? ht.finalLevel ?? 1,
        survived: h.currentHp > 0,
        damageDealt: ht.damageDealt,
        damageTaken: ht.damageTaken,
        damageMitigated: ht.damageMitigated,
        ambushesTriggered: ht.ambushesTriggered,
        coinFlipsTotal: ht.coinFlipsTotal,
        coinFlipsHeads: ht.coinFlipsHeads,
        mvpTags: [],
      };
    });

  const hadCombatActivity =
    finalTelemetry.combatTurns > 0 ||
    finalTelemetry.enemiesDefeated > 0 ||
    finalTelemetry.minibossesDefeated > 0 ||
    finalTelemetry.bossesDefeated > 0;

  const partyBreakdown = assignPartyMvpTags(rawParty, hadCombatActivity);

  return {
    completedAt,
    scenarioId: scenario.meta.id,
    scenarioName: scenario.meta.name,
    title: trigger?.title?.trim() || 'Campaign Complete!',
    epilogue:
      trigger?.epilogue?.trim() ||
      `The party conquered ${scenario.meta.name} and etched their legend into chronicle.`,
    victorySoundId: trigger?.victorySoundId || 'sfx_victory',
    isMultiplayer,
    telemetry: finalTelemetry,
    rank,
    rankScore: score,
    rankBreakdown: breakdown,
    partyBreakdown,
  };
}

export function formatDiscordRunSummary(results: CampaignResultsPayload): string {
  const t = results.telemetry;
  const maxHeroLevel = results.partyBreakdown.reduce((m, p) => Math.max(m, p.finalLevel), 1);
  const headsPct =
    t.coinFlipsTotal > 0 ? Math.round((t.coinFlipsHeads / t.coinFlipsTotal) * 100) : 0;

  const lines: string[] = [
    `🏆 **${results.scenarioName} — ${results.title}**`,
    `**Rank ${results.rank}** (${results.rankScore}/100) • ⏱️ ${formatRunDuration(t.elapsedSeconds)} • ⚔️ ${t.combatTurns} Turns • ⭐ Max Lv.${maxHeroLevel}`,
    '',
    `> ${results.epilogue}`,
    '',
    '**Progression & Exploration**',
    `• Quests: Main ${t.mainQuestsCompleted}/${t.mainQuestsTotal} | Side ${t.sideQuestsCompleted}/${t.sideQuestsTotal}`,
    `• Discovery: ${t.chestsOpened} Chests Opened | ${t.scrollsDiscovered} Skill Scrolls`,
    `• Defeated: ${t.enemiesDefeated} Enemies | ${t.minibossesDefeated} Elites | ${t.bossesDefeated} Bosses`,
    '',
    '**Combat & Tactics**',
    `• Damage: ${t.damageDealt} Dealt | ${t.damageTaken} Taken | ${t.damageMitigated} Blocked (Guard)`,
    `• Momentum: ${t.ambushCount} Ambushes (+SP) vs ${t.dangerCount} Dangers (-SP) | Peak SP: ${t.peakSp}`,
    `• Coin Flips: ${t.coinFlipsHeads}/${t.coinFlipsTotal} Heads (${headsPct}%)`,
  ];

  if (results.partyBreakdown.length > 0) {
    lines.push('', '**Party Breakdown**');
    for (const m of results.partyBreakdown) {
      const mHeads =
        m.coinFlipsTotal > 0 ? `${Math.round((m.coinFlipsHeads / m.coinFlipsTotal) * 100)}%` : 'N/A';
      const mvps = m.mvpTags.length > 0 ? ` [${m.mvpTags.join(', ')}]` : '';
      lines.push(
        `• **${m.heroName}** (${m.playerName}, Lv.${m.finalLevel}) — DMG ${m.damageDealt} | Guarded ${m.damageMitigated} | Ambushes ${m.ambushesTriggered} | Heads ${mHeads}${mvps}`
      );
    }
  }

  return lines.join('\n');
}
