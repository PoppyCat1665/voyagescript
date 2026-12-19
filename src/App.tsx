import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { validateSaveForScenario } from './engine/worldChecksum';
import {
  ArrowLeft,
  BookOpen,
  CloudUpload,
  Compass,
  Download,
  Flame,
  FolderOpen,
  History,
  Map as MapIcon,
  MessageSquare,
  MoreHorizontal,
  Music,
  Package,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Upload,
  Users,
  Wifi,
} from 'lucide-react';
import type { AwardedItem, Scenario, ScenarioRules, SessionLogEntry, VoyageScriptSave, VsfFieldPreset } from './types/scenario';
import { validateFieldPresetsRecord } from './engine/fieldCodec';
import type { MultiplayerRole } from './types/multiplayer';
import { generateRoomCode, getSavedPlayerName, parseRoomCodeFromUrl, savePlayerName } from './engine/p2pTransport';
import { TurnConnectionSettings } from './components/TurnConnectionSettings';
import { STARTER_SCENARIO } from './data/starterScenario';
import { SHOWCASE_CAMPAIGN } from './data/showcaseCampaign';
import { AETHELGARD_CAMPAIGN } from './data/aethelgardCampaign';
import { VERIDIAN_CAMPAIGN } from './data/veridianCampaign';
import { TCS_CAMPAIGN, TCS_COOP_CAMPAIGN } from './data/tcs';
import { APP_VERSION } from './data/changelog';
import { exportScenarioVss, importSaveVsp, importScenarioFile, importScenarioFolder } from './engine/scenarioIO';
import { migrateLegacyScenario } from './engine/scenarioMigration';
import { idbListPlaySaveIds, idbLoadAutosave, idbLoadPlaySave, idbSaveAutosave } from './engine/autosave';
import {
  compareScenarioVersions,
  fetchRemoteOfficialOverrides,
  getAuthorPat,
  idbDeleteOfficialOverride,
  idbLoadAllOfficialOverrides,
  idbSaveOfficialOverride,
  isAuthorSecretUrl,
  isAuthorUnlocked,
  publishOfficialScenarioToGitHub,
} from './engine/authorPublish';
import { FileManager } from './components/FileManager';
import { MainMenu } from './components/MainMenu';
import { EditorHub } from './components/EditorHub';
import { AnimatedBackdrop } from './components/AnimatedBackdrop';

const SettingsModal = lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const AuthorModal = lazy(() => import('./components/AuthorModal').then((m) => ({ default: m.AuthorModal })));
const ChangelogModal = lazy(() => import('./components/ChangelogModal').then((m) => ({ default: m.ChangelogModal })));
const ScriptingDocsModal = lazy(() => import('./components/ScriptingDocsModal').then((m) => ({ default: m.ScriptingDocsModal })));
const ParticleEditorModal = lazy(() => import('./components/ParticleEditorModal').then((m) => ({ default: m.ParticleEditorModal })));
const PlayAdventure = lazy(() => import('./components/PlayAdventure').then((m) => ({ default: m.PlayAdventure })));
const PlayerWindow = lazy(() => import('./components/PlayerWindow').then((m) => ({ default: m.PlayerWindow })));
const MapEditor = lazy(() => import('./components/MapEditor').then((m) => ({ default: m.MapEditor })));
const NpcEditor = lazy(() => import('./components/NpcEditor').then((m) => ({ default: m.NpcEditor })));
const VariablesEditor = lazy(() => import('./components/VariablesEditor').then((m) => ({ default: m.VariablesEditor })));
const WorldEditor = lazy(() => import('./components/WorldEditor').then((m) => ({ default: m.WorldEditor })));
const EntityCreator = lazy(() => import('./components/EntityCreator').then((m) => ({ default: m.EntityCreator })));
const ChestManager = lazy(() => import('./components/ChestManager').then((m) => ({ default: m.ChestManager })));
const EncounterRunner = lazy(() => import('./components/EncounterRunner').then((m) => ({ default: m.EncounterRunner })));
const MediaPoolManager = lazy(() => import('./components/MediaPoolManager').then((m) => ({ default: m.MediaPoolManager })));
const FieldEditor = lazy(() => import('./components/FieldEditor').then((m) => ({ default: m.FieldEditor })));

const LIBRARY_KEY = 'voyagescript_library_v1';
const ACTIVE_KEY = 'voyagescript_active_v1';
const UPDATED_AT_KEY = 'voyagescript_autosave_ts_v1';
const FIELD_PRESETS_KEY = 'voyagescript_field_presets_v1';
const LEGACY_LIBRARY_KEY = 'dnd_scenario_studio_library_v1';
const LEGACY_ACTIVE_KEY = 'dnd_scenario_studio_active_v1';

type ActiveTab = 'play' | 'map' | 'npcs' | 'media' | 'particles' | 'variables' | 'encounter' | 'creator' | 'chests' | 'world';

function isNativeAppShell(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    __TAURI_INTERNALS__?: unknown;
    __TAURI__?: unknown;
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  return Boolean(
    w.__TAURI_INTERNALS__ ||
      w.__TAURI__ ||
      w.Capacitor?.isNativePlatform?.() ||
      window.location.protocol === 'tauri:' ||
      window.location.protocol === 'capacitor:' ||
      window.location.hostname === 'tauri.localhost'
  );
}

function createBlankScenario(): Scenario {
  const id = `scn_${Date.now().toString(36)}`;
  return {
    meta: {
      id,
      name: 'Untitled Scenario',
      author: 'Creator',
      version: '1.0.0',
      summary: 'A fresh blank VoyageScript scenario.',
    },
    worldMarkdown: '# New World\n\nDescribe your world background, factions, and rules here.',
    heroes: [
      {
        id: `char_${Date.now().toString(36)}`,
        name: 'Adventurer',
        role: 'Fighter',
        level: 1,
        xp: 0,
        maxHp: 24,
        ac: 14,
        backstory: '',
        skills: [
          {
            id: `sk_${Date.now().toString(36)}`,
            name: 'Strike',
            description: 'Reliable weapon strike.',
            target: 'single_monster',
            blocks: [{ id: 'b_init', type: 'damage', min: 5, max: 8, scope: 'target' }],
          },
        ],
      },
    ],
    monsters: [],
    chests: [],
    maps: [
      {
        id: `map_${Date.now().toString(36)}`,
        name: 'Starting Area',
        width: 10,
        height: 8,
        tiles: Array(80).fill('stone'),
        placements: [],
      },
    ],
    variables: [],
    globalTurnStart: [],
    globalTurnEnd: [],
  };
}

const DEFAULT_RULES: ScenarioRules = {
  coinHeadsFormula: '50',
  trapDc: 12,
  trapDamageFormula: '4',
  turnOrderMode: 'initiative',
  critMin: 20,
  fumbleMax: 1,
  customDiceSides: [4, 6, 8, 10, 12, 20, 100],
  xpToNextLevelFormula: 'level * 100',
  hpPerLevelFormula: '8',
  dmgPerLevelFormula: 'level * 2',
};

class ChunkErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '40dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            padding: 24,
            background: 'var(--bg)',
            color: 'var(--text)',
            textAlign: 'center',
          }}
        >
          <strong style={{ color: 'var(--crimson)', fontSize: '1rem' }}>
            Failed to load view
          </strong>
          <span style={{ color: 'var(--muted)', fontSize: '0.84rem', maxWidth: 420 }}>
            {this.state.error.message || 'A module failed to load. Please retry or reload.'}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => this.setState({ error: null })}
            >
              Retry
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => window.location.reload()}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [library, setLibrary] = useState<Scenario[]>(() => {
    try {
      const saved = localStorage.getItem(LIBRARY_KEY) ?? localStorage.getItem(LEGACY_LIBRARY_KEY);
      if (saved) {
        localStorage.setItem(LIBRARY_KEY, saved);
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          let list: Scenario[] = parsed.map(migrateLegacyScenario);
          const seededFlag = localStorage.getItem('voyagescript_showcase_seeded_v2') ?? localStorage.getItem('dnd_showcase_seeded_v2');
          if (!seededFlag) {
            localStorage.setItem('voyagescript_showcase_seeded_v2', '1');
            list = [...list.filter((s: Scenario) => s.meta?.id !== SHOWCASE_CAMPAIGN.meta.id), SHOWCASE_CAMPAIGN];
          } else {
            localStorage.setItem('voyagescript_showcase_seeded_v2', '1');
          }
          const aethelgardSeeded = localStorage.getItem('voyagescript_aethelgard_seeded_v2') ?? localStorage.getItem('dnd_aethelgard_seeded_v2');
          if (!aethelgardSeeded) {
            localStorage.setItem('voyagescript_aethelgard_seeded_v2', '1');
            list = [...list.filter((s: Scenario) => s.meta?.id !== AETHELGARD_CAMPAIGN.meta.id), AETHELGARD_CAMPAIGN];
          } else {
            localStorage.setItem('voyagescript_aethelgard_seeded_v2', '1');
          }
          const veridianSeeded = localStorage.getItem('voyagescript_veridian_seeded_v1') ?? localStorage.getItem('dnd_veridian_seeded_v1');
          if (!veridianSeeded) {
            localStorage.setItem('voyagescript_veridian_seeded_v1', '1');
            list = [...list.filter((s: Scenario) => s.meta?.id !== VERIDIAN_CAMPAIGN.meta.id), VERIDIAN_CAMPAIGN];
          } else {
            localStorage.setItem('voyagescript_veridian_seeded_v1', '1');
          }
          const tcsSeeded = localStorage.getItem('voyagescript_tcs_seeded_v1');
          if (!tcsSeeded) {
            localStorage.setItem('voyagescript_tcs_seeded_v1', '1');
            list = [...list.filter((s: Scenario) => s.meta?.id !== TCS_CAMPAIGN.meta.id), TCS_CAMPAIGN];
          } else {
            localStorage.setItem('voyagescript_tcs_seeded_v1', '1');
          }
          const tcsCoopSeeded = localStorage.getItem('voyagescript_tcs_coop_seeded_v1');
          if (!tcsCoopSeeded) {
            localStorage.setItem('voyagescript_tcs_coop_seeded_v1', '1');
            list = [...list.filter((s: Scenario) => s.meta?.id !== TCS_COOP_CAMPAIGN.meta.id), TCS_COOP_CAMPAIGN];
          } else {
            localStorage.setItem('voyagescript_tcs_coop_seeded_v1', '1');
          }
          return list;
        }
      }
    } catch {
      // ignore corrupt storage
    }
    localStorage.setItem('voyagescript_showcase_seeded_v2', '1');
    localStorage.setItem('voyagescript_aethelgard_seeded_v2', '1');
    localStorage.setItem('voyagescript_veridian_seeded_v1', '1');
    localStorage.setItem('voyagescript_tcs_seeded_v1', '1');
    localStorage.setItem('voyagescript_tcs_coop_seeded_v1', '1');
    return [STARTER_SCENARIO, SHOWCASE_CAMPAIGN, AETHELGARD_CAMPAIGN, VERIDIAN_CAMPAIGN, TCS_CAMPAIGN, TCS_COOP_CAMPAIGN];
  });

  const [activeId, setActiveId] = useState<string>(() => {
    try {
      const urlScenario = new URLSearchParams(window.location.search).get('scenario');
      if (urlScenario) return urlScenario;
      const savedActive = localStorage.getItem(ACTIVE_KEY) ?? localStorage.getItem(LEGACY_ACTIVE_KEY);
      if (savedActive) {
        localStorage.setItem(ACTIVE_KEY, savedActive);
        return savedActive;
      }
    } catch {
      // ignore
    }
    return STARTER_SCENARIO.meta.id;
  });

  const [isPlayerMode, setIsPlayerMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'play' || Boolean(parseRoomCodeFromUrl());
  });
  const [multiplayerRole, setMultiplayerRole] = useState<MultiplayerRole>(() => {
    const room = parseRoomCodeFromUrl();
    if (!room) return 'singleplayer';
    const params = new URLSearchParams(window.location.search);
    return params.get('role') === 'host' ? 'host' : 'peer';
  });
  const [roomCode, setRoomCode] = useState<string>(() => parseRoomCodeFromUrl() ?? '');
  const [displayName, setDisplayName] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlName = params.get('name')?.trim();
    if (urlName) return urlName;
    const saved = getSavedPlayerName();
    if (saved) return saved;
    return parseRoomCodeFromUrl() ? 'Player' : 'Host';
  });
  const [joinRoomInput, setJoinRoomInput] = useState<string>('');
  const [joinNameInput, setJoinNameInput] = useState<string>(() => getSavedPlayerName() || 'Player');
  const [joinModalOpen, setJoinModalOpen] = useState<boolean>(false);
  const [needsInviteNameConfirm, setNeedsInviteNameConfirm] = useState<boolean>(() => {
    const room = parseRoomCodeFromUrl();
    if (!room) return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('role') !== 'host' && !params.get('name')?.trim();
  });

  const [view, setView] = useState<'menu' | 'play' | 'editor_hub' | 'editor' | 'studio' | 'field_editor'>('menu');
  const [localFieldPresets, setLocalFieldPresets] = useState<Record<string, VsfFieldPreset>>(() => {
    try {
      const raw = localStorage.getItem(FIELD_PRESETS_KEY);
      if (raw) {
        return validateFieldPresetsRecord(JSON.parse(raw)) ?? {};
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const handleSaveFieldPreset = (preset: VsfFieldPreset) => {
    setLocalFieldPresets((prev) => {
      const next = { ...prev, [preset.fieldId]: preset };
      try {
        localStorage.setItem(FIELD_PRESETS_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    setScenario((s) => ({
      ...s,
      fieldPresets: { ...(s.fieldPresets ?? {}), [preset.fieldId]: preset },
    }));
  };
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [advancedMode, setAdvancedMode] = useState<boolean>(true);
  const [changelogOpen, setChangelogOpen] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);
  const [particleEditorOpen, setParticleEditorOpen] = useState<boolean>(false);
  const [particleEditorInitialId, setParticleEditorInitialId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [tab, setTab] = useState<ActiveTab>('map');
  const [logs, setLogs] = useState<SessionLogEntry[]>([]);
  const [partyGold, setPartyGold] = useState(25);
  const [inventory, setInventory] = useState<AwardedItem[]>([]);
  const [pendingSave, setPendingSave] = useState<VoyageScriptSave | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [autosaveLabel, setAutosaveLabel] = useState<string>('Autosaved');

  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const idbReadyRef = useRef<boolean>(false);

  const [authorUnlocked, setAuthorUnlockedState] = useState<boolean>(() => isAuthorUnlocked());
  const [authorModalOpen, setAuthorModalOpen] = useState<boolean>(() => isAuthorSecretUrl() && !isAuthorUnlocked());
  const [remoteOfficialOverrides, setRemoteOfficialOverrides] = useState<Record<string, Scenario>>({});
  const [localOfficialOverrides, setLocalOfficialOverrides] = useState<Record<string, Scenario>>({});
  const [publishConfirmScenario, setPublishConfirmScenario] = useState<Scenario | null>(null);
  const [publishAlsoVdev, setPublishAlsoVdev] = useState<boolean>(true);
  const [publishBusy, setPublishBusy] = useState<boolean>(false);

  const BASE_OFFICIAL_SCENARIOS: Scenario[] = [STARTER_SCENARIO, TCS_CAMPAIGN, TCS_COOP_CAMPAIGN];
  const OFFICIAL_IDS = new Set(BASE_OFFICIAL_SCENARIOS.map((s) => s.meta.id));

  const OFFICIAL_SCENARIOS: Scenario[] = BASE_OFFICIAL_SCENARIOS.map((base) => {
    const id = base.meta.id;
    let resolved = base;
    const remote = remoteOfficialOverrides[id];
    if (remote && compareScenarioVersions(remote.meta.version, base.meta.version) >= 0) {
      resolved = remote;
    }
    if (authorUnlocked && localOfficialOverrides[id]) {
      resolved = localOfficialOverrides[id];
    }
    return resolved;
  });

  useEffect(() => {
    const ids = [STARTER_SCENARIO.meta.id, TCS_CAMPAIGN.meta.id, TCS_COOP_CAMPAIGN.meta.id];
    fetchRemoteOfficialOverrides(ids).then((remote) => {
      if (Object.keys(remote).length > 0) setRemoteOfficialOverrides(remote);
    });
    idbLoadAllOfficialOverrides().then((local) => {
      if (Object.keys(local).length > 0) setLocalOfficialOverrides(local);
    });
    const onHash = () => {
      if (isAuthorSecretUrl()) setAuthorModalOpen(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const scenario =
    OFFICIAL_SCENARIOS.find((s) => s.meta.id === activeId) ??
    library.find((s) => s.meta.id === activeId) ??
    library[0] ??
    STARTER_SCENARIO;

  const setScenario = (updater: Scenario | ((prev: Scenario) => Scenario)) => {
    if (authorUnlocked && OFFICIAL_IDS.has(activeId)) {
      const current = OFFICIAL_SCENARIOS.find((s) => s.meta.id === activeId) ?? STARTER_SCENARIO;
      const nextScn = typeof updater === 'function' ? updater(current) : updater;
      setLocalOfficialOverrides((prev) => ({ ...prev, [activeId]: nextScn }));
      setAutosaveLabel('Saving Draft...');
      idbSaveOfficialOverride(nextScn)
        .then(() => setAutosaveLabel('Official Draft Saved'))
        .catch(() => setAutosaveLabel('Warning: Draft Save Failed'));
      return;
    }
    setLibrary((prevLib) => {
      const idx = prevLib.findIndex((s) => s.meta.id === activeId);
      const current =
        idx >= 0
          ? prevLib[idx]
          : (OFFICIAL_SCENARIOS.find((s) => s.meta.id === activeId) ?? prevLib[0] ?? STARTER_SCENARIO);
      const nextScn = typeof updater === 'function' ? updater(current) : updater;
      if (idx === -1) return [nextScn, ...prevLib];
      const copy = [...prevLib];
      copy[idx] = nextScn;
      return copy;
    });
  };

  const requestPublishOfficial = (scn: Scenario) => {
    if (!getAuthorPat()) {
      setStatusMsg('Enter your GitHub PAT in Author Mode Settings before publishing.');
      setAuthorModalOpen(true);
      return;
    }
    setPublishConfirmScenario(scn);
  };

  const handleConfirmPublishOfficial = async () => {
    if (!publishConfirmScenario) return;
    setPublishBusy(true);
    try {
      const branches = publishAlsoVdev ? ['main', 'vdev-1'] : ['main'];
      await publishOfficialScenarioToGitHub({
        scenario: publishConfirmScenario,
        pat: getAuthorPat(),
        branches,
      });
      const id = publishConfirmScenario.meta.id;
      setRemoteOfficialOverrides((prev) => ({ ...prev, [id]: publishConfirmScenario }));
      await idbDeleteOfficialOverride(id);
      setLocalOfficialOverrides((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setStatusMsg(
        `Published ${publishConfirmScenario.meta.name} v${publishConfirmScenario.meta.version} to ${branches.join(' & ')}!`
      );
      setPublishConfirmScenario(null);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'GitHub publish failed.');
    } finally {
      setPublishBusy(false);
    }
  };

  const handleRevertOfficial = async (scenarioId: string) => {
    await idbDeleteOfficialOverride(scenarioId);
    setLocalOfficialOverrides((prev) => {
      const next = { ...prev };
      delete next[scenarioId];
      return next;
    });
    setStatusMsg('Reverted local Official Scenario draft.');
  };

  // Hydrate from IndexedDB on mount if it has a newer autosave (e.g. when localStorage hit 5MB quota)
  useEffect(() => {
    let cancelled = false;
    idbLoadAutosave()
      .then((idbPayload) => {
        if (cancelled) return;
        const localTs = Number(localStorage.getItem(UPDATED_AT_KEY) ?? '0');
        if (
          idbPayload &&
          Array.isArray(idbPayload.library) &&
          idbPayload.library.length > 0 &&
          idbPayload.updatedAt > localTs
        ) {
          idbReadyRef.current = true;
          const restoredIds = new Set(idbPayload.library.map((s) => s.meta?.id));
          const missingOfficials = OFFICIAL_SCENARIOS.filter((o) => !restoredIds.has(o.meta.id));
          setLibrary([...idbPayload.library, ...missingOfficials]);
          const urlScenario = new URLSearchParams(window.location.search).get('scenario');
          if (idbPayload.activeId && !urlScenario) setActiveId(idbPayload.activeId);
          setAutosaveLabel('Restored from Autosave');
        }
      })
      .catch(() => {
        // IndexedDB unavailable; localStorage remains active
      })
      .finally(() => {
        if (!cancelled) idbReadyRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [cachedSaveIds, setCachedSaveIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    idbListPlaySaveIds()
      .then((ids) => setCachedSaveIds(new Set(ids)))
      .catch(() => {});
  }, []);

  // Dual autosave to localStorage + IndexedDB (debounced 400ms to keep Studio typing snappy)
  useEffect(() => {
    if (!idbReadyRef.current) return;

    const timer = window.setTimeout(() => {
      const now = Date.now();
      let localOk = false;
      try {
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
        localStorage.setItem(ACTIVE_KEY, activeId);
        localStorage.setItem(UPDATED_AT_KEY, String(now));
        localOk = true;
      } catch {
        // localStorage quota exceeded (e.g. large Media Pool) — IndexedDB handles full backup
      }

      idbSaveAutosave({ library, activeId, updatedAt: now })
        .then(() => {
          const t = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setAutosaveLabel(localOk ? `Autosaved ${t}` : `Autosaved (DB) ${t}`);
        })
        .catch(() => {
          if (!localOk) setAutosaveLabel('Save Warning (Storage Full)');
        });
    }, 400);

    return () => window.clearTimeout(timer);
  }, [library, activeId]);

  const addLog = (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => {
    const now = new Date();
    const timestamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [
      { ...entry, id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, timestamp },
      ...prev.slice(0, 99),
    ]);
  };

  const handleAwardLoot = (gold: number, items: AwardedItem[]) => {
    setPartyGold((g) => g + gold);
    setInventory((prev) => {
      const next = [...prev];
      for (const awarded of items) {
        const existingIdx = next.findIndex((i) => i.item.id === awarded.item.id);
        if (existingIdx >= 0) {
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: next[existingIdx].quantity + awarded.quantity,
          };
        } else {
          next.push(awarded);
        }
      }
      return next;
    });
  };

  const handleConsumeItem = (itemId: string) => {
    setInventory((prev) =>
      prev
        .map((entry) =>
          entry.item.id === itemId ? { ...entry, quantity: entry.quantity - 1 } : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  };

  const addOrReplaceImported = (loaded: Scenario, sourceLabel: string) => {
    const uniqueId = loaded.meta.id || `scn_${Date.now().toString(36)}`;
    const normalized: Scenario = { ...loaded, meta: { ...loaded.meta, id: uniqueId } };
    setLibrary((prev) => {
      const exists = prev.some((s) => s.meta.id === uniqueId);
      return exists ? prev.map((s) => (s.meta.id === uniqueId ? normalized : s)) : [normalized, ...prev];
    });
    setActiveId(uniqueId);
    setStatusMsg(`Imported "${normalized.meta.name}" from ${sourceLabel}.`);
    setView('studio');
  };

  const handleImportZipFile = async (file: File) => {
    try {
      const loaded = await importScenarioFile(file);
      addOrReplaceImported(loaded, file.name.endsWith('.json') ? '.json' : '.vss');
    } catch (err) {
      setStatusMsg(`Failed to import scenario: ${(err as Error).message}`);
    }
  };

  const handleImportVspFile = async (file: File) => {
    try {
      const save = await importSaveVsp(file);
      const target = library.find((s) => s.meta.id === save.scenarioId);
      if (!target) {
        alert(`Scenario "${save.scenarioName}" (${save.scenarioId}) is not in your library. Import its .vss file first!`);
        return;
      }
      const check = validateSaveForScenario(save, target);
      if (!check.valid) {
        alert(check.error ?? 'Savepoint does not match the current version of this scenario.');
        return;
      }
      setActiveId(target.meta.id);
      setPartyGold(save.partyGold ?? 0);
      setInventory(save.inventory ?? []);
      setPendingSave(save);
      setIsPlayerMode(true);
    } catch (err) {
      alert(`Failed to load .vsp save: ${(err as Error).message}`);
    }
  };

  const handleImportFolderFiles = async (files: FileList) => {
    try {
      const loaded = await importScenarioFolder(files);
      addOrReplaceImported(loaded, 'folder');
    } catch (err) {
      setStatusMsg(`Failed to import folder: ${(err as Error).message}`);
    }
  };

  const handleCreateBlank = () => {
    const blank = createBlankScenario();
    setLibrary((prev) => [blank, ...prev]);
    setActiveId(blank.meta.id);
    setTab('world');
    setView('studio');
  };

  const handleCreateFromStarter = () => {
    const id = `scn_${Date.now().toString(36)}`;
    const clone: Scenario = {
      ...JSON.parse(JSON.stringify(STARTER_SCENARIO)),
      meta: {
        ...STARTER_SCENARIO.meta,
        id,
        name: `${STARTER_SCENARIO.meta.name} (Copy)`,
      },
    };
    setLibrary((prev) => [clone, ...prev]);
    setActiveId(id);
    setView('studio');
  };

  const handleDeleteScenario = (id: string) => {
    setLibrary((prev) => {
      const next = prev.filter((s) => s.meta.id !== id);
      if (activeId === id && next[0]) setActiveId(next[0].meta.id);
      return next;
    });
  };

  const handleStartScenario = (target: Scenario = scenario) => {
    const now = Date.now();
    const nextLib = library.some((s) => s.meta.id === target.meta.id) ? library : [target, ...library];
    setActiveId(target.meta.id);
    try {
      localStorage.setItem(ACTIVE_KEY, target.meta.id);
      localStorage.setItem(UPDATED_AT_KEY, String(now));
    } catch {
      // ignore
    }
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(nextLib));
    } catch {
      // ignore 5MB quota on large media libraries
    }
    void idbSaveAutosave({ library: nextLib, activeId: target.meta.id, updatedAt: now });
    setMultiplayerRole('singleplayer');
    setRoomCode('');
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'play');
    url.searchParams.set('scenario', target.meta.id);
    url.searchParams.delete('room');
    url.searchParams.delete('role');
    if (isNativeAppShell()) {
      window.history.replaceState({}, '', url.toString());
      setIsPlayerMode(true);
      return;
    }
    const win = window.open(url.toString(), '_blank');
    if (!win) {
      setIsPlayerMode(true);
    }
  };

  const handleHostMultiplayer = (target: Scenario = scenario) => {
    const code = generateRoomCode(6);
    const now = Date.now();
    const nextLib = library.some((s) => s.meta.id === target.meta.id) ? library : [target, ...library];
    setActiveId(target.meta.id);
    try {
      localStorage.setItem(ACTIVE_KEY, target.meta.id);
      localStorage.setItem(UPDATED_AT_KEY, String(now));
    } catch {
      // ignore
    }
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(nextLib));
    } catch {
      // ignore 5MB quota on large media libraries
    }
    void idbSaveAutosave({ library: nextLib, activeId: target.meta.id, updatedAt: now });
    setPendingSave(null);
    setMultiplayerRole('host');
    setRoomCode(code);
    const cleanHostName = joinNameInput.trim() || getSavedPlayerName() || 'Host';
    savePlayerName(cleanHostName);
    setDisplayName(cleanHostName);
    setNeedsInviteNameConfirm(false);
    setJoinModalOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'play');
    url.searchParams.set('scenario', target.meta.id);
    url.searchParams.set('room', code);
    url.searchParams.set('role', 'host');
    window.history.replaceState({}, '', url.toString());
    setIsPlayerMode(true);
  };

  const handleJoinRoom = (rawCode: string, rawName: string) => {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      setStatusMsg('Please enter a room code to join.');
      return;
    }
    const cleanName = rawName.trim() || getSavedPlayerName() || 'Player';
    savePlayerName(cleanName);
    setPendingSave(null);
    setMultiplayerRole('peer');
    setRoomCode(normalized);
    setDisplayName(cleanName);
    setJoinNameInput(cleanName);
    setNeedsInviteNameConfirm(false);
    setJoinModalOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'play');
    url.searchParams.set('room', normalized);
    url.searchParams.delete('role');
    url.searchParams.set('name', cleanName);
    window.history.replaceState({}, '', url.toString());
    setIsPlayerMode(true);
  };

  const handleExitPlayerMode = () => {
    const url = new URL(window.location.href);
    const hadUrlParams =
      url.searchParams.has('mode') ||
      url.searchParams.has('room') ||
      url.searchParams.has('role') ||
      url.searchParams.has('name');
    if (hadUrlParams) {
      url.searchParams.delete('mode');
      url.searchParams.delete('room');
      url.searchParams.delete('role');
      url.searchParams.delete('name');
      window.history.replaceState({}, '', url.toString());
    }
    setMultiplayerRole('singleplayer');
    setRoomCode('');
    setNeedsInviteNameConfirm(false);
    setIsPlayerMode(false);
  };

  if (isPlayerMode && needsInviteNameConfirm && multiplayerRole === 'peer' && roomCode) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100dvh',
          overflowY: 'auto',
          background: '#0b0e14',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          boxSizing: 'border-box',
        }}
      >
        <form
          className="card"
          style={{
            maxWidth: 460,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
          onSubmit={(e) => {
            e.preventDefault();
            handleJoinRoom(roomCode, joinNameInput);
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--gold)' }}>Join Co-op Room</h2>
            <span className="badge badge-purple">
              <Wifi size={12} /> Room {roomCode}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
            Choose the display name other players will see in the lobby. It will be saved on this device.
          </p>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.84rem', color: 'var(--muted)' }}>
            Your Name
            <input
              type="text"
              className="input"
              placeholder="Player"
              value={joinNameInput}
              onChange={(e) => setJoinNameInput(e.target.value)}
              autoFocus
              maxLength={24}
            />
          </label>
          <TurnConnectionSettings compact saveButtonLabel="Save TURN Key" />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn btn-sm" onClick={handleExitPlayerMode}>
              Back to Menu
            </button>
            <button type="submit" className="btn btn-sm btn-primary">
              Join Room
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (isPlayerMode) {
    return (
      <ChunkErrorBoundary>
        <Suspense fallback={<div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', color: 'var(--muted)' }}>Loading Adventure...</div>}>
          <PlayerWindow
            scenario={scenario}
            partyGold={partyGold}
            inventory={inventory}
            logs={logs}
            initialSave={pendingSave}
            multiplayerRole={multiplayerRole}
            roomCode={roomCode}
            displayName={displayName}
            onUpdateDisplayName={(nextName) => {
              const clean = nextName.trim();
              if (!clean) return;
              savePlayerName(clean);
              setDisplayName(clean);
              setJoinNameInput(clean);
            }}
            onAwardLoot={handleAwardLoot}
            onConsumeItem={handleConsumeItem}
            onRestoreState={(gold, items) => {
              setPartyGold(gold);
              setInventory(items);
            }}
            onPlaySaveUpdated={(scnId) => {
              setCachedSaveIds((prev) => new Set(prev).add(scnId));
            }}
            onLog={addLog}
            onClearLogs={() => setLogs([])}
            onExitToStudio={() => {
              setPendingSave(null);
              handleExitPlayerMode();
            }}
            onExitToMainMenu={() => {
              setPendingSave(null);
              handleExitPlayerMode();
              setView('menu');
            }}
          />
        </Suspense>
      </ChunkErrorBoundary>
    );
  }

  if (view === 'menu') {
    return (
      <>
        <MainMenu
          onPlay={() => setView('play')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenEditor={() => setView('editor_hub')}
          onOpenChangelog={() => setChangelogOpen(true)}
          onOpenDocs={() => setDocsOpen(true)}
          isAuthorMode={authorUnlocked}
        />
        <ChunkErrorBoundary>
          <Suspense fallback={null}>
            {settingsOpen && (
              <SettingsModal
                displayName={displayName}
                onUpdateDisplayName={(nextName) => {
                  savePlayerName(nextName);
                  setDisplayName(nextName);
                  setJoinNameInput(nextName);
                }}
                onOpenChangelog={() => setChangelogOpen(true)}
                onOpenDocs={() => setDocsOpen(true)}
                onClose={() => setSettingsOpen(false)}
              />
            )}
            {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}
            {docsOpen && <ScriptingDocsModal onClose={() => setDocsOpen(false)} />}
          </Suspense>
        </ChunkErrorBoundary>
      </>
    );
  }

  if (view === 'field_editor') {
    const mergedPresets: Record<string, VsfFieldPreset> = {
      ...localFieldPresets,
      ...(scenario.fieldPresets ?? {}),
    };
    return (
      <ChunkErrorBoundary>
        <Suspense fallback={<div style={{ padding: 24, color: 'var(--muted)' }}>Loading Field Editor...</div>}>
          <FieldEditor
            savedPresets={mergedPresets}
            hasActiveScenario={Boolean(scenario.meta?.id)}
            onSaveToLibrary={handleSaveFieldPreset}
            onBack={() => setView('editor_hub')}
          />
        </Suspense>
      </ChunkErrorBoundary>
    );
  }

  if (view === 'editor_hub') {
    const officialIds = new Set(OFFICIAL_SCENARIOS.map((s) => s.meta.id));
    const customCount = library.filter((s) => !officialIds.has(s.meta.id)).length;
    return (
      <EditorHub
        customCount={customCount}
        officialCount={OFFICIAL_SCENARIOS.length}
        onBackToMenu={() => setView('menu')}
        onCreateBlank={handleCreateBlank}
        onCreateFromTemplate={handleCreateFromStarter}
        onOpenFileManager={() => setView('editor')}
        onOpenFieldEditor={() => setView('field_editor')}
        onImportZip={handleImportZipFile}
      />
    );
  }

  if (view === 'play' || view === 'editor') {
    const isPlaySelect = view === 'play';
    return (
      <div className="vs-page-with-backdrop">
        <AnimatedBackdrop />
        <div className="vs-page-content view-fade-enter">
          {isPlaySelect && (
            <div
              style={{
                maxWidth: 1080,
                margin: '0 auto',
                padding: '10px 12px 0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                boxSizing: 'border-box',
              }}
            >
              <span className="badge badge-purple">
                <Wifi size={12} /> P2P Co-op
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: '1 1 260px', justifyContent: 'flex-end' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Room Code (e.g. ABC123)"
                  value={joinRoomInput}
                  onChange={(e) => setJoinRoomInput(e.target.value.toUpperCase())}
                  style={{ flex: '1 1 130px', minWidth: 110, maxWidth: 170, padding: '5px 10px', fontSize: '0.82rem' }}
                />
                <input
                  type="text"
                  className="input"
                  placeholder="Your Name"
                  value={joinNameInput}
                  onChange={(e) => {
                    setJoinNameInput(e.target.value);
                    savePlayerName(e.target.value);
                  }}
                  style={{ flex: '1 1 100px', minWidth: 90, maxWidth: 130, padding: '5px 10px', fontSize: '0.82rem' }}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleJoinRoom(joinRoomInput, joinNameInput)}
                  disabled={!joinRoomInput.trim()}
                >
                  Join Room
                </button>
              </div>
            </div>
          )}
          <FileManager
            mode={isPlaySelect ? 'play' : 'editor'}
            scenarios={library}
            officialScenarios={OFFICIAL_SCENARIOS}
            activeScenarioId={scenario.meta.id}
            cachedSaveIds={cachedSaveIds}
            isAuthorMode={authorUnlocked}
            localOfficialOverrideIds={new Set(Object.keys(localOfficialOverrides))}
            onBackToMenu={() => setView(isPlaySelect ? 'menu' : 'editor_hub')}
            backLabel={isPlaySelect ? 'Menu' : 'Editor'}
            onEditOfficial={(scn) => {
              setActiveId(scn.meta.id);
              setView('studio');
            }}
            onPublishOfficial={requestPublishOfficial}
            onRevertOfficial={handleRevertOfficial}
            onOpenAuthorSettings={() => setAuthorModalOpen(true)}
            onSelectStudio={(scn) => {
              setActiveId(scn.meta.id);
              setView('studio');
            }}
            onStartPlay={(scn) => {
              setPendingSave(null);
              handleStartScenario(scn);
            }}
            onLoadCachedSave={async (scn) => {
              try {
                const save = await idbLoadPlaySave(scn.meta.id);
                if (!save) {
                  setPendingSave(null);
                  handleStartScenario(scn);
                  return;
                }
                setPendingSave(save);
                handleStartScenario(scn);
              } catch {
                setPendingSave(null);
                handleStartScenario(scn);
              }
            }}
            onHostMultiplayer={(scn) => handleHostMultiplayer(scn)}
            onCloneOfficial={(official) => {
              const id = `scn_${Date.now().toString(36)}`;
              const clone: Scenario = {
                ...JSON.parse(JSON.stringify(official)),
                meta: {
                  ...official.meta,
                  id,
                  name: `${official.meta.name} (Copy)`,
                },
              };
              setLibrary((prev) => [clone, ...prev]);
              setActiveId(id);
              setView('studio');
            }}
            onCreateBlank={handleCreateBlank}
            onCreateFromStarter={handleCreateFromStarter}
            onImportZip={handleImportZipFile}
            onImportFolder={handleImportFolderFiles}
            onExportZip={(scn) => exportScenarioVss(scn)}
            onImportVsp={handleImportVspFile}
            onDelete={handleDeleteScenario}
            onOpenChangelog={() => setChangelogOpen(true)}
            onOpenDocs={() => setDocsOpen(true)}
          />
          <Suspense fallback={null}>
            {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}
            {docsOpen && <ScriptingDocsModal onClose={() => setDocsOpen(false)} />}
          </Suspense>
        </div>
      </div>
    );
  }

  return (
    <>
      <AnimatedBackdrop />
      <div className="app-shell view-fade-enter" style={{ position: 'relative', zIndex: 1 }}>
        <header className="topbar" style={{ position: 'relative', zIndex: 2 }}>
        <div className="topbar-title-group" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => setView('editor')} title="Back to Scenario File Manager">
            <ArrowLeft size={14} /> <span className="topbar-desktop-only">Scenarios</span>
          </button>
          <span className="badge badge-gold topbar-desktop-only">VoyageScript</span>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => setChangelogOpen(true)}
            title="Update Log"
          >
            <History size={13} color="var(--gold)" /> {APP_VERSION}
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => setDocsOpen(true)}
            title="Scripting Documentation"
          >
            <BookOpen size={13} color="var(--cyan)" /> Docs
          </button>
          <strong className="topbar-scenario-title" style={{ fontSize: '1.05rem' }}>
            {scenario.meta.name}
          </strong>
          {statusMsg && (
            <span className="topbar-desktop-only" style={{ fontSize: '0.8rem', color: 'var(--emerald)' }}>
              {statusMsg}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <input
            ref={zipInputRef}
            type="file"
            accept=".vss,.json,.zip"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportZipFile(f);
              e.target.value = '';
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            webkitdirectory=""
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handleImportFolderFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />
          <span
            className={`badge ${autosaveLabel.includes('Warning') ? 'badge-crimson' : 'badge-emerald'}`}
            style={{ fontSize: '0.72rem' }}
            title="All studio edits are automatically saved to browser storage (localStorage + IndexedDB)"
          >
            {autosaveLabel}
          </span>
          <button
            type="button"
            className={`btn btn-sm topbar-desktop-only ${advancedMode ? 'btn-primary' : ''}`}
            onClick={() => setAdvancedMode((m) => !m)}
            title="Toggle between Simple and Advanced Creator Mode"
          >
            Mode: {advancedMode ? 'Advanced' : 'Simple'}
          </button>
          {authorUnlocked && OFFICIAL_IDS.has(scenario.meta.id) && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => requestPublishOfficial(scenario)}
              style={{ borderColor: 'var(--cyan)', color: '#67e8f9' }}
              title="Author Only: Commit & publish this Official Scenario update to GitHub"
            >
              <CloudUpload size={14} /> <span className="topbar-desktop-only">Publish Official</span>
            </button>
          )}
          <button type="button" className="btn btn-sm btn-primary" onClick={() => handleStartScenario(scenario)}>
            <Play size={14} /> <span className="topbar-desktop-only">Start Scenario</span>
            <span className="topbar-mobile-only">Play</span>
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => handleHostMultiplayer(scenario)}
            title="Host P2P Multiplayer Room"
          >
            <Wifi size={14} color="var(--cyan)" /> Host MP
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => setJoinModalOpen((v) => !v)}
            title="Join P2P Multiplayer Room"
          >
            <Users size={14} /> Join Room
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => folderInputRef.current?.click()}
          >
            <FolderOpen size={14} /> Import Folder
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => zipInputRef.current?.click()}
          >
            <Download size={14} /> Import .vss / .json
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => exportScenarioVss(scenario)}
          >
            <Upload size={14} /> Export .vss
          </button>
          <button
            type="button"
            className="btn btn-sm topbar-desktop-only"
            onClick={() => setScenario(STARTER_SCENARIO)}
            title="Reset to starter scenario"
          >
            <RotateCcw size={14} /> Reset
          </button>

          {/* Mobile overflow menu */}
          <div className="topbar-menu-wrap topbar-mobile-only">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="More studio actions"
              title="More actions"
            >
              <MoreHorizontal size={16} />
            </button>
            {mobileMenuOpen && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 55 }}
                  onClick={() => setMobileMenuOpen(false)}
                />
                <div className="topbar-menu-popover">
                  <button
                    type="button"
                    className={`btn btn-sm ${advancedMode ? 'btn-primary' : ''}`}
                    onClick={() => {
                      setAdvancedMode((m) => !m);
                      setMobileMenuOpen(false);
                    }}
                  >
                    Mode: {advancedMode ? 'Advanced' : 'Simple'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setDocsOpen(true);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <BookOpen size={14} color="var(--cyan)" /> Docs
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setChangelogOpen(true);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <History size={14} color="var(--gold)" /> {APP_VERSION}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      folderInputRef.current?.click();
                      setMobileMenuOpen(false);
                    }}
                  >
                    <FolderOpen size={14} /> Import Folder
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      zipInputRef.current?.click();
                      setMobileMenuOpen(false);
                    }}
                  >
                    <Download size={14} /> Import .vss / .json
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      exportScenarioVss(scenario);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <Upload size={14} /> Export .vss
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      setScenario(STARTER_SCENARIO);
                      setMobileMenuOpen(false);
                    }}
                  >
                    <RotateCcw size={14} /> Reset Scenario
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="main-grid">
        <main className="workspace-pane">
          <div className="tabs-row">
            <button
              type="button"
              className={`tab-btn ${tab === 'play' ? 'active' : ''}`}
              onClick={() => setTab('play')}
            >
              <Compass size={15} /> Play Preview
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'map' ? 'active' : ''}`}
              onClick={() => setTab('map')}
            >
              <MapIcon size={15} /> Map Editor
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'npcs' ? 'active' : ''}`}
              onClick={() => setTab('npcs')}
            >
              <MessageSquare size={15} /> NPCs ({(scenario.npcs ?? []).length})
            </button>
            {advancedMode && (
              <button
                type="button"
                className={`tab-btn ${tab === 'variables' ? 'active' : ''}`}
                onClick={() => setTab('variables')}
              >
                <Flame size={15} /> Rules, Vars &amp; Hooks
              </button>
            )}
            <button
              type="button"
              className={`tab-btn ${tab === 'encounter' ? 'active' : ''}`}
              onClick={() => setTab('encounter')}
            >
              <Swords size={15} /> Sandbox Combat
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'creator' ? 'active' : ''}`}
              onClick={() => setTab('creator')}
            >
              <Users size={15} /> Heroes &amp; Monsters
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'chests' ? 'active' : ''}`}
              onClick={() => setTab('chests')}
            >
              <Package size={15} /> Loot Chests ({scenario.chests.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'media' ? 'active' : ''}`}
              onClick={() => setTab('media')}
            >
              <Music size={15} /> Media &amp; Audio ({(scenario.mediaPool ?? []).length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'particles' ? 'active' : ''}`}
              onClick={() => setTab('particles')}
            >
              <Sparkles size={15} color="var(--gold)" /> Particles ({Object.keys(scenario.particles ?? {}).length})
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'world' ? 'active' : ''}`}
              onClick={() => setTab('world')}
            >
              <BookOpen size={15} /> World Lore
            </button>
          </div>

          <ChunkErrorBoundary>
          <Suspense fallback={<div style={{ padding: 24, color: 'var(--muted)' }}>Loading editor...</div>}>
          {tab === 'play' && (
            <PlayAdventure
              scenario={scenario}
              partyGold={partyGold}
              inventory={inventory}
              onAwardLoot={handleAwardLoot}
              onConsumeItem={handleConsumeItem}
              onRestoreState={(gold, items) => {
                setPartyGold(gold);
                setInventory(items);
              }}
              onLog={addLog}
              onExitToMainMenu={() => setView('menu')}
            />
          )}

          {tab === 'map' && (
            <MapEditor
              maps={
                scenario.maps && scenario.maps.length > 0
                  ? scenario.maps
                  : scenario.map
                  ? [scenario.map]
                  : [
                      {
                        id: 'map_default',
                        name: 'Main Area',
                        width: 10,
                        height: 8,
                        tiles: Array(80).fill('stone'),
                        placements: [],
                      },
                    ]
              }
              heroes={scenario.heroes}
              enemies={scenario.monsters}
              chests={scenario.chests}
              customTerrains={scenario.customTerrains ?? []}
              mediaPool={scenario.mediaPool ?? []}
              customPlaylists={scenario.rules?.customPlaylists ?? []}
              particles={scenario.particles ?? {}}
              fieldPresets={{ ...localFieldPresets, ...(scenario.fieldPresets ?? {}) }}
              onSaveFieldPreset={handleSaveFieldPreset}
              npcs={scenario.npcs ?? []}
              dialogues={scenario.dialogues ?? {}}
              onChangeMaps={(maps) => setScenario((s) => ({ ...s, maps }))}
              onChangeCustomTerrains={(customTerrains) => setScenario((s) => ({ ...s, customTerrains }))}
              onChangeNpcs={(npcs) => setScenario((s) => ({ ...s, npcs }))}
              onChangeDialogues={(dialogues) => setScenario((s) => ({ ...s, dialogues }))}
              onOpenParticleEditor={(emitterId) => {
                setParticleEditorInitialId(emitterId);
                setParticleEditorOpen(true);
              }}
            />
          )}

          {tab === 'npcs' && (
            <NpcEditor scenario={scenario} onChangeScenario={setScenario} />
          )}

          {tab === 'media' && (
            <MediaPoolManager
              mediaPool={scenario.mediaPool ?? []}
              rules={scenario.rules ?? DEFAULT_RULES}
              onChange={(mediaPool) => setScenario((s) => ({ ...s, mediaPool }))}
              onChangeRules={(rules) => setScenario((s) => ({ ...s, rules }))}
            />
          )}

          {tab === 'variables' && advancedMode && (
            <VariablesEditor
              variables={scenario.variables ?? []}
              rules={scenario.rules ?? DEFAULT_RULES}
              mediaPool={scenario.mediaPool ?? []}
              fieldPresets={{ ...localFieldPresets, ...(scenario.fieldPresets ?? {}) }}
              onSaveFieldPreset={handleSaveFieldPreset}
              globalTurnStart={scenario.globalTurnStart ?? []}
              globalTurnEnd={scenario.globalTurnEnd ?? []}
              globalCombatStart={scenario.globalCombatStart ?? []}
              globalCombatEnd={scenario.globalCombatEnd ?? []}
              globalHeroAmbush={scenario.globalHeroAmbush ?? []}
              globalEnemyDanger={scenario.globalEnemyDanger ?? []}
              globalMonsterDefeat={scenario.globalMonsterDefeat ?? []}
              onChangeVariables={(variables) => setScenario((s) => ({ ...s, variables }))}
              onChangeRules={(rules) => setScenario((s) => ({ ...s, rules }))}
              onChangeGlobalTurnStart={(globalTurnStart) => setScenario((s) => ({ ...s, globalTurnStart }))}
              onChangeGlobalTurnEnd={(globalTurnEnd) => setScenario((s) => ({ ...s, globalTurnEnd }))}
              onChangeGlobalCombatStart={(globalCombatStart) => setScenario((s) => ({ ...s, globalCombatStart }))}
              onChangeGlobalCombatEnd={(globalCombatEnd) => setScenario((s) => ({ ...s, globalCombatEnd }))}
              onChangeGlobalHeroAmbush={(globalHeroAmbush) => setScenario((s) => ({ ...s, globalHeroAmbush }))}
              onChangeGlobalEnemyDanger={(globalEnemyDanger) => setScenario((s) => ({ ...s, globalEnemyDanger }))}
              onChangeGlobalEnemyDefeat={(globalMonsterDefeat) => setScenario((s) => ({ ...s, globalMonsterDefeat }))}
            />
          )}

          {tab === 'encounter' && (
            <EncounterRunner
              heroes={scenario.heroes}
              enemies={scenario.monsters}
              inventory={inventory}
              onConsumeItem={handleConsumeItem}
              onLog={addLog}
            />
          )}

          {tab === 'creator' && (
            <EntityCreator
              heroes={scenario.heroes}
              enemies={scenario.monsters}
              advancedMode={advancedMode}
              varNames={(scenario.variables ?? []).map((v) => v.name)}
              variableDefs={scenario.variables ?? []}
              itemNames={scenario.chests.flatMap((c) => c.items.map((i) => i.name))}
              particles={scenario.particles ?? {}}
              onChangeCharacters={(heroes) => setScenario((s) => ({ ...s, heroes }))}
              onChangeEnemies={(monsters) => setScenario((s) => ({ ...s, monsters }))}
              onOpenParticleEditor={(emitterId) => {
                setParticleEditorInitialId(emitterId);
                setParticleEditorOpen(true);
              }}
            />
          )}

          {tab === 'chests' && (
            <ChestManager
              chests={scenario.chests}
              heroes={scenario.heroes}
              partyGold={partyGold}
              inventory={inventory}
              onChangeChests={(chests) => setScenario((s) => ({ ...s, chests }))}
              onAwardLoot={handleAwardLoot}
              onLog={addLog}
            />
          )}

          {tab === 'particles' && (
            <ParticleEditorModal
              inline
              particles={scenario.particles ?? {}}
              mediaPool={scenario.mediaPool ?? []}
              onSaveEmitter={(cfg) =>
                setScenario((s) => ({
                  ...s,
                  particles: { ...(s.particles ?? {}), [cfg.id]: cfg },
                }))
              }
              onDeleteEmitter={(emitterId) =>
                setScenario((s) => {
                  const next = { ...(s.particles ?? {}) };
                  delete next[emitterId];
                  return { ...s, particles: next };
                })
              }
            />
          )}

          {tab === 'world' && (
            <WorldEditor
              meta={scenario.meta}
              worldMarkdown={scenario.worldMarkdown}
              onChangeMeta={(meta) => setScenario((s) => ({ ...s, meta }))}
              onChangeWorld={(worldMarkdown) => setScenario((s) => ({ ...s, worldMarkdown }))}
            />
          )}
          </Suspense>
          </ChunkErrorBoundary>
        </main>
      </div>
      <ChunkErrorBoundary>
      <Suspense fallback={null}>
        {changelogOpen && <ChangelogModal onClose={() => setChangelogOpen(false)} />}
        {docsOpen && <ScriptingDocsModal onClose={() => setDocsOpen(false)} />}
        {particleEditorOpen && (
          <ParticleEditorModal
            particles={scenario.particles ?? {}}
            mediaPool={scenario.mediaPool ?? []}
            initialEmitterId={particleEditorInitialId}
            onSaveEmitter={(cfg) =>
              setScenario((s) => ({
                ...s,
                particles: { ...(s.particles ?? {}), [cfg.id]: cfg },
              }))
            }
            onDeleteEmitter={(emitterId) =>
              setScenario((s) => {
                const next = { ...(s.particles ?? {}) };
                delete next[emitterId];
                return { ...s, particles: next };
              })
            }
            onClose={() => setParticleEditorOpen(false)}
          />
        )}
      </Suspense>
      </ChunkErrorBoundary>
      {joinModalOpen && (
        <div className="modal-backdrop" onClick={() => setJoinModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0, color: 'var(--gold)' }}>Join Multiplayer Room</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                Room Code
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. ABC123"
                  value={joinRoomInput}
                  onChange={(e) => setJoinRoomInput(e.target.value.toUpperCase())}
                  style={{ width: '100%', marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                Display Name
                <input
                  type="text"
                  className="input"
                  placeholder="Player"
                  value={joinNameInput}
                  onChange={(e) => {
                    setJoinNameInput(e.target.value);
                    savePlayerName(e.target.value);
                  }}
                  style={{ width: '100%', marginTop: 4 }}
                />
              </label>
              <TurnConnectionSettings compact saveButtonLabel="Save TURN Key" />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button type="button" className="btn btn-sm" onClick={() => setJoinModalOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={!joinRoomInput.trim()}
                  onClick={() => handleJoinRoom(joinRoomInput, joinNameInput)}
                >
                  Join Room
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {authorModalOpen && (
        <Suspense fallback={null}>
          <AuthorModal
            isOpen={authorModalOpen}
            isUnlocked={authorUnlocked}
            onClose={() => setAuthorModalOpen(false)}
            onUnlockedChange={(u) => setAuthorUnlockedState(u)}
          />
        </Suspense>
      )}

      {publishConfirmScenario && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 3100,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => !publishBusy && setPublishConfirmScenario(null)}
        >
          <div
            className="card"
            style={{ width: 'min(460px, 100%)', display: 'flex', flexDirection: 'column', gap: 12, borderColor: 'rgba(56, 189, 248, 0.5)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0, color: '#67e8f9' }}>Publish Official Scenario to GitHub</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: '#d0d7de' }}>
              Commit <strong>{publishConfirmScenario.meta.name}</strong>{' '}
              (<code>v{publishConfirmScenario.meta.version}</code>) to{' '}
              <code>public/official/{publishConfirmScenario.meta.id}.json</code> so all players receive the update.
            </p>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={publishAlsoVdev}
                onChange={(e) => setPublishAlsoVdev(e.target.checked)}
                disabled={publishBusy}
              />
              Also commit to <code>vdev-1</code> branch (in addition to <code>main</code>)
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setPublishConfirmScenario(null)}
                disabled={publishBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleConfirmPublishOfficial}
                disabled={publishBusy}
              >
                <CloudUpload size={14} /> {publishBusy ? 'Publishing...' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </>
  );
}

export default App;
