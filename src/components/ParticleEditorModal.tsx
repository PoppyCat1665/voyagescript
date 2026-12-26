import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Pause, Play, Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import type {
  MediaAsset,
  ParticleBlendMode,
  ParticleEmitterConfig,
  ParticleShape,
} from '../types/scenario';
import { createDefaultEmitter, PARTICLE_PRESETS, ParticleSystem } from '../engine/particleEngine';
import { TrailConfigEditor } from './TrailConfigEditor';

interface ParticleEditorModalProps {
  particles: Record<string, ParticleEmitterConfig>;
  mediaPool?: MediaAsset[];
  initialEmitterId?: string;
  inline?: boolean;
  onSaveEmitter: (config: ParticleEmitterConfig) => void;
  onDeleteEmitter: (emitterId: string) => void;
  onClose?: () => void;
}

type EditorTab = 'motion' | 'visuals' | 'color';

const SHAPE_OPTIONS: Array<{ value: ParticleShape; label: string }> = [
  { value: 'soft_glow', label: 'Soft Glow' },
  { value: 'spark', label: 'Spark' },
  { value: 'square', label: 'Square' },
  { value: 'ring', label: 'Ring' },
  { value: 'smoke_puff', label: 'Smoke Puff' },
  { value: 'custom_sprite', label: 'Custom Sprite' },
];

