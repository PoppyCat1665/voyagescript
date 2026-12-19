import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Globe,
  Library,
  Loader2,
  Play,
  Plus,
  Search,
  Shuffle,
  Sliders,
  Square,
  X,
} from 'lucide-react';
import type { MediaAsset } from '../types/scenario';
import {
  CC0_SFX_CATALOG,
  SYNTH_PRESETS,
  blobToDataUrl,
  fetchArchiveAudioFiles,
  fetchAudioBlob,
  sanitizeSfxId,
  searchInternetArchiveAudio,
  synthesizeSfxWav,
  type ArchiveAudioFile,
  type ArchiveAudioItem,
  type CuratedSfxEntry,
  type SfxCategory,
  type SynthPresetId,
} from '../engine/sfxLibrary';

interface SfxBrowserModalProps {
  open: boolean;
  onClose: () => void;
  existingIds: Set<string>;
  onImportAsset: (asset: MediaAsset) => void;
}

type BrowserTab = 'cc0' | 'archive' | 'synth';

const CATEGORY_LABELS: { id: 'all' | SfxCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'combat', label: 'Combat' },
  { id: 'magic', label: 'Magic' },
  { id: 'footsteps', label: 'Footsteps' },
  { id: 'ui', label: 'UI' },
  { id: 'ambient', label: 'Ambient' },
];

