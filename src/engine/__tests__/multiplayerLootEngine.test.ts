import { describe, expect, it } from 'vitest';
import type { AwardedItem, LootItem } from '../../types/scenario';
import {
  addItemsToBag,
  awardToPlayerBag,
  buildLootToast,
  consumeFromPlayerBag,
  getPlayerBag,
  getPlayerGold,
  initializePlayerBags,
  removeItemFromBag,
  splitCombatLoot,
  transferGoldBetweenPlayers,
  transferItemBetweenPlayers,
  type PlayerBagsState,
} from '../multiplayerLootEngine';

function makeItem(overrides: Partial<LootItem>): LootItem {
  return {
    id: 'item_default',
    name: 'Default Item',
    type: 'consumable',
    rarity: 'common',
    description: 'Test item.',
    quantityMin: 1,
    quantityMax: 1,
    dropChance: 100,
    ...overrides,
  };
}

const potion = makeItem({ id: 'it_potion', name: 'Healing Potion', type: 'consumable', rarity: 'uncommon' });
const sword = makeItem({ id: 'it_sword', name: 'Iron Sword', type: 'weapon', atkBonus: 4, rarity: 'rare' });
const shield = makeItem({ id: 'it_armor', name: 'Oak Buckler', type: 'armor', acBonus: 3, rarity: 'rare' });
const ruby = makeItem({ id: 'it_ruby', name: 'Star Ruby', type: 'treasure', rarity: 'epic' });

describe('multiplayerLootEngine bag operations', () => {
  it('merges duplicate item stacks in addItemsToBag and ignores non-positive quantities', () => {
    const start: AwardedItem[] = [{ item: potion, quantity: 2 }];
    const merged = addItemsToBag(start, [
      { item: potion, quantity: 3 },
      { item: sword, quantity: 1 },
      { item: ruby, quantity: 0 },
      { item: shield, quantity: -2 },
    ]);

    expect(merged).toEqual([
      { item: potion, quantity: 5 },
      { item: sword, quantity: 1 },
    ]);
    // Immutable check
    expect(start).toEqual([{ item: potion, quantity: 2 }]);
  });

  it('strictly validates removeItemFromBag quantities and removes empty entries', () => {
    const bag: AwardedItem[] = [
      { item: potion, quantity: 3 },
      { item: sword, quantity: 1 },
    ];

    expect(removeItemFromBag(bag, 'it_potion', 0).removed).toBeUndefined();
    expect(removeItemFromBag(bag, 'it_potion', -1).removed).toBeUndefined();
    expect(removeItemFromBag(bag, 'it_potion', 1.5).removed).toBeUndefined();
    expect(removeItemFromBag(bag, 'it_potion', 4).removed).toBeUndefined();
    expect(removeItemFromBag(bag, 'missing', 1).removed).toBeUndefined();

    const partial = removeItemFromBag(bag, 'it_potion', 2);
    expect(partial.removed).toEqual({ item: potion, quantity: 2 });
    expect(partial.bag).toEqual([
      { item: potion, quantity: 1 },
      { item: sword, quantity: 1 },
    ]);

    const exact = removeItemFromBag(partial.bag, 'it_potion', 1);
    expect(exact.removed).toEqual({ item: potion, quantity: 1 });
    expect(exact.bag).toEqual([{ item: sword, quantity: 1 }]);
  });

  it('awards items/gold with >= 0 gold clamp and consumes cleanly per player', () => {
    let state: PlayerBagsState = { inventories: {}, gold: {} };
    state = awardToPlayerBag(state, 'ctrl_a', 50, [{ item: potion, quantity: 2 }]);
    state = awardToPlayerBag(state, 'ctrl_a', -80, [{ item: sword, quantity: 1 }]);

    expect(getPlayerGold(state, 'ctrl_a')).toBe(0);
    expect(getPlayerBag(state, 'ctrl_a')).toEqual([
      { item: potion, quantity: 2 },
      { item: sword, quantity: 1 },
    ]);

    const failConsume = consumeFromPlayerBag(state, 'ctrl_a', 'it_potion', 5);
    expect(failConsume.consumed).toBe(false);
    expect(failConsume.state).toEqual(state);

    const okConsume = consumeFromPlayerBag(state, 'ctrl_a', 'it_potion', 2);
    expect(okConsume.consumed).toBe(true);
    expect(getPlayerBag(okConsume.state, 'ctrl_a')).toEqual([{ item: sword, quantity: 1 }]);
  });
});

