import type { CombatantState, LootItem } from '../types/scenario';

export type GearSlot = 'weapon' | 'armor';

export interface EquippedSlots {
  weapon?: LootItem;
  armor?: LootItem;
}

export function isConsumableItem(item: LootItem): boolean {
  return item.type === 'consumable';
}

export function isSkillScrollItem(item: LootItem): boolean {
  return item.type === 'scroll' || Boolean(item.teachesSkill);
}

export function isGearItem(item: LootItem): boolean {
  return item.type === 'weapon' || item.type === 'armor';
}

export function isKeyOrTreasureItem(item: LootItem): boolean {
  return !isConsumableItem(item) && !isSkillScrollItem(item) && !isGearItem(item);
}

export function getWeaponAtkBonus(item?: LootItem | null): number {
  return item ? (item.atkBonus ?? 3) : 0;
}

export function getArmorAcBonus(item?: LootItem | null): number {
  return item ? (item.acBonus ?? 2) : 0;
}

export interface GearPreviewDiff {
  currentAtk: number;
  nextAtk: number;
  atkDelta: number;
  currentAc: number;
  nextAc: number;
  acDelta: number;
}

export function previewGearChange(
  hero: CombatantState,
  prevGear: EquippedSlots | undefined,
  slot: GearSlot,
  nextItem: LootItem | null,
  baseAtkAtLevel: number
): GearPreviewDiff {
  const currentAtk =
    hero.atkBonus ??
    baseAtkAtLevel + getWeaponAtkBonus(prevGear?.weapon) + (hero.bonusAtkOffset ?? 0);
  const currentAc = hero.ac;

  if (slot === 'weapon') {
    const nextAtk =
      baseAtkAtLevel + getWeaponAtkBonus(nextItem) + (hero.bonusAtkOffset ?? 0);
    return {
      currentAtk,
      nextAtk,
      atkDelta: nextAtk - currentAtk,
      currentAc,
      nextAc: currentAc,
      acDelta: 0,
    };
  }

  const prevAcBonus = getArmorAcBonus(prevGear?.armor);
  const nextAcBonus = getArmorAcBonus(nextItem);
  const nextAc = currentAc + (nextAcBonus - prevAcBonus);
  return {
    currentAtk,
    nextAtk: currentAtk,
    atkDelta: 0,
    currentAc,
    nextAc,
    acDelta: nextAc - currentAc,
  };
}

export function applyGearSlotChange(
  heroes: CombatantState[],
  heroSourceId: string,
  prevGear: EquippedSlots | undefined,
  slot: GearSlot,
  nextItem: LootItem | null,
  baseAtkAtLevel: number
): {
  heroes: CombatantState[];
  nextGear: EquippedSlots;
  returnedItem?: LootItem;
} {
  const prevInSlot = prevGear?.[slot];
  const nextGear: EquippedSlots = { ...(prevGear ?? {}) };
  if (nextItem) {
    nextGear[slot] = nextItem;
  } else {
    delete nextGear[slot];
  }

  const updatedHeroes = heroes.map((c) => {
    if (c.sourceId !== heroSourceId) return c;
    if (slot === 'weapon') {
      const nextAtk =
        baseAtkAtLevel + getWeaponAtkBonus(nextItem) + (c.bonusAtkOffset ?? 0);
      return { ...c, atkBonus: nextAtk };
    }
    const prevAcBonus = getArmorAcBonus(prevInSlot);
    const nextAcBonus = getArmorAcBonus(nextItem);
    return { ...c, ac: c.ac + (nextAcBonus - prevAcBonus) };
  });

  return {
    heroes: updatedHeroes,
    nextGear,
    returnedItem: prevInSlot,
  };
}
