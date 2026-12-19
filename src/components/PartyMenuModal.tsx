import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  BookOpen,
  Briefcase,
  Coins,
  FlaskConical,
  KeyRound,
  Send,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import type { AwardedItem, CombatantState, ItemRarity, LootItem } from '../types/scenario';
import type { MultiplayerRole } from '../types/multiplayer';
import { summarizeOutcomeRange } from '../engine/scriptCodec';
import {
  getArmorAcBonus,
  getWeaponAtkBonus,
  isConsumableItem,
  isKeyOrTreasureItem,
  isSkillScrollItem,
  previewGearChange,
  type EquippedSlots,
  type GearSlot,
} from '../engine/equipmentEngine';
import { computeSpBarPct } from '../engine/encounterEngine';

export interface TransferRecipient {
  controllerId: string;
  displayName: string;
  heroName?: string;
  inCombat: boolean;
}

interface PartyMenuModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'items' | 'equip';
  inCombat: boolean;
  partyGold: number;
  heroes: CombatantState[];
  inventory: AwardedItem[];
  equippedGear: Record<string, EquippedSlots>;
  multiplayerRole: MultiplayerRole;
  localControllerId: string;
  transferRecipients?: TransferRecipient[];
  getBaseAtkForLevel: (level: number) => number;
  onUseItem: (awarded: AwardedItem, heroInstanceId?: string) => void;
  onLearnScroll: (awarded: AwardedItem, heroInstanceId: string) => void;
  onEquipItem: (awarded: AwardedItem, heroInstanceId: string) => void;
  onUnequipSlot: (heroInstanceId: string, slot: GearSlot) => void;
  onTransferItem?: (toControllerId: string, itemId: string, quantity: number) => void;
  onTransferGold?: (toControllerId: string, amount: number) => void;
}

type ItemSubTab = 'consumables' | 'scrolls' | 'key_treasure';

const RARITY_COLORS: Record<ItemRarity, string> = {
  common: '#94a3b8',
  uncommon: '#4ade80',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#facc15',
};

function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  return String(delta);
}

