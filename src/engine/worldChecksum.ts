import type { Scenario, VoyageScriptSave } from '../types/scenario';

/**
 * Computes a deterministic FNV-1a 32-bit checksum from a Scenario's identity,
 * map structure, and hero roster so .vsp savepoints can be verified against
 * the currently loaded .vss world.
 */
export function computeWorldChecksum(scenario: Scenario): string {
  const maps =
    scenario.maps && scenario.maps.length > 0
      ? scenario.maps
      : scenario.map
      ? [scenario.map]
      : [];
  const signature = JSON.stringify({
    id: scenario.meta.id,
    maps: maps.map((m) => ({ id: m.id, w: m.width, h: m.height })),
    characters: scenario.characters.map((c) => c.id),
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < signature.length; i += 1) {
    hash ^= signature.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export interface SaveValidationResult {
  valid: boolean;
  error?: string;
}

export function validateSaveForScenario(
  save: VoyageScriptSave,
  scenario: Scenario
): SaveValidationResult {
  if (save.format !== 'voyagescript-save') {
    return { valid: false, error: 'Invalid file format: expected a .vsp VoyageScript savepoint.' };
  }
  if (save.scenarioId !== scenario.meta.id) {
    return {
      valid: false,
      error: `Savepoint mismatch: this .vsp belongs to "${save.scenarioName || save.scenarioId}" (${save.scenarioId}), not "${scenario.meta.name}" (${scenario.meta.id}).`,
    };
  }
  if (save.worldChecksum) {
    const expected = computeWorldChecksum(scenario);
    if (save.worldChecksum !== expected) {
      return {
        valid: false,
        error: `World checksum mismatch: this .vsp (${save.worldChecksum}) was saved on a different version/layout of "${scenario.meta.name}" (expected ${expected}).`,
      };
    }
  }
  return { valid: true };
}
