import type { ParticleBlendMode, ParticleEmitterConfig, ParticleShape, TrailConfig } from '../types/scenario';
import { TrailSystem } from './trailEngine';

export interface PooledParticle {
  id: number;
  active: boolean;
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  speedStart: number;
  speedEnd: number;
  gravityX: number;
  gravityY: number;
  radialAccel: number;
  tangentialAccel: number;
  swayAmplitude: number;
  swayFrequency: number;
  swayPhase: number;
  sizeStart: number;
  sizeEnd: number;
  angle: number;
  spinStart: number;
  spinEnd: number;
  r1: number;
  g1: number;
  b1: number;
  a1: number;
  r2: number;
  g2: number;
  b2: number;
  a2: number;
  shape: ParticleShape;
  blendMode: ParticleBlendMode;
  customSpriteUrl: string;
  trail?: TrailConfig;
  opacityMult: number;
}

export interface ActiveContinuousEmitter {
  key: string;
  config: ParticleEmitterConfig;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  areaWidth?: number;
  areaHeight?: number;
  radius?: number;
  opacity?: number;
  accumulator: number;
}

const DEG_TO_RAD = Math.PI / 180;

export function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    return [r, g, b];
  }
  return [255, 255, 255];
}

export const PARTICLE_PRESETS: ParticleEmitterConfig[] = [
  {
    id: 'preset_torch_fire',
    name: 'Torch Fire',
    loop: true,
    burstCount: 16,
    emissionRate: 28,
    lifetimeMin: 0.45,
    lifetimeMax: 0.9,
    angle: -90,
    spread: 38,
    speedStart: 42,
    speedEnd: 18,
    gravityX: 0,
    gravityY: -36,
    radialAccel: -10,
    tangentialAccel: 0,
    shape: 'soft_glow',
    sizeStart: 14,
    sizeEnd: 3,
    sizeVariance: 4,
    spinStart: 0,
    spinEnd: 45,
    blendMode: 'lighter',
    colorStart: '#fde047',
    alphaStart: 0.95,
    colorEnd: '#dc2626',
    alphaEnd: 0,
  },
  {
    id: 'preset_slash_impact',
    name: 'Slash Impact',
    loop: false,
    burstCount: 22,
    emissionRate: 0,
    lifetimeMin: 0.2,
    lifetimeMax: 0.42,
    angle: 0,
    spread: 360,
    speedStart: 190,
    speedEnd: 20,
    gravityX: 0,
    gravityY: 120,
    radialAccel: -180,
    tangentialAccel: 0,
    shape: 'spark',
    sizeStart: 12,
    sizeEnd: 2,
    sizeVariance: 4,
    spinStart: 0,
    spinEnd: 0,
    blendMode: 'lighter',
    colorStart: '#fef08a',
    alphaStart: 1,
    colorEnd: '#ef4444',
    alphaEnd: 0,
  },
  {
    id: 'preset_healing_sparkles',
    name: 'Healing Sparkles',
    loop: false,
    burstCount: 24,
    emissionRate: 24,
    lifetimeMin: 0.55,
    lifetimeMax: 1.05,
    angle: -90,
    spread: 110,
    speedStart: 58,
    speedEnd: 16,
    gravityX: 0,
    gravityY: -28,
    radialAccel: 8,
    tangentialAccel: 35,
    shape: 'spark',
    sizeStart: 10,
    sizeEnd: 2,
    sizeVariance: 3,
    spinStart: 0,
    spinEnd: 180,
    blendMode: 'lighter',
    colorStart: '#86efac',
    alphaStart: 0.95,
    colorEnd: '#38bdf8',
    alphaEnd: 0,
  },
  {
    id: 'preset_poison_cloud',
    name: 'Poison Cloud',
    loop: true,
    burstCount: 14,
    emissionRate: 14,
    lifetimeMin: 0.9,
    lifetimeMax: 1.6,
    angle: -90,
    spread: 360,
    speedStart: 18,
    speedEnd: 6,
    gravityX: 0,
    gravityY: -10,
    radialAccel: 6,
    tangentialAccel: 14,
    shape: 'smoke_puff',
    sizeStart: 12,
    sizeEnd: 26,
    sizeVariance: 5,
    spinStart: -25,
    spinEnd: 25,
    blendMode: 'source-over',
    colorStart: '#4ade80',
    alphaStart: 0.55,
    colorEnd: '#7e22ce',
    alphaEnd: 0,
  },
  {
    id: 'preset_portal_swirl',
    name: 'Portal Swirl',
    loop: true,
    burstCount: 20,
    emissionRate: 30,
    lifetimeMin: 0.7,
    lifetimeMax: 1.25,
    angle: 0,
    spread: 360,
    speedStart: 52,
    speedEnd: 10,
    gravityX: 0,
    gravityY: 0,
    radialAccel: -55,
    tangentialAccel: 130,
    shape: 'ring',
    sizeStart: 9,
    sizeEnd: 3,
    sizeVariance: 3,
    spinStart: 0,
    spinEnd: 240,
    blendMode: 'lighter',
    colorStart: '#38bdf8',
    alphaStart: 0.9,
    colorEnd: '#a855f7',
    alphaEnd: 0,
  },
];

