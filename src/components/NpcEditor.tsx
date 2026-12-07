import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GitBranch,
  MapPin,
  MessageSquare,
  Play,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  DialogueTree,
  MediaAsset,
  NpcDefinition,
  NpcIndicatorKind,
  NpcWorldOverrideRule,
  Scenario,
} from '../types/scenario';
import { audioEngine, STARTER_SOUNDS } from '../engine/audioEngine';
import { CC0_SFX_CATALOG } from '../engine/sfxLibrary';
import { createStarterDialogueTree } from '../engine/npcDialogueEngine';
import { DialogueNodeGraphModal } from './DialogueNodeGraphModal';

interface NpcEditorProps {
  scenario: Scenario;
  onChangeScenario: (updater: (prev: Scenario) => Scenario) => void;
}

function isImageAsset(a: MediaAsset): boolean {
  return a.kind === 'texture' || a.mimeType.startsWith('image/');
}

function isAudioAsset(a: MediaAsset): boolean {
  return a.kind === 'audio' || a.kind === 'sfx' || a.kind === 'music';
}

export const NpcEditor: React.FC<NpcEditorProps> = ({ scenario, onChangeScenario }) => {
  const npcs = useMemo(() => scenario.npcs ?? [], [scenario.npcs]);
  const dialogues = useMemo(() => scenario.dialogues ?? {}, [scenario.dialogues]);
  const maps = useMemo(() => {
    if (scenario.maps && scenario.maps.length > 0) return scenario.maps;
    if (scenario.map) return [scenario.map];
    return [];
  }, [scenario.map, scenario.maps]);
  const mediaPool = useMemo(() => scenario.mediaPool ?? [], [scenario.mediaPool]);
  const portraitAssets = useMemo(() => mediaPool.filter(isImageAsset), [mediaPool]);
  const audioAssets = useMemo(() => mediaPool.filter(isAudioAsset), [mediaPool]);

  const [selectedNpcId, setSelectedNpcId] = useState<string>(npcs[0]?.id ?? '');
  const [selectedDialogueId, setSelectedDialogueId] = useState<string>(
    Object.keys(dialogues)[0] ?? ''
  );
  const [graphModalTreeId, setGraphModalTreeId] = useState<string | null>(null);
  const [leftSection, setLeftSection] = useState<'npcs' | 'dialogues'>('npcs');

  const selectedNpc = npcs.find((n) => n.id === selectedNpcId) ?? npcs[0] ?? null;
  const selectedDialogue = dialogues[selectedDialogueId] ?? null;

  const soundChoices = useMemo(() => {
    const starterSfx = STARTER_SOUNDS.filter((s) => s.kind === 'sfx').map((s) => ({
      id: s.id,
      label: `${s.name} (Built-in)`,
    }));
    const customSfx = audioAssets.map((a) => ({ id: a.id, label: `${a.name} (Media Pool)` }));
    const cc0Sfx = CC0_SFX_CATALOG.slice(0, 12).map((c) => ({
      id: c.id,
      label: `${c.name} (CC0 Library)`,
    }));
    return [...starterSfx, ...customSfx, ...cc0Sfx];
  }, [audioAssets]);

  const updateNpcs = (nextNpcs: NpcDefinition[]) => {
    onChangeScenario((prev) => ({ ...prev, npcs: nextNpcs }));
  };

  const updateNpc = (id: string, patch: Partial<NpcDefinition>) => {
    updateNpcs(npcs.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const updateDialogueTree = (tree: DialogueTree) => {
    onChangeScenario((prev) => ({
      ...prev,
      dialogues: { ...(prev.dialogues ?? {}), [tree.id]: tree },
    }));
  };

  const createNewNpc = () => {
    const id = `npc_${Date.now().toString(36)}`;
    const dlgId = `dlg_${Date.now().toString(36)}`;
    const starterTree = createStarterDialogueTree(dlgId, `Scout Guide Dialogue`, `NPC ${npcs.length + 1}`);
    const newNpc: NpcDefinition = {
      id,
      name: `New NPC ${npcs.length + 1}`,
      title: 'Traveler',
      tokenIcon: '🗣️',
      tokenColor: '#0284c7',
      voiceSfxId: 'sfx_blip',
      proximityRadius: 2.5,
      defaultMapId: maps[0]?.id ?? 'map_1',
      defaultX: 2,
      defaultY: 2,
      defaultVisible: true,
      defaultDialogueId: dlgId,
      indicator: 'auto',
      overrideRules: [],
    };
    onChangeScenario((prev) => ({
      ...prev,
      npcs: [...(prev.npcs ?? []), newNpc],
      dialogues: { ...(prev.dialogues ?? {}), [dlgId]: starterTree },
    }));
    setSelectedNpcId(id);
    setSelectedDialogueId(dlgId);
    setLeftSection('npcs');
  };

  const createNewDialogueTree = (attachToNpc?: NpcDefinition | null): string => {
    const dlgId = `dlg_${Date.now().toString(36)}`;
    const tree = createStarterDialogueTree(
      dlgId,
      attachToNpc ? `${attachToNpc.name} Dialogue` : `Dialogue ${Object.keys(dialogues).length + 1}`,
      attachToNpc?.name ?? 'Speaker',
      attachToNpc?.portraitId,
      attachToNpc?.voiceSfxId ?? 'sfx_blip'
    );
    onChangeScenario((prev) => ({
      ...prev,
      dialogues: { ...(prev.dialogues ?? {}), [dlgId]: tree },
      ...(attachToNpc
        ? {
            npcs: (prev.npcs ?? []).map((n) =>
              n.id === attachToNpc.id ? { ...n, defaultDialogueId: dlgId } : n
            ),
          }
        : {}),
    }));
    setSelectedDialogueId(dlgId);
    return dlgId;
  };

  const openGraphForNpc = (npc: NpcDefinition) => {
    let targetDlgId = npc.defaultDialogueId;
    if (!targetDlgId || !dialogues[targetDlgId]) {
      targetDlgId = createNewDialogueTree(npc);
    }
    setGraphModalTreeId(targetDlgId);
  };

  const deleteNpc = (id: string) => {
    const remaining = npcs.filter((n) => n.id !== id);
    updateNpcs(remaining);
    if (selectedNpcId === id) setSelectedNpcId(remaining[0]?.id ?? '');
  };

  const deleteDialogue = (id: string) => {
    const next = { ...dialogues };
    delete next[id];
    onChangeScenario((prev) => ({ ...prev, dialogues: next }));
    if (selectedDialogueId === id) {
      setSelectedDialogueId(Object.keys(next)[0] ?? '');
    }
  };

  const graphTree = graphModalTreeId ? dialogues[graphModalTreeId] ?? null : null;
  const graphNpc = graphTree
    ? npcs.find((n) => n.defaultDialogueId === graphTree.id) ??
      selectedNpc ??
      undefined
    : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.98rem' }}>
            <MessageSquare size={17} color="var(--cyan)" /> World-Reactive NPCs &amp; Branching Dialogue
          </strong>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
            Create NPCs with portraits, text-blip voices, world-state override rules, and visual node-based dialogue graphs. Place NPC tokens on any map in the Map Editor!
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={createNewNpc}>
            <UserPlus size={14} /> New NPC
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const id = createNewDialogueTree(null);
              setLeftSection('dialogues');
              setGraphModalTreeId(id);
            }}
          >
            <Plus size={14} /> New Dialogue Tree
          </button>
        </div>
      </div>

      <div className="split-layout-wide">
        {/* Left Sidebar */}
        <div className="card split-sidebar-list" style={{ padding: 10 }}>
          <div style={{ display: 'flex', gap: 4, width: '100%' }}>
            <button
              type="button"
              className={`btn btn-sm ${leftSection === 'npcs' ? 'btn-primary' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setLeftSection('npcs')}
            >
              NPCs ({npcs.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${leftSection === 'dialogues' ? 'btn-primary' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setLeftSection('dialogues')}
            >
              Dialogues ({Object.keys(dialogues).length})
            </button>
          </div>

          {leftSection === 'npcs' ? (
            npcs.length === 0 ? (
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)', padding: 6 }}>
                No NPCs created yet. Click <strong>New NPC</strong> to start.
              </div>
            ) : (
              npcs.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`btn btn-sm ${selectedNpc?.id === n.id ? 'btn-primary' : ''}`}
                  style={{ justifyContent: 'space-between', width: '100%' }}
                  onClick={() => setSelectedNpcId(n.id)}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {n.tokenIcon || '🗣️'} {n.name}
                  </span>
                  <span style={{ fontSize: '0.68rem', opacity: 0.75 }}>
                    {(n.overrideRules ?? []).length > 0 ? `${n.overrideRules!.length}R` : ''}
                  </span>
                </button>
              ))
            )
          ) : Object.keys(dialogues).length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)', padding: 6 }}>
              No dialogue trees yet.
            </div>
          ) : (
            Object.values(dialogues).map((d) => (
              <button
                key={d.id}
                type="button"
                className={`btn btn-sm ${selectedDialogueId === d.id ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'space-between', width: '100%' }}
                onClick={() => setSelectedDialogueId(d.id)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  💬 {d.name}
                </span>
                <span style={{ fontSize: '0.68rem', opacity: 0.75 }}>{d.nodes.length}n</span>
              </button>
            ))
          )}
        </div>

        {/* Right Main Editor */}
        <div className="split-main-pane">
          {leftSection === 'npcs' && selectedNpc ? (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 10,
                      border: `2px solid ${selectedNpc.tokenColor || '#0284c7'}`,
                      background: '#0d1117',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      fontSize: '1.4rem',
                    }}
                  >
                    {selectedNpc.portraitId &&
                    portraitAssets.find((p) => p.id === selectedNpc.portraitId)?.dataUrl ? (
                      <img
                        src={portraitAssets.find((p) => p.id === selectedNpc.portraitId)!.dataUrl}
                        alt={selectedNpc.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      selectedNpc.tokenIcon || '🗣️'
                    )}
                  </div>
                  <div>
                    <strong style={{ fontSize: '1rem' }}>{selectedNpc.name}</strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                      ID: <code>{selectedNpc.id}</code>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => openGraphForNpc(selectedNpc)}
                  >
                    <GitBranch size={14} /> Open Dialogue Graph
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const copy: NpcDefinition = {
                        ...selectedNpc,
                        id: `npc_${Date.now().toString(36)}`,
                        name: `${selectedNpc.name} (Copy)`,
                      };
                      updateNpcs([...npcs, copy]);
                      setSelectedNpcId(copy.id);
                    }}
                  >
                    <Copy size={13} /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => deleteNpc(selectedNpc.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>

              {/* Identity & Voice Settings */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  NPC Name
                  <input
                    type="text"
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.name}
                    onChange={(e) => updateNpc(selectedNpc.id, { name: e.target.value })}
                  />
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Title / Role
                  <input
                    type="text"
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.title ?? ''}
                    onChange={(e) => updateNpc(selectedNpc.id, { title: e.target.value })}
                    placeholder="e.g. Guild Archivist"
                  />
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Portrait Image (Media Pool)
                  <select
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.portraitId ?? ''}
                    onChange={(e) => updateNpc(selectedNpc.id, { portraitId: e.target.value || undefined })}
                  >
                    <option value="">(None / Token Icon)</option>
                    {portraitAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Map Token Icon / Sprite Color
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    <input
                      type="text"
                      style={{ flex: 1 }}
                      value={selectedNpc.tokenIcon ?? '🗣️'}
                      onChange={(e) => updateNpc(selectedNpc.id, { tokenIcon: e.target.value })}
                      placeholder="🗣️"
                    />
                    <input
                      type="color"
                      style={{ width: 42, padding: 2 }}
                      value={selectedNpc.tokenColor ?? '#0284c7'}
                      onChange={(e) => updateNpc(selectedNpc.id, { tokenColor: e.target.value })}
                    />
                  </div>
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Voice / Text-Blip SFX
                  <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                    <select
                      style={{ flex: 1 }}
                      value={selectedNpc.voiceSfxId ?? 'sfx_blip'}
                      onChange={(e) => updateNpc(selectedNpc.id, { voiceSfxId: e.target.value })}
                    >
                      {soundChoices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => audioEngine.playSound(selectedNpc.voiceSfxId ?? 'sfx_blip', mediaPool)}
                      title="Preview Blip"
                    >
                      <Play size={12} />
                    </button>
                  </div>
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Proximity Radius (Tiles)
                  <input
                    type="number"
                    min={1}
                    max={8}
                    step={0.5}
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.proximityRadius ?? 2.5}
                    onChange={(e) =>
                      updateNpc(selectedNpc.id, { proximityRadius: Math.max(1, Number(e.target.value) || 2.5) })
                    }
                  />
                </label>
              </div>

              {/* Default Location, Visibility, Indicator & Dialogue */}
              <div
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: '#11161d',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: 10,
                }}
              >
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Default Map
                  <select
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.defaultMapId ?? maps[0]?.id ?? ''}
                    onChange={(e) => updateNpc(selectedNpc.id, { defaultMapId: e.target.value })}
                  >
                    {maps.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id})
                      </option>
                    ))}
                  </select>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Default X
                    <input
                      type="number"
                      min={0}
                      style={{ width: '100%', marginTop: 4 }}
                      value={selectedNpc.defaultX ?? 1}
                      onChange={(e) => updateNpc(selectedNpc.id, { defaultX: Number(e.target.value) })}
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Default Y
                    <input
                      type="number"
                      min={0}
                      style={{ width: '100%', marginTop: 4 }}
                      value={selectedNpc.defaultY ?? 1}
                      onChange={(e) => updateNpc(selectedNpc.id, { defaultY: Number(e.target.value) })}
                    />
                  </label>
                </div>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Floating Indicator
                  <select
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.indicator ?? 'auto'}
                    onChange={(e) =>
                      updateNpc(selectedNpc.id, { indicator: e.target.value as NpcIndicatorKind })
                    }
                  >
                    <option value="auto">Auto (💬 when dialogue set)</option>
                    <option value="quest_available">Quest Available (!)</option>
                    <option value="quest_turnin">Quest Ready (?)</option>
                    <option value="chat">Speech Bubble (💬)</option>
                    <option value="none">None</option>
                  </select>
                </label>
                <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Default Dialogue Tree
                  <select
                    style={{ width: '100%', marginTop: 4 }}
                    value={selectedNpc.defaultDialogueId ?? ''}
                    onChange={(e) =>
                      updateNpc(selectedNpc.id, { defaultDialogueId: e.target.value || undefined })
                    }
                  >
                    <option value="">(None assigned)</option>
                    {Object.values(dialogues).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.id})
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', paddingTop: 18 }}>
                  <input
                    type="checkbox"
                    checked={selectedNpc.defaultVisible !== false}
                    onChange={(e) => updateNpc(selectedNpc.id, { defaultVisible: e.target.checked })}
                  />
                  Initially Visible on Map
                </label>
              </div>

              {/* Ordered World-State Override Rules */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} color="var(--gold)" /> World-State Override Rules (Evaluated in Order)
                    </strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                      Automatically change this NPC&apos;s dialogue tree, position/map, visibility, or quest icon when world variables, boss defeats, items, or events change.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const nextRule: NpcWorldOverrideRule = {
                        id: `rule_${Date.now().toString(36)}`,
                        label: `Rule ${(selectedNpc.overrideRules?.length ?? 0) + 1}`,
                        enabled: true,
                        conditionFormula: '',
                      };
                      updateNpc(selectedNpc.id, {
                        overrideRules: [...(selectedNpc.overrideRules ?? []), nextRule],
                      });
                    }}
                  >
                    <Plus size={13} /> Add Override Rule
                  </button>
                </div>

                {(selectedNpc.overrideRules ?? []).length === 0 ? (
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)', padding: '8px 10px', border: '1px dashed var(--border)', borderRadius: 8 }}>
                    No override rules yet. Add a rule to react when bosses fall or quest stages advance!
                  </div>
                ) : (
                  (selectedNpc.overrideRules ?? []).map((rule, rIdx) => {
                    const rulesList = selectedNpc.overrideRules ?? [];
                    const updateRule = (patch: Partial<NpcWorldOverrideRule>) => {
                      updateNpc(selectedNpc.id, {
                        overrideRules: rulesList.map((r) => (r.id === rule.id ? { ...r, ...patch } : r)),
                      });
                    };
                    const moveRule = (dir: -1 | 1) => {
                      const target = rIdx + dir;
                      if (target < 0 || target >= rulesList.length) return;
                      const copy = [...rulesList];
                      const [item] = copy.splice(rIdx, 1);
                      copy.splice(target, 0, item);
                      updateNpc(selectedNpc.id, { overrideRules: copy });
                    };

                    return (
                      <div
                        key={rule.id}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          background: '#0d1117',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                            <span className="badge badge-gold">#{rIdx + 1}</span>
                            <input
                              type="text"
                              style={{ flex: 1, maxWidth: 220, fontSize: '0.8rem' }}
                              value={rule.label ?? ''}
                              onChange={(e) => updateRule({ label: e.target.value })}
                              placeholder="Rule label (e.g. After Boss Clear)"
                            />
                            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.76rem' }}>
                              <input
                                type="checkbox"
                                checked={rule.enabled !== false}
                                onChange={(e) => updateRule({ enabled: e.target.checked })}
                              />
                              Enabled
                            </label>
                          </div>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button type="button" className="btn btn-sm" onClick={() => moveRule(-1)}>
                              <ArrowUp size={12} />
                            </button>
                            <button type="button" className="btn btn-sm" onClick={() => moveRule(1)}>
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() =>
                                updateNpc(selectedNpc.id, {
                                  overrideRules: rulesList.filter((r) => r.id !== rule.id),
                                })
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 6 }}>
                          <label style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                            When Formula Matches:
                            <input
                              type="text"
                              style={{ width: '100%', marginTop: 2, fontFamily: 'ui-monospace, monospace' }}
                              value={rule.conditionFormula ?? ''}
                              onChange={(e) => updateRule({ conditionFormula: e.target.value || undefined })}
                              placeholder='e.g. Quest["stage"] >= 2'
                            />
                          </label>
                          <label style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                            When Placement Defeated ID:
                            <input
                              type="text"
                              style={{ width: '100%', marginTop: 2 }}
                              value={rule.requiredDefeatedPlacementId ?? ''}
                              onChange={(e) =>
                                updateRule({ requiredDefeatedPlacementId: e.target.value || undefined })
                              }
                              placeholder="Monster/Boss placement ID"
                            />
                          </label>
                          <label style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                            When Monster Template Defeated:
                            <select
                              style={{ width: '100%', marginTop: 2 }}
                              value={rule.requiredDefeatedEnemyId ?? ''}
                              onChange={(e) =>
                                updateRule({ requiredDefeatedEnemyId: e.target.value || undefined })
                              }
                            >
                              <option value="">(Any)</option>
                              {scenario.monsters.map((en) => (
                                <option key={en.id} value={en.id}>
                                  {en.name} ({en.id})
                                </option>
                              ))}
                            </select>
                          </label>
                          <label style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                            When NPC Flag (flag / npc:flag):
                            <input
                              type="text"
                              style={{ width: '100%', marginTop: 2 }}
                              value={rule.requiredNpcFlag ?? ''}
                              onChange={(e) =>
                                updateRule({ requiredNpcFlag: e.target.value || undefined })
                              }
                              placeholder="e.g. saved_town"
                            />
                          </label>
                          <label style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                            When Bag Has Item (name/ID):
                            <input
                              type="text"
                              style={{ width: '100%', marginTop: 2 }}
                              value={rule.requiredItemId ?? ''}
                              onChange={(e) =>
                                updateRule({ requiredItemId: e.target.value || undefined })
                              }
                              placeholder="e.g. Ancient Seal"
                            />
                          </label>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 6, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                          <label style={{ fontSize: '0.74rem', color: 'var(--cyan)' }}>
                            → Switch Dialogue:
                            <select
                              style={{ width: '100%', marginTop: 2 }}
                              value={rule.setDialogueId ?? ''}
                              onChange={(e) => updateRule({ setDialogueId: e.target.value || undefined })}
                            >
                              <option value="">(Keep current)</option>
                              {Object.values(dialogues).map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name} ({d.id})
                                </option>
                              ))}
                            </select>
                          </label>
                          <label style={{ fontSize: '0.74rem', color: 'var(--cyan)' }}>
                            → Relocate Map:
                            <select
                              style={{ width: '100%', marginTop: 2 }}
                              value={rule.setMapId ?? ''}
                              onChange={(e) => updateRule({ setMapId: e.target.value || undefined })}
                            >
                              <option value="">(Keep map)</option>
                              {maps.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                            <label style={{ fontSize: '0.74rem', color: 'var(--cyan)' }}>
                              → X:
                              <input
                                type="number"
                                style={{ width: '100%', marginTop: 2 }}
                                value={rule.setX ?? ''}
                                placeholder="keep"
                                onChange={(e) =>
                                  updateRule({
                                    setX: e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                              />
                            </label>
                            <label style={{ fontSize: '0.74rem', color: 'var(--cyan)' }}>
                              → Y:
                              <input
                                type="number"
                                style={{ width: '100%', marginTop: 2 }}
                                value={rule.setY ?? ''}
                                placeholder="keep"
                                onChange={(e) =>
                                  updateRule({
                                    setY: e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                              />
                            </label>
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                            <label style={{ fontSize: '0.74rem', color: 'var(--cyan)' }}>
                              → Visibility:
                              <select
                                style={{ width: '100%', marginTop: 2 }}
                                value={rule.setVisible === undefined ? '' : rule.setVisible ? 'show' : 'hide'}
                                onChange={(e) =>
                                  updateRule({
                                    setVisible:
                                      e.target.value === ''
                                        ? undefined
                                        : e.target.value === 'show',
                                  })
                                }
                              >
                                <option value="">(Keep)</option>
                                <option value="show">Show</option>
                                <option value="hide">Hide</option>
                              </select>
                            </label>
                            <label style={{ fontSize: '0.74rem', color: 'var(--cyan)' }}>
                              → Icon:
                              <select
                                style={{ width: '100%', marginTop: 2 }}
                                value={rule.setIndicator ?? ''}
                                onChange={(e) =>
                                  updateRule({
                                    setIndicator: (e.target.value || undefined) as Exclude<
                                      NpcIndicatorKind,
                                      'auto'
                                    > | undefined,
                                  })
                                }
                              >
                                <option value="">(Keep)</option>
                                <option value="quest_available">!</option>
                                <option value="quest_turnin">?</option>
                                <option value="chat">💬</option>
                                <option value="none">None</option>
                              </select>
                            </label>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : leftSection === 'dialogues' && selectedDialogue ? (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: '1rem' }}>{selectedDialogue.name}</strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                    ID: <code>{selectedDialogue.id}</code> • {selectedDialogue.nodes.length} node(s)
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setGraphModalTreeId(selectedDialogue.id)}
                  >
                    <GitBranch size={14} /> Edit in Visual Graph
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => deleteDialogue(selectedDialogue.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                Click <strong>Edit in Visual Graph</strong> to add Dialogue Line, Player Choice, Condition Branch, and Script Action nodes.
              </div>
            </div>
          ) : (
            <div className="card" style={{ color: 'var(--muted)', fontSize: '0.86rem' }}>
              Select or create an NPC or Dialogue Tree on the left to configure its world-reactive rules and branching dialogue.
            </div>
          )}
        </div>
      </div>

      {graphTree && (
        <DialogueNodeGraphModal
          tree={graphTree}
          npc={graphNpc}
          scenario={scenario}
          onSave={updateDialogueTree}
          onClose={() => setGraphModalTreeId(null)}
        />
      )}
    </div>
  );
};
