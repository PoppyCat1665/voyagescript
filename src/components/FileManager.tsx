import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CloudUpload,
  CopyPlus,
  Download,
  FilePlus2,
  FolderOpen,
  History,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { Scenario } from '../types/scenario';
import { APP_VERSION } from '../data/changelog';

interface FileManagerProps {
  mode?: 'play' | 'editor';
  scenarios: Scenario[];
  officialScenarios?: Scenario[];
  activeScenarioId: string;
  cachedSaveIds?: Set<string>;
  isAuthorMode?: boolean;
  localOfficialOverrideIds?: Set<string>;
  onBackToMenu?: () => void;
  backLabel?: string;
  onSelectStudio: (scenario: Scenario) => void;
  onStartPlay: (scenario: Scenario) => void;
  onLoadCachedSave?: (scenario: Scenario) => void;
  onHostMultiplayer?: (scenario: Scenario) => void;
  onCloneOfficial?: (scenario: Scenario) => void;
  onEditOfficial?: (scenario: Scenario) => void;
  onPublishOfficial?: (scenario: Scenario) => void;
  onRevertOfficial?: (scenarioId: string) => void;
  onOpenAuthorSettings?: () => void;
  onCreateBlank: () => void;
  onCreateFromStarter: () => void;
  onImportZip: (file: File) => void;
  onImportFolder: (files: FileList) => void;
  onExportZip: (scenario: Scenario) => void;
  onImportVsp?: (file: File) => void;
  onDelete: (id: string) => void;
  onOpenChangelog: () => void;
  onOpenDocs: () => void;
}

