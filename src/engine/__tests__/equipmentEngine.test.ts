import { describe, expect, it } from 'vitest';
import type { CombatantState, LootItem, Skill } from '../../types/scenario';
import {
  applyGearSlotChange,
  getArmorAcBonus,
  getWeaponAtkBonus,
  isConsumableItem,
  isGearItem,
  isKeyOrTreasureItem,
  isSkillScrollItem,
  previewGearChange,
  type EquippedSlots,
} from '../equipmentEngine';

const sampleSkill: Skill = {
  id: 'sk_arc_slash',
  name: 'Arc Slash',
  description: 'Sweeping blade attack.',
  target: 'single_monster',
  blocks: [{ id: 'b1', type: 'damage', min: 8, max: 12, scope: 'target' }],
};

function makeItem(overrides: Partial<LootItem>): LootItem {
  return {
    id: 'item_default',
    name: 'Default Item',
    type: 'treasure',
    rarity: 'common',
    description: 'Test item.',
    quantityMin: 1,
    quantityMax: 1,
    dropChance: 100,
    ...overrides,
  };
}

function makeHero(overrides: Partial<CombatantState> = {}): CombatantState {
  return {
    instanceId: 'hero_inst_1',
    sourceId: 'char_rowan',
    kind: 'character',
    name: 'Rowan',
    level: 3,
    atkBonus: 4,
    bonusAtkOffset: 1,
    maxHp: 36,
    currentHp: 36,
    shield: 0,
    ac: 13,
    initiative: 0,
    buffs: [],
    skills: [],
    ...overrides,
  };
}

describe('equipmentEngine item classification', () => {
  const potion = makeItem({ id: 'it_potion', name: 'Healing Draught', type: 'consumable' });
  const scrollByType = makeItem({ id: 'it_scroll_1', name: 'Tome of Embers', type: 'scroll' });
  const scrollByField = makeItem({
    id: 'it_scroll_2',
    name: 'Hidden Technique',
    type: 'quest',
    teachesSkill: sampleSkill,
  });
  const sword = makeItem({ id: 'it_sword', name: 'Iron Blade', type: 'weapon', atkBonus: 4 });
  const armor = makeItem({ id: 'it_armor', name: 'Chain Hauberk', type: 'armor', acBonus: 3 });
  const keyItem = makeItem({ id: 'it_key', name: 'Vault Key', type: 'quest' });
  const relic = makeItem({ id: 'it_relic', name: 'Golden Chalice', type: 'treasure' });

  it('classifies consumables cleanly', () => {
    expect(isConsumableItem(potion)).toBe(true);
    expect(isConsumableItem(sword)).toBe(false);
    expect(isConsumableItem(scrollByType)).toBe(false);
    expect(isConsumableItem(keyItem)).toBe(false);
  });

  it('classifies skill scrolls whether marked by type or teachesSkill', () => {
    expect(isSkillScrollItem(scrollByType)).toBe(true);
    expect(isSkillScrollItem(scrollByField)).toBe(true);
    expect(isSkillScrollItem(potion)).toBe(false);
    expect(isSkillScrollItem(sword)).toBe(false);
    expect(isSkillScrollItem(keyItem)).toBe(false);
  });

  it('classifies weapons and armor as gear', () => {
    expect(isGearItem(sword)).toBe(true);
    expect(isGearItem(armor)).toBe(true);
    expect(isGearItem(potion)).toBe(false);
    expect(isGearItem(scrollByType)).toBe(false);
    expect(isGearItem(relic)).toBe(false);
  });

  it('classifies remaining non-combat quest and treasure entries cleanly', () => {
    expect(isKeyOrTreasureItem(keyItem)).toBe(true);
    expect(isKeyOrTreasureItem(relic)).toBe(true);
    expect(isKeyOrTreasureItem(scrollByField)).toBe(false);
    expect(isKeyOrTreasureItem(potion)).toBe(false);
    expect(isKeyOrTreasureItem(sword)).toBe(false);
    expect(isKeyOrTreasureItem(armor)).toBe(false);
  });

  it('resolves default and explicit weapon/armor bonuses', () => {
    expect(getWeaponAtkBonus(null)).toBe(0);
    expect(getWeaponAtkBonus(makeItem({ type: 'weapon' }))).toBe(3);
    expect(getWeaponAtkBonus(sword)).toBe(4);

    expect(getArmorAcBonus(undefined)).toBe(0);
    expect(getArmorAcBonus(makeItem({ type: 'armor' }))).toBe(2);
    expect(getArmorAcBonus(armor)).toBe(3);
  });
});

