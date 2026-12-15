import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import {
  clearSavedTurnSettings,
  clearTurnCredentialsCache,
  DEFAULT_METERED_DOMAIN,
  getSavedTurnSettings,
  parseMeteredTurnInput,
  resolveTurnServersFromInput,
  saveTurnSettings,
} from '../engine/p2pTransport';

export interface TurnConnectionSettingsProps {
  /** Invoked whenever TURN settings are saved or cleared so active WebRTC sessions can reconnect. */
  onSettingsApplied?: () => void;
  /** When true, automatically expands the panel to help resolve a P2P/TURN connection failure. */
  hasConnectionError?: boolean;
  /** Slightly tighter layout for narrow cards (e.g. Connecting to Host / Join Room modal). */
  compact?: boolean;
  /** Label for the primary save action (defaults to "Save & Reconnect" or "Save TURN Key"). */
  saveButtonLabel?: string;
}

export const TurnConnectionSettings: React.FC<TurnConnectionSettingsProps> = ({
  onSettingsApplied,
  hasConnectionError = false,
  compact = false,
  saveButtonLabel,
}) => {
  const initialSaved = getSavedTurnSettings();
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState<string>(initialSaved.meteredApiKey);
  const [domainInput, setDomainInput] = useState<string>(initialSaved.meteredDomain ?? '');
  const [isConfigured, setIsConfigured] = useState<boolean>(Boolean(initialSaved.meteredApiKey));
  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [statusInfo, setStatusInfo] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const isOpen = manualOpen !== null ? manualOpen : hasConnectionError;

  const handleSave = async () => {
    const trimmedKey = apiKeyInput.trim();
    const trimmedDomain = domainInput.trim();

    if (!trimmedKey) {
      clearSavedTurnSettings();
      setIsConfigured(false);
      setStatusInfo({ kind: 'ok', text: 'Cleared TURN relay key. Using direct STUN P2P.' });
      onSettingsApplied?.();
      return;
    }

    const parsed = parseMeteredTurnInput(trimmedKey, trimmedDomain);
    if (parsed.kind === 'error') {
      setStatusInfo({ kind: 'err', text: parsed.message });
      return;
    }

    const normalizedKeyToSave = parsed.kind === 'api' ? parsed.apiKey : trimmedKey;
    const normalizedDomainToSave =
      parsed.kind === 'api' && parsed.domain !== DEFAULT_METERED_DOMAIN
        ? parsed.domain
        : trimmedDomain || undefined;

    setTesting(true);
    setStatusInfo(null);
    try {
      clearTurnCredentialsCache();
      const resolved = await resolveTurnServersFromInput(
        normalizedKeyToSave,
        normalizedDomainToSave,
        { bypassCache: true },
      );

      saveTurnSettings(
        {
          meteredApiKey: normalizedKeyToSave,
          meteredDomain: normalizedDomainToSave,
        },
        undefined,
        true,
      );

      setApiKeyInput(normalizedKeyToSave);
      if (normalizedDomainToSave) {
        setDomainInput(normalizedDomainToSave);
      }
      setIsConfigured(true);
      const hostHint = resolved.relayHostSummary ? ` (${resolved.relayHostSummary})` : '';
      setStatusInfo({
        kind: 'ok',
        text: `TURN relay verified — ${resolved.turnServers.length} endpoints ready${hostHint}.`,
      });
      onSettingsApplied?.();
    } catch (err) {
      setStatusInfo({
        kind: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleTestOnly = async () => {
    const trimmedKey = apiKeyInput.trim();
    const trimmedDomain = domainInput.trim();
    if (!trimmedKey) {
      setStatusInfo({ kind: 'err', text: 'Paste a Metered.ca TURN API key first.' });
      return;
    }

    setTesting(true);
    setStatusInfo(null);
    try {
      const resolved = await resolveTurnServersFromInput(trimmedKey, trimmedDomain, {
        bypassCache: true,
      });
      const hostHint = resolved.relayHostSummary ? ` (${resolved.relayHostSummary})` : '';
      setStatusInfo({
        kind: 'ok',
        text: `Relay test succeeded — ${resolved.turnServers.length} TURN/TURNS endpoints reachable${hostHint}.`,
      });
    } catch (err) {
      setStatusInfo({
        kind: 'err',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    clearSavedTurnSettings();
    setApiKeyInput('');
    setDomainInput('');
    setIsConfigured(false);
    setStatusInfo({ kind: 'ok', text: 'Removed saved TURN key. Reconnecting with direct P2P...' });
    onSettingsApplied?.();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      void handleSave();
    }
  };

  const primaryLabel = saveButtonLabel ?? (onSettingsApplied ? 'Save & Reconnect' : 'Save TURN Key');

  return (
    <div
      className="card"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        padding: compact ? '10px 12px' : '10px 14px',
        background: 'var(--surface-2)',
        borderColor: hasConnectionError && !isConfigured
          ? 'rgba(250, 204, 21, 0.5)'
          : isConfigured
            ? 'rgba(16, 185, 129, 0.35)'
            : 'var(--border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        textAlign: 'left',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <Server size={14} color={isConfigured ? 'var(--emerald)' : 'var(--gold)'} />
          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#e2e8f0' }}>
            Connection Settings
          </span>
          <span className={`badge ${isConfigured ? 'badge-emerald' : ''}`} style={{ fontSize: '0.72rem' }}>
            {isConfigured ? 'Metered TURN Active' : 'Direct P2P (STUN Only)'}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setManualOpen(!isOpen)}
          style={{ padding: '3px 9px', fontSize: '0.75rem' }}
        >
          {isOpen ? 'Hide' : isConfigured ? 'Edit TURN Key' : 'Configure TURN Relay'}
          {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>

      {isOpen && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
            paddingTop: 6,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', lineHeight: 1.45 }}>
            Cross-network &amp; mobile/iPad co-op requires a TURN relay when direct P2P is blocked by NAT.
            Paste a free{' '}
            <a
              href="https://www.metered.ca/stun-turn"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--cyan)', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
            >
              Metered.ca TURN API Key <ExternalLink size={11} />
            </a>{' '}
            (50 GB/mo free: <em>TURN → Credentials → Create Credential → Get credential → Show API Key</em>).
            Saved in this browser — enter on both Host and Peer.
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: compact ? '1fr' : 'minmax(200px, 2fr) minmax(150px, 1fr)',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                Metered TURN API Key (or Credentials URL / ICE JSON)
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type={showSecret ? 'text' : 'password'}
                  className="input"
                  placeholder="Paste Metered TURN Credential API Key..."
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  autoComplete="off"
                  spellCheck={false}
                  style={{ flex: 1, minWidth: 0, padding: '5px 9px', fontSize: '0.8rem' }}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowSecret((s) => !s)}
                  title={showSecret ? 'Hide key' : 'Show key'}
                  style={{ padding: '5px 8px' }}
                >
                  {showSecret ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--muted)', fontWeight: 600 }}>
                Metered Domain (Optional)
              </span>
              <input
                type="text"
                className="input"
                placeholder="yourapp.metered.live"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                onKeyDown={handleInputKeyDown}
                autoComplete="off"
                spellCheck={false}
                style={{ width: '100%', boxSizing: 'border-box', padding: '5px 9px', fontSize: '0.8rem' }}
              />
            </div>
          </div>

          {statusInfo && (
            <div
              style={{
                fontSize: '0.77rem',
                padding: '6px 9px',
                borderRadius: 6,
                background:
                  statusInfo.kind === 'ok'
                    ? 'rgba(16, 185, 129, 0.12)'
                    : 'rgba(239, 68, 68, 0.14)',
                border: `1px solid ${
                  statusInfo.kind === 'ok'
                    ? 'rgba(16, 185, 129, 0.4)'
                    : 'rgba(239, 68, 68, 0.45)'
                }`,
                color: statusInfo.kind === 'ok' ? '#6ee7b7' : '#fca5a5',
              }}
            >
              {statusInfo.text}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
              Tip: Newly created Metered credentials can take ~1–2 min to propagate.
            </span>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={testing || !apiKeyInput.trim()}
                onClick={() => void handleTestOnly()}
                style={{ padding: '4px 9px', fontSize: '0.76rem' }}
              >
                {testing ? <Loader2 size={13} /> : <RefreshCw size={13} />}
                Test Relay
              </button>

              {isConfigured && (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  disabled={testing}
                  onClick={handleClear}
                  style={{ padding: '4px 9px', fontSize: '0.76rem' }}
                >
                  <Trash2 size={13} />
                  Clear
                </button>
              )}

              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={testing || !apiKeyInput.trim()}
                onClick={() => void handleSave()}
                style={{ padding: '4px 10px', fontSize: '0.76rem' }}
              >
                {testing ? <Loader2 size={13} /> : <Check size={13} />}
                {primaryLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