export const AMBIENT_WEATHER_PRESETS: ParticleEmitterConfig[] = [
  {
    id: 'weather_snow',
    name: 'Snow',
    loop: true,
    burstCount: 24,
    emissionRate: 28,
    lifetimeMin: 4.5,
    lifetimeMax: 7.5,
    angle: 96,
    spread: 18,
    speedStart: 42,
    speedEnd: 34,
    gravityX: 6,
    gravityY: 12,
    radialAccel: 0,
    tangentialAccel: 0,
    swayAmplitude: 28,
    swayFrequency: 0.55,
    shape: 'snowflake',
    sizeStart: 6,
    sizeEnd: 3.5,
    sizeVariance: 2.5,
    spinStart: -35,
    spinEnd: 35,
    blendMode: 'source-over',
    colorStart: '#f8fafc',
    alphaStart: 0.88,
    colorEnd: '#bae6fd',
    alphaEnd: 0,
  },
  {
    id: 'weather_leaves',
    name: 'Falling Leaves',
    loop: true,
    burstCount: 16,
    emissionRate: 12,
    lifetimeMin: 4.2,
    lifetimeMax: 7.2,
    angle: 68,
    spread: 28,
    speedStart: 46,
    speedEnd: 30,
    gravityX: 12,
    gravityY: 10,
    radialAccel: 0,
    tangentialAccel: 0,
    swayAmplitude: 42,
    swayFrequency: 0.72,
    shape: 'leaf',
    sizeStart: 9,
    sizeEnd: 7,
    sizeVariance: 2.5,
    spinStart: -90,
    spinEnd: 110,
    blendMode: 'source-over',
    colorStart: '#fb923c',
    alphaStart: 0.92,
    colorEnd: '#b45309',
    alphaEnd: 0,
  },
  {
    id: 'weather_wind',
    name: 'Wind Streaks',
    loop: true,
    burstCount: 14,
    emissionRate: 18,
    lifetimeMin: 0.9,
    lifetimeMax: 1.8,
    angle: 14,
    spread: 10,
    speedStart: 220,
    speedEnd: 180,
    gravityX: 0,
    gravityY: 0,
    radialAccel: 0,
    tangentialAccel: 0,
    swayAmplitude: 16,
    swayFrequency: 1.1,
    shape: 'streak',
    sizeStart: 22,
    sizeEnd: 10,
    sizeVariance: 6,
    spinStart: 0,
    spinEnd: 0,
    blendMode: 'lighter',
    colorStart: '#e0f2fe',
    alphaStart: 0.45,
    colorEnd: '#7dd3fc',
    alphaEnd: 0,
  },
  {
    id: 'weather_rain',
    name: 'Rain',
    loop: true,
    burstCount: 40,
    emissionRate: 75,
    lifetimeMin: 0.55,
    lifetimeMax: 1.0,
    angle: 102,
    spread: 4,
    speedStart: 390,
    speedEnd: 390,
    gravityX: 0,
    gravityY: 80,
    radialAccel: 0,
    tangentialAccel: 0,
    swayAmplitude: 0,
    swayFrequency: 0,
    shape: 'streak',
    sizeStart: 18,
    sizeEnd: 12,
    sizeVariance: 4,
    spinStart: 0,
    spinEnd: 0,
    blendMode: 'lighter',
    colorStart: '#bae6fd',
    alphaStart: 0.62,
    colorEnd: '#38bdf8',
    alphaEnd: 0,
  },
  {
    id: 'weather_embers',
    name: 'Embers / Fireflies',
    loop: true,
    burstCount: 20,
    emissionRate: 16,
    lifetimeMin: 2.5,
    lifetimeMax: 4.8,
    angle: -82,
    spread: 48,
    speedStart: 34,
    speedEnd: 18,
    gravityX: 0,
    gravityY: -18,
    radialAccel: 0,
    tangentialAccel: 0,
    swayAmplitude: 24,
    swayFrequency: 0.85,
    shape: 'dust_mote',
    sizeStart: 7,
    sizeEnd: 2.5,
    sizeVariance: 2,
    spinStart: 0,
    spinEnd: 0,
    blendMode: 'lighter',
    colorStart: '#fef08a',
    alphaStart: 0.9,
    colorEnd: '#f97316',
    alphaEnd: 0,
  },
  {
    id: 'weather_fog',
    name: 'Fog / Dust Motes',
    loop: true,
    burstCount: 16,
    emissionRate: 12,
    lifetimeMin: 5.0,
    lifetimeMax: 8.5,
    angle: 0,
    spread: 360,
    speedStart: 14,
    speedEnd: 8,
    gravityX: 4,
    gravityY: -2,
    radialAccel: 0,
    tangentialAccel: 0,
    swayAmplitude: 14,
    swayFrequency: 0.35,
    shape: 'smoke_puff',
    sizeStart: 28,
    sizeEnd: 46,
    sizeVariance: 10,
    spinStart: -8,
    spinEnd: 8,
    blendMode: 'source-over',
    colorStart: '#cbd5e1',
    alphaStart: 0.16,
    colorEnd: '#94a3b8',
    alphaEnd: 0,
  },
];

