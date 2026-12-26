import type { ParticleBlendMode, ParticleShape, TrailConfig } from '../types/scenario';
import { parseHexColor } from './particleEngine';

export interface TrailPoint {
  x: number;
  y: number;
  age: number;
  lifetime: number;
  angle: number;
  radius: number;
  spriteUrl?: string;
  baseColor?: string;
  label?: string;
}

interface TrailTrack {
  id: string;
  config: TrailConfig;
  points: TrailPoint[];
  lastX: number;
  lastY: number;
  hasLast: boolean;
  emitTimer: number;
}

export interface TrailPresetDef {
  id: string;
  name: string;
  config: TrailConfig;
}

export const DEFAULT_TRAIL_CONFIG: TrailConfig = {
  enabled: false,
  style: 'ribbon',
  minSpeed: 10,
  lifetime: 0.35,
  maxPoints: 18,
  emitInterval: 0.03,
  widthStart: 10,
  widthEnd: 1,
  opacityStart: 0.75,
  opacityEnd: 0,
  colorStart: '#38bdf8',
  colorEnd: '#0ea5e9',
  blendMode: 'lighter',
  ghostMode: 'tinted',
  breadcrumbShape: 'soft_glow',
};

export const TRAIL_PRESETS: readonly TrailPresetDef[] = [
  {
    id: 'trail_wind_ribbon',
    name: 'Wind Ribbon',
    config: {
      enabled: true,
      style: 'ribbon',
      minSpeed: 8,
      lifetime: 0.4,
      maxPoints: 20,
      emitInterval: 0.02,
      widthStart: 8,
      widthEnd: 0.5,
      opacityStart: 0.72,
      opacityEnd: 0,
      colorStart: '#e0f2fe',
      colorEnd: '#38bdf8',
      blendMode: 'lighter',
    },
  },
  {
    id: 'trail_anime_ghost',
    name: 'Anime Ghost',
    config: {
      enabled: true,
      style: 'ghost',
      minSpeed: 20,
      lifetime: 0.32,
      maxPoints: 10,
      emitInterval: 0.045,
      widthStart: 1,
      widthEnd: 0.88,
      opacityStart: 0.62,
      opacityEnd: 0,
      colorStart: '#38bdf8',
      colorEnd: '#6366f1',
      blendMode: 'lighter',
      ghostMode: 'tinted',
    },
  },
  {
    id: 'trail_ember',
    name: 'Ember Trail',
    config: {
      enabled: true,
      style: 'breadcrumb',
      minSpeed: 5,
      lifetime: 0.55,
      maxPoints: 24,
      emitInterval: 0.035,
      widthStart: 7,
      widthEnd: 1.5,
      opacityStart: 0.92,
      opacityEnd: 0,
      colorStart: '#fde047',
      colorEnd: '#ea580c',
      blendMode: 'lighter',
      breadcrumbShape: 'spark',
    },
  },
  {
    id: 'trail_frost_mist',
    name: 'Frost Mist',
    config: {
      enabled: true,
      style: 'breadcrumb',
      minSpeed: 4,
      lifetime: 0.65,
      maxPoints: 20,
      emitInterval: 0.045,
      widthStart: 9,
      widthEnd: 3,
      opacityStart: 0.55,
      opacityEnd: 0,
      colorStart: '#f0f9ff',
      colorEnd: '#7dd3fc',
      blendMode: 'source-over',
      breadcrumbShape: 'snowflake',
    },
  },
  {
    id: 'trail_blade_streak',
    name: 'Blade Streak',
    config: {
      enabled: true,
      style: 'ribbon',
      minSpeed: 12,
      lifetime: 0.24,
      maxPoints: 16,
      emitInterval: 0.016,
      widthStart: 14,
      widthEnd: 1,
      opacityStart: 0.9,
      opacityEnd: 0,
      colorStart: '#fef08a',
      colorEnd: '#f97316',
      blendMode: 'lighter',
    },
  },
  {
    id: 'trail_shadow_dash',
    name: 'Shadow Dash',
    config: {
      enabled: true,
      style: 'ghost',
      minSpeed: 15,
      lifetime: 0.36,
      maxPoints: 12,
      emitInterval: 0.04,
      widthStart: 1,
      widthEnd: 0.78,
      opacityStart: 0.58,
      opacityEnd: 0,
      colorStart: '#a855f7',
      colorEnd: '#1e1b4b',
      blendMode: 'source-over',
      ghostMode: 'original',
    },
  },
];

