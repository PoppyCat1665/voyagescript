import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Plus,
  Sliders,
  Trash2,
} from 'lucide-react';
import type {
  MapAmbientParticleLayer,
  MapParticleDepth,
  MapParticleSpaceMode,
  ParticleEmitterConfig,
  ParticleShape,
} from '../types/scenario';
import { AMBIENT_WEATHER_PRESETS } from '../engine/particleEngine';
import { TrailConfigEditor } from './TrailConfigEditor';

interface MapParticlesTabProps {
  mapWidth: number;
  mapHeight: number;
  layers: MapAmbientParticleLayer[];
  globalParticles: Record<string, ParticleEmitterConfig>;
  previewEnabled: boolean;
  pickingLayerId: string | null;
  onTogglePreview: () => void;
  onStartPickAnchor: (layerId: string | null) => void;
  onChangeLayers: (next: MapAmbientParticleLayer[]) => void;
  onOpenFullEditor?: (emitterId?: string) => void;
}

const WEATHER_SHAPE_OPTIONS: Array<{ value: ParticleShape; label: string }> = [
  { value: 'snowflake', label: 'Snowflake' },
  { value: 'leaf', label: 'Leaf' },
  { value: 'streak', label: 'Streak (Wind/Rain)' },
  { value: 'dust_mote', label: 'Dust Mote / Ember' },
  { value: 'smoke_puff', label: 'Fog / Smoke' },
  { value: 'soft_glow', label: 'Soft Glow' },
  { value: 'spark', label: 'Spark' },
  { value: 'ring', label: 'Ring' },
  { value: 'square', label: 'Square' },
  { value: 'custom_sprite', label: 'Custom Sprite' },
];

