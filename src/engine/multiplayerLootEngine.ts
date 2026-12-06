import type { LootToastPayload } from '../types/multiplayer';
import type { AwardedItem, ItemRarity } from '../types/scenario';

export interface PlayerBagsState {
  inventories: Record<string, AwardedItem[]>;
  gold: Record<string, number>;
}

export interface CombatLootShare {
  controllerId: string;
  gold: number;
  items: AwardedItem[];
}

export interface CombatLootSplitResult {
  shares: Record<string, CombatLootShare>;
  participantIds: string[];
}

export function addItemsToBag(bag: AwardedItem[], items: AwardedItem[]): AwardedItem[] {
  const next = bag.map((e) => ({ ...e }));
  for (const incoming of items) {
    if (!incoming || incoming.quantity <= 0) continue;
    const idx = next.findIndex((e) => e.item.id === incoming.item.id);
    if (idx >= 0) {
      next[idx] = {
        ...next[idx],
        quantity: next[idx].quantity + incoming.quantity,
      };
    } else {
      next.push({ item: incoming.item, quantity: incoming.quantity });
    }
  }
  return next;
}

export function removeItemFromBag(
  bag: AwardedItem[],
  itemId: string,
  quantity = 1
): { bag: AwardedItem[]; removed?: AwardedItem } {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { bag, removed: undefined };
  }
  let available = 0;
  let templateItem: AwardedItem['item'] | undefined;
  for (const entry of bag) {
    if (entry.item.id === itemId && entry.quantity > 0) {
      available += entry.quantity;
      if (!templateItem) templateItem = entry.item;
    }
  }
  if (!templateItem || available < quantity) {
    return { bag, removed: undefined };
  }

  let remainingToSubtract = quantity;
  const nextBag: AwardedItem[] = [];
  for (const entry of bag) {
    if (entry.item.id !== itemId || remainingToSubtract <= 0) {
      if (entry.quantity > 0) nextBag.push({ ...entry });
      continue;
    }
    const take = Math.min(entry.quantity, remainingToSubtract);
    remainingToSubtract -= take;
    const left = entry.quantity - take;
    if (left > 0) {
      nextBag.push({ ...entry, quantity: left });
    }
  }

  return {
    bag: nextBag,
    removed: { item: templateItem, quantity },
  };
}

export function getPlayerBag(state: PlayerBagsState, controllerId: string): AwardedItem[] {
  return state.inventories[controllerId] ?? [];
}

export function getPlayerGold(state: PlayerBagsState, controllerId: string): number {
  return state.gold[controllerId] ?? 0;
}

export function awardToPlayerBag(
  state: PlayerBagsState,
  controllerId: string,
  goldDelta: number,
  items: AwardedItem[]
): PlayerBagsState {
  const prevBag = state.inventories[controllerId] ?? [];
  const nextBag = items.length > 0 ? addItemsToBag(prevBag, items) : prevBag;
  const prevGold = state.gold[controllerId] ?? 0;
  const nextGold = Math.max(0, Math.round(prevGold + goldDelta));
  return {
    inventories: {
      ...state.inventories,
      [controllerId]: nextBag,
    },
    gold: {
      ...state.gold,
      [controllerId]: nextGold,
    },
  };
}

export function consumeFromPlayerBag(
  state: PlayerBagsState,
  controllerId: string,
  itemId: string,
  quantity = 1
): { state: PlayerBagsState; consumed: boolean; removed?: AwardedItem } {
  const prevBag = state.inventories[controllerId] ?? [];
  const res = removeItemFromBag(prevBag, itemId, quantity);
  if (!res.removed) {
    return { state, consumed: false };
  }
  return {
    state: {
      inventories: {
        ...state.inventories,
        [controllerId]: res.bag,
      },
      gold: state.gold,
    },
    consumed: true,
    removed: res.removed,
  };
}