export function createDefaultEmitter(id = `emit_${Date.now().toString(36)}`, name = 'New Emitter'): ParticleEmitterConfig {
  return {
    ...PARTICLE_PRESETS[0],
    id,
    name,
  };
}

export class ParticleSystem {
  private readonly pool: PooledParticle[];
  private readonly poolSize: number;
  private cursor = 0;
  private continuousEmitters = new Map<string, ActiveContinuousEmitter>();
  private spriteCache = new Map<string, HTMLImageElement>();
  private particleTrails = new TrailSystem(120);

  constructor(poolSize = 1200) {
    this.poolSize = poolSize;
    this.pool = new Array<PooledParticle>(poolSize);
    for (let i = 0; i < poolSize; i += 1) {
      this.pool[i] = {
        id: i,
        active: false,
        x: 0,
        y: 0,
        originX: 0,
        originY: 0,
        vx: 0,
        vy: 0,
        age: 0,
        lifetime: 1,
        speedStart: 0,
        speedEnd: 0,
        gravityX: 0,
        gravityY: 0,
        radialAccel: 0,
        tangentialAccel: 0,
        swayAmplitude: 0,
        swayFrequency: 0,
        swayPhase: 0,
        sizeStart: 8,
        sizeEnd: 2,
        angle: 0,
        spinStart: 0,
        spinEnd: 0,
        r1: 255,
        g1: 255,
        b1: 255,
        a1: 1,
        r2: 255,
        g2: 255,
        b2: 255,
        a2: 0,
        shape: 'soft_glow',
        blendMode: 'lighter',
        customSpriteUrl: '',
        opacityMult: 1,
      };
    }
  }

  private allocateSlot(): PooledParticle {
    for (let i = 0; i < this.poolSize; i += 1) {
      const idx = (this.cursor + i) % this.poolSize;
      if (!this.pool[idx].active) {
        this.cursor = (idx + 1) % this.poolSize;
        return this.pool[idx];
      }
    }
    const fallback = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.poolSize;
    return fallback;
  }

