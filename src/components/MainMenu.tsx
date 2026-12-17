import React from 'react';
import { BookOpen, FolderOpen, History, Play, Settings, ShieldCheck, Sparkles } from 'lucide-react';
import { APP_VERSION } from '../data/changelog';

interface MainMenuProps {
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenEditor: () => void;
  onOpenChangelog: () => void;
  onOpenDocs: () => void;
  isAuthorMode?: boolean;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onPlay,
  onOpenSettings,
  onOpenEditor,
  onOpenChangelog,
  onOpenDocs,
  isAuthorMode = false,
}) => {
  return (
    <div className="main-menu-shell">
      <div className="main-menu-bg-orb main-menu-bg-orb-gold" aria-hidden="true" />
      <div className="main-menu-bg-orb main-menu-bg-orb-purple" aria-hidden="true" />
      <div className="main-menu-bg-grid" aria-hidden="true" />

      <main className="main-menu-content">
        <div className="main-menu-header menu-enter-1">
          <div className="main-menu-badges">
            <span className="badge badge-gold">
              <Sparkles size={12} /> 2D RPG Studio &amp; Engine
            </span>
            <button
              type="button"
              className="badge main-menu-version-btn"
              onClick={onOpenChangelog}
              title="View Update Log"
            >
              <History size={11} color="var(--gold)" /> {APP_VERSION}
            </button>
            {isAuthorMode && (
              <span className="badge badge-cyan" title="Author Mode Unlocked">
                <ShieldCheck size={11} /> Author
              </span>
            )}
          </div>

          <h1 className="main-menu-title">VoyageScript</h1>
          <p className="main-menu-subtitle">
            Craft multi-area RPG worlds, write Python-like combat scripts, and embark solo or in P2P co-op.
          </p>
        </div>

        <div className="main-menu-actions" role="navigation" aria-label="Main Menu">
          {/* Left: Settings */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-side main-menu-btn-settings menu-enter-2"
            onClick={onOpenSettings}
          >
            <span className="main-menu-btn-icon">
              <Settings size={22} color="var(--cyan)" />
            </span>
            <span className="main-menu-btn-label">Settings</span>
            <span className="main-menu-btn-desc">Audio, Profile &amp; Relay</span>
          </button>

          {/* Middle: Play */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-play menu-enter-3"
            onClick={onPlay}
          >
            <span className="main-menu-play-shine" aria-hidden="true" />
            <span className="main-menu-btn-icon main-menu-play-icon">
              <Play size={28} fill="currentColor" />
            </span>
            <span className="main-menu-btn-label">Play</span>
            <span className="main-menu-btn-desc">Start Adventure or Co-op</span>
          </button>

          {/* Right: Editor */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-side main-menu-btn-editor menu-enter-4"
            onClick={onOpenEditor}
          >
            <span className="main-menu-btn-icon">
              <FolderOpen size={22} color="var(--purple)" />
            </span>
            <span className="main-menu-btn-label">Editor</span>
            <span className="main-menu-btn-desc">Scenario File Manager</span>
          </button>
        </div>

        <div className="main-menu-footer menu-enter-5">
          <button type="button" className="btn btn-sm" onClick={onOpenDocs}>
            <BookOpen size={14} color="var(--cyan)" /> Guide &amp; API Docs
          </button>
          <button type="button" className="btn btn-sm" onClick={onOpenChangelog}>
            <History size={14} color="var(--gold)" /> Changelog ({APP_VERSION})
          </button>
        </div>
      </main>
    </div>
  );
};
