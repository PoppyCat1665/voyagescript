import React, { useEffect, useRef, useState } from 'react';

export interface FloatingJoystickVector {
  x: number;
  y: number;
  magnitude: number;
}

export interface FloatingJoystickComputed extends FloatingJoystickVector {
  knobX: number;
  knobY: number;
  atLimit: boolean;
}

export const DEFAULT_JOYSTICK_MAX_RADIUS = 55;
export const DEFAULT_JOYSTICK_DEADZONE_RATIO = 0.1;
export const DEFAULT_JOYSTICK_BOUNDARY_RATIO = 0.95;

export function computeFloatingJoystickState(
  dx: number,
  dy: number,
  maxRadius = DEFAULT_JOYSTICK_MAX_RADIUS,
  deadzoneRatio = DEFAULT_JOYSTICK_DEADZONE_RATIO,
  boundaryRatio = DEFAULT_JOYSTICK_BOUNDARY_RATIO,
): FloatingJoystickComputed {
  const safeMax = Math.max(1, maxRadius);
  const rawDist = Math.hypot(dx, dy);
  if (rawDist === 0) {
    return { x: 0, y: 0, magnitude: 0, knobX: 0, knobY: 0, atLimit: false };
  }

  const clampedDist = Math.min(rawDist, safeMax);
  const dirX = dx / rawDist;
  const dirY = dy / rawDist;
  const knobX = dirX * clampedDist;
  const knobY = dirY * clampedDist;
  const atLimit = rawDist >= safeMax * boundaryRatio;

  const deadzone = safeMax * deadzoneRatio;
  if (rawDist <= deadzone) {
    return { x: 0, y: 0, magnitude: 0, knobX, knobY, atLimit: false };
  }

  const effectiveSpan = Math.max(1, safeMax - deadzone);
  const magnitude = Math.min(1, Math.max(0, (rawDist - deadzone) / effectiveSpan));
  return {
    x: dirX * magnitude,
    y: dirY * magnitude,
    magnitude,
    knobX,
    knobY,
    atLimit,
  };
}

export interface FloatingJoystickProps {
  enabled: boolean;
  disabled?: boolean;
  zIndex?: number;
  maxRadius?: number;
  onVectorChange: (vec: FloatingJoystickVector) => void;
}

const JOYSTICK_USED_KEY = 'vs_joystick_used_v1';