  private spawnOne(
    cfg: ParticleEmitterConfig,
    x: number,
    y: number,
    rotationDeg = 0,
    scale = 1,
    opacityMult = 1
  ): void {
    const finite = (v: unknown, fb: number): number =>
      typeof v === 'number' && Number.isFinite(v) ? v : fb;
    const safeScale = finite(scale, 1);
    const p = this.allocateSlot();
    const minLife = Math.max(0.05, finite(cfg.lifetimeMin, 0.4));
    const maxLife = Math.max(minLife, finite(cfg.lifetimeMax, minLife));
    const life = minLife + Math.random() * (maxLife - minLife);

    const spread = finite(cfg.spread, 360);
    const halfSpread = spread * 0.5;
    const emitAngleDeg = finite(cfg.angle, 0) + finite(rotationDeg, 0) + (Math.random() * 2 - 1) * halfSpread;
    const emitRad = emitAngleDeg * DEG_TO_RAD;
    const speedStart = finite(cfg.speedStart, 0) * safeScale;
    const speedEnd = finite(cfg.speedEnd, speedStart) * safeScale;

    const variance = (Math.random() * 2 - 1) * finite(cfg.sizeVariance, 0);
    const [r1, g1, b1] = parseHexColor(cfg.colorStart);
    const [r2, g2, b2] = parseHexColor(cfg.colorEnd);

    p.active = true;
    p.x = finite(x, 0);
    p.y = finite(y, 0);
    p.originX = p.x;
    p.originY = p.y;
    p.vx = Math.cos(emitRad) * speedStart;
    p.vy = Math.sin(emitRad) * speedStart;
    p.age = 0;
    p.lifetime = life;
    p.speedStart = speedStart;
    p.speedEnd = speedEnd;
    p.gravityX = finite(cfg.gravityX, 0) * safeScale;
    p.gravityY = finite(cfg.gravityY, 0) * safeScale;
    p.radialAccel = finite(cfg.radialAccel, 0) * safeScale;
    p.tangentialAccel = finite(cfg.tangentialAccel, 0) * safeScale;
    p.swayAmplitude = finite(cfg.swayAmplitude, 0) * safeScale;
    p.swayFrequency = finite(cfg.swayFrequency, 0);
    p.swayPhase = Math.random() * Math.PI * 2;
    p.sizeStart = Math.max(1, (finite(cfg.sizeStart, 6) + variance) * safeScale);
    p.sizeEnd = Math.max(0, (finite(cfg.sizeEnd, 1) + variance * 0.5) * safeScale);
    p.angle = emitRad;
    p.spinStart = finite(cfg.spinStart, 0) * DEG_TO_RAD;
    p.spinEnd = finite(cfg.spinEnd, 0) * DEG_TO_RAD;
    p.r1 = r1;
    p.g1 = g1;
    p.b1 = b1;
    p.a1 = Math.max(0, Math.min(1, finite(cfg.alphaStart, 1)));
    p.r2 = r2;
    p.g2 = g2;
    p.b2 = b2;
    p.a2 = Math.max(0, Math.min(1, finite(cfg.alphaEnd, 0)));
    p.shape = cfg.shape;
    p.blendMode = cfg.blendMode;
    p.customSpriteUrl = cfg.customSpriteUrl ?? '';
    p.trail = cfg.trail?.enabled ? cfg.trail : undefined;
    p.opacityMult = Math.max(0, Math.min(1, opacityMult));
    this.particleTrails.removeTrack(`pt_${p.id}`);

    if (p.shape === 'custom_sprite' && p.customSpriteUrl && !this.spriteCache.has(p.customSpriteUrl)) {
      const img = new Image();
      img.src = p.customSpriteUrl;
      this.spriteCache.set(p.customSpriteUrl, img);
    }
  }

  public spawnBurst(
    cfg: ParticleEmitterConfig,
    x: number,
    y: number,
    rotationDeg = 0,
    scale = 1
  ): void {
    const count = Math.max(1, Math.min(200, Math.round(cfg.burstCount)));
    for (let i = 0; i < count; i += 1) {
      this.spawnOne(cfg, x, y, rotationDeg, scale);
    }
  }

  public syncContinuousEmitters(
    nextList: Array<{
      key: string;
      config: ParticleEmitterConfig;
      x: number;
      y: number;
      rotation?: number;
      scale?: number;
      areaWidth?: number;
      areaHeight?: number;
      radius?: number;
      opacity?: number;
    }>
  ): void {
    const nextKeys = new Set<string>();
    for (const item of nextList) {
      nextKeys.add(item.key);
      const existing = this.continuousEmitters.get(item.key);
      if (existing) {
        existing.config = item.config;
        existing.x = item.x;
        existing.y = item.y;
        existing.rotation = item.rotation ?? 0;
        existing.scale = item.scale ?? 1;
        existing.areaWidth = item.areaWidth;
        existing.areaHeight = item.areaHeight;
        existing.radius = item.radius;
        existing.opacity = item.opacity;
      } else {
        this.continuousEmitters.set(item.key, {
          key: item.key,
          config: item.config,
          x: item.x,
          y: item.y,
          rotation: item.rotation ?? 0,
          scale: item.scale ?? 1,
          areaWidth: item.areaWidth,
          areaHeight: item.areaHeight,
          radius: item.radius,
          opacity: item.opacity,
          accumulator: 0,
        });
      }
    }
    for (const key of this.continuousEmitters.keys()) {
      if (!nextKeys.has(key)) {
        this.continuousEmitters.delete(key);
      }
    }
  }

