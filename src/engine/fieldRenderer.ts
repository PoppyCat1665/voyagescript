import type {
  BuiltinFieldResonanceMode,
  FieldAsset,
  FieldAssetLayer,
  FieldCylinderConfig,
  FieldEasingMode,
  FieldGridLayer,
  FieldKeyframe,
  FieldKeyframeProperty,
  FieldLayer,
  FieldMatrixLayer,
  FieldParticleLayer,
  FieldParticleShape,
  ResolvedFieldResonancePreset,
  VsfFieldPreset,
} from '../types/scenario';
import { VSF_FORMAT, VSF_SCHEMA_VERSION } from './fieldCodec';
import { parseHexColor } from './particleEngine';

const DEG_TO_RAD = Math.PI / 180;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function applyEasing(t: number, mode: FieldEasingMode): number {
  const u = clamp(t, 0, 1);
  if (mode === 'easeIn') return u * u;
  if (mode === 'easeOut') return 1 - (1 - u) * (1 - u);
  if (mode === 'easeInOut') return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  return u;
}

function lerpColorHex(c1: string, c2: string, t: number): string {
  const [r1, g1, b1] = parseHexColor(c1);
  const [r2, g2, b2] = parseHexColor(c2);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `rgb(${r}, ${g}, ${b})`;
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ActiveBuiltinPreset = Exclude<BuiltinFieldResonanceMode, 'legacy' | 'auto'>;

export function getBuiltinFieldPreset(
  preset: ActiveBuiltinPreset,
  seedNum = 1337
): VsfFieldPreset {
  const palettes: Record<
    ActiveBuiltinPreset,
    { primary: string; secondary: string; shape: FieldParticleShape; glyph?: string; speed: number; count: number; angleVar: number }
  > = {
    dots: {
      primary: '#22d3ee',
      secondary: '#38bdf8',
      shape: 'dot',
      speed: 0.16,
      count: 20,
      angleVar: 0,
    },
    crosshairs: {
      primary: '#34d399',
      secondary: '#facc15',
      shape: 'crosshair',
      speed: 0.18,
      count: 18,
      angleVar: 40,
    },
    shards: {
      primary: '#34d399',
      secondary: '#facc15',
      shape: 'shard',
      speed: 0.2,
      count: 18,
      angleVar: 45,
    },
    wind: {
      primary: '#34d399',
      secondary: '#fbbf24',
      shape: 'wind_streak',
      speed: 0.3,
      count: 16,
      angleVar: 14,
    },
    danger: {
      primary: '#ef4444',
      secondary: '#f87171',
      shape: 'glyph',
      glyph: '!',
      speed: 0.24,
      count: 18,
      angleVar: 12,
    },
  };

  const cfg = palettes[preset];

  const gridLayer: FieldGridLayer = {
    id: `builtin_${preset}_grid`,
    name: 'Tactical Floor Grid',
    type: 'grid',
    visible: true,
    locked: false,
    opacity: 0.85,
    blendMode: 'source-over',
    projection: 'screen',
    transform: { x: 0, y: 0, z: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
    seed: seedNum,
    color: cfg.primary,
    secondaryColor: cfg.secondary,
    glowColor: cfg.primary,
    glowBlur: 8,
    gridSize: 56,
    driftSpeed: 10,
    showGrid: true,
    showRings: true,
    ringRadius: 176,
    ringSpeedCw: 5,
    ringSpeedCcw: 3.5,
    radialMask: true,
  };

  const cylinderLayer: FieldParticleLayer = {
    id: `builtin_${preset}_cyl`,
    name: '3D Cylinder Sweep',
    type: 'particle',
    visible: true,
    locked: false,
    opacity: 0.92,
    blendMode: preset === 'danger' ? 'source-over' : 'lighter',
    projection: 'cylinder3d',
    transform: { x: 0, y: 0, z: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
    seed: seedNum + 17,
    color: cfg.primary,
    glowColor: cfg.primary,
    glowBlur: preset === 'dots' ? 14 : 10,
    cylinderConfig: {
      perspective: 1650,
      radiusX: 0.56,
      radiusZ: 160,
      speed: cfg.speed,
      verticalSpread: 1.24,
      angleVariance: cfg.angleVar,
      stagger: 1,
    },
    spawnRate: cfg.count / 6,
    burstCount: cfg.count,
    lifetimeMin: 6,
    lifetimeMax: 11,
    speedMin: 20,
    speedMax: 44,
    angleDeg: 0,
    angleVariance: cfg.angleVar,
    gravityX: 0,
    gravityY: 0,
    drag: 0,
    sizeStart: preset === 'wind' ? 32 : preset === 'dots' ? 10 : 18,
    sizeEnd: preset === 'dots' ? 4 : 16,
    opacityStart: 0.95,
    opacityEnd: 0.7,
    colorStart: cfg.primary,
    colorEnd: cfg.secondary,
    shape: cfg.shape,
    glyphText: cfg.glyph ?? '!',
    spinStart: 0,
    spinEnd: 0,
    spawnCadence: 'staggered',
  };

  return {
    format: VSF_FORMAT,
    schemaVersion: VSF_SCHEMA_VERSION,
    fieldId: `builtin_${preset}`,
    name: preset,
    author: 'VoyageScript',
    createdAt: '2026-01-01T00:00:00.000Z',
    duration: 12,
    fps: 60,
    loop: true,
    layers: [gridLayer, cylinderLayer],
    keyframes: [],
    triggers: [],
    assets: {},
  };
}

export function resolveVsfPreset(
  preset: ResolvedFieldResonancePreset,
  fieldPresets?: Record<string, VsfFieldPreset>,
  seed = 'combat'
): VsfFieldPreset | null {
  if (preset === 'legacy') return null;
  if (typeof preset === 'object' && preset.presetId) {
    return fieldPresets?.[preset.presetId] ?? null;
  }
  return getBuiltinFieldPreset(preset as ActiveBuiltinPreset, hashSeed(seed));
}

export interface EvaluatedLayerState {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  opacity: number;
  spawnRate: number;
  color: string;
}

export function evaluateLayerAtTime(
  layer: FieldLayer,
  keyframes: FieldKeyframe[],
  time: number
): EvaluatedLayerState {
  const base: EvaluatedLayerState = {
    x: layer.transform.x,
    y: layer.transform.y,
    scaleX: layer.transform.scaleX,
    scaleY: layer.transform.scaleY,
    rotationDeg: layer.transform.rotationDeg,
    opacity: layer.opacity,
    spawnRate: layer.type === 'particle' ? layer.spawnRate : 0,
    color: layer.color,
  };

  const layerKfs = keyframes.filter((k) => k.layerId === layer.id);
  if (layerKfs.length === 0) return base;

  const props: FieldKeyframeProperty[] = [
    'x',
    'y',
    'scaleX',
    'scaleY',
    'rotationDeg',
    'opacity',
    'spawnRate',
    'color',
  ];

  for (const prop of props) {
    const list = layerKfs.filter((k) => k.property === prop).sort((a, b) => a.time - b.time);
    if (list.length === 0) continue;

    if (time <= list[0].time) {
      (base as unknown as Record<string, number | string>)[prop] = list[0].value;
      continue;
    }
    if (time >= list[list.length - 1].time) {
      (base as unknown as Record<string, number | string>)[prop] = list[list.length - 1].value;
      continue;
    }

    for (let i = 0; i < list.length - 1; i += 1) {
      const a = list[i];
      const b = list[i + 1];
      if (time >= a.time && time <= b.time) {
        const span = Math.max(0.0001, b.time - a.time);
        const rawT = (time - a.time) / span;
        const eased = applyEasing(rawT, b.easing);
        if (prop === 'color') {
          base.color = lerpColorHex(String(a.value), String(b.value), eased);
        } else {
          (base as unknown as Record<string, number | string>)[prop] = lerp(
            Number(a.value),
            Number(b.value),
            eased
          );
        }
        break;
      }
    }
  }

  return base;
}

interface ScreenParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  sizeStart: number;
  sizeEnd: number;
  opacityStart: number;
  opacityEnd: number;
  colorStart: string;
  colorEnd: string;
  angle: number;
  spinStart: number;
  spinEnd: number;
}

interface CylinderSlot {
  phase: number;
  topNorm: number; // -0.08 to 1.16
  zOffset: number;
  angleDeg: number;
  speedMult: number;
  scale: number;
  variant: 0 | 1;
}

interface LayerRuntime {
  particles: ScreenParticle[];
  accumulator: number;
  cylinderSlots: CylinderSlot[];
  cylinderKey: string;
  pulseBoost: number;
  flashBoost: number;
}

function projectCylinderPoint(
  phase: number,
  topNorm: number,
  zOffset: number,
  width: number,
  height: number,
  cfg: FieldCylinderConfig
): { sx: number; sy: number; scale: number; alpha: number; visible: boolean } {
  // Sweep theta from -100 deg to +100 deg so elements enter off-screen left and exit off-screen right
  const wrapped = ((phase % 1) + 1) % 1;
  const theta = lerp(-1.72, 1.72, wrapped); // ~ -98.5 deg to +98.5 deg
  const rx = width * cfg.radiusX;
  const rz = cfg.radiusZ + zOffset;

  const worldX = Math.sin(theta) * rx;
  const worldZ = (Math.cos(theta) - 1) * rz; // 0 at center, negative away from viewer
  const perspective = Math.max(300, cfg.perspective);
  const denom = Math.max(120, perspective - worldZ);
  const pScale = perspective / denom;

  const sx = width * 0.5 + worldX * pScale;
  const sy = topNorm * height;
  const edgeFade = Math.sin(wrapped * Math.PI);
  const alpha = clamp(edgeFade * 1.35, 0, 1);

  return {
    sx,
    sy,
    scale: pScale,
    alpha,
    visible: alpha > 0.01 && sx > -160 && sx < width + 160,
  };
}

export class FieldRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private preset: VsfFieldPreset | null = null;
  private rafId: number | null = null;
  private lastNow = 0;
  private elapsed = 0;
  private playing = true;
  private showCylinderGuide = false;
  private layerRuntimes = new Map<string, LayerRuntime>();
  private imageCache = new Map<string, HTMLImageElement>();
  private frameImageCache = new Map<string, HTMLImageElement[]>();
  private sampleCanvas: HTMLCanvasElement;
  private sampleCtx: CanvasRenderingContext2D;
  private onTimeUpdate?: (time: number) => void;
  private width = 0;
  private height = 0;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, onTimeUpdate?: (time: number) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.onTimeUpdate = onTimeUpdate;
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCanvas.width = 96;
    this.sampleCanvas.height = 54;
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true })!;
  }

  public setPreset(preset: VsfFieldPreset | null): void {
    const fieldIdChanged = this.preset?.fieldId !== preset?.fieldId;
    const changed = fieldIdChanged || this.preset !== preset;
    this.preset = preset;
    if (fieldIdChanged) {
      this.layerRuntimes.clear();
    }
    if (changed) {
      this.warmAssets(preset);
    }
  }

  public setPlaying(playing: boolean): void {
    this.playing = playing;
    if (playing) {
      this.lastNow = performance.now();
    }
  }

  public setTime(time: number): void {
    if (!this.preset) {
      this.elapsed = Math.max(0, time);
      return;
    }
    const dur = Math.max(0.5, this.preset.duration);
    this.elapsed = this.preset.loop ? ((time % dur) + dur) % dur : clamp(time, 0, dur);
    this.renderFrame(0);
  }

  public setShowCylinderGuide(show: boolean): void {
    this.showCylinderGuide = show;
    if (!this.playing) {
      this.renderFrame(0);
    }
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    if (this.width === width && this.height === height && this.dpr === dpr) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastNow = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastNow) / 1000);
      this.lastNow = now;
      const dt = Math.min(rawDt, 0.05);

      if (this.playing && this.preset) {
        const dur = Math.max(0.5, this.preset.duration);
        const prev = this.elapsed;
        let next = prev + dt;
        if (this.preset.loop) {
          next = next % dur;
        } else if (next >= dur) {
          next = dur;
        }
        this.elapsed = next;
        this.processTriggers(prev, next);
        this.renderFrame(dt);
        this.onTimeUpdate?.(this.elapsed);
      } else {
        this.renderFrame(0);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.layerRuntimes.clear();
    this.imageCache.clear();
    this.frameImageCache.clear();
  }

  private warmAssets(preset: VsfFieldPreset | null): void {
    const activeIds = new Set(preset ? Object.keys(preset.assets) : []);
    for (const key of this.imageCache.keys()) {
      if (!activeIds.has(key)) this.imageCache.delete(key);
    }
    for (const key of this.frameImageCache.keys()) {
      if (!activeIds.has(key)) this.frameImageCache.delete(key);
    }
    if (!preset) return;
    for (const asset of Object.values(preset.assets)) {
      if (asset.dataUrl && !this.imageCache.has(asset.id)) {
        const img = new Image();
        img.src = asset.dataUrl;
        this.imageCache.set(asset.id, img);
      }
      if (asset.frames && asset.frames.length > 0 && !this.frameImageCache.has(asset.id)) {
        const imgs = asset.frames.map((src) => {
          const img = new Image();
          img.src = src;
          return img;
        });
        this.frameImageCache.set(asset.id, imgs);
      }
    }
  }

  private getRuntime(layer: FieldLayer): LayerRuntime {
    let rt = this.layerRuntimes.get(layer.id);
    if (!rt) {
      rt = {
        particles: [],
        accumulator: 0,
        cylinderSlots: [],
        cylinderKey: '',
        pulseBoost: 0,
        flashBoost: 0,
      };
      this.layerRuntimes.set(layer.id, rt);
    }
    return rt;
  }

  private processTriggers(prev: number, next: number): void {
    if (!this.preset || this.preset.triggers.length === 0 || prev === next) return;
    const looped = next < prev;
    for (const trig of this.preset.triggers) {
      const hit = looped
        ? trig.time > prev || trig.time <= next
        : trig.time > prev && trig.time <= next;
      if (!hit) continue;
      const targets = trig.layerId
        ? this.preset.layers.filter((l) => l.id === trig.layerId)
        : this.preset.layers;
      for (const layer of targets) {
        const rt = this.getRuntime(layer);
        if (trig.action === 'burst' && layer.type === 'particle') {
          this.spawnBurst(layer, rt, Math.max(8, layer.burstCount || 16));
        } else if (trig.action === 'pulse') {
          rt.pulseBoost = 1;
        } else if (trig.action === 'flash') {
          rt.flashBoost = 1;
        } else if (trig.action === 'reset_seed') {
          rt.cylinderKey = '';
          rt.particles.length = 0;
        }
      }
    }
  }

  private renderFrame(dt: number): void {
    const { ctx, width, height } = this;
    if (width <= 0 || height <= 0) return;
    ctx.clearRect(0, 0, width, height);
    if (!this.preset) return;

    for (const layer of this.preset.layers) {
      if (!layer.visible) continue;
      const rt = this.getRuntime(layer);
      rt.pulseBoost = Math.max(0, rt.pulseBoost - dt * 2.2);
      rt.flashBoost = Math.max(0, rt.flashBoost - dt * 3.0);

      const evalState = evaluateLayerAtTime(layer, this.preset.keyframes, this.elapsed);
      const effectiveOpacity = clamp(evalState.opacity + rt.flashBoost * 0.35, 0, 1);
      if (effectiveOpacity <= 0.005) continue;

      ctx.save();
      ctx.globalAlpha = effectiveOpacity;
      ctx.globalCompositeOperation = layer.blendMode;

      const cx = width * 0.5 + evalState.x * width * 0.5;
      const cy = height * 0.5 + evalState.y * height * 0.5;
      const pulseScale = 1 + rt.pulseBoost * 0.18;

      if (layer.type === 'grid') {
        ctx.translate(cx, cy);
        ctx.rotate(evalState.rotationDeg * DEG_TO_RAD);
        ctx.scale(evalState.scaleX * pulseScale, evalState.scaleY * pulseScale);
        ctx.translate(-width * 0.5, -height * 0.5);
        this.drawGridLayer(layer, evalState.color);
      } else if (layer.type === 'particle') {
        this.drawParticleLayer(layer, rt, evalState, dt);
      } else if (layer.type === 'asset') {
        this.drawAssetLayer(layer, evalState, pulseScale);
      } else if (layer.type === 'matrix') {
        this.drawMatrixLayer(layer, evalState, pulseScale);
      }

      ctx.restore();
    }

    if (this.showCylinderGuide) {
      this.drawCylinderGuide();
    }
  }

  private drawCylinderGuide(): void {
    const { ctx, width, height } = this;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    const cfg: FieldCylinderConfig = {
      perspective: 1650,
      radiusX: 0.56,
      radiusZ: 160,
      speed: 0.2,
      verticalSpread: 1,
      angleVariance: 0,
      stagger: 1,
    };

    // Draw horizontal latitude rings
    for (const topNorm of [0.15, 0.5, 0.85]) {
      ctx.beginPath();
      for (let i = 0; i <= 36; i += 1) {
        const p = projectCylinderPoint(i / 36, topNorm, 0, width, height, cfg);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    // Draw vertical meridians
    for (let m = 1; m < 10; m += 1) {
      const phase = m / 10;
      const topP = projectCylinderPoint(phase, 0.08, 0, width, height, cfg);
      const botP = projectCylinderPoint(phase, 0.92, 0, width, height, cfg);
      ctx.beginPath();
      ctx.moveTo(topP.sx, topP.sy);
      ctx.lineTo(botP.sx, botP.sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGridLayer(layer: FieldGridLayer, color: string): void {
    const { ctx, width, height } = this;
    const [r, g, b] = parseHexColor(color);
    const [r2, g2, b2] = parseHexColor(layer.secondaryColor || color);

    // Subtle ambient radial glow
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      10,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.55
    );
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.10)`);
    grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.02)`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    if (layer.showGrid) {
      const size = Math.max(16, layer.gridSize);
      const drift = (this.elapsed * layer.driftSpeed) % size;
      ctx.save();
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.12)`;
      ctx.lineWidth = 1;

      if (layer.radialMask) {
        ctx.beginPath();
        ctx.ellipse(
          width * 0.5,
          height * 0.5,
          width * 0.44,
          height * 0.44,
          0,
          0,
          Math.PI * 2
        );
        ctx.clip();
      }

      ctx.beginPath();
      for (let x = drift - size; x < width + size; x += size) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = drift - size; y < height + size; y += size) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (layer.showRings) {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxR = Math.min(layer.ringRadius, Math.min(width, height) * 0.42);

      // Outer CW ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.elapsed * layer.ringSpeedCw * DEG_TO_RAD);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.25)`;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([10, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let a = 0; a < 4; a += 1) {
        const ang = (a * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (maxR - 10), Math.sin(ang) * (maxR - 10));
        ctx.lineTo(Math.cos(ang) * (maxR + 10), Math.sin(ang) * (maxR + 10));
        ctx.stroke();
      }
      ctx.restore();

      // Inner CCW ring + diamond
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-this.elapsed * layer.ringSpeedCcw * DEG_TO_RAD);
      ctx.strokeStyle = `rgba(${r2}, ${g2}, ${b2}, 0.18)`;
      ctx.lineWidth = 1.15;
      const innerR = maxR * 0.72;
      ctx.setLineDash([20, 10, 4, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const dR = maxR * 0.48;
      ctx.beginPath();
      ctx.moveTo(0, -dR);
      ctx.lineTo(dR, 0);
      ctx.lineTo(0, dR);
      ctx.lineTo(-dR, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  private ensureCylinderSlots(layer: FieldParticleLayer, rt: LayerRuntime): void {
    const count = Math.max(4, Math.min(80, layer.burstCount || 18));
    const key = `${layer.seed}:${count}:${layer.cylinderConfig?.verticalSpread ?? 1.2}:${layer.cylinderConfig?.angleVariance ?? 30}`;
    if (rt.cylinderKey === key && rt.cylinderSlots.length === count) return;
    rt.cylinderKey = key;
    rt.cylinderSlots = [];
    const rand = mulberry32(layer.seed);
    const vSpread = layer.cylinderConfig?.verticalSpread ?? 1.2;
    const angleVar = layer.cylinderConfig?.angleVariance ?? layer.angleVariance ?? 30;
    const stagger = layer.cylinderConfig?.stagger ?? 1;

    for (let i = 0; i < count; i += 1) {
      const topNorm = 0.5 + (rand() - 0.5) * vSpread;
      const phase = ((i + rand() * 0.75 * stagger) / count) % 1;
      const zOffset = -110 + rand() * 220;
      const angleDeg = (rand() - 0.5) * 2 * angleVar;
      const speedMult = 0.78 + rand() * 0.45;
      const scale = 0.72 + rand() * 0.62;
      const variant: 0 | 1 = rand() < 0.55 ? 0 : 1;
      rt.cylinderSlots.push({
        phase,
        topNorm,
        zOffset,
        angleDeg,
        speedMult,
        scale,
        variant,
      });
    }
  }

  private spawnBurst(layer: FieldParticleLayer, rt: LayerRuntime, count: number): void {
    const rand = mulberry32(layer.seed + Math.floor(this.elapsed * 1000));
    const cx = this.width * 0.5 + layer.transform.x * this.width * 0.5;
    const cy = this.height * 0.5 + layer.transform.y * this.height * 0.5;

    for (let i = 0; i < count; i += 1) {
      const angle = (layer.angleDeg + (rand() - 0.5) * layer.angleVariance) * DEG_TO_RAD;
      const speed = lerp(layer.speedMin, layer.speedMax, rand());
      const lifetime = lerp(layer.lifetimeMin, layer.lifetimeMax, rand());
      rt.particles.push({
        active: true,
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        lifetime: Math.max(0.1, lifetime),
        sizeStart: layer.sizeStart,
        sizeEnd: layer.sizeEnd,
        opacityStart: layer.opacityStart,
        opacityEnd: layer.opacityEnd,
        colorStart: layer.colorStart,
        colorEnd: layer.colorEnd,
        angle: (rand() - 0.5) * layer.angleVariance * DEG_TO_RAD,
        spinStart: (layer.spinStart ?? 0) * DEG_TO_RAD,
        spinEnd: (layer.spinEnd ?? 0) * DEG_TO_RAD,
      });
    }
  }

  private drawParticleLayer(
    layer: FieldParticleLayer,
    rt: LayerRuntime,
    evalState: EvaluatedLayerState,
    dt: number
  ): void {
    const { ctx, width, height } = this;
    const glowBlur = layer.glowBlur ?? 8;

    if (layer.projection === 'cylinder3d') {
      this.ensureCylinderSlots(layer, rt);
      const cfg: FieldCylinderConfig = layer.cylinderConfig ?? {
        perspective: 1650,
        radiusX: 0.56,
        radiusZ: 160,
        speed: 0.2,
        verticalSpread: 1.2,
        angleVariance: 30,
        stagger: 1,
      };

      for (const slot of rt.cylinderSlots) {
        const phase = slot.phase + this.elapsed * cfg.speed * slot.speedMult;
        const proj = projectCylinderPoint(
          phase,
          slot.topNorm + evalState.y * 0.5,
          slot.zOffset + layer.transform.z,
          width,
          height,
          cfg
        );
        if (!proj.visible) continue;

        const color = slot.variant === 0 ? evalState.color : layer.colorEnd;
        const pulse =
          layer.shape === 'dot'
            ? 0.55 + 0.45 * Math.sin(this.elapsed * 2.6 + slot.phase * 12)
            : 1;
        const size = lerp(layer.sizeStart, layer.sizeEnd, 1 - pulse) * slot.scale * proj.scale * evalState.scaleX;

        ctx.save();
        ctx.globalAlpha *= proj.alpha * lerp(layer.opacityEnd, layer.opacityStart, proj.alpha);
        ctx.translate(proj.sx, proj.sy);
        ctx.rotate((slot.angleDeg + evalState.rotationDeg) * DEG_TO_RAD);
        if (glowBlur > 0) {
          ctx.shadowColor = layer.glowColor || color;
          ctx.shadowBlur = glowBlur;
        }
        this.drawParticleShape(layer.shape, size, color, layer.glyphText || '!', layer.assetId);
        ctx.restore();
      }
      return;
    }

    // 2D screen-space or radial particle emitter
    if (this.playing && evalState.spawnRate > 0) {
      rt.accumulator += evalState.spawnRate * dt;
      const toSpawn = Math.floor(rt.accumulator);
      if (toSpawn > 0) {
        rt.accumulator -= toSpawn;
        this.spawnBurst(layer, rt, Math.min(toSpawn, 24));
      }
    }

    const alive: ScreenParticle[] = [];
    for (const p of rt.particles) {
      if (!p.active) continue;
      if (this.playing && dt > 0) {
        p.age += dt;
        if (p.age >= p.lifetime) continue;
        p.vx += layer.gravityX * dt;
        p.vy += layer.gravityY * dt;
        if (layer.drag > 0) {
          const damp = Math.max(0, 1 - layer.drag * dt);
          p.vx *= damp;
          p.vy *= damp;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      const t = clamp(p.age / p.lifetime, 0, 1);
      const size = lerp(p.sizeStart, p.sizeEnd, t) * evalState.scaleX;
      const alpha = lerp(p.opacityStart, p.opacityEnd, t);
      const color = lerpColorHex(p.colorStart, p.colorEnd, t);
      const rot = p.angle + lerp(p.spinStart, p.spinEnd, t) * p.age;

      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(rot);
      if (glowBlur > 0) {
        ctx.shadowColor = layer.glowColor || color;
        ctx.shadowBlur = glowBlur;
      }
      this.drawParticleShape(layer.shape, size, color, layer.glyphText || '!', layer.assetId);
      ctx.restore();
      alive.push(p);
    }
    rt.particles = alive.slice(-600);
  }

  private drawParticleShape(
    shape: FieldParticleShape,
    size: number,
    color: string,
    glyphText: string,
    assetId?: string
  ): void {
    const { ctx } = this;
    const s = Math.max(1, size);

    if (shape === 'sprite' && assetId && this.preset?.assets[assetId]) {
      const img = this.imageCache.get(assetId);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -s, -s, s * 2, s * 2);
        return;
      }
    }

    ctx.strokeStyle = color;
    ctx.fillStyle = color;

    if (shape === 'dot') {
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, s, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (shape === 'crosshair') {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s, 0);
      ctx.closePath();
      ctx.stroke();
      const tick = s * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, -s - tick);
      ctx.lineTo(0, -s + tick * 0.4);
      ctx.moveTo(0, s + tick);
      ctx.lineTo(0, s - tick * 0.4);
      ctx.moveTo(-s - tick, 0);
      ctx.lineTo(-s + tick * 0.4, 0);
      ctx.moveTo(s + tick, 0);
      ctx.lineTo(s - tick * 0.4, 0);
      ctx.stroke();
      return;
    }

    if (shape === 'shard') {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s * 1.1, s * 0.25);
      ctx.lineTo(-s * 0.25, -s * 0.65);
      ctx.lineTo(s * 1.15, -s * 0.15);
      ctx.lineTo(s * 0.2, s * 0.7);
      ctx.closePath();
      ctx.save();
      ctx.globalAlpha *= 0.22;
      ctx.fill();
      ctx.restore();
      ctx.stroke();
      return;
    }

    if (shape === 'wind_streak') {
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 1.6, s * 0.25);
      ctx.quadraticCurveTo(-s * 0.3, -s * 0.4, s * 0.6, 0);
      ctx.quadraticCurveTo(s * 1.2, s * 0.25, s * 1.7, -s * 0.2);
      ctx.stroke();
      return;
    }

    if (shape === 'glyph') {
      ctx.font = `italic 900 ${Math.round(s * 1.9)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyphText || '!', 0, 0);
    }
  }

  private getAssetFrameImage(asset: FieldAsset): HTMLImageElement | null {
    if (asset.kind === 'video_frames' && asset.frames && asset.frames.length > 0) {
      const imgs = this.frameImageCache.get(asset.id);
      if (!imgs || imgs.length === 0) return null;
      const fps = asset.frameFps ?? 15;
      const idx = Math.floor(this.elapsed * fps) % imgs.length;
      return imgs[idx] ?? null;
    }
    return this.imageCache.get(asset.id) ?? null;
  }

  private drawAssetLayer(
    layer: FieldAssetLayer,
    evalState: EvaluatedLayerState,
    pulseScale: number
  ): void {
    if (!this.preset || !layer.assetId) return;
    const asset = this.preset.assets[layer.assetId];
    if (!asset) return;
    const img = this.getAssetFrameImage(asset);
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const { ctx, width, height } = this;
    const cx = width * 0.5 + evalState.x * width * 0.5;
    const cy = height * 0.5 + evalState.y * height * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(evalState.rotationDeg * DEG_TO_RAD);
    ctx.scale(evalState.scaleX * pulseScale, evalState.scaleY * pulseScale);

    const cols = Math.max(1, layer.spriteCols ?? asset.cols ?? 1);
    const rows = Math.max(1, layer.spriteRows ?? asset.rows ?? 1);
    const totalFrames = cols * rows;
    const frameIdx =
      totalFrames > 1
        ? Math.floor(this.elapsed * (layer.spriteFps ?? 12) * (layer.playbackSpeed ?? 1)) % totalFrames
        : 0;
    const col = frameIdx % cols;
    const row = Math.floor(frameIdx / cols);
    const sw = img.naturalWidth / cols;
    const sh = img.naturalHeight / rows;
    const dw = Math.min(width * 0.6, sw);
    const dh = (dw / sw) * sh;

    if (layer.glowBlur && layer.glowBlur > 0) {
      ctx.shadowColor = layer.glowColor || evalState.color;
      ctx.shadowBlur = layer.glowBlur;
    }
    ctx.drawImage(img, col * sw, row * sh, sw, sh, -dw * 0.5, -dh * 0.5, dw, dh);
    ctx.restore();
  }

  private drawMatrixLayer(
    layer: FieldMatrixLayer,
    evalState: EvaluatedLayerState,
    pulseScale: number
  ): void {
    if (!this.preset || !layer.assetId) return;
    const asset = this.preset.assets[layer.assetId];
    if (!asset) return;

    let img: HTMLImageElement | null = null;
    if (asset.kind === 'video_frames' && asset.frames && asset.frames.length > 0) {
      const imgs = this.frameImageCache.get(asset.id);
      if (imgs && imgs.length > 0) {
        const rawIdx = Math.floor(this.elapsed * Math.max(1, layer.fps));
        const idx = layer.loop
          ? rawIdx % imgs.length
          : Math.min(imgs.length - 1, rawIdx);
        img = imgs[idx] ?? null;
      }
    } else {
      img = this.imageCache.get(asset.id) ?? null;
    }

    if (!img || !img.complete || img.naturalWidth === 0) return;

    const cols = clamp(Math.round(layer.cols), 4, 160);
    const rows = clamp(Math.round(layer.rows), 4, 120);
    if (this.sampleCanvas.width !== cols || this.sampleCanvas.height !== rows) {
      this.sampleCanvas.width = cols;
      this.sampleCanvas.height = rows;
    }

    this.sampleCtx.clearRect(0, 0, cols, rows);
    let pixels: Uint8ClampedArray;
    try {
      this.sampleCtx.drawImage(img, 0, 0, cols, rows);
      pixels = this.sampleCtx.getImageData(0, 0, cols, rows).data;
    } catch {
      return;
    }

    const { ctx, width, height } = this;
    const cx = width * 0.5 + evalState.x * width * 0.5;
    const cy = height * 0.5 + evalState.y * height * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(evalState.rotationDeg * DEG_TO_RAD);
    ctx.scale(evalState.scaleX * pulseScale, evalState.scaleY * pulseScale);

    const stageW = width * 0.92;
    const stageH = height * 0.92;
    const cellW = stageW / cols;
    const cellH = stageH / rows;
    const baseRadius = Math.min(cellW, cellH) * 0.45 * layer.dotScale;
    const glyphChars = layer.glyphSet && layer.glyphSet.length > 0 ? layer.glyphSet : '!*+.';

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = (r * cols + c) * 4;
        const pr = pixels[idx];
        const pg = pixels[idx + 1];
        const pb = pixels[idx + 2];
        const pa = pixels[idx + 3];
        if (pa < 16) continue;

        let metric = 0;
        if (layer.sampleMode === 'alpha') {
          metric = pa;
        } else {
          const luma = 0.299 * pr + 0.587 * pg + 0.114 * pb;
          metric = layer.sampleMode === 'luma_invert' ? 255 - luma : luma;
        }
        if (layer.invertBrightness) {
          metric = 255 - metric;
        }

        if (metric < layer.threshold) continue;
        const strength = clamp((metric - layer.threshold) / Math.max(1, 255 - layer.threshold), 0.15, 1);
        const px = -stageW * 0.5 + (c + 0.5) * cellW;
        const py = -stageH * 0.5 + (r + 0.5) * cellH;
        const color =
          layer.colorMode === 'source'
            ? `rgba(${pr},${pg},${pb},${(pa / 255).toFixed(2)})`
            : evalState.color;

        ctx.fillStyle = color;
        ctx.strokeStyle = color;

        if (layer.cellShape === 'square') {
          const s = baseRadius * 1.8 * strength;
          ctx.fillRect(px - s * 0.5, py - s * 0.5, s, s);
        } else if (layer.cellShape === 'dot') {
          ctx.beginPath();
          ctx.arc(px, py, Math.max(0.8, baseRadius * strength), 0, Math.PI * 2);
          ctx.fill();
        } else if (layer.cellShape === 'crosshair') {
          const s = Math.max(1.5, baseRadius * strength);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px - s, py);
          ctx.lineTo(px + s, py);
          ctx.moveTo(px, py - s);
          ctx.lineTo(px, py + s);
          ctx.stroke();
        } else if (layer.cellShape === 'shard') {
          const s = Math.max(1.5, baseRadius * strength);
          ctx.beginPath();
          ctx.moveTo(px, py - s);
          ctx.lineTo(px + s, py);
          ctx.lineTo(px, py + s);
          ctx.lineTo(px - s, py);
          ctx.closePath();
          ctx.fill();
        } else if (layer.cellShape === 'glyph') {
          const ch = glyphChars[Math.min(glyphChars.length - 1, Math.floor((1 - strength) * glyphChars.length))];
          ctx.font = `bold ${Math.max(6, Math.round(baseRadius * 2.1))}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch, px, py);
        }
      }
    }

    ctx.restore();
  }
}