export const FloatingJoystick: React.FC<FloatingJoystickProps> = ({
  enabled,
  disabled = false,
  zIndex = 17,
  maxRadius = DEFAULT_JOYSTICK_MAX_RADIUS,
  onVectorChange,
}) => {
  const [hasUsedJoystick, setHasUsedJoystick] = useState(() => {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(JOYSTICK_USED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [hintMounted, setHintMounted] = useState(() => {
    try {
      return !(typeof sessionStorage !== 'undefined' && sessionStorage.getItem(JOYSTICK_USED_KEY) === '1');
    } catch {
      return true;
    }
  });

  const [active, setActive] = useState(false);
  const [ringMounted, setRingMounted] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [atLimit, setAtLimit] = useState(false);

  const activePointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const originClientRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const knobElRef = useRef<HTMLDivElement | null>(null);
  const atLimitRef = useRef(false);
  const fadeOutTimerRef = useRef<number | null>(null);
  const hintUnmountTimerRef = useRef<number | null>(null);
  const onVectorChangeRef = useRef(onVectorChange);
  onVectorChangeRef.current = onVectorChange;

  // Drive the knob with a direct transform so rapid pointer moves never wait
  // on (or force) a React render/layout pass.
  const setKnobVisual = (x: number, y: number) => {
    const el = knobElRef.current;
    if (el) el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const resetActiveDrag = (pointerId?: number) => {
    if (
      pointerId !== undefined &&
      activePointerIdRef.current !== null &&
      activePointerIdRef.current !== pointerId
    ) {
      return;
    }
    if (activePointerIdRef.current === null && pointerId !== undefined) return;
    activePointerIdRef.current = null;
    setActive(false);
    setKnobVisual(0, 0);
    atLimitRef.current = false;
    setAtLimit(false);
    onVectorChangeRef.current({ x: 0, y: 0, magnitude: 0 });
    if (fadeOutTimerRef.current !== null) window.clearTimeout(fadeOutTimerRef.current);
    fadeOutTimerRef.current = window.setTimeout(() => {
      setRingMounted(false);
    }, 150);
  };

  useEffect(() => {
    return () => {
      if (fadeOutTimerRef.current !== null) window.clearTimeout(fadeOutTimerRef.current);
      if (hintUnmountTimerRef.current !== null) window.clearTimeout(hintUnmountTimerRef.current);
      if (activePointerIdRef.current !== null) {
        activePointerIdRef.current = null;
        onVectorChangeRef.current({ x: 0, y: 0, magnitude: 0 });
      }
    };
  }, []);

  // Release stuck drag on window blur, visibility change, resize/orientation change, or stray window pointerup/cancel
  useEffect(() => {
    const handleCancelAll = () => {
      if (activePointerIdRef.current !== null) {
        resetActiveDrag();
      }
    };
    const handleVisibility = () => {
      if (document.hidden && activePointerIdRef.current !== null) {
        resetActiveDrag();
      }
    };
    const handlePointerEnd = (e: PointerEvent) => {
      if (activePointerIdRef.current === e.pointerId) {
        resetActiveDrag(e.pointerId);
      }
    };
    window.addEventListener('blur', handleCancelAll);
    window.addEventListener('resize', handleCancelAll);
    window.addEventListener('orientationchange', handleCancelAll);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleCancelAll);
      window.removeEventListener('resize', handleCancelAll);
      window.removeEventListener('orientationchange', handleCancelAll);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Reset if joystick becomes disabled (e.g., modal/combat opens mid-drag)
  useEffect(() => {
    if (!disabled && enabled) return;
    if (activePointerIdRef.current !== null || active) {
      activePointerIdRef.current = null;
      setActive(false);
      setKnobVisual(0, 0);
      atLimitRef.current = false;
      setAtLimit(false);
      onVectorChangeRef.current({ x: 0, y: 0, magnitude: 0 });
      if (fadeOutTimerRef.current !== null) window.clearTimeout(fadeOutTimerRef.current);
      fadeOutTimerRef.current = window.setTimeout(() => {
        setRingMounted(false);
      }, 150);
    }
  }, [disabled, enabled, active]);

  if (!enabled) return null;

  const ringSize = maxRadius * 2;
  const knobSize = Math.round(maxRadius * 0.72);

  const releasePointer = (pointerId: number) => {
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== pointerId) return;
    activePointerIdRef.current = null;
    setActive(false);
    setKnobVisual(0, 0);
    atLimitRef.current = false;
    setAtLimit(false);
    onVectorChangeRef.current({ x: 0, y: 0, magnitude: 0 });
    if (fadeOutTimerRef.current !== null) window.clearTimeout(fadeOutTimerRef.current);
    fadeOutTimerRef.current = window.setTimeout(() => {
      setRingMounted(false);
    }, 150);
  };

  return (
    <>
      <style>{`
        @keyframes vs-joystick-ghost-pulse {
          0%, 100% { transform: scale(0.96); opacity: 0.42; }
          50% { transform: scale(1.04); opacity: 0.56; }
        }
      `}</style>
      <div
        data-testid="floating-joystick-zone"
        onPointerDown={(e) => {
          if (disabled) return;
          if (activePointerIdRef.current !== null) return;
          e.preventDefault();
          e.stopPropagation();

          const rect = e.currentTarget.getBoundingClientRect();
          const rawLocalX = e.clientX - rect.left;
          const rawLocalY = e.clientY - rect.top;
          const clampedX = Math.max(maxRadius, Math.min(Math.max(maxRadius, rect.width - maxRadius), rawLocalX));
          const clampedY = Math.max(maxRadius, Math.min(Math.max(maxRadius, rect.height - maxRadius), rawLocalY));
          const localX = rect.width > 0 ? clampedX : rawLocalX;
          const localY = rect.height > 0 ? clampedY : rawLocalY;

          activePointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Pointer capture may fail in synthetic test environments
          }

          if (!hasUsedJoystick) {
            setHasUsedJoystick(true);
            try {
              if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(JOYSTICK_USED_KEY, '1');
            } catch {
              // ignore storage errors
            }
            if (hintUnmountTimerRef.current !== null) window.clearTimeout(hintUnmountTimerRef.current);
            hintUnmountTimerRef.current = window.setTimeout(() => {
              setHintMounted(false);
            }, 250);
          }

          if (fadeOutTimerRef.current !== null) {
            window.clearTimeout(fadeOutTimerRef.current);
            fadeOutTimerRef.current = null;
          }

          const nextOrigin = { x: localX, y: localY };
          originRef.current = nextOrigin;
          originClientRef.current = rect.width > 0
            ? { x: rect.left + localX, y: rect.top + localY }
            : { x: e.clientX, y: e.clientY };
          setOrigin(nextOrigin);
          setKnobVisual(0, 0);
          atLimitRef.current = false;
          setAtLimit(false);
          setRingMounted(true);
          setActive(true);
          onVectorChangeRef.current({ x: 0, y: 0, magnitude: 0 });
        }}
        onPointerMove={(e) => {
          if (disabled) return;
          if (activePointerIdRef.current !== e.pointerId) return;
          if (e.buttons === 0 && e.pointerType === 'mouse') {
            releasePointer(e.pointerId);
            return;
          }

          // Use cached client-space origin instead of calling
          // getBoundingClientRect() on every move (forces layout of the map).
          const dx = e.clientX - originClientRef.current.x;
          const dy = e.clientY - originClientRef.current.y;

          const computed = computeFloatingJoystickState(dx, dy, maxRadius);
          setKnobVisual(computed.knobX, computed.knobY);
          if (computed.atLimit !== atLimitRef.current) {
            atLimitRef.current = computed.atLimit;
            setAtLimit(computed.atLimit);
          }
          onVectorChangeRef.current({
            x: computed.x,
            y: computed.y,
            magnitude: computed.magnitude,
          });
        }}
        onPointerUp={(e) => {
          releasePointer(e.pointerId);
        }}
        onPointerCancel={(e) => {
          releasePointer(e.pointerId);
        }}
        onLostPointerCapture={(e) => {
          releasePointer(e.pointerId);
        }}
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '45%',
          height: '50%',
          zIndex,
          pointerEvents: disabled ? 'none' : 'auto',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          overflow: 'visible',
        }}
      >
        {/* First-touch visible activation zone & ghost joystick hint */}
        {hintMounted && (
          <div
            data-testid="floating-joystick-hint"
            style={{
              position: 'absolute',
              inset: '8px 8px 8px 8px',
              borderRadius: 16,
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1.5px dashed rgba(56, 189, 248, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              pointerEvents: 'none',
              opacity: hasUsedJoystick ? 0 : 1,
              transition: 'opacity 0.25s ease-out',
            }}
          >
            <div
              style={{
                width: 74,
                height: 74,
                borderRadius: '50%',
                background: 'rgba(13, 17, 23, 0.35)',
                border: '1.5px solid rgba(224, 242, 254, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.45,
                animation: 'vs-joystick-ghost-pulse 2.2s ease-in-out infinite',
              }}
            >
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: 'rgba(56, 189, 248, 0.65)',
                  border: '1.5px solid rgba(224, 242, 254, 0.8)',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 600,
                color: 'rgba(224, 242, 254, 0.55)',
                letterSpacing: '0.03em',
                textShadow: '0 1px 4px rgba(0,0,0,0.7)',
              }}
            >
              Touch &amp; drag to move
            </span>
          </div>
        )}

        {/* Active floating joystick ring & clamped thumb knob */}
        {ringMounted && (
          <div
            data-testid="floating-joystick-ring"
            style={{
              position: 'absolute',
              left: origin.x - maxRadius,
              top: origin.y - maxRadius,
              width: ringSize,
              height: ringSize,
              borderRadius: '50%',
              background: atLimit
                ? 'rgba(13, 17, 23, 0.52)'
                : 'rgba(13, 17, 23, 0.42)',
              backdropFilter: 'blur(4px)',
              border: atLimit
                ? '1.5px solid rgba(125, 211, 252, 0.95)'
                : '1.5px solid rgba(56, 189, 248, 0.48)',
              boxShadow: atLimit
                ? '0 0 18px rgba(56, 189, 248, 0.55), inset 0 0 12px rgba(56, 189, 248, 0.25)'
                : '0 6px 20px rgba(0, 0, 0, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              opacity: active ? 1 : 0,
              transition: 'opacity 0.15s ease-out, border-color 0.08s ease-out, box-shadow 0.08s ease-out',
            }}
          >
            <div
              ref={knobElRef}
              data-testid="floating-joystick-knob"
              style={{
                width: knobSize,
                height: knobSize,
                borderRadius: '50%',
                background: atLimit
                  ? 'radial-gradient(circle, rgba(125, 211, 252, 0.96), rgba(14, 165, 233, 0.9))'
                  : 'radial-gradient(circle, rgba(56, 189, 248, 0.9), rgba(2, 132, 199, 0.85))',
                border: '2px solid #e0f2fe',
                boxShadow: atLimit
                  ? '0 0 12px rgba(125, 211, 252, 0.75)'
                  : '0 4px 12px rgba(56, 189, 248, 0.45)',
                transform: 'translate3d(0px, 0px, 0)',
                willChange: 'transform',
                pointerEvents: 'none',
              }}
            />
          </div>
        )}
      </div>
    </>
  );
};
