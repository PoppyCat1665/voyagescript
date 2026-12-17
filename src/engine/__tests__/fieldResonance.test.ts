import { describe, expect, it } from 'vitest';
import {
  FIELD_RESONANCE_MODES,
  generateResonanceElements,
  normalizeFieldResonance,
  resolveFieldResonance,
} from '../fieldResonance';
import { migrateLegacyScenario } from '../scenarioMigration';
import { deserializeFieldResonance, serializeFieldResonance } from '../scriptCodec';

describe('Field Resonance resolution, migration & serialization', () => {
  it('defaults unset mode to legacy regardless of encounter advantageState', () => {
    expect(resolveFieldResonance(undefined, 'normal')).toBe('legacy');
    expect(resolveFieldResonance(undefined, 'advantage')).toBe('legacy');
    expect(resolveFieldResonance(undefined, 'disadvantage')).toBe('legacy');
  });

  it('resolves explicit modes directly including legacy, auto, and custom presetId', () => {
    expect(resolveFieldResonance('legacy', 'advantage')).toBe('legacy');
    expect(resolveFieldResonance('auto', 'normal')).toBe('dots');
    expect(resolveFieldResonance('auto', 'advantage')).toBe('crosshairs');
    expect(resolveFieldResonance('auto', 'disadvantage')).toBe('danger');
    expect(resolveFieldResonance('shards', 'normal')).toBe('shards');
    expect(resolveFieldResonance('wind', 'disadvantage')).toBe('wind');
    expect(resolveFieldResonance({ presetId: 'field_bad_apple' }, 'normal')).toEqual({
      presetId: 'field_bad_apple',
    });
  });

  it('serializes and deserializes all valid modes and rejects invalid ones', () => {
    for (const mode of FIELD_RESONANCE_MODES) {
      expect(serializeFieldResonance(mode)).toBe(mode);
      expect(deserializeFieldResonance(mode)).toBe(mode);
      expect(normalizeFieldResonance(`  ${mode.toUpperCase()}  `)).toBe(mode);
    }
    expect(deserializeFieldResonance('invalid_mode')).toBeUndefined();
    expect(deserializeFieldResonance(null)).toBeUndefined();
    expect(deserializeFieldResonance(undefined)).toBeUndefined();
  });

  it('migrates valid fieldResonance on rules and map placements while dropping invalid values', () => {
    const migrated = migrateLegacyScenario({
      meta: { id: 'sc_1', name: 'Test', author: 'Test', description: '', version: '1.0' },
      worldMarkdown: '',
      heroes: [],
      monsters: [],
      chests: [],
      rules: { fieldResonance: 'shards' },
      maps: [
        {
          id: 'm1',
          name: 'Map 1',
          width: 4,
          height: 4,
          tiles: [],
          placements: [
            { id: 'e1', kind: 'enemy', refId: 'mob_1', x: 1, y: 1, fieldResonance: 'wind' },
            { id: 'e2', kind: 'enemy', refId: 'mob_2', x: 2, y: 2, fieldResonance: 'bogus' },
            { id: 'e3', kind: 'enemy', refId: 'mob_3', x: 3, y: 3, fieldResonance: 'legacy' },
          ],
        },
      ],
    });

    expect(migrated.rules?.fieldResonance).toBe('shards');
    expect(migrated.maps?.[0].placements[0].fieldResonance).toBe('wind');
    expect(migrated.maps?.[0].placements[1].fieldResonance).toBeUndefined();
    expect(migrated.maps?.[0].placements[2].fieldResonance).toBe('legacy');
  });

  it('generates deterministic 3D cylinder elements within -8%..116% vertical bounds and negative staggered delays', () => {
    const a = generateResonanceElements('crosshairs', 'enc_demo', 18);
    const b = generateResonanceElements('crosshairs', 'enc_demo', 18);
    expect(a).toEqual(b);
    expect(a).toHaveLength(18);
    for (const item of a) {
      expect(item.topPct).toBeGreaterThanOrEqual(-8);
      expect(item.topPct).toBeLessThanOrEqual(116);
      expect(item.durationSec).toBeGreaterThan(0);
      expect(item.delaySec).toBeLessThanOrEqual(0);
    }
  });
});
