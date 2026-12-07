import React, { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import {
  getAuthorPat,
  setAuthorPat,
  setAuthorUnlocked,
  setCustomAuthorPassphrase,
  verifyAuthorPassphrase,
} from '../engine/authorPublish';

interface AuthorModalProps {
  isOpen: boolean;
  isUnlocked: boolean;
  onClose: () => void;
  onUnlockedChange: (unlocked: boolean) => void;
}

export const AuthorModal: React.FC<AuthorModalProps> = ({
  isOpen,
  isUnlocked,
  onClose,
  onUnlockedChange,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [pat, setPat] = useState(() => getAuthorPat());
  const [newPassphrase, setNewPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setBusy(true);
    try {
      const ok = await verifyAuthorPassphrase(passphrase);
      if (!ok) {
        setError('Incorrect author passphrase.');
        setBusy(false);
        return;
      }
      if (pat.trim()) {
        setAuthorPat(pat.trim());
      }
      setAuthorUnlocked(true);
      onUnlockedChange(true);
      setPassphrase('');
      setStatus('Author Mode unlocked! Official Edit & Publish buttons are now visible.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setAuthorPat(pat);
    if (newPassphrase.trim()) {
      await setCustomAuthorPassphrase(newPassphrase.trim());
      setNewPassphrase('');
      setStatus('Saved GitHub PAT and updated Author Passphrase on this browser.');
    } else {
      setStatus('Saved GitHub PAT.');
    }
  };

  const handleLock = () => {
    setAuthorUnlocked(false);
    onUnlockedChange(false);
    setStatus(null);
    setError(null);
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        background: 'rgba(2, 6, 23, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: 'min(480px, 100%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          borderColor: 'rgba(234, 179, 8, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={20} color="var(--gold)" />
            <h3 style={{ margin: 0, color: 'var(--gold)' }}>
              {isUnlocked ? 'Author Mode Settings' : 'Author Mode Login'}
            </h3>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} title="Close">
            <X size={14} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
          {isUnlocked
            ? 'You can edit Official Scenarios directly in Studio, update their Version & Changelog, test locally, and Publish to GitHub.'
            : 'Enter your Author Passphrase to reveal Official Scenario editing and GitHub publishing controls.'}
        </p>

        {!isUnlocked ? (
          <form onSubmit={handleUnlock} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>
                Author Passphrase
              </label>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Enter author passphrase..."
                style={{ width: '100%' }}
                autoFocus
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>
                GitHub Personal Access Token (optional now, required to Publish)
              </label>
              <input
                type="password"
                value={pat}
                onChange={(e) => setPat(e.target.value)}
                placeholder="ghp_... or github_pat_... (Contents: Read & Write)"
                style={{ width: '100%' }}
              />
            </div>
            {error && (
              <div style={{ fontSize: '0.8rem', color: '#fca5a5', background: 'rgba(239,68,68,0.12)', padding: '6px 10px', borderRadius: 6 }}>
                {error}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button type="button" className="btn btn-sm" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-primary" disabled={busy}>
                <Unlock size={14} /> {busy ? 'Verifying...' : 'Unlock Author Mode'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>
                GitHub PAT (saved locally in this browser only)
              </label>
              <input
                type="password"
                value={pat}
                onChange={(e) => setPat(e.target.value)}
                placeholder="ghp_... or github_pat_..."
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)', marginBottom: 4 }}>
                Change Author Passphrase (leave blank to keep current)
              </label>
              <input
                type="password"
                value={newPassphrase}
                onChange={(e) => setNewPassphrase(e.target.value)}
                placeholder="New passphrase..."
                style={{ width: '100%' }}
              />
            </div>
            {status && (
              <div style={{ fontSize: '0.8rem', color: '#86efac', background: 'rgba(34,197,94,0.12)', padding: '6px 10px', borderRadius: 6 }}>
                {status}
              </div>
            )}
            {error && (
              <div style={{ fontSize: '0.8rem', color: '#fca5a5', background: 'rgba(239,68,68,0.12)', padding: '6px 10px', borderRadius: 6 }}>
                {error}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={handleLock}
                title="Hide Author buttons and lock Author Mode"
              >
                <Lock size={14} /> Lock Author Mode
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={onClose}>
                  Close
                </button>
                <button type="submit" className="btn btn-sm btn-primary">
                  <KeyRound size={14} /> Save Settings
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