export function initializePlayerBags(params: {
  controllerIds: string[];
  hostControllerId: string;
  fallbackInventory?: AwardedItem[];
  fallbackGold?: number;
  savedInventories?: Record<string, AwardedItem[]>;
  savedGold?: Record<string, number>;
  controllerRemap?: Record<string, string>;
}): PlayerBagsState {
  const inventories: Record<string, AwardedItem[]> = {};
  const gold: Record<string, number> = {};

  const ensureSlot = (cid: string) => {
    if (!cid) return;
    if (!(cid in inventories)) inventories[cid] = [];
    if (!(cid in gold)) gold[cid] = 0;
  };

  for (const cid of params.controllerIds) {
    ensureSlot(cid);
  }
  ensureSlot(params.hostControllerId);

  const hasSaved = params.savedInventories !== undefined || params.savedGold !== undefined;
  if (hasSaved) {
    for (const [savedKey, savedBag] of Object.entries(params.savedInventories ?? {})) {
      const targetKey = params.controllerRemap?.[savedKey] ?? savedKey;
      if (!targetKey) continue;
      ensureSlot(targetKey);
      inventories[targetKey] = addItemsToBag(inventories[targetKey], savedBag ?? []);
    }
    for (const [savedKey, savedCoins] of Object.entries(params.savedGold ?? {})) {
      const targetKey = params.controllerRemap?.[savedKey] ?? savedKey;
      if (!targetKey) continue;
      ensureSlot(targetKey);
      gold[targetKey] = Math.max(0, (gold[targetKey] ?? 0) + (savedCoins ?? 0));
    }
    return { inventories, gold };
  }

  if (params.hostControllerId) {
    inventories[params.hostControllerId] = addItemsToBag([], params.fallbackInventory ?? []);
    gold[params.hostControllerId] = Math.max(0, Math.round(params.fallbackGold ?? 0));
  }

  return { inventories, gold };
}

export function splitCombatLoot(params: {
  participantControllerIds: string[];
  totalGold: number;
  droppedItems: AwardedItem[];
  rng?: () => number;
}): CombatLootSplitResult {
  const uniqueIds = Array.from(
    new Set(params.participantControllerIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    return { shares: {}, participantIds: [] };
  }

  const rng = params.rng ?? Math.random;
  const shuffled = [...uniqueIds];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.max(0, Math.min(i, Math.floor(rng() * (i + 1))));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  const shares: Record<string, CombatLootShare> = {};
  for (const cid of uniqueIds) {
    shares[cid] = { controllerId: cid, gold: 0, items: [] };
  }

  const n = shuffled.length;
  const safeGold = Math.max(0, Math.floor(params.totalGold));
  const baseGold = Math.floor(safeGold / n);
  const remGold = safeGold % n;
  for (let i = 0; i < n; i++) {
    shares[shuffled[i]].gold = baseGold + (i < remGold ? 1 : 0);
  }

  const coalesced: AwardedItem[] = [];
  for (const d of params.droppedItems) {
    if (!d || d.quantity <= 0) continue;
    const q = Math.floor(d.quantity);
    if (q <= 0) continue;
    const existing = coalesced.find((c) => c.item.id === d.item.id);
    if (existing) {
      existing.quantity += q;
    } else {
      coalesced.push({ item: d.item, quantity: q });
    }
  }

  let rrIndex = 0;
  for (const drop of coalesced) {
    const each = Math.floor(drop.quantity / n);
    const rem = drop.quantity % n;
    if (each > 0) {
      for (const cid of shuffled) {
        shares[cid].items = addItemsToBag(shares[cid].items, [
          { item: drop.item, quantity: each },
        ]);
      }
    }
    for (let k = 0; k < rem; k++) {
      const recipient = shuffled[rrIndex % n];
      shares[recipient].items = addItemsToBag(shares[recipient].items, [
        { item: drop.item, quantity: 1 },
      ]);
      rrIndex += 1;
    }
  }

  return { shares, participantIds: uniqueIds };
}

export function transferItemBetweenPlayers(params: {
  state: PlayerBagsState;
  fromControllerId: string;
  toControllerId: string;
  itemId: string;
  quantity: number;
  inCombatControllerIds?: Set<string>;
}): { ok: true; state: PlayerBagsState; transferred: AwardedItem } | { ok: false; reason: string } {
  const { state, fromControllerId, toControllerId, itemId, quantity, inCombatControllerIds } = params;
  if (!fromControllerId || !toControllerId) {
    return { ok: false, reason: 'Invalid player specified for transfer.' };
  }
  if (fromControllerId === toControllerId) {
    return { ok: false, reason: 'Cannot transfer items to yourself.' };
  }
  if (inCombatControllerIds?.has(fromControllerId)) {
    return { ok: false, reason: 'Cannot transfer items while you are in combat.' };
  }
  if (inCombatControllerIds?.has(toControllerId)) {
    return { ok: false, reason: 'Cannot transfer items to a player currently in combat.' };
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, reason: 'Transfer quantity must be a positive whole number.' };
  }

  const consumed = consumeFromPlayerBag(state, fromControllerId, itemId, quantity);
  if (!consumed.consumed || !consumed.removed) {
    return { ok: false, reason: 'Insufficient item quantity in your bag.' };
  }

  const nextState = awardToPlayerBag(consumed.state, toControllerId, 0, [consumed.removed]);
  return {
    ok: true,
    state: nextState,
    transferred: consumed.removed,
  };
}

