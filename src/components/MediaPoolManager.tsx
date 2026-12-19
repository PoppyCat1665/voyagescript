import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Grid,
  ImagePlus,
  Library,
  Music,
  Paintbrush,
  PaintBucket,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { CustomBgmPlaylist, MediaAsset, ScenarioRules } from '../types/scenario';
import { STARTER_SOUNDS, audioEngine, getBgmIdList } from '../engine/audioEngine';
import { BUILTIN_TEXTURES } from '../data/builtinTextures';
import { SfxBrowserModal } from './SfxBrowserModal';

interface MediaPoolManagerProps {
  mediaPool: MediaAsset[];
  rules?: ScenarioRules;
  onChange: (pool: MediaAsset[]) => void;
  onChangeRules?: (rules: ScenarioRules) => void;
}

const PALETTE = [
  '#1b4332', '#2d6a4f', '#52b788', '#2b3445',
  '#475569', '#94a3b8', '#78350f', '#b45309',
  '#d97706', '#facc15', '#1d4ed8', '#38bdf8',
  '#991b1b', '#ef4444', '#6b21a8', '#f8fafc',
];

export const MediaPoolManager: React.FC<MediaPoolManagerProps> = ({
  mediaPool,
  rules,
  onChange,
  onChangeRules,
}) => {
  const [gridSize, setGridSize] = useState<16 | 32>(16);
  const [pixels, setPixels] = useState<string[]>(() => Array(16 * 16).fill('#2b3445'));
  const [color, setColor] = useState<string>('#52b788');
  const [tool, setTool] = useState<'brush' | 'eraser' | 'bucket'>('brush');
  const [showGrid, setShowGrid] = useState(true);
  const [texName, setTexName] = useState('Custom Ground Tile');
  const [editingTexId, setEditingTexId] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [playingBgmId, setPlayingBgmId] = useState<string | null>(null);

  const texInputRef = useRef<HTMLInputElement>(null);
  const sfxInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const replaceAudioInputRef = useRef<HTMLInputElement>(null);
  const [replacingAudioId, setReplacingAudioId] = useState<string | null>(null);
  const [sfxBrowserOpen, setSfxBrowserOpen] = useState(false);
  const [showBuiltinTextures, setShowBuiltinTextures] = useState(false);
  const [activeBaseSlot, setActiveBaseSlot] = useState<
    'exploreBgmId' | 'battleBgmId' | 'advantageBgmId' | 'disadvantageBgmId' | 'bossBgmId'
  >('exploreBgmId');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);

  useEffect(() => {
    audioEngine.setOverrides(rules?.audioOverrides);
  }, [rules?.audioOverrides]);

  useEffect(() => {
    const up = () => setIsDrawing(false);
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const changeGridSize = (nextSize: 16 | 32) => {
    setGridSize(nextSize);
    setPixels(Array(nextSize * nextSize).fill('#2b3445'));
  };

  const applyToolAt = (idx: number) => {
    if (idx < 0 || idx >= pixels.length) return;
    if (tool === 'brush') {
      setPixels((prev) => {
        if (prev[idx] === color) return prev;
        const copy = [...prev];
        copy[idx] = color;
        return copy;
      });
    } else if (tool === 'eraser') {
      setPixels((prev) => {
        if (prev[idx] === 'transparent') return prev;
        const copy = [...prev];
        copy[idx] = 'transparent';
        return copy;
      });
    } else if (tool === 'bucket') {
      setPixels((prev) => {
        const targetColor = prev[idx];
        if (targetColor === color) return prev;
        const copy = [...prev];
        const stack = [idx];
        const visited = new Set<number>();
        while (stack.length > 0) {
          const cur = stack.pop()!;
          if (visited.has(cur) || copy[cur] !== targetColor) continue;
          visited.add(cur);
          copy[cur] = color;
          const x = cur % gridSize;
          const y = Math.floor(cur / gridSize);
          if (x > 0) stack.push(cur - 1);
          if (x < gridSize - 1) stack.push(cur + 1);
          if (y > 0) stack.push(cur - gridSize);
          if (y < gridSize - 1) stack.push(cur + gridSize);
        }
        return copy;
      });
    }
  };

  const saveDrawnTexture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = gridSize;
    canvas.height = gridSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const c = pixels[y * gridSize + x];
        if (c && c !== 'transparent') {
          ctx.fillStyle = c;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    const dataUrl = canvas.toDataURL('image/png');
    if (editingTexId) {
      onChange(
        mediaPool.map((m) =>
          m.id === editingTexId
            ? { ...m, name: texName.trim() || m.name, mimeType: 'image/png', dataUrl }
            : m
        )
      );
      setEditingTexId(null);
      setTexName('Custom Ground Tile');
      return;
    }
    const asset: MediaAsset = {
      id: `tex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: texName.trim() || 'Drawn Texture',
      kind: 'texture',
      mimeType: 'image/png',
      dataUrl,
      createdAt: new Date().toISOString(),
    };
    onChange([...mediaPool, asset]);
  };

  const loadTextureForEdit = (asset: MediaAsset) => {
    const img = new Image();
    img.onload = () => {
      const targetSize: 16 | 32 = img.width >= 24 || img.height >= 24 ? 32 : 16;
      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, targetSize, targetSize);
      const data = ctx.getImageData(0, 0, targetSize, targetSize).data;
      const nextPixels: string[] = [];
      const toHex = (n: number) => n.toString(16).padStart(2, '0');
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 16) {
          nextPixels.push('transparent');
        } else {
          nextPixels.push(`#${toHex(data[i])}${toHex(data[i + 1])}${toHex(data[i + 2])}`);
        }
      }
      setGridSize(targetSize);
      setPixels(nextPixels);
      setTexName(asset.name);
      setEditingTexId(asset.id);
    };
    img.src = asset.dataUrl;
  };

  const renameAsset = (id: string, nextName: string) => {
    onChange(mediaPool.map((m) => (m.id === id ? { ...m, name: nextName } : m)));
  };

  const handleFileUpload = async (files: FileList | null, targetKind: 'texture' | 'sfx' | 'music') => {
    if (!files || files.length === 0) return;
    const isValid = (file: File) => {
      if (targetKind === 'texture') {
        return file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(file.name);
      }
      return file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(file.name);
    };

    const readOne = (file: File, index: number): Promise<MediaAsset | null> =>
      new Promise((resolve) => {
        if (!isValid(file)) {
          resolve(null);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result !== 'string') {
            resolve(null);
            return;
          }
          const prefix = targetKind === 'texture' ? 'tex' : targetKind === 'sfx' ? 'sfx' : 'bgm';
          resolve({
            id: `${prefix}_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 5)}`,
            name: file.name.replace(/\.[^.]+$/, ''),
            kind: targetKind,
            mimeType: file.type || (targetKind === 'texture' ? 'image/png' : 'audio/mpeg'),
            dataUrl: reader.result,
            createdAt: new Date().toISOString(),
          });
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });

    const results = await Promise.all(Array.from(files).map((f, i) => readOne(f, i)));
    const added = results.filter((a): a is MediaAsset => a !== null);
    if (added.length > 0) {
      onChange([...mediaPool, ...added]);
    }
  };

  const handleReplaceAudio = (files: FileList | null) => {
    if (!files || files.length === 0 || !replacingAudioId) return;
    const file = files[0];
    const isAudioExt = /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i.test(file.name);
    if (!file.type.startsWith('audio/') && !isAudioExt) return;
    const targetId = replacingAudioId;
    setReplacingAudioId(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      onChange(
        mediaPool.map((m) =>
          m.id === targetId
            ? {
                ...m,
                mimeType: file.type || 'audio/mpeg',
                dataUrl: reader.result as string,
              }
            : m
        )
      );
    };
    reader.readAsDataURL(file);
  };

  const textures = mediaPool.filter((a) => a.kind === 'texture');
  const sfxList = mediaPool.filter((a) => a.kind === 'sfx' || a.kind === 'audio');
  const musicList = mediaPool.filter((a) => a.kind === 'music' || a.kind === 'audio');
  const allAudioList = mediaPool.filter((a) => a.kind === 'sfx' || a.kind === 'music' || a.kind === 'audio');
  const starterBgms = STARTER_SOUNDS.filter((s) => s.kind === 'bgm');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Row: Pixel Art Texture Painter + Upload */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)' }}>
              <Paintbrush size={15} /> Draw Tile Texture
            </strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${gridSize === 16 ? 'btn-primary' : ''}`}
                onClick={() => changeGridSize(16)}
              >
                16×16
              </button>
              <button
                type="button"
                className={`btn btn-sm ${gridSize === 32 ? 'btn-primary' : ''}`}
                onClick={() => changeGridSize(32)}
              >
                32×32
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            <button type="button" className={`btn btn-sm ${tool === 'brush' ? 'btn-primary' : ''}`} onClick={() => setTool('brush')}>
              <Paintbrush size={12} /> Brush
            </button>
            <button type="button" className={`btn btn-sm ${tool === 'bucket' ? 'btn-primary' : ''}`} onClick={() => setTool('bucket')}>
              <PaintBucket size={12} /> Fill
            </button>
            <button type="button" className={`btn btn-sm ${tool === 'eraser' ? 'btn-primary' : ''}`} onClick={() => setTool('eraser')}>
              <Eraser size={12} /> Eraser
            </button>
            <button type="button" className={`btn btn-sm ${showGrid ? 'btn-primary' : ''}`} onClick={() => setShowGrid((g) => !g)}>
              <Grid size={12} /> Grid
            </button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setPixels(Array(gridSize * gridSize).fill('#2b3445'))}>
              Clear
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  if (tool === 'eraser') setTool('brush');
                }}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 4,
                  background: c,
                  border: color === c ? '2px solid #fff' : '1px solid rgba(255,255,255,0.25)',
                  cursor: 'pointer',
                }}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => {
                setColor(e.target.value);
                if (tool === 'eraser') setTool('brush');
              }}
              title="Custom Color"
              style={{ width: 28, height: 24, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
              width: 256,
              height: 256,
              border: '1px solid var(--border)',
              background: '#0b0f14',
              userSelect: 'none',
              touchAction: 'none',
              marginBottom: 10,
            }}
          >
            {pixels.map((px, idx) => (
              <div
                key={idx}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsDrawing(true);
                  applyToolAt(idx);
                }}
                onPointerEnter={() => {
                  if (isDrawing && tool !== 'bucket') applyToolAt(idx);
                }}
                style={{
                  background: px === 'transparent' ? 'transparent' : px,
                  borderRight: showGrid ? '1px solid rgba(255,255,255,0.06)' : 'none',
                  borderBottom: showGrid ? '1px solid rgba(255,255,255,0.06)' : 'none',
                  cursor: 'crosshair',
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              style={{ flex: 1, minWidth: 140 }}
              value={texName}
              onChange={(e) => setTexName(e.target.value)}
              placeholder="Texture name..."
            />
            <button type="button" className="btn btn-sm btn-primary" onClick={saveDrawnTexture}>
              <ImagePlus size={13} /> {editingTexId ? 'Update Texture' : 'Save to Pool'}
            </button>
            {editingTexId && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setEditingTexId(null);
                  setTexName('Custom Ground Tile');
                }}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </div>

        {/* Upload + Media Pool Textures & Separate SFX / Music */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--cyan)' }}>
              <Upload size={15} /> Media Pool (Textures, SFX &amp; Music)
            </strong>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <input
                ref={texInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleFileUpload(e.target.files, 'texture');
                  e.target.value = '';
                }}
              />
              <input
                ref={sfxInputRef}
                type="file"
                accept="audio/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleFileUpload(e.target.files, 'sfx');
                  e.target.value = '';
                }}
              />
              <input
                ref={musicInputRef}
                type="file"
                accept="audio/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleFileUpload(e.target.files, 'music');
                  e.target.value = '';
                }}
              />
              <input
                ref={replaceAudioInputRef}
                type="file"
                accept="audio/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  handleReplaceAudio(e.target.files);
                  e.target.value = '';
                }}
              />
              <button type="button" className="btn btn-sm" onClick={() => texInputRef.current?.click()} title="Upload one or more image textures">
                <Upload size={12} /> + Textures
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ borderColor: 'rgba(34, 211, 238, 0.45)', color: 'var(--cyan)' }}
                onClick={() => setSfxBrowserOpen(true)}
                title="Browse CC0 SFX library, Internet Archive, or synthesize WAV SFX (no API key)"
              >
                <Library size={12} /> Browse / Synth SFX
              </button>
              <button type="button" className="btn btn-sm" onClick={() => sfxInputRef.current?.click()} title="Upload one or more SFX audio files">
                <Volume2 size={12} color="var(--cyan)" /> + SFX
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => musicInputRef.current?.click()} title="Upload one or more Music / BGM tracks">
                <Music size={12} /> + Music
              </button>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)' }}>
            Select multiple files at once to batch upload Textures, SFX, or Music, rename/edit anytime, and replace audio files without breaking references.
          </p>

          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6 }}>Textures ({textures.length})</div>
            {textures.length === 0 ? (
              <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>No custom textures yet — draw one on the left or upload an image!</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 8 }}>
                {textures.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      padding: 6,
                      borderRadius: 8,
                      background: editingTexId === t.id ? 'rgba(250, 204, 21, 0.12)' : 'var(--surface-2)',
                      border: `1px solid ${editingTexId === t.id ? 'var(--gold)' : 'var(--border)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <img
                      src={t.dataUrl}
                      alt={t.name}
                      style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4, imageRendering: 'pixelated' }}
                    />
                    <input
                      type="text"
                      value={t.name}
                      onChange={(e) => renameAsset(t.id, e.target.value)}
                      style={{ width: '100%', fontSize: '0.72rem', padding: '2px 5px', textAlign: 'center' }}
                      title="Rename texture"
                    />
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ padding: '2px 6px', fontSize: '0.68rem' }}
                        onClick={() => loadTextureForEdit(t)}
                        title="Edit pixels in painter"
                      >
                        <Pencil size={11} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        style={{ padding: '2px 6px', fontSize: '0.68rem' }}
                        onClick={() => {
                          if (editingTexId === t.id) setEditingTexId(null);
                          onChange(mediaPool.filter((m) => m.id !== t.id));
                        }}
                        title="Delete texture"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className={`btn btn-sm ${showBuiltinTextures ? 'btn-primary' : ''}`}
                onClick={() => setShowBuiltinTextures((v) => !v)}
              >
                <Library size={12} /> Built-in TCS Pixel Textures ({BUILTIN_TEXTURES.length}) {showBuiltinTextures ? '▲' : '▼'}
              </button>
              {showBuiltinTextures && (
                <div
                  style={{
                    marginTop: 8,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))',
                    gap: 8,
                    maxHeight: 260,
                    overflowY: 'auto',
                    padding: 6,
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {BUILTIN_TEXTURES.map((bt) => {
                    const inPool = mediaPool.some((m) => m.id === bt.id || m.name === bt.name);
                    return (
                      <div
                        key={bt.id}
                        style={{
                          padding: 6,
                          borderRadius: 8,
                          background: 'rgba(15, 23, 42, 0.72)',
                          border: '1px solid var(--border)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <img
                          src={bt.dataUrl}
                          alt={bt.name}
                          style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 4, imageRendering: 'pixelated' }}
                        />
                        <div style={{ fontSize: '0.7rem', textAlign: 'center', color: '#e2e8f0', lineHeight: 1.2 }}>
                          {bt.name}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '2px 6px', fontSize: '0.66rem' }}
                          onClick={() => {
                            const cloned: MediaAsset = {
                              ...bt,
                              id: `tex_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                              createdAt: new Date().toISOString(),
                            };
                            onChange([...mediaPool, cloned]);
                            loadTextureForEdit(cloned);
                          }}
                          title="Copy into Scenario Media Pool & edit pixels"
                        >
                          <Plus size={10} /> {inPool ? 'Copy Again' : 'Remix in Pool'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Separate SFX & Music Lists */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6, color: 'var(--cyan)' }}>
                Sound Effects / SFX ({sfxList.length})
              </div>
              {sfxList.length === 0 ? (
                <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>No custom SFX uploaded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {sfxList.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 8px',
                        borderRadius: 6,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <input
                        type="text"
                        value={a.name}
                        onChange={(e) => renameAsset(a.id, e.target.value)}
                        style={{ flex: 1, minWidth: 90, fontSize: '0.76rem', padding: '2px 6px' }}
                      />
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="btn btn-sm" onClick={() => audioEngine.playSound(a.id, mediaPool)}>
                          <Play size={11} /> Test
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            const mime = a.dataUrl.match(/^data:([^;]+);/)?.[1] ?? 'audio/mpeg';
                            const ext = mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : mime.includes('webm') ? 'webm' : mime.includes('flac') ? 'flac' : 'mp3';
                            const safeName = (a.name || a.id).replace(/[^a-zA-Z0-9._-]+/g, '_');
                            const link = document.createElement('a');
                            link.href = a.dataUrl;
                            link.download = `${safeName}.${ext}`;
                            document.body.appendChild(link);
                            link.click();
                            link.remove();
                          }}
                          title="Download audio file"
                        >
                          <Download size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setReplacingAudioId(a.id);
                            replaceAudioInputRef.current?.click();
                          }}
                          title="Replace audio file"
                        >
                          <RefreshCw size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => onChange(mediaPool.filter((m) => m.id !== a.id))}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6, color: '#d8b4fe' }}>
                Music / BGM Tracks ({musicList.length})
              </div>
              {musicList.length === 0 ? (
                <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>No custom music uploaded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {musicList.map((a) => (
                    <div
                      key={a.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 8px',
                        borderRadius: 6,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <input
                        type="text"
                        value={a.name}
                        onChange={(e) => renameAsset(a.id, e.target.value)}
                        style={{ flex: 1, minWidth: 90, fontSize: '0.76rem', padding: '2px 6px' }}
                      />
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            if (playingBgmId === a.id) {
                              audioEngine.stopBgm();
                              setPlayingBgmId(null);
                            } else {
                              audioEngine.startBgm(a.id, mediaPool);
                              setPlayingBgmId(a.id);
                            }
                          }}
                        >
                          {playingBgmId === a.id ? <Square size={11} /> : <Play size={11} />}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            const mime = a.dataUrl.match(/^data:([^;]+);/)?.[1] ?? 'audio/mpeg';
                            const ext = mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : mime.includes('webm') ? 'webm' : mime.includes('flac') ? 'flac' : 'mp3';
                            const safeName = (a.name || a.id).replace(/[^a-zA-Z0-9._-]+/g, '_');
                            const link = document.createElement('a');
                            link.href = a.dataUrl;
                            link.download = `${safeName}.${ext}`;
                            document.body.appendChild(link);
                            link.click();
                            link.remove();
                          }}
                          title="Download audio file"
                        >
                          <Download size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setReplacingAudioId(a.id);
                            replaceAudioInputRef.current?.click();
                          }}
                          title="Replace audio file"
                        >
                          <RefreshCw size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => onChange(mediaPool.filter((m) => m.id !== a.id))}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Base Scenario Music + Custom Playlists */}
      {rules && onChangeRules && (() => {
        const allOptions = [
          ...starterBgms.map((s) => ({ id: s.id, label: s.name })),
          ...musicList.map((m) => ({ id: m.id, label: m.name })),
        ];
        const resolveTrackLabel = (id: string) =>
          allOptions.find((o) => o.id === id)?.label ?? id;

        const baseSlots = [
          { key: 'exploreBgmId' as const, listKey: 'exploreBgmIds' as const, shortLabel: 'Explore', label: 'Base Explore Music', fallback: 'bgm_dungeon' },
          { key: 'battleBgmId' as const, listKey: 'battleBgmIds' as const, shortLabel: 'Normal Battle', label: 'Normal Battle Music', fallback: 'bgm_battle' },
          { key: 'advantageBgmId' as const, listKey: 'advantageBgmIds' as const, shortLabel: 'Advantage', label: 'Advantage / Ambush Music', fallback: 'bgm_advantage' },
          { key: 'disadvantageBgmId' as const, listKey: 'disadvantageBgmIds' as const, shortLabel: 'Disadvantage', label: 'Disadvantage / Caught Music', fallback: 'bgm_disadvantage' },
          { key: 'bossBgmId' as const, listKey: 'bossBgmIds' as const, shortLabel: 'Boss', label: 'Boss Battle Music', fallback: 'bgm_boss' },
        ];
        const currentSlot = baseSlots.find((s) => s.key === activeBaseSlot) ?? baseSlots[0];
        const selected = getBgmIdList(rules[currentSlot.listKey], rules[currentSlot.key]);
        const availableToAdd = allOptions.filter((o) => !selected.includes(o.id));

        const setSlotTracks = (next: string[]) => {
          onChangeRules({
            ...rules,
            [currentSlot.listKey]: next.length > 0 ? next : undefined,
            [currentSlot.key]: next[0] || undefined,
          });
        };

        const customPlaylists: CustomBgmPlaylist[] = rules.customPlaylists ?? [];
        const activePlaylist =
          customPlaylists.find((p) => p.id === selectedPlaylistId) ?? customPlaylists[0] ?? null;

        const updatePlaylists = (next: CustomBgmPlaylist[]) => {
          onChangeRules({
            ...rules,
            customPlaylists: next.length > 0 ? next : undefined,
          });
        };

        const addNewPlaylist = () => {
          const nextPl: CustomBgmPlaylist = {
            id: `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            name: `Playlist ${customPlaylists.length + 1}`,
            trackIds: [],
          };
          updatePlaylists([...customPlaylists, nextPl]);
          setSelectedPlaylistId(nextPl.id);
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Compact Base Scenario Music */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)' }}>
                  <Music size={15} /> Base Scenario Music
                </strong>
                <span style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
                  Multi-track categories pick 1 track at random per map/encounter.
                </span>
              </div>

              {/* Category Tabs */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {baseSlots.map((slot) => {
                  const count = getBgmIdList(rules[slot.listKey], rules[slot.key]).length;
                  const isActive = slot.key === currentSlot.key;
                  return (
                    <button
                      key={slot.key}
                      type="button"
                      className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
                      onClick={() => setActiveBaseSlot(slot.key)}
                      style={{ fontSize: '0.76rem' }}
                    >
                      {slot.shortLabel}
                      <span
                        className="badge"
                        style={{
                          marginLeft: 2,
                          padding: '1px 5px',
                          fontSize: '0.68rem',
                          background: isActive ? 'rgba(0,0,0,0.28)' : 'var(--surface-2)',
                        }}
                      >
                        {count || 'def'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Category Tracks + Add Dropdown */}
              <div
                style={{
                  padding: 10,
                  borderRadius: 8,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{currentSlot.label}</span>
                  <span style={{ fontSize: '0.72rem', color: selected.length > 1 ? '#fde047' : 'var(--muted)' }}>
                    {selected.length === 0
                      ? `Default (${currentSlot.fallback})`
                      : selected.length === 1
                        ? '1 track · loops'
                        : `${selected.length} tracks · random loop`}
                  </span>
                </div>

                {selected.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {selected.map((id) => (
                      <span
                        key={id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '3px 8px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          background: 'rgba(250, 204, 21, 0.14)',
                          border: '1px solid rgba(250, 204, 21, 0.45)',
                          color: '#fde047',
                        }}
                      >
                        {resolveTrackLabel(id)}
                        <button
                          type="button"
                          onClick={() => setSlotTracks(selected.filter((x) => x !== id))}
                          title="Remove track"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#fde047',
                            cursor: 'pointer',
                            padding: 0,
                            display: 'inline-flex',
                          }}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setSlotTracks([...selected, e.target.value]);
                    }}
                    style={{ flex: 1, minWidth: 180, fontSize: '0.78rem' }}
                    disabled={availableToAdd.length === 0}
                  >
                    <option value="">
                      {availableToAdd.length === 0 ? 'All tracks added' : '+ Add track to this category...'}
                    </option>
                    {availableToAdd.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {selected.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setSlotTracks([])}
                      style={{ fontSize: '0.74rem' }}
                    >
                      Reset to Default
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Custom Playlists (Selectable in Maps & Monster Battles) */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <div>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#d8b4fe' }}>
                    <Music size={15} /> Custom Playlists ({customPlaylists.length})
                  </strong>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 2 }}>
                    Assign a playlist to any Map or Monster Battle in Map Editor — picks 1 track at random to loop.
                  </div>
                </div>
                <button type="button" className="btn btn-sm btn-primary" onClick={addNewPlaylist}>
                  <Plus size={13} /> New Playlist
                </button>
              </div>

              {customPlaylists.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)', padding: '6px 0' }}>
                  No custom playlists yet. Click <strong>New Playlist</strong> to group tracks for specific maps or battles.
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    {customPlaylists.map((pl) => {
                      const isActive = activePlaylist?.id === pl.id;
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
                          onClick={() => setSelectedPlaylistId(pl.id)}
                          style={{ fontSize: '0.76rem' }}
                        >
                          {pl.name}
                          <span
                            className="badge"
                            style={{
                              marginLeft: 2,
                              padding: '1px 5px',
                              fontSize: '0.68rem',
                              background: isActive ? 'rgba(0,0,0,0.28)' : 'var(--surface-2)',
                            }}
                          >
                            {pl.trackIds.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activePlaylist && (() => {
                    const plAvailable = allOptions.filter((o) => !activePlaylist.trackIds.includes(o.id));
                    const updateActivePl = (patch: Partial<CustomBgmPlaylist>) => {
                      updatePlaylists(
                        customPlaylists.map((p) => (p.id === activePlaylist.id ? { ...p, ...patch } : p))
                      );
                    };
                    return (
                      <div
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <input
                            type="text"
                            value={activePlaylist.name}
                            onChange={(e) => updateActivePl({ name: e.target.value })}
                            placeholder="Playlist name"
                            style={{ flex: 1, minWidth: 150, fontSize: '0.8rem', padding: '4px 8px' }}
                          />
                          {activePlaylist.trackIds.length > 0 && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                const previewKey = `pl_preview:${activePlaylist.id}`;
                                if (playingBgmId === previewKey) {
                                  audioEngine.stopBgm();
                                  setPlayingBgmId(null);
                                } else {
                                  const pick =
                                    activePlaylist.trackIds[
                                      Math.floor(Math.random() * activePlaylist.trackIds.length)
                                    ];
                                  audioEngine.startBgm(pick, mediaPool);
                                  setPlayingBgmId(previewKey);
                                }
                              }}
                              title="Preview random track from this playlist"
                            >
                              {playingBgmId === `pl_preview:${activePlaylist.id}` ? (
                                <Square size={12} />
                              ) : (
                                <Play size={12} />
                              )}{' '}
                              Preview
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              const remaining = customPlaylists.filter((p) => p.id !== activePlaylist.id);
                              updatePlaylists(remaining);
                              setSelectedPlaylistId(remaining[0]?.id ?? null);
                            }}
                            title="Delete playlist"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>

                        {activePlaylist.trackIds.length === 0 ? (
                          <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                            Empty playlist — add one or more tracks below.
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {activePlaylist.trackIds.map((id) => (
                              <span
                                key={id}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  padding: '3px 8px',
                                  borderRadius: 999,
                                  fontSize: '0.75rem',
                                  background: 'rgba(168, 85, 247, 0.16)',
                                  border: '1px solid rgba(168, 85, 247, 0.45)',
                                  color: '#e9d5ff',
                                }}
                              >
                                {resolveTrackLabel(id)}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateActivePl({
                                      trackIds: activePlaylist.trackIds.filter((x) => x !== id),
                                    })
                                  }
                                  title="Remove track"
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#e9d5ff',
                                    cursor: 'pointer',
                                    padding: 0,
                                    display: 'inline-flex',
                                  }}
                                >
                                  <X size={12} />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              updateActivePl({ trackIds: [...activePlaylist.trackIds, e.target.value] });
                            }
                          }}
                          style={{ fontSize: '0.78rem' }}
                          disabled={plAvailable.length === 0}
                        >
                          <option value="">
                            {plAvailable.length === 0 ? 'All tracks added' : '+ Add track to playlist...'}
                          </option>
                          {plAvailable.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Starter Default Sounds */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#86efac' }}>
            <Volume2 size={15} /> Starter Default Sounds (Built-in Synth SFX &amp; BGM)
          </strong>
          {playingBgmId && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => {
                audioEngine.stopBgm();
                setPlayingBgmId(null);
              }}
            >
              <Square size={11} /> Stop BGM
            </button>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
          {STARTER_SOUNDS.map((s) => (
            <div
              key={s.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: '6px 10px',
                borderRadius: 8,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  {s.name}{' '}
                  <span className={`badge ${s.kind === 'bgm' ? 'badge-purple' : 'badge-cyan'}`} style={{ fontSize: '0.62rem' }}>
                    {s.kind.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                  <code>{s.id}</code> • {s.description}
                </div>
                {rules && onChangeRules && (
                  <select
                    value={rules.audioOverrides?.[s.id] ?? ''}
                    onChange={(e) => {
                      const next = { ...(rules.audioOverrides ?? {}) };
                      if (e.target.value) next[s.id] = e.target.value;
                      else delete next[s.id];
                      onChangeRules({ ...rules, audioOverrides: next });
                    }}
                    style={{ marginTop: 4, fontSize: '0.7rem', padding: '2px 5px', width: '100%' }}
                    title="Override this default sound slot with a custom audio asset"
                  >
                    <option value="">Built-in Synth</option>
                    {allAudioList.map((a) => (
                      <option key={a.id} value={a.id}>
                        Override: {a.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  if (s.kind === 'bgm') {
                    if (playingBgmId === s.id) {
                      audioEngine.stopBgm();
                      setPlayingBgmId(null);
                    } else {
                      audioEngine.startBgm(s.id, mediaPool);
                      setPlayingBgmId(s.id);
                    }
                  } else {
                    audioEngine.playSound(s.id, mediaPool);
                  }
                }}
              >
                {s.kind === 'bgm' && playingBgmId === s.id ? <Square size={11} /> : <Play size={11} />}
              </button>
            </div>
          ))}
        </div>
      </div>

      <SfxBrowserModal
        open={sfxBrowserOpen}
        onClose={() => setSfxBrowserOpen(false)}
        existingIds={new Set(mediaPool.map((m) => m.id))}
        onImportAsset={(asset) => onChange([...mediaPool, asset])}
      />
    </div>
  );
};
