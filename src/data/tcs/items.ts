/**
 * Shared item catalogue (consumables, gear, key items) for the TCS campaign.
 * Use `ITEMS.xxx` for single-quantity items and `stack(ITEMS.xxx, [min,max], chance)` for chest / drop quantities.
 */
import { item } from './lib';

export const ITEMS = {
  // --- Consumables (HP) ---
  vendingSandwich: item({
    id: 'it_sandwich',
    name: 'Vending Sandwich',
    type: 'consumable',
    description: 'Questionable egg salad. Heals 22 HP.',
    use: `heal(22, target)`,
  }),
  firstAid: item({
    id: 'it_firstaid',
    name: 'First-Aid Kit',
    type: 'consumable',
    rarity: 'uncommon',
    description: 'TCS-standard kit. Heals 40 HP.',
    use: `heal(40, target)\nplay_sound("sfx_heal")`,
  }),
  traumaKit: item({
    id: 'it_trauma',
    name: 'Trauma Kit',
    type: 'consumable',
    rarity: 'rare',
    description: 'Field surgery in a pouch. Heals 75 HP.',
    use: `heal(75, target)\nplay_sound("sfx_heal")`,
  }),
  // --- Consumables (Mana / SP / Status) ---
  coldBrew: item({
    id: 'it_coldbrew',
    name: 'Cold Brew Can',
    type: 'consumable',
    description: 'Break-room caffeine. Restores 18 Mana.',
    use: `heal_mana(18, target)`,
  }),
  calmingTea: item({
    id: 'it_tea',
    name: 'Calming Chamomile',
    type: 'consumable',
    rarity: 'uncommon',
    description: 'Steadies nerves. Restores 14 SP (more Heads on your coins).',
    use: `heal_sp(14, target)`,
  }),
  saltPacket: item({
    id: 'it_salt',
    name: 'Blessed Salt Packet',
    type: 'consumable',
    rarity: 'uncommon',
    description: 'Cures Burn, Bleed and all other status stacks. Heals 10 HP.',
    use: `cure("all", target)\nheal(10, target)`,
  }),
  nerveTonic: item({
    id: 'it_nerve',
    name: 'Nerve Tonic',
    type: 'consumable',
    rarity: 'rare',
    description: 'Heals 25 HP, restores 12 SP and 12 Mana.',
    use: `heal(25, target)\nheal_sp(12, target)\nheal_mana(12, target)`,
  }),
  flareCanister: item({
    id: 'it_flare',
    name: 'Containment Flare',
    type: 'consumable',
    rarity: 'uncommon',
    description: 'Throwable emergency flare. Deals 18 damage and sets the target Burning.',
    use: `dmg(18, target)\nvar_apply("local", "Burn", {dmg: 3, count: 2}, "add", target)`,
  }),
  // --- Gear ---
  reinforcedBaton: item({
    id: 'it_baton1',
    name: 'Reinforced Baton',
    type: 'weapon',
    rarity: 'uncommon',
    description: '+1 Attack on every hit. Standard-issue upgrade.',
    atk: 1,
  }),
  arcBaton: item({
    id: 'it_baton2',
    name: 'Arc Baton',
    type: 'weapon',
    rarity: 'rare',
    description: '+2 Attack on every hit. Crackles with static.',
    atk: 2,
  }),
  saltIronBaton: item({
    id: 'it_baton3',
    name: 'Salt-Iron Baton',
    type: 'weapon',
    rarity: 'epic',
    description: '+3 Attack on every hit. Cold iron cured in blessed salt.',
    atk: 3,
  }),
  // --- Key items & treasure ---
  breakerKey: item({
    id: 'it_key_breaker',
    name: 'Breaker Room Key',
    type: 'quest',
    rarity: 'rare',
    description: 'Opens the sealed breaker room in Sub-Level Zero.',
  }),
  lotPass: item({
    id: 'it_key_lotpass',
    name: 'Valet Override Fob',
    type: 'quest',
    rarity: 'rare',
    description: 'Raises the barrier arm to the Lot B-4 upper deck.',
  }),
  galleriaKey: item({
    id: 'it_key_galleria',
    name: 'Security Office Card',
    type: 'quest',
    rarity: 'rare',
    description: 'Opens the roll-down gate in Starlight Galleria.',
  }),
  timberKey: item({
    id: 'it_key_timber',
    name: 'Ranger Station Key',
    type: 'quest',
    rarity: 'rare',
    description: 'Unlocks the ranger station in Whispering Timber.',
  }),
  hollowKey: item({
    id: 'it_key_hollow',
    name: 'Iron Cemetery Key',
    type: 'quest',
    rarity: 'rare',
    description: 'Opens the crypt gate in Ashen Hollow.',
  }),
  tcsScrap: item({
    id: 'it_scrap',
    name: 'Anomalous Scrap',
    type: 'treasure',
    rarity: 'common',
    description: 'Salvage from a pocket dimension. TCS Research pays well for these.',
  }),
};
