import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Coins,
  Compass,
  Copy,
  Crown,
  Flame,
  Home,
  RotateCcw,
  Shield,
  Skull,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import type { CampaignRank, CampaignResultsPayload, ParticleEmitterConfig } from '../types/scenario';
import { PARTICLE_PRESETS, ParticleSystem } from '../engine/particleEngine';
import { formatDiscordRunSummary, formatRunDuration } from '../engine/campaignTelemetry';

interface CampaignResultsModalProps {
  results: CampaignResultsPayload;
  isMultiplayer: boolean;
  onReturnToLobby: () => void;
  onExitToMainMenu: () => void;
  onContinueExploring?: () => void;
}

const RANK_STYLE: Record<
  CampaignRank,
  {
    color: string;
    bg: string;
    border: string;
    label: string;
  }
> = {
  S: {
    color: '#fef08a',
    bg: 'linear-gradient(135deg, #facc15 0%, #f59e0b 55%, #ea580c 100%)',
    border: 'rgba(253, 224, 71, 0.9)',
    label: 'LEGENDARY CLEAR',
  },
  A: {
    color: '#67e8f9',
    bg: 'linear-gradient(135deg, #22d3ee 0%, #0284c7 100%)',
    border: 'rgba(103, 232, 249, 0.85)',
    label: 'HEROIC CLEAR',
  },
  B: {
    color: '#6ee7b7',
    bg: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
    border: 'rgba(110, 231, 183, 0.85)',
    label: 'SOLID CLEAR',
  },
  C: {
    color: '#cbd5e1',
    bg: 'linear-gradient(135deg, #94a3b8 0%, #475569 100%)',
    border: 'rgba(148, 163, 184, 0.85)',
    label: 'SURVIVED',
  },
};

const CELEBRATION_BURST_CFG: ParticleEmitterConfig = {
  ...PARTICLE_PRESETS[2],
  id: 'campaign_celebration_burst',
  name: 'Celebration Burst',
  loop: false,
  burstCount: 36,
  angle: -90,
  spread: 360,
  speedStart: 220,
  speedEnd: 24,
  gravityY: 160,
  sizeStart: 10,
  sizeEnd: 2,
  colorStart: '#fde047',
  colorEnd: '#38bdf8',
  alphaStart: 0.95,
  alphaEnd: 0,
};

