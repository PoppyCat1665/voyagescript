import React, { useRef } from 'react';
import { ArrowLeft, CopyPlus, FilePlus2, FolderOpen, Sparkles, Upload, Wrench } from 'lucide-react';
import { AnimatedBackdrop } from './AnimatedBackdrop';

interface EditorHubProps {
  customCount: number;
  officialCount: number;
  onBackToMenu: () => void;
  onCreateBlank: () => void;
  onCreateFromTemplate: () => void;
  onOpenFileManager: () => void;
  onOpenFieldEditor: () => void;
  onImportZip: (file: File) => void;
}

export const EditorHub: React.FC<EditorHubProps> = ({
  customCount,
  officialCount,
  onBackToMenu,
  onCreateBlank,
  onCreateFromTemplate,
  onOpenFileManager,
  onOpenFieldEditor,
  onImportZip,
}) => {
  const zipRef = useRef<HTMLInputElement>(null);

  return (
    <div className="main-menu-shell">
      <AnimatedBackdrop />

      <main className="main-menu-content editor-hub-content">
        <div className="main-menu-header menu-enter-1">
          <div className="main-menu-badges">
            <button type="button" className="btn btn-sm" onClick={onBackToMenu} title="Back to Main Menu">
              <ArrowLeft size={13} /> Menu
            </button>
            <span className="badge badge-purple">
              <Wrench size={11} /> Scenario Editor
            </span>
          </div>

          <h1 className="main-menu-title" style={{ fontSize: 'clamp(2rem, 6vw, 3.2rem)' }}>
            Create &amp; Edit Worlds
          </h1>
          <p className="main-menu-subtitle">
            Start from a blank canvas, build from the starter template, or manage &amp; clone existing scenarios.
          </p>
        </div>

        <div className="main-menu-actions editor-hub-actions" role="navigation" aria-label="Editor Options">
          {/* Left: Create Blank */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-side main-menu-btn-settings menu-enter-2"
            onClick={onCreateBlank}
          >
            <span className="main-menu-btn-icon">
              <FilePlus2 size={22} color="var(--cyan)" />
            </span>
            <span className="main-menu-btn-label">Create Blank</span>
            <span className="main-menu-btn-desc">Fresh empty scenario</span>
          </button>

          {/* Middle: From Template */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-play menu-enter-3"
            onClick={onCreateFromTemplate}
          >
            <span className="main-menu-play-shine" aria-hidden="true" />
            <span className="main-menu-btn-icon main-menu-play-icon">
              <CopyPlus size={26} />
            </span>
            <span className="main-menu-btn-label">From Template</span>
            <span className="main-menu-btn-desc">Start with Eldervale setup</span>
          </button>

          {/* Right: Clone & Manage */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-side main-menu-btn-editor menu-enter-4"
            onClick={onOpenFileManager}
          >
            <span className="main-menu-btn-icon">
              <FolderOpen size={22} color="var(--purple)" />
            </span>
            <span className="main-menu-btn-label">Clone &amp; Manage</span>
            <span className="main-menu-btn-desc">
              {customCount} Custom · {officialCount} Official
            </span>
          </button>

          {/* Field Editor */}
          <button
            type="button"
            className="main-menu-btn main-menu-btn-side main-menu-btn-settings menu-enter-4"
            onClick={onOpenFieldEditor}
          >
            <span className="main-menu-btn-icon">
              <Sparkles size={22} color="var(--gold)" />
            </span>
            <span className="main-menu-btn-label">Field Editor</span>
            <span className="main-menu-btn-desc">Design .vsf backdrops</span>
          </button>
        </div>

        <div className="main-menu-footer menu-enter-5">
          <input
            ref={zipRef}
            type="file"
            accept=".vss,.json,.zip"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportZip(f);
              e.target.value = '';
            }}
          />
          <button type="button" className="btn btn-sm" onClick={() => zipRef.current?.click()}>
            <Upload size={14} color="var(--gold)" /> Quick Import .vss / .json
          </button>
        </div>
      </main>
    </div>
  );
};
