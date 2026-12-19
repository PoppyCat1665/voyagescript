import type { Hero, CombatantState, LevelUpReward, Skill } from '../types/scenario';

export interface PendingSkillChoice {
  heroInstanceId: string;
  heroName: string;
  level: number;
  newSkill: Skill;
  maxSkillSlots: number;
}

export interface AppliedLevelRewardSummary {
  level: number;
  learnedSkills: Skill[];
  upgradedSkills: Array<{ oldName: string; newSkill: Skill }>;
  bonusHp: number;
  bonusSp: number;
  bonusMana: number;
  bonusAc: number;
  bonusAtk: number;
  notes: string[];
  pendingSkillChoices: PendingSkillChoice[];
}

function cloneSkill(skill: Skill): Skill {
  return {
    ...skill,
    blocks: skill.blocks.map((b) => ({ ...b })),
  };
}

function hasSkill(skills: Skill[], candidate: Skill): boolean {
  const lowerName = candidate.name.trim().toLowerCase();
  return skills.some(
    (s) => s.id === candidate.id || s.name.trim().toLowerCase() === lowerName
  );
}

/**
 * Applies all custom creator-defined LevelUpReward milestones for `newLevel` onto a hero CombatantState.
 */
export function applyHeroLevelUpMilestones(
  unit: CombatantState,
  character: Hero | undefined,
  newLevel: number
): { unit: CombatantState; summary: AppliedLevelRewardSummary } {
  const rewards: LevelUpReward[] = (character?.levelUpRewards ?? []).filter(
    (r) => Number(r.level) === newLevel
  );
  const maxSkillSlots =
    character?.maxSkillSlots && character.maxSkillSlots > 0
      ? Math.floor(character.maxSkillSlots)
      : 0;

  const summary: AppliedLevelRewardSummary = {
    level: newLevel,
    learnedSkills: [],
    upgradedSkills: [],
    bonusHp: 0,
    bonusSp: 0,
    bonusMana: 0,
    bonusAc: 0,
    bonusAtk: 0,
    notes: [],
    pendingSkillChoices: [],
  };

  if (rewards.length === 0) {
    return { unit, summary };
  }

  let nextUnit: CombatantState = {
    ...unit,
    skills: unit.skills.map(cloneSkill),
  };

  for (const reward of rewards) {
    const hp = Number(reward.bonusHp ?? 0) || 0;
    const sp = Number(reward.bonusSp ?? 0) || 0;
    const mana = Number(reward.bonusMana ?? 0) || 0;
    const ac = Number(reward.bonusAc ?? 0) || 0;
    const atk = Number(reward.bonusAtk ?? 0) || 0;

    if (hp !== 0) {
      nextUnit.maxHp = Math.max(1, nextUnit.maxHp + hp);
      nextUnit.currentHp = Math.max(1, Math.min(nextUnit.maxHp, nextUnit.currentHp + Math.max(0, hp)));
      summary.bonusHp += hp;
    }
    if (sp !== 0) {
      const baseMaxSp = nextUnit.maxSp ?? 0;
      const baseMinSp = nextUnit.minSp ?? 0;
      const baseCurSp = nextUnit.currentSp ?? baseMaxSp;
      nextUnit.maxSp = Math.max(baseMinSp, baseMaxSp + sp);
      nextUnit.currentSp = Math.max(baseMinSp, Math.min(nextUnit.maxSp, baseCurSp + Math.max(0, sp)));
      summary.bonusSp += sp;
    }
    if (mana !== 0) {
      const baseMaxMana = nextUnit.maxMana ?? 0;
      const baseCurMana = nextUnit.currentMana ?? baseMaxMana;
      nextUnit.maxMana = Math.max(0, baseMaxMana + mana);
      nextUnit.currentMana = Math.max(0, Math.min(nextUnit.maxMana, baseCurMana + Math.max(0, mana)));
      summary.bonusMana += mana;
    }
    if (ac !== 0) {
      nextUnit.ac = nextUnit.ac + ac;
      summary.bonusAc += ac;
    }
    if (atk !== 0) {
      nextUnit.bonusAtkOffset = (nextUnit.bonusAtkOffset ?? 0) + atk;
      summary.bonusAtk += atk;
    }
    if (reward.note?.trim()) {
      summary.notes.push(reward.note.trim());
    }

    if (reward.kind === 'upgrade_skill' && reward.skill) {
      const newSk = cloneSkill(reward.skill);
      const targetKey = (reward.replacesSkillId ?? '').trim().toLowerCase();
      const idx = targetKey
        ? nextUnit.skills.findIndex(
            (s) => s.id.toLowerCase() === targetKey || s.name.trim().toLowerCase() === targetKey
          )
        : -1;
      if (idx >= 0) {
        const oldName = nextUnit.skills[idx].name;
        nextUnit.skills[idx] = newSk;
        summary.upgradedSkills.push({ oldName, newSkill: newSk });
      } else if (!hasSkill(nextUnit.skills, newSk)) {
        if (maxSkillSlots > 0 && nextUnit.skills.length >= maxSkillSlots) {
          summary.pendingSkillChoices.push({
            heroInstanceId: nextUnit.instanceId,
            heroName: nextUnit.name,
            level: newLevel,
            newSkill: newSk,
            maxSkillSlots,
          });
        } else {
          nextUnit.skills.push(newSk);
          summary.learnedSkills.push(newSk);
        }
      }
    } else if (reward.kind === 'learn_skill' && reward.skill) {
      const newSk = cloneSkill(reward.skill);
      if (!hasSkill(nextUnit.skills, newSk)) {
        if (maxSkillSlots > 0 && nextUnit.skills.length >= maxSkillSlots) {
          summary.pendingSkillChoices.push({
            heroInstanceId: nextUnit.instanceId,
            heroName: nextUnit.name,
            level: newLevel,
            newSkill: newSk,
            maxSkillSlots,
          });
        } else {
          nextUnit.skills.push(newSk);
          summary.learnedSkills.push(newSk);
        }
      }
    }
  }

  return { unit: nextUnit, summary };
}

export function replaceHeroSkillAtSlot(
  unit: CombatantState,
  replaceSkillId: string,
  newSkill: Skill
): CombatantState {
  const cloned = cloneSkill(newSkill);
  const idx = unit.skills.findIndex((s) => s.id === replaceSkillId);
  if (idx === -1) return unit;
  const nextSkills = [...unit.skills];
  nextSkills[idx] = cloned;
  return { ...unit, skills: nextSkills };
}
