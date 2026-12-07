import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Search, X } from 'lucide-react';
import { API_CATEGORIES, API_DOCS, type ApiEntry } from '../data/apiDocs';

export type DocsTab = 'game' | 'api';

const GAME_CATEGORY_PREFIX = 'Game: ';

interface ScriptingDocsModalProps {
  onClose: () => void;
  defaultTab?: DocsTab;
}

export const ScriptingDocsModal: React.FC<ScriptingDocsModalProps> = ({
  onClose,
  defaultTab = 'game',
}) => {
  const [activeTab, setActiveTab] = useState<DocsTab>(defaultTab);
  const [query, setQuery] = useState('');

  const tabEntries = useMemo(
    () =>
      API_DOCS.filter((d) =>
        activeTab === 'game'
          ? d.category.startsWith(GAME_CATEGORY_PREFIX)
          : !d.category.startsWith(GAME_CATEGORY_PREFIX)
      ),
    [activeTab]
  );

  const tabCategories = useMemo(
    () =>
      API_CATEGORIES.filter((cat) =>
        activeTab === 'game'
          ? cat.startsWith(GAME_CATEGORY_PREFIX)
          : !cat.startsWith(GAME_CATEGORY_PREFIX)
      ),
    [activeTab]
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    const initial = API_DOCS.find((d) =>
      defaultTab === 'game'
        ? d.category.startsWith(GAME_CATEGORY_PREFIX)
        : !d.category.startsWith(GAME_CATEGORY_PREFIX)
    );
    return initial?.id ?? API_DOCS[0].id;
  });
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleSelectTab = (tab: DocsTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    const first = API_DOCS.find((d) =>
      tab === 'game'
        ? d.category.startsWith(GAME_CATEGORY_PREFIX)
        : !d.category.startsWith(GAME_CATEGORY_PREFIX)
    );
    if (first) setSelectedId(first.id);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tabEntries;
    return tabEntries.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.signature.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );
  }, [query, tabEntries]);

  const activeEntry: ApiEntry =
    filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? tabEntries[0] ?? API_DOCS[0];

  const handleCopy = (code: string, idx: number) => {
    navigator.clipboard?.writeText(code);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1200);
  };

  const isGameEntry = activeEntry.category.startsWith(GAME_CATEGORY_PREFIX);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 95,
        padding: 18,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          maxWidth: 980,
          width: '100%',
          height: '84vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
          borderColor: 'var(--cyan)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div
          style={{
            padding: '12px 18px',
            background: '#161b22',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <BookOpen size={18} color="var(--cyan)" />
            <h3 style={{ margin: 0 }}>VoyageScript Docs</h3>
            <div
              style={{
                display: 'inline-flex',
                background: '#0d1117',
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 3,
                gap: 4,
              }}
            >
              <button
                type="button"
                onClick={() => handleSelectTab('game')}
                style={{
                  padding: '4px 12px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  background: activeTab === 'game' ? 'var(--cyan-soft)' : 'transparent',
                  color: activeTab === 'game' ? 'var(--cyan)' : 'var(--muted)',
                }}
              >
                Game Guide
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('api')}
                style={{
                  padding: '4px 12px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  background: activeTab === 'api' ? 'var(--cyan-soft)' : 'transparent',
                  color: activeTab === 'api' ? 'var(--cyan)' : 'var(--muted)',
                }}
              >
                Scripting API
              </button>
            </div>
            <span className="badge badge-cyan">{tabEntries.length} Topics</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        {/* 2-Pane Roblox-Style Body */}
        <div className="docs-split-layout">
          {/* Mobile-only Compact Dropdown Topic Picker */}
          <div className="docs-mobile-picker">
            <select
              value={activeEntry.id}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Select documentation topic"
              style={{ width: '100%', fontSize: '0.84rem', fontWeight: 600 }}
            >
              {tabCategories.map((cat) => {
                const items = filtered.filter((d) => d.category === cat);
                if (items.length === 0) return null;
                return (
                  <optgroup key={cat} label={cat}>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <div style={{ position: 'relative' }}>
              <Search size={14} color="var(--muted)" style={{ position: 'absolute', left: 9, top: 9 }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={activeTab === 'game' ? 'Filter Game Guide...' : 'Filter Scripting API...'}
                style={{ width: '100%', paddingLeft: 28, fontSize: '0.8rem' }}
              />
            </div>
          </div>

          {/* Left Sidebar (Desktop/Tablet): Search + Categorized Tree */}
          <aside
            className="docs-desktop-sidebar"
            style={{
              borderRight: '1px solid var(--border)',
              background: '#11161d',
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              overflowY: 'auto',
            }}
          >
            <div style={{ position: 'relative' }}>
              <Search size={14} color="var(--muted)" style={{ position: 'absolute', left: 9, top: 9 }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={activeTab === 'game' ? 'Search Game Guide...' : 'Search Scripting API...'}
                style={{ width: '100%', paddingLeft: 28, fontSize: '0.82rem' }}
              />
            </div>

            {tabCategories.map((cat) => {
              const items = filtered.filter((d) => d.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      color: 'var(--muted)',
                      margin: '6px 0 4px 4px',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {cat}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {items.map((item) => {
                      const active = item.id === activeEntry.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          style={{
                            textAlign: 'left',
                            padding: '6px 10px',
                            borderRadius: 6,
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.82rem',
                            fontWeight: active ? 700 : 500,
                            background: active ? 'var(--cyan-soft)' : 'transparent',
                            color: active ? 'var(--cyan)' : 'var(--text)',
                          }}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Right Detail Pane */}
          <main style={{ padding: 22, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <span className="badge badge-purple" style={{ marginBottom: 6 }}>
                {activeEntry.category}
              </span>
              <h2 style={{ margin: '4px 0 8px 0', color: 'var(--gold)' }}>{activeEntry.name}</h2>
              <p style={{ margin: 0, color: '#d0d7de', fontSize: '0.92rem' }}>{activeEntry.summary}</p>
            </div>

            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                {isGameEntry ? 'Overview' : 'Signature'}
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  fontFamily: 'ui-monospace, Consolas, monospace',
                  fontSize: '0.84rem',
                  color: '#7dd3fc',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {activeEntry.signature}
              </pre>
            </div>

            {activeEntry.params && activeEntry.params.length > 0 && (
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                  Parameters
                </div>
                <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead>
                      <tr style={{ background: 'var(--surface-2)', textAlign: 'left' }}>
                        <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>Name</th>
                        <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>Type</th>
                        <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeEntry.params.map((p) => (
                        <tr key={p.name}>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', fontFamily: 'ui-monospace, Consolas, monospace', color: 'var(--gold)' }}>
                            {p.name}
                          </td>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', fontFamily: 'ui-monospace, Consolas, monospace', color: '#d8b4fe' }}>
                            {p.type}
                          </td>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', color: '#d0d7de' }}>
                            {p.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeEntry.returns && (
              <div>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                  Returns
                </div>
                <code style={{ fontSize: '0.84rem', color: 'var(--emerald)' }}>{activeEntry.returns}</code>
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                {isGameEntry ? 'Mechanics & Tips' : 'Code Examples'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {activeEntry.examples.map((ex, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <pre
                      style={{
                        margin: 0,
                        padding: '10px 44px 10px 12px',
                        borderRadius: 8,
                        background: 'var(--bg)',
                        border: '1px solid var(--border)',
                        fontFamily: 'ui-monospace, Consolas, monospace',
                        fontSize: '0.82rem',
                        color: '#e6edf3',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {ex}
                    </pre>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleCopy(ex, i)}
                      style={{ position: 'absolute', right: 8, top: 8 }}
                      title="Copy"
                    >
                      {copiedIdx === i ? <Check size={12} color="var(--emerald)" /> : <Copy size={12} />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};
