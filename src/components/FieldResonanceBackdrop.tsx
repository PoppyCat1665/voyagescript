import React, { useMemo } from 'react';
import type { BuiltinFieldResonanceMode, ResolvedFieldResonancePreset } from '../types/scenario';
import { generateResonanceElements } from '../engine/fieldResonance';

type ActiveResonancePreset = Exclude<BuiltinFieldResonanceMode, 'legacy' | 'auto'>;

interface PresetPalette {
  gridColor: string;
  ringPrimary: string;
  ringSecondary: string;
  glowTint: string;
  accentA: string;
  accentB: string;
}

const PRESET_PALETTES: Record<ActiveResonancePreset, PresetPalette> = {
  dots: {
    gridColor: 'rgba(34, 211, 238, 0.11)',
    ringPrimary: 'rgba(34, 211, 238, 0.24)',
    ringSecondary: 'rgba(56, 189, 248, 0.14)',
    glowTint: 'rgba(34, 211, 238, 0.08)',
    accentA: '#22d3ee',
    accentB: '#38bdf8',
  },
  crosshairs: {
    gridColor: 'rgba(52, 211, 153, 0.11)',
    ringPrimary: 'rgba(52, 211, 153, 0.24)',
    ringSecondary: 'rgba(250, 204, 21, 0.18)',
    glowTint: 'rgba(52, 211, 153, 0.08)',
    accentA: '#34d399',
    accentB: '#facc15',
  },
  shards: {
    gridColor: 'rgba(52, 211, 153, 0.10)',
    ringPrimary: 'rgba(250, 204, 21, 0.22)',
    ringSecondary: 'rgba(52, 211, 153, 0.18)',
    glowTint: 'rgba(250, 204, 21, 0.07)',
    accentA: '#34d399',
    accentB: '#facc15',
  },
  wind: {
    gridColor: 'rgba(52, 211, 153, 0.10)',
    ringPrimary: 'rgba(52, 211, 153, 0.22)',
    ringSecondary: 'rgba(250, 204, 21, 0.16)',
    glowTint: 'rgba(52, 211, 153, 0.07)',
    accentA: '#34d399',
    accentB: '#fbbf24',
  },
  danger: {
    gridColor: 'rgba(239, 68, 68, 0.13)',
    ringPrimary: 'rgba(239, 68, 68, 0.28)',
    ringSecondary: 'rgba(248, 113, 113, 0.16)',
    glowTint: 'rgba(220, 38, 38, 0.10)',
    accentA: '#ef4444',
    accentB: '#f87171',
  },
};

/**
 * Purely decorative tactical floor grid & centered geometric ring motif.
 * Mounted inside the zoomable/pannable cameraLayerRef behind combat tokens.
 * Contains zero text, counters, or status readouts.
 */
