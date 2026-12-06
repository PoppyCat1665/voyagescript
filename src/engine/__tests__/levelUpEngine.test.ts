import { describe, expect, it } from 'vitest';
import type { Character, CombatantState, Skill } from '../../types/scenario';
import { applyHeroLevelUpMilestones, replaceHeroSkillAtSlot } from '../levelUpEngine';

const slashSkill: Skill = {
  id: 'sk_slash',
  name: 'Slash',
  description: 'Basic sword strike.',
  target: 'single_monster',
  blocks: [{ id: 'b1', type: 'damage', min: 5, max: 8, scope: 'target' }],
};

const heavySlashSkill: Skill = {
  id: 'sk_heavy_slash',
  name: 'Heavy Slash',
  description: 'Empowered sword strike.',
  target: 'single_monster',
  blocks: [{ id: 'b2', type: 'damage', min: 14, max: 20, scope: 'target' }],
};

const fireBurstSkill: Skill = {
  id: 'sk_fire_burst',
  name: 'Fire Burst',
  description: 'Blasts all enemies with flame.',
  target: 'all_monsters',
  manaCost: 12,
  blocks: [{ id: 'b3', type: 'damage', min: 10, max: 16, scope: 'all_monsters' }],
};

function makeHeroUnit(skills: Skill[] = [slashSkill]): CombatantState {
  return {
    instanceId: 'hero_1',
    sourceId: 'char_hero',
    kind: 'character',
    name: 'Joker',
    level: 4,
    maxHp: 40,
    currentHp: 40,
    maxSp: 30,
    currentSp: 30,
    maxMana: 20,
    currentMana: 20,
    shield: 0,
    ac: 14,
    initiative: 12,
    buffs: [],
    skills,
  };
}

describe('levelUpEngine', () => {
  it('learns new skills, upgrades existing skills, and applies bonus stats at milestone level', () => {
    const charDef: Character = {
      id: 'char_hero',
      name: 'Joker',
      role: 'Trickster',
      level: 1,
      maxHp: 40,
      maxSp: 30,
      maxMana: 20,
      ac: 14,
      backstory: '',
      skills: [slashSkill],
      levelUpRewards: [
        {
          id: 'r1',
          level: 5,
          kind: 'upgrade_skill',
          replacesSkillId: 'sk_slash',
          skill: heavySlashSkill,
          bonusHp: 6,
          bonusAtk: 3,
          note: 'Sword Mastery Awakened!',
        },
        {
          id: 'r2',
          level: 5,
          kind: 'learn_skill',
          skill: fireBurstSkill,
          bonusSp: 5,
          bonusMana: 10,
          bonusAc: 1,
        },
      ],
    };

    const { unit, summary } = applyHeroLevelUpMilestones(makeHeroUnit(), charDef, 5);

    expect(unit.skills.map((s) => s.name)).toEqual(['Heavy Slash', 'Fire Burst']);
    expect(unit.maxHp).toBe(46);
    expect(unit.maxSp).toBe(35);
    expect(unit.maxMana).toBe(30);
    expect(unit.ac).toBe(15);
    expect(unit.bonusAtkOffset).toBe(3);

    expect(summary.upgradedSkills).toHaveLength(1);
    expect(summary.upgradedSkills[0].oldName).toBe('Slash');
    expect(summary.upgradedSkills[0].newSkill.name).toBe('Heavy Slash');
    expect(summary.learnedSkills.map((s) => s.name)).toEqual(['Fire Burst']);
    expect(summary.notes).toEqual(['Sword Mastery Awakened!']);
    expect(summary.pendingSkillChoices).toHaveLength(0);
  });

  it('queues a Persona-style replacement choice when maxSkillSlots is full and replaces cleanly', () => {
    const charDef: Character = {
      id: 'char_hero',
      name: 'Joker',
      role: 'Trickster',
      level: 1,
      maxHp: 40,
      ac: 14,
      backstory: '',
      skills: [slashSkill],
      maxSkillSlots: 1,
      levelUpRewards: [
        {
          id: 'r_full',
          level: 5,
          kind: 'learn_skill',
          skill: fireBurstSkill,
        },
      ],
    };

    const { unit, summary } = applyHeroLevelUpMilestones(makeHeroUnit([slashSkill]), charDef, 5);
    expect(unit.skills.map((s) => s.name)).toEqual(['Slash']);
    expect(summary.learnedSkills).toHaveLength(0);
    expect(summary.pendingSkillChoices).toHaveLength(1);
    expect(summary.pendingSkillChoices[0].newSkill.name).toBe('Fire Burst');

    const replaced = replaceHeroSkillAtSlot(unit, 'sk_slash', fireBurstSkill);
    expect(replaced.skills.map((s) => s.name)).toEqual(['Fire Burst']);
  });
});
