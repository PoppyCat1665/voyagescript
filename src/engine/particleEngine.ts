import type { ParticleBlendMode, ParticleEmitterConfig, ParticleShape } from '../types/scenario';

export interface PooledParticle {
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
}

export interface ActiveContinuousEmitter {
  key: string;
  config: ParticleEmitterConfig;
  x: number;
  y: number;
  rotation: number;
  scale: number;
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

  constructor(poolSize = 1200) {
    this.poolSize = poolSize;
    this.pool = new Array<PooledParticle>(poolSize);
    for (let i = 0; i < poolSize; i += 1) {
      this.pool[i] = {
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
    scale = 1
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
    nextList: Array<{ key: string; config: ParticleEmitterConfig; x: number; y: number; rotation?: number; scale?: number }>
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
      } else {
        this.continuousEmitters.set(item.key, {
          key: item.key,
          config: item.config,
          x: item.x,
          y: item.y,
          rotation: item.rotation ?? 0,
          scale: item.scale ?? 1,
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

    // Emit from continuous emitters
    for (const em of this.continuousEmitters.values()) {
      if (!em.config.loop || em.config.emissionRate <= 0) continue;
      em.accumulator += em.config.emissionRate * dt;
      let spawned = 0;
      while (em.accumulator >= 1 && spawned < 16) {
        em.accumulator -= 1;
        this.spawnOne(em.config, em.x, em.y, em.rotation, em.scale);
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

      const spin = p.spinStart + (p.spinEnd - p.spinStart) * t;
      p.angle += spin * dt;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    offsetX = 0,
    offsetY = 0,
    motionBlurIntensity = 0
  ): void {
    let lastBlend: ParticleBlendMode | null = null;
    const blurScale = Math.max(0, Math.min(1, motionBlurIntensity / 100));

    for (let i = 0; i < this.poolSize; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;

      const t = p.age / p.lifetime;
      const alpha = p.a1 + (p.a2 - p.a1) * t;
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

      if (p.shape === 'soft_glow') {
        const grad = ctx.createRadialGradient(px, py, 0, px, py, size);
        grad.addColorStop(0, rgba);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},${(alpha * 0.45).toFixed(3)})`);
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