describe('initializePlayerBags', () => {
  it('seeds host with fallback on fresh run and leaves peers empty', () => {
    const state = initializePlayerBags({
      controllerIds: ['host_ctrl', 'peer_1', 'peer_2'],
      hostControllerId: 'host_ctrl',
      fallbackInventory: [{ item: potion, quantity: 2 }],
      fallbackGold: 75,
    });

    expect(getPlayerBag(state, 'host_ctrl')).toEqual([{ item: potion, quantity: 2 }]);
    expect(getPlayerGold(state, 'host_ctrl')).toBe(75);
    expect(getPlayerBag(state, 'peer_1')).toEqual([]);
    expect(getPlayerGold(state, 'peer_1')).toBe(0);
    expect(getPlayerBag(state, 'peer_2')).toEqual([]);
    expect(getPlayerGold(state, 'peer_2')).toBe(0);
  });

  it('hydrates saved per-player bags and remaps old controllerIds to rejoined lobby controllers', () => {
    const state = initializePlayerBags({
      controllerIds: ['new_host', 'new_peer'],
      hostControllerId: 'new_host',
      fallbackInventory: [{ item: potion, quantity: 1 }],
      fallbackGold: 999,
      savedInventories: {
        old_host: [{ item: sword, quantity: 1 }],
        old_peer: [{ item: ruby, quantity: 2 }],
      },
      savedGold: {
        old_host: 120,
        old_peer: 45,
      },
      controllerRemap: {
        old_host: 'new_host',
        old_peer: 'new_peer',
      },
    });

    expect(getPlayerBag(state, 'new_host')).toEqual([{ item: sword, quantity: 1 }]);
    expect(getPlayerGold(state, 'new_host')).toBe(120);
    expect(getPlayerBag(state, 'new_peer')).toEqual([{ item: ruby, quantity: 2 }]);
    expect(getPlayerGold(state, 'new_peer')).toBe(45);
  });

  it('falls back to legacy singleplayer save inventory/gold onto host when no savedInventories exist', () => {
    const state = initializePlayerBags({
      controllerIds: ['host_ctrl', 'peer_1'],
      hostControllerId: 'host_ctrl',
      fallbackInventory: [{ item: shield, quantity: 1 }],
      fallbackGold: 200,
    });

    expect(getPlayerBag(state, 'host_ctrl')).toEqual([{ item: shield, quantity: 1 }]);
    expect(getPlayerGold(state, 'host_ctrl')).toBe(200);
    expect(getPlayerBag(state, 'peer_1')).toEqual([]);
    expect(getPlayerGold(state, 'peer_1')).toBe(0);
  });
});

describe('splitCombatLoot', () => {
  it('conserves exact gold and splits remainder gold fairly across participants', () => {
    const res = splitCombatLoot({
      participantControllerIds: ['p1', 'p2', 'p3'],
      totalGold: 10,
      droppedItems: [],
      rng: () => 0.4,
    });

    const golds = Object.values(res.shares).map((s) => s.gold);
    const total = golds.reduce((a, b) => a + b, 0);
    expect(total).toBe(10);
    expect(golds.filter((g) => g === 4)).toHaveLength(1);
    expect(golds.filter((g) => g === 3)).toHaveLength(2);
  });

  it('splits stacked drops evenly and rotates distinct single drops fairly round-robin', () => {
    const res = splitCombatLoot({
      participantControllerIds: ['p1', 'p2'],
      totalGold: 21,
      droppedItems: [
        { item: potion, quantity: 3 },
        { item: sword, quantity: 1 },
        { item: shield, quantity: 1 },
      ],
      rng: () => 0.25,
    });

    // Gold conservation
    expect(res.shares.p1.gold + res.shares.p2.gold).toBe(21);
    expect(Math.abs(res.shares.p1.gold - res.shares.p2.gold)).toBe(1);

    // Every item conserved
    const countOf = (cid: string, itemId: string) =>
      res.shares[cid].items.find((e) => e.item.id === itemId)?.quantity ?? 0;

    expect(countOf('p1', 'it_potion') + countOf('p2', 'it_potion')).toBe(3);
    expect(countOf('p1', 'it_sword') + countOf('p2', 'it_sword')).toBe(1);
    expect(countOf('p1', 'it_armor') + countOf('p2', 'it_armor')).toBe(1);

    // Round-robin fairness: with 2 single-quantity gear items (sword & shield) and 2 participants,
    // one player gets sword and the OTHER gets shield rather than one player hoarding both!
    const p1TotalItems = res.shares.p1.items.reduce((s, e) => s + e.quantity, 0);
    const p2TotalItems = res.shares.p2.items.reduce((s, e) => s + e.quantity, 0);
    expect(p1TotalItems + p2TotalItems).toBe(5);
    expect(Math.abs(p1TotalItems - p2TotalItems)).toBe(1);
    expect(countOf('p1', 'it_sword') + countOf('p1', 'it_armor')).toBe(1);
    expect(countOf('p2', 'it_sword') + countOf('p2', 'it_armor')).toBe(1);
  });

  it('deduplicates multiple heroes belonging to the same controllerId and handles empty inputs', () => {
    const dedup = splitCombatLoot({
      participantControllerIds: ['host_ctrl', 'host_ctrl', 'peer_ctrl', ''],
      totalGold: 20,
      droppedItems: [{ item: potion, quantity: 2 }],
    });
    expect(dedup.participantIds).toEqual(['host_ctrl', 'peer_ctrl']);
    expect(dedup.shares.host_ctrl.gold).toBe(10);
    expect(dedup.shares.peer_ctrl.gold).toBe(10);
    expect(dedup.shares.host_ctrl.items).toEqual([{ item: potion, quantity: 1 }]);
    expect(dedup.shares.peer_ctrl.items).toEqual([{ item: potion, quantity: 1 }]);

    const empty = splitCombatLoot({
      participantControllerIds: [],
      totalGold: 50,
      droppedItems: [{ item: sword, quantity: 1 }],
    });
    expect(empty).toEqual({ shares: {}, participantIds: [] });
  });
});