  public clearAll(): void {
    this.continuousEmitters.clear();
    this.particleTrails.clearAll();
    for (let i = 0; i < this.poolSize; i += 1) {
      this.pool[i].active = false;
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.poolSize; i += 1) {
      if (this.pool[i].active) count += 1;
    }
    return count;
  }

  public update(dtSeconds: number): void {
    const dt = Math.min(0.05, Math.max(0, dtSeconds));
    if (dt <= 0) return;

    // Emit from continuous emitters (point or area)
    for (const em of this.continuousEmitters.values()) {
      if (!em.config.loop || em.config.emissionRate <= 0) continue;
      em.accumulator += em.config.emissionRate * dt;
      let spawned = 0;
      while (em.accumulator >= 1 && spawned < 18) {
        em.accumulator -= 1;
        let sx = em.x;
        let sy = em.y;
        if (em.radius && em.radius > 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * em.radius;
          sx += Math.cos(ang) * r;
          sy += Math.sin(ang) * r;
        } else if ((em.areaWidth && em.areaWidth > 0) || (em.areaHeight && em.areaHeight > 0)) {
          const w = em.areaWidth ?? 0;
          const h = em.areaHeight ?? 0;
          sx += (Math.random() - 0.5) * w;
          sy += (Math.random() - 0.5) * h;
        }
        this.spawnOne(em.config, sx, sy, em.rotation, em.scale, em.opacity ?? 1);
        spawned += 1;
      }
      if (em.accumulator > 4) em.accumulator = 0;
    }

    // Integrate active particles
    for (let i = 0; i < this.poolSize; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.lifetime) {
        p.active = false;
        this.particleTrails.removeTrack(`pt_${p.id}`);
        continue;
      }

      const t = p.age / p.lifetime;

      // Radial & tangential acceleration relative to emitter origin
      if (p.radialAccel !== 0 || p.tangentialAccel !== 0) {
        const dx = p.x - p.originX;
        const dy = p.y - p.originY;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001) {
          const rx = dx / dist;
          const ry = dy / dist;
          const tx = -ry;
          const ty = rx;
          p.vx += (rx * p.radialAccel + tx * p.tangentialAccel) * dt;
          p.vy += (ry * p.radialAccel + ty * p.tangentialAccel) * dt;
        }
      }

      p.vx += p.gravityX * dt;
      p.vy += p.gravityY * dt;

      // Apply speedStart -> speedEnd scaling gently if gravity/radial are zero or blend
      if (p.speedStart !== p.speedEnd) {
        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd > 0.001) {
          const targetSpd = p.speedStart + (p.speedEnd - p.speedStart) * t;
          const blended = curSpd + (targetSpd - curSpd) * Math.min(1, dt * 6);
          const factor = blended / curSpd;
          p.vx *= factor;
          p.vy *= factor;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.swayAmplitude !== 0 && p.swayFrequency > 0) {
        const swayOffset = Math.sin(p.age * p.swayFrequency * Math.PI * 2 + p.swayPhase) * p.swayAmplitude;
        const speedLen = Math.hypot(p.vx, p.vy) || 1;
        const perpX = -p.vy / speedLen;
        const perpY = p.vx / speedLen;
        p.x += perpX * swayOffset * dt;
        p.y += perpY * swayOffset * dt;
      }

      const spin = p.spinStart + (p.spinEnd - p.spinStart) * t;
      p.angle += spin * dt;