export const FieldResonanceFloor: React.FC<{
  preset: ResolvedFieldResonancePreset;
}> = React.memo(({ preset }) => {
  if (preset === 'legacy' || typeof preset === 'object') return null;
  const palette = PRESET_PALETTES[preset];

  return (
    <div
      className="field-resonance-floor"
      aria-hidden="true"
      data-field-resonance-floor={preset}
      style={{
        position: 'absolute',
        inset: '-32%',
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden',
      }}
    >
      {/* Subtle radial ambient glow */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse 56% 52% at 50% 50%, ${palette.glowTint} 0%, transparent 72%)`,
        }}
      />

      {/* Radially masked tactical grid with slow diagonal drift */}
      <div
        className="field-resonance-grid-mask"
        style={{
          position: 'absolute',
          inset: 0,
          WebkitMaskImage:
            'radial-gradient(ellipse 62% 58% at 50% 50%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 88%)',
          maskImage:
            'radial-gradient(ellipse 62% 58% at 50% 50%, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 88%)',
        }}
      >
        <div
          className="field-resonance-grid-drift"
          style={{
            position: 'absolute',
            inset: '-56px',
            backgroundImage: `linear-gradient(to right, ${palette.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${palette.gridColor} 1px, transparent 1px)`,
            backgroundSize: '56px 56px',
          }}
        />
      </div>

      {/* Centered geometric ring motif (pure SVG geometry, no text) */}
      <svg
        viewBox="0 0 420 420"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 'min(54vw, 54vh, 440px)',
          height: 'min(54vw, 54vh, 440px)',
          transform: 'translate(-50%, -50%)',
          overflow: 'visible',
          opacity: 0.82,
        }}
      >
        <g className="field-resonance-ring-cw" style={{ transformOrigin: '210px 210px' }}>
          <circle
            cx="210"
            cy="210"
            r="176"
            fill="none"
            stroke={palette.ringPrimary}
            strokeWidth="1.2"
            strokeDasharray="10 14"
          />
          <line x1="210" y1="22" x2="210" y2="38" stroke={palette.ringPrimary} strokeWidth="1.5" />
          <line x1="210" y1="382" x2="210" y2="398" stroke={palette.ringPrimary} strokeWidth="1.5" />
          <line x1="22" y1="210" x2="38" y2="210" stroke={palette.ringPrimary} strokeWidth="1.5" />
          <line x1="382" y1="210" x2="398" y2="210" stroke={palette.ringPrimary} strokeWidth="1.5" />
        </g>
        <g className="field-resonance-ring-ccw" style={{ transformOrigin: '210px 210px' }}>
          <circle
            cx="210"
            cy="210"
            r="128"
            fill="none"
            stroke={palette.ringSecondary}
            strokeWidth="1.2"
            strokeDasharray="24 10 4 10"
          />
          <polygon
            points="210,126 294,210 210,294 126,210"
            fill="none"
            stroke={palette.ringSecondary}
            strokeWidth="1"
            opacity="0.7"
          />
        </g>
        <circle
          cx="210"
          cy="210"
          r="52"
          fill="none"
          stroke={palette.ringPrimary}
          strokeWidth="1"
          opacity="0.65"
        />
      </svg>
    </div>
  );
});

FieldResonanceFloor.displayName = 'FieldResonanceFloor';

/**
 * Full-screen 3D rotating cylinder perspective backdrop (perspective: 1650px).
 * Mounted behind arenaRef inside battleContainerRef for parallax depth without edge clipping.
 */
export const FieldResonanceCylinder: React.FC<{
  preset: ResolvedFieldResonancePreset;
  seed: string;
}> = React.memo(({ preset, seed }) => {
  const items = useMemo(() => {
    if (preset === 'legacy' || typeof preset === 'object') return [];
    return generateResonanceElements(preset, seed, preset === 'wind' ? 16 : 18);
  }, [preset, seed]);

  if (preset === 'legacy' || typeof preset === 'object') return null;
  const palette = PRESET_PALETTES[preset];

  return (
    <div
      className="field-resonance-cylinder-stage"
      aria-hidden="true"
      data-field-resonance-cylinder={preset}
    >
      {items.map((item) => {
        const color = item.variant === 0 ? palette.accentA : palette.accentB;
        const cssVars = {
          top: `${item.topPct}%`,
          '--fr-z': `${item.zOffsetPx}px`,
          '--fr-angle': `${item.angleDeg}deg`,
          '--fr-scale': item.scale,
          animationDuration: `${item.durationSec}s`,
          animationDelay: `${item.delaySec}s`,
        } as React.CSSProperties;

        return (
          <div key={item.id} className="field-resonance-cylinder-item" style={cssVars}>
            {preset === 'dots' && (
              <div
                className="field-resonance-dot"
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: `radial-gradient(circle, #e0f2fe 0%, ${color} 45%, transparent 78%)`,
                  boxShadow: `0 0 14px ${color}, 0 0 26px rgba(34, 211, 238, 0.45)`,
                  animationDelay: `${(item.id * 0.37) % 2.4}s`,
                }}
              />
            )}

            {preset === 'crosshairs' && (
              <svg
                width="44"
                height="44"
                viewBox="0 0 44 44"
                style={{ filter: `drop-shadow(0 0 8px ${color}66)` }}
              >
                <polygon
                  points="22,6 38,22 22,38 6,22"
                  fill="none"
                  stroke={color}
                  strokeWidth="1.6"
                />
                <line x1="22" y1="0" x2="22" y2="10" stroke={color} strokeWidth="1.4" />
                <line x1="22" y1="34" x2="22" y2="44" stroke={color} strokeWidth="1.4" />
                <line x1="0" y1="22" x2="10" y2="22" stroke={color} strokeWidth="1.4" />
                <line x1="34" y1="22" x2="44" y2="22" stroke={color} strokeWidth="1.4" />
              </svg>
            )}

            {preset === 'shards' && (
              <svg
                width="48"
                height="28"
                viewBox="0 0 48 28"
                style={{ filter: `drop-shadow(0 0 10px ${color}66)` }}
              >
                <polygon
                  points="2,16 18,3 46,11 28,25"
                  fill={`${color}26`}
                  stroke={color}
                  strokeWidth="1.5"
                />
                <line x1="18" y1="3" x2="28" y2="25" stroke={color} strokeWidth="0.9" opacity="0.55" />
              </svg>
            )}

            {preset === 'wind' && (
              <svg
                width="96"
                height="30"
                viewBox="0 0 96 30"
                style={{ filter: `drop-shadow(0 0 8px ${color}55)` }}
              >
                <path
                  d="M4 20 Q 34 6, 68 15 T 94 10"
                  fill="none"
                  stroke={color}
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.85"
                />
                <path
                  d="M14 25 Q 42 15, 76 22"
                  fill="none"
                  stroke={color}
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  opacity="0.5"
                />
              </svg>
            )}

            {preset === 'danger' && (
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '2.1rem',
                  fontWeight: 900,
                  fontStyle: 'italic',
                  lineHeight: 1,
                  color,
                  textShadow: `0 0 14px rgba(239, 68, 68, 0.8), 0 0 28px rgba(220, 38, 38, 0.5)`,
                  userSelect: 'none',
                }}
              >
                !
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
});

FieldResonanceCylinder.displayName = 'FieldResonanceCylinder';