describe('transferItemBetweenPlayers & transferGoldBetweenPlayers', () => {
  const baseState: PlayerBagsState = {
    inventories: {
      alice: [
        { item: potion, quantity: 3 },
        { item: sword, quantity: 1 },
      ],
      bob: [{ item: shield, quantity: 1 }],
    },
    gold: {
      alice: 100,
      bob: 25,
    },
  };

  it('transfers partial stacks, full stacks, and gold cleanly between out-of-combat players', () => {
    const partialRes = transferItemBetweenPlayers({
      state: baseState,
      fromControllerId: 'alice',
      toControllerId: 'bob',
      itemId: 'it_potion',
      quantity: 2,
      inCombatControllerIds: new Set(),
    });
    expect(partialRes.ok).toBe(true);
    if (!partialRes.ok) return;
    expect(getPlayerBag(partialRes.state, 'alice')).toEqual([
      { item: potion, quantity: 1 },
      { item: sword, quantity: 1 },
    ]);
    expect(getPlayerBag(partialRes.state, 'bob')).toEqual([
      { item: shield, quantity: 1 },
      { item: potion, quantity: 2 },
    ]);

    const fullRes = transferItemBetweenPlayers({
      state: partialRes.state,
      fromControllerId: 'alice',
      toControllerId: 'bob',
      itemId: 'it_sword',
      quantity: 1,
    });
    expect(fullRes.ok).toBe(true);
    if (!fullRes.ok) return;
    expect(getPlayerBag(fullRes.state, 'alice')).toEqual([{ item: potion, quantity: 1 }]);

    const goldRes = transferGoldBetweenPlayers({
      state: fullRes.state,
      fromControllerId: 'alice',
      toControllerId: 'bob',
      amount: 40,
    });
    expect(goldRes.ok).toBe(true);
    if (!goldRes.ok) return;
    expect(getPlayerGold(goldRes.state, 'alice')).toBe(60);
    expect(getPlayerGold(goldRes.state, 'bob')).toBe(65);
  });

  it('rejects self-transfers, invalid/insufficient amounts, and combat participants', () => {
    expect(
      transferItemBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'alice',
        itemId: 'it_potion',
        quantity: 1,
      }).ok
    ).toBe(false);

    expect(
      transferItemBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'bob',
        itemId: 'it_potion',
        quantity: 0,
      }).ok
    ).toBe(false);

    expect(
      transferItemBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'bob',
        itemId: 'it_potion',
        quantity: 99,
      }).ok
    ).toBe(false);

    expect(
      transferItemBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'bob',
        itemId: 'it_potion',
        quantity: 1,
        inCombatControllerIds: new Set(['alice']),
      }).ok
    ).toBe(false);

    expect(
      transferItemBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'bob',
        itemId: 'it_potion',
        quantity: 1,
        inCombatControllerIds: new Set(['bob']),
      }).ok
    ).toBe(false);

    expect(
      transferGoldBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'bob',
        amount: 150,
      }).ok
    ).toBe(false);

    expect(
      transferGoldBetweenPlayers({
        state: baseState,
        fromControllerId: 'alice',
        toControllerId: 'bob',
        amount: 20,
        inCombatControllerIds: new Set(['bob']),
      }).ok
    ).toBe(false);
  });

  it('builds merged LootToastPayloads with rarity and gold summary', () => {
    const toast = buildLootToast({
      targetControllerId: 'bob',
      sourceLabel: 'Iron Chest',
      gold: 42,
      items: [
        { item: potion, quantity: 1 },
        { item: potion, quantity: 2 },
        { item: sword, quantity: 1 },
      ],
    });
    expect(toast.targetControllerId).toBe('bob');
    expect(toast.sourceLabel).toBe('Iron Chest');
    expect(toast.gold).toBe(42);
    expect(toast.items).toEqual([
      { name: 'Healing Potion', quantity: 3, rarity: 'uncommon' },
      { name: 'Iron Sword', quantity: 1, rarity: 'rare' },
    ]);
  });
});