describe('applyGearSlotChange', () => {
  const ironSword = makeItem({ id: 'wpn_iron', name: 'Iron Sword', type: 'weapon', atkBonus: 3 });
  const runeBlade = makeItem({ id: 'wpn_rune', name: 'Rune Blade', type: 'weapon', atkBonus: 6 });
  const leatherArmor = makeItem({ id: 'arm_leather', name: 'Leather Jerkin', type: 'armor', acBonus: 2 });
  const plateArmor = makeItem({ id: 'arm_plate', name: 'Steel Plate', type: 'armor', acBonus: 5 });

  it('equips a weapon onto an empty slot and preserves AC and companion stats', () => {
    const hero = makeHero({ atkBonus: 4, bonusAtkOffset: 1, ac: 13 });
    const ally = makeHero({ instanceId: 'hero_inst_2', sourceId: 'char_lyra', name: 'Lyra', atkBonus: 2, ac: 11 });
    const baseAtkAtLevel = 3; // 3 + 0 (no gear) + 1 (offset) = 4

    const res = applyGearSlotChange([hero, ally], 'char_rowan', undefined, 'weapon', ironSword, baseAtkAtLevel);

    expect(res.returnedItem).toBeUndefined();
    expect(res.nextGear).toEqual({ weapon: ironSword });
    expect(res.heroes[0].atkBonus).toBe(7); // 3 + 3 + 1
    expect(res.heroes[0].ac).toBe(13);
    expect(res.heroes[1]).toEqual(ally);
  });

  it('swaps weapons, returns the old weapon, and leaves AC untouched', () => {
    const hero = makeHero({ atkBonus: 7, bonusAtkOffset: 1, ac: 15 });
    const prevGear: EquippedSlots = { weapon: ironSword, armor: leatherArmor };

    const res = applyGearSlotChange([hero], 'char_rowan', prevGear, 'weapon', runeBlade, 3);

    expect(res.returnedItem).toEqual(ironSword);
    expect(res.nextGear).toEqual({ weapon: runeBlade, armor: leatherArmor });
    expect(res.heroes[0].atkBonus).toBe(10); // 3 + 6 + 1
    expect(res.heroes[0].ac).toBe(15);
  });

  it('equips and swaps armor adjusting AC without changing ATK', () => {
    const hero = makeHero({ atkBonus: 7, bonusAtkOffset: 1, ac: 13 });
    const step1 = applyGearSlotChange([hero], 'char_rowan', { weapon: ironSword }, 'armor', leatherArmor, 3);

    expect(step1.returnedItem).toBeUndefined();
    expect(step1.nextGear).toEqual({ weapon: ironSword, armor: leatherArmor });
    expect(step1.heroes[0].ac).toBe(15); // 13 + 2
    expect(step1.heroes[0].atkBonus).toBe(7);

    const step2 = applyGearSlotChange(step1.heroes, 'char_rowan', step1.nextGear, 'armor', plateArmor, 3);
    expect(step2.returnedItem).toEqual(leatherArmor);
    expect(step2.nextGear).toEqual({ weapon: ironSword, armor: plateArmor });
    expect(step2.heroes[0].ac).toBe(18); // 15 + (5 - 2)
    expect(step2.heroes[0].atkBonus).toBe(7);
  });

  it('unequips weapon and armor and restores base ATK and base AC cleanly', () => {
    const hero = makeHero({ atkBonus: 10, bonusAtkOffset: 1, ac: 18 });
    const equipped: EquippedSlots = { weapon: runeBlade, armor: plateArmor };

    const afterWeaponUnequip = applyGearSlotChange([hero], 'char_rowan', equipped, 'weapon', null, 3);
    expect(afterWeaponUnequip.returnedItem).toEqual(runeBlade);
    expect(afterWeaponUnequip.nextGear).toEqual({ armor: plateArmor });
    expect(afterWeaponUnequip.heroes[0].atkBonus).toBe(4); // 3 + 0 + 1
    expect(afterWeaponUnequip.heroes[0].ac).toBe(18);

    const afterArmorUnequip = applyGearSlotChange(
      afterWeaponUnequip.heroes,
      'char_rowan',
      afterWeaponUnequip.nextGear,
      'armor',
      null,
      3
    );
    expect(afterArmorUnequip.returnedItem).toEqual(plateArmor);
    expect(afterArmorUnequip.nextGear).toEqual({});
    expect(afterArmorUnequip.heroes[0].ac).toBe(13); // 18 - 5
    expect(afterArmorUnequip.heroes[0].atkBonus).toBe(4);
  });
});

