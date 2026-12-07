import React, { useMemo } from 'react';
import { marked } from 'marked';
import { Plus, Trash2 } from 'lucide-react';
import type { ScenarioChangelogEntry, ScenarioMeta } from '../types/scenario';

interface WorldEditorProps {
  meta: ScenarioMeta;
  worldMarkdown: string;
  onChangeMeta: (meta: ScenarioMeta) => void;
  onChangeWorld: (md: string) => void;
}

function suggestNextPatchVersion(cur: string): string {
  const parts = cur.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10));
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  }
  return cur;
}

export const WorldEditor: React.FC<WorldEditorProps> = ({
  meta,
  worldMarkdown,
  onChangeMeta,
  onChangeWorld,
}) => {
  const html = useMemo(() => marked.parse(worldMarkdown || '') as string, [worldMarkdown]);
  const changelog = meta.changelog ?? [];

  const handleAddChangelog = () => {
    const nextVer = suggestNextPatchVersion(meta.version || '1.0.0');
    const today = new Date().toISOString().slice(0, 10);
    const nextEntry: ScenarioChangelogEntry = {
      version: nextVer,
      date: today,
      title: 'Scenario Update',
      changes: [''],
    };
    onChangeMeta({
      ...meta,
      version: nextVer,
      changelog: [nextEntry, ...changelog],
    });
  };

  const updateEntry = (idx: number, patch: Partial<ScenarioChangelogEntry>) => {
    const next = changelog.map((entry, i) => (i === idx ? { ...entry, ...patch } : entry));
    onChangeMeta({
      ...meta,
      ...(idx === 0 && patch.version !== undefined ? { version: patch.version } : {}),
      changelog: next,
    });
  };

  const removeEntry = (idx: number) => {
    onChangeMeta({
      ...meta,
      changelog: changelog.filter((_, i) => i !== idx),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <h3 style={{ margin: '0 0 10px 0' }}>Scenario Metadata (<code>scenario.json</code>)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>Scenario Name</label>
            <input
              type="text"
              style={{ width: '100%' }}
              value={meta.name}
              onChange={(e) => onChangeMeta({ ...meta, name: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>Author</label>
            <input
              type="text"
              style={{ width: '100%' }}
              value={meta.author}
              onChange={(e) => onChangeMeta({ ...meta, author: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>Version</label>
            <input
              type="text"
              style={{ width: '100%' }}
              value={meta.version}
              onChange={(e) => onChangeMeta({ ...meta, version: e.target.value })}
            />
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>Summary</label>
          <input
            type="text"
            style={{ width: '100%' }}
            value={meta.summary}
            onChange={(e) => onChangeMeta({ ...meta, summary: e.target.value })}
          />
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0 }}>Scenario Changelog &amp; Update Logs</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
              Shown when players click the <code>v{meta.version}</code> badge in the Lobby. Adding an entry bumps the Scenario Version automatically.
            </span>
          </div>
          <button type="button" className="btn btn-sm btn-primary" onClick={handleAddChangelog}>
            <Plus size={14} /> Add Changelog Entry
          </button>
        </div>

        {changelog.length === 0 ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', padding: '8px 0' }}>
            No changelog entries yet. Click <strong>Add Changelog Entry</strong> to log an update.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {changelog.map((entry, idx) => (
              <div
                key={`${entry.version}_${idx}`}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: 10,
                  background: 'rgba(15, 23, 42, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '110px 130px 1fr auto', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    value={entry.version}
                    onChange={(e) => updateEntry(idx, { version: e.target.value })}
                    placeholder="Version"
                    title="Entry version"
                  />
                  <input
                    type="text"
                    value={entry.date}
                    onChange={(e) => updateEntry(idx, { date: e.target.value })}
                    placeholder="YYYY-MM-DD"
                    title="Release date"
                  />
                  <input
                    type="text"
                    value={entry.title}
                    onChange={(e) => updateEntry(idx, { title: e.target.value })}
                    placeholder="Update title..."
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => removeEntry(idx)}
                    title="Remove changelog entry"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.74rem', color: 'var(--muted)', marginBottom: 4 }}>
                    Changes (one bullet per line)
                  </label>
                  <textarea
                    rows={Math.max(2, entry.changes.length)}
                    style={{ width: '100%', fontSize: '0.82rem' }}
                    value={entry.changes.join('\n')}
                    onChange={(e) => updateEntry(idx, { changes: e.target.value.split('\n') })}
                    placeholder="Describe changes..."
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <div className="card">
          <h3 style={{ margin: '0 0 8px 0' }}>World Background (<code>world.md</code>)</h3>
          <textarea
            rows={18}
            style={{ width: '100%', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '0.86rem' }}
            value={worldMarkdown}
            onChange={(e) => onChangeWorld(e.target.value)}
          />
        </div>
        <div className="card">
          <h3 style={{ margin: '0 0 8px 0' }}>Live Lore Preview</h3>
          <div
            className="markdown-preview"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      </div>
    </div>
  );
};
