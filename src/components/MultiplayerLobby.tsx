import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Lock,
  LogOut,
  Pencil,
  Play,
  Shield,
  Sparkles,
  Upload,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { buildInviteUrl, finalizeLobbyStart } from '../engine/p2pTransport';
import { summarizeOutcomeRange } from '../engine/scriptCodec';
import type { LobbyState } from '../types/multiplayer';
import type { Hero, Scenario } from '../types/scenario';
import { TurnConnectionSettings } from './TurnConnectionSettings';

export interface MultiplayerLobbyProps {
  scenario: Scenario;
  lobbyState: LobbyState;
  localControllerId: string;
  isHost: boolean;
  onClaimHero: (characterId: string | null) => void;
  onUpdateDisplayName?: (nextName: string) => void;
  onStartMatch: (
    lobbyState: LobbyState,
    claimedHeroes: Array<Hero & { controllerId: string }>,
  ) => void;
  onLeaveLobby?: () => void;
  onLoadSaveFile?: (file: File) => void;
  onClearSave?: () => void;
  onTurnSettingsChanged?: () => void;
  inviteUrl?: string;
  errorMessage?: string | null;
}

export function MultiplayerLobby({
  scenario,
  lobbyState,
  localControllerId,
  isHost,
  onClaimHero,
  onUpdateDisplayName,
  onStartMatch,
  onLeaveLobby,
  onLoadSaveFile,
  onClearSave,
  onTurnSettingsChanged,
  inviteUrl,
  errorMessage,
}: MultiplayerLobbyProps) {
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [expandedSkillsHeroId, setExpandedSkillsHeroId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const vspInputRef = useRef<HTMLInputElement>(null);
  const isSaveLocked = Boolean(lobbyState.lockedSaveInfo);

  const resolvedInviteUrl = useMemo(
    () => inviteUrl ?? buildInviteUrl(lobbyState.roomCode),
    [inviteUrl, lobbyState.roomCode],
  );

  useEffect(() => {
    if (!copiedInvite) return;
    const timer = window.setTimeout(() => setCopiedInvite(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedInvite]);

  const playerByControllerId = useMemo(() => {
    const map = new Map<string, LobbyState['players'][number]>();
    for (const player of lobbyState.players) {
      map.set(player.controllerId, player);
    }
    return map;
  }, [lobbyState.players]);

  const localPlayer = playerByControllerId.get(localControllerId);
  const localClaimedHeroId = localPlayer?.claimedHeroId ?? null;
  const claimedCount = Object.keys(lobbyState.heroClaims).length;
  const isLobbyPhase = lobbyState.phase === 'lobby';

  const handleCopyInvite = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(resolvedInviteUrl);
        setCopiedInvite(true);
      }
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  const handleStart = () => {
    if (!isHost || !isLobbyPhase || claimedCount === 0) {
      return;
    }
    const finalized = finalizeLobbyStart(lobbyState, scenario);
    onStartMatch(finalized.lobbyState, finalized.claimedHeroes);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--gold)' }}>
              {scenario.meta.name}
            </h2>
            <span className="badge badge-gold">Room: {lobbyState.roomCode}</span>
            <span className="badge badge-purple">
              {isHost ? 'Host' : 'Peer'} · {isLobbyPhase ? 'Lobby Draft' : 'In Match'}
            </span>
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
            Each connected player claims 1 hero from the scenario roster. Unclaimed heroes remain
            benched when the match starts.
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleCopyInvite}
            title={resolvedInviteUrl}
          >
            {copiedInvite ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
            {copiedInvite ? 'Copied Invite Link' : 'Copy Invite Link'}
          </button>

          {onLeaveLobby && (
            <button type="button" className="btn btn-sm btn-danger" onClick={onLeaveLobby}>
              <LogOut size={14} />
              Leave Lobby
            </button>
          )}
        </div>
      </div>

      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          background: 'var(--surface-2)',
        }}
      >
        <span style={{ fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600 }}>
          Invite URL:
        </span>
        <code
          style={{
            flex: 1,
            minWidth: 200,
            fontSize: '0.8rem',
            color: 'var(--cyan)',
            wordBreak: 'break-all',
          }}
        >
          {resolvedInviteUrl}
        </code>
      </div>

      {/* Savepoint (.vsp) Loader & Lock Indicator */}
      {(isHost || lobbyState.lockedSaveInfo) && (
        <div
          className="card"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            borderColor: isSaveLocked ? 'rgba(250, 204, 21, 0.55)' : 'var(--border)',
            background: isSaveLocked ? 'rgba(250, 204, 21, 0.08)' : 'var(--surface-2)',
          }}
        >
          {lobbyState.lockedSaveInfo ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-gold">
                  <Lock size={12} /> Savepoint Loaded — Heroes &amp; Loadouts Locked
                </span>
                <span style={{ fontSize: '0.78rem', color: '#e2e8f0' }}>
                  Saved {new Date(lobbyState.lockedSaveInfo.savedAt).toLocaleString()} • {lobbyState.lockedSaveInfo.partyGold}g • {lobbyState.lockedSaveInfo.heroCount} heroes
                </span>
              </div>
              {isHost && onClearSave && isLobbyPhase && (
                <button type="button" className="btn btn-sm btn-danger" onClick={onClearSave}>
                  <X size={13} /> Unload Savepoint (Fresh Run)
                </button>
              )}
            </>
          ) : (
            <>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                Optional: Load a <code>.vsp</code> savepoint matching <strong>{scenario.meta.name}</strong> to resume a saved party.
              </div>
              {onLoadSaveFile && isLobbyPhase && (
                <>
                  <input
                    ref={vspInputRef}
                    type="file"
                    accept=".vsp"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onLoadSaveFile(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => vspInputRef.current?.click()}
                  >
                    <Upload size={13} color="var(--emerald)" /> Load Savepoint (.vsp)
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      <TurnConnectionSettings
        onSettingsApplied={onTurnSettingsChanged}
        hasConnectionError={Boolean(
          errorMessage && /turn|connect to peer|sdp|ice/i.test(errorMessage),
        )}
      />

      {errorMessage && (
        <div
          className="card"
          style={{
            borderColor: 'rgba(239, 68, 68, 0.5)',
            background: 'var(--crimson-soft)',
            color: '#fca5a5',
            fontSize: '0.88rem',
          }}
        >
          {errorMessage}
        </div>
      )}

      <div className="split-layout-wide">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <Users size={16} color="var(--cyan)" />
              <span>Players ({lobbyState.players.length})</span>
            </div>
            <span className="badge">{claimedCount} claimed</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {lobbyState.players.map((player) => {
              const isLocal = player.controllerId === localControllerId;
              const claimedHero = player.claimedHeroId
                ? scenario.heroes.find((c) => c.id === player.claimedHeroId)
                : undefined;

              return (
                <div
                  key={player.controllerId}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: `1px solid ${isLocal ? 'var(--gold)' : 'var(--border)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, minWidth: 0 }}>
                      {player.isHost && <Crown size={14} color="var(--gold)" />}
                      <span>
                        {player.displayName}
                        {isLocal ? ' (You)' : ''}
                      </span>
                      {isLocal && onUpdateDisplayName && isLobbyPhase && !editingName && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          title="Change your display name"
                          onClick={() => {
                            setNameDraft(player.displayName);
                            setEditingName(true);
                          }}
                          style={{ padding: '2px 5px', fontSize: '0.7rem', lineHeight: 1 }}
                        >
                          <Pencil size={11} />
                        </button>
                      )}
                    </div>
                    <span
                      className={`badge ${player.connected ? 'badge-emerald' : 'badge-crimson'}`}
                    >
                      {player.connected ? <Wifi size={11} /> : <WifiOff size={11} />}
                      {player.connected ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  {isLocal && editingName && onUpdateDisplayName && (
                    <form
                      style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = nameDraft.trim();
                        if (clean) {
                          onUpdateDisplayName(clean);
                        }
                        setEditingName(false);
                      }}
                    >
                      <input
                        type="text"
                        className="input"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        maxLength={24}
                        autoFocus
                        style={{ flex: 1, minWidth: 0, padding: '3px 8px', fontSize: '0.78rem' }}
                      />
                      <button type="submit" className="btn btn-sm btn-primary" style={{ padding: '3px 8px', fontSize: '0.74rem' }}>
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ padding: '3px 7px', fontSize: '0.74rem' }}
                        onClick={() => setEditingName(false)}
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Hero: {claimedHero ? claimedHero.name : 'Unclaimed'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {scenario.heroes.length === 0 ? (
            <div className="card" style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
              No playable heroes are defined in this scenario&apos;s roster.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: 12,
              }}
            >
              {scenario.heroes.map((character) => {
              const ownerControllerId = lobbyState.heroClaims[character.id];
              const ownerPlayer = ownerControllerId
                ? playerByControllerId.get(ownerControllerId)
                : undefined;
              const isClaimedByLocal = ownerControllerId === localControllerId;
              const isClaimedByOther =
                Boolean(ownerControllerId) && ownerControllerId !== localControllerId;

              return (
                <div
                  key={character.id}
                  className="card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                    opacity: isClaimedByOther ? 0.55 : 1,
                    borderColor: isClaimedByLocal
                      ? 'var(--gold)'
                      : isClaimedByOther
                        ? 'var(--border)'
                        : 'var(--border)',
                    background: isClaimedByLocal ? 'var(--gold-soft)' : 'var(--surface)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1rem' }}>{character.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                          {character.role} · Lv {character.level}
                        </div>
                      </div>

                      {isClaimedByLocal && (
                        <span className="badge badge-gold">
                          <UserCheck size={12} />
                          Yours
                        </span>
                      )}
                      {isClaimedByOther && (
                        <span className="badge">
                          <Lock size={12} />
                          {ownerPlayer?.displayName ?? 'Locked'}
                          {ownerPlayer && !ownerPlayer.connected ? ' (Offline)' : ''}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 6,
                        fontSize: '0.76rem',
                        color: 'var(--muted)',
                      }}
                    >
                      <span className="badge">HP {character.maxHp}</span>
                      {character.maxSp !== undefined && (
                        <span className="badge">SP {character.maxSp}</span>
                      )}
                      {character.maxMana !== undefined && (
                        <span className="badge">MP {character.maxMana}</span>
                      )}
                      <span className="badge">
                        <Shield size={11} /> AC {character.ac}
                      </span>
                      <button
                        type="button"
                        className={`badge ${expandedSkillsHeroId === character.id ? 'badge-purple' : ''}`}
                        onClick={() =>
                          setExpandedSkillsHeroId((cur) => (cur === character.id ? null : character.id))
                        }
                        title="Click to inspect hero skills"
                        style={{
                          cursor: 'pointer',
                          border:
                            expandedSkillsHeroId === character.id
                              ? '1px solid var(--purple)'
                              : '1px solid var(--border)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Sparkles size={11} />
                        {character.skills.length} skills
                        {expandedSkillsHeroId === character.id ? (
                          <ChevronUp size={11} />
                        ) : (
                          <ChevronDown size={11} />
                        )}
                      </button>
                    </div>

                    {expandedSkillsHeroId === character.id && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          padding: 8,
                          borderRadius: 8,
                          background: 'rgba(15, 23, 42, 0.75)',
                          border: '1px solid rgba(168, 85, 247, 0.35)',
                        }}
                      >
                        {character.skills.length === 0 ? (
                          <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                            No skills configured.
                          </div>
                        ) : (
                          character.skills.map((skill) => (
                            <div
                              key={skill.id}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 3,
                                padding: '6px 8px',
                                borderRadius: 6,
                                background: 'rgba(255, 255, 255, 0.03)',
                                border: '1px solid rgba(148, 163, 184, 0.16)',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 6,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <strong style={{ fontSize: '0.8rem', color: 'var(--gold)' }}>
                                  {skill.name}
                                </strong>
                                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                  {(skill.spCost ?? 0) > 0 && (
                                    <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}>
                                      {skill.spCost} SP
                                    </span>
                                  )}
                                  {(skill.manaCost ?? 0) > 0 && (
                                    <span className="badge badge-purple" style={{ fontSize: '0.68rem' }}>
                                      {skill.manaCost} MP
                                    </span>
                                  )}
                                  <span className="badge" style={{ fontSize: '0.68rem' }}>
                                    {skill.target}
                                  </span>
                                </div>
                              </div>
                              <div style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>
                                {skill.description || summarizeOutcomeRange(skill.blocks)}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {character.backstory && (
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--muted)',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {character.backstory}
                      </div>
                    )}
                  </div>

                  <div>
                    {isSaveLocked ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ width: '100%', justifyContent: 'center' }}
                        disabled
                      >
                        <Lock size={12} />{' '}
                        {isClaimedByLocal
                          ? 'Assigned to You (Locked)'
                          : isClaimedByOther
                            ? `Assigned to ${ownerPlayer?.displayName ?? 'Player'}`
                            : 'Locked by Savepoint'}
                      </button>
                    ) : isClaimedByLocal ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ width: '100%', justifyContent: 'center' }}
                        disabled={!isLobbyPhase}
                        onClick={() => onClaimHero(null)}
                      >
                        Unclaim Hero
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`btn btn-sm ${isClaimedByOther ? '' : 'btn-primary'}`}
                        style={{ width: '100%', justifyContent: 'center' }}
                        disabled={isClaimedByOther || !isLobbyPhase}
                        onClick={() => onClaimHero(character.id)}
                      >
                        {isClaimedByOther
                          ? `Claimed by ${ownerPlayer?.displayName ?? 'Player'}`
                          : localClaimedHeroId
                            ? 'Switch to This Hero'
                            : 'Claim Hero'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          )}

          <div
            className="card"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
              {claimedCount === 0
                ? 'At least 1 hero must be claimed before starting the match.'
                : `${claimedCount} of ${scenario.heroes.length} heroes claimed.`}
            </div>

            {isHost ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isLobbyPhase || claimedCount === 0}
                onClick={handleStart}
              >
                <Play size={15} />
                Start Match
              </button>
            ) : (
              <span className="badge badge-purple">Waiting for Host to start the match...</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
