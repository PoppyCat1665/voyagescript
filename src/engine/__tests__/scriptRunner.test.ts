import { describe, expect, it } from 'vitest';
import { executeEffectBlocks } from '../scriptRunner';
import type { CombatantState, EffectBlock } from '../../types/scenario';

describe('scriptRunner', () => {
  const actor: CombatantState = {
    instanceId: 'a1',
    sourceId: 'c1',
    kind: 'character',
    name: 'Kaelen',
    maxHp: 30,
    currentHp: 25,
    shield: 0,
    ac: 16,
    initiative: 15,
    buffs: [],
    skills: [],
  };

  const enemy: CombatantState = {
    instanceId: 'e1',
    sourceId: 'en1',
    kind: 'enemy',
    name: 'Goblin',
    maxHp: 20,
    currentHp: 8,
    shield: 3,
    ac: 13,
    initiative: 10,
    buffs: [],
    skills: [],
  };

  it('auto-executes damage within predetermined range and triggers hp condition', () => {
    const blocks: EffectBlock[] = [
      { id: '1', type: 'damage', min: 5, max: 5, scope: 'target' },
      {
        id: '2',
        type: 'if',
        condition: { kind: 'hp_below_pct', subject: 'target', percent: 50 },
        thenBlocks: [{ id: '3', type: 'damage', min: 4, max: 4, scope: 'target' }],
        elseBlocks: [],
      },
    ];

    const res = executeEffectBlocks(blocks, 'a1', 'e1', [actor, enemy]);
    const updatedEnemy = res.updatedCombatants.find((c) => c.instanceId === 'e1')!;
    // 3 shield absorbs first 3 of 5 dmg -> 2 HP dmg (8 -> 6 HP), then 4 bonus dmg -> 2 HP
    expect(updatedEnemy.shield).toBe(0);
    expect(updatedEnemy.currentHp).toBe(2);
  });

  it('supports Python dict variables, global vars, and var_damage', () => {
    const blocks: EffectBlock[] = [
      { id: 's1', type: 'dict_mod', varScope: 'local', varName: 'Burn', dictKey: 'dmg', op: 'add', amount: 5, targetScope: 'target' },
      { id: 's2', type: 'dict_mod', varScope: 'local', varName: 'Burn', dictKey: 'turns', op: 'add', amount: 2, targetScope: 'target' },
      { id: 'v1', type: 'var_mod', varScope: 'global', varName: 'Doom', op: 'add', amount: 1, targetScope: 'self' },
      {
        id: 'c1',
        type: 'if',
        condition: { kind: 'var_cmp', subject: 'target', varName: 'Burn', field: 'turns', op: '>', value: 0 },
        thenBlocks: [
          { id: 'vd1', type: 'var_damage', varScope: 'local', varName: 'Burn', field: 'dmg', targetScope: 'target' },
        ],
        elseBlocks: [],
      },
    ];

    const res = executeEffectBlocks(blocks, 'a1', 'e1', [actor, enemy]);
    const updatedEnemy = res.updatedCombatants.find((c) => c.instanceId === 'e1')!;
    expect(updatedEnemy.localVars?.Burn.dict.dmg).toBe(5);
    expect(updatedEnemy.localVars?.Burn.dict.turns).toBe(2);
    expect(res.updatedGlobalVars.Doom.value).toBe(1);
    // 3 shield absorbs 3 of 5 Burn["dmg"] -> 2 HP dmg (8 -> 6 HP)
    expect(updatedEnemy.currentHp).toBe(6);
  });

  it('resolves ran_monster, ran_hero, ran_all, var Target1 storage, and IsHero/IsMonster', () => {
    const hero2: CombatantState = { ...actor, instanceId: 'a2', name: 'Lyra', currentHp: 15 };
    const monster2: CombatantState = { ...enemy, instanceId: 'e2', name: 'Orc', shield: 0, currentHp: 20 };

    const blocks: EffectBlock[] = [
      { id: 't1', type: 'target_var', varName: 'Target1', scope: 'ran_monster' },
      { id: 'd1', type: 'damage', min: 5, max: 5, scope: 'Target1' },
      {
        id: 'if1',
        type: 'if',
        condition: { kind: 'is_monster', subject: 'Target1' },
        thenBlocks: [
          { id: 'dm1', type: 'dict_mod', varScope: 'local', varName: 'Burn', dictKey: 'dmg', op: 'add', amount: 4, targetScope: 'Target1' },
        ],
        elseBlocks: [],
      },
      { id: 'h1', type: 'heal', min: 5, max: 5, scope: 'ran_hero' },
      { id: 'ra1', type: 'damage', min: 2, max: 2, scope: 'ran_all' },
    ];

    // Deterministic RNG sequence (each randomInt also consumes 1 rng() call):
    // 1. ran_monster -> 0.9 (Orc), 2. dmg randomInt -> 0.0
    // 3. ran_hero -> 0.9 (Lyra), 4. heal randomInt -> 0.0
    // 5. ran_all -> 0.0 (Kaelen), 6. dmg randomInt -> 0.0
    const seq = [0.9, 0.0, 0.9, 0.0, 0.0, 0.0];
    let i = 0;
    const rng = () => seq[i++] ?? 0;

    const res = executeEffectBlocks(blocks, 'a1', 'e1', [actor, hero2, enemy, monster2], rng);
    const updatedOrc = res.updatedCombatants.find((c) => c.instanceId === 'e2')!;
    const updatedLyra = res.updatedCombatants.find((c) => c.instanceId === 'a2')!;
    const updatedKaelen = res.updatedCombatants.find((c) => c.instanceId === 'a1')!;

    expect(updatedOrc.currentHp).toBe(15);
    expect(updatedOrc.localVars?.Burn.dict.dmg).toBe(4);
    expect(updatedLyra.currentHp).toBe(20);
    expect(updatedKaelen.currentHp).toBe(23);
  });

  it('revives a random fallen hero with ran_hero', () => {
    const fallenHero: CombatantState = { ...actor, instanceId: 'a2', name: 'Lyra', currentHp: 0 };
    const blocks: EffectBlock[] = [{ id: 'r1', type: 'revive', hp: 12, scope: 'ran_hero' }];
    const res = executeEffectBlocks(blocks, 'a1', 'e1', [actor, fallenHero, enemy], () => 0);
    expect(res.updatedCombatants.find((c) => c.instanceId === 'a2')!.currentHp).toBe(12);
  });

  it('tracks dmgDealt for follow-up coin_flip heal_sp on lowest_sp_ally', () => {
    const allyLowSp: CombatantState = {
      ...actor,
      instanceId: 'a2',
      name: 'Lyra',
      maxSp: 100,
      currentSp: 20,
      currentHp: 30,
    };
    const allyHighSp: CombatantState = {
      ...actor,
      instanceId: 'a1',
      maxSp: 100,
      currentSp: 90,
      currentHp: 10,
    };
    const blocks: EffectBlock[] = [
      { id: 'd1', type: 'damage', min: 25, max: 25, scope: 'target' },
      {
        id: 'cf1',
        type: 'coin_flip',
        coins: 1,
        headsChanceFormula: '100',
        onHeads: [
          { id: 'hsp1', type: 'heal_sp', min: 0, max: 0, formula: 'dmgDealt * 0.2', scope: 'lowest_sp_ally' },
          { id: 'hhp1', type: 'heal', min: 4, max: 4, scope: 'lowest_hp_ally' },
        ],
        onTails: [],
      },
    ];

    const res = executeEffectBlocks(blocks, 'a1', 'e1', [allyHighSp, allyLowSp, enemy], () => 0.1);
    const updatedLyra = res.updatedCombatants.find((c) => c.instanceId === 'a2')!;
    const updatedKaelen = res.updatedCombatants.find((c) => c.instanceId === 'a1')!;
    // 20% of 25 = 5 SP restored to Lyra (lowest SP ally: 20 -> 25)
    expect(updatedLyra.currentSp).toBe(25);
    // 4 HP healed on Kaelen (lowest HP ally: 10 -> 14)
    expect(updatedKaelen.currentHp).toBe(14);
  });

  it('supports var_apply (dict & single) and unit-exclusive var blocks', () => {
    const blocks: EffectBlock[] = [
      {
        id: 'va1',
        type: 'var_apply',
        varScope: 'local',
        varName: 'Burn',
        op: 'add',
        dictValues: { dmg: 3, count: 2 },
        targetScope: 'target',
      },
      {
        id: 'va2',
        type: 'var_apply',
        varScope: 'global',
        varName: 'Doom',
        op: 'add',
        amount: 2,
        targetScope: 'self',
      },
      { id: 'v1', type: 'var', varName: 'Charge', op: 'add', amount: 1, targetScope: 'self' },
      { id: 'v2', type: 'var', varName: 'Marked', op: 'set', amount: 1, targetScope: 'target' },
    ];

    const res = executeEffectBlocks(blocks, 'a1', 'e1', [actor, enemy]);
    const updatedActor = res.updatedCombatants.find((c) => c.instanceId === 'a1')!;
    const updatedEnemy = res.updatedCombatants.find((c) => c.instanceId === 'e1')!;
    expect(updatedEnemy.localVars?.Burn.dict).toEqual({ dmg: 3, count: 2 });
    expect(res.updatedGlobalVars.Doom.value).toBe(2);
    expect(updatedActor.localVars?.Charge.value).toBe(1);
    expect(updatedEnemy.localVars?.Marked.value).toBe(1);
  });

  it('teaches a skill to compatible heroes via teach_skill and prevents duplicates', () => {
    const hero2: CombatantState = {
      ...actor,
      instanceId: 'a2',
      sourceId: 'src_lyra',
      name: 'Lyra',
      skills: [],
    };
    const blocks: EffectBlock[] = [
      {
        id: 'tsk1',
        type: 'teach_skill',
        scope: 'all_heroes',
        allowedHeroIds: ['src_lyra'],
        skill: {
          id: 'sk_meteor',
          name: 'Meteor Strike',
          description: 'Calls down a meteor.',
          target: 'single_monster',
          blocks: [{ id: 'd_m', type: 'damage', min: 18, max: 18, scope: 'target' }],
        },
      },
    ];

    const res1 = executeEffectBlocks(blocks, 'a1', 'e1', [actor, hero2, enemy]);
    const updatedActor1 = res1.updatedCombatants.find((c) => c.instanceId === 'a1')!;
    const updatedHero2 = res1.updatedCombatants.find((c) => c.instanceId === 'a2')!;
    expect(updatedActor1.skills.some((s) => s.id === 'sk_meteor')).toBe(false);
    expect(updatedHero2.skills.some((s) => s.id === 'sk_meteor')).toBe(true);

    // Running again should not duplicate the skill
    const res2 = executeEffectBlocks(blocks, 'a1', 'e1', res1.updatedCombatants);
    const updatedHero2Again = res2.updatedCombatants.find((c) => c.instanceId === 'a2')!;
    expect(updatedHero2Again.skills.filter((s) => s.id === 'sk_meteor').length).toBe(1);
  });
});
