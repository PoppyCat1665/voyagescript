import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TRAIL_CONFIG,
  TRAIL_PRESETS,
  TrailSystem,
  cloneTrailPreset,
} from '../trailEngine';
import { AMBIENT_WEATHER_PRESETS, ParticleSystem } from '../particleEngine';

describe('TrailSystem & Ambient Weather Particles', () => {
  it('provides all 6 starter trail presets and clones them cleanly', () => {
    expect(TRAIL_PRESETS).toHaveLength(6);
    const cloned = cloneTrailPreset('trail_anime_ghost');
    expect(cloned.enabled).toBe(true);
    expect(cloned.style).toBe('ghost');
    expect(cloned.ghostMode).toBe('tinted');
    expect(cloned).not.toBe(TRAIL_PRESETS[1].config);
  });

  it('provides all 6 ambient weather presets including Snow, Leaves, Wind, Rain, Embers, Fog', () => {
    const names = AMBIENT_WEATHER_PRESETS.map((p) => p.name);
    expect(names).toEqual([
      'Snow',
      'Falling Leaves',
      'Wind Streaks',
      'Rain',
      'Embers / Fireflies',
      'Fog / Dust Motes',
    ]);
  });

  it('samples trail points only when enabled and speed meets minSpeed threshold', () => {
    const trails = new TrailSystem(10);
    const cfg = { ...DEFAULT_TRAIL_CONFIG, enabled: true, minSpeed: 100, emitInterval: 0.01 };

    // First sample establishes last position
    trails.sample('hero_1', 0, 0, cfg, 0.016);
    expect(trails.getTrackPointCount('hero_1')).toBe(0);

    // Slow movement (0.5px / 0.016s = 31 px/s < 100) should NOT emit
    trails.sample('hero_1', 0.5, 0, cfg, 0.016);
    expect(trails.getTrackPointCount('hero_1')).toBe(0);

    // Fast movement (10px / 0.016s = 625 px/s >= 100) should emit
    trails.sample('hero_1', 10.5, 0, cfg, 0.016);
    expect(trails.getTrackPointCount('hero_1')).toBe(1);

    // Advance past lifetime in frame-sized steps (update clamps dt <= 0.1s)
    for (let i = 0; i < 6; i += 1) {
      trails.update(0.1);
    }
    expect(trails.getTrackPointCount('hero_1')).toBe(0);
  });

  it('emits area weather particles with sway and cleans them up on clearAll', () => {
    const sys = new ParticleSystem(200);
    const snow = AMBIENT_WEATHER_PRESETS[0];
    sys.syncContinuousEmitters([
      {
        key: 'amb_snow',
        config: snow,
        x: 200,
        y: 120,
        areaWidth: 400,
        areaHeight: 240,
        opacity: 0.85,
      },
    ]);
    sys.update(0.05);
    sys.update(0.05);
    expect(sys.getActiveCount()).toBeGreaterThan(0);

    sys.clearAll();
    expect(sys.getActiveCount()).toBe(0);
  });
});
