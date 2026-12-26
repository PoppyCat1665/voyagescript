import React, { useEffect, useRef } from 'react';
import { Eye, EyeOff, Map as MapIcon, Maximize2, X } from 'lucide-react';
import type {
  CustomTerrainDef,
  MinimapConfig,
  ScenarioMap,
} from '../types/scenario';
import {
  isMinimapMarkerVisible,
  isMinimapTileVisible,
  type MinimapMarkerKind,
} from '../engine/minimapEngine';

export interface MinimapLiveEnemy {
  id: string;
  x: number;
  y: number;
}

export interface MinimapTeammate {
  heroId: string;
  x: number;
  y: number;
  label?: string;
}

export interface MinimapWidgetProps {
  map: ScenarioMap;
  config: MinimapConfig;
  explored: ReadonlySet<number>;
  mapRevealed: boolean;
  playerPos: { x: number; y: number };
  playerFacing: 'N' | 'S' | 'E' | 'W';
  customTerrains?: CustomTerrainDef[];
  liveEnemies?: MinimapLiveEnemy[];
  teammates?: MinimapTeammate[];
  openedChestIds?: ReadonlySet<string>;
  unlockedDoorIds?: ReadonlySet<string>;
  resolvedEventIds?: ReadonlySet<string>;
  visible: boolean;
  expanded: boolean;
  isCompactMobile?: boolean;
  onToggleVisible: () => void;
  onSetExpanded: (expanded: boolean) => void;
}

const BASE_TERRAIN_COLORS: Record<string, string> = {
  grass: '#2d5a3b',
  stone: '#475569',
  wall: '#1e293b',
  water: '#2563eb',
  lava: '#dc2626',
  door: '#92400e',
  trap: '#7e22ce',
};

function getTerrainColor(tile: string, customTerrains?: CustomTerrainDef[]): string {
  if (BASE_TERRAIN_COLORS[tile]) return BASE_TERRAIN_COLORS[tile];
  const ct = customTerrains?.find((c) => c.id === tile);
  return ct?.color || '#334155';
}