export function cloneTrailPreset(presetId: string): TrailConfig {
  const found = TRAIL_PRESETS.find((p) => p.id === presetId);
  return found ? { ...found.config } : { ...DEFAULT_TRAIL_CONFIG, enabled: true };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export interface TrailSampleOptions {
  angle?: number;
  radius?: number;
  spriteUrl?: string;
  baseColor?: string;
  label?: string;
  /** Optional explicit speed override (px/sec). If omitted, computed from delta position / dt. */
  speed?: number;
}

/**
 * Reusable canvas trail renderer supporting Ribbon Streaks, Ghost Afterimages
 * (tinted silhouette or original color/sprite fade), and Particle Breadcrumbs.
 */
export class TrailSystem {
  private tracks = new Map<string, TrailTrack>();
  private spriteCache = new Map<string, HTMLImageElement>();
  private maxTotalTracks: number;

  constructor(maxTotalTracks = 160) {
    this.maxTotalTracks = maxTotalTracks;
  }

  public clearAll(): void {
    this.tracks.clear();
  }

  public removeTrack(id: string): void {
    this.tracks.delete(id);
  }

  public getTrackPointCount(id: string): number {
    return this.tracks.get(id)?.points.length ?? 0;
  }

  public getActiveTrackCount(): number {
    return this.tracks.size;
  }

  public sample(
    id: string,
    x: number,
    y: number,
    config: TrailConfig,
    dt: number,
    opts?: TrailSampleOptions
  ): void {
    if (!config.enabled) {
      this.tracks.delete(id);
      return;
    }

    let track = this.tracks.get(id);
    if (!track) {
      if (this.tracks.size >= this.maxTotalTracks) {
        const oldestKey = this.tracks.keys().next().value;
        if (oldestKey !== undefined) this.tracks.delete(oldestKey);
      }
      track = {
        id,
        config,
        points: [],
        lastX: x,
        lastY: y,
        hasLast: false,
        emitTimer: 0,
      };
      this.tracks.set(id, track);
    } else {
      track.config = config;
    }

    const safeDt = Math.max(0.0001, dt);
    const dist = track.hasLast ? Math.hypot(x - track.lastX, y - track.lastY) : 0;
    const speed = opts?.speed !== undefined ? opts.speed : dist / safeDt;

    track.lastX = x;
    track.lastY = y;
    track.hasLast = true;

    const minSpeed = Math.max(0, config.minSpeed || 0);
    if (speed < minSpeed || dist < 0.25) {
      return;
    }

    const maxPoints = clamp(Math.round(config.maxPoints || 16), 2, 64);
    const lifetime = clamp(config.lifetime || 0.35, 0.05, 5);
    const interval = config.style === 'ribbon'
      ? Math.max(0.012, config.emitInterval || 0.016)
      : Math.max(0.016, config.emitInterval || 0.04);

    track.emitTimer += safeDt;
    if (track.emitTimer < interval && track.points.length > 0) {
      return;
    }
    track.emitTimer = 0;

    if (opts?.spriteUrl && typeof Image !== 'undefined' && !this.spriteCache.has(opts.spriteUrl)) {
      const img = new Image();
      img.src = opts.spriteUrl;
      this.spriteCache.set(opts.spriteUrl, img);
    }

    track.points.push({
      x,
      y,
      age: 0,
      lifetime,
      angle: opts?.angle ?? 0,
      radius: opts?.radius ?? 14,
      spriteUrl: opts?.spriteUrl,
      baseColor: opts?.baseColor,
      label: opts?.label,
    });

    if (track.points.length > maxPoints) {
      track.points.splice(0, track.points.length - maxPoints);
    }
  }

  public update(dt: number): void {
    const safeDt = Math.min(Math.max(0, dt), 0.1);
    for (const [id, track] of this.tracks) {
      if (track.points.length === 0) continue;
      let writeIdx = 0;
      for (let i = 0; i < track.points.length; i += 1) {
        const pt = track.points[i];
        pt.age += safeDt;
        if (pt.age < pt.lifetime) {
          track.points[writeIdx] = pt;
          writeIdx += 1;
        }
      }
      track.points.length = writeIdx;
      if (track.points.length === 0 && !track.config.enabled) {
        this.tracks.delete(id);
      }
    }
  }

  public pruneMissing(keepIds: Set<string>): void {
    for (const [id, track] of this.tracks) {
      if (!keepIds.has(id) && track.points.length === 0) {
        this.tracks.delete(id);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, offsetX = 0, offsetY = 0): void {
    if (this.tracks.size === 0) return;

    let lastBlend: ParticleBlendMode | null = null;

    for (const track of this.tracks.values()) {
      const pts = track.points;
      if (pts.length === 0) continue;
      const cfg = track.config;
      if (!cfg.enabled) continue;

      if (lastBlend !== cfg.blendMode) {
        ctx.globalCompositeOperation = cfg.blendMode;
        lastBlend = cfg.blendMode;
      }

      const [r1, g1, b1] = parseHexColor(cfg.colorStart);
      const [r2, g2, b2] = parseHexColor(cfg.colorEnd);

      if (cfg.style === 'ribbon') {
        if (pts.length < 2) continue;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < pts.length - 1; i += 1) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const t = clamp(p0.age / p0.lifetime, 0, 1);
          const lifeFrac = 1 - t;
          const alpha = lerp(cfg.opacityStart, cfg.opacityEnd, t) * lifeFrac;
          if (alpha <= 0.01) continue;
          const w = Math.max(0.5, lerp(cfg.widthStart, cfg.widthEnd, t));
          const r = Math.round(lerp(r1, r2, t));
          const g = Math.round(lerp(g1, g2, t));
          const b = Math.round(lerp(b1, b2, t));
          ctx.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(p0.x + offsetX, p0.y + offsetY);
          ctx.lineTo(p1.x + offsetX, p1.y + offsetY);
          ctx.stroke();
        }
        continue;
      }

      if (cfg.style === 'ghost') {
        const ghostMode = cfg.ghostMode ?? 'tinted';
        for (let i = 0; i < pts.length; i += 1) {
          const pt = pts[i];
          const t = clamp(pt.age / pt.lifetime, 0, 1);
          const alpha = lerp(cfg.opacityStart, cfg.opacityEnd, t);
          if (alpha <= 0.01) continue;
          const scale = Math.max(0.1, lerp(cfg.widthStart, cfg.widthEnd, t));
          const rad = pt.radius * scale;
          const px = pt.x + offsetX;
          const py = pt.y + offsetY;
          const r = Math.round(lerp(r1, r2, t));
          const g = Math.round(lerp(g1, g2, t));
          const b = Math.round(lerp(b1, b2, t));

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pt.angle);
          ctx.globalAlpha = alpha;

          const img = pt.spriteUrl ? this.spriteCache.get(pt.spriteUrl) : undefined;
          if (img && img.complete && img.naturalWidth > 0 && ghostMode === 'original') {
            ctx.drawImage(img, -rad, -rad, rad * 2, rad * 2);
          } else if (ghostMode === 'original' && pt.baseColor) {
            ctx.fillStyle = pt.baseColor;
            ctx.beginPath();
            ctx.arc(0, 0, rad, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.beginPath();
            ctx.arc(0, 0, rad, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        continue;
      }

      // Breadcrumb style
      const shape: ParticleShape = cfg.breadcrumbShape ?? 'soft_glow';
      for (let i = 0; i < pts.length; i += 1) {
        const pt = pts[i];
        const t = clamp(pt.age / pt.lifetime, 0, 1);
        const alpha = lerp(cfg.opacityStart, cfg.opacityEnd, t);
        if (alpha <= 0.01) continue;
        const size = Math.max(0.8, lerp(cfg.widthStart, cfg.widthEnd, t));
        const r = Math.round(lerp(r1, r2, t));
        const g = Math.round(lerp(g1, g2, t));
        const b = Math.round(lerp(b1, b2, t));
        const px = pt.x + offsetX;
        const py = pt.y + offsetY;
        const rgba = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(pt.angle + pt.age * 2);
        if (shape === 'spark') {
          ctx.fillStyle = rgba;
          ctx.beginPath();
          ctx.moveTo(size * 1.4, 0);
          ctx.lineTo(0, size * 0.38);
          ctx.lineTo(-size * 1.1, 0);
          ctx.lineTo(0, -size * 0.38);
          ctx.closePath();
          ctx.fill();
        } else if (shape === 'leaf') {
          ctx.fillStyle = rgba;
          ctx.beginPath();
          ctx.ellipse(0, 0, size * 1.2, size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'snowflake') {
          ctx.strokeStyle = rgba;
          ctx.lineWidth = Math.max(1, size * 0.2);
          ctx.beginPath();
          ctx.moveTo(-size, 0);
          ctx.lineTo(size, 0);
          ctx.moveTo(0, -size);
          ctx.lineTo(0, size);
          ctx.stroke();
        } else {
          ctx.fillStyle = rgba;
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    ctx.globalCompositeOperation = 'source-over';
  }
}
