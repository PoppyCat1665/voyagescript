import React, { useEffect, useMemo, useRef } from 'react';
import type { ResolvedFieldResonancePreset, VsfFieldPreset } from '../types/scenario';
import { FieldRenderer, resolveVsfPreset } from '../engine/fieldRenderer';

export interface FieldCanvasProps {
  preset?: ResolvedFieldResonancePreset | null;
  vsfPreset?: VsfFieldPreset | null;
  fieldPresets?: Record<string, VsfFieldPreset>;
  seed?: string;
  playing?: boolean;
  currentTime?: number;
  onTimeUpdate?: (time: number) => void;
  showCylinderGuide?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const FieldCanvas: React.FC<FieldCanvasProps> = React.memo(
  ({
    preset = 'legacy',
    vsfPreset = null,
    fieldPresets,
    seed = 'combat',
    playing = true,
    currentTime,
    onTimeUpdate,
    showCylinderGuide = false,
    className,
    style,
  }) => {
    const resolvedVsf = useMemo(() => {
      if (vsfPreset) return vsfPreset;
      if (!preset || preset === 'legacy') return null;
      return resolveVsfPreset(preset, fieldPresets, seed);
    }, [vsfPreset, preset, fieldPresets, seed]);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const rendererRef = useRef<FieldRenderer | null>(null);
    const onTimeUpdateRef = useRef(onTimeUpdate);
    useEffect(() => {
      onTimeUpdateRef.current = onTimeUpdate;
    }, [onTimeUpdate]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || !resolvedVsf) return;

      const renderer = new FieldRenderer(canvas, (t) => {
        onTimeUpdateRef.current?.(t);
      });
      rendererRef.current = renderer;

      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        renderer.resize(rect.width, rect.height);
      } else {
        renderer.resize(canvas.clientWidth || 640, canvas.clientHeight || 360);
      }

      renderer.setPreset(resolvedVsf);
      renderer.setPlaying(playing);
      renderer.setShowCylinderGuide(showCylinderGuide);
      if (currentTime !== undefined) {
        renderer.setTime(currentTime);
      }
      renderer.start();

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const { width, height } = entry.contentRect;
            if (width > 0 && height > 0) {
              renderer.resize(width, height);
            }
          }
        });
        ro.observe(canvas);
      }

      return () => {
        ro?.disconnect();
        renderer.destroy();
        rendererRef.current = null;
      };
      // Recreate only when canvas mount state flips between null and active
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [Boolean(resolvedVsf)]);

    useEffect(() => {
      rendererRef.current?.setPreset(resolvedVsf);
    }, [resolvedVsf]);

    useEffect(() => {
      rendererRef.current?.setPlaying(playing);
    }, [playing]);

    useEffect(() => {
      rendererRef.current?.setShowCylinderGuide(showCylinderGuide);
    }, [showCylinderGuide]);

    useEffect(() => {
      if (!playing && currentTime !== undefined) {
        rendererRef.current?.setTime(currentTime);
      }
    }, [playing, currentTime]);

    if (!resolvedVsf) return null;

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={className}
        data-field-canvas="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          display: 'block',
          ...style,
        }}
      />
    );
  }
);

FieldCanvas.displayName = 'FieldCanvas';
