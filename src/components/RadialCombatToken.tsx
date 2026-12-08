import React from 'react';
import type { CombatantState, VariableState } from '../types/scenario';
import { computeRadialDashOffset, describeSvgArc, getSpDynamicColor } from '../engine/combatHud';

interface RadialCombatTokenProps {
  combatant: CombatantState;
  side: 'hero' | 'monster';
  compact: boolean;
  isTurn: boolean;
  isTarget: boolean;
  isPickable: boolean;
  isAiTarget: boolean;
  isAiTargetActive: boolean;
  isHit: boolean;
  hudVisible: boolean;
  hudInteractive: boolean;
  hovered: boolean;
  dimmed: boolean;
  floatingPopups: Array<{ id: string | number; text: string; color: string }>;
  varBadges?: React.ReactNode;
  hasActiveVars?: boolean;
}

export const RadialCombatToken: React.FC<RadialCombatTokenProps> = ({
  combatant,
  side,
  compact,
  isTurn,
  isTarget,
  isPickable,
  isAiTarget,
  isAiTargetActive,
  isHit,
  hudVisible,
  hudInteractive,
  hovered,
  dimmed,
  floatingPopups,
  varBadges,
  hasActiveVars = false,
}) => {
  const isHero = side === 'hero';
  const tokenSize = compact ? 48 : 74;
  const svgSize = compact ? 96 : 140;
  const cx = svgSize / 2;
  const cy = svgSize / 2;
  const hpRadius = tokenSize / 2 + (compact ? 6 : 8);
  const hpCircumference = 2 * Math.PI * hpRadius;
  const hpOffset = computeRadialDashOffset(combatant.currentHp, combatant.maxHp, hpCircumference);

  const spMax = combatant.maxSp ?? 100;
  const spCur = combatant.currentSp ?? spMax;
  const spColor = getSpDynamicColor(spCur, spMax);

  const manaMax = isHero ? combatant.maxMana ?? 50 : combatant.maxMana ?? 0;
  const manaCur = combatant.currentMana ?? manaMax;
  const showMana = manaMax > 0;

  const manaRadius = hpRadius + (compact ? 7 : 10);
  const manaArcSpanDeg = 64;
  const manaArcLen = (manaArcSpanDeg / 360) * 2 * Math.PI * manaRadius;
  const manaOffset = computeRadialDashOffset(manaCur, manaMax, manaArcLen);

  // Hero: top-left outer arc (bottom 192° -> CW up to top 256° so stroke-dashoffset drains top-to-bottom)
  // Monster: top-right outer arc (bottom 348° -> CCW up to top 284° so stroke-dashoffset drains top-to-bottom)
  const manaArcPath = isHero
    ? describeSvgArc(cx, cy, manaRadius, 192, 256, 1)
    : describeSvgArc(cx, cy, manaRadius, 348, 284, 0);

  // Outer textPath always runs left-to-right so curved Mana digits read upright
  const manaTextRadius = manaRadius + (compact ? 9 : 12);
  const manaTextPath = isHero
    ? describeSvgArc(cx, cy, manaTextRadius, 192, 256, 1)
    : describeSvgArc(cx, cy, manaTextRadius, 284, 348, 1);

  const textPathId = `mn-arc-${combatant.instanceId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const tokenBoxShadow = isPickable
    ? isHero
      ? '0 0 0 4px #10b981, 0 0 18px rgba(16, 185, 129, 0.85)'
      : '0 0 0 5px #facc15, 0 0 24px rgba(250, 204, 21, 0.85)'
    : isAiTargetActive
    ? isHero
      ? '0 0 0 5px #ef4444, 0 0 24px rgba(239, 68, 68, 0.85)'
      : '0 0 0 5px #10b981, 0 0 24px rgba(16, 185, 129, 0.85)'
    : isTurn
    ? isHero
      ? '0 0 0 3px #facc15, 0 0 22px rgba(250, 204, 21, 0.7)'
      : '0 0 0 3px #a855f7, 0 0 22px rgba(168, 85, 247, 0.7)'
    : isTarget && combatant.currentHp > 0
    ? isHero
      ? '0 0 0 3px #34d399, 0 0 14px rgba(52, 211, 153, 0.65)'
      : '0 0 0 3px #facc15, 0 0 16px rgba(250, 204, 21, 0.65)'
    : isAiTarget
    ? '0 0 0 3px #ef4444, 0 0 16px rgba(239, 68, 68, 0.75)'
    : isHit
    ? isHero
      ? '0 0 22px #ef4444'
      : '0 0 24px #ffffff'
    : '0 6px 18px rgba(0,0,0,0.55)';

  const showHoverCard = hovered && hudInteractive && combatant.currentHp > 0;

  return (
    <div
      style={{
        position: 'relative',
        width: svgSize,
        height: svgSize,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: dimmed ? 0.28 : 1,
        transition: 'opacity 0.32s ease',
      }}
    >
      {/* Synchronized 0.4s Radial Stat HUD Pop-Out Layer */}
      <div
        className={`radial-hud-layer ${hudVisible ? 'visible' : ''}`}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 1,
        }}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          style={{ overflow: 'visible', display: 'block' }}
        >
          <defs>
            <path id={textPathId} d={manaTextPath} fill="none" />
          </defs>

          {/* HP Track */}
          <circle
            cx={cx}
            cy={cy}
            r={hpRadius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.22)"
            strokeWidth={compact ? 4 : 5.5}
          />
          {/* HP Stroke Ring (12 o'clock origin, clockwise drain) */}
          <circle
            cx={cx}
            cy={cy}
            r={hpRadius}
            fill="none"
            stroke={isHero ? '#22c55e' : '#ef4444'}
            strokeWidth={compact ? 4 : 5.5}
            strokeLinecap="round"
            strokeDasharray={hpCircumference}
            strokeDashoffset={hpOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            style={{
              transition: 'stroke-dashoffset 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
              filter: isHero
                ? 'drop-shadow(0 0 4px rgba(34, 197, 94, 0.6))'
                : 'drop-shadow(0 0 4px rgba(239, 68, 68, 0.65))',
            }}
          />

          {/* Curved Mana (MN) Arc + Curved Current Mana Number */}
          {showMana && (
            <>
              <path
                d={manaArcPath}
                fill="none"
                stroke="rgba(168, 85, 247, 0.22)"
                strokeWidth={compact ? 3.5 : 4.5}
                strokeLinecap="round"
              />
              <path
                d={manaArcPath}
                fill="none"
                stroke="#a855f7"
                strokeWidth={compact ? 3.5 : 4.5}
                strokeLinecap="round"
                strokeDasharray={manaArcLen}
                strokeDashoffset={manaOffset}
                style={{
                  transition: 'stroke-dashoffset 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
                  filter: 'drop-shadow(0 0 4px rgba(168, 85, 247, 0.75))',
                }}
              />
              <text
                fill="#e9d5ff"
                fontSize={compact ? 9 : 11}
                fontWeight={800}
                style={{
                  textShadow: '0 1px 4px rgba(0, 0, 0, 0.95)',
                  userSelect: 'none',
                }}
              >
                <textPath href={`#${textPathId}`} startOffset="50%" textAnchor="middle">
                  {manaCur}
                </textPath>
              </text>
            </>
          )}
        </svg>

        {/* Current HP Number Only (Centered at Bottom of Ring) */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: compact ? 2 : 5,
            transform: 'translateX(-50%)',
            padding: compact ? '0px 5px' : '1px 7px',
            borderRadius: 999,
            background: 'rgba(9, 13, 20, 0.9)',
            border: `1px solid ${isHero ? 'rgba(34, 197, 94, 0.55)' : 'rgba(239, 68, 68, 0.55)'}`,
            color: isHero ? '#86efac' : '#fca5a5',
            fontSize: compact ? '0.64rem' : '0.76rem',
            fontWeight: 900,
            lineHeight: 1.2,
            letterSpacing: '0.02em',
            textShadow: '0 1px 3px rgba(0,0,0,0.9)',
            whiteSpace: 'nowrap',
          }}
        >
          {combatant.currentHp}
        </div>

        {/* SP Number Only (Bottom-Left for Hero / Bottom-Right for Monster) */}
        <div
          style={{
            position: 'absolute',
            bottom: compact ? 8 : 13,
            ...(isHero ? { left: compact ? 2 : 5 } : { right: compact ? 2 : 5 }),
            color: spColor,
            fontSize: compact ? '0.68rem' : '0.82rem',
            fontWeight: 900,
            lineHeight: 1,
            textShadow: '0 1px 5px rgba(0, 0, 0, 0.95)',
            transition: 'color 0.3s ease',
            userSelect: 'none',
          }}
          title={`SP ${spCur}/${spMax}`}
        >
          {spCur}
        </div>
      </div>

      {/* Circular Unit Token Portrait */}
      <div
        data-combatant-id={combatant.instanceId}
        style={{
          position: 'relative',
          zIndex: 2,
          width: tokenSize,
          height: tokenSize,
          borderRadius: '50%',
          background: isHero
            ? 'radial-gradient(circle, #38bdf8, #0284c7)'
            : 'radial-gradient(circle, #ef4444, #991b1b)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontWeight: 900,
          fontSize: compact ? '0.64rem' : '0.86rem',
          flexShrink: 0,
          boxShadow: tokenBoxShadow,
          border: isHero ? '2px solid #e0f2fe' : '2px solid #fecaca',
        }}
      >
        {combatant.name.slice(0, compact ? 4 : 6)}
        {floatingPopups.map((p, pidx) => (
          <span
            key={p.id}
            style={{
              position: 'absolute',
              top: -20 - pidx * 16,
              left: '50%',
              transform: 'translateX(-50%)',
              color: p.color,
              fontWeight: 900,
              fontSize: compact ? '0.75rem' : '0.9rem',
              textShadow: '0 2px 6px rgba(0,0,0,0.9)',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            {p.text}
          </span>
        ))}
      </div>

      {/* PC Hover Preview Card (Slides Out Toward Screen Center) */}
      <div
        className={`radial-hover-card ${isHero ? 'from-hero' : 'from-monster'} ${showHoverCard ? 'visible' : ''}`}
        style={{
          position: 'absolute',
          top: '50%',
          ...(isHero ? { left: 'calc(100% + 10px)' } : { right: 'calc(100% + 10px)' }),
          zIndex: 32,
          minWidth: 215,
          maxWidth: 260,
          padding: '8px 11px',
          borderRadius: 10,
          background: 'rgba(13, 17, 23, 0.96)',
          border: `1px solid ${isHero ? 'rgba(56, 189, 248, 0.55)' : 'rgba(248, 113, 113, 0.55)'}`,
          boxShadow: '0 10px 26px rgba(0,0,0,0.75)',
          pointerEvents: 'none',
          textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <strong style={{ fontSize: '0.82rem', color: isHero ? '#7dd3fc' : '#fca5a5' }}>{combatant.name}</strong>
          <span className="badge badge-cyan" style={{ fontSize: '0.64rem' }}>
            AC {combatant.ac}
          </span>
        </div>
        <div style={{ fontSize: '0.72rem', color: '#e2e8f0', marginBottom: 5 }}>
          HP {combatant.currentHp}/{combatant.maxHp}
          {combatant.shield > 0 ? ` (+${combatant.shield})` : ''} • SP {spCur}/{spMax}
          {showMana ? ` • MN ${manaCur}/${manaMax}` : ''}
        </div>
        {combatant.buffs.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
            {combatant.buffs.map((b, i) => (
              <span key={i} className="badge badge-emerald" style={{ fontSize: '0.64rem' }}>
                {b.stat.toUpperCase()} {b.amount >= 0 ? `+${b.amount}` : b.amount} ({b.turnsRemaining}t)
              </span>
            ))}
          </div>
        )}
        {varBadges}
        {!hasActiveVars && combatant.buffs.length === 0 && (
          <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>Click to inspect skills</div>
        )}
      </div>
    </div>
  );
};

export type { VariableState };