export const MapParticlesTab: React.FC<MapParticlesTabProps> = ({
  mapWidth,
  mapHeight,
  layers,
  globalParticles,
  previewEnabled,
  pickingLayerId,
  onTogglePreview,
  onStartPickAnchor,
  onChangeLayers,
  onOpenFullEditor,
}) => {
  const [selectedId, setSelectedId] = useState<string>(layers[0]?.id ?? '');
  const selectedLayer = layers.find((l) => l.id === selectedId) ?? layers[0] ?? null;

  const addWeatherPreset = (preset: ParticleEmitterConfig) => {
    const id = `amb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const nextLayer: MapAmbientParticleLayer = {
      id,
      name: preset.name,
      enabled: true,
      config: structuredClone({ ...preset, id: `cfg_${id}` }),
      spaceMode: 'screen',
      depth: preset.id === 'weather_fog' ? 'below_entities' : 'above_entities',
      opacity: 1,
      anchorX: Math.round(mapWidth / 2),
      anchorY: Math.round(mapHeight / 2),
      areaWidth: Math.min(8, mapWidth),
      areaHeight: Math.min(6, mapHeight),
      radius: 0,
    };
    onChangeLayers([...layers, nextLayer]);
    setSelectedId(id);
  };

  const addLibraryLayer = (emitterId: string) => {
    const em = globalParticles[emitterId];
    if (!em) return;
    const id = `amb_${Date.now().toString(36)}`;
    const nextLayer: MapAmbientParticleLayer = {
      id,
      name: em.name,
      enabled: true,
      emitterId,
      spaceMode: 'screen',
      depth: 'above_entities',
      opacity: 1,
      anchorX: Math.round(mapWidth / 2),
      anchorY: Math.round(mapHeight / 2),
      areaWidth: Math.min(6, mapWidth),
      areaHeight: Math.min(6, mapHeight),
      radius: 0,
    };
    onChangeLayers([...layers, nextLayer]);
    setSelectedId(id);
  };

  const updateLayer = (id: string, updater: (prev: MapAmbientParticleLayer) => MapAmbientParticleLayer) => {
    onChangeLayers(layers.map((l) => (l.id === id ? updater(l) : l)));
  };

  const updateInlineConfig = (layer: MapAmbientParticleLayer, partial: Partial<ParticleEmitterConfig>) => {
    const baseCfg =
      layer.config ??
      (layer.emitterId && globalParticles[layer.emitterId]
        ? structuredClone(globalParticles[layer.emitterId])
        : structuredClone(AMBIENT_WEATHER_PRESETS[0]));
    updateLayer(layer.id, (prev) => ({
      ...prev,
      config: { ...baseCfg, ...partial },
    }));
  };

  const moveLayer = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= layers.length) return;
    const next = [...layers];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChangeLayers(next);
  };

  const duplicateLayer = (layer: MapAmbientParticleLayer) => {
    const copyId = `amb_${Date.now().toString(36)}`;
    const copy: MapAmbientParticleLayer = {
      ...structuredClone(layer),
      id: copyId,
      name: `${layer.name} (Copy)`,
    };
    onChangeLayers([...layers, copy]);
    setSelectedId(copyId);
  };

  const deleteLayer = (id: string) => {
    const next = layers.filter((l) => l.id !== id);
    onChangeLayers(next);
    if (pickingLayerId === id) onStartPickAnchor(null);
    if (selectedId === id) setSelectedId(next[0]?.id ?? '');
  };

  const globalList = Object.values(globalParticles);
  const activeCfg: ParticleEmitterConfig | null = selectedLayer
    ? selectedLayer.config ?? (selectedLayer.emitterId ? globalParticles[selectedLayer.emitterId] ?? null : null)
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.78rem' }}>
      {/* Header & Live Map Preview Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <button
          type="button"
          className={`btn btn-sm ${previewEnabled ? 'btn-primary' : ''}`}
          onClick={onTogglePreview}
          style={{ flex: 1 }}
        >
          {previewEnabled ? <Eye size={12} /> : <EyeOff size={12} />}
          {previewEnabled ? 'Previewing on Map' : 'Show Map Preview'}
        </button>
      </div>

      {/* Quick Weather Preset Buttons */}
      <div>
        <div style={{ fontSize: '0.7rem', color: 'var(--muted)', marginBottom: 4 }}>
          + Add Weather / Ambient Preset
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          {AMBIENT_WEATHER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="btn btn-sm"
              style={{ justifyContent: 'flex-start', fontSize: '0.71rem', padding: '4px 6px' }}
              onClick={() => addWeatherPreset(preset)}
            >
              <Plus size={11} /> {preset.name}
            </button>
          ))}
        </div>
      </div>

      {globalList.length > 0 && (
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) addLibraryLayer(e.target.value);
          }}
          style={{ fontSize: '0.74rem', width: '100%' }}
        >
          <option value="">+ Add from Scenario Particle Library...</option>
          {globalList.map((em) => (
            <option key={em.id} value={em.id}>
              {em.name}
            </option>
          ))}
        </select>
      )}

      {/* Stacked Layers List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
          Map Layers ({layers.length})
        </div>
        {layers.length === 0 ? (
          <div style={{ fontSize: '0.73rem', color: 'var(--muted)', padding: '6px 0' }}>
            No ambient particles on this map yet.
          </div>
        ) : (
          layers.map((layer, idx) => {
            const isActive = selectedLayer?.id === layer.id;
            return (
              <div
                key={layer.id}
                onClick={() => setSelectedId(layer.id)}
                style={{
                  padding: '6px 7px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  background: isActive ? 'rgba(56, 189, 248, 0.16)' : 'rgba(15, 23, 42, 0.65)',
                  border: isActive ? '1px solid var(--cyan)' : '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {layer.enabled ? '' : '🚫 '}
                    {layer.name}
                  </span>
                  <span className="badge" style={{ fontSize: '0.62rem' }}>
                    {layer.spaceMode === 'screen' ? 'Area' : 'Anchored'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 3, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn btn-sm" onClick={() => updateLayer(layer.id, (l) => ({ ...l, enabled: !l.enabled }))} title="Enable/Disable">
                    {layer.enabled ? <Eye size={10} /> : <EyeOff size={10} />}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => moveLayer(idx, -1)} disabled={idx === 0} title="Move Up">
                    <ArrowUp size={10} />
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => moveLayer(idx, 1)} disabled={idx === layers.length - 1} title="Move Down">
                    <ArrowDown size={10} />
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => duplicateLayer(layer)} title="Duplicate">
                    <Copy size={10} />
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => deleteLayer(layer.id)} title="Delete">
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Selected Layer Inspector */}
      {selectedLayer && activeCfg && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: 8,
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'rgba(15, 23, 42, 0.5)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
            <strong style={{ fontSize: '0.76rem' }}>Edit Layer</strong>
            {onOpenFullEditor && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ fontSize: '0.68rem', padding: '2px 6px' }}
                onClick={() => onOpenFullEditor(selectedLayer.emitterId)}
              >
                <Sliders size={10} /> Edit Full...
              </button>
            )}
          </div>

          <input
            type="text"
            value={selectedLayer.name}
            onChange={(e) => updateLayer(selectedLayer.id, (l) => ({ ...l, name: e.target.value }))}
            style={{ width: '100%', fontSize: '0.76rem' }}
            placeholder="Layer Name"
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Mode
              <select
                value={selectedLayer.spaceMode}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, (l) => ({
                    ...l,
                    spaceMode: e.target.value as MapParticleSpaceMode,
                  }))
                }
                style={{ width: '100%', fontSize: '0.72rem' }}
              >
                <option value="screen">Full-Area Weather</option>
                <option value="anchored">Map-Anchored</option>
              </select>
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Depth
              <select
                value={selectedLayer.depth}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, (l) => ({
                    ...l,
                    depth: e.target.value as MapParticleDepth,
                  }))
                }
                style={{ width: '100%', fontSize: '0.72rem' }}
              >
                <option value="above_entities">Above Entities</option>
                <option value="below_entities">Below Entities</option>
              </select>
            </label>
          </div>

          {selectedLayer.spaceMode === 'anchored' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 6, borderRadius: 6, background: 'rgba(2,6,23,0.45)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
                <label style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                  Tile X
                  <input
                    type="number"
                    min={0}
                    max={mapWidth}
                    value={selectedLayer.anchorX ?? Math.round(mapWidth / 2)}
                    onChange={(e) => updateLayer(selectedLayer.id, (l) => ({ ...l, anchorX: Number(e.target.value) || 0 }))}
                    style={{ width: '100%', fontSize: '0.72rem' }}
                  />
                </label>
                <label style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                  Tile Y
                  <input
                    type="number"
                    min={0}
                    max={mapHeight}
                    value={selectedLayer.anchorY ?? Math.round(mapHeight / 2)}
                    onChange={(e) => updateLayer(selectedLayer.id, (l) => ({ ...l, anchorY: Number(e.target.value) || 0 }))}
                    style={{ width: '100%', fontSize: '0.72rem' }}
                  />
                </label>
                <label style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                  Radius
                  <input
                    type="number"
                    min={0}
                    max={40}
                    step={0.5}
                    value={selectedLayer.radius ?? 0}
                    onChange={(e) => updateLayer(selectedLayer.id, (l) => ({ ...l, radius: Math.max(0, Number(e.target.value) || 0) }))}
                    style={{ width: '100%', fontSize: '0.72rem' }}
                  />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <label style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                  Width (tiles)
                  <input
                    type="number"
                    min={1}
                    max={mapWidth}
                    value={selectedLayer.areaWidth ?? 4}
                    onChange={(e) => updateLayer(selectedLayer.id, (l) => ({ ...l, areaWidth: Math.max(1, Number(e.target.value) || 1) }))}
                    style={{ width: '100%', fontSize: '0.72rem' }}
                  />
                </label>
                <label style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                  Height (tiles)
                  <input
                    type="number"
                    min={1}
                    max={mapHeight}
                    value={selectedLayer.areaHeight ?? 4}
                    onChange={(e) => updateLayer(selectedLayer.id, (l) => ({ ...l, areaHeight: Math.max(1, Number(e.target.value) || 1) }))}
                    style={{ width: '100%', fontSize: '0.72rem' }}
                  />
                </label>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${pickingLayerId === selectedLayer.id ? 'btn-primary' : ''}`}
                onClick={() =>
                  onStartPickAnchor(pickingLayerId === selectedLayer.id ? null : selectedLayer.id)
                }
              >
                <Crosshair size={11} />
                {pickingLayerId === selectedLayer.id ? 'Click a Map Tile...' : 'Pick Anchor on Map'}
              </button>
            </div>
          )}

          {/* Shape & Opacity */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 5 }}>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Shape
              <select
                value={activeCfg.shape}
                onChange={(e) => updateInlineConfig(selectedLayer, { shape: e.target.value as ParticleShape })}
                style={{ width: '100%', fontSize: '0.72rem' }}
              >
                {WEATHER_SHAPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Opacity ({Math.round(selectedLayer.opacity * 100)}%)
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={selectedLayer.opacity}
                onChange={(e) =>
                  updateLayer(selectedLayer.id, (l) => ({ ...l, opacity: Number(e.target.value) }))
                }
                style={{ width: '100%' }}
              />
            </label>
          </div>

          {/* Core Sliders */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Rate ({activeCfg.emissionRate}/s)
              <input
                type="range"
                min={1}
                max={120}
                value={activeCfg.emissionRate}
                onChange={(e) => updateInlineConfig(selectedLayer, { emissionRate: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Speed ({Math.round(activeCfg.speedStart)})
              <input
                type="range"
                min={5}
                max={450}
                value={activeCfg.speedStart}
                onChange={(e) => updateInlineConfig(selectedLayer, { speedStart: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Angle ({Math.round(activeCfg.angle)}°)
              <input
                type="range"
                min={-180}
                max={180}
                value={activeCfg.angle}
                onChange={(e) => updateInlineConfig(selectedLayer, { angle: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Size ({activeCfg.sizeStart})
              <input
                type="range"
                min={1}
                max={50}
                value={activeCfg.sizeStart}
                onChange={(e) => updateInlineConfig(selectedLayer, { sizeStart: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Sway Amp ({Math.round(activeCfg.swayAmplitude ?? 0)})
              <input
                type="range"
                min={0}
                max={100}
                value={activeCfg.swayAmplitude ?? 0}
                onChange={(e) => updateInlineConfig(selectedLayer, { swayAmplitude: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Sway Freq ({(activeCfg.swayFrequency ?? 0).toFixed(2)}Hz)
              <input
                type="range"
                min={0}
                max={3}
                step={0.05}
                value={activeCfg.swayFrequency ?? 0}
                onChange={(e) => updateInlineConfig(selectedLayer, { swayFrequency: Number(e.target.value) })}
                style={{ width: '100%' }}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Color Start
              <input
                type="color"
                value={activeCfg.colorStart}
                onChange={(e) => updateInlineConfig(selectedLayer, { colorStart: e.target.value })}
                style={{ width: '100%', height: 24, padding: 1 }}
              />
            </label>
            <label style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>
              Color End
              <input
                type="color"
                value={activeCfg.colorEnd}
                onChange={(e) => updateInlineConfig(selectedLayer, { colorEnd: e.target.value })}
                style={{ width: '100%', height: 24, padding: 1 }}
              />
            </label>
          </div>

          {/* Per-particle Trail Editor */}
          <TrailConfigEditor
            compact
            label="Particle Trail"
            value={activeCfg.trail}
            onChange={(nextTrail) => updateInlineConfig(selectedLayer, { trail: nextTrail })}
          />
        </div>
      )}
    </div>
  );
};
