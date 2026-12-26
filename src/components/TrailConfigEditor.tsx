import React from 'react';
import { Wind } from 'lucide-react';
import type { ParticleBlendMode, ParticleShape, TrailConfig, TrailGhostMode, TrailStyle } from '../types/scenario';
import { cloneTrailPreset, DEFAULT_TRAIL_CONFIG, TRAIL_PRESETS } from '../engine/trailEngine';

interface TrailConfigEditorProps {
  value: TrailConfig | undefined;
  onChange: (next: TrailConfig | undefined) => void;
  label?: string;
  compact?: boolean;
}

const BREADCRUMB_SHAPES: Array<{ value: ParticleShape; label: string }> = [
  { value: 'soft_glow', label: 'Soft Glow' },
  { value: 'spark', label: 'Spark' },
  { value: 'dust_mote', label: 'Dust Mote' },
  { value: 'snowflake', label: 'Snowflake' },
  { value: 'leaf', label: 'Leaf' },
  { value: 'square', label: 'Square' },
];

export const TrailConfigEditor: React.FC<TrailConfigEditorProps> = ({
  value,
  onChange,
  label = 'Motion Trail',
  compact = false,
}) => {
  const trail: TrailConfig = value ?? DEFAULT_TRAIL_CONFIG;
  const enabled = Boolean(value?.enabled);

  const patch = (partial: Partial<TrailConfig>) => {
    onChange({
      ...trail,
      enabled: true,
      ...partial,
    });
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: compact ? 8 : 10,
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'rgba(15, 23, 42, 0.55)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              if (e.target.checked) {
                onChange({ ...trail, enabled: true });
              } else {
                onChange(undefined);
              }
            }}
          />
          <Wind size={13} color={enabled ? 'var(--cyan)' : 'var(--muted)'} />
          {label}
        </label>

        {enabled && (
          <select
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              onChange(cloneTrailPreset(e.target.value));
            }}
            style={{ fontSize: '0.72rem', maxWidth: 138 }}
            title="Apply a starter trail preset"
          >
            <option value="">Preset...</option>
            {TRAIL_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {enabled && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <label style={{ fontSize: '0.71rem', color: 'var(--muted)' }}>
              Style
              <select
                value={trail.style}
                onChange={(e) => patch({ style: e.target.value as TrailStyle })}
                style={{ width: '100%', fontSize: '0.74rem' }}
              >
                <option value="ribbon">Ribbon Streak</option>
                <option value="ghost">Ghost Afterimage</option>
                <option value="breadcrumb">Breadcrumbs</option>
              </select>
            </label>

            <label style={{ fontSize: '0.71rem', color: 'var(--muted)' }}>
              Blend
              <select
                value={trail.blendMode}
                onChange={(e) => patch({ blendMode: e.target.value as ParticleBlendMode })}
                style={{ width: '100%', fontSize: '0.74rem' }}
              >
                <option value="lighter">Additive (Glow)</option>
                <option value="source-over">Normal</option>
              </select>
            </label>
          </div>

          {trail.style === 'ghost' && (
            <label style={{ fontSize: '0.71rem', color: 'var(--muted)' }}>
              Ghost Color Mode
              <select
                value={trail.ghostMode ?? 'tinted'}
                onChange={(e) => patch({ ghostMode: e.target.value as TrailGhostMode })}
                style={{ width: '100%', fontSize: '0.74rem' }}
              >
                <option value="tinted">Tinted Silhouette (Anime Flash)</option>
                <option value="original">Original Color / Sprite Fade</option>
              </select>
            </label>
          )}

          {trail.style === 'breadcrumb' && (
            <label style={{ fontSize: '0.71rem', color: 'var(--muted)' }}>
              Breadcrumb Shape
              <select
                value={trail.breadcrumbShape ?? 'soft_glow'}
                onChange={(e) => patch({ breadcrumbShape: e.target.value as ParticleShape })}
                style={{ width: '100%', fontSize: '0.74rem' }}
              >
                {BREADCRUMB_SHAPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Min Spd
              <input
                type="number"
                min={0}
                max={500}
                step={2}
                value={trail.minSpeed}
                onChange={(e) => patch({ minSpeed: Math.max(0, Number(e.target.value) || 0) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Life(s)
              <input
                type="number"
                min={0.05}
                max={3}
                step={0.05}
                value={trail.lifetime}
                onChange={(e) => patch({ lifetime: Math.max(0.05, Number(e.target.value) || 0.3) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Length
              <input
                type="number"
                min={2}
                max={64}
                step={1}
                value={trail.maxPoints}
                onChange={(e) => patch({ maxPoints: Math.max(2, Math.min(64, Number(e.target.value) || 12)) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              {trail.style === 'ghost' ? 'Scale Start' : 'Width Start'}
              <input
                type="number"
                min={0.1}
                max={64}
                step={trail.style === 'ghost' ? 0.05 : 1}
                value={trail.widthStart}
                onChange={(e) => patch({ widthStart: Math.max(0.1, Number(e.target.value) || 1) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              {trail.style === 'ghost' ? 'Scale End' : 'Width End'}
              <input
                type="number"
                min={0}
                max={64}
                step={trail.style === 'ghost' ? 0.05 : 1}
                value={trail.widthEnd}
                onChange={(e) => patch({ widthEnd: Math.max(0, Number(e.target.value) || 0) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Opacity Start
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={trail.opacityStart}
                onChange={(e) => patch({ opacityStart: Math.max(0, Math.min(1, Number(e.target.value) || 0)) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Opacity End
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                value={trail.opacityEnd}
                onChange={(e) => patch({ opacityEnd: Math.max(0, Math.min(1, Number(e.target.value) || 0)) })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Color Start
              <input
                type="color"
                value={trail.colorStart}
                onChange={(e) => patch({ colorStart: e.target.value })}
                style={{ width: '100%', height: 24, padding: 1 }}
              />
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Color End
              <input
                type="color"
                value={trail.colorEnd}
                onChange={(e) => patch({ colorEnd: e.target.value })}
                style={{ width: '100%', height: 24, padding: 1 }}
              />
            </label>
          </div>
        </>
      )}
    </div>
  );
};