export const FileManager: React.FC<FileManagerProps> = ({
  mode = 'editor',
  scenarios,
  officialScenarios = [],
  activeScenarioId,
  cachedSaveIds,
  isAuthorMode = false,
  localOfficialOverrideIds,
  onBackToMenu,
  backLabel = 'Menu',
  onSelectStudio,
  onStartPlay,
  onLoadCachedSave,
  onHostMultiplayer,
  onCloneOfficial,
  onEditOfficial,
  onPublishOfficial,
  onRevertOfficial,
  onOpenAuthorSettings,
  onCreateBlank,
  onCreateFromStarter,
  onImportZip,
  onImportFolder,
  onExportZip,
  onImportVsp,
  onDelete,
  onOpenChangelog,
  onOpenDocs,
}) => {
  const isPlayMode = mode === 'play';
  const zipRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const vspRef = useRef<HTMLInputElement>(null);
  const [changelogScenario, setChangelogScenario] = useState<Scenario | null>(null);

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 14, width: '100%', boxSizing: 'border-box' }}>
      {/* Hero Banner */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, #1b1528 0%, #161b22 60%, #1f1a10 100%)',
          border: '1px solid rgba(234, 179, 8, 0.35)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
          padding: 14,
          overflow: 'hidden',
        }}
      >
        <div style={{ minWidth: 0, flex: '1 1 240px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            {onBackToMenu && (
              <button type="button" className="btn btn-sm" onClick={onBackToMenu} title={`Back to ${backLabel}`}>
                <ArrowLeft size={13} /> {backLabel}
              </button>
            )}
            <span className="badge badge-gold">VoyageScript</span>
            <span className={`badge ${isPlayMode ? 'badge-emerald' : 'badge-purple'}`}>
              {isPlayMode ? 'Adventure Select' : 'Scenario File Manager'}
            </span>
            <button type="button" className="btn btn-sm" onClick={onOpenChangelog} title="View Update Log">
              <History size={13} color="var(--gold)" /> {APP_VERSION}
            </button>
            <button type="button" className="btn btn-sm" onClick={onOpenDocs} title="Scripting Documentation">
              <BookOpen size={13} color="var(--cyan)" /> Docs
            </button>
            {!isPlayMode && (() => {
              const latestDevZipVersion = APP_VERSION.includes('-dev') ? APP_VERSION : 'v3.7.0-dev56';
              const isLocalDevServer =
                typeof window !== 'undefined' &&
                (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
              const projectZipUrl =
                import.meta.env.PROD && !isLocalDevServer
                  ? `./downloads/voyagescript-${latestDevZipVersion}.zip`
                  : 'https://github.com/PoppyCat1665/voyagescript/archive/refs/heads/vdev-1.zip';
              return (
                <a
                  href={projectZipUrl}
                  download={`voyagescript-${latestDevZipVersion}.zip`}
                  target={import.meta.env.PROD && !isLocalDevServer ? undefined : '_blank'}
                  rel={import.meta.env.PROD && !isLocalDevServer ? undefined : 'noopener noreferrer'}
                  className="btn btn-sm btn-primary"
                  style={{ textDecoration: 'none' }}
                  title={`Download full project source ZIP (${latestDevZipVersion})`}
                >
                  <Download size={13} /> Project ZIP ({latestDevZipVersion})
                </a>
              );
            })()}
          </div>
          <h1 style={{ margin: '0 0 6px 0', fontSize: 'clamp(1.2rem, 4vw, 1.55rem)' }}>
            {isPlayMode ? 'Choose Your Adventure' : 'Your VoyageScript Scenarios'}
          </h1>
          <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
            {isPlayMode
              ? 'Start an Official or Custom scenario, host a P2P co-op room, or resume from a .vsp save.'
              : <>Create a blank scenario template, import a <code>.vss</code> / <code>.json</code> scenario or folder, edit in Studio, or resume a <code>.vsp</code> save.</>}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(144px, 1fr))',
            gap: 8,
            flex: '1 1 280px',
            width: '100%',
          }}
        >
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
          <input
            ref={folderRef}
            type="file"
            webkitdirectory=""
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFolder(e.target.files);
              }
              e.target.value = '';
            }}
          />
          {onImportVsp && (
            <input
              ref={vspRef}
              type="file"
              accept=".vsp"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportVsp(f);
                e.target.value = '';
              }}
            />
          )}

          {!isPlayMode && (
            <>
              <button type="button" className="btn btn-primary" style={{ justifyContent: 'center' }} onClick={onCreateBlank}>
                <FilePlus2 size={15} /> New Blank
              </button>
              <button type="button" className="btn" style={{ justifyContent: 'center' }} onClick={onCreateFromStarter}>
                <CopyPlus size={15} /> From Starter
              </button>
              <button type="button" className="btn" style={{ justifyContent: 'center' }} onClick={() => folderRef.current?.click()}>
                <FolderOpen size={15} /> Import Folder
              </button>
              <button type="button" className="btn" style={{ justifyContent: 'center' }} onClick={() => zipRef.current?.click()}>
                <Upload size={15} /> Import .vss/.json
              </button>
            </>
          )}
          {onImportVsp && (
            <button type="button" className={`btn ${isPlayMode ? 'btn-primary' : ''}`} style={{ justifyContent: 'center' }} onClick={() => vspRef.current?.click()} title="Resume from a .vsp VoyageScript Save file">
              <Upload size={15} color={isPlayMode ? undefined : 'var(--emerald)'} /> Load Save (.vsp)
            </button>
          )}
        </div>
      </div>

      {/* Official Scenarios */}
      {officialScenarios.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--gold)' }}>Official Scenarios</h2>
            <span className="badge badge-gold">{officialScenarios.length}</span>
            {isAuthorMode && onOpenAuthorSettings && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenAuthorSettings}
                style={{ marginLeft: 'auto', borderColor: 'var(--gold)', color: 'var(--gold)' }}
                title="Author Mode unlocked — click to manage GitHub PAT, passphrase, or lock"
              >
                <ShieldCheck size={13} /> Author Mode
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: 12 }}>
            {officialScenarios.map((scn) => {
              const areaCount = scn.maps?.length ?? (scn.map ? 1 : 0);
              const isActive = scn.meta.id === activeScenarioId;
              const hasLocalOverride = isAuthorMode && Boolean(localOfficialOverrideIds?.has(scn.meta.id));

              return (
                <div
                  key={scn.meta.id}
                  className="card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                    borderColor: isActive ? 'rgba(234, 179, 8, 0.6)' : 'rgba(234, 179, 8, 0.25)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--gold)' }}>{scn.meta.name}</h3>
                      <div style={{ display: 'flex', gap: 4, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <span className="badge badge-gold">Official</span>
                        {hasLocalOverride && (
                          <span className="badge badge-cyan" title="Edited locally in Author Mode (unpublished)">
                            Draft
                          </span>
                        )}
                        <button
                          type="button"
                          className="badge"
                          onClick={() => setChangelogScenario(scn)}
                          title="View scenario changelog"
                          style={{ cursor: 'pointer', border: '1px solid var(--border)' }}
                        >
                          v{scn.meta.version}
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>
                      by {scn.meta.author}
                    </div>
                    <p style={{ fontSize: '0.84rem', color: '#d0d7de', margin: '8px 0' }}>
                      {scn.meta.summary || 'No summary provided.'}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <span className="badge badge-emerald">{scn.heroes.length} Heroes</span>
                      <span className="badge badge-crimson">{scn.monsters.length} Enemies</span>
                      <span className="badge badge-purple">{areaCount} Map Area(s)</span>
                      <span className="badge badge-cyan">{scn.chests.length} Chests</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                    {isPlayMode ? (
                      <>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => onStartPlay(scn)}>
                          <Play size={13} /> Start
                        </button>
                        {cachedSaveIds?.has(scn.meta.id) && onLoadCachedSave && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onLoadCachedSave(scn)}
                            title="Continue from browser-cached savepoint"
                            style={{ borderColor: 'var(--emerald)', color: '#6ee7b7' }}
                          >
                            <History size={13} /> Load Save
                          </button>
                        )}
                        {onHostMultiplayer && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onHostMultiplayer(scn)}
                            title={`Host "${scn.meta.name}" as a P2P Multiplayer Room`}
                          >
                            <Users size={13} color="var(--purple)" /> Host Multiplayer
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        {isAuthorMode && onEditOfficial && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onEditOfficial(scn)}
                            title="Author Only: Edit this Official Scenario directly in Studio"
                          >
                            <Wrench size={13} /> Edit Official
                          </button>
                        )}
                        {onCloneOfficial && (
                          <button
                            type="button"
                            className={`btn btn-sm ${!(isAuthorMode && onEditOfficial) ? 'btn-primary' : ''}`}
                            onClick={() => onCloneOfficial(scn)}
                            title="Clone this official scenario into Custom Scenarios to edit it"
                          >
                            <CopyPlus size={13} /> Clone
                          </button>
                        )}
                        <button type="button" className="btn btn-sm" onClick={() => onStartPlay(scn)}>
                          <Play size={13} /> Start
                        </button>
                        {cachedSaveIds?.has(scn.meta.id) && onLoadCachedSave && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onLoadCachedSave(scn)}
                            title="Continue from browser-cached savepoint"
                            style={{ borderColor: 'var(--emerald)', color: '#6ee7b7' }}
                          >
                            <History size={13} /> Load Save
                          </button>
                        )}
                        {onHostMultiplayer && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onHostMultiplayer(scn)}
                            title={`Host "${scn.meta.name}" as a P2P Multiplayer Room`}
                          >
                            <Users size={13} color="var(--purple)" /> Host Multiplayer
                          </button>
                        )}
                        {isAuthorMode && onPublishOfficial && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onPublishOfficial(scn)}
                            title="Author Only: Publish this Official Scenario to GitHub"
                            style={{ borderColor: 'var(--cyan)', color: '#67e8f9' }}
                          >
                            <CloudUpload size={13} /> Publish
                          </button>
                        )}
                        {hasLocalOverride && onRevertOfficial && (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => onRevertOfficial(scn.meta.id)}
                            title="Discard local Author draft and revert to published version"
                          >
                            <RotateCcw size={13} /> Revert
                          </button>
                        )}
                        <button type="button" className="btn btn-sm" onClick={() => onExportZip(scn)} title="Export VoyageScript Scenario (.vss)">
                          <Download size={13} /> .vss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Custom Scenarios */}
      {(() => {
        const officialIds = new Set(officialScenarios.map((s) => s.meta.id));
        const customScenarios = scenarios.filter((s) => !officialIds.has(s.meta.id));
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', color: '#e2e8f0' }}>Custom Scenarios</h2>
              <span className="badge">{customScenarios.length}</span>
            </div>
            {customScenarios.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                <Sparkles size={26} color="var(--gold)" style={{ marginBottom: 8 }} />
                <div>
                  No custom scenarios yet. Click <strong>New Blank Template</strong> above or <strong>Clone</strong> an Official Scenario!
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: 12 }}>
                {customScenarios.map((scn) => {
                  const areaCount = scn.maps?.length ?? (scn.map ? 1 : 0);
                  const isActive = scn.meta.id === activeScenarioId;

                  return (
                    <div
                      key={scn.meta.id}
                      className="card"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 12,
                        borderColor: isActive ? 'rgba(234, 179, 8, 0.55)' : undefined,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--gold)' }}>{scn.meta.name}</h3>
                          <button
                            type="button"
                            className="badge"
                            onClick={() => setChangelogScenario(scn)}
                            title="View scenario changelog"
                            style={{ cursor: 'pointer', border: '1px solid var(--border)', flexShrink: 0 }}
                          >
                            v{scn.meta.version}
                          </button>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>
                          by {scn.meta.author}
                        </div>
                        <p style={{ fontSize: '0.84rem', color: '#d0d7de', margin: '8px 0' }}>
                          {scn.meta.summary || 'No summary provided.'}
                        </p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <span className="badge badge-emerald">{scn.heroes.length} Heroes</span>
                          <span className="badge badge-crimson">{scn.monsters.length} Enemies</span>
                          <span className="badge badge-purple">{areaCount} Map Area(s)</span>
                          <span className="badge badge-cyan">{scn.chests.length} Chests</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                        {isPlayMode ? (
                          <>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => onStartPlay(scn)}>
                              <Play size={13} /> Start
                            </button>
                            {cachedSaveIds?.has(scn.meta.id) && onLoadCachedSave && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => onLoadCachedSave(scn)}
                                title="Continue from browser-cached savepoint"
                                style={{ borderColor: 'var(--emerald)', color: '#6ee7b7' }}
                              >
                                <History size={13} /> Load Save
                              </button>
                            )}
                            {onHostMultiplayer && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => onHostMultiplayer(scn)}
                                title={`Host "${scn.meta.name}" as a P2P Multiplayer Room`}
                              >
                                <Users size={13} color="var(--purple)" /> Host Multiplayer
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => onSelectStudio(scn)}>
                              <Wrench size={13} /> Edit in Studio
                            </button>
                            <button type="button" className="btn btn-sm" onClick={() => onStartPlay(scn)}>
                              <Play size={13} /> Start
                            </button>
                            {cachedSaveIds?.has(scn.meta.id) && onLoadCachedSave && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => onLoadCachedSave(scn)}
                                title="Continue from browser-cached savepoint"
                                style={{ borderColor: 'var(--emerald)', color: '#6ee7b7' }}
                              >
                                <History size={13} /> Load Save
                              </button>
                            )}
                            {onHostMultiplayer && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => onHostMultiplayer(scn)}
                                title={`Host "${scn.meta.name}" as a P2P Multiplayer Room`}
                              >
                                <Users size={13} color="var(--purple)" /> Host Multiplayer
                              </button>
                            )}
                            <button type="button" className="btn btn-sm" onClick={() => onExportZip(scn)} title="Export VoyageScript Scenario (.vss)">
                              <Download size={13} /> .vss
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => onDelete(scn.meta.id)}
                              title="Delete Scenario"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {changelogScenario && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 90,
            padding: 20,
          }}
          onClick={() => setChangelogScenario(null)}
        >
          <div
            className="card"
            style={{ maxWidth: 560, width: '100%', maxHeight: '82vh', overflowY: 'auto', borderColor: 'var(--gold)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <History size={18} color="var(--gold)" />
                <h3 style={{ margin: 0 }}>{changelogScenario.meta.name}</h3>
                <span className="badge badge-gold">v{changelogScenario.meta.version}</span>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setChangelogScenario(null)}>
                <X size={14} /> Close
              </button>
            </div>

            {changelogScenario.meta.changelog && changelogScenario.meta.changelog.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {changelogScenario.meta.changelog.map((entry) => (
                  <div key={`${entry.version}-${entry.date}`} className="card" style={{ background: 'var(--surface-2)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="badge badge-cyan">v{entry.version}</span>
                        {entry.title && <strong>{entry.title}</strong>}
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{entry.date}</span>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.83rem', color: '#d0d7de' }}>
                      {entry.changes.map((c, idx) => (
                        <li key={idx} style={{ marginBottom: 4 }}>{c}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card" style={{ background: 'var(--surface-2)', color: 'var(--muted)', fontSize: '0.85rem' }}>
                Current version: <strong style={{ color: 'var(--text)' }}>v{changelogScenario.meta.version}</strong>. No scenario changelog entries recorded yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