export const ParticleEditorModal: React.FC<ParticleEditorModalProps> = ({
  particles,
  mediaPool = [],
  initialEmitterId,
  inline = false,
  onSaveEmitter,
  onDeleteEmitter,
  onClose,
}) => {
  const savedList = useMemo(() => Object.values(particles), [particles]);
  const [draft, setDraft] = useState<ParticleEmitterConfig>(() => {
    if (initialEmitterId && particles[initialEmitterId]) {
      return { ...particles[initialEmitterId] };
    }
    if (savedList.length > 0) {
      return { ...savedList[0] };
    }
    return { ...PARTICLE_PRESETS[0], id: 'emit_torch', name: 'Torch Fire' };
  });
  const [tab, setTab] = useState<EditorTab>('motion');
  const [playing, setPlaying] = useState(true);
  const [previewPos, setPreviewPos] = useState<{ x: number; y: number }>({ x: 154, y: 110 });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const systemRef = useRef<ParticleSystem | null>(null);
  if (!systemRef.current) {
    systemRef.current = new ParticleSystem(600);
  }
  const draftRef = useRef(draft);
  const playingRef = useRef(playing);
  const posRef = useRef(previewPos);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  useEffect(() => {
    posRef.current = previewPos;
  }, [previewPos]);

  useEffect(() => {
    const sys = systemRef.current!;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;

      const cur = draftRef.current;
      if (playingRef.current) {
        if (cur.loop) {
          sys.syncContinuousEmitters([
            { key: 'preview', config: cur, x: posRef.current.x, y: posRef.current.y },
          ]);
        } else {
          sys.syncContinuousEmitters([]);
        }
        sys.update(dt);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Mini VoyageScript 7x5 tile grid (44px tiles)
          const tileSize = 44;
          ctx.fillStyle = '#0d1117';
          ctx.fillRect(0, 0, w, h);

          for (let gx = 0; gx < 7; gx += 1) {
            for (let gy = 0; gy < 5; gy += 1) {
              ctx.fillStyle = (gx + gy) % 2 === 0 ? '#161b22' : '#1b222c';
              ctx.fillRect(gx * tileSize + 1, gy * tileSize + 1, tileSize - 2, tileSize - 2);
            }
          }

          // Dummy Hero Token (tile 1, 2)
          const hx = 1.5 * tileSize;
          const hy = 2.5 * tileSize;
          ctx.fillStyle = '#0284c7';
          ctx.beginPath();
          ctx.arc(hx, hy, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('HERO', hx, hy + 3);

          // Dummy Monster Token (tile 5, 2)
          const ex = 5.5 * tileSize;
          const ey = 2.5 * tileSize;
          ctx.fillStyle = '#991b1b';
          ctx.beginPath();
          ctx.arc(ex, ey, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fecaca';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.fillText('FOE', ex, ey + 3);

          // Emitter reticle
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(posRef.current.x, posRef.current.y, 6, 0, Math.PI * 2);
          ctx.stroke();

          // Render particles
          sys.render(ctx);
        }
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      sys.clearAll();
    };
  }, []);

  const triggerBurst = (x = previewPos.x, y = previewPos.y) => {
    systemRef.current?.spawnBurst(draft, x, y);
  };

  const applyPreset = (preset: ParticleEmitterConfig) => {
    const next: ParticleEmitterConfig = {
      ...preset,
      id: draft.id || `emit_${Date.now().toString(36)}`,
      name: draft.name || preset.name,
    };
    setDraft(next);
    if (!next.loop) {
      systemRef.current?.spawnBurst(next, previewPos.x, previewPos.y);
    }
  };

  const handleSave = () => {
    const cleanId = (draft.id || `emit_${Date.now().toString(36)}`).trim();
    const saved: ParticleEmitterConfig = {
      ...draft,
      id: cleanId,
      name: (draft.name || cleanId).trim(),
    };
    setDraft(saved);
    onSaveEmitter(saved);
    setStatusMsg(`Saved "${saved.name}" to scenario!`);
    setTimeout(() => setStatusMsg(null), 2000);
  };

  const textures = mediaPool.filter((m) => m.kind === 'texture');

  const content = (
    <div
      className="card"
      style={{
        width: inline ? '100%' : 'min(980px, 100%)',
        maxHeight: inline ? undefined : 'calc(100dvh - 24px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        overflow: inline ? undefined : 'hidden',
        borderColor: 'rgba(250, 204, 21, 0.5)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} color="var(--gold)" />
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--gold)' }}>2D Particle Editor</h2>
          {statusMsg && <span className="badge badge-emerald">{statusMsg}</span>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={handleSave}>
            <Save size={14} /> Save to Scenario
          </button>
          {!inline && onClose && (
            <button type="button" className="btn btn-sm" onClick={onClose}>
              <X size={14} /> Close
            </button>
          )}
        </div>
      </div>

        {/* Body */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 14,
            overflowY: 'auto',
            minHeight: 0,
            paddingRight: 2,
          }}
        >
          {/* Left Column: Live Mini Grid Preview + Presets + Saved Emitters */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                borderRadius: 10,
                overflow: 'hidden',
                border: '1px solid var(--border)',
                background: '#0d1117',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: 8,
                gap: 8,
              }}
            >
              <canvas
                ref={canvasRef}
                width={308}
                height={220}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
                  const y = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
                  setPreviewPos({ x, y });
                  if (!draft.loop) triggerBurst(x, y);
                }}
                style={{
                  width: '100%',
                  maxWidth: 308,
                  height: 'auto',
                  borderRadius: 6,
                  cursor: 'crosshair',
                }}
                title="Click on the grid to position emitter or trigger burst"
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  Click grid to test scale vs. Hero/Foe tokens
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setPlaying((p) => !p)}
                  >
                    {playing ? <Pause size={13} /> : <Play size={13} />}
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => triggerBurst()}
                  >
                    <Flame size={13} /> Burst
                  </button>
                </div>
              </div>
            </div>

            {/* Starter Presets */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted)' }}>
                STARTER PRESETS
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {PARTICLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => applyPreset(p)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Saved Scenario Emitters */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted)' }}>
                  SCENARIO EMITTERS ({savedList.length})
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const fresh = createDefaultEmitter(`emit_${Date.now().toString(36)}`, 'Custom Emitter');
                    setDraft(fresh);
                  }}
                >
                  <Plus size={12} /> New
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 140, overflowY: 'auto' }}>
                {savedList.length === 0 ? (
                  <span style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                    No emitters saved in this .vss yet. Click Save to Scenario!
                  </span>
                ) : (
                  savedList.map((em) => (
                    <div
                      key={em.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 8px',
                        borderRadius: 6,
                        background: draft.id === em.id ? 'var(--gold-soft)' : 'var(--surface-2)',
                        border: `1px solid ${draft.id === em.id ? 'var(--gold)' : 'var(--border)'}`,
                        cursor: 'pointer',
                      }}
                      onClick={() => setDraft({ ...em })}
                    >
                      <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                        {em.name} <span style={{ color: 'var(--muted)', fontSize: '0.7rem' }}>({em.loop ? 'Loop' : 'Burst'})</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteEmitter(em.id);
                        }}
                        title="Delete Emitter"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Identity + 3 Tabs (Motion, Visuals, Color) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Emitter Name</label>
                <input
                  style={{ width: '100%' }}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Emitter ID</label>
                <input
                  style={{ width: '100%', fontFamily: 'ui-monospace, Consolas, monospace' }}
                  value={draft.id}
                  onChange={(e) => setDraft({ ...draft, id: e.target.value })}
                />
              </div>
            </div>

            {/* 3 Tabs */}
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${tab === 'motion' ? 'btn-primary' : ''}`}
                onClick={() => setTab('motion')}
              >
                1. Motion
              </button>
              <button
                type="button"
                className={`btn btn-sm ${tab === 'visuals' ? 'btn-primary' : ''}`}
                onClick={() => setTab('visuals')}
              >
                2. Visuals
              </button>
              <button
                type="button"
                className={`btn btn-sm ${tab === 'color' ? 'btn-primary' : ''}`}
                onClick={() => setTab('color')}
              >
                3. Color
              </button>
            </div>

            {tab === 'motion' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', gridColumn: '1 / -1' }}>
                  <input
                    type="checkbox"
                    checked={draft.loop}
                    onChange={(e) => setDraft({ ...draft, loop: e.target.checked })}
                  />
                  <span>Continuous Loop (uncheck for one-shot Burst)</span>
                </label>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Burst Count</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.burstCount}
                    onChange={(e) => setDraft({ ...draft, burstCount: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Emission Rate (/s)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.emissionRate}
                    onChange={(e) => setDraft({ ...draft, emissionRate: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Lifetime Min (s)</label>
                  <input
                    type="number"
                    step="0.05"
                    style={{ width: '100%' }}
                    value={draft.lifetimeMin}
                    onChange={(e) => setDraft({ ...draft, lifetimeMin: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Lifetime Max (s)</label>
                  <input
                    type="number"
                    step="0.05"
                    style={{ width: '100%' }}
                    value={draft.lifetimeMax}
                    onChange={(e) => setDraft({ ...draft, lifetimeMax: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Angle (deg)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.angle}
                    onChange={(e) => setDraft({ ...draft, angle: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Spread Cone (0–360°)</label>
                  <input
                    type="number"
                    min={0}
                    max={360}
                    style={{ width: '100%' }}
                    value={draft.spread}
                    onChange={(e) => setDraft({ ...draft, spread: Math.max(0, Math.min(360, Number(e.target.value))) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Start Speed</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.speedStart}
                    onChange={(e) => setDraft({ ...draft, speedStart: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>End Speed</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.speedEnd}
                    onChange={(e) => setDraft({ ...draft, speedEnd: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Gravity X</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.gravityX}
                    onChange={(e) => setDraft({ ...draft, gravityX: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Gravity Y</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.gravityY}
                    onChange={(e) => setDraft({ ...draft, gravityY: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Radial Accel</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.radialAccel}
                    onChange={(e) => setDraft({ ...draft, radialAccel: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Tangential Accel</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.tangentialAccel}
                    onChange={(e) => setDraft({ ...draft, tangentialAccel: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Sway Amp (px/s)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.swayAmplitude ?? 0}
                    onChange={(e) => setDraft({ ...draft, swayAmplitude: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Sway Freq (Hz)</label>
                  <input
                    type="number"
                    step={0.05}
                    style={{ width: '100%' }}
                    value={draft.swayFrequency ?? 0}
                    onChange={(e) => setDraft({ ...draft, swayFrequency: Number(e.target.value) })}
                  />
                </div>
              </div>
            )}

            {tab === 'visuals' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <TrailConfigEditor
                  compact
                  label="Particle Motion Trail"
                  value={draft.trail}
                  onChange={(trail) => setDraft({ ...draft, trail })}
                />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8 }}>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Shape</label>
                  <select
                    style={{ width: '100%' }}
                    value={draft.shape}
                    onChange={(e) => setDraft({ ...draft, shape: e.target.value as ParticleShape })}
                  >
                    {SHAPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Blend Mode</label>
                  <select
                    style={{ width: '100%' }}
                    value={draft.blendMode}
                    onChange={(e) => setDraft({ ...draft, blendMode: e.target.value as ParticleBlendMode })}
                  >
                    <option value="lighter">Additive (lighter)</option>
                    <option value="source-over">Normal (source-over)</option>
                  </select>
                </div>
                {draft.shape === 'custom_sprite' && (
                  <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {textures.length > 0 && (
                      <select
                        style={{ width: '100%' }}
                        value={draft.customSpriteUrl ?? ''}
                        onChange={(e) => setDraft({ ...draft, customSpriteUrl: e.target.value })}
                      >
                        <option value="">— Pick from Media Pool —</option>
                        {textures.map((t) => (
                          <option key={t.id} value={t.dataUrl}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      style={{ width: '100%' }}
                      placeholder="Custom sprite data URL or image URL..."
                      value={draft.customSpriteUrl ?? ''}
                      onChange={(e) => setDraft({ ...draft, customSpriteUrl: e.target.value })}
                    />
                  </div>
                )}
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Start Size (px)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.sizeStart}
                    onChange={(e) => setDraft({ ...draft, sizeStart: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>End Size (px)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.sizeEnd}
                    onChange={(e) => setDraft({ ...draft, sizeEnd: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Size Variance</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.sizeVariance}
                    onChange={(e) => setDraft({ ...draft, sizeVariance: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Start Spin (deg/s)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.spinStart}
                    onChange={(e) => setDraft({ ...draft, spinStart: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>End Spin (deg/s)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={draft.spinEnd}
                    onChange={(e) => setDraft({ ...draft, spinEnd: Number(e.target.value) })}
                  />
                </div>
                </div>
              </div>
            )}

            {tab === 'color' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    height: 16,
                    borderRadius: 999,
                    border: '1px solid var(--border)',
                    background: `linear-gradient(90deg, ${draft.colorStart}, ${draft.colorEnd})`,
                  }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Start Color</label>
                    <input
                      type="color"
                      style={{ width: '100%', height: 34, padding: 2 }}
                      value={draft.colorStart}
                      onChange={(e) => setDraft({ ...draft, colorStart: e.target.value })}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Start Alpha ({draft.alphaStart.toFixed(2)})</label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      style={{ width: '100%' }}
                      value={draft.alphaStart}
                      onChange={(e) => setDraft({ ...draft, alphaStart: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>End Color</label>
                    <input
                      type="color"
                      style={{ width: '100%', height: 34, padding: 2 }}
                      value={draft.colorEnd}
                      onChange={(e) => setDraft({ ...draft, colorEnd: e.target.value })}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>End Alpha ({draft.alphaEnd.toFixed(2)})</label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      style={{ width: '100%' }}
                      value={draft.alphaEnd}
                      onChange={(e) => setDraft({ ...draft, alphaEnd: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
  );

  if (inline) return content;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'rgba(6, 9, 16, 0.85)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      {content}
    </div>
  );
};
