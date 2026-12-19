import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, LogOut, RotateCw, Wifi } from 'lucide-react';
import type { AwardedItem, CampaignResultsPayload, Hero, Scenario, SessionLogEntry, VoyageScriptSave } from '../types/scenario';
import type {
  LobbyState,
  LootToastPayload,
  MultiplayerRole,
  PeerIntent,
  WorldSnapshot,
} from '../types/multiplayer';
import {
  applyLobbyIntent,
  createInitialLobbyState,
  createP2PRoomSession,
  finalizeLobbyStart,
  getOrCreateControllerId,
  markLobbyPeerDisconnected,
  resetLobbyToWaiting,
  type P2PRoomSession,
  type P2PTransportFactory,
} from '../engine/p2pTransport';
import { MultiplayerLobby } from './MultiplayerLobby';
import { PlayAdventure } from './PlayAdventure';
import { TurnConnectionSettings } from './TurnConnectionSettings';
import { importSaveVsp } from '../engine/scenarioIO';
import { validateSaveForScenario } from '../engine/worldChecksum';

interface PlayerWindowProps {
  scenario: Scenario;
  partyGold: number;
  inventory: AwardedItem[];
  logs: SessionLogEntry[];
  initialSave?: VoyageScriptSave | null;
  multiplayerRole?: MultiplayerRole;
  roomCode?: string;
  displayName?: string;
  onUpdateDisplayName?: (nextName: string) => void;
  transportFactory?: P2PTransportFactory;
  onAwardLoot: (gold: number, items: AwardedItem[]) => void;
  onConsumeItem: (itemId: string) => void;
  onRestoreState?: (gold: number, items: AwardedItem[]) => void;
  onPlaySaveUpdated?: (scenarioId: string) => void;
  onLog: (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => void;
  onClearLogs: () => void;
  onExitToStudio: () => void;
  onExitToMainMenu?: () => void;
}

export const PlayerWindow: React.FC<PlayerWindowProps> = ({
  scenario,
  partyGold,
  inventory,
  logs,
  initialSave,
  multiplayerRole = 'singleplayer',
  roomCode = '',
  displayName = 'Player',
  onUpdateDisplayName,
  transportFactory,
  onAwardLoot,
  onConsumeItem,
  onRestoreState,
  onPlaySaveUpdated,
  onLog,
  onExitToStudio,
  onExitToMainMenu,
}) => {
  const [isPortraitMobile, setIsPortraitMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 900 : false
  );

  const localControllerId = useMemo(
    () => (multiplayerRole === 'singleplayer' ? 'local' : getOrCreateControllerId()),
    [multiplayerRole]
  );

  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;

  const [p2pSession, setP2pSession] = useState<P2PRoomSession | null>(null);
  const [lobbyState, setLobbyState] = useState<LobbyState | null>(() =>
    multiplayerRole === 'host' && roomCode
      ? createInitialLobbyState({
          roomCode,
          hostPeerId: 'host',
          hostControllerId: localControllerId,
          hostDisplayName: displayName || 'Host',
          scenario,
        })
      : null
  );
  const [activeScenario, setActiveScenario] = useState<Scenario | null>(() =>
    multiplayerRole === 'host' ? scenario : null
  );
  const [claimedHeroes, setClaimedHeroes] = useState<Array<Hero & { controllerId: string }>>([]);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [lobbySave, setLobbySave] = useState<VoyageScriptSave | null>(() => initialSave ?? null);
  const [turnSettingsRevision, setTurnSettingsRevision] = useState(0);

  const lobbyStateRef = useRef<LobbyState | null>(lobbyState);
  lobbyStateRef.current = lobbyState;
  const activeScenarioRef = useRef<Scenario | null>(activeScenario);
  activeScenarioRef.current = activeScenario;
  const sessionRef = useRef<P2PRoomSession | null>(null);
  const sentReconnectRef = useRef(false);
  const reconnectRetriesRef = useRef(0);
  const reconnectRetryTimerRef = useRef<number | null>(null);

  const worldSnapshotListenerRef = useRef<((snap: WorldSnapshot) => void) | null>(null);
  const lootToastListenerRef = useRef<((toast: LootToastPayload) => void) | null>(null);
  const campaignCompletedListenerRef = useRef<((results: CampaignResultsPayload) => void) | null>(null);
  const peerIntentListenerRef = useRef<((intent: PeerIntent, peerId: string) => void) | null>(null);
  const intentRejectedListenerRef = useRef<((reason: string) => void) | null>(null);
  const pendingWorldSnapshotRef = useRef<WorldSnapshot | null>(null);
  const pendingCampaignResultsRef = useRef<CampaignResultsPayload | null>(null);

  const registerWorldSnapshotHandler = useCallback(
    (handler: ((snap: WorldSnapshot) => void) | null) => {
      worldSnapshotListenerRef.current = handler;
      if (handler && pendingWorldSnapshotRef.current) {
        handler(pendingWorldSnapshotRef.current);
      }
    },
    []
  );

  const registerLootToastHandler = useCallback(
    (handler: ((toast: LootToastPayload) => void) | null) => {
      lootToastListenerRef.current = handler;
    },
    []
  );

  const registerCampaignCompletedHandler = useCallback(
    (handler: ((results: CampaignResultsPayload) => void) | null) => {
      campaignCompletedListenerRef.current = handler;
      if (handler && pendingCampaignResultsRef.current) {
        handler(pendingCampaignResultsRef.current);
      }
    },
    []
  );

  const registerPeerIntentHandler = useCallback(
    (handler: ((intent: PeerIntent, peerId: string) => void) | null) => {
      peerIntentListenerRef.current = handler;
    },
    []
  );

  const registerIntentRejectedHandler = useCallback(
    (handler: ((reason: string) => void) | null) => {
      intentRejectedListenerRef.current = handler;
    },
    []
  );

  useEffect(() => {
    const check = () => {
      setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);

    const ori = (screen as Screen & { orientation?: { lock?: (mode: string) => Promise<void>; unlock?: () => void } }).orientation;
    ori?.lock?.('landscape').catch(() => {});

    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      try {
        ori?.unlock?.();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (multiplayerRole === 'singleplayer' || !roomCode.trim()) {
      setP2pSession(null);
      return;
    }

    sentReconnectRef.current = false;
    reconnectRetriesRef.current = 0;
    if (reconnectRetryTimerRef.current !== null) {
      window.clearTimeout(reconnectRetryTimerRef.current);
      reconnectRetryTimerRef.current = null;
    }
    pendingWorldSnapshotRef.current = null;
    setLobbyError(null);

    if (multiplayerRole === 'host') {
      const normalizedRoom = roomCode.trim().toUpperCase();
      const prevLobby = lobbyStateRef.current;
      if (
        prevLobby &&
        prevLobby.roomCode === normalizedRoom &&
        prevLobby.scenarioId === scenario.meta.id &&
        prevLobby.phase === 'lobby'
      ) {
        const refreshedLobby: LobbyState = {
          ...prevLobby,
          players: prevLobby.players.map((p) =>
            p.controllerId === localControllerId ? { ...p, connected: true } : { ...p, connected: false },
          ),
        };
        lobbyStateRef.current = refreshedLobby;
        setLobbyState(refreshedLobby);
      } else {
        const initialLobby = createInitialLobbyState({
          roomCode,
          hostPeerId: 'host',
          hostControllerId: localControllerId,
          hostDisplayName: displayNameRef.current || 'Host',
          scenario,
        });
        lobbyStateRef.current = initialLobby;
        setLobbyState(initialLobby);
        setClaimedHeroes([]);
      }
      activeScenarioRef.current = scenario;
      setActiveScenario(scenario);
    } else {
      lobbyStateRef.current = null;
      setLobbyState(null);
      activeScenarioRef.current = null;
      setActiveScenario(null);
      setClaimedHeroes([]);
    }

    let cancelled = false;
    const session = createP2PRoomSession({
      role: multiplayerRole,
      roomCode: roomCode.trim().toUpperCase(),
      controllerId: localControllerId,
      displayName: displayNameRef.current || (multiplayerRole === 'host' ? 'Host' : 'Player'),
      transportFactory,
      onPeerJoin: (peerId) => {
        if (cancelled) return;
        if (multiplayerRole === 'host') {
          const curLobby = lobbyStateRef.current;
          if (curLobby) {
            void session.sendBroadcast({ type: 'LobbySnapshot', lobby: curLobby }, peerId);
          }
          void session.sendScenario(scenario, peerId);
        } else {
          const curLobby = lobbyStateRef.current;
          const currentName = displayNameRef.current || 'Player';
          if (curLobby?.phase === 'playing') {
            void session.sendIntent({
              type: 'RequestReconnectSyncIntent',
              controllerId: localControllerId,
              displayName: currentName,
            });
          } else {
            void session.sendIntent({
              type: 'JoinLobbyIntent',
              controllerId: localControllerId,
              displayName: currentName,
            });
          }
        }
      },
      onPeerLeave: (peerId) => {
        if (cancelled || multiplayerRole !== 'host') return;
        const curLobby = lobbyStateRef.current;
        if (!curLobby) return;
        const nextLobby = markLobbyPeerDisconnected(curLobby, peerId);
        if (nextLobby !== curLobby) {
          lobbyStateRef.current = nextLobby;
          setLobbyState(nextLobby);
          void session.sendBroadcast({ type: 'LobbySnapshot', lobby: nextLobby });
        }
      },
      onIntent: (intent, peerId) => {
        if (cancelled || multiplayerRole !== 'host') return;
        if (
          intent.type === 'JoinLobbyIntent' ||
          intent.type === 'ClaimHeroIntent' ||
          intent.type === 'RequestReconnectSyncIntent'
        ) {
          const curLobby = lobbyStateRef.current;
          if (!curLobby) return;
          const res = applyLobbyIntent(curLobby, intent, peerId, scenario.heroes);
          if (!res.accepted) {
            void session.sendBroadcast(
              {
                type: 'IntentRejected',
                targetControllerId: intent.controllerId,
                reason: res.reason ?? 'Lobby action rejected',
              },
              peerId
            );
            return;
          }
          lobbyStateRef.current = res.state;
          setLobbyState(res.state);
          void session.sendBroadcast({ type: 'LobbySnapshot', lobby: res.state });

          if (intent.type === 'JoinLobbyIntent') {
            void session.sendScenario(scenario, peerId);
          } else if (intent.type === 'RequestReconnectSyncIntent' && res.state.phase === 'playing') {
            void session.sendScenario(scenario, peerId);
            peerIntentListenerRef.current?.(intent, peerId);
          }
          return;
        }
        peerIntentListenerRef.current?.(intent, peerId);
      },
      onBroadcast: (broadcast) => {
        if (cancelled || multiplayerRole !== 'peer') return;
        if (broadcast.type === 'ScenarioPayload') {
          activeScenarioRef.current = broadcast.scenario;
          setActiveScenario(broadcast.scenario);
          const curLobby = lobbyStateRef.current;
          if (curLobby?.phase === 'playing') {
            const finalized = finalizeLobbyStart(curLobby, broadcast.scenario);
            setClaimedHeroes(finalized.claimedHeroes);
          }
          return;
        }
        if (broadcast.type === 'LobbySnapshot') {
          lobbyStateRef.current = broadcast.lobby;
          setLobbyState(broadcast.lobby);
          setLobbyError(null);
          if (broadcast.lobby.phase === 'lobby') {
            pendingWorldSnapshotRef.current = null;
            pendingCampaignResultsRef.current = null;
            sentReconnectRef.current = false;
          } else if (broadcast.lobby.phase === 'playing') {
            if (activeScenarioRef.current) {
              const finalized = finalizeLobbyStart(broadcast.lobby, activeScenarioRef.current);
              setClaimedHeroes(finalized.claimedHeroes);
            }
            if (!sentReconnectRef.current) {
              sentReconnectRef.current = true;
              void session.sendIntent({
                type: 'RequestReconnectSyncIntent',
                controllerId: localControllerId,
                displayName: displayNameRef.current || 'Player',
              });
            }
          }
          return;
        }
        if (broadcast.type === 'WorldSnapshot') {
          pendingWorldSnapshotRef.current = broadcast.snapshot;
          if (broadcast.snapshot.campaignResults) {
            pendingCampaignResultsRef.current = broadcast.snapshot.campaignResults;
          }
          worldSnapshotListenerRef.current?.(broadcast.snapshot);
          return;
        }
        if (broadcast.type === 'LootToast') {
          lootToastListenerRef.current?.(broadcast.toast);
          return;
        }
        if (broadcast.type === 'CampaignCompleted') {
          pendingCampaignResultsRef.current = broadcast.results;
          campaignCompletedListenerRef.current?.(broadcast.results);
          return;
        }
        if (broadcast.type === 'IntentRejected') {
          if (broadcast.targetControllerId === localControllerId) {
            setLobbyError(broadcast.reason);
            intentRejectedListenerRef.current?.(broadcast.reason);
            const curLobby = lobbyStateRef.current;
            const notInMatch = !(curLobby?.phase === 'playing' && activeScenarioRef.current !== null);
            if (
              curLobby?.phase === 'playing' &&
              notInMatch &&
              reconnectRetriesRef.current < 3
            ) {
              reconnectRetriesRef.current += 1;
              if (reconnectRetryTimerRef.current !== null) {
                window.clearTimeout(reconnectRetryTimerRef.current);
              }
              reconnectRetryTimerRef.current = window.setTimeout(() => {
                if (cancelled) return;
                void session.sendIntent({
                  type: 'RequestReconnectSyncIntent',
                  controllerId: localControllerId,
                  displayName: displayNameRef.current || 'Player',
                });
              }, 1500);
            }
          }
        }
      },
      onError: (err) => {
        if (!cancelled) {
          setLobbyError(err.message);
        }
      },
    });

    sessionRef.current = session;
    setP2pSession(session);

    if (multiplayerRole === 'host') {
      void session.getSelfPeerId().then((selfId) => {
        if (cancelled || !selfId) return;
        const curLobby = lobbyStateRef.current;
        if (!curLobby) return;
        const updated: LobbyState = {
          ...curLobby,
          hostPeerId: selfId,
          players: curLobby.players.map((p) =>
            p.controllerId === localControllerId ? { ...p, peerId: selfId } : p
          ),
        };
        lobbyStateRef.current = updated;
        setLobbyState(updated);
      });
    } else {
      void session.sendIntent({
        type: 'JoinLobbyIntent',
        controllerId: localControllerId,
        displayName: displayNameRef.current || 'Player',
      });
    }

    const peerSyncRetryId =
      multiplayerRole === 'peer'
        ? window.setInterval(() => {
            if (cancelled) return;
            if (lobbyStateRef.current && activeScenarioRef.current) {
              if (peerSyncRetryId !== null) window.clearInterval(peerSyncRetryId);
              return;
            }
            const currentName = displayNameRef.current || 'Player';
            if (lobbyStateRef.current?.phase === 'playing') {
              void session.sendIntent({
                type: 'RequestReconnectSyncIntent',
                controllerId: localControllerId,
                displayName: currentName,
              });
            } else {
              void session.sendIntent({
                type: 'JoinLobbyIntent',
                controllerId: localControllerId,
                displayName: currentName,
              });
            }
          }, 2500)
        : null;

    return () => {
      cancelled = true;
      if (peerSyncRetryId !== null) {
        window.clearInterval(peerSyncRetryId);
      }
      if (reconnectRetryTimerRef.current !== null) {
        window.clearTimeout(reconnectRetryTimerRef.current);
        reconnectRetryTimerRef.current = null;
      }
      sessionRef.current = null;
      setP2pSession(null);
      void session.leave();
    };
  }, [multiplayerRole, roomCode, localControllerId, scenario, transportFactory, turnSettingsRevision]);

  const handleClaimHero = (characterId: string | null) => {
    const session = sessionRef.current;
    if (!session) return;
    setLobbyError(null);

    if (multiplayerRole === 'host') {
      const curLobby = lobbyStateRef.current;
      if (!curLobby) return;
      const res = applyLobbyIntent(
        curLobby,
        { type: 'ClaimHeroIntent', controllerId: localControllerId, characterId },
        curLobby.hostPeerId,
        scenario.heroes
      );
      if (!res.accepted) {
        setLobbyError(res.reason ?? 'Unable to claim hero');
        return;
      }
      lobbyStateRef.current = res.state;
      setLobbyState(res.state);
      void session.sendBroadcast({ type: 'LobbySnapshot', lobby: res.state });
    } else {
      void session.sendIntent({
        type: 'ClaimHeroIntent',
        controllerId: localControllerId,
        characterId,
      });
    }
  };

  const handleStartMatch = (
    finalizedLobby: LobbyState,
    heroes: Array<Hero & { controllerId: string }>
  ) => {
    if (multiplayerRole !== 'host') return;
    lobbyStateRef.current = finalizedLobby;
    setLobbyState(finalizedLobby);
    setClaimedHeroes(heroes);
    void sessionRef.current?.sendBroadcast({
      type: 'LobbySnapshot',
      lobby: finalizedLobby,
    });
  };

  const handleUpdateDisplayName = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    displayNameRef.current = clean;
    onUpdateDisplayName?.(clean);
    const session = sessionRef.current;
    if (!session) return;

    if (multiplayerRole === 'host') {
      const curLobby = lobbyStateRef.current;
      if (!curLobby) return;
      const nextLobby: LobbyState = {
        ...curLobby,
        players: curLobby.players.map((p) =>
          p.controllerId === localControllerId ? { ...p, displayName: clean } : p
        ),
      };
      lobbyStateRef.current = nextLobby;
      setLobbyState(nextLobby);
      void session.sendBroadcast({ type: 'LobbySnapshot', lobby: nextLobby });
    } else {
      void session.sendIntent({
        type: 'JoinLobbyIntent',
        controllerId: localControllerId,
        displayName: clean,
      });
    }
  };

  const requestLandscape = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // ignore
    }
    try {
      const ori = (screen as Screen & { orientation?: { lock?: (mode: string) => Promise<void> } }).orientation;
      await ori?.lock?.('landscape');
    } catch {
      // ignore
    }
  };

  const handleReturnToLobby = () => {
    const curLobby = lobbyStateRef.current;
    pendingWorldSnapshotRef.current = null;
    pendingCampaignResultsRef.current = null;
    sentReconnectRef.current = false;
    if (!curLobby) return;
    const nextLobby = resetLobbyToWaiting(curLobby);
    lobbyStateRef.current = nextLobby;
    setLobbyState(nextLobby);
    if (multiplayerRole === 'host') {
      void sessionRef.current?.sendBroadcast({
        type: 'LobbySnapshot',
        lobby: nextLobby,
      });
    }
  };

  const renderContent = () => {
    if (multiplayerRole === 'singleplayer') {
      return (
        <PlayAdventure
          scenario={scenario}
          partyGold={partyGold}
          inventory={inventory}
          logs={logs}
          initialSave={initialSave}
          onAwardLoot={onAwardLoot}
          onConsumeItem={onConsumeItem}
          onRestoreState={onRestoreState}
          onPlaySaveUpdated={onPlaySaveUpdated}
          onLog={onLog}
          onExitToStudio={onExitToStudio}
          onExitToMainMenu={onExitToMainMenu ?? onExitToStudio}
        />
      );
    }

    const inMatch = lobbyState?.phase === 'playing' && activeScenario !== null;
    if (inMatch && activeScenario) {
      return (
        <PlayAdventure
          scenario={activeScenario}
          partyGold={partyGold}
          inventory={inventory}
          logs={logs}
          initialSave={lobbySave ?? initialSave}
          multiplayerRole={multiplayerRole}
          localControllerId={localControllerId}
          p2pSession={p2pSession}
          claimedHeroes={claimedHeroes}
          lobbyState={lobbyState}
          initialWorldSnapshot={pendingWorldSnapshotRef.current}
          initialCampaignResults={pendingCampaignResultsRef.current}
          onRegisterWorldSnapshotHandler={registerWorldSnapshotHandler}
          onRegisterLootToastHandler={registerLootToastHandler}
          onRegisterCampaignCompletedHandler={registerCampaignCompletedHandler}
          onRegisterPeerIntentHandler={registerPeerIntentHandler}
          onRegisterIntentRejectedHandler={registerIntentRejectedHandler}
          onReturnToLobby={handleReturnToLobby}
          onExitToMainMenu={onExitToMainMenu ?? onExitToStudio}
          onAwardLoot={onAwardLoot}
          onConsumeItem={onConsumeItem}
          onRestoreState={onRestoreState}
          onPlaySaveUpdated={onPlaySaveUpdated}
          onLog={onLog}
          onExitToStudio={onExitToStudio}
        />
      );
    }

    if (lobbyState && activeScenario) {
      const handleLoadSaveInLobby = async (file: File) => {
        try {
          const save = await importSaveVsp(file);
          const check = validateSaveForScenario(save, activeScenario);
          if (!check.valid) {
            setLobbyError(check.error ?? 'Savepoint does not match this scenario.');
            return;
          }
          setLobbySave(save);
          setLobbyError(null);
          const latestLobby = lobbyStateRef.current;
          if (!latestLobby) return;
          const savedHeroIds = save.heroes.map((h) => h.sourceId).filter(Boolean);
          const nextClaims: Record<string, string> = {};
          const nextPlayers = latestLobby.players.map((p, idx) => {
            const assignedHeroId = savedHeroIds[idx] ?? null;
            if (assignedHeroId) nextClaims[assignedHeroId] = p.controllerId;
            return { ...p, claimedHeroId: assignedHeroId };
          });
          const nextLobby: LobbyState = {
            ...latestLobby,
            players: nextPlayers,
            heroClaims: nextClaims,
            lockedSaveInfo: {
              savedAt: save.savedAt,
              scenarioName: save.scenarioName,
              worldChecksum: save.worldChecksum,
              currentMapId: save.currentMapId,
              partyGold: save.partyGold ?? 0,
              heroCount: save.heroes.length,
              savedHeroIds,
            },
          };
          lobbyStateRef.current = nextLobby;
          setLobbyState(nextLobby);
          void p2pSession?.sendBroadcast({ type: 'LobbySnapshot', lobby: nextLobby });
        } catch (err) {
          setLobbyError(`Failed to load .vsp: ${(err as Error).message}`);
        }
      };

      const handleClearSaveInLobby = () => {
        setLobbySave(null);
        setLobbyError(null);
        const nextLobby: LobbyState = {
          ...lobbyState,
          lockedSaveInfo: null,
        };
        lobbyStateRef.current = nextLobby;
        setLobbyState(nextLobby);
        void p2pSession?.sendBroadcast({ type: 'LobbySnapshot', lobby: nextLobby });
      };

      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            overflowY: 'auto',
            padding: 20,
            boxSizing: 'border-box',
          }}
        >
          <div style={{ maxWidth: 1100, margin: '0 auto' }}>
            <MultiplayerLobby
              scenario={activeScenario}
              lobbyState={lobbyState}
              localControllerId={localControllerId}
              isHost={multiplayerRole === 'host'}
              onClaimHero={handleClaimHero}
              onUpdateDisplayName={handleUpdateDisplayName}
              onStartMatch={handleStartMatch}
              onLeaveLobby={onExitToStudio}
              onLoadSaveFile={multiplayerRole === 'host' ? handleLoadSaveInLobby : undefined}
              onClearSave={multiplayerRole === 'host' ? handleClearSaveInLobby : undefined}
              onTurnSettingsChanged={() => setTurnSettingsRevision((r) => r + 1)}
              errorMessage={lobbyError}
            />
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          overflowY: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          boxSizing: 'border-box',
        }}
      >
        <div
          className="card"
          style={{
            maxWidth: 480,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 12,
          }}
        >
          <div className="badge badge-purple">
            <Wifi size={13} /> Room {roomCode.toUpperCase()}
          </div>
          <Loader2 size={32} color="var(--gold)" />
          <h3 style={{ margin: 0, color: 'var(--gold)' }}>Connecting to Host...</h3>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>
            Waiting for the Host&apos;s lobby state and scenario payload to arrive over P2P WebRTC.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span className={`badge ${lobbyState ? 'badge-emerald' : ''}`}>
              Lobby State: {lobbyState ? 'Received' : 'Waiting...'}
            </span>
            <span className={`badge ${activeScenario ? 'badge-emerald' : ''}`}>
              Scenario Data: {activeScenario ? 'Received' : 'Waiting...'}
            </span>
          </div>
          {lobbyError && (
            <div style={{ fontSize: '0.82rem', color: '#fca5a5' }}>{lobbyError}</div>
          )}
          <TurnConnectionSettings
            compact
            onSettingsApplied={() => setTurnSettingsRevision((r) => r + 1)}
            hasConnectionError={Boolean(
              lobbyError && /turn|connect to peer|sdp|ice/i.test(lobbyError),
            )}
          />
          <button type="button" className="btn btn-sm btn-danger" onClick={onExitToStudio}>
            <LogOut size={14} /> Leave Room
          </button>
        </div>
      </div>
    );
  };

  return (
    <div style={{ width: '100vw', height: '100dvh', overflow: 'hidden', background: '#0b0e14', position: 'relative' }}>
      {renderContent()}

      {isPortraitMobile && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(11, 14, 20, 0.97)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 24,
            gap: 14,
          }}
        >
          <RotateCw size={48} color="var(--gold)" />
          <h2 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--gold)' }}>Landscape Mode Required</h2>
          <p style={{ margin: 0, maxWidth: 320, fontSize: '0.92rem', color: 'var(--muted)' }}>
            VoyageScript Play Mode is designed for landscape orientation. Please rotate your device sideways or tap below to lock landscape.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-primary" onClick={requestLandscape}>
              <RotateCw size={15} /> Switch to Landscape
            </button>
            <button type="button" className="btn" onClick={onExitToStudio}>
              <LogOut size={15} /> Back to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

