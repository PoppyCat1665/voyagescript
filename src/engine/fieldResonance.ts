import type {
  BuiltinFieldResonanceMode,
  EncounterAdvantageState,
  FieldResonanceMode,
  ResolvedFieldResonancePreset,
} from '../types/scenario';

export const FIELD_RESONANCE_MODES: readonly BuiltinFieldResonanceMode[] = [
  'legacy',
  'auto',
  'dots',
  'crosshairs',
  'shards',
  'wind',
  'danger',
] as const;

const FIELD_RESONANCE_SET = new Set<string>(FIELD_RESONANCE_MODES);

export const FIELD_RESONANCE_OPTIONS: ReadonlyArray<{
  value: BuiltinFieldResonanceMode;
  label: string;
}> = [
  { value: 'legacy', label: 'Classic (Legacy)' },
  { value: 'auto', label: 'Auto-Sync (Match Encounter)' },
  { value: 'dots', label: 'Pulse Dots' },
  { value: 'crosshairs', label: 'Tactical Reticles' },
  { value: 'shards', label: 'Prism Shards' },
  { value: 'wind', label: 'Gale Streaks' },
  { value: 'danger', label: 'Danger Alert (!)' },
];

export function isCustomFieldPresetRef(
  mode: FieldResonanceMode | ResolvedFieldResonancePreset | undefined | null
): mode is { presetId: string } {
  return Boolean(mode && typeof mode === 'object' && 'presetId' in mode && typeof mode.presetId === 'string');
}

export function fieldResonanceToSelectValue(mode: FieldResonanceMode | undefined): string {
  if (!mode) return '';
  if (isCustomFieldPresetRef(mode)) return `preset:${mode.presetId}`;
  return mode;
}

export function selectValueToFieldResonance(val: string): FieldResonanceMode | undefined {
  if (!val) return undefined;
  if (val.startsWith('preset:')) {
    const presetId = val.slice('preset:'.length).trim();
    return presetId ? { presetId } : undefined;
  }
  return normalizeFieldResonance(val);
}

export function normalizeFieldResonance(raw: unknown): FieldResonanceMode | undefined {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('preset:')) {
      const presetId = trimmed.slice('preset:'.length).trim();
      return presetId ? { presetId } : undefined;
    }
    const lower = trimmed.toLowerCase();
    if (FIELD_RESONANCE_SET.has(lower)) {
      return lower as BuiltinFieldResonanceMode;
    }
    return undefined;
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    if (typeof rec.presetId === 'string' && rec.presetId.trim().length > 0) {
      return { presetId: rec.presetId.trim() };
    }
  }
  return undefined;
}

/**
 * Resolves a scenario/encounter Field Resonance setting into a concrete visual preset.
 * When unset (`undefined`), defaults to `'legacy'` (Classic static combat background).
 * When `'auto'`, resolves to Pulse Dots (normal), Tactical Reticles (advantage), or Danger Alert (disadvantage).
 */
export function resolveFieldResonance(
  mode: FieldResonanceMode | undefined,
  advantageState: EncounterAdvantageState
): ResolvedFieldResonancePreset {
  if (!mode) return 'legacy';
  if (isCustomFieldPresetRef(mode)) return mode;
  if (mode === 'auto') {
    if (advantageState === 'advantage') return 'crosshairs';
    if (advantageState === 'disadvantage') return 'danger';
    return 'dots';
  }
  return mode;
}

export interface ResonanceCylinderItem {
  id: number;
  topPct: number;
  angleDeg: number;
  durationSec: number;
  delaySec: number;
  scale: number;
  zOffsetPx: number;
  variant: 0 | 1;
}

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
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

/**
 * Generates deterministic 3D cylinder sweep elements with randomized vertical
 * positions (-8% to 116%), randomized angles, and negative staggered delays so
 * the full-screen cylinder is populated immediately on combat mount.
 */
export function generateResonanceElements(
  preset: Exclude<BuiltinFieldResonanceMode, 'legacy' | 'auto'>,
  seed: string,
  count = 18
): ResonanceCylinderItem[] {
  const rand = mulberry32(hashSeed(`${preset}:${seed}`));
  const items: ResonanceCylinderItem[] = [];
  for (let i = 0; i < count; i += 1) {
    const topPct = -8 + rand() * 124; // -8% to 116%
    const durationSec =
      preset === 'wind'
        ? 5.5 + rand() * 4.5
        : preset === 'danger'
        ? 6.5 + rand() * 4.5
        : 8 + rand() * 6;
    // Evenly spread base phase + jitter so elements never bunch up
    const basePhase = (i + rand() * 0.75) / count;
    const delaySec = -(basePhase * durationSec);
    const angleDeg =
      preset === 'wind'
        ? -14 + rand() * 28
        : preset === 'danger'
        ? -12 + rand() * 24
        : preset === 'dots'
        ? 0
        : -40 + rand() * 80;
    const scale = 0.72 + rand() * 0.62;
    const zOffsetPx = Math.round(-110 + rand() * 220);
    const variant: 0 | 1 = rand() < 0.55 ? 0 : 1;
    items.push({
      id: i,
      topPct: Math.round(topPct * 100) / 100,
      angleDeg: Math.round(angleDeg * 10) / 10,
      durationSec: Math.round(durationSec * 100) / 100,
      delaySec: Math.round(delaySec * 100) / 100,
      scale: Math.round(scale * 100) / 100,
      zOffsetPx,
      variant,
    });
  }
  return items;
}
