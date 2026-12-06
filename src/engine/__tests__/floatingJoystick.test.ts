import { describe, expect, it } from 'vitest';
import { computeFloatingJoystickState } from '../../components/FloatingJoystick';

describe('computeFloatingJoystickState', () => {
  it('returns zero vector inside the 10% center deadzone', () => {
    const res = computeFloatingJoystickState(4, 3, 55, 0.1, 0.95); // dist = 5 <= 5.5
    expect(res.x).toBe(0);
    expect(res.y).toBe(0);
    expect(res.magnitude).toBe(0);
    expect(res.atLimit).toBe(false);
    expect(res.knobX).toBe(4);
    expect(res.knobY).toBe(3);
  });

  it('clamps knob distance to maxRadius and normalizes output vector', () => {
    const res = computeFloatingJoystickState(110, 0, 55, 0.1, 0.95);
    expect(res.knobX).toBeCloseTo(55, 5);
    expect(res.knobY).toBeCloseTo(0, 5);
    expect(res.x).toBeCloseTo(1, 5);
    expect(res.y).toBeCloseTo(0, 5);
    expect(res.magnitude).toBeCloseTo(1, 5);
    expect(res.atLimit).toBe(true);
  });

  it('activates boundary limit feedback at >= 95% of maxRadius', () => {
    const below = computeFloatingJoystickState(52, 0, 55, 0.1, 0.95); // 52 / 55 = 0.9454
    expect(below.atLimit).toBe(false);

    const at = computeFloatingJoystickState(52.25, 0, 55, 0.1, 0.95); // 52.25 / 55 = 0.95
    expect(at.atLimit).toBe(true);
  });
});