export function transferGoldBetweenPlayers(params: {
  state: PlayerBagsState;
  fromControllerId: string;
  toControllerId: string;
  amount: number;
  inCombatControllerIds?: Set<string>;
}): { ok: true; state: PlayerBagsState; amount: number } | { ok: false; reason: string } {
  const { state, fromControllerId, toControllerId, amount, inCombatControllerIds } = params;
  if (!fromControllerId || !toControllerId) {
    return { ok: false, reason: 'Invalid player specified for Gold transfer.' };
  }
  if (fromControllerId === toControllerId) {
    return { ok: false, reason: 'Cannot transfer Gold to yourself.' };
  }
  if (inCombatControllerIds?.has(fromControllerId)) {
    return { ok: false, reason: 'Cannot transfer Gold while you are in combat.' };
  }
  if (inCombatControllerIds?.has(toControllerId)) {
    return { ok: false, reason: 'Cannot transfer Gold to a player currently in combat.' };
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    return { ok: false, reason: 'Gold transfer amount must be a positive whole number.' };
  }

  const senderGold = getPlayerGold(state, fromControllerId);
  if (senderGold < amount) {
    return { ok: false, reason: 'Insufficient Gold in your wallet.' };
  }

  const afterDeduct = awardToPlayerBag(state, fromControllerId, -amount, []);
  const nextState = awardToPlayerBag(afterDeduct, toControllerId, amount, []);
  return {
    ok: true,
    state: nextState,
    amount,
  };
}

export function buildLootToast(params: {
  targetControllerId: string;
  sourceLabel?: string;
  gold?: number;
  items?: AwardedItem[];
}): LootToastPayload {
  const mergedItems: Array<{ id: string; name: string; quantity: number; rarity?: ItemRarity }> = [];
  for (const entry of params.items ?? []) {
    if (!entry || entry.quantity <= 0) continue;
    const existing = mergedItems.find((m) => m.id === entry.item.id);
    if (existing) {
      existing.quantity += entry.quantity;
    } else {
      mergedItems.push({
        id: entry.item.id,
        name: entry.item.name,
        quantity: entry.quantity,
        rarity: entry.item.rarity,
      });
    }
  }
  const safeGold = params.gold && params.gold > 0 ? Math.round(params.gold) : undefined;
  return {
    id: `lt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    targetControllerId: params.targetControllerId,
    sourceLabel: params.sourceLabel,
    gold: safeGold,
    items: mergedItems.map(({ name, quantity, rarity }) => ({ name, quantity, rarity })),
    createdAt: Date.now(),
  };
}
