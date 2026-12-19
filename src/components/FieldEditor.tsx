import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Film,
  Grid,
  Image as ImageIcon,
  Layers,
  Lock,
  Pause,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Zap,
} from 'lucide-react';
import type {
  FieldAsset,
  FieldBlendMode,
  FieldEasingMode,
  FieldGridLayer,
  FieldKeyframe,
  FieldKeyframeProperty,
  FieldLayer,
  FieldMatrixCellShape,
  FieldMatrixLayer,
  FieldParticleLayer,
  FieldParticleShape,
  FieldProjectionMode,
  FieldTriggerMarker,
  VsfFieldPreset,
} from '../types/scenario';
import {
  createDefaultLayer,
  createEmptyVsfPreset,
  exportVsfFile,
  importVsfFile,
} from '../engine/fieldCodec';
import { getBuiltinFieldPreset, type ActiveBuiltinPreset } from '../engine/fieldRenderer';
import { FieldCanvas } from './FieldCanvas';

export interface FieldEditorProps {
  savedPresets?: Record<string, VsfFieldPreset>;
  hasActiveScenario?: boolean;
  onSaveToLibrary: (preset: VsfFieldPreset) => void;
  onBack: () => void;
}

const BLEND_OPTIONS: FieldBlendMode[] = ['source-over', 'lighter', 'screen', 'multiply', 'overlay'];
const PROJECTION_OPTIONS: Array<{ value: FieldProjectionMode; label: string }> = [
  { value: 'screen', label: '2D Screen' },
  { value: 'cylinder3d', label: '3D Cylinder' },
  { value: 'radial', label: 'Radial / Depth' },
];
const PARTICLE_SHAPES: Array<{ value: FieldParticleShape; label: string }> = [
  { value: 'dot', label: 'Dot' },
  { value: 'crosshair', label: 'Hollow Diamond Crosshair' },
  { value: 'shard', label: 'Prism Shard' },
  { value: 'wind_streak', label: 'Wind Streak' },
  { value: 'glyph', label: 'Glyph (!)' },
  { value: 'sprite', label: 'Imported Sprite' },
];
const MATRIX_SHAPES: Array<{ value: FieldMatrixCellShape; label: string }> = [
  { value: 'dot', label: 'Dots' },
  { value: 'square', label: 'Squares' },
  { value: 'crosshair', label: 'Crosshairs' },
  { value: 'shard', label: 'Shards' },
  { value: 'glyph', label: 'Glyphs' },
];
const KF_PROPS: FieldKeyframeProperty[] = [
  'x',
  'y',
  'scaleX',
  'scaleY',
  'rotationDeg',
  'opacity',
  'spawnRate',
  'color',
];
const EASINGS: FieldEasingMode[] = ['linear', 'easeIn', 'easeOut', 'easeInOut'];