function drawMinimapCanvas(
  canvas: HTMLCanvasElement,
  props: {
    map: ScenarioMap;
    config: MinimapConfig;
    explored: ReadonlySet<number>;
    mapRevealed: boolean;
    playerPos: { x: number; y: number };
    playerFacing: 'N' | 'S' | 'E' | 'W';
    customTerrains?: CustomTerrainDef[];
    liveEnemies?: MinimapLiveEnemy[];
    teammates?: MinimapTeammate[];
    openedChestIds?: ReadonlySet<string>;
    unlockedDoorIds?: ReadonlySet<string>;
    resolvedEventIds?: ReadonlySet<string>;
    maxSize: number;
  }
): void {
  const {
    map,
    config,
    explored,
    mapRevealed,
    playerPos,
    playerFacing,
    customTerrains,
    liveEnemies = [],
    teammates = [],
    openedChestIds,
    unlockedDoorIds,
    resolvedEventIds,
    maxSize,
  } = props;

  const scale = Math.max(2, Math.min(12, Math.floor(maxSize / Math.max(map.width, map.height))));
  const w = map.width * scale;
  const h = map.height * scale;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Black out background for unexplored fog
  ctx.fillStyle = '#03050a';
  ctx.fillRect(0, 0, w, h);

  // Terrain tiles
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const idx = y * map.width + x;
      if (!isMinimapTileVisible(idx, config, explored, mapRevealed)) continue;
      ctx.fillStyle = getTerrainColor(map.tiles[idx] ?? 'stone', customTerrains);
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  const drawDot = (x: number, y: number, color: string, sizeMult = 0.72) => {
    const cx = (x + 0.5) * scale;
    const cy = (y + 0.5) * scale;
    const r = Math.max(1.8, scale * 0.5 * sizeMult);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Static placements (only on explored tiles)
  for (const p of map.placements) {
    let kind: MinimapMarkerKind | null = null;
    let color = '#e2e8f0';
    let size = 0.75;

    if (p.kind === 'portal') {
      kind = 'portal';
      color = '#38bdf8';
      size = 0.9;
    } else if (p.kind === 'door') {
      if (unlockedDoorIds?.has(p.id)) continue;
      kind = 'door';
      color = '#f59e0b';
      size = 0.8;
    } else if (p.kind === 'savepoint') {
      kind = 'savepoint';
      color = '#22d3ee';
      size = 0.88;
    } else if (p.kind === 'shop') {
      kind = 'shop';
      color = '#eab308';
      size = 0.85;
    } else if (p.kind === 'chest') {
      if (openedChestIds?.has(p.id)) continue;
      kind = 'chest';
      color = '#fbbf24';
      size = 0.72;
    } else if (p.kind === 'npc') {
      kind = 'npc';
      color = '#a855f7';
      size = 0.78;
    } else if (p.kind === 'event') {
      if (resolvedEventIds?.has(p.id)) continue;
      kind = 'event';
      color = '#ec4899';
      size = 0.7;
    }

    if (!kind) continue;
    if (!isMinimapMarkerVisible(kind, p.x, p.y, map.width, config, explored, mapRevealed)) continue;
    drawDot(p.x, p.y, color, size);
  }

  // Live enemies (only on explored tiles)
  for (const en of liveEnemies) {
    if (!isMinimapMarkerVisible('enemy', en.x, en.y, map.width, config, explored, mapRevealed)) continue;
    drawDot(en.x, en.y, '#ef4444', 0.78);
  }

  // Co-op teammates (ALWAYS visible even on unexplored blacked-out tiles!)
  for (const mate of teammates) {
    const cx = (mate.x + 0.5) * scale;
    const cy = (mate.y + 0.5) * scale;
    const r = Math.max(2.4, scale * 0.48);
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = Math.max(1, scale * 0.16);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Local player dot + facing arrow
  if (isMinimapMarkerVisible('player', playerPos.x, playerPos.y, map.width, config, explored, mapRevealed)) {
    const cx = (playerPos.x + 0.5) * scale;
    const cy = (playerPos.y + 0.5) * scale;
    const r = Math.max(2.6, scale * 0.52);

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = Math.max(1.2, scale * 0.2);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Facing arrow tip
    let dx = 0;
    let dy = 0;
    if (playerFacing === 'N') dy = -1;
    else if (playerFacing === 'S') dy = 1;
    else if (playerFacing === 'E') dx = 1;
    else if (playerFacing === 'W') dx = -1;

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(cx + dx * r * 1.9, cy + dy * r * 1.9);
    ctx.lineTo(cx - dy * r * 0.75 + dx * r * 0.55, cy + dx * r * 0.75 + dy * r * 0.55);
    ctx.lineTo(cx + dy * r * 0.75 + dx * r * 0.55, cy - dx * r * 0.75 + dy * r * 0.55);
    ctx.closePath();
    ctx.fill();
  }
}

export const MinimapWidget: React.FC<MinimapWidgetProps> = (props) => {
  const {
    map,
    config,
    explored,
    mapRevealed,
    visible,
    expanded,
    isCompactMobile = false,
    onToggleVisible,
    onSetExpanded,
  } = props;

  const miniCanvasRef = useRef<HTMLCanvasElement>(null);
  const fullCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!config.enabled || !visible) return;
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    drawMinimapCanvas(canvas, {
      ...props,
      maxSize: isCompactMobile ? 104 : 156,
    });
  });

  useEffect(() => {
    if (!config.enabled || !expanded) return;
    const canvas = fullCanvasRef.current;
    if (!canvas) return;
    drawMinimapCanvas(canvas, {
      ...props,
      maxSize: isCompactMobile ? 310 : 520,
    });
  });

  if (!config.enabled) return null;

  return (
    <>
      {/* Top-right compact minimap HUD */}
      <div
        data-minimap-hud="true"
        style={{
          position: 'fixed',
          top: isCompactMobile ? 48 : 56,
          right: isCompactMobile ? 8 : 12,
          zIndex: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 4,
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', gap: 4, pointerEvents: 'auto' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onToggleVisible}
            title="Toggle Minimap (M)"
            style={{
              padding: '3px 7px',
              fontSize: '0.7rem',
              background: 'rgba(15, 23, 42, 0.86)',
              borderColor: 'rgba(148, 163, 184, 0.35)',
            }}
          >
            <MapIcon size={12} color="var(--cyan)" />
            {visible ? <Eye size={11} /> : <EyeOff size={11} />}
          </button>
          {visible && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onSetExpanded(true)}
              title="Expand Minimap"
              style={{
                padding: '3px 6px',
                background: 'rgba(15, 23, 42, 0.86)',
                borderColor: 'rgba(148, 163, 184, 0.35)',
              }}
            >
              <Maximize2 size={11} />
            </button>
          )}
        </div>

        {visible && (
          <div
            onClick={() => onSetExpanded(true)}
            title="Click to expand map (M to hide)"
            style={{
              pointerEvents: 'auto',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 8,
              background: 'rgba(2, 6, 23, 0.84)',
              border: '1px solid rgba(56, 189, 248, 0.38)',
              boxShadow: '0 8px 22px rgba(0, 0, 0, 0.55)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
            }}
          >
            <canvas
              ref={miniCanvasRef}
              style={{
                display: 'block',
                imageRendering: 'pixelated',
                borderRadius: 4,
              }}
            />
            {config.visibilityMode === 'fog' || (config.visibilityMode === 'condition' && !mapRevealed) ? (
              <span style={{ fontSize: '0.6rem', color: 'rgba(148, 163, 184, 0.9)', lineHeight: 1 }}>
                {Math.min(100, Math.round((explored.size / Math.max(1, map.tiles.length)) * 100))}% explored
              </span>
            ) : (
              <span style={{ fontSize: '0.6rem', color: 'var(--cyan)', lineHeight: 1 }}>
                {map.name}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Expanded Map Overlay */}
      {expanded && (
        <div
          onClick={() => onSetExpanded(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(2, 6, 23, 0.82)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '94vw',
              maxHeight: '90dvh',
              overflow: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 14,
              border: '1px solid rgba(56, 189, 248, 0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.95rem' }}>
                <MapIcon size={16} color="var(--cyan)" /> {map.name}
              </strong>
              <button type="button" className="btn btn-sm" onClick={() => onSetExpanded(false)}>
                <X size={14} /> Close
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', background: '#03050a', padding: 8, borderRadius: 8 }}>
              <canvas
                ref={fullCanvasRef}
                style={{
                  display: 'block',
                  imageRendering: 'pixelated',
                  maxWidth: '100%',
                  height: 'auto',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.72rem', color: 'var(--muted)', justifyContent: 'center' }}>
              <span>⚪ You</span>
              <span style={{ color: '#4ade80' }}>● Co-op Ally</span>
              <span style={{ color: '#38bdf8' }}>● Portal</span>
              <span style={{ color: '#f59e0b' }}>● Door</span>
              <span style={{ color: '#22d3ee' }}>● Save</span>
              <span style={{ color: '#fbbf24' }}>● Chest/Shop</span>
              <span style={{ color: '#a855f7' }}>● NPC</span>
              <span style={{ color: '#ec4899' }}>● Event</span>
              <span style={{ color: '#ef4444' }}>● Enemy</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