export function SfxBrowserModal({
  open,
  onClose,
  existingIds,
  onImportAsset,
}: SfxBrowserModalProps) {
  const [tab, setTab] = useState<BrowserTab>('cc0');
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // CC0 Library state
  const [cc0Query, setCc0Query] = useState('');
  const [cc0Category, setCc0Category] = useState<'all' | SfxCategory>('all');
  const [customIds, setCustomIds] = useState<Record<string, string>>({});

  // Internet Archive state
  const [archiveQuery, setArchiveQuery] = useState('sword slash');
  const [archiveSearching, setArchiveSearching] = useState(false);
  const [archiveResults, setArchiveResults] = useState<ArchiveAudioItem[]>([]);
  const [archiveFilesById, setArchiveFilesById] = useState<Record<string, ArchiveAudioFile[]>>({});
  const [archiveLoadingId, setArchiveLoadingId] = useState<string | null>(null);

  // Offline Synth state
  const [synthPreset, setSynthPreset] = useState<SynthPresetId>('hit');
  const [synthPitch, setSynthPitch] = useState<number>(1.0);
  const [synthDecay, setSynthDecay] = useState<number>(0.22);
  const [synthSeed, setSynthSeed] = useState<number>(1337);
  const [synthImportId, setSynthImportId] = useState<string>('synth_hit');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthObjectUrlRef = useRef<string | null>(null);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (synthObjectUrlRef.current) {
      URL.revokeObjectURL(synthObjectUrlRef.current);
      synthObjectUrlRef.current = null;
    }
    setPlayingKey(null);
  };

  useEffect(() => {
    if (!open) {
      stopPreview();
    }
    return () => {
      stopPreview();
    };
  }, [open]);

  const playUrlPreview = (key: string, url: string) => {
    if (playingKey === key) {
      stopPreview();
      return;
    }
    stopPreview();
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingKey(key);
    audio.onended = () => {
      if (audioRef.current === audio) {
        setPlayingKey(null);
        audioRef.current = null;
      }
    };
    audio.onerror = () => {
      if (audioRef.current === audio) {
        setPlayingKey(null);
        audioRef.current = null;
      }
      setStatusMsg({ text: 'Could not stream preview for this audio file.', isError: true });
    };
    audio.play().catch(() => {
      setPlayingKey(null);
      setStatusMsg({ text: 'Playback blocked or stream unavailable.', isError: true });
    });
  };

  const playSynthPreview = () => {
    const key = 'synth_preview';
    if (playingKey === key) {
      stopPreview();
      return;
    }
    stopPreview();
    const blob = synthesizeSfxWav({
      preset: synthPreset,
      pitch: synthPitch,
      decay: synthDecay,
      seed: synthSeed,
    });
    const url = URL.createObjectURL(blob);
    synthObjectUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingKey(key);
    audio.onended = () => {
      stopPreview();
    };
    audio.play().catch(() => {
      stopPreview();
    });
  };

  const filteredCc0 = useMemo(() => {
    const q = cc0Query.trim().toLowerCase();
    return CC0_SFX_CATALOG.filter((item) => {
      if (cc0Category !== 'all' && item.category !== cc0Category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.tags.some((t) => t.includes(q))
      );
    });
  }, [cc0Query, cc0Category]);

  const getEditableId = (key: string, fallback: string) =>
    customIds[key] !== undefined ? customIds[key] : fallback;

  const setEditableId = (key: string, val: string) => {
    setCustomIds((prev) => ({ ...prev, [key]: val }));
  };

  const handleImportCc0 = async (item: CuratedSfxEntry) => {
    const key = `cc0:${item.id}`;
    setBusyKey(key);
    setStatusMsg(null);
    try {
      const { blob, mimeType } = await fetchAudioBlob(item.url);
      const dataUrl = await blobToDataUrl(blob);
      const cleanId = sanitizeSfxId(getEditableId(key, item.id), existingIds);
      onImportAsset({
        id: cleanId,
        name: cleanId,
        kind: item.category === 'ambient' ? 'music' : 'sfx',
        mimeType: mimeType || item.mimeType,
        dataUrl,
        createdAt: new Date().toISOString(),
      });
      setStatusMsg({
        text: `Imported "${cleanId}" (${item.category === 'ambient' ? 'Music/Loop' : 'SFX'}) into scenario!`,
      });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Failed to download CC0 audio.',
        isError: true,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleArchiveSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? archiveQuery).trim();
    if (!q) return;
    if (overrideQuery !== undefined) setArchiveQuery(overrideQuery);
    setArchiveSearching(true);
    setStatusMsg(null);
    try {
      const docs = await searchInternetArchiveAudio(q, 12);
      setArchiveResults(docs);
      if (docs.length === 0) {
        setStatusMsg({ text: `No public-domain audio found on Internet Archive for "${q}".` });
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Internet Archive search failed.',
        isError: true,
      });
    } finally {
      setArchiveSearching(false);
    }
  };

  const handleLoadArchiveFiles = async (identifier: string) => {
    if (archiveFilesById[identifier]) return;
    setArchiveLoadingId(identifier);
    setStatusMsg(null);
    try {
      const files = await fetchArchiveAudioFiles(identifier);
      setArchiveFilesById((prev) => ({ ...prev, [identifier]: files }));
      if (files.length === 0) {
        setStatusMsg({ text: `No .mp3/.ogg/.wav clips under 8 MB found in "${identifier}".` });
      }
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Could not inspect Internet Archive files.',
        isError: true,
      });
    } finally {
      setArchiveLoadingId(null);
    }
  };

  const handleImportArchiveFile = async (item: ArchiveAudioItem, file: ArchiveAudioFile) => {
    const key = `ia:${item.identifier}:${file.name}`;
    setBusyKey(key);
    setStatusMsg(null);
    try {
      const { blob, mimeType } = await fetchAudioBlob(file.url);
      const dataUrl = await blobToDataUrl(blob);
      const fallback = file.name.replace(/\.[^.]+$/, '');
      const cleanId = sanitizeSfxId(getEditableId(key, fallback), existingIds);
      onImportAsset({
        id: cleanId,
        name: cleanId,
        kind: 'sfx',
        mimeType: mimeType || file.mimeType,
        dataUrl,
        createdAt: new Date().toISOString(),
      });
      setStatusMsg({ text: `Imported "${cleanId}" from Internet Archive into scenario!` });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Failed to fetch Internet Archive audio.',
        isError: true,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleImportSynth = async () => {
    setBusyKey('synth_import');
    setStatusMsg(null);
    try {
      const blob = synthesizeSfxWav({
        preset: synthPreset,
        pitch: synthPitch,
        decay: synthDecay,
        seed: synthSeed,
      });
      const dataUrl = await blobToDataUrl(blob);
      const cleanId = sanitizeSfxId(synthImportId, existingIds);
      onImportAsset({
        id: cleanId,
        name: cleanId,
        kind: 'sfx',
        mimeType: 'audio/wav',
        dataUrl,
        createdAt: new Date().toISOString(),
      });
      setStatusMsg({ text: `Synthesized & imported "${cleanId}" (.wav) into scenario!` });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Failed to synthesize WAV.',
        isError: true,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDownloadSynthWav = () => {
    const blob = synthesizeSfxWav({
      preset: synthPreset,
      pitch: synthPitch,
      decay: synthDecay,
      seed: synthSeed,
    });
    const cleanId = sanitizeSfxId(synthImportId);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanId}.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(6, 8, 16, 0.78)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: 'min(860px, 100%)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          overflow: 'hidden',
          border: '1px solid rgba(34, 211, 238, 0.35)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Library size={17} color="var(--cyan)" /> Direct SFX Browser &amp; Synth Importer
              <span className="badge badge-emerald" style={{ fontSize: '0.68rem' }}>
                Zero API Key
              </span>
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--muted)' }}>
              Preview and import CC0 sounds, Internet Archive public-domain clips, or offline synthesized WAVs directly into your scenario.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close SFX browser">
            <X size={14} /> Close
          </button>
        </div>

        {/* Source Tabs */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'cc0' ? 'btn-primary' : ''}`}
            onClick={() => setTab('cc0')}
          >
            <Library size={13} /> CC0 Game Library ({CC0_SFX_CATALOG.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'archive' ? 'btn-primary' : ''}`}
            onClick={() => setTab('archive')}
          >
            <Globe size={13} /> Online Search (Internet Archive)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'synth' ? 'btn-primary' : ''}`}
            onClick={() => setTab('synth')}
          >
            <Sliders size={13} /> Offline Synth (jsfxr)
          </button>
        </div>

        {statusMsg && (
          <div
            style={{
              padding: '6px 10px',
              borderRadius: 6,
              fontSize: '0.78rem',
              background: statusMsg.isError ? 'rgba(239, 68, 68, 0.14)' : 'rgba(16, 185, 129, 0.14)',
              border: `1px solid ${statusMsg.isError ? 'rgba(239, 68, 68, 0.45)' : 'rgba(16, 185, 129, 0.45)'}`,
              color: statusMsg.isError ? '#fca5a5' : '#6ee7b7',
            }}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Tab Body */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
          {tab === 'cc0' && (
            <>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <Search
                    size={13}
                    style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }}
                  />
                  <input
                    type="text"
                    value={cc0Query}
                    onChange={(e) => setCc0Query(e.target.value)}
                    placeholder="Search tags: sword, magic, heal, step, click, portal..."
                    style={{ width: '100%', paddingLeft: 28, fontSize: '0.8rem' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {CATEGORY_LABELS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`btn btn-sm ${cc0Category === cat.id ? 'btn-primary' : ''}`}
                      onClick={() => setCc0Category(cat.id)}
                      style={{ fontSize: '0.72rem', padding: '4px 8px' }}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filteredCc0.map((item) => {
                  const key = `cc0:${item.id}`;
                  const isPlaying = playingKey === key;
                  const isBusy = busyKey === key;
                  return (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ minWidth: 180, flex: '1 1 220px' }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                          {item.name}
                          <span className="badge" style={{ fontSize: '0.64rem' }}>
                            {item.category}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                          {item.source} · {item.tags.slice(0, 4).join(', ')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => playUrlPreview(key, item.url)}
                          title={isPlaying ? 'Stop preview' : 'Play preview'}
                        >
                          {isPlaying ? <Square size={12} /> : <Play size={12} />}
                          {isPlaying ? 'Stop' : 'Preview'}
                        </button>
                        <input
                          type="text"
                          value={getEditableId(key, item.id)}
                          onChange={(e) => setEditableId(key, e.target.value)}
                          title="Clean ID in scenario (e.g. slash_heavy)"
                          style={{ width: 130, fontSize: '0.75rem', padding: '4px 7px', fontFamily: 'monospace' }}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={busyKey !== null}
                          onClick={() => handleImportCc0(item)}
                        >
                          {isBusy ? <Loader2 size={12} className="spin" /> : <Plus size={12} />}
                          Import to Scenario
                        </button>
                      </div>
                    </div>
                  );
                })}
                {filteredCc0.length === 0 && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)', padding: 12, textAlign: 'center' }}>
                    No bundled CC0 sounds match "{cc0Query}". Try the Online Search or Offline Synth tab!
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'archive' && (
            <>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={archiveQuery}
                  onChange={(e) => setArchiveQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleArchiveSearch();
                  }}
                  placeholder="Search Internet Archive CC0/public-domain audio..."
                  style={{ flex: 1, minWidth: 200, fontSize: '0.82rem' }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={archiveSearching}
                  onClick={() => handleArchiveSearch()}
                >
                  {archiveSearching ? <Loader2 size={13} className="spin" /> : <Search size={13} />}
                  Search
                </button>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>Quick tags:</span>
                {['sword slash', 'magic spell', 'footsteps', 'explosion', 'dungeon ambient'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="btn btn-sm"
                    style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    onClick={() => handleArchiveSearch(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {archiveResults.map((item) => {
                  const files = archiveFilesById[item.identifier];
                  const isLoadingFiles = archiveLoadingId === item.identifier;
                  return (
                    <div
                      key={item.identifier}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>{item.title || item.identifier}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                            {item.creator ? `By ${item.creator} · ` : ''}
                            ID: {item.identifier}
                          </div>
                        </div>
                        {!files && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={isLoadingFiles}
                            onClick={() => handleLoadArchiveFiles(item.identifier)}
                          >
                            {isLoadingFiles ? <Loader2 size={12} className="spin" /> : <Search size={12} />}
                            Load Clips
                          </button>
                        )}
                      </div>

                      {files && files.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingLeft: 8, borderLeft: '2px solid var(--border)' }}>
                          {files.map((f) => {
                            const key = `ia:${item.identifier}:${f.name}`;
                            const isPlaying = playingKey === key;
                            const isBusy = busyKey === key;
                            const fallback = f.name.replace(/\.[^.]+$/, '');
                            return (
                              <div
                                key={f.name}
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 6,
                                  fontSize: '0.75rem',
                                }}
                              >
                                <div style={{ flex: '1 1 180px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  <strong>{f.name}</strong>{' '}
                                  <span style={{ color: 'var(--muted)' }}>
                                    ({f.format}, {Math.max(1, Math.round(f.sizeBytes / 1024))} KB
                                    {f.lengthSec ? `, ${f.lengthSec.toFixed(1)}s` : ''})
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    onClick={() => playUrlPreview(key, f.url)}
                                  >
                                    {isPlaying ? <Square size={11} /> : <Play size={11} />}
                                    {isPlaying ? 'Stop' : 'Preview'}
                                  </button>
                                  <input
                                    type="text"
                                    value={getEditableId(key, sanitizeSfxId(fallback))}
                                    onChange={(e) => setEditableId(key, e.target.value)}
                                    style={{ width: 120, fontSize: '0.72rem', padding: '3px 6px', fontFamily: 'monospace' }}
                                  />
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-primary"
                                    disabled={busyKey !== null}
                                    onClick={() => handleImportArchiveFile(item, f)}
                                  >
                                    {isBusy ? <Loader2 size={11} className="spin" /> : <Plus size={11} />}
                                    Import to Scenario
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'synth' && (
            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6 }}>1. Choose Preset</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {SYNTH_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`btn btn-sm ${synthPreset === p.id ? 'btn-primary' : ''}`}
                      onClick={() => {
                        setSynthPreset(p.id);
                        setSynthDecay(p.defaultDecay);
                        setSynthImportId(p.defaultId);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setSynthSeed(Math.floor(Math.random() * 999999) + 1);
                      setSynthPitch(Number((0.75 + Math.random() * 0.7).toFixed(2)));
                    }}
                    title="Randomize seed & pitch variation"
                  >
                    <Shuffle size={12} /> Randomize
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <label style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span>
                    Pitch Multiplier: <strong>{synthPitch.toFixed(2)}x</strong>
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={synthPitch}
                    onChange={(e) => setSynthPitch(Number(e.target.value))}
                  />
                </label>
                <label style={{ fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span>
                    Decay / Duration: <strong>{synthDecay.toFixed(2)}s</strong>
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={1.5}
                    step={0.02}
                    value={synthDecay}
                    onChange={(e) => setSynthDecay(Number(e.target.value))}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <button type="button" className="btn btn-sm" onClick={playSynthPreview}>
                  {playingKey === 'synth_preview' ? <Square size={12} /> : <Play size={12} />}
                  {playingKey === 'synth_preview' ? 'Stop' : 'Preview WAV'}
                </button>
                <button type="button" className="btn btn-sm" onClick={handleDownloadSynthWav}>
                  <Download size={12} /> Download .wav
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Asset ID:</span>
                  <input
                    type="text"
                    value={synthImportId}
                    onChange={(e) => setSynthImportId(e.target.value)}
                    style={{ width: 140, fontSize: '0.78rem', padding: '4px 8px', fontFamily: 'monospace' }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={busyKey === 'synth_import'}
                    onClick={handleImportSynth}
                  >
                    {busyKey === 'synth_import' ? <Loader2 size={12} className="spin" /> : <Plus size={12} />}
                    Import to Scenario
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