export const PartyMenuModal: React.FC<PartyMenuModalProps> = ({
  open,
  onClose,
  initialTab = 'items',
  inCombat,
  partyGold,
  heroes,
  inventory,
  equippedGear,
  multiplayerRole,
  localControllerId,
  transferRecipients = [],
  getBaseAtkForLevel,
  onUseItem,
  onLearnScroll,
  onEquipItem,
  onUnequipSlot,
  onTransferItem,
  onTransferGold,
}) => {
  const [activeTab, setActiveTab] = useState<'items' | 'equip'>(initialTab);
  const [itemSubTab, setItemSubTab] = useState<ItemSubTab>('consumables');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedHeroId, setSelectedHeroId] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<GearSlot>('weapon');
  const [hoveredPreview, setHoveredPreview] = useState<LootItem | null | undefined>(undefined);
  const [transferOpenItemId, setTransferOpenItemId] = useState<string | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>('');
  const [transferQty, setTransferQty] = useState<number>(1);
  const [goldTransferOpen, setGoldTransferOpen] = useState(false);
  const [goldTransferTargetId, setGoldTransferTargetId] = useState<string>('');
  const [goldTransferAmount, setGoldTransferAmount] = useState<string>('10');

  const firstEligibleRecipient = useMemo(
    () =>
      transferRecipients.find((r) => !r.inCombat)?.controllerId ??
      transferRecipients[0]?.controllerId ??
      '',
    [transferRecipients]
  );

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setHoveredPreview(undefined);
      setTransferOpenItemId(null);
      setGoldTransferOpen(false);
      setTransferQty(1);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const consumables = useMemo(
    () => inventory.filter((e) => isConsumableItem(e.item)),
    [inventory]
  );
  const scrolls = useMemo(
    () => inventory.filter((e) => isSkillScrollItem(e.item)),
    [inventory]
  );
  const keyAndTreasure = useMemo(
    () => inventory.filter((e) => isKeyOrTreasureItem(e.item)),
    [inventory]
  );
  const weaponsInBag = useMemo(
    () => inventory.filter((e) => e.item.type === 'weapon'),
    [inventory]
  );
  const armorsInBag = useMemo(
    () => inventory.filter((e) => e.item.type === 'armor'),
    [inventory]
  );

  const visibleItems =
    itemSubTab === 'consumables'
      ? consumables
      : itemSubTab === 'scrolls'
      ? scrolls
      : keyAndTreasure;

  const selectedItem =
    visibleItems.find((e) => e.item.id === selectedItemId) ?? visibleItems[0] ?? null;

  const defaultHero =
    (multiplayerRole !== 'singleplayer'
      ? heroes.find((h) => h.controllerId === localControllerId)
      : undefined) ?? heroes[0];
  const selectedHero =
    heroes.find((h) => h.instanceId === selectedHeroId) ?? defaultHero ?? null;

  if (!open) return null;

  const selectedHeroGear = selectedHero ? equippedGear[selectedHero.sourceId] : undefined;
  const isManagedHero =
    multiplayerRole === 'singleplayer' || selectedHero?.controllerId === localControllerId;
  const selectedHeroCanManageGear =
    Boolean(selectedHero) && !inCombat && isManagedHero;
  const matchingGear = selectedSlot === 'weapon' ? weaponsInBag : armorsInBag;
  const equippedInSelectedSlot =
    selectedHeroGear?.[selectedSlot] ?? null;

  const selectedHeroBaseAtk = selectedHero
    ? getBaseAtkForLevel(selectedHero.level ?? 1)
    : 0;
  const statDiffPreview =
    selectedHero && hoveredPreview !== undefined
      ? previewGearChange(
          selectedHero,
          selectedHeroGear,
          selectedSlot,
          hoveredPreview,
          selectedHeroBaseAtk
        )
      : null;

  const isPartyOnlyConsumable = (item: LootItem) => {
    const blocks = item.useBlocks ?? [];
    return (
      blocks.length > 0 &&
      blocks.every(
        (b) =>
          'scope' in b &&
          (b.scope === 'all_heroes' ||
            b.scope === 'all_monsters' ||
            b.scope === 'ran_hero' ||
            b.scope === 'ran_monster' ||
            b.scope === 'ran_all')
      )
    );
  };

  const renderTransferDrawer = (entry: AwardedItem) => {
    if (
      multiplayerRole === 'singleplayer' ||
      transferRecipients.length === 0 ||
      !onTransferItem
    ) {
      return null;
    }
    const isExpanded = transferOpenItemId === entry.item.id;
    if (!isExpanded) {
      return (
        <button
          type="button"
          className="btn btn-sm"
          disabled={inCombat}
          title={inCombat ? 'Cannot transfer items during combat' : `Send ${entry.item.name} to a teammate`}
          onClick={() => {
            setTransferOpenItemId(entry.item.id);
            setTransferTargetId((prev) =>
              prev && transferRecipients.some((r) => r.controllerId === prev)
                ? prev
                : firstEligibleRecipient
            );
            setTransferQty(1);
          }}
        >
          <ArrowRightLeft size={12} /> Transfer
        </button>
      );
    }

    const effectiveTarget =
      transferRecipients.find((r) => r.controllerId === transferTargetId) ??
      transferRecipients.find((r) => !r.inCombat) ??
      transferRecipients[0];
    const safeQty = Math.max(1, Math.min(entry.quantity, Math.floor(transferQty || 1)));
    const targetInCombat = Boolean(effectiveTarget?.inCombat);
    const canSend = !inCombat && !targetInCombat && Boolean(effectiveTarget) && safeQty >= 1;

    return (
      <div
        style={{
          marginTop: 6,
          padding: '8px 10px',
          borderRadius: 8,
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#67e8f9' }}>
            Send {entry.item.name} to:
          </span>
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '2px 6px', fontSize: '0.68rem' }}
            onClick={() => setTransferOpenItemId(null)}
          >
            Cancel
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <select
            value={effectiveTarget?.controllerId ?? ''}
            onChange={(e) => setTransferTargetId(e.target.value)}
            style={{ fontSize: '0.74rem', padding: '4px 8px', flex: 1, minWidth: 140 }}
          >
            {transferRecipients.map((r) => (
              <option key={r.controllerId} value={r.controllerId} disabled={r.inCombat}>
                {r.displayName}
                {r.heroName ? ` (${r.heroName})` : ''}
                {r.inCombat ? ' — In Combat' : ''}
              </option>
            ))}
          </select>
          {entry.quantity > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input
                type="number"
                min={1}
                max={entry.quantity}
                value={safeQty}
                onChange={(e) =>
                  setTransferQty(Math.max(1, Math.min(entry.quantity, Math.floor(Number(e.target.value) || 1))))
                }
                style={{ width: 56, fontSize: '0.74rem', padding: '4px 6px' }}
              />
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '3px 7px', fontSize: '0.68rem' }}
                onClick={() => setTransferQty(entry.quantity)}
              >
                All ({entry.quantity})
              </button>
            </div>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={!canSend}
            onClick={() => {
              if (!canSend || !effectiveTarget) return;
              onTransferItem(effectiveTarget.controllerId, entry.item.id, safeQty);
              setTransferOpenItemId(null);
            }}
          >
            <Send size={12} /> Send ×{safeQty}
          </button>
        </div>
        {targetInCombat && (
          <div style={{ fontSize: '0.7rem', color: '#fca5a5' }}>
            Cannot send while {effectiveTarget?.displayName} is in combat.
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'rgba(5, 8, 15, 0.82)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 10,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: 'min(900px, 100%)',
          height: 'min(540px, calc(100dvh - 20px))',
          maxHeight: 'calc(100dvh - 20px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: '12px 14px',
          background: 'linear-gradient(155deg, rgba(16, 22, 36, 0.99) 0%, rgba(10, 14, 24, 0.99) 100%)',
          border: '2px solid rgba(56, 189, 248, 0.5)',
          boxShadow: '0 22px 54px rgba(0, 0, 0, 0.85)',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Items / Equip Tabs + Gold + Close */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            paddingBottom: 8,
            borderBottom: '1px solid rgba(148, 163, 184, 0.22)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                fontWeight: 900,
                fontSize: '0.96rem',
                letterSpacing: '0.06em',
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                marginRight: 4,
              }}
            >
              <Briefcase size={16} color="var(--cyan)" />{' '}
              {multiplayerRole !== 'singleplayer' ? 'MY BAG & EQUIP' : 'PARTY MENU'}
            </span>
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'items' ? 'btn-primary' : ''}`}
              style={{
                fontWeight: 800,
                letterSpacing: '0.04em',
                padding: '5px 14px',
              }}
              onClick={() => {
                setActiveTab('items');
                setHoveredPreview(undefined);
                setTransferOpenItemId(null);
              }}
            >
              <FlaskConical size={13} /> Items
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'equip' ? 'btn-primary' : ''}`}
              style={{
                fontWeight: 800,
                letterSpacing: '0.04em',
                padding: '5px 14px',
                borderColor: activeTab === 'equip' ? undefined : 'rgba(250, 204, 21, 0.35)',
              }}
              onClick={() => {
                setActiveTab('equip');
                setHoveredPreview(undefined);
                setTransferOpenItemId(null);
              }}
            >
              <Swords size={13} color={activeTab === 'equip' ? undefined : 'var(--gold)'} /> Equip
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-gold">
              <Coins size={12} /> {partyGold}g
            </span>
            {multiplayerRole !== 'singleplayer' &&
              transferRecipients.length > 0 &&
              onTransferGold && (
                <button
                  type="button"
                  className={`btn btn-sm ${goldTransferOpen ? 'btn-primary' : ''}`}
                  disabled={inCombat || partyGold <= 0}
                  title={
                    inCombat
                      ? 'Cannot transfer Gold during combat'
                      : partyGold <= 0
                      ? 'No Gold available to transfer'
                      : 'Send Gold to a teammate'
                  }
                  onClick={() => {
                    setGoldTransferOpen((v) => {
                      const next = !v;
                      if (next) {
                        setGoldTransferTargetId((prev) =>
                          prev && transferRecipients.some((r) => r.controllerId === prev)
                            ? prev
                            : firstEligibleRecipient
                        );
                        setGoldTransferAmount(String(Math.min(10, Math.max(1, partyGold))));
                      }
                      return next;
                    });
                  }}
                >
                  <ArrowRightLeft size={12} /> Transfer Gold
                </button>
              )}
            <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close Party Menu">
              <X size={14} /> Close
            </button>
          </div>
        </div>

        {/* Inline Multiplayer Gold Transfer Bar */}
        {multiplayerRole !== 'singleplayer' &&
          goldTransferOpen &&
          transferRecipients.length > 0 &&
          onTransferGold &&
          (() => {
            const effectiveTarget =
              transferRecipients.find((r) => r.controllerId === goldTransferTargetId) ??
              transferRecipients.find((r) => !r.inCombat) ??
              transferRecipients[0];
            const parsedAmt = Math.floor(Number(goldTransferAmount));
            const targetInCombat = Boolean(effectiveTarget?.inCombat);
            const canSendGold =
              !inCombat &&
              !targetInCombat &&
              Boolean(effectiveTarget) &&
              Number.isInteger(parsedAmt) &&
              parsedAmt > 0 &&
              parsedAmt <= partyGold;
            return (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(250, 204, 21, 0.08)',
                  border: '1px solid rgba(250, 204, 21, 0.35)',
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#fde047' }}>
                  Send Gold to:
                </span>
                <select
                  value={effectiveTarget?.controllerId ?? ''}
                  onChange={(e) => setGoldTransferTargetId(e.target.value)}
                  style={{ fontSize: '0.76rem', padding: '4px 8px' }}
                >
                  {transferRecipients.map((r) => (
                    <option
                      key={r.controllerId}
                      value={r.controllerId}
                      disabled={r.inCombat}
                    >
                      {r.displayName}
                      {r.heroName ? ` (${r.heroName})` : ''}
                      {r.inCombat ? ' — In Combat' : ''}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, partyGold)}
                  value={goldTransferAmount}
                  onChange={(e) => setGoldTransferAmount(e.target.value)}
                  style={{ width: 80, fontSize: '0.78rem', padding: '4px 8px' }}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={partyGold < 2}
                  onClick={() => setGoldTransferAmount(String(Math.max(1, Math.floor(partyGold / 2))))}
                >
                  Half
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={partyGold <= 0}
                  onClick={() => setGoldTransferAmount(String(partyGold))}
                >
                  All
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={!canSendGold}
                  onClick={() => {
                    if (!canSendGold || !effectiveTarget) return;
                    onTransferGold(effectiveTarget.controllerId, parsedAmt);
                    setGoldTransferOpen(false);
                  }}
                >
                  <Send size={12} /> Send
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setGoldTransferOpen(false)}
                >
                  Cancel
                </button>
                {targetInCombat && (
                  <span style={{ fontSize: '0.72rem', color: '#fca5a5' }}>
                    Recipient is currently in combat.
                  </span>
                )}
              </div>
            );
          })()}

        {/* ITEMS TAB */}
        {activeTab === 'items' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, flex: 1 }}>
            {/* Item Sub-Category Tabs */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
              <button
                type="button"
                className={`btn btn-sm ${itemSubTab === 'consumables' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setItemSubTab('consumables');
                  setSelectedItemId('');
                  setTransferOpenItemId(null);
                }}
              >
                <FlaskConical size={12} /> Consumables ({consumables.reduce((s, e) => s + e.quantity, 0)})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${itemSubTab === 'scrolls' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setItemSubTab('scrolls');
                  setSelectedItemId('');
                  setTransferOpenItemId(null);
                }}
              >
                <BookOpen size={12} /> Skill Scrolls ({scrolls.reduce((s, e) => s + e.quantity, 0)})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${itemSubTab === 'key_treasure' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setItemSubTab('key_treasure');
                  setSelectedItemId('');
                  setTransferOpenItemId(null);
                }}
              >
                <KeyRound size={12} /> Key &amp; Treasure ({keyAndTreasure.reduce((s, e) => s + e.quantity, 0)})
              </button>
            </div>

            {/* 2-Column Split: Item List Left | Contextual Action Side Panel Right */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gridAutoRows: 'minmax(0, 1fr)',
                gap: 10,
                minHeight: 0,
                flex: 1,
                overflow: 'hidden',
              }}
            >
              {/* Left Column: Item List */}
              <div
                style={{
                  borderRadius: 10,
                  border: '1px solid rgba(148, 163, 184, 0.22)',
                  background: 'rgba(15, 23, 42, 0.55)',
                  padding: 8,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  minHeight: 0,
                  height: '100%',
                  boxSizing: 'border-box',
                }}
              >
                {visibleItems.length === 0 ? (
                  <div style={{ margin: 'auto', padding: 14, fontSize: '0.8rem', color: 'var(--muted)', textAlign: 'center' }}>
                    {itemSubTab === 'consumables'
                      ? 'No consumable items in your bag.'
                      : itemSubTab === 'scrolls'
                      ? 'No Skill Scrolls carried right now.'
                      : 'No Key Items or Treasures in bag.'}
                    {(weaponsInBag.length > 0 || armorsInBag.length > 0) && (
                      <div style={{ marginTop: 8, color: '#fde047', fontSize: '0.75rem' }}>
                        Tip: Weapons &amp; Armor live in the <strong>Equip</strong> tab!
                      </div>
                    )}
                  </div>
                ) : (
                  visibleItems.map((entry) => {
                    const isSelected = selectedItem?.item.id === entry.item.id;
                    const rarityColor = RARITY_COLORS[entry.item.rarity] ?? '#94a3b8';
                    return (
                      <button
                        key={entry.item.id}
                        type="button"
                        onClick={() => setSelectedItemId(entry.item.id)}
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: isSelected
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'rgba(255, 255, 255, 0.03)',
                          border: isSelected
                            ? '1px solid var(--cyan)'
                            : '1px solid rgba(148, 163, 184, 0.16)',
                          color: '#f8fafc',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                background: rarityColor,
                                display: 'inline-block',
                                flexShrink: 0,
                              }}
                            />
                            <strong style={{ fontSize: '0.84rem' }}>{entry.item.name}</strong>
                          </div>
                          <div
                            style={{
                              fontSize: '0.72rem',
                              color: '#94a3b8',
                              marginTop: 2,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isSkillScrollItem(entry.item) && entry.item.teachesSkill
                              ? `Teaches: ${entry.item.teachesSkill.name}`
                              : entry.item.useBlocks && entry.item.useBlocks.length > 0
                              ? summarizeOutcomeRange(entry.item.useBlocks)
                              : entry.item.description || 'Item'}
                          </div>
                        </div>
                        <span className="badge" style={{ fontSize: '0.72rem', flexShrink: 0 }}>
                          ×{entry.quantity}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Column: Contextual Side Picker / Inspector */}
              <div
                style={{
                  borderRadius: 10,
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  background: 'rgba(15, 23, 42, 0.68)',
                  padding: 10,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  minHeight: 0,
                  height: '100%',
                  boxSizing: 'border-box',
                }}
              >
                {!selectedItem ? (
                  <div style={{ margin: 'auto', fontSize: '0.82rem', color: 'var(--muted)', textAlign: 'center' }}>
                    Select an item on the left to inspect or use it.
                  </div>
                ) : (
                  <>
                    <div style={{ borderBottom: '1px solid rgba(148, 163, 184, 0.18)', paddingBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.96rem', color: '#f8fafc' }}>{selectedItem.item.name}</strong>
                        <span
                          className="badge"
                          style={{
                            fontSize: '0.68rem',
                            color: RARITY_COLORS[selectedItem.item.rarity] ?? '#94a3b8',
                            borderColor: RARITY_COLORS[selectedItem.item.rarity] ?? '#94a3b8',
                            textTransform: 'capitalize',
                          }}
                        >
                          {selectedItem.item.rarity}
                        </span>
                      </div>
                      {selectedItem.item.description && (
                        <div style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: 4 }}>
                          {selectedItem.item.description}
                        </div>
                      )}
                      {isConsumableItem(selectedItem.item) && selectedItem.item.useBlocks && selectedItem.item.useBlocks.length > 0 && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--gold)', marginTop: 4 }}>
                          Effect: {summarizeOutcomeRange(selectedItem.item.useBlocks)}
                        </div>
                      )}
                    </div>

                    {/* Consumable Hero Picker right next to item */}
                    {isConsumableItem(selectedItem.item) && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {isPartyOnlyConsumable(selectedItem.item) ? (
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => onUseItem(selectedItem)}
                          >
                            <Sparkles size={14} /> Use {selectedItem.item.name} on Party
                          </button>
                        ) : (
                          <>
                            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#67e8f9' }}>
                              Use on Hero:
                            </div>
                            {heroes.map((h) => {
                              const hpPct = h.maxHp > 0 ? Math.max(0, Math.min(100, (h.currentHp / h.maxHp) * 100)) : 0;
                              const spMax = h.maxSp ?? 100;
                              const spCur = h.currentSp ?? spMax;
                              const spPct = computeSpBarPct(spCur, spMax, h.minSp ?? 0);
                              const manaMax = h.maxMana ?? 50;
                              const manaCur = h.currentMana ?? manaMax;
                              const manaPct = manaMax > 0 ? Math.max(0, Math.min(100, (manaCur / manaMax) * 100)) : 0;
                              return (
                                <div
                                  key={h.instanceId}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    padding: '6px 8px',
                                    borderRadius: 8,
                                    background: 'rgba(255, 255, 255, 0.03)',
                                    border: '1px solid rgba(148, 163, 184, 0.18)',
                                  }}
                                >
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: '0.78rem' }}>
                                      <strong>{h.name}</strong>
                                      <span style={{ color: '#cbd5e1', fontSize: '0.73rem' }}>
                                        HP {h.currentHp}/{h.maxHp} • SP {spCur}/{spMax} • MP {manaCur}/{manaMax}
                                      </span>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
                                      <div className="hp-bar-bg" style={{ height: 4 }}>
                                        <div className="hp-bar-fill" style={{ width: `${hpPct}%` }} />
                                      </div>
                                      <div className="hp-bar-bg" style={{ height: 4 }}>
                                        <div className="hp-bar-fill" style={{ width: `${spPct}%`, background: '#38bdf8' }} />
                                      </div>
                                      <div className="hp-bar-bg" style={{ height: 4 }}>
                                        <div style={{ width: `${manaPct}%`, height: '100%', background: '#a855f7', borderRadius: 999 }} />
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-primary"
                                    onClick={() => onUseItem(selectedItem, h.instanceId)}
                                  >
                                    Use
                                  </button>
                                </div>
                              );
                            })}
                          </>
                        )}
                      </div>
                    )}

                    {/* Skill Scroll Picker right next to scroll */}
                    {isSkillScrollItem(selectedItem.item) && selectedItem.item.teachesSkill && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {inCombat && (
                          <div style={{ fontSize: '0.75rem', color: '#fca5a5' }}>
                            Skill Scrolls can only be studied outside of combat.
                          </div>
                        )}
                        <div
                          style={{
                            padding: '6px 8px',
                            borderRadius: 6,
                            background: 'rgba(168, 85, 247, 0.12)',
                            border: '1px solid rgba(168, 85, 247, 0.4)',
                            fontSize: '0.76rem',
                          }}
                        >
                          <div style={{ fontWeight: 800, color: '#e9d5ff' }}>
                            Taught Skill: {selectedItem.item.teachesSkill.name}
                          </div>
                          <div style={{ color: '#cbd5e1', marginTop: 2 }}>
                            {selectedItem.item.teachesSkill.description}
                          </div>
                          <div style={{ color: '#fde047', marginTop: 2 }}>
                            {summarizeOutcomeRange(selectedItem.item.teachesSkill.blocks)}
                          </div>
                        </div>

                        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#e9d5ff' }}>
                          Teach Skill to:
                        </div>
                        {heroes.map((h) => {
                          const sk = selectedItem.item.teachesSkill!;
                          const allowed = selectedItem.item.allowedHeroIds;
                          const compatible = !allowed || allowed.length === 0 || allowed.includes(h.sourceId);
                          const known = h.skills.some(
                            (s) => s.id === sk.id || s.name.toLowerCase() === sk.name.toLowerCase()
                          );
                          return (
                            <div
                              key={h.instanceId}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '6px 8px',
                                borderRadius: 8,
                                background: 'rgba(255, 255, 255, 0.03)',
                                border: '1px solid rgba(148, 163, 184, 0.18)',
                              }}
                            >
                              <div style={{ fontSize: '0.78rem' }}>
                                <strong>{h.name}</strong>{' '}
                                <span style={{ color: '#94a3b8' }}>Lv.{h.level ?? 1}</span>
                                {!compatible && (
                                  <span style={{ color: '#fca5a5', marginLeft: 6, fontSize: '0.7rem' }}>
                                    (Incompatible)
                                  </span>
                                )}
                                {compatible && known && (
                                  <span style={{ color: '#4ade80', marginLeft: 6, fontSize: '0.7rem' }}>
                                    (Already Known)
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                disabled={inCombat || !compatible || known}
                                onClick={() => onLearnScroll(selectedItem, h.instanceId)}
                              >
                                Learn
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Key / Treasure Inspector */}
                    {isKeyOrTreasureItem(selectedItem.item) && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.78rem', color: '#cbd5e1' }}>
                        <span className="badge badge-purple" style={{ alignSelf: 'flex-start' }}>
                          {selectedItem.item.type === 'quest' ? 'Quest Key Item' : 'Treasure'}
                        </span>
                        <p style={{ margin: 0, color: '#94a3b8' }}>
                          {selectedItem.item.type === 'quest'
                            ? 'Required for unlocking sealed doors or advancing story events. Cannot be consumed from bag.'
                            : 'Valuable relic or treasure carried by the party.'}
                        </p>
                      </div>
                    )}

                    {/* Multiplayer Transfer Controls */}
                    {multiplayerRole !== 'singleplayer' &&
                      transferRecipients.length > 0 &&
                      onTransferItem && (
                        <div style={{ borderTop: '1px solid rgba(148, 163, 184, 0.18)', paddingTop: 8, marginTop: 'auto' }}>
                          {renderTransferDrawer(selectedItem)}
                        </div>
                      )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* EQUIP TAB */}
        {activeTab === 'equip' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, flex: 1 }}>
            {inCombat && (
              <div
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fca5a5',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                Equipment cannot be changed or unequipped during combat.
              </div>
            )}

            {/* Hero Selector Bar */}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2, flexShrink: 0 }}>
              {heroes.map((h) => {
                const isSelected = selectedHero?.instanceId === h.instanceId;
                const g = equippedGear[h.sourceId];
                const isLockedOtherPeer =
                  multiplayerRole !== 'singleplayer' && h.controllerId !== localControllerId;
                return (
                  <button
                    key={h.instanceId}
                    type="button"
                    onClick={() => {
                      setSelectedHeroId(h.instanceId);
                      setHoveredPreview(undefined);
                    }}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: isSelected
                        ? 'rgba(250, 204, 21, 0.16)'
                        : 'rgba(255, 255, 255, 0.03)',
                      border: isSelected
                        ? '1px solid var(--gold)'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      textAlign: 'left',
                      minWidth: 155,
                      flexShrink: 0,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                      <strong>{h.name}</strong>
                      <span style={{ color: 'var(--gold)', fontSize: '0.72rem', fontWeight: 700 }}>
                        Lv.{h.level ?? 1}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: 2 }}>
                      ATK +{h.atkBonus ?? getBaseAtkForLevel(h.level ?? 1)} • AC {h.ac}
                      {isLockedOtherPeer ? ' (Ally)' : ''}
                    </div>
                    <div style={{ fontSize: '0.66rem', color: '#fde68a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      ⚔ {g?.weapon?.name ?? 'None'} • 🛡 {g?.armor?.name ?? 'None'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 2-Column Split: Left = Hero Slots + Stats | Right = Contextual Gear Picker */}
            {selectedHero && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                  gridAutoRows: 'minmax(0, 1fr)',
                  gap: 10,
                  minHeight: 0,
                  flex: 1,
                  overflow: 'hidden',
                }}
              >
                {/* Left Column: Weapon & Armor Slots + Live Stat Box */}
                <div
                  style={{
                    borderRadius: 10,
                    border: '1px solid rgba(250, 204, 21, 0.28)',
                    background: 'rgba(15, 23, 42, 0.6)',
                    padding: 10,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    minHeight: 0,
                    height: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#fde047', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {selectedHero.name}&apos;s Equipment Slots
                  </div>
                  {multiplayerRole !== 'singleplayer' && !isManagedHero && (
                    <div
                      style={{
                        fontSize: '0.72rem',
                        color: '#fcd34d',
                        background: 'rgba(250, 204, 21, 0.08)',
                        border: '1px solid rgba(250, 204, 21, 0.25)',
                        borderRadius: 6,
                        padding: '5px 8px',
                      }}
                    >
                      View only — only {selectedHero.name}&apos;s player can manage their gear. Use Transfer to send them spare gear.
                    </div>
                  )}

                  {/* Weapon Slot */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedSlot('weapon');
                      setHoveredPreview(undefined);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSlot('weapon');
                        setHoveredPreview(undefined);
                      }
                    }}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background:
                        selectedSlot === 'weapon'
                          ? 'rgba(250, 204, 21, 0.14)'
                          : 'rgba(255, 255, 255, 0.03)',
                      border:
                        selectedSlot === 'weapon'
                          ? '1px solid var(--gold)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: '#fca5a5', fontWeight: 700 }}>
                        <Swords size={12} /> WEAPON SLOT
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.86rem', color: selectedHeroGear?.weapon ? '#f8fafc' : '#64748b', marginTop: 2 }}>
                        {selectedHeroGear?.weapon ? selectedHeroGear.weapon.name : 'Empty (Unarmed)'}
                      </div>
                      {selectedHeroGear?.weapon && (
                        <div style={{ fontSize: '0.7rem', color: '#cbd5e1' }}>
                          +{getWeaponAtkBonus(selectedHeroGear.weapon)} ATK
                        </div>
                      )}
                    </div>
                    {selectedHeroGear?.weapon && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        disabled={!selectedHeroCanManageGear}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipSlot(selectedHero.instanceId, 'weapon');
                          setHoveredPreview(undefined);
                        }}
                      >
                        Unequip
                      </button>
                    )}
                  </div>

                  {/* Armor Slot */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedSlot('armor');
                      setHoveredPreview(undefined);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSlot('armor');
                        setHoveredPreview(undefined);
                      }
                    }}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      background:
                        selectedSlot === 'armor'
                          ? 'rgba(56, 189, 248, 0.14)'
                          : 'rgba(255, 255, 255, 0.03)',
                      border:
                        selectedSlot === 'armor'
                          ? '1px solid var(--cyan)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: '#67e8f9', fontWeight: 700 }}>
                        <Shield size={12} /> ARMOR SLOT
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.86rem', color: selectedHeroGear?.armor ? '#f8fafc' : '#64748b', marginTop: 2 }}>
                        {selectedHeroGear?.armor ? selectedHeroGear.armor.name : 'Empty (Unarmored)'}
                      </div>
                      {selectedHeroGear?.armor && (
                        <div style={{ fontSize: '0.7rem', color: '#cbd5e1' }}>
                          +{getArmorAcBonus(selectedHeroGear.armor)} AC
                        </div>
                      )}
                    </div>
                    {selectedHeroGear?.armor && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        disabled={!selectedHeroCanManageGear}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipSlot(selectedHero.instanceId, 'armor');
                          setHoveredPreview(undefined);
                        }}
                      >
                        Unequip
                      </button>
                    )}
                  </div>

                  {/* Hero Combat Stats & Live Preview Box */}
                  <div
                    style={{
                      marginTop: 'auto',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(2, 6, 23, 0.55)',
                      border: '1px solid rgba(148, 163, 184, 0.2)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      fontSize: '0.76rem',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#94a3b8', fontSize: '0.7rem', textTransform: 'uppercase' }}>
                      Combat Stats
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>HP / SP</span>
                      <strong>
                        {selectedHero.currentHp}/{selectedHero.maxHp} • {selectedHero.currentSp ?? 100}/{selectedHero.maxSp ?? 100}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Attack Bonus</span>
                      <strong>
                        +{selectedHero.atkBonus ?? selectedHeroBaseAtk}
                        {statDiffPreview && statDiffPreview.atkDelta !== 0 && (
                          <span
                            style={{
                              marginLeft: 6,
                              color: statDiffPreview.atkDelta > 0 ? '#4ade80' : '#f87171',
                            }}
                          >
                            → +{statDiffPreview.nextAtk} ({formatDelta(statDiffPreview.atkDelta)})
                          </span>
                        )}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Armor Class (AC)</span>
                      <strong>
                        {selectedHero.ac}
                        {statDiffPreview && statDiffPreview.acDelta !== 0 && (
                          <span
                            style={{
                              marginLeft: 6,
                              color: statDiffPreview.acDelta > 0 ? '#4ade80' : '#f87171',
                            }}
                          >
                            → {statDiffPreview.nextAc} ({formatDelta(statDiffPreview.acDelta)})
                          </span>
                        )}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Right Column: Contextual Matching Gear Picker */}
                <div
                  style={{
                    borderRadius: 10,
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    background: 'rgba(15, 23, 42, 0.68)',
                    padding: 10,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    minHeight: 0,
                    height: '100%',
                    boxSizing: 'border-box',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#f8fafc' }}>
                    {selectedSlot === 'weapon'
                      ? `Available Weapons (${weaponsInBag.reduce((s, e) => s + e.quantity, 0)})`
                      : `Available Armor (${armorsInBag.reduce((s, e) => s + e.quantity, 0)})`}
                  </div>

                  {/* Quick Unequip row when slot already holds gear */}
                  {equippedInSelectedSlot && (() => {
                    const diff = previewGearChange(
                      selectedHero,
                      selectedHeroGear,
                      selectedSlot,
                      null,
                      selectedHeroBaseAtk
                    );
                    const deltaStr =
                      selectedSlot === 'weapon'
                        ? `ATK +${diff.currentAtk} → +${diff.nextAtk} (${formatDelta(diff.atkDelta)})`
                        : `AC ${diff.currentAc} → ${diff.nextAc} (${formatDelta(diff.acDelta)})`;
                    return (
                      <div
                        onMouseEnter={() => setHoveredPreview(null)}
                        onMouseLeave={() => setHoveredPreview(undefined)}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 8,
                          background: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fecaca' }}>
                            Remove {equippedInSelectedSlot.name}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#fca5a5' }}>{deltaStr}</div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          disabled={!selectedHeroCanManageGear}
                          onClick={() => {
                            onUnequipSlot(selectedHero.instanceId, selectedSlot);
                            setHoveredPreview(undefined);
                          }}
                        >
                          Unequip
                        </button>
                      </div>
                    );
                  })()}

                  {matchingGear.length === 0 ? (
                    <div style={{ margin: 'auto', padding: 14, fontSize: '0.78rem', color: 'var(--muted)', textAlign: 'center' }}>
                      No spare {selectedSlot === 'weapon' ? 'weapons' : 'armor'} in{' '}
                      {multiplayerRole !== 'singleplayer' ? 'your bag' : 'the party bag'}.
                    </div>
                  ) : (
                    matchingGear.map((entry) => {
                      const diff = previewGearChange(
                        selectedHero,
                        selectedHeroGear,
                        selectedSlot,
                        entry.item,
                        selectedHeroBaseAtk
                      );
                      const statDelta = selectedSlot === 'weapon' ? diff.atkDelta : diff.acDelta;
                      const statText =
                        selectedSlot === 'weapon'
                          ? `ATK +${diff.currentAtk} → +${diff.nextAtk} (${formatDelta(diff.atkDelta)})`
                          : `AC ${diff.currentAc} → ${diff.nextAc} (${formatDelta(diff.acDelta)})`;
                      const deltaColor =
                        statDelta > 0 ? '#4ade80' : statDelta < 0 ? '#f87171' : '#94a3b8';

                      return (
                        <div
                          key={entry.item.id}
                          onMouseEnter={() => setHoveredPreview(entry.item)}
                          onMouseLeave={() => setHoveredPreview(undefined)}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(148, 163, 184, 0.18)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: '0.82rem', color: '#f8fafc' }}>
                                  {entry.item.name}
                                </strong>
                                <span className="badge" style={{ fontSize: '0.66rem' }}>
                                  ×{entry.quantity}
                                </span>
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    color: selectedSlot === 'weapon' ? '#fca5a5' : '#67e8f9',
                                  }}
                                >
                                  {selectedSlot === 'weapon'
                                    ? `+${getWeaponAtkBonus(entry.item)} ATK`
                                    : `+${getArmorAcBonus(entry.item)} AC`}
                                </span>
                              </div>
                              {entry.item.description && (
                                <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: 2 }}>
                                  {entry.item.description}
                                </div>
                              )}
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: deltaColor, marginTop: 3 }}>
                                {statText}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                              {renderTransferDrawer(entry)}
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                disabled={!selectedHeroCanManageGear}
                                onClick={() => {
                                  onEquipItem(entry, selectedHero.instanceId);
                                  setHoveredPreview(undefined);
                                }}
                              >
                                {equippedInSelectedSlot ? 'Swap' : 'Equip'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