async function downscaleImageToDataUrl(
  file: File,
  maxWidth: number,
  quality = 0.82
): Promise<{ dataUrl: string; width: number; height: number; mimeType: string }> {
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  if (isSvg) {
    const text = await file.text();
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
    return { dataUrl, width: maxWidth, height: maxWidth, mimeType: 'image/svg+xml' };
  }

  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Failed to decode ${file.name}`));
      el.src = objUrl;
    });
    const scale = Math.min(1, maxWidth / Math.max(1, img.naturalWidth));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    const mimeType = file.type === 'image/png' ? 'image/png' : 'image/webp';
    const dataUrl = canvas.toDataURL(mimeType, quality);
    return { dataUrl, width: w, height: h, mimeType };
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

async function extractVideoFrames(
  file: File,
  maxWidth: number,
  sampleFps: number,
  maxFrames: number
): Promise<{ frames: string[]; width: number; height: number }> {
  const objUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error(`Timed out loading video ${file.name}`)),
        10000
      );
      const cleanup = () => {
        window.clearTimeout(timeout);
        video.onloadeddata = null;
        video.onerror = null;
      };
      video.onloadeddata = () => {
        cleanup();
        resolve();
      };
      video.onerror = () => {
        cleanup();
        reject(new Error(`Failed to load video ${file.name}`));
      };
    });

    const duration = Math.max(0.1, Math.min(video.duration || 5, maxFrames / Math.max(1, sampleFps)));
    const scale = Math.min(1, maxWidth / Math.max(1, video.videoWidth || maxWidth));
    const w = Math.max(16, Math.round((video.videoWidth || maxWidth) * scale));
    const h = Math.max(16, Math.round((video.videoHeight || maxWidth) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const frames: string[] = [];
    const step = 1 / Math.max(1, sampleFps);
    for (let t = 0; t < duration && frames.length < maxFrames; t += step) {
      const alreadyAtTarget = Math.abs(video.currentTime - t) < 0.001 && video.readyState >= 2;
      if (!alreadyAtTarget) {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => {
            cleanup();
            reject(new Error(`Timed out seeking video frame at ${t.toFixed(2)}s`));
          }, 2500);
          const onSeeked = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error(`Failed to decode video frame at ${t.toFixed(2)}s`));
          };
          const cleanup = () => {
            window.clearTimeout(timeout);
            video.removeEventListener('seeked', onSeeked);
            video.removeEventListener('error', onError);
          };
          video.addEventListener('seeked', onSeeked);
          video.addEventListener('error', onError);
          video.currentTime = t;
        });
      }
      ctx.drawImage(video, 0, 0, w, h);
      frames.push(canvas.toDataURL('image/webp', 0.72));
    }
    return { frames, width: w, height: h };
  } finally {
    video.src = '';
    URL.revokeObjectURL(objUrl);
  }
}

export const FieldEditor: React.FC<FieldEditorProps> = ({
  savedPresets = {},
  hasActiveScenario = false,
  onSaveToLibrary,
  onBack,
}) => {
  const [preset, setPreset] = useState<VsfFieldPreset>(() => {
    const firstSaved = Object.values(savedPresets)[0];
    return firstSaved ? structuredClone(firstSaved) : createEmptyVsfPreset('Custom Field');
  });
  const [selectedLayerId, setSelectedLayerId] = useState<string>(
    () => preset.layers[0]?.id ?? ''
  );
  const [playing, setPlaying] = useState(true);
  const [playhead, setPlayhead] = useState(0);
  const [showCylinderGuide, setShowCylinderGuide] = useState(true);
  const [showMockTokens, setShowMockTokens] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Asset import compression settings
  const [importMaxWidth, setImportMaxWidth] = useState(160);
  const [importFps, setImportFps] = useState(15);
  const [importMaxFrames, setImportMaxFrames] = useState(120);
  const [importingAsset, setImportingAsset] = useState(false);

  // Keyframe / trigger creation state
  const [newKfProp, setNewKfProp] = useState<FieldKeyframeProperty>('opacity');
  const [newKfEasing, setNewKfEasing] = useState<FieldEasingMode>('easeInOut');

  const vsfInputRef = useRef<HTMLInputElement>(null);
  const assetInputRef = useRef<HTMLInputElement>(null);

  const selectedLayer = useMemo(
    () => preset.layers.find((l) => l.id === selectedLayerId) ?? preset.layers[0] ?? null,
    [preset.layers, selectedLayerId]
  );

  const savedList = useMemo(() => Object.values(savedPresets), [savedPresets]);
  const assetList = useMemo(() => Object.values(preset.assets), [preset.assets]);

  const updateLayer = (layerId: string, updater: (prev: FieldLayer) => FieldLayer) => {
    setPreset((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === layerId ? updater(l) : l)),
    }));
  };

  const addLayer = (type: FieldLayer['type']) => {
    const next = createDefaultLayer(type, preset.layers.length + 1);
    setPreset((prev) => ({ ...prev, layers: [...prev.layers, next] }));
    setSelectedLayerId(next.id);
  };

  const duplicateLayer = (layer: FieldLayer) => {
    const copy: FieldLayer = {
      ...structuredClone(layer),
      id: `layer_${Date.now().toString(36)}`,
      name: `${layer.name} (Copy)`,
    };
    setPreset((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
    setSelectedLayerId(copy.id);
  };

  const moveLayer = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= preset.layers.length) return;
    setPreset((prev) => {
      const next = [...prev.layers];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, layers: next };
    });
  };

  const deleteLayer = (layerId: string) => {
    setPreset((prev) => {
      const layers = prev.layers.filter((l) => l.id !== layerId);
      const keyframes = prev.keyframes.filter((k) => k.layerId !== layerId);
      const triggers = prev.triggers.filter((t) => t.layerId !== layerId);
      if (selectedLayerId === layerId) {
        setSelectedLayerId(layers[0]?.id ?? '');
      }
      return { ...prev, layers, keyframes, triggers };
    });
  };

  const handleImportVsf = async (file: File) => {
    const res = await importVsfFile(file);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
      return;
    }
    setPreset(res.preset);
    setSelectedLayerId(res.preset.layers[0]?.id ?? '');
    setPlayhead(0);
    setStatusMsg({
      kind: 'ok',
      text:
        res.warnings.length > 0
          ? `Imported "${res.preset.name}" (${res.warnings.length} warnings)`
          : `Imported "${res.preset.name}"`,
    });
  };

  const handleImportAssets = async (files: FileList) => {
    if (!files.length) return;
    setImportingAsset(true);
    try {
      const fileArr = Array.from(files);
      const videoFile = fileArr.find(
        (f) => f.type.startsWith('video/') || /\.(mp4|webm)$/i.test(f.name)
      );

      if (videoFile) {
        const { frames, width, height } = await extractVideoFrames(
          videoFile,
          importMaxWidth,
          importFps,
          importMaxFrames
        );
        const assetId = `asset_${Date.now().toString(36)}`;
        const asset: FieldAsset = {
          id: assetId,
          name: videoFile.name.replace(/\.[^.]+$/, ''),
          kind: 'video_frames',
          mimeType: 'image/webp',
          width,
          height,
          frames,
          frameFps: importFps,
        };
        setPreset((prev) => ({ ...prev, assets: { ...prev.assets, [assetId]: asset } }));
        setStatusMsg({
          kind: 'ok',
          text: `Imported ${frames.length} sampled frames (${width}×${height}) from ${videoFile.name}`,
        });
      } else if (fileArr.length > 1) {
        // Treat multiple selected images as an image frame sequence
        const sorted = fileArr.sort((a, b) => a.name.localeCompare(b.name));
        const frames: string[] = [];
        let w = importMaxWidth;
        let h = importMaxWidth;
        for (const f of sorted.slice(0, importMaxFrames)) {
          const out = await downscaleImageToDataUrl(f, importMaxWidth);
          frames.push(out.dataUrl);
          w = out.width;
          h = out.height;
        }
        const assetId = `asset_${Date.now().toString(36)}`;
        const asset: FieldAsset = {
          id: assetId,
          name: `Sequence (${frames.length}f)`,
          kind: 'video_frames',
          mimeType: 'image/webp',
          width: w,
          height: h,
          frames,
          frameFps: importFps,
        };
        setPreset((prev) => ({ ...prev, assets: { ...prev.assets, [assetId]: asset } }));
        setStatusMsg({ kind: 'ok', text: `Imported ${frames.length}-frame sequence.` });
      } else {
        const file = fileArr[0];
        const out = await downscaleImageToDataUrl(file, importMaxWidth);
        const assetId = `asset_${Date.now().toString(36)}`;
        const isSvg = out.mimeType === 'image/svg+xml';
        const asset: FieldAsset = {
          id: assetId,
          name: file.name.replace(/\.[^.]+$/, ''),
          kind: isSvg ? 'svg' : 'image',
          mimeType: out.mimeType,
          width: out.width,
          height: out.height,
          dataUrl: out.dataUrl,
        };
        setPreset((prev) => ({ ...prev, assets: { ...prev.assets, [assetId]: asset } }));
        setStatusMsg({ kind: 'ok', text: `Imported asset "${asset.name}" (${out.width}×${out.height})` });
      }
    } catch (err) {
      setStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Asset import failed',
      });
    } finally {
      setImportingAsset(false);
    }
  };

  const addKeyframeAtPlayhead = () => {
    if (!selectedLayer) return;
    let value: number | string = 0;
    if (newKfProp === 'x') value = selectedLayer.transform.x;
    else if (newKfProp === 'y') value = selectedLayer.transform.y;
    else if (newKfProp === 'scaleX') value = selectedLayer.transform.scaleX;
    else if (newKfProp === 'scaleY') value = selectedLayer.transform.scaleY;
    else if (newKfProp === 'rotationDeg') value = selectedLayer.transform.rotationDeg;
    else if (newKfProp === 'opacity') value = selectedLayer.opacity;
    else if (newKfProp === 'spawnRate')
      value = selectedLayer.type === 'particle' ? selectedLayer.spawnRate : 0;
    else if (newKfProp === 'color') value = selectedLayer.color;

    const kf: FieldKeyframe = {
      id: `kf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      layerId: selectedLayer.id,
      property: newKfProp,
      time: Math.round(playhead * 100) / 100,
      value,
      easing: newKfEasing,
    };
    setPreset((prev) => ({ ...prev, keyframes: [...prev.keyframes, kf] }));
  };

  const addTriggerAtPlayhead = (action: FieldTriggerMarker['action']) => {
    const trig: FieldTriggerMarker = {
      id: `trig_${Date.now().toString(36)}`,
      time: Math.round(playhead * 100) / 100,
      label: action.toUpperCase(),
      action,
      layerId: selectedLayer?.id,
    };
    setPreset((prev) => ({ ...prev, triggers: [...prev.triggers, trig] }));
  };

  const loadBuiltin = (mode: ActiveBuiltinPreset) => {
    const built = getBuiltinFieldPreset(mode);
    const copy: VsfFieldPreset = {
      ...structuredClone(built),
      fieldId: `field_${mode}_${Date.now().toString(36)}`,
      name: `${mode.charAt(0).toUpperCase() + mode.slice(1)} Remix`,
    };
    setPreset(copy);
    setSelectedLayerId(copy.layers[0]?.id ?? '');
    setPlayhead(0);
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        background: '#080c14',
        color: '#e2e8f0',
      }}
    >
      {/* Top Bar */}
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 12px',
          background: 'rgba(15, 23, 42, 0.96)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Editor Menu
          </button>
          <span className="badge badge-cyan">
            <Sparkles size={12} /> Field Editor (.vsf)
          </span>
          <input
            type="text"
            value={preset.name}
            onChange={(e) => setPreset((p) => ({ ...p, name: e.target.value }))}
            style={{ width: 170, fontSize: '0.84rem' }}
            placeholder="Preset Name"
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem' }}>
            <input
              type="checkbox"
              checked={preset.loop}
              onChange={(e) => setPreset((p) => ({ ...p, loop: e.target.checked }))}
            />
            Loop
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem' }}>
            Dur(s):
            <input
              type="number"
              min={1}
              max={120}
              step={0.5}
              value={preset.duration}
              onChange={(e) =>
                setPreset((p) => ({ ...p, duration: Math.max(0.5, Number(e.target.value) || 8) }))
              }
              style={{ width: 58, fontSize: '0.78rem' }}
            />
          </label>
          <select
            value={preset.fps}
            onChange={(e) =>
              setPreset((p) => ({ ...p, fps: Number(e.target.value) === 30 ? 30 : 60 }))
            }
            style={{ fontSize: '0.78rem' }}
          >
            <option value={60}>60 FPS</option>
            <option value={30}>30 FPS</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <select
            value=""
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return;
              if (v.startsWith('builtin:')) {
                loadBuiltin(v.slice('builtin:'.length) as ActiveBuiltinPreset);
              } else if (savedPresets[v]) {
                const cloned = structuredClone(savedPresets[v]);
                setPreset(cloned);
                setSelectedLayerId(cloned.layers[0]?.id ?? '');
              }
            }}
            style={{ fontSize: '0.78rem', maxWidth: 165 }}
          >
            <option value="">Load Preset...</option>
            <optgroup label="Built-in Presets">
              <option value="builtin:dots">Pulse Dots</option>
              <option value="builtin:crosshairs">Tactical Reticles</option>
              <option value="builtin:shards">Prism Shards</option>
              <option value="builtin:wind">Gale Streaks</option>
              <option value="builtin:danger">Danger Alert (!)</option>
            </optgroup>
            {savedList.length > 0 && (
              <optgroup label="Saved Presets">
                {savedList.map((s) => (
                  <option key={s.fieldId} value={s.fieldId}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              onSaveToLibrary(preset);
              setStatusMsg({
                kind: 'ok',
                text: hasActiveScenario
                  ? `Saved "${preset.name}" to Scenario Library`
                  : `Saved "${preset.name}" to Local Field Library`,
              });
            }}
          >
            <Save size={13} /> Save to Library
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => exportVsfFile(preset)}
          >
            <Download size={13} /> Export .vsf
          </button>

          <input
            ref={vsfInputRef}
            type="file"
            accept=".vsf,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportVsf(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => vsfInputRef.current?.click()}
          >
            <Upload size={13} /> Import .vsf
          </button>
        </div>
      </header>

      {statusMsg && (
        <div
          style={{
            padding: '5px 12px',
            fontSize: '0.78rem',
            background: statusMsg.kind === 'err' ? 'rgba(127,29,29,0.75)' : 'rgba(6,78,59,0.65)',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{statusMsg.text}</span>
          <button type="button" className="btn btn-sm" onClick={() => setStatusMsg(null)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Main 3-Column Workspace */}
      <div
        className="field-editor-workspace"
        style={{
          flex: 1,
          minHeight: 0,
          gap: 8,
          padding: 8,
        }}
      >
        {/* Left Panel: Assets & Layer Stack */}
        <aside
          className="card field-editor-panel"
          style={{
            margin: 0,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            overflowY: 'auto',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                <ImageIcon size={14} color="var(--cyan)" /> Assets ({assetList.length})
              </strong>
              <input
                ref={assetInputRef}
                type="file"
                multiple
                accept="image/*,.svg,video/mp4,video/webm"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files) void handleImportAssets(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                disabled={importingAsset}
                onClick={() => assetInputRef.current?.click()}
              >
                <Upload size={12} /> {importingAsset ? 'Sampling...' : 'Import'}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, fontSize: '0.7rem', color: 'var(--muted)' }}>
              <label>
                MaxW
                <select value={importMaxWidth} onChange={(e) => setImportMaxWidth(Number(e.target.value))} style={{ width: '100%', fontSize: '0.7rem' }}>
                  <option value={96}>96px</option>
                  <option value={160}>160px</option>
                  <option value={256}>256px</option>
                  <option value={512}>512px</option>
                </select>
              </label>
              <label>
                VidFPS
                <select value={importFps} onChange={(e) => setImportFps(Number(e.target.value))} style={{ width: '100%', fontSize: '0.7rem' }}>
                  <option value={10}>10</option>
                  <option value={15}>15</option>
                  <option value={24}>24</option>
                </select>
              </label>
              <label>
                MaxFrm
                <select value={importMaxFrames} onChange={(e) => setImportMaxFrames(Number(e.target.value))} style={{ width: '100%', fontSize: '0.7rem' }}>
                  <option value={60}>60</option>
                  <option value={120}>120</option>
                  <option value={240}>240</option>
                </select>
              </label>
            </div>

            {assetList.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                {assetList.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '4px 6px',
                      background: 'rgba(15,23,42,0.7)',
                      borderRadius: 6,
                      fontSize: '0.75rem',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.kind === 'video_frames' ? '🎞️ ' : '🖼️ '}
                      {a.name} ({a.frames ? `${a.frames.length}f` : `${a.width}×${a.height}`})
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        setPreset((p) => {
                          const next = { ...p.assets };
                          delete next[a.id];
                          return { ...p, assets: next };
                        })
                      }
                      title="Remove asset"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '2px 0' }} />

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                <Layers size={14} color="var(--gold)" /> Layers ({preset.layers.length})
              </strong>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => addLayer('particle')}>
                <Plus size={11} /> Particles
              </button>
              <button type="button" className="btn btn-sm" onClick={() => addLayer('grid')}>
                <Grid size={11} /> Grid/Rings
              </button>
              <button type="button" className="btn btn-sm" onClick={() => addLayer('matrix')}>
                <Film size={11} /> Frame Matrix
              </button>
              <button type="button" className="btn btn-sm" onClick={() => addLayer('asset')}>
                <ImageIcon size={11} /> Sprite
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {preset.layers.map((layer, idx) => {
                const active = selectedLayer?.id === layer.id;
                return (
                  <div
                    key={layer.id}
                    onClick={() => setSelectedLayerId(layer.id)}
                    style={{
                      padding: '6px 8px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      background: active ? 'rgba(56, 189, 248, 0.16)' : 'rgba(15, 23, 42, 0.7)',
                      border: active ? '1px solid var(--cyan)' : '1px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {layer.name}
                      </span>
                      <span className="badge" style={{ fontSize: '0.65rem' }}>{layer.type}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 3, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="btn btn-sm" onClick={() => updateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }))} title="Show/Hide">
                        {layer.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => updateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }))} title="Lock/Unlock">
                        {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => moveLayer(idx, -1)} disabled={idx === 0} title="Move Up">
                        <ArrowUp size={11} />
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => moveLayer(idx, 1)} disabled={idx === preset.layers.length - 1} title="Move Down">
                        <ArrowDown size={11} />
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => duplicateLayer(layer)} title="Duplicate">
                        <Copy size={11} />
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => deleteLayer(layer.id)} title="Delete">
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Center Live Stage */}
        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            minHeight: 360,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
              padding: '6px 10px',
              background: 'rgba(15, 23, 42, 0.85)',
              borderRadius: 8,
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setPlaying((v) => !v)}
              >
                {playing ? <Pause size={13} /> : <Play size={13} />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <span style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: 'var(--cyan)' }}>
                {playhead.toFixed(2)}s / {preset.duration.toFixed(1)}s
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.78rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input
                  type="checkbox"
                  checked={showCylinderGuide}
                  onChange={(e) => setShowCylinderGuide(e.target.checked)}
                />
                3D Cylinder Guide
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input
                  type="checkbox"
                  checked={showMockTokens}
                  onChange={(e) => setShowMockTokens(e.target.checked)}
                />
                Mock Combat Tokens
              </label>
            </div>
          </div>

          {/* Combat Stage Preview */}
          <div
            style={{
              position: 'relative',
              flex: 1,
              minHeight: 300,
              borderRadius: 10,
              overflow: 'hidden',
              border: '1px solid var(--border)',
              background: 'radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 60%, #090d12 100%)',
            }}
          >
            <FieldCanvas
              vsfPreset={preset}
              playing={playing}
              currentTime={playhead}
              onTimeUpdate={(t) => setPlayhead(t)}
              showCylinderGuide={showCylinderGuide}
            />

            {showMockTokens && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0 10%',
                  pointerEvents: 'none',
                  zIndex: 4,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {['Hero A', 'Hero B'].map((h) => (
                    <div
                      key={h}
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: '50%',
                        border: '3px solid #38bdf8',
                        background: 'rgba(15, 23, 42, 0.85)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        boxShadow: '0 0 14px rgba(56,189,248,0.35)',
                      }}
                    >
                      {h}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {['Monster 1', 'Monster 2'].map((m) => (
                    <div
                      key={m}
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: '50%',
                        border: '3px solid #ef4444',
                        background: 'rgba(15, 23, 42, 0.85)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        boxShadow: '0 0 14px rgba(239,68,68,0.35)',
                      }}
                    >
                      {m}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Panel: Layer Inspector */}
        <aside
          className="card field-editor-panel"
          style={{
            margin: 0,
            padding: 10,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <strong style={{ fontSize: '0.84rem' }}>Inspector</strong>
          {!selectedLayer ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
              Select or add a layer to edit its properties.
            </div>
          ) : (
            <fieldset
              disabled={selectedLayer.locked}
              style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <label style={{ fontSize: '0.75rem' }}>
                Name
                <input
                  type="text"
                  value={selectedLayer.name}
                  onChange={(e) =>
                    updateLayer(selectedLayer.id, (l) => ({ ...l, name: e.target.value }))
                  }
                  style={{ width: '100%' }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <label style={{ fontSize: '0.75rem' }}>
                  Projection
                  <select
                    value={selectedLayer.projection}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        projection: e.target.value as FieldProjectionMode,
                      }))
                    }
                    style={{ width: '100%' }}
                  >
                    {PROJECTION_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ fontSize: '0.75rem' }}>
                  Blend Mode
                  <select
                    value={selectedLayer.blendMode}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        blendMode: e.target.value as FieldBlendMode,
                      }))
                    }
                    style={{ width: '100%' }}
                  >
                    {BLEND_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                <label style={{ fontSize: '0.73rem' }}>
                  Opacity
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={selectedLayer.opacity}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                      }))
                    }
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: '0.73rem' }}>
                  Color
                  <input
                    type="color"
                    value={selectedLayer.color}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({ ...l, color: e.target.value }))
                    }
                    style={{ width: '100%', height: 28 }}
                  />
                </label>
                <label style={{ fontSize: '0.73rem' }}>
                  Seed
                  <input
                    type="number"
                    value={selectedLayer.seed}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        seed: Number(e.target.value) || 1,
                      }))
                    }
                    style={{ width: '100%' }}
                  />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                <label style={{ fontSize: '0.72rem' }}>
                  X
                  <input
                    type="number"
                    step={0.05}
                    value={selectedLayer.transform.x}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        transform: { ...l.transform, x: Number(e.target.value) || 0 },
                      }))
                    }
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: '0.72rem' }}>
                  Y
                  <input
                    type="number"
                    step={0.05}
                    value={selectedLayer.transform.y}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        transform: { ...l.transform, y: Number(e.target.value) || 0 },
                      }))
                    }
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: '0.72rem' }}>
                  Rot°
                  <input
                    type="number"
                    step={5}
                    value={selectedLayer.transform.rotationDeg}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        transform: { ...l.transform, rotationDeg: Number(e.target.value) || 0 },
                      }))
                    }
                    style={{ width: '100%' }}
                  />
                </label>
              </div>

              {/* Type-specific Inspector Controls */}
              {selectedLayer.type === 'particle' && (
                <ParticleInspector
                  layer={selectedLayer}
                  assets={assetList}
                  onChange={(next) => updateLayer(selectedLayer.id, () => next)}
                />
              )}

              {selectedLayer.type === 'matrix' && (
                <MatrixInspector
                  layer={selectedLayer}
                  assets={assetList}
                  onChange={(next) => updateLayer(selectedLayer.id, () => next)}
                />
              )}

              {selectedLayer.type === 'grid' && (
                <GridInspector
                  layer={selectedLayer}
                  onChange={(next) => updateLayer(selectedLayer.id, () => next)}
                />
              )}

              {selectedLayer.type === 'asset' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: '0.75rem' }}>
                    Asset
                    <select
                      value={selectedLayer.assetId}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) =>
                          l.type === 'asset' ? { ...l, assetId: e.target.value } : l
                        )
                      }
                      style={{ width: '100%' }}
                    >
                      <option value="">-- Choose Asset --</option>
                      {assetList.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                    <label style={{ fontSize: '0.72rem' }}>
                      Cols
                      <input
                        type="number"
                        min={1}
                        value={selectedLayer.spriteCols ?? 1}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, (l) =>
                            l.type === 'asset'
                              ? { ...l, spriteCols: Math.max(1, Number(e.target.value) || 1) }
                              : l
                          )
                        }
                        style={{ width: '100%' }}
                      />
                    </label>
                    <label style={{ fontSize: '0.72rem' }}>
                      Rows
                      <input
                        type="number"
                        min={1}
                        value={selectedLayer.spriteRows ?? 1}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, (l) =>
                            l.type === 'asset'
                              ? { ...l, spriteRows: Math.max(1, Number(e.target.value) || 1) }
                              : l
                          )
                        }
                        style={{ width: '100%' }}
                      />
                    </label>
                    <label style={{ fontSize: '0.72rem' }}>
                      FPS
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={selectedLayer.spriteFps ?? 12}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, (l) =>
                            l.type === 'asset'
                              ? { ...l, spriteFps: Math.max(1, Number(e.target.value) || 12) }
                              : l
                          )
                        }
                        style={{ width: '100%' }}
                      />
                    </label>
                  </div>
                </div>
              )}
            </fieldset>
          )}
        </aside>
      </div>

      {/* Bottom Panel: Timeline & Keyframe Sequencer */}
      <footer
        className="card"
        style={{
          margin: '0 8px 8px',
          padding: '8px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 220 }}>
            <strong style={{ fontSize: '0.78rem' }}>Timeline</strong>
            <input
              type="range"
              min={0}
              max={preset.duration}
              step={0.02}
              value={playhead}
              onChange={(e) => {
                setPlaying(false);
                setPlayhead(Number(e.target.value));
              }}
              style={{ flex: 1 }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <select
              value={newKfProp}
              onChange={(e) => setNewKfProp(e.target.value as FieldKeyframeProperty)}
              style={{ fontSize: '0.75rem' }}
            >
              {KF_PROPS.map((p) => (
                <option key={p} value={p}>
                  kf: {p}
                </option>
              ))}
            </select>
            <select
              value={newKfEasing}
              onChange={(e) => setNewKfEasing(e.target.value as FieldEasingMode)}
              style={{ fontSize: '0.75rem' }}
            >
              {EASINGS.map((es) => (
                <option key={es} value={es}>
                  {es}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!selectedLayer}
              onClick={addKeyframeAtPlayhead}
            >
              <Plus size={12} /> Keyframe
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => addTriggerAtPlayhead('burst')}
            >
              <Zap size={12} color="var(--gold)" /> Trigger
            </button>
          </div>
        </div>

        {(preset.keyframes.length > 0 || preset.triggers.length > 0) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.72rem' }}>
            {preset.keyframes.map((kf) => (
              <span
                key={kf.id}
                onClick={() => {
                  setPlaying(false);
                  setPlayhead(kf.time);
                }}
                style={{
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: 'rgba(56, 189, 248, 0.15)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                ◆ {kf.property}@{kf.time.toFixed(2)}s={String(kf.value)}
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: 0 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreset((p) => ({ ...p, keyframes: p.keyframes.filter((k) => k.id !== kf.id) }));
                  }}
                >
                  ×
                </button>
              </span>
            ))}
            {preset.triggers.map((tr) => (
              <span
                key={tr.id}
                onClick={() => {
                  setPlaying(false);
                  setPlayhead(tr.time);
                }}
                style={{
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: 'rgba(250, 204, 21, 0.15)',
                  border: '1px solid rgba(250, 204, 21, 0.35)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                ⚡ {tr.action}@{tr.time.toFixed(2)}s
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: 0 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreset((p) => ({ ...p, triggers: p.triggers.filter((t) => t.id !== tr.id) }));
                  }}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </footer>
    </div>
  );
};

const ParticleInspector: React.FC<{
  layer: FieldParticleLayer;
  assets: FieldAsset[];
  onChange: (next: FieldParticleLayer) => void;
}> = ({ layer, assets, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <label style={{ fontSize: '0.75rem' }}>
      Shape
      <select
        value={layer.shape}
        onChange={(e) => onChange({ ...layer, shape: e.target.value as FieldParticleShape })}
        style={{ width: '100%' }}
      >
        {PARTICLE_SHAPES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
    {layer.shape === 'glyph' && (
      <label style={{ fontSize: '0.75rem' }}>
        Glyph Text
        <input
          type="text"
          value={layer.glyphText ?? '!'}
          maxLength={6}
          onChange={(e) => onChange({ ...layer, glyphText: e.target.value })}
          style={{ width: '100%' }}
        />
      </label>
    )}
    {layer.shape === 'sprite' && (
      <label style={{ fontSize: '0.75rem' }}>
        Sprite Asset
        <select
          value={layer.assetId ?? ''}
          onChange={(e) => onChange({ ...layer, assetId: e.target.value })}
          style={{ width: '100%' }}
        >
          <option value="">-- Choose Sprite --</option>
          {assets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
    )}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      <label style={{ fontSize: '0.72rem' }}>
        Spawn Rate
        <input
          type="number"
          min={0}
          max={500}
          value={layer.spawnRate}
          onChange={(e) => onChange({ ...layer, spawnRate: Number(e.target.value) || 0 })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Burst / Cyl Count
        <input
          type="number"
          min={1}
          max={200}
          value={layer.burstCount}
          onChange={(e) => onChange({ ...layer, burstCount: Math.max(1, Number(e.target.value) || 1) })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Size Start
        <input
          type="number"
          min={1}
          max={128}
          value={layer.sizeStart}
          onChange={(e) => onChange({ ...layer, sizeStart: Number(e.target.value) || 8 })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Size End
        <input
          type="number"
          min={0}
          max={128}
          value={layer.sizeEnd}
          onChange={(e) => onChange({ ...layer, sizeEnd: Number(e.target.value) || 0 })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Color Start
        <input
          type="color"
          value={layer.colorStart}
          onChange={(e) => onChange({ ...layer, colorStart: e.target.value, color: e.target.value })}
          style={{ width: '100%', height: 26 }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Color End
        <input
          type="color"
          value={layer.colorEnd}
          onChange={(e) => onChange({ ...layer, colorEnd: e.target.value })}
          style={{ width: '100%', height: 26 }}
        />
      </label>
    </div>
    {layer.projection === 'cylinder3d' && (
      <label style={{ fontSize: '0.72rem' }}>
        Cylinder Speed
        <input
          type="number"
          step={0.02}
          value={layer.cylinderConfig?.speed ?? 0.2}
          onChange={(e) =>
            onChange({
              ...layer,
              cylinderConfig: {
                perspective: layer.cylinderConfig?.perspective ?? 1650,
                radiusX: layer.cylinderConfig?.radiusX ?? 0.56,
                radiusZ: layer.cylinderConfig?.radiusZ ?? 160,
                speed: Number(e.target.value) || 0,
                verticalSpread: layer.cylinderConfig?.verticalSpread ?? 1.2,
                angleVariance: layer.cylinderConfig?.angleVariance ?? 30,
                stagger: layer.cylinderConfig?.stagger ?? 1,
              },
            })
          }
          style={{ width: '100%' }}
        />
      </label>
    )}
  </div>
);

const MatrixInspector: React.FC<{
  layer: FieldMatrixLayer;
  assets: FieldAsset[];
  onChange: (next: FieldMatrixLayer) => void;
}> = ({ layer, assets, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <label style={{ fontSize: '0.75rem' }}>
      Video / Frame Asset
      <select
        value={layer.assetId}
        onChange={(e) => onChange({ ...layer, assetId: e.target.value })}
        style={{ width: '100%' }}
      >
        <option value="">-- Choose Asset --</option>
        {assets.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      <label style={{ fontSize: '0.72rem' }}>
        Cols
        <input
          type="number"
          min={4}
          max={160}
          value={layer.cols}
          onChange={(e) => onChange({ ...layer, cols: Math.max(4, Number(e.target.value) || 48) })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Rows
        <input
          type="number"
          min={4}
          max={120}
          value={layer.rows}
          onChange={(e) => onChange({ ...layer, rows: Math.max(4, Number(e.target.value) || 27) })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Threshold ({layer.threshold})
        <input
          type="range"
          min={0}
          max={255}
          value={layer.threshold}
          onChange={(e) => onChange({ ...layer, threshold: Number(e.target.value) })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Dot Scale
        <input
          type="number"
          min={0.1}
          max={3}
          step={0.1}
          value={layer.dotScale}
          onChange={(e) => onChange({ ...layer, dotScale: Number(e.target.value) || 0.85 })}
          style={{ width: '100%' }}
        />
      </label>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      <label style={{ fontSize: '0.72rem' }}>
        Cell Shape
        <select
          value={layer.cellShape}
          onChange={(e) => onChange({ ...layer, cellShape: e.target.value as FieldMatrixCellShape })}
          style={{ width: '100%' }}
        >
          {MATRIX_SHAPES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Playback FPS
        <input
          type="number"
          min={1}
          max={60}
          value={layer.fps}
          onChange={(e) => onChange({ ...layer, fps: Math.max(1, Number(e.target.value) || 24) })}
          style={{ width: '100%' }}
        />
      </label>
    </div>
    <label style={{ fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: 6 }}>
      <input
        type="checkbox"
        checked={layer.invertBrightness}
        onChange={(e) => onChange({ ...layer, invertBrightness: e.target.checked })}
      />
      Invert Brightness (Silhouettes)
    </label>
  </div>
);

const GridInspector: React.FC<{
  layer: FieldGridLayer;
  onChange: (next: FieldGridLayer) => void;
}> = ({ layer, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      <label style={{ fontSize: '0.72rem' }}>
        Grid Size
        <input
          type="number"
          min={16}
          max={200}
          value={layer.gridSize}
          onChange={(e) => onChange({ ...layer, gridSize: Math.max(16, Number(e.target.value) || 56) })}
          style={{ width: '100%' }}
        />
      </label>
      <label style={{ fontSize: '0.72rem' }}>
        Ring Radius
        <input
          type="number"
          min={20}
          max={500}
          value={layer.ringRadius}
          onChange={(e) => onChange({ ...layer, ringRadius: Math.max(20, Number(e.target.value) || 176) })}
          style={{ width: '100%' }}
        />
      </label>
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: '0.74rem' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <input
          type="checkbox"
          checked={layer.showGrid}
          onChange={(e) => onChange({ ...layer, showGrid: e.target.checked })}
        />
        Grid
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <input
          type="checkbox"
          checked={layer.showRings}
          onChange={(e) => onChange({ ...layer, showRings: e.target.checked })}
        />
        Rings
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <input
          type="checkbox"
          checked={layer.radialMask}
          onChange={(e) => onChange({ ...layer, radialMask: e.target.checked })}
        />
        Radial Mask
      </label>
    </div>
  </div>
);
