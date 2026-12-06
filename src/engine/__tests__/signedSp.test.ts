import { describe, expect, it } from 'vitest';
import { computeSpBarPct } from '../encounterEngine';
import { executeEffectBlocks } from '../scriptRunner';
import { scriptToBlocks } from '../scriptCodec';
import type { CombatantState } from '../../types/scenario';

function makeActor(sp = 0): CombatantState {
  return {
    instanceId: 'h1',
    sourceId: 'ch_1',
    kind: 'character',
    name: 'Trainee',
    level: 1,
    currentHp: 70,
    maxHp: 70,
    currentSp: sp,
    minSp: -45,
    maxSp: 45,
    shield: 0,
    ac: 12,
    initiative: 10,
    buffs: [],
    skills: [],
  };
}

describe('Signed SP (-45..+45) support', () => {
  it('computes SP bar percentage across negative minSp bounds', () => {
    expect(computeSpBarPct(-45, 45, -45)).toBe(0);
    expect(computeSpBarPct(0, 45, -45)).toBe(50);
    expect(computeSpBarPct(45, 45, -45)).toBe(100);
  });

  it('allows heal_sp with positive and negative values clamped to [minSp, maxSp]', () => {
    const { blocks: drain } = scriptToBlocks('heal_sp(-10, self)');
    const r1 = executeEffectBlocks(drain, 'h1', 'h1', [makeActor(0)]);
    expect(r1.updatedCombatants[0].currentSp).toBe(-10);

    const r2 = executeEffectBlocks(drain, 'h1', 'h1', [makeActor(-40)]);
    expect(r2.updatedCombatants[0].currentSp).toBe(-45);

    const { blocks: gain } = scriptToBlocks('heal_sp(20, self)');
    const r3 = executeEffectBlocks(gain, 'h1', 'h1', [makeActor(35)]);
    expect(r3.updatedCombatants[0].currentSp).toBe(45);
  });
});