export const CampaignResultsModal: React.FC<CampaignResultsModalProps> = ({
  results,
  isMultiplayer,
  onReturnToLobby,
  onExitToMainMenu,
  onContinueExploring,
}) => {
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const t = results.telemetry;
  const maxHeroLevel = results.partyBreakdown.reduce((m, p) => Math.max(m, p.finalLevel), 1);
  const headsPct =
    t.coinFlipsTotal > 0 ? Math.round((t.coinFlipsHeads / t.coinFlipsTotal) * 100) : 0;
  const totalTotalEnemies = t.enemiesDefeated + t.minibossesDefeated + t.bossesDefeated;
  const rankMeta = RANK_STYLE[results.rank];

  // Subtle celebratory particle bursts via ParticleSystem
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sys = new ParticleSystem(320);
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const w = canvas.width || 800;
    const h = canvas.height || 600;
    sys.spawnBurst(CELEBRATION_BURST_CFG, w * 0.28, h * 0.28, 0, 1.1);
    sys.spawnBurst(CELEBRATION_BURST_CFG, w * 0.72, h * 0.28, 0, 1.1);
    const burstTimerId = window.setTimeout(() => {
      sys.spawnBurst(
        { ...CELEBRATION_BURST_CFG, colorStart: '#a855f7', colorEnd: '#facc15', burstCount: 28 },
        (canvas.width || 800) * 0.5,
        (canvas.height || 600) * 0.18,
        0,
        1
      );
    }, 240);

    let last = performance.now();
    let raf = 0;
    const intervalId = window.setInterval(() => {
      const cw = canvas.width || 800;
      const ch = canvas.height || 600;
      sys.spawnBurst(
        { ...CELEBRATION_BURST_CFG, burstCount: 14, speedStart: 130, alphaStart: 0.75 },
        cw * (0.2 + Math.random() * 0.6),
        ch * (0.15 + Math.random() * 0.25),
        0,
        0.85
      );
    }, 2600);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      sys.update(dt);
      sys.render(ctx);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(burstTimerId);
      window.clearInterval(intervalId);
      window.removeEventListener('resize', resize);
      sys.clearAll();
    };
  }, [results.completedAt]);

  const handleCopySummary = async () => {
    const md = formatDiscordRunSummary(results);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(md);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = md;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore fallback copy failure
      }
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(5, 8, 15, 0.88)',
        backdropFilter: 'blur(7px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      {/* Celebratory Canvas 2D Particle Overlay */}
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 91,
        }}
      />

      <div
        className="victory-card-slam"
        style={{
          position: 'relative',
          zIndex: 92,
          width: 'min(920px, 100%)',
          maxHeight: 'calc(100dvh - 16px)',
          display: 'flex',
          flexDirection: 'column',
          background: 'linear-gradient(160deg, rgba(16, 22, 36, 0.99) 0%, rgba(9, 13, 22, 0.99) 100%)',
          border: `2px solid ${rankMeta.border}`,
          borderRadius: 14,
          boxShadow: '0 24px 64px rgba(0,0,0,0.85)',
          overflow: 'hidden',
        }}
      >
        {/* Top Banner + Animated Rank Badge */}
        <div
          style={{
            padding: '14px 20px',
            background: 'linear-gradient(110deg, rgba(250, 204, 21, 0.18) 0%, rgba(56, 189, 248, 0.14) 55%, rgba(168, 85, 247, 0.16) 100%)',
            borderBottom: '1px solid rgba(148, 163, 184, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 260px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
              <span className="badge badge-gold">
                <Trophy size={12} /> {results.scenarioName}
              </span>
              {isMultiplayer && (
                <span className="badge badge-cyan">
                  <Users size={12} /> Multiplayer Run
                </span>
              )}
              <span className="badge" style={{ fontSize: '0.68rem' }}>
                {rankMeta.label}
              </span>
            </div>
            <h2
              style={{
                margin: 0,
                fontSize: 'clamp(1.2rem, 3vw, 1.7rem)',
                fontWeight: 900,
                color: '#f8fafc',
                letterSpacing: '0.03em',
              }}
            >
              {results.title}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ textAlign: 'right', fontSize: '0.74rem', color: '#cbd5e1' }}>
              <div style={{ fontWeight: 800, color: '#fde047', fontSize: '0.9rem' }}>
                Score {results.rankScore}/100
              </div>
              <div>
                Q:{results.rankBreakdown.questScore} • A:{results.rankBreakdown.ambushScore} • S:
                {results.rankBreakdown.survivalScore} • T:{results.rankBreakdown.timeScore}
              </div>
            </div>
            <div
              className="rank-badge-slam"
              style={{
                width: 62,
                height: 62,
                borderRadius: 12,
                background: rankMeta.bg,
                border: `2px solid ${rankMeta.border}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0f172a',
                fontWeight: 950,
                lineHeight: 1,
                flexShrink: 0,
              }}
              title={`Final Run Rank: ${results.rank} (${results.rankScore}/100)`}
            >
              <span style={{ fontSize: '0.58rem', letterSpacing: '0.1em', opacity: 0.85 }}>RANK</span>
              <span style={{ fontSize: '2.1rem' }}>{results.rank}</span>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div style={{ padding: '14px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
          {/* Epilogue Quote */}
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 8,
              background: 'rgba(255, 255, 255, 0.04)',
              borderLeft: '3px solid var(--gold)',
              color: '#e2e8f0',
              fontSize: '0.88rem',
              lineHeight: 1.45,
            }}
          >
            {results.epilogue}
          </div>

          {/* 3 Categorized Stat Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(235px, 1fr))', gap: 10 }}>
            {/* Time & Progression */}
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'rgba(30, 41, 59, 0.55)',
                border: '1px solid rgba(56, 189, 248, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: '#67e8f9', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                <Clock size={14} /> Time &amp; Progression
              </div>
              <StatRow label="Run Elapsed Time" value={formatRunDuration(t.elapsedSeconds)} accent="#fde047" />
              <StatRow label="Combat Turns Taken" value={String(t.combatTurns)} />
              <StatRow label="Peak Party Level" value={`Lv.${maxHeroLevel}`} accent="#4ade80" />
              <StatRow
                label="Main Quests"
                value={t.mainQuestsTotal > 0 ? `${t.mainQuestsCompleted} / ${t.mainQuestsTotal}` : 'Complete'}
                accent="#67e8f9"
              />
              <StatRow
                label="Side Quests"
                value={t.sideQuestsTotal > 0 ? `${t.sideQuestsCompleted} / ${t.sideQuestsTotal}` : '0 / 0'}
              />
              <StatRow label="Chests & Skill Scrolls" value={`${t.chestsOpened} Chests • ${t.scrollsDiscovered} Scrolls`} />
            </div>

            {/* Combat & Guard Breakdown */}
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'rgba(30, 41, 59, 0.55)',
                border: '1px solid rgba(251, 146, 60, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: '#fdba74', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                <Swords size={14} /> Combat &amp; Guard
              </div>
              <StatRow label="Total Damage Dealt" value={String(t.damageDealt)} accent="#fb923c" />
              <StatRow label="Total Damage Taken" value={String(t.damageTaken)} accent="#f87171" />
              <StatRow
                label="Guarded / Shield Blocked"
                value={String(t.damageMitigated)}
                accent="#38bdf8"
                icon={<Shield size={12} color="#38bdf8" />}
              />
              <StatRow label="Enemies Defeated" value={String(totalTotalEnemies)} icon={<Skull size={12} color="#cbd5e1" />} />
              <StatRow label="Minibosses (Elites)" value={String(t.minibossesDefeated)} />
              <StatRow label="Main Bosses Slain" value={String(t.bossesDefeated)} accent="#fde047" />
            </div>

            {/* Momentum, Sanity & Luck */}
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'rgba(30, 41, 59, 0.55)',
                border: '1px solid rgba(192, 132, 252, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: '#d8b4fe', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                <Flame size={14} /> Ambush &amp; Fate Metrics
              </div>
              <StatRow label="Hero Ambushes (+SP)" value={String(t.ambushCount)} accent="#4ade80" />
              <StatRow label="Monster Dangers (-SP)" value={String(t.dangerCount)} accent="#f87171" />
              <StatRow label="Peak Sanity (SP)" value={String(t.peakSp)} accent="#fde047" />
              <StatRow
                label="Coin-Flip Heads Rate"
                value={t.coinFlipsTotal > 0 ? `${headsPct}% (${t.coinFlipsHeads}/${t.coinFlipsTotal})` : 'No Flips'}
                accent="#fbbf24"
                icon={<Coins size={12} color="#fbbf24" />}
              />
              <StatRow
                label="Ambush Ratio"
                value={
                  t.ambushCount + t.dangerCount > 0
                    ? `${Math.round((t.ambushCount / (t.ambushCount + t.dangerCount)) * 100)}%`
                    : 'N/A'
                }
              />
              <StatRow label="Survival Rate" value={`${results.partyBreakdown.filter((p) => p.survived).length}/${Math.max(1, results.partyBreakdown.length)} Alive`} accent="#6ee7b7" />
            </div>
          </div>

          {/* Party Breakdown & MVP Tags */}
          {results.partyBreakdown.length > 0 && (
            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid rgba(250, 204, 21, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: '#fde047', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                <Crown size={14} /> {isMultiplayer ? 'Multiplayer Party Breakdown & MVPs' : 'Party Contributions & MVPs'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                {results.partyBreakdown.map((m) => {
                  const mHeads =
                    m.coinFlipsTotal > 0
                      ? `${Math.round((m.coinFlipsHeads / m.coinFlipsTotal) * 100)}%`
                      : '—';
                  return (
                    <div
                      key={m.heroInstanceId}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 8,
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: m.mvpTags.length > 0 ? '1px solid rgba(250, 204, 21, 0.4)' : '1px solid rgba(148, 163, 184, 0.18)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#f8fafc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {m.heroName}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                            {m.playerName} • Lv.{m.finalLevel} {!m.survived && '• Fallen'}
                          </div>
                        </div>
                        <span className={`badge ${m.survived ? 'badge-emerald' : 'badge-crimson'}`} style={{ fontSize: '0.65rem' }}>
                          {m.survived ? 'Cleared' : 'KO'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: '0.74rem', color: '#cbd5e1' }}>
                        <span>DMG: <strong style={{ color: '#fb923c' }}>{m.damageDealt}</strong></span>
                        <span>Guard: <strong style={{ color: '#38bdf8' }}>{m.damageMitigated}</strong></span>
                        <span>Ambush: <strong style={{ color: '#4ade80' }}>{m.ambushesTriggered}</strong></span>
                        <span>Heads: <strong>{mHeads}</strong></span>
                      </div>

                      {m.mvpTags.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
                          {m.mvpTags.map((tag) => (
                            <span
                              key={tag}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                background: 'linear-gradient(90deg, rgba(250, 204, 21, 0.2), rgba(245, 158, 11, 0.2))',
                                border: '1px solid rgba(250, 204, 21, 0.55)',
                                color: '#fde047',
                                fontWeight: 800,
                                fontSize: '0.66rem',
                                padding: '1px 6px',
                                borderRadius: 999,
                              }}
                            >
                              <Award size={10} /> {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div
          style={{
            padding: '12px 18px',
            borderTop: '1px solid rgba(148, 163, 184, 0.22)',
            background: 'rgba(10, 14, 24, 0.96)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void handleCopySummary()}
            style={{ borderColor: copied ? 'rgba(52, 211, 153, 0.7)' : undefined }}
          >
            {copied ? <Check size={14} color="#4ade80" /> : <Copy size={14} />}
            {copied ? 'Copied Summary!' : 'Copy Run Summary (Discord)'}
          </button>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginLeft: 'auto' }}>
            {onContinueExploring && (
              <button type="button" className="btn btn-sm" onClick={onContinueExploring}>
                <Compass size={14} /> Free Roam
              </button>
            )}
            <button type="button" className="btn btn-sm btn-primary" onClick={onReturnToLobby}>
              <RotateCcw size={14} /> {isMultiplayer ? 'Return to Lobby' : 'Play Again'}
            </button>
            <button type="button" className="btn btn-sm" onClick={onExitToMainMenu}>
              <Home size={14} /> Exit to Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatRow: React.FC<{
  label: string;
  value: string;
  accent?: string;
  icon?: React.ReactNode;
}> = ({ label, value, accent, icon }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
    <span style={{ color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {icon}
      {label}
    </span>
    <span style={{ fontWeight: 800, color: accent ?? '#f1f5f9' }}>{value}</span>
  </div>
);