describe('previewGearChange', () => {
  const ironSword = makeItem({ id: 'wpn_iron', name: 'Iron Sword', type: 'weapon', atkBonus: 3 });
  const greatSword = makeItem({ id: 'wpn_great', name: 'Greatsword', type: 'weapon', atkBonus: 7 });
  const mailArmor = makeItem({ id: 'arm_mail', name: 'Scale Mail', type: 'armor', acBonus: 4 });
  const shieldPlate = makeItem({ id: 'arm_plate', name: 'Guardian Plate', type: 'armor', acBonus: 6 });

  it('previews weapon equip, swap, and unequip diffs accurately', () => {
    const baseHero = makeHero({ atkBonus: 4, bonusAtkOffset: 1, ac: 12 });

    const equipDiff = previewGearChange(baseHero, undefined, 'weapon', ironSword, 3);
    expect(equipDiff).toEqual({
      currentAtk: 4,
      nextAtk: 7,
      atkDelta: 3,
      currentAc: 12,
      nextAc: 12,
      acDelta: 0,
    });

    const equippedHero = makeHero({ atkBonus: 7, bonusAtkOffset: 1, ac: 12 });
    const swapDiff = previewGearChange(equippedHero, { weapon: ironSword }, 'weapon', greatSword, 3);
    expect(swapDiff).toEqual({
      currentAtk: 7,
      nextAtk: 11,
      atkDelta: 4,
      currentAc: 12,
      nextAc: 12,
      acDelta: 0,
    });

    const unequipDiff = previewGearChange(equippedHero, { weapon: ironSword }, 'weapon', null, 3);
    expect(unequipDiff).toEqual({
      currentAtk: 7,
      nextAtk: 4,
      atkDelta: -3,
      currentAc: 12,
      nextAc: 12,
      acDelta: 0,
    });
  });

  it('previews armor equip, swap, and unequip diffs accurately', () => {
    const unarmoredHero = makeHero({ atkBonus: 7, bonusAtkOffset: 1, ac: 12 });

    const equipDiff = previewGearChange(unarmoredHero, { weapon: ironSword }, 'armor', mailArmor, 3);
    expect(equipDiff).toEqual({
      currentAtk: 7,
      nextAtk: 7,
      atkDelta: 0,
      currentAc: 12,
      nextAc: 16,
      acDelta: 4,
    });

    const armoredHero = makeHero({ atkBonus: 7, bonusAtkOffset: 1, ac: 16 });
    const swapDiff = previewGearChange(
      armoredHero,
      { weapon: ironSword, armor: mailArmor },
      'armor',
      shieldPlate,
      3
    );
    expect(swapDiff).toEqual({
      currentAtk: 7,
      nextAtk: 7,
      atkDelta: 0,
      currentAc: 16,
      nextAc: 18,
      acDelta: 2,
    });

    const unequipDiff = previewGearChange(
      armoredHero,
      { weapon: ironSword, armor: mailArmor },
      'armor',
      null,
      3
    );
    expect(unequipDiff).toEqual({
      currentAtk: 7,
      nextAtk: 7,
      atkDelta: 0,
      currentAc: 16,
      nextAc: 12,
      acDelta: -4,
    });
  });
});