      if (p.trail && p.trail.enabled) {
        const size = Math.max(1, p.sizeStart + (p.sizeEnd - p.sizeStart) * t);
        const r = Math.round(p.r1 + (p.r2 - p.r1) * t);
        const g = Math.round(p.g1 + (p.g2 - p.g1) * t);
        const b = Math.round(p.b1 + (p.b2 - p.b1) * t);
        this.particleTrails.sample(`pt_${p.id}`, p.x, p.y, p.trail, dt, {
          angle: p.angle,
          radius: size * 0.7,
          spriteUrl: p.customSpriteUrl || undefined,
          baseColor: `rgb(${r},${g},${b})`,
        });
      }
    }

    this.particleTrails.update(dt);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    offsetX = 0,
    offsetY = 0,
    motionBlurIntensity = 0
  ): void {
    this.particleTrails.render(ctx, offsetX, offsetY);

    let lastBlend: ParticleBlendMode | null = null;
    const blurScale = Math.max(0, Math.min(1, motionBlurIntensity / 100));

    for (let i = 0; i < this.poolSize; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;

      const t = p.age / p.lifetime;
      const alpha = (p.a1 + (p.a2 - p.a1) * t) * p.opacityMult;
      if (alpha <= 0.01) continue;

      const size = Math.max(0.5, p.sizeStart + (p.sizeEnd - p.sizeStart) * t);
      const r = Math.round(p.r1 + (p.r2 - p.r1) * t);
      const g = Math.round(p.g1 + (p.g2 - p.g1) * t);
      const b = Math.round(p.b1 + (p.b2 - p.b1) * t);

      if (lastBlend !== p.blendMode) {
        ctx.globalCompositeOperation = p.blendMode;
        lastBlend = p.blendMode;
      }

      const px = p.x + offsetX;
      const py = p.y + offsetY;
      const rgba = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;

      if (blurScale > 0) {
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 12) {
          const trailLen = Math.min(28, speed * 0.032 * blurScale);
          if (trailLen >= 1.2) {
            const tx = px - (p.vx / speed) * trailLen;
            const ty = py - (p.vy / speed) * trailLen;
            const streakGrad = ctx.createLinearGradient(px, py, tx, ty);
            streakGrad.addColorStop(0, `rgba(${r},${g},${b},${(alpha * 0.55).toFixed(3)})`);
            streakGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
            ctx.strokeStyle = streakGrad;
            ctx.lineWidth = Math.max(1, size * 0.9);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
        }
      }

      if (p.shape === 'soft_glow' || p.shape === 'dust_mote') {
        const grad = ctx.createRadialGradient(px, py, 0, px, py, size);
        grad.addColorStop(0, rgba);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},${(alpha * (p.shape === 'dust_mote' ? 0.55 : 0.45)).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.fillStyle = rgba;
        ctx.beginPath();
        ctx.moveTo(size * 1.6, 0);
        ctx.lineTo(0, size * 0.36);
        ctx.lineTo(-size * 1.2, 0);
        ctx.lineTo(0, -size * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'leaf') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.fillStyle = rgba;
        ctx.beginPath();
        ctx.moveTo(-size * 1.25, 0);
        ctx.quadraticCurveTo(0, -size * 0.8, size * 1.25, 0);
        ctx.quadraticCurveTo(0, size * 0.8, -size * 1.25, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(${Math.max(0, r - 40)},${Math.max(0, g - 40)},${Math.max(0, b - 40)},${(alpha * 0.55).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, size * 0.1);
        ctx.beginPath();
        ctx.moveTo(-size * 0.95, 0);
        ctx.lineTo(size * 0.95, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.shape === 'snowflake') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.strokeStyle = rgba;
        ctx.lineWidth = Math.max(0.9, size * 0.22);
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k += 1) {
          const ang = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(ang) * size, -Math.sin(ang) * size);
          ctx.lineTo(Math.cos(ang) * size, Math.sin(ang) * size);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.shape === 'streak') {
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const dx = (p.vx / speed) * size * 1.9;
        const dy = (p.vy / speed) * size * 1.9;
        const grad = ctx.createLinearGradient(px, py, px - dx, py - dy);
        grad.addColorStop(0, rgba);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1, size * 0.13);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - dx, py - dy);
        ctx.stroke();
      } else if (p.shape === 'square') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.fillStyle = rgba;
        ctx.fillRect(-size * 0.5, -size * 0.5, size, size);
        ctx.restore();
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = rgba;
        ctx.lineWidth = Math.max(1.2, size * 0.22);
        ctx.beginPath();
        ctx.arc(px, py, size * 0.8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'smoke_puff') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);
        ctx.fillStyle = `rgba(${r},${g},${b},${(alpha * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2);
        ctx.arc(size * 0.35, -size * 0.15, size * 0.48, 0, Math.PI * 2);
        ctx.arc(-size * 0.32, size * 0.18, size * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'custom_sprite') {
        const img = p.customSpriteUrl ? this.spriteCache.get(p.customSpriteUrl) : undefined;
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(px, py);
          ctx.rotate(p.angle);
          ctx.drawImage(img, -size * 0.75, -size * 0.75, size * 1.5, size * 1.5);
          ctx.restore();
        } else {
          ctx.fillStyle = rgba;
          ctx.beginPath();
          ctx.arc(px, py, size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.globalCompositeOperation = 'source-over';
  }
}
