import React, { useEffect, useState } from 'react';
import { BookOpen, History, RotateCcw, Settings, User, Volume2, VolumeX, Wifi, X } from 'lucide-react';
import { audioEngine, type AudioSettings } from '../engine/audioEngine';
import { APP_VERSION } from '../data/changelog';
import { TurnConnectionSettings } from './TurnConnectionSettings';

interface SettingsModalProps {
  displayName: string;
  onUpdateDisplayName: (name: string) => void;
  onOpenChangelog: () => void;
  onOpenDocs: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  displayName,
  onUpdateDisplayName,
  onOpenChangelog,
  onOpenDocs,
  onClose,
}) => {
  const [audio, setAudio] = useState<AudioSettings>(() => audioEngine.getSettings());
  const [nameDraft, setNameDraft] = useState<string>(displayName);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const syncAudio = () => setAudio(audioEngine.getSettings());

  return (
    <div
      className="modal-backdrop-fade"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 95,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="card modal-card-pop"
        style={{
          maxWidth: 560,
          width: '100%',
          maxHeight: '88vh',
          overflowY: 'auto',
          borderColor: 'rgba(56, 189, 248, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Settings size={18} color="var(--cyan)" />
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Settings</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close Settings">
            <X size={14} /> Close
          </button>
        </div>

        {/* Audio Section */}
        <section className="card" style={{ background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.92rem' }}>
              {audio.muted ? <VolumeX size={16} color="var(--crimson)" /> : <Volume2 size={16} color="var(--gold)" />}
              Audio
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${audio.muted ? 'btn-danger' : ''}`}
                onClick={() => {
                  audioEngine.setMuted(!audio.muted);
                  syncAudio();
                }}
              >
                {audio.muted ? 'Unmute All' : 'Mute All'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  audioEngine.resetSettings();
                  syncAudio();
                }}
                title="Reset audio settings to defaults"
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: '0.84rem' }}>
              <span style={{ minWidth: 96, color: audio.musicMuted ? 'var(--muted)' : 'var(--text)' }}>
                Music ({Math.round(audio.musicVolume * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.musicVolume * 100)}
                onChange={(e) => {
                  audioEngine.setMusicVolume(Number(e.target.value) / 100);
                  syncAudio();
                }}
                style={{ flex: 1, padding: 0, border: 'none', background: 'transparent' }}
              />
              <button
                type="button"
                className={`btn btn-sm ${audio.musicMuted ? 'btn-danger' : ''}`}
                onClick={() => {
                  audioEngine.setMusicMuted(!audio.musicMuted);
                  syncAudio();
                }}
              >
                {audio.musicMuted ? 'Muted' : 'On'}
              </button>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: '0.84rem' }}>
              <span style={{ minWidth: 96, color: audio.sfxMuted ? 'var(--muted)' : 'var(--text)' }}>
                SFX ({Math.round(audio.sfxVolume * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.sfxVolume * 100)}
                onChange={(e) => {
                  audioEngine.setSfxVolume(Number(e.target.value) / 100);
                  syncAudio();
                }}
                style={{ flex: 1, padding: 0, border: 'none', background: 'transparent' }}
              />
              <button
                type="button"
                className={`btn btn-sm ${audio.sfxMuted ? 'btn-danger' : ''}`}
                onClick={() => {
                  audioEngine.setSfxMuted(!audio.sfxMuted);
                  syncAudio();
                }}
              >
                {audio.sfxMuted ? 'Muted' : 'On'}
              </button>
            </label>
          </div>
        </section>

        {/* Player Profile Section */}
        <section className="card" style={{ background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.92rem' }}>
            <User size={16} color="var(--emerald)" />
            Player Profile
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.82rem', color: 'var(--muted)' }}>
            Default Co-op Display Name
            <input
              type="text"
              className="input"
              placeholder="Player Name"
              value={nameDraft}
              onChange={(e) => {
                setNameDraft(e.target.value);
                onUpdateDisplayName(e.target.value);
              }}
            />
          </label>
        </section>

        {/* Co-op Connection Settings */}
        <section className="card" style={{ background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.92rem' }}>
            <Wifi size={16} color="var(--purple)" />
            Co-op Connection &amp; Relay
          </div>
          <TurnConnectionSettings compact saveButtonLabel="Save TURN Key" />
        </section>

        {/* Docs & Changelog Shortcuts */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', paddingTop: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenDocs();
            }}
          >
            <BookOpen size={14} color="var(--cyan)" /> Complete Guide &amp; Docs
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onClose();
              onOpenChangelog();
            }}
          >
            <History size={14} color="var(--gold)" /> Update Log ({APP_VERSION})
          </button>
        </div>
      </div>
    </div>
  );
};
