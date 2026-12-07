import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  GitBranch,
  LayoutGrid,
  MessageSquare,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DialogueChoiceOption,
  DialogueNode,
  DialogueNodeKind,
  DialogueTree,
  MediaAsset,
  NpcDefinition,
  Scenario,
} from '../types/scenario';
import { audioEngine, STARTER_SOUNDS } from '../engine/audioEngine';
import { CC0_SFX_CATALOG } from '../engine/sfxLibrary';
import { summarizeOutcomeRange } from '../engine/scriptCodec';
import { EffectBuilder } from './EffectBuilder';

interface DialogueNodeGraphModalProps {
  tree: DialogueTree;
  npc?: NpcDefinition;
  scenario: Scenario;
  onSave: (tree: DialogueTree) => void;
  onClose: () => void;
}

type DialoguePortRef =
  | { nodeId: string; portType: 'next' }
  | { nodeId: string; portType: 'true' }
  | { nodeId: string; portType: 'false' }
  | { nodeId: string; portType: 'choice'; choiceId: string };

const NODE_WIDTH = 246;

function makeNodeId(): string {
  return `dn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function getHeaderStyle(kind: DialogueNodeKind): { bg: string; label: string; border: string } {
  switch (kind) {
    case 'line':
      return { bg: '#0c4a6e', label: 'Dialogue Line', border: 'rgba(56, 189, 248, 0.55)' };
    case 'choice':
      return { bg: '#78350f', label: 'Player Choice', border: 'rgba(245, 158, 11, 0.55)' };
    case 'condition':
      return { bg: '#064e3b', label: 'Condition Branch', border: 'rgba(16, 185, 129, 0.55)' };
    case 'action':
      return { bg: '#4c1d95', label: 'Script / Action', border: 'rgba(168, 85, 247, 0.55)' };
  }
}

function getOutputPinY(node: DialogueNode, portType: DialoguePortRef['portType'], choiceIdx = 0): number {
  if (portType === 'true') return node.y + 42;
  if (portType === 'false') return node.y + 66;
  if (portType === 'choice') return node.y + 58 + choiceIdx * 26;
  return node.y + 48;
}

function tidyLayoutNodes(nodes: DialogueNode[], entryNodeId: string): DialogueNode[] {
  if (nodes.length === 0) return nodes;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const depthMap = new Map<string, number>();
  const queue: string[] = [];

  if (nodeMap.has(entryNodeId)) {
    depthMap.set(entryNodeId, 0);
    queue.push(entryNodeId);
  }

  while (queue.length > 0) {
    const curId = queue.shift()!;
    const cur = nodeMap.get(curId);
    if (!cur) continue;
    const nextDepth = (depthMap.get(curId) ?? 0) + 1;
    const targets: (string | null | undefined)[] = [
      cur.nextNodeId,
      cur.trueNodeId,
      cur.falseNodeId,
      ...(cur.choices ?? []).map((c) => c.nextNodeId),
    ];
    for (const t of targets) {
      if (t && nodeMap.has(t) && !depthMap.has(t)) {
        depthMap.set(t, nextDepth);
        queue.push(t);
      }
    }
  }

  let fallbackCol = 0;
  for (const n of nodes) {
    if (!depthMap.has(n.id)) {
      depthMap.set(n.id, fallbackCol++);
    }
  }

  const colCounts = new Map<number, number>();
  return nodes.map((n) => {
    const col = depthMap.get(n.id) ?? 0;
    const row = colCounts.get(col) ?? 0;
    colCounts.set(col, row + 1);
    return {
      ...n,
      x: 40 + col * 300,
      y: 48 + row * 190,
    };
  });
}

function isImageAsset(a: MediaAsset): boolean {
  return a.kind === 'texture' || a.mimeType.startsWith('image/');
}

function isAudioAsset(a: MediaAsset): boolean {
  return a.kind === 'audio' || a.kind === 'sfx' || a.kind === 'music';
}

export const DialogueNodeGraphModal: React.FC<DialogueNodeGraphModalProps> = ({
  tree,
  npc,
  scenario,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(tree.name);
  const [entryNodeId, setEntryNodeId] = useState(tree.entryNodeId || tree.nodes[0]?.id || '');
  const [nodes, setNodes] = useState<DialogueNode[]>(() =>
    tree.nodes.map((n) => ({
      ...n,
      choices: n.choices?.map((c) => ({ ...c })),
      effects: n.effects ? [...n.effects] : undefined,
      triggerEnemyIds: n.triggerEnemyIds ? [...n.triggerEnemyIds] : undefined,
    }))
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    tree.entryNodeId || tree.nodes[0]?.id || ''
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [pendingWire, setPendingWire] = useState<DialoguePortRef | null>(null);

  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);

  const dragStateRef = useRef<
    | { mode: 'node'; nodeId: string; startX: number; startY: number; origX: number; origY: number }
    | { mode: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | null
  >(null);
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const mediaPool = useMemo(() => scenario.mediaPool ?? [], [scenario.mediaPool]);
  const portraitAssets = useMemo(() => mediaPool.filter(isImageAsset), [mediaPool]);
  const audioAssets = useMemo(() => mediaPool.filter(isAudioAsset), [mediaPool]);
  const varNames = useMemo(() => (scenario.variables ?? []).map((v) => v.name).filter(Boolean), [scenario.variables]);
  const itemNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of scenario.chests) {
      for (const it of c.items ?? []) if (it.name) set.add(it.name);
    }
    return Array.from(set);
  }, [scenario.chests]);

  const maps = useMemo(() => {
    if (scenario.maps && scenario.maps.length > 0) return scenario.maps;
    if (scenario.map) return [scenario.map];
    return [];
  }, [scenario.map, scenario.maps]);

  const soundChoices = useMemo(() => {
    const starterSfx = STARTER_SOUNDS.filter((s) => s.kind === 'sfx').map((s) => ({
      id: s.id,
      label: `${s.name} (Built-in)`,
    }));
    const customSfx = audioAssets.map((a) => ({ id: a.id, label: `${a.name} (Media Pool)` }));
    const catalogSample = CC0_SFX_CATALOG.slice(0, 12).map((c) => ({
      id: c.id,
      label: `${c.name} (CC0 Library)`,
    }));
    return [...starterSfx, ...customSfx, ...catalogSample];
  }, [audioAssets]);

  const updateNode = (id: string, patch: Partial<DialogueNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const addNode = (kind: DialogueNodeKind) => {
    const id = makeNodeId();
    const offsetIdx = nodes.length;
    const x = Math.round((80 - pan.x) / scale + (offsetIdx % 4) * 38);
    const y = Math.round((80 - pan.y) / scale + (offsetIdx % 4) * 34);
    const base: DialogueNode = {
      id,
      kind,
      x: Math.max(20, x),
      y: Math.max(20, y),
      title:
        kind === 'line'
          ? 'Dialogue Line'
          : kind === 'choice'
          ? 'Player Choice'
          : kind === 'condition'
          ? 'Condition Check'
          : 'Script Action',
      ...(kind === 'line'
        ? {
            speakerName: npc?.name ?? 'Speaker',
            speakerTitle: npc?.title ?? '',
            portraitId: npc?.portraitId ?? '',
            voiceSfxId: npc?.voiceSfxId ?? 'sfx_blip',
            text: 'Enter dialogue line here...',
            nextNodeId: null,
          }
        : kind === 'choice'
        ? {
            speakerName: npc?.name ?? 'Speaker',
            portraitId: npc?.portraitId ?? '',
            promptText: 'Choose an option:',
            choices: [
              { id: `ch_${Date.now().toString(36)}_1`, label: 'Continue', nextNodeId: null },
              { id: `ch_${Date.now().toString(36)}_2`, label: 'Ask more', nextNodeId: null },
            ],
          }
        : kind === 'condition'
        ? {
            conditionFormula: '',
            requiredItemId: '',
            requiredNpcFlag: '',
            trueNodeId: null,
            falseNodeId: null,
          }
        : {
            effects: [],
            triggerEnemyIds: [],
            nextNodeId: null,
          }),
    };
    setNodes((prev) => [...prev, base]);
    setSelectedNodeId(id);
    if (!entryNodeId) setEntryNodeId(id);
  };

  const deleteNode = (id: string) => {
    if (nodes.length <= 1) return;
    const remaining = nodes.filter((n) => n.id !== id).map((n) => ({
      ...n,
      nextNodeId: n.nextNodeId === id ? null : n.nextNodeId,
      trueNodeId: n.trueNodeId === id ? null : n.trueNodeId,
      falseNodeId: n.falseNodeId === id ? null : n.falseNodeId,
      choices: n.choices?.map((c) => (c.nextNodeId === id ? { ...c, nextNodeId: null } : c)),
    }));
    setNodes(remaining);
    if (entryNodeId === id) {
      setEntryNodeId(remaining[0]?.id ?? '');
    }
    if (selectedNodeId === id) {
      setSelectedNodeId(remaining[0]?.id ?? '');
    }
  };

  const connectWireTo = (targetNodeId: string) => {
    if (!pendingWire) return;
    if (pendingWire.nodeId === targetNodeId) {
      setPendingWire(null);
      return;
    }
    const sourceId = pendingWire.nodeId;
    if (pendingWire.portType === 'next') {
      updateNode(sourceId, { nextNodeId: targetNodeId });
    } else if (pendingWire.portType === 'true') {
      updateNode(sourceId, { trueNodeId: targetNodeId });
    } else if (pendingWire.portType === 'false') {
      updateNode(sourceId, { falseNodeId: targetNodeId });
    } else if (pendingWire.portType === 'choice') {
      const targetChoiceId = pendingWire.choiceId;
      setNodes((prev) =>
        prev.map((n) =>
          n.id === sourceId
            ? {
                ...n,
                choices: (n.choices ?? []).map((c) =>
                  c.id === targetChoiceId ? { ...c, nextNodeId: targetNodeId } : c
                ),
              }
            : n
        )
      );
    }
    setPendingWire(null);
  };

  const clearWire = (sourceNodeId: string, portType: DialoguePortRef['portType'], choiceId?: string) => {
    if (portType === 'next') updateNode(sourceNodeId, { nextNodeId: null });
    else if (portType === 'true') updateNode(sourceNodeId, { trueNodeId: null });
    else if (portType === 'false') updateNode(sourceNodeId, { falseNodeId: null });
    else if (portType === 'choice' && choiceId) {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === sourceNodeId
            ? {
                ...n,
                choices: (n.choices ?? []).map((c) =>
                  c.id === choiceId ? { ...c, nextNodeId: null } : c
                ),
              }
            : n
        )
      );
    }
  };

  const wires = useMemo(() => {
    const out: Array<{
      key: string;
      fromNode: DialogueNode;
      toNode: DialogueNode;
      y1: number;
      color: string;
      portType: DialoguePortRef['portType'];
      choiceId?: string;
    }> = [];
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    for (const n of nodes) {
      if ((n.kind === 'line' || n.kind === 'action') && n.nextNodeId) {
        const target = nodeMap.get(n.nextNodeId);
        if (target) {
          out.push({
            key: `${n.id}_next_${target.id}`,
            fromNode: n,
            toNode: target,
            y1: getOutputPinY(n, 'next'),
            color: n.kind === 'action' ? '#c084fc' : '#7dd3fc',
            portType: 'next',
          });
        }
      }
      if (n.kind === 'condition') {
        if (n.trueNodeId) {
          const t = nodeMap.get(n.trueNodeId);
          if (t) {
            out.push({
              key: `${n.id}_true_${t.id}`,
              fromNode: n,
              toNode: t,
              y1: getOutputPinY(n, 'true'),
              color: '#34d399',
              portType: 'true',
            });
          }
        }
        if (n.falseNodeId) {
          const f = nodeMap.get(n.falseNodeId);
          if (f) {
            out.push({
              key: `${n.id}_false_${f.id}`,
              fromNode: n,
              toNode: f,
              y1: getOutputPinY(n, 'false'),
              color: '#fb7185',
              portType: 'false',
            });
          }
        }
      }
      if (n.kind === 'choice') {
        (n.choices ?? []).forEach((c, idx) => {
          if (!c.nextNodeId) return;
          const target = nodeMap.get(c.nextNodeId);
          if (target) {
            out.push({
              key: `${n.id}_ch_${c.id}_${target.id}`,
              fromNode: n,
              toNode: target,
              y1: getOutputPinY(n, 'choice', idx),
              color: '#fbbf24',
              portType: 'choice',
              choiceId: c.id,
            });
          }
        });
      }
    }
    return out;
  }, [nodes]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouchesRef.current.size === 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist, scale };
      dragStateRef.current = null;
      return;
    }
    if (e.target === canvasRef.current || (e.target as HTMLElement).dataset.canvasSurface === '1') {
      dragStateRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activeTouchesRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchStartRef.current.dist > 10) {
        const nextScale = Math.max(
          0.45,
          Math.min(1.6, pinchStartRef.current.scale * (dist / pinchStartRef.current.dist))
        );
        setScale(Number(nextScale.toFixed(2)));
      }
      return;
    }

    const drag = dragStateRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.mode === 'pan') {
      setPan({ x: drag.origPanX + dx, y: drag.origPanY + dy });
    } else if (drag.mode === 'node') {
      updateNode(drag.nodeId, {
        x: Math.max(10, Math.round(drag.origX + dx / scale)),
        y: Math.max(10, Math.round(drag.origY + dy / scale)),
      });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    dragStateRef.current = null;
  };

  const handleSave = () => {
    onSave({
      id: tree.id,
      name: name.trim() || tree.name,
      entryNodeId: nodes.some((n) => n.id === entryNodeId) ? entryNodeId : nodes[0]?.id || '',
      nodes,
    });
    onClose();
  };

  const resolvePortraitUrl = (portraitId?: string) => {
    const id = portraitId || npc?.portraitId;
    if (!id) return null;
    return portraitAssets.find((a) => a.id === id || a.name === id)?.dataUrl ?? null;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 8, 13, 0.94)',
        zIndex: 82,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Toolbar */}
      <div
        style={{
          padding: '10px 14px',
          background: '#161b22',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
          <MessageSquare size={18} color="var(--cyan)" />
          <strong style={{ fontSize: '0.92rem' }}>Dialogue Graph</strong>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: 165, padding: '3px 8px', fontSize: '0.82rem' }}
            placeholder="Dialogue tree name"
          />
          {pendingWire ? (
            <button
              type="button"
              className="btn btn-sm"
              style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}
              onClick={() => setPendingWire(null)}
            >
              Tap target ● IN pin (click to cancel)
            </button>
          ) : (
            <span className="badge badge-cyan" style={{ fontSize: '0.72rem' }}>
              Tap ● OUT → ● IN to wire • Tap wire to unlink
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setScale((s) => Math.max(0.45, Number((s - 0.15).toFixed(2))))}
            title="Zoom Out"
          >
            <ZoomOut size={13} />
          </button>
          <span style={{ fontSize: '0.76rem', color: 'var(--muted)', minWidth: 38, textAlign: 'center' }}>
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.15).toFixed(2))))}
            title="Zoom In"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setScale(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            Reset
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setNodes((prev) => tidyLayoutNodes(prev, entryNodeId))}
            title="Auto-arrange nodes cleanly from entry node"
          >
            <LayoutGrid size={13} /> Tidy
          </button>
          <button
            type="button"
            className="btn btn-sm dialogue-graph-drawer-toggle"
            onClick={() => setDrawerOpen((v) => !v)}
          >
            <SlidersHorizontal size={13} /> {drawerOpen ? 'Hide' : 'Edit Node'}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
            <Check size={14} /> Apply
          </button>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={14} /> Cancel
          </button>
        </div>
      </div>

      {/* Add Node Bar */}
      <div
        style={{
          padding: '7px 14px',
          background: '#11161d',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
        }}
      >
        <button type="button" className="btn btn-sm" style={{ borderColor: 'rgba(56,189,248,0.45)' }} onClick={() => addNode('line')}>
          <Plus size={12} /> Dialogue Line
        </button>
        <button type="button" className="btn btn-sm" style={{ borderColor: 'rgba(245,158,11,0.45)' }} onClick={() => addNode('choice')}>
          <Plus size={12} /> Player Choice
        </button>
        <button type="button" className="btn btn-sm" style={{ borderColor: 'rgba(16,185,129,0.45)' }} onClick={() => addNode('condition')}>
          <Plus size={12} /> Condition Branch
        </button>
        <button type="button" className="btn btn-sm" style={{ borderColor: 'rgba(168,85,247,0.45)' }} onClick={() => addNode('action')}>
          <Plus size={12} /> Script / Action
        </button>
      </div>

      {/* Main Workspace: Graph Canvas + Collapsible Inspector Drawer */}
      <div className="dialogue-graph-body">
        <div
          ref={canvasRef}
          data-canvas-surface="1"
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onWheel={(e) => {
            if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
              const delta = e.deltaY > 0 ? -0.08 : 0.08;
              setScale((s) => Math.max(0.45, Math.min(1.6, Number((s + delta).toFixed(2)))));
            }
          }}
          style={{
            position: 'relative',
            overflow: 'hidden',
            touchAction: 'none',
            backgroundColor: '#0c1016',
            backgroundImage: 'radial-gradient(#26303d 1px, transparent 1px)',
            backgroundSize: `${Math.round(22 * scale)}px ${Math.round(22 * scale)}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
            cursor: 'grab',
          }}
        >
          <div
            data-canvas-surface="1"
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
              transformOrigin: '0 0',
            }}
          >
            {/* Wires SVG */}
            <svg
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 3200,
                height: 2200,
                pointerEvents: 'none',
                overflow: 'visible',
              }}
            >
              {wires.map((w) => {
                const x1 = w.fromNode.x + NODE_WIDTH;
                const y1 = w.y1;
                const x2 = w.toNode.x;
                const y2 = w.toNode.y + 22;
                const dx = Math.max(54, Math.abs(x2 - x1) * 0.45);
                const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                return (
                  <g key={w.key}>
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        clearWire(w.fromNode.id, w.portType, w.choiceId);
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={w.color}
                      strokeWidth={2.6}
                      style={{ pointerEvents: 'none' }}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Nodes */}
            {nodes.map((node) => {
              const hs = getHeaderStyle(node.kind);
              const isEntry = entryNodeId === node.id;
              const isSelected = selectedNodeId === node.id;
              const portraitUrl = resolvePortraitUrl(node.portraitId);

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                  }}
                  style={{
                    position: 'absolute',
                    left: node.x,
                    top: node.y,
                    width: NODE_WIDTH,
                    background: '#181e27',
                    border: `2px solid ${isSelected ? '#eab308' : hs.border}`,
                    borderRadius: 11,
                    boxShadow: isSelected
                      ? '0 0 0 2px rgba(234,179,8,0.28), 0 10px 28px rgba(0,0,0,0.65)'
                      : '0 8px 22px rgba(0,0,0,0.55)',
                    fontSize: '0.78rem',
                    userSelect: 'none',
                  }}
                >
                  {/* Node Drag Header */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      dragStateRef.current = {
                        mode: 'node',
                        nodeId: node.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: node.x,
                        origY: node.y,
                      };
                    }}
                    style={{
                      padding: '6px 9px',
                      borderTopLeftRadius: 9,
                      borderTopRightRadius: 9,
                      background: hs.bg,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      cursor: 'grab',
                      touchAction: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <button
                        type="button"
                        title="Input Pin (tap when wiring to connect)"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          connectWireTo(node.id);
                        }}
                        style={{
                          width: 15,
                          height: 15,
                          borderRadius: '50%',
                          border: '2px solid #ffffff',
                          background: pendingWire && pendingWire.nodeId !== node.id ? '#eab308' : '#0d1117',
                          cursor: 'pointer',
                          padding: 0,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontWeight: 700,
                          color: '#f8fafc',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {node.title || hs.label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {isEntry && (
                        <span
                          className="badge badge-gold"
                          style={{ fontSize: '0.62rem', padding: '1px 5px' }}
                        >
                          START
                        </span>
                      )}
                      {nodes.length > 1 && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNode(node.id);
                          }}
                          style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', padding: 2 }}
                          title="Delete node"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Node Body Preview & Output Pins */}
                  <div
                    onClick={() => {
                      setSelectedNodeId(node.id);
                      if (window.innerWidth <= 900) setDrawerOpen(true);
                    }}
                    style={{ padding: '8px 9px', display: 'flex', flexDirection: 'column', gap: 5 }}
                  >
                    {node.kind === 'line' && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
                        <div style={{ display: 'flex', gap: 7, minWidth: 0, flex: 1 }}>
                          {portraitUrl && (
                            <img
                              src={portraitUrl}
                              alt=""
                              style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                            />
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, color: '#7dd3fc', fontSize: '0.73rem' }}>
                              {node.speakerName || npc?.name || 'Speaker'}
                              {node.emotionTag ? ` • ${node.emotionTag}` : ''}
                            </div>
                            <div
                              style={{
                                color: '#cbd5e1',
                                fontSize: '0.72rem',
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                              }}
                            >
                              {node.text || '(Empty dialogue line)'}
                            </div>
                          </div>
                        </div>
                        <PinBtn
                          color="#38bdf8"
                          active={pendingWire?.nodeId === node.id && pendingWire.portType === 'next'}
                          onClick={() => setPendingWire({ nodeId: node.id, portType: 'next' })}
                        />
                      </div>
                    )}

                    {node.kind === 'choice' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: '0.71rem', color: '#fde68a', fontWeight: 600 }}>
                          {node.promptText || 'Player choices:'}
                        </div>
                        {(node.choices ?? []).map((c, idx) => (
                          <div
                            key={c.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                              background: '#0f141c',
                              padding: '3px 6px',
                              borderRadius: 6,
                              fontSize: '0.72rem',
                            }}
                          >
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {idx + 1}. {c.label}
                              {(c.conditionFormula || c.requiredItemId || c.requiredStat) && ' 🔒'}
                            </span>
                            <PinBtn
                              color="#f59e0b"
                              active={
                                pendingWire?.nodeId === node.id &&
                                pendingWire.portType === 'choice' &&
                                pendingWire.choiceId === c.id
                              }
                              onClick={() =>
                                setPendingWire({ nodeId: node.id, portType: 'choice', choiceId: c.id })
                              }
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {node.kind === 'condition' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: '#6ee7b7', fontWeight: 700, fontSize: '0.73rem' }}>TRUE</span>
                          <PinBtn
                            color="#10b981"
                            active={pendingWire?.nodeId === node.id && pendingWire.portType === 'true'}
                            onClick={() => setPendingWire({ nodeId: node.id, portType: 'true' })}
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: '#fda4af', fontWeight: 700, fontSize: '0.73rem' }}>FALSE</span>
                          <PinBtn
                            color="#f43f5e"
                            active={pendingWire?.nodeId === node.id && pendingWire.portType === 'false'}
                            onClick={() => setPendingWire({ nodeId: node.id, portType: 'false' })}
                          />
                        </div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--muted)' }}>
                          {node.conditionFormula ||
                            (node.requiredItemId && `Has Item: ${node.requiredItemId}`) ||
                            (node.requiredNpcFlag && `Flag: ${node.requiredNpcFlag}`) ||
                            (node.requiredDefeatedPlacementId && `Defeated: ${node.requiredDefeatedPlacementId}`) ||
                            'Configure condition in Inspector'}
                        </div>
                      </div>
                    )}

                    {node.kind === 'action' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                          <span className="badge badge-purple" style={{ fontSize: '0.68rem', alignSelf: 'flex-start' }}>
                            <Code2 size={10} /> {(node.effects ?? []).length} effect(s)
                          </span>
                          {(node.effects ?? []).length > 0 && (
                            <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                              {summarizeOutcomeRange(node.effects ?? [])}
                            </span>
                          )}
                          {node.setNpcFlag?.flag && (
                            <span style={{ fontSize: '0.7rem', color: '#6ee7b7' }}>
                              Flag: {node.setNpcFlag.flag} = {String(node.setNpcFlag.value)}
                            </span>
                          )}
                          {node.triggerEnemyIds && node.triggerEnemyIds.length > 0 && (
                            <span style={{ fontSize: '0.7rem', color: '#fca5a5' }}>
                              ⚔ Trigger Combat ({node.triggerEnemyIds.length})
                            </span>
                          )}
                        </div>
                        <PinBtn
                          color="#a855f7"
                          active={pendingWire?.nodeId === node.id && pendingWire.portType === 'next'}
                          onClick={() => setPendingWire({ nodeId: node.id, portType: 'next' })}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Inspector Drawer */}
        <aside className={`dialogue-graph-inspector ${drawerOpen ? 'open' : ''}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <GitBranch size={15} color="var(--gold)" /> Node Inspector
            </strong>
            <button
              type="button"
              className="btn btn-sm dialogue-graph-drawer-toggle"
              onClick={() => setDrawerOpen(false)}
            >
              Done
            </button>
          </div>

          {!selectedNode ? (
            <div style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>
              Tap any node on the canvas to configure its dialogue, choices, conditions, or scripts.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  style={{ flex: 1, fontSize: '0.82rem' }}
                  value={selectedNode.title ?? ''}
                  onChange={(e) => updateNode(selectedNode.id, { title: e.target.value })}
                  placeholder="Node label"
                />
                <button
                  type="button"
                  className={`btn btn-sm ${entryNodeId === selectedNode.id ? 'btn-primary' : ''}`}
                  onClick={() => setEntryNodeId(selectedNode.id)}
                  title="Start dialogue tree from this node"
                >
                  <Star size={12} /> {entryNodeId === selectedNode.id ? 'Entry' : 'Set Entry'}
                </button>
              </div>

              {selectedNode.kind === 'line' && (
                <>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Speaker Name
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.speakerName ?? ''}
                      onChange={(e) => updateNode(selectedNode.id, { speakerName: e.target.value })}
                      placeholder={npc?.name ?? 'Speaker'}
                    />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      Title / Role
                      <input
                        type="text"
                        style={{ width: '100%', marginTop: 3 }}
                        value={selectedNode.speakerTitle ?? ''}
                        onChange={(e) => updateNode(selectedNode.id, { speakerTitle: e.target.value })}
                        placeholder={npc?.title ?? 'e.g. Gatekeeper'}
                      />
                    </label>
                    <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      Emotion Tag
                      <input
                        type="text"
                        style={{ width: '100%', marginTop: 3 }}
                        value={selectedNode.emotionTag ?? ''}
                        onChange={(e) => updateNode(selectedNode.id, { emotionTag: e.target.value })}
                        placeholder="Calm, Worried, Smirk"
                      />
                    </label>
                  </div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Portrait Override (Media Pool)
                    <select
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.portraitId ?? ''}
                      onChange={(e) => updateNode(selectedNode.id, { portraitId: e.target.value || undefined })}
                    >
                      <option value="">Use NPC Default Portrait</option>
                      {portraitAssets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
                    <label style={{ fontSize: '0.78rem', color: 'var(--muted)', flex: 1 }}>
                      Voice / Text-Blip SFX
                      <select
                        style={{ width: '100%', marginTop: 3 }}
                        value={selectedNode.voiceSfxId ?? npc?.voiceSfxId ?? 'sfx_blip'}
                        onChange={(e) => updateNode(selectedNode.id, { voiceSfxId: e.target.value })}
                      >
                        {soundChoices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ marginBottom: 1 }}
                      onClick={() =>
                        audioEngine.playSound(
                          selectedNode.voiceSfxId ?? npc?.voiceSfxId ?? 'sfx_blip',
                          mediaPool
                        )
                      }
                      title="Preview Blip SFX"
                    >
                      <Play size={12} />
                    </button>
                  </div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Dialogue Text
                    <textarea
                      rows={4}
                      style={{ width: '100%', marginTop: 3, fontSize: '0.84rem' }}
                      value={selectedNode.text ?? ''}
                      onChange={(e) => updateNode(selectedNode.id, { text: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Next Node
                    <select
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.nextNodeId ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { nextNodeId: e.target.value || null })
                      }
                    >
                      <option value="">(End Conversation)</option>
                      {nodes
                        .filter((n) => n.id !== selectedNode.id)
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.title || n.kind} ({n.id.slice(-4)})
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}

              {selectedNode.kind === 'choice' && (
                <>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Speaker Name
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.speakerName ?? ''}
                      onChange={(e) => updateNode(selectedNode.id, { speakerName: e.target.value })}
                      placeholder={npc?.name ?? 'Speaker'}
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Prompt Text
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.promptText ?? ''}
                      onChange={(e) => updateNode(selectedNode.id, { promptText: e.target.value })}
                      placeholder="What do you say?"
                    />
                  </label>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.8rem' }}>Response Choices</strong>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        const nextChoice: DialogueChoiceOption = {
                          id: `ch_${Date.now().toString(36)}_${(selectedNode.choices?.length ?? 0) + 1}`,
                          label: `Option ${(selectedNode.choices?.length ?? 0) + 1}`,
                          nextNodeId: null,
                        };
                        updateNode(selectedNode.id, {
                          choices: [...(selectedNode.choices ?? []), nextChoice],
                        });
                      }}
                    >
                      <Plus size={12} /> Add Choice
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(selectedNode.choices ?? []).map((ch, idx) => (
                      <div
                        key={ch.id}
                        style={{
                          padding: 8,
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          background: '#0d1117',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span className="badge badge-gold">{idx + 1}</span>
                          <input
                            type="text"
                            style={{ flex: 1, fontSize: '0.8rem' }}
                            value={ch.label}
                            onChange={(e) => {
                              const nextChoices = [...(selectedNode.choices ?? [])];
                              nextChoices[idx] = { ...ch, label: e.target.value };
                              updateNode(selectedNode.id, { choices: nextChoices });
                            }}
                          />
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              updateNode(selectedNode.id, {
                                choices: (selectedNode.choices ?? []).filter((c) => c.id !== ch.id),
                              })
                            }
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                        <select
                          style={{ width: '100%', fontSize: '0.78rem' }}
                          value={ch.nextNodeId ?? ''}
                          onChange={(e) => {
                            const nextChoices = [...(selectedNode.choices ?? [])];
                            nextChoices[idx] = { ...ch, nextNodeId: e.target.value || null };
                            updateNode(selectedNode.id, { choices: nextChoices });
                          }}
                        >
                          <option value="">Target: (End Conversation)</option>
                          {nodes
                            .filter((n) => n.id !== selectedNode.id)
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                Target: {n.title || n.kind} ({n.id.slice(-4)})
                              </option>
                            ))}
                        </select>
                        <input
                          type="text"
                          style={{ width: '100%', fontSize: '0.76rem' }}
                          value={ch.conditionFormula ?? ''}
                          onChange={(e) => {
                            const nextChoices = [...(selectedNode.choices ?? [])];
                            nextChoices[idx] = { ...ch, conditionFormula: e.target.value || undefined };
                            updateNode(selectedNode.id, { choices: nextChoices });
                          }}
                          placeholder='Condition formula (e.g. SP >= 30)'
                        />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <input
                            type="text"
                            style={{ fontSize: '0.76rem' }}
                            value={ch.requiredItemId ?? ''}
                            onChange={(e) => {
                              const nextChoices = [...(selectedNode.choices ?? [])];
                              nextChoices[idx] = { ...ch, requiredItemId: e.target.value || undefined };
                              updateNode(selectedNode.id, { choices: nextChoices });
                            }}
                            placeholder="Req Item (name/ID)"
                          />
                          <select
                            style={{ fontSize: '0.76rem' }}
                            value={ch.lockMode ?? 'disable'}
                            onChange={(e) => {
                              const nextChoices = [...(selectedNode.choices ?? [])];
                              nextChoices[idx] = {
                                ...ch,
                                lockMode: e.target.value as 'hide' | 'disable',
                              };
                              updateNode(selectedNode.id, { choices: nextChoices });
                            }}
                          >
                            <option value="disable">Show Locked</option>
                            <option value="hide">Hide When Locked</option>
                          </select>
                        </div>
                        {(ch.conditionFormula || ch.requiredItemId || ch.requiredStat) && (
                          <input
                            type="text"
                            style={{ width: '100%', fontSize: '0.76rem' }}
                            value={ch.lockedReason ?? ''}
                            onChange={(e) => {
                              const nextChoices = [...(selectedNode.choices ?? [])];
                              nextChoices[idx] = { ...ch, lockedReason: e.target.value || undefined };
                              updateNode(selectedNode.id, { choices: nextChoices });
                            }}
                            placeholder="Locked reason label (e.g. Needs Relic Key)"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {selectedNode.kind === 'condition' && (
                <>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Formula Condition
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3, fontFamily: 'ui-monospace, monospace' }}
                      value={selectedNode.conditionFormula ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { conditionFormula: e.target.value || undefined })
                      }
                      placeholder='e.g. Quest["stage"] >= 2 || SP >= 40'
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Required Bag Item (ID or Name)
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.requiredItemId ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { requiredItemId: e.target.value || undefined })
                      }
                      placeholder="e.g. Guild Seal or Skill Scroll"
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Required Defeated Placement / Boss ID
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.requiredDefeatedPlacementId ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          requiredDefeatedPlacementId: e.target.value || undefined,
                        })
                      }
                      placeholder="Map placement ID"
                    />
                  </label>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Required NPC Flag (flag or npcId:flag)
                    <input
                      type="text"
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.requiredNpcFlag ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, {
                          requiredNpcFlag: e.target.value || undefined,
                        })
                      }
                      placeholder="e.g. accepted_quest"
                    />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <label style={{ fontSize: '0.78rem', color: '#6ee7b7' }}>
                      True Branch →
                      <select
                        style={{ width: '100%', marginTop: 3 }}
                        value={selectedNode.trueNodeId ?? ''}
                        onChange={(e) =>
                          updateNode(selectedNode.id, { trueNodeId: e.target.value || null })
                        }
                      >
                        <option value="">(End)</option>
                        {nodes
                          .filter((n) => n.id !== selectedNode.id)
                          .map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.title || n.kind} ({n.id.slice(-4)})
                            </option>
                          ))}
                      </select>
                    </label>
                    <label style={{ fontSize: '0.78rem', color: '#fda4af' }}>
                      False Branch →
                      <select
                        style={{ width: '100%', marginTop: 3 }}
                        value={selectedNode.falseNodeId ?? ''}
                        onChange={(e) =>
                          updateNode(selectedNode.id, { falseNodeId: e.target.value || null })
                        }
                      >
                        <option value="">(End)</option>
                        {nodes
                          .filter((n) => n.id !== selectedNode.id)
                          .map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.title || n.kind} ({n.id.slice(-4)})
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                </>
              )}

              {selectedNode.kind === 'action' && (
                <>
                  <EffectBuilder
                    title="Dialogue Action Script"
                    blocks={selectedNode.effects ?? []}
                    onChange={(effects) => updateNode(selectedNode.id, { effects })}
                    varNames={varNames}
                    variableDefs={scenario.variables}
                    itemNames={itemNames}
                    npcs={scenario.npcs}
                    dialogues={scenario.dialogues}
                    maps={maps}
                    particles={scenario.particles}
                  />
                  <div
                    style={{
                      padding: 8,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: '#0d1117',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Sparkles size={13} color="var(--emerald)" /> NPC Flag / Shortcut / Encounter
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 6 }}>
                      <input
                        type="text"
                        style={{ fontSize: '0.78rem' }}
                        value={selectedNode.setNpcFlag?.flag ?? ''}
                        onChange={(e) =>
                          updateNode(selectedNode.id, {
                            setNpcFlag: e.target.value
                              ? { flag: e.target.value, value: selectedNode.setNpcFlag?.value ?? true }
                              : undefined,
                          })
                        }
                        placeholder="Set NPC Flag name (e.g. quest_accepted)"
                      />
                      <select
                        style={{ fontSize: '0.78rem' }}
                        value={String(selectedNode.setNpcFlag?.value ?? true)}
                        disabled={!selectedNode.setNpcFlag?.flag}
                        onChange={(e) =>
                          selectedNode.setNpcFlag &&
                          updateNode(selectedNode.id, {
                            setNpcFlag: {
                              ...selectedNode.setNpcFlag,
                              value: e.target.value === 'true',
                            },
                          })
                        }
                      >
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      style={{ fontSize: '0.78rem' }}
                      value={selectedNode.unlockDoorId ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { unlockDoorId: e.target.value || undefined })
                      }
                      placeholder="Unlock Door Placement ID (optional)"
                    />
                    <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                      Trigger Encounter Mid-Conversation (optional):
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {scenario.monsters.map((en) => {
                        const checked = (selectedNode.triggerEnemyIds ?? []).includes(en.id);
                        return (
                          <label
                            key={en.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '3px 7px',
                              borderRadius: 6,
                              border: `1px solid ${checked ? 'var(--crimson)' : 'var(--border)'}`,
                              background: checked ? 'var(--crimson-soft)' : 'var(--surface)',
                              fontSize: '0.74rem',
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const cur = selectedNode.triggerEnemyIds ?? [];
                                const next = e.target.checked
                                  ? [...cur, en.id]
                                  : cur.filter((id) => id !== en.id);
                                updateNode(selectedNode.id, { triggerEnemyIds: next });
                              }}
                            />
                            {en.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Next Node After Script
                    <select
                      style={{ width: '100%', marginTop: 3 }}
                      value={selectedNode.nextNodeId ?? ''}
                      onChange={(e) =>
                        updateNode(selectedNode.id, { nextNodeId: e.target.value || null })
                      }
                    >
                      <option value="">(End Conversation)</option>
                      {nodes
                        .filter((n) => n.id !== selectedNode.id)
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.title || n.kind} ({n.id.slice(-4)})
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
};

const PinBtn: React.FC<{ color: string; active: boolean; onClick: () => void }> = ({
  color,
  active,
  onClick,
}) => (
  <button
    type="button"
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
    title="Tap to wire output to another node"
    style={{
      width: 15,
      height: 15,
      borderRadius: '50%',
      border: `2px solid ${color}`,
      background: active ? '#eab308' : '#0d1117',
      cursor: 'pointer',
      padding: 0,
      flexShrink: 0,
    }}
  />
);
