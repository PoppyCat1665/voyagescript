import React, { useEffect, useRef } from 'react';
import type { MapAmbientParticleLayer, MapParticleDepth, ParticleEmitterConfig } from '../types/scenario';
import { ParticleSystem } from '../engine/particleEngine';

export interface AmbientParticleCanvasProps {
  layers: MapAmbientParticleLayer[];
  globalParticles?: Record<string, ParticleEmitterConfig>;
  depthFilter?: MapParticleDepth;
  width: number;
  height: number;
  tilePx: number;
  style?: React.CSSProperties;
}

/**
 * Purely decorative pointer-events-none canvas that renders per-map ambient
 * weather layers (snow, leaves, wind, rain, embers, fog) for both MapEditor
 * preview and PlayAdventure overworld.
 */
export const AmbientParticleCanvas: React.FC<AmbientParticleCanvasProps> = React.memo(
  ({ layers, globalParticles = {}, depthFilter, width, height, tilePx, style }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const sysRef = useRef<ParticleSystem | null>(null);
    if (!sysRef.current) {
      sysRef.current = new ParticleSystem(750);
    }

    const propsRef = useRef({ layers, globalParticles, width, height, tilePx, depthFilter });
    useEffect(() => {
      propsRef.current = { layers, globalParticles, width, height, tilePx, depthFilter };
    }, [layers, globalParticles, width, height, tilePx, depthFilter]);

    const hasActiveLayers = layers.some(
      (l) => l.enabled && (!depthFilter || l.depth === depthFilter)
    );

    useEffect(() => {
      if (!hasActiveLayers) {
        sysRef.current?.clearAll();
        return;
      }
      const sys = sysRef.current!;
      let raf = 0;
      let last = performance.now();

      const tick = (now: number) => {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;

        const { layers: curLayers, globalParticles: curGlobal, width: w, height: h, tilePx: tp, depthFilter: df } = propsRef.current;
        const emitters: Array<{
          key: string;
          config: ParticleEmitterConfig;
          x: number;
          y: number;
          areaWidth?: number;
          areaHeight?: number;
          radius?: number;
          opacity?: number;
        }> = [];

        for (const layer of curLayers) {
          if (!layer.enabled) continue;
          if (df && layer.depth !== df) continue;
          const cfg = layer.config ?? (layer.emitterId ? curGlobal[layer.emitterId] : undefined);
          if (!cfg) continue;

          if (layer.spaceMode === 'screen') {
            emitters.push({
              key: `amb_${layer.id}`,
              config: cfg,
              x: w * 0.5,
              y: h * 0.5,
              areaWidth: w * 1.12,
              areaHeight: h * 1.12,
              opacity: layer.opacity,
            });
          } else {
            const ax = (layer.anchorX ?? 0) * tp + tp * 0.5;
            const ay = (layer.anchorY ?? 0) * tp + tp * 0.5;
            const rad = (layer.radius ?? 0) * tp;
            const aw = (layer.areaWidth ?? 0) * tp;
            const ah = (layer.areaHeight ?? 0) * tp;
            emitters.push({
              key: `amb_${layer.id}`,
              config: cfg,
              x: ax,
              y: ay,
              areaWidth: rad > 0 ? undefined : aw,
              areaHeight: rad > 0 ? undefined : ah,
              radius: rad > 0 ? rad : undefined,
              opacity: layer.opacity,
            });
          }
        }

        sys.syncContinuousEmitters(emitters);
        sys.update(dt);

        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            sys.render(ctx, 0, 0, 0);
          }
        }

        raf = requestAnimationFrame(tick);
      };

      raf = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(raf);
      };
    }, [hasActiveLayers]);

    if (!hasActiveLayers || width <= 0 || height <= 0) return null;

    return (
      <canvas
        ref={canvasRef}
        width={Math.max(1, Math.round(width))}
        height={Math.max(1, Math.round(height))}
        aria-hidden="true"
        data-ambient-particle-canvas={depthFilter ?? 'all'}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height,
          pointerEvents: 'none',
          zIndex: depthFilter === 'below_entities' ? 4 : 19,
          ...style,
        }}
      />
    );
  }
);

AmbientParticleCanvas.displayName = 'AmbientParticleCanvas';
