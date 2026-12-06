import React, { useState } from 'react';
import { Coins, Lock, PackageOpen, Plus, Sparkles, Trash2, Unlock } from 'lucide-react';
import type { AwardedItem, Character, Chest, ItemRarity, ItemType, LootItem, SessionLogEntry, Skill, SkillAttackType, SkillTarget } from '../types/scenario';
import { openChest } from '../engine/loot';
import { rollDice } from '../engine/dice';
import { EffectBuilder } from './EffectBuilder';
import { nextBlockId } from '../engine/scriptCodec';

interface ChestManagerProps {
  chests: Chest[];
  characters?: Character[];
  partyGold: number;
  inventory: AwardedItem[];
  onChangeChests: (chests: Chest[]) => void;
  onAwardLoot: (gold: number, items: AwardedItem[]) => void;
  onLog: (entry: Omit<SessionLogEntry, 'id' | 'timestamp'>) => void;
}

function makeBlankItem(): LootItem {
  return {
    id: `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: 'Healing Herb',
    type: 'consumable',
    rarity: 'common',
    description: 'A restorative herb.',
    quantityMin: 1,
    quantityMax: 2,
    dropChance: 100,
    useBlocks: [],
  };
}

function makeDefaultScrollSkill(): Skill {
  return {
    id: `sk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: 'Arcane Surge',
    description: 'Learned from a Skill Scroll.',
    target: 'single_monster',
    attackType: 'magic',
    spCost: 0,
    manaCost: 10,
    blocks: [{ id: nextBlockId('dmg'), type: 'damage', min: 10, max: 16, scope: 'target' }],
  };
}

export const ChestManager: React.FC<ChestManagerProps> = ({
  chests,
  characters = [],
  partyGold,
  inventory,
  onChangeChests,
  onAwardLoot,
  onLog,
}) => {
  const [selectedId, setSelectedId] = useState<string>(chests[0]?.id ?? '');
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const activeChest = chests.find((c) => c.id === selectedId) ?? chests[0];

  const addChest = () => {
    const id = `chest_${Date.now().toString(36)}`;
    const next: Chest = {
      id,
      name: 'Oak Treasure Chest',
      description: 'A sturdy chest bound in brass.',
      locked: false,
      lockDc: 12,
      goldRange: { min: 10, max: 30 },
      items: [makeBlankItem()],
    };
    onChangeChests([...chests, next]);
    setSelectedId(id);
  };

  const updateChest = (updated: Chest) => {
    onChangeChests(chests.map((c) => (c.id === updated.id ? updated : c)));
  };

  const deleteChest = (id: string) => {
    const filtered = chests.filter((c) => c.id !== id);
    onChangeChests(filtered);
    setSelectedId(filtered[0]?.id ?? '');
  };

  const handleOpenChest = (chest: Chest, bypassLock = false) => {
    setLockMessage(null);
    if (chest.locked && !bypassLock) {
      const dc = chest.lockDc ?? 12;
      const roll = rollDice(20, 1, 0, 'normal', dc);
      onLog({
        category: 'dice_luck',
        title: `Lockpick Luck Check: ${chest.name}`,
        details: [`Rolled d20: ${roll.total} vs DC ${dc} -> ${roll.success ? 'UNLOCKED!' : 'STILL LOCKED'}`],
      });
      if (!roll.success) {
        setLockMessage(`Lockpick roll ${roll.total} failed (needed DC ${dc}). Try again or force open!`);
        return;
      }
    }

    const res = openChest(chest);
    onAwardLoot(res.gold, res.items);
    const itemLines =
      res.items.length > 0
        ? res.items.map((it) => `+${it.quantity}x ${it.item.name} (${it.item.rarity})`)
        : ['No items dropped this time.'];
    onLog({
      category: 'loot_chest',
      title: `Opened Chest: ${chest.name}`,
      details: [`+${res.gold} Gold`, ...itemLines],
    });
    setLockMessage(`Opened! Found ${res.gold} Gold and ${res.items.length} item stack(s).`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="badge badge-gold"><Coins size={13} /> Party Gold: {partyGold}</span>
          <span className="badge badge-cyan">Looted Items: {inventory.reduce((sum, i) => sum + i.quantity, 0)}</span>
        </div>
        <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
          Customize chests & item effects below, then open them in-session.
        </div>
      </div>

      <div className="split-layout">
        <div className="card split-sidebar-list">
          <button type="button" className="btn btn-primary btn-sm" onClick={addChest}>
            <Plus size={14} /> Add Chest
          </button>
          {chests.map((c) => (
            <button
              key={c.id}
              type="button"
              className="btn"
              style={{
                justifyContent: 'space-between',
                borderColor: c.id === activeChest?.id ? 'var(--gold)' : undefined,
                background: c.id === activeChest?.id ? 'var(--gold-soft)' : undefined,
              }}
              onClick={() => {
                setSelectedId(c.id);
                setLockMessage(null);
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
              {c.locked ? <Lock size={13} color="var(--gold)" /> : <Unlock size={13} color="var(--emerald)" />}
            </button>
          ))}
        </div>

        {activeChest ? (
          <div className="card split-main-pane" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3 style={{ margin: 0 }}>{activeChest.name}</h3>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => handleOpenChest(activeChest, false)}>
                  <PackageOpen size={14} /> {activeChest.locked ? 'Roll Luck & Open' : 'Open Chest'}
                </button>
                {activeChest.locked && (
                  <button type="button" className="btn btn-sm" onClick={() => handleOpenChest(activeChest, true)}>
                    Force Open
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-danger" onClick={() => deleteChest(activeChest.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            {lockMessage && (
              <div className="badge badge-gold" style={{ padding: '6px 10px', borderRadius: 6 }}>
                {lockMessage}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Chest Name</label>
                <input
                  style={{ width: '100%' }}
                  value={activeChest.name}
                  onChange={(e) => updateChest({ ...activeChest, name: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Gold Min</label>
                <input
                  type="number"
                  style={{ width: '100%' }}
                  value={activeChest.goldRange.min}
                  onChange={(e) =>
                    updateChest({
                      ...activeChest,
                      goldRange: { ...activeChest.goldRange, min: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Gold Max</label>
                <input
                  type="number"
                  style={{ width: '100%' }}
                  value={activeChest.goldRange.max}
                  onChange={(e) =>
                    updateChest({
                      ...activeChest,
                      goldRange: { ...activeChest.goldRange, max: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 18 }}>
                <input
                  type="checkbox"
                  checked={activeChest.locked}
                  onChange={(e) => updateChest({ ...activeChest, locked: e.target.checked })}
                />
                <span style={{ fontSize: '0.85rem' }}>Locked</span>
                {activeChest.locked && (
                  <input
                    type="number"
                    style={{ width: 64 }}
                    value={activeChest.lockDc ?? 12}
                    onChange={(e) => updateChest({ ...activeChest, lockDc: Number(e.target.value) })}
                    title="Lock DC"
                  />
                )}
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Description</label>
              <input
                style={{ width: '100%' }}
                value={activeChest.description}
                onChange={(e) => updateChest({ ...activeChest, description: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={15} color="var(--gold)" /> Custom Loot Items ({activeChest.items.length})
              </h4>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => updateChest({ ...activeChest, items: [...activeChest.items, makeBlankItem()] })}
              >
                <Plus size={13} /> Add Loot Item
              </button>
            </div>

            {activeChest.items.map((item, idx) => {
              const updateItem = (updated: LootItem) => {
                const next = [...activeChest.items];
                next[idx] = updated;
                updateChest({ ...activeChest, items: next });
              };

              return (
                <div key={item.id} className="card" style={{ background: 'var(--surface-2)' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1 }}>
                      <input
                        style={{ minWidth: 150, fontWeight: 600 }}
                        value={item.name}
                        onChange={(e) => updateItem({ ...item, name: e.target.value })}
                        placeholder="Item Name"
                      />
                      <select
                        value={item.type}
                        onChange={(e) => {
                          const nextType = e.target.value as ItemType;
                          updateItem({
                            ...item,
                            type: nextType,
                            teachesSkill:
                              nextType === 'scroll'
                                ? item.teachesSkill ?? makeDefaultScrollSkill()
                                : item.teachesSkill,
                          });
                        }}
                      >
                        <option value="consumable">Consumable</option>
                        <option value="scroll">Skill Scroll</option>
                        <option value="weapon">Weapon</option>
                        <option value="armor">Armor</option>
                        <option value="treasure">Treasure</option>
                        <option value="quest">Quest</option>
                      </select>
                      <select
                        value={item.rarity}
                        onChange={(e) => updateItem({ ...item, rarity: e.target.value as ItemRarity })}
                      >
                        <option value="common">Common</option>
                        <option value="uncommon">Uncommon</option>
                        <option value="rare">Rare</option>
                        <option value="epic">Epic</option>
                        <option value="legendary">Legendary</option>
                      </select>
                      {item.type === 'weapon' && (
                        <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          Atk +
                          <input
                            type="number"
                            style={{ width: 52 }}
                            value={item.atkBonus ?? 3}
                            onChange={(e) => updateItem({ ...item, atkBonus: Number(e.target.value) })}
                          />
                        </label>
                      )}
                      {item.type === 'armor' && (
                        <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          AC +
                          <input
                            type="number"
                            style={{ width: 52 }}
                            value={item.acBonus ?? 2}
                            onChange={(e) => updateItem({ ...item, acBonus: Number(e.target.value) })}
                          />
                        </label>
                      )}
                      <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        Qty
                        <input
                          type="number"
                          style={{ width: 48 }}
                          value={item.quantityMin}
                          onChange={(e) => updateItem({ ...item, quantityMin: Number(e.target.value) })}
                        />
                        –
                        <input
                          type="number"
                          style={{ width: 48 }}
                          value={item.quantityMax}
                          onChange={(e) => updateItem({ ...item, quantityMax: Number(e.target.value) })}
                        />
                      </label>
                      <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        Drop %
                        <input
                          type="number"
                          min={0}
                          max={100}
                          style={{ width: 54 }}
                          value={item.dropChance}
                          onChange={(e) => updateItem({ ...item, dropChance: Number(e.target.value) })}
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => updateChest({ ...activeChest, items: activeChest.items.filter((_, i) => i !== idx) })}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <input
                    style={{ width: '100%', marginTop: 8 }}
                    value={item.description}
                    onChange={(e) => updateItem({ ...item, description: e.target.value })}
                    placeholder="Item description..."
                  />

                  {item.type === 'scroll' && (() => {
                    const sk = item.teachesSkill ?? makeDefaultScrollSkill();
                    const updateScrollSkill = (nextSk: Skill) =>
                      updateItem({ ...item, teachesSkill: nextSk });
                    const allHeroSkills = characters.flatMap((ch) =>
                      ch.skills.map((s) => ({ heroName: ch.name, skill: s }))
                    );
                    const allowed = item.allowedHeroIds ?? [];
                    return (
                      <div
                        style={{
                          marginTop: 10,
                          padding: 10,
                          borderRadius: 8,
                          background: 'rgba(168, 85, 247, 0.08)',
                          border: '1px solid rgba(168, 85, 247, 0.4)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <strong style={{ fontSize: '0.82rem', color: '#e9d5ff' }}>
                            Skill Scroll — Teaches Skill
                          </strong>
                          {allHeroSkills.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                const picked = allHeroSkills.find((x) => x.skill.id === e.target.value);
                                if (picked) {
                                  updateScrollSkill(JSON.parse(JSON.stringify(picked.skill)));
                                }
                              }}
                              style={{ fontSize: '0.76rem' }}
                            >
                              <option value="">Copy from Hero Skill...</option>
                              {allHeroSkills.map((x) => (
                                <option key={`${x.heroName}_${x.skill.id}`} value={x.skill.id}>
                                  {x.heroName}: {x.skill.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <input
                            style={{ flex: '1 1 150px', fontWeight: 600 }}
                            value={sk.name}
                            onChange={(e) => updateScrollSkill({ ...sk, name: e.target.value })}
                            placeholder="Taught Skill Name"
                          />
                          <select
                            value={sk.target}
                            onChange={(e) => updateScrollSkill({ ...sk, target: e.target.value as SkillTarget })}
                          >
                            <option value="single_monster">Single Monster</option>
                            <option value="random_monster">Random Monster</option>
                            <option value="all_monsters">All Monsters</option>
                            <option value="self">Self</option>
                            <option value="single_hero">Single Hero</option>
                            <option value="random_hero">Random Hero</option>
                            <option value="all_heroes">All Heroes</option>
                            <option value="random_all">Random Any</option>
                          </select>
                          <select
                            value={sk.attackType ?? 'magic'}
                            onChange={(e) => updateScrollSkill({ ...sk, attackType: e.target.value as SkillAttackType })}
                          >
                            <option value="melee">Melee</option>
                            <option value="ranged">Ranged</option>
                            <option value="magic">Magic</option>
                            <option value="support">Support</option>
                          </select>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.74rem', color: 'var(--muted)' }}>
                            SP:
                            <input
                              type="number"
                              min={0}
                              style={{ width: 52 }}
                              value={sk.spCost ?? 0}
                              onChange={(e) => updateScrollSkill({ ...sk, spCost: Math.max(0, Number(e.target.value)) })}
                            />
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.74rem', color: 'var(--muted)' }}>
                            MP:
                            <input
                              type="number"
                              min={0}
                              style={{ width: 52 }}
                              value={sk.manaCost ?? 0}
                              onChange={(e) => updateScrollSkill({ ...sk, manaCost: Math.max(0, Number(e.target.value)) })}
                            />
                          </label>
                        </div>

                        <input
                          style={{ width: '100%' }}
                          value={sk.description}
                          onChange={(e) => updateScrollSkill({ ...sk, description: e.target.value })}
                          placeholder="Skill description..."
                        />

                        {characters.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                              Hero Restriction ({allowed.length === 0 ? 'Any Hero' : `${allowed.length} selected`}):
                            </span>
                            {characters.map((ch) => {
                              const checked = allowed.includes(ch.id);
                              return (
                                <label key={ch.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', cursor: 'pointer' }}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={(e) => {
                                      const next = e.target.checked
                                        ? [...allowed, ch.id]
                                        : allowed.filter((id) => id !== ch.id);
                                      updateItem({
                                        ...item,
                                        allowedHeroIds: next.length > 0 ? next : undefined,
                                      });
                                    }}
                                  />
                                  <span>{ch.name}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        <EffectBuilder
                          blocks={sk.blocks}
                          onChange={(blocks) => updateScrollSkill({ ...sk, blocks })}
                          title={`Taught Skill Effects (${sk.name})`}
                        />
                      </div>
                    );
                  })()}

                  {item.type !== 'scroll' && (
                    <EffectBuilder
                      blocks={item.useBlocks ?? []}
                      onChange={(useBlocks) => updateItem({ ...item, useBlocks })}
                      title="Item Use Effect (Optional Visual / Scripted Logic)"
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card">No chests yet. Click "Add Chest" to create one.</div>
        )}
      </div>
    </div>
  );
};
