import React, { useEffect, useState } from 'react';
import { ClipboardPaste, Copy, GripVertical, Package, Plus, Skull, Sparkles, Swords, Trash2, User } from 'lucide-react';
import type { Hero, EffectBlock, Monster, ItemRarity, ItemType, LevelUpReward, LootItem, ParticleEmitterConfig, Skill, SkillAttackType, VariableDef } from '../types/scenario';
import { EffectBuilder } from './EffectBuilder';
import { TrailConfigEditor } from './TrailConfigEditor';
import { nextBlockId } from '../engine/scriptCodec';

interface EntityCreatorProps {
  heroes: Hero[];
  enemies: Monster[];
  advancedMode?: boolean;
  varNames?: string[];
  variableDefs?: VariableDef[];
  itemNames?: string[];
  particles?: Record<string, ParticleEmitterConfig>;
  onChangeCharacters: (chars: Hero[]) => void;
  onChangeEnemies: (enemies: Monster[]) => void;
  onOpenParticleEditor?: (emitterId?: string) => void;
}

function makeBlankSkill(): Skill {
  return {
    id: `sk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: 'New Skill',
    description: 'Auto-executes within its predetermined outcome range.',
    target: 'single_monster',
    blocks: [{ id: nextBlockId('dmg'), type: 'damage', min: 6, max: 10, scope: 'target' }],
  };
}

export const EntityCreator: React.FC<EntityCreatorProps> = ({
  heroes,
  enemies,
  advancedMode = true,
  varNames = [],
  variableDefs = [],
  itemNames = [],
  particles = {},
  onChangeCharacters,
  onChangeEnemies,
  onOpenParticleEditor,
}) => {
  const [subTab, setSubTab] = useState<'heroes' | 'enemies'>('heroes');
  const [selectedCharId, setSelectedCharId] = useState<string>(heroes[0]?.id ?? '');
  const [selectedEnemyId, setSelectedEnemyId] = useState<string>(enemies[0]?.id ?? '');
  const [scriptDropId, setScriptDropId] = useState<string | null>(null);

  const activeChar = heroes.find((c) => c.id === selectedCharId) ?? heroes[0];
  const activeEnemy = enemies.find((e) => e.id === selectedEnemyId) ?? enemies[0];

  const addCharacter = () => {
    const id = `char_${Date.now().toString(36)}`;
    const next: Hero = {
      id,
      name: 'New Adventurer',
      role: 'Fighter',
      level: 1,
      xp: 0,
      maxHp: 24,
      ac: 15,
      backstory: '',
      skills: [makeBlankSkill()],
    };
    onChangeCharacters([...heroes, next]);
    setSelectedCharId(id);
  };

  const updateChar = (updated: Hero) => {
    onChangeCharacters(heroes.map((c) => (c.id === updated.id ? updated : c)));
  };

  const deleteChar = (id: string) => {
    const filtered = heroes.filter((c) => c.id !== id);
    onChangeCharacters(filtered);
    setSelectedCharId(filtered[0]?.id ?? '');
  };

  const addEnemy = () => {
    const id = `en_${Date.now().toString(36)}`;
    const next: Monster = {
      id,
      name: 'New Monster',
      tier: 'standard',
      level: 1,
      xpReward: 30,
      goldReward: 15,
      lootDrops: [],
      maxHp: 20,
      ac: 13,
      initiativeBonus: 1,
      description: '',
      combatSkills: [makeBlankSkill()],
    };
    onChangeEnemies([...enemies, next]);
    setSelectedEnemyId(id);
  };

  const updateEnemy = (updated: Monster) => {
    onChangeEnemies(enemies.map((e) => (e.id === updated.id ? updated : e)));
  };

  const deleteEnemy = (id: string) => {
    const filtered = enemies.filter((e) => e.id !== id);
    onChangeEnemies(filtered);
    setSelectedEnemyId(filtered[0]?.id ?? '');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className={`btn ${subTab === 'heroes' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('heroes')}
        >
          <User size={15} /> Heroes ({heroes.length})
        </button>
        <button
          type="button"
          className={`btn ${subTab === 'enemies' ? 'btn-primary' : ''}`}
          onClick={() => setSubTab('enemies')}
        >
          <Skull size={15} /> Monsters ({enemies.length})
        </button>
      </div>

      {subTab === 'heroes' && (
        <div className="split-layout">
          <div className="card split-sidebar-list">
            <button type="button" className="btn btn-primary btn-sm" onClick={addCharacter}>
              <Plus size={14} /> Add Hero
            </button>
            {heroes.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className="btn"
                style={{
                  justifyContent: 'space-between',
                  borderColor: ch.id === activeChar?.id ? 'var(--gold)' : undefined,
                  background: ch.id === activeChar?.id ? 'var(--gold-soft)' : undefined,
                }}
                onClick={() => setSelectedCharId(ch.id)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {ch.name}
                </span>
                <span className="badge">{ch.maxHp} HP</span>
              </button>
            ))}
          </div>

          {activeChar ? (
            <div className="card split-main-pane" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>{activeChar.name}</h3>
                <button type="button" className="btn btn-sm btn-danger" onClick={() => deleteChar(activeChar.id)}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Name</label>
                  <input
                    style={{ width: '100%' }}
                    value={activeChar.name}
                    onChange={(e) => updateChar({ ...activeChar, name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Class / Role</label>
                  <input
                    style={{ width: '100%' }}
                    value={activeChar.role}
                    onChange={(e) => updateChar({ ...activeChar, role: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Level</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={activeChar.level}
                    onChange={(e) => updateChar({ ...activeChar, level: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Max HP</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={activeChar.maxHp}
                    onChange={(e) => updateChar({ ...activeChar, maxHp: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Armor Class (AC)</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={activeChar.ac}
                    onChange={(e) => updateChar({ ...activeChar, ac: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Max Sanity (SP)</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeChar.maxSp ?? 100}
                    onChange={(e) => updateChar({ ...activeChar, maxSp: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Max Mana</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeChar.maxMana ?? 50}
                    onChange={(e) => updateChar({ ...activeChar, maxMana: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>SP Regen / Turn</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeChar.spRegen ?? 15}
                    onChange={(e) => updateChar({ ...activeChar, spRegen: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Starting XP</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeChar.xp ?? 0}
                    onChange={(e) => updateChar({ ...activeChar, xp: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }} title="0 = Unlimited skills. If set (e.g. 6), learning a new skill when full prompts to forget an old skill.">
                    Max Skill Slots (0 = ∞)
                  </label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeChar.maxSkillSlots ?? 0}
                    onChange={(e) => updateChar({ ...activeChar, maxSkillSlots: Math.max(0, Number(e.target.value)) || undefined })}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Backstory</label>
                <textarea
                  rows={2}
                  style={{ width: '100%' }}
                  value={activeChar.backstory}
                  onChange={(e) => updateChar({ ...activeChar, backstory: e.target.value })}
                />
              </div>

              <TrailConfigEditor
                compact
                label="Hero Movement & Combat Trail"
                value={activeChar.trail}
                onChange={(trail) => updateChar({ ...activeChar, trail })}
              />

              <SkillListEditor
                title="Hero Skills (Auto-Execute)"
                skills={activeChar.skills}
                advancedMode={advancedMode}
                varNames={varNames}
                variableDefs={variableDefs}
                itemNames={itemNames}
                particles={particles}
                onOpenParticleEditor={onOpenParticleEditor}
                onChange={(skills) => updateChar({ ...activeChar, skills })}
              />

              {/* Per-Level Milestone Rewards */}
              <div
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  border: '1px solid rgba(250, 204, 21, 0.35)',
                  background: 'rgba(250, 204, 21, 0.04)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)' }}>
                      <Sparkles size={15} /> Level-Up Rewards ({(activeChar.levelUpRewards ?? []).length})
                    </h4>
                    <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                      Define custom per-level milestones for {activeChar.name}: learn new skills, upgrade existing skills, or grant bonus stats.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const existing = activeChar.levelUpRewards ?? [];
                      const nextLevel = existing.length > 0 ? Math.max(...existing.map((r) => r.level)) + 1 : (activeChar.level || 1) + 1;
                      const newReward: LevelUpReward = {
                        id: `lvlr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                        level: nextLevel,
                        kind: 'learn_skill',
                        skill: makeBlankSkill(),
                      };
                      updateChar({
                        ...activeChar,
                        levelUpRewards: [...existing, newReward].sort((a, b) => a.level - b.level),
                      });
                    }}
                  >
                    <Plus size={13} /> Add Level Reward
                  </button>
                </div>

                {(activeChar.levelUpRewards ?? []).length === 0 ? (
                  <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                    No custom level-up rewards yet. Add one (e.g. Level 5: Learn a new skill or upgrade an old skill).
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(activeChar.levelUpRewards ?? []).map((reward, rIdx) => {
                      const allRewards = activeChar.levelUpRewards ?? [];
                      const updateReward = (next: LevelUpReward) => {
                        const copy = [...allRewards];
                        copy[rIdx] = next;
                        updateChar({ ...activeChar, levelUpRewards: copy });
                      };
                      const deleteReward = () => {
                        updateChar({
                          ...activeChar,
                          levelUpRewards: allRewards.filter((_, i) => i !== rIdx),
                        });
                      };
                      const upgradeCandidates = [
                        ...activeChar.skills,
                        ...allRewards
                          .filter((other, i) => i !== rIdx && other.skill)
                          .map((other) => other.skill!),
                      ];

                      return (
                        <div
                          key={reward.id}
                          style={{
                            padding: 10,
                            borderRadius: 8,
                            background: 'var(--surface-2)',
                            border: '1px solid var(--border)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 700 }}>
                              Lv.
                              <input
                                type="number"
                                min={2}
                                style={{ width: 60, fontSize: '0.8rem' }}
                                value={reward.level}
                                onChange={(e) =>
                                  updateReward({ ...reward, level: Math.max(2, Number(e.target.value) || 2) })
                                }
                              />
                            </label>
                            <select
                              value={reward.kind}
                              onChange={(e) => {
                                const nextKind = e.target.value as LevelUpReward['kind'];
                                updateReward({
                                  ...reward,
                                  kind: nextKind,
                                  skill:
                                    nextKind === 'stat_boost'
                                      ? undefined
                                      : reward.skill ?? makeBlankSkill(),
                                  replacesSkillId:
                                    nextKind === 'upgrade_skill'
                                      ? reward.replacesSkillId ?? activeChar.skills[0]?.id ?? ''
                                      : undefined,
                                });
                              }}
                              style={{ fontSize: '0.78rem' }}
                            >
                              <option value="learn_skill">Learn New Skill</option>
                              <option value="upgrade_skill">Upgrade / Replace Existing Skill</option>
                              <option value="stat_boost">Bonus Stats Only</option>
                            </select>

                            {reward.kind === 'upgrade_skill' && (
                              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>Replaces:</span>
                                <select
                                  value={reward.replacesSkillId ?? ''}
                                  onChange={(e) => updateReward({ ...reward, replacesSkillId: e.target.value })}
                                  style={{ fontSize: '0.78rem' }}
                                >
                                  <option value="">-- Select Skill --</option>
                                  {upgradeCandidates.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.name}
                                    </option>
                                  ))}
                                </select>
                                {reward.replacesSkillId && (
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    style={{ fontSize: '0.7rem', padding: '2px 7px' }}
                                    onClick={() => {
                                      const base = upgradeCandidates.find((s) => s.id === reward.replacesSkillId);
                                      if (!base) return;
                                      updateReward({
                                        ...reward,
                                        skill: {
                                          ...base,
                                          id: `sk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                                          name: `${base.name}+`,
                                          blocks: base.blocks.map((b) => ({ ...b, id: nextBlockId('blk') })),
                                        },
                                      });
                                    }}
                                    title="Copy the selected skill's effects so you can power it up"
                                  >
                                    <Copy size={11} /> Clone Base Skill
                                  </button>
                                )}
                              </div>
                            )}

                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              style={{ marginLeft: 'auto' }}
                              onClick={deleteReward}
                              title="Delete level reward"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          {/* Optional Bonus Stats Row */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(88px, 1fr))', gap: 6 }}>
                            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                              +Max HP
                              <input
                                type="number"
                                style={{ width: '100%', fontSize: '0.75rem' }}
                                value={reward.bonusHp ?? 0}
                                onChange={(e) => updateReward({ ...reward, bonusHp: Number(e.target.value) || 0 })}
                              />
                            </label>
                            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                              +Max SP
                              <input
                                type="number"
                                style={{ width: '100%', fontSize: '0.75rem' }}
                                value={reward.bonusSp ?? 0}
                                onChange={(e) => updateReward({ ...reward, bonusSp: Number(e.target.value) || 0 })}
                              />
                            </label>
                            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                              +Max Mana
                              <input
                                type="number"
                                style={{ width: '100%', fontSize: '0.75rem' }}
                                value={reward.bonusMana ?? 0}
                                onChange={(e) => updateReward({ ...reward, bonusMana: Number(e.target.value) || 0 })}
                              />
                            </label>
                            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                              +AC
                              <input
                                type="number"
                                style={{ width: '100%', fontSize: '0.75rem' }}
                                value={reward.bonusAc ?? 0}
                                onChange={(e) => updateReward({ ...reward, bonusAc: Number(e.target.value) || 0 })}
                              />
                            </label>
                            <label style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                              +ATK Bonus
                              <input
                                type="number"
                                style={{ width: '100%', fontSize: '0.75rem' }}
                                value={reward.bonusAtk ?? 0}
                                onChange={(e) => updateReward({ ...reward, bonusAtk: Number(e.target.value) || 0 })}
                              />
                            </label>
                          </div>

                          <input
                            type="text"
                            placeholder="Optional level-up note (e.g. Awakening! Learned Agilao)"
                            value={reward.note ?? ''}
                            onChange={(e) => updateReward({ ...reward, note: e.target.value })}
                            style={{ fontSize: '0.76rem' }}
                          />

                          {reward.kind !== 'stat_boost' && reward.skill && (
                            <SkillListEditor
                              title={reward.kind === 'upgrade_skill' ? `Upgraded Skill (Lv.${reward.level})` : `New Skill (Lv.${reward.level})`}
                              skills={[reward.skill]}
                              advancedMode={advancedMode}
                              varNames={varNames}
                              variableDefs={variableDefs}
                              itemNames={itemNames}
                              particles={particles}
                              onOpenParticleEditor={onOpenParticleEditor}
                              onChange={(list) => {
                                if (list[0]) {
                                  updateReward({ ...reward, skill: list[0] });
                                }
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {advancedMode && (
                <>
                  <EffectBuilder
                    blocks={activeChar.onCombatStart ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onCombatStart) => updateChar({ ...activeChar, onCombatStart })}
                    title="Hero On Combat Start Script"
                  />
                  <EffectBuilder
                    blocks={activeChar.onCombatEnd ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onCombatEnd) => updateChar({ ...activeChar, onCombatEnd })}
                    title="Hero On Combat End Script"
                  />
                  <EffectBuilder
                    blocks={activeChar.onMonsterDefeat ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                    variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onMonsterDefeat) => updateChar({ ...activeChar, onMonsterDefeat })}
                    title="Hero On Monster Defeat Script"
                  />
                  <EffectBuilder
                    blocks={activeChar.onTurnStart ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onTurnStart) => updateChar({ ...activeChar, onTurnStart })}
                    title="Hero On Turn Start Script"
                  />
                  <EffectBuilder
                    blocks={activeChar.onTurnEnd ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onTurnEnd) => updateChar({ ...activeChar, onTurnEnd })}
                    title="Hero On Turn End Script"
                  />
                  <EffectBuilder
                    blocks={activeChar.onCombatEnter ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                    itemNames={itemNames}
                    onChange={(onCombatEnter) => updateChar({ ...activeChar, onCombatEnter })}
                    title="Hero On Combat Enter Script"
                  />
                  <EffectBuilder
                    blocks={activeChar.onAmbush ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                    itemNames={itemNames}
                    onChange={(onAmbush) => updateChar({ ...activeChar, onAmbush })}
                    title="Hero On Ambush Script"
                  />
                </>
              )}
            </div>
          ) : (
            <div className="card">No heroes yet. Click "Add Hero" to create one.</div>
          )}
        </div>
      )}

      {subTab === 'enemies' && (
        <div className="split-layout">
          <div className="card split-sidebar-list">
            <button type="button" className="btn btn-primary btn-sm" onClick={addEnemy}>
              <Plus size={14} /> Add Monster
            </button>
            {enemies.map((en) => (
              <button
                key={en.id}
                type="button"
                className="btn"
                style={{
                  justifyContent: 'space-between',
                  borderColor: en.id === activeEnemy?.id ? 'var(--gold)' : undefined,
                  background: en.id === activeEnemy?.id ? 'var(--gold-soft)' : undefined,
                }}
                onClick={() => setSelectedEnemyId(en.id)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {en.name}
                </span>
                <span className="badge badge-crimson">{en.maxHp} HP</span>
              </button>
            ))}
          </div>

          {activeEnemy ? (
            <div className="card split-main-pane" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>{activeEnemy.name}</h3>
                <button type="button" className="btn btn-sm btn-danger" onClick={() => deleteEnemy(activeEnemy.id)}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Monster Name</label>
                  <input
                    style={{ width: '100%' }}
                    value={activeEnemy.name}
                    onChange={(e) => updateEnemy({ ...activeEnemy, name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Tier</label>
                  <select
                    style={{ width: '100%' }}
                    value={activeEnemy.tier}
                    onChange={(e) => updateEnemy({ ...activeEnemy, tier: e.target.value as Monster['tier'] })}
                  >
                    <option value="minion">Minion</option>
                    <option value="standard">Standard</option>
                    <option value="elite">Elite</option>
                    <option value="boss">Boss</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Encounter Type</label>
                  <select
                    style={{ width: '100%' }}
                    value={activeEnemy.encounterBehavior ?? 'ambushable'}
                    onChange={(e) =>
                      updateEnemy({
                        ...activeEnemy,
                        encounterBehavior: e.target.value as Monster['encounterBehavior'],
                      })
                    }
                  >
                    <option value="ambushable">Sneak / Ambushable</option>
                    <option value="direct_fight">Direct Fight (Guard/Boss)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Max HP</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={activeEnemy.maxHp}
                    onChange={(e) => updateEnemy({ ...activeEnemy, maxHp: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>AC</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={activeEnemy.ac}
                    onChange={(e) => updateEnemy({ ...activeEnemy, ac: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Initiative Bonus</label>
                  <input
                    type="number"
                    style={{ width: '100%' }}
                    value={activeEnemy.initiativeBonus}
                    onChange={(e) => updateEnemy({ ...activeEnemy, initiativeBonus: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Max Sanity (SP)</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeEnemy.maxSp ?? 100}
                    onChange={(e) => updateEnemy({ ...activeEnemy, maxSp: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Max Mana</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeEnemy.maxMana ?? 50}
                    onChange={(e) => updateEnemy({ ...activeEnemy, maxMana: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>SP Regen / Turn</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeEnemy.spRegen ?? 15}
                    onChange={(e) => updateEnemy({ ...activeEnemy, spRegen: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Level</label>
                  <input
                    type="number"
                    min={1}
                    style={{ width: '100%' }}
                    value={activeEnemy.level ?? 1}
                    onChange={(e) => updateEnemy({ ...activeEnemy, level: Math.max(1, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>XP Reward</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeEnemy.xpReward ?? 30}
                    onChange={(e) => updateEnemy({ ...activeEnemy, xpReward: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Gold Reward</label>
                  <input
                    type="number"
                    min={0}
                    style={{ width: '100%' }}
                    value={activeEnemy.goldReward ?? 15}
                    onChange={(e) => updateEnemy({ ...activeEnemy, goldReward: Math.max(0, Number(e.target.value)) })}
                  />
                </div>
              </div>

              {/* Monster Loot Drops */}
              <div className="card" style={{ background: 'var(--surface-2)', padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Package size={14} color="var(--gold)" /> Loot Drops ({(activeEnemy.lootDrops ?? []).length})
                  </strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      const newDrop: LootItem = {
                        id: `drop_${Date.now().toString(36)}`,
                        name: 'Iron Longsword',
                        type: 'weapon',
                        rarity: 'uncommon',
                        description: 'Dropped by defeated foe.',
                        quantityMin: 1,
                        quantityMax: 1,
                        dropChance: 60,
                        atkBonus: 3,
                      };
                      updateEnemy({ ...activeEnemy, lootDrops: [...(activeEnemy.lootDrops ?? []), newDrop] });
                    }}
                  >
                    <Plus size={12} /> Add Drop
                  </button>
                </div>
                {(activeEnemy.lootDrops ?? []).map((drop, dIdx) => {
                  const updateDrop = (patch: Partial<LootItem>) => {
                    const next = [...(activeEnemy.lootDrops ?? [])];
                    next[dIdx] = { ...drop, ...patch };
                    updateEnemy({ ...activeEnemy, lootDrops: next });
                  };
                  return (
                    <div key={drop.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <input
                          style={{ minWidth: 140, flex: 1 }}
                          value={drop.name}
                          onChange={(e) => updateDrop({ name: e.target.value })}
                          placeholder="Item Name"
                        />
                        <select value={drop.type} onChange={(e) => updateDrop({ type: e.target.value as ItemType })}>
                          <option value="weapon">Weapon</option>
                          <option value="armor">Armor</option>
                          <option value="consumable">Consumable</option>
                          <option value="treasure">Treasure</option>
                          <option value="quest">Quest</option>
                        </select>
                        <select value={drop.rarity} onChange={(e) => updateDrop({ rarity: e.target.value as ItemRarity })}>
                          <option value="common">Common</option>
                          <option value="uncommon">Uncommon</option>
                          <option value="rare">Rare</option>
                          <option value="epic">Epic</option>
                          <option value="legendary">Legendary</option>
                        </select>
                        {drop.type === 'weapon' && (
                          <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                            Atk+
                            <input type="number" style={{ width: 48, marginLeft: 3 }} value={drop.atkBonus ?? 3} onChange={(e) => updateDrop({ atkBonus: Number(e.target.value) })} />
                          </label>
                        )}
                        {drop.type === 'armor' && (
                          <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                            AC+
                            <input type="number" style={{ width: 48, marginLeft: 3 }} value={drop.acBonus ?? 2} onChange={(e) => updateDrop({ acBonus: Number(e.target.value) })} />
                          </label>
                        )}
                        <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                          %
                          <input type="number" min={1} max={100} style={{ width: 48, marginLeft: 3 }} value={drop.dropChance} onChange={(e) => updateDrop({ dropChance: Math.max(1, Math.min(100, Number(e.target.value))) })} />
                        </label>
                        <button
                          type="button"
                          className={`btn btn-sm ${scriptDropId === drop.id ? 'btn-primary' : ''}`}
                          onClick={() => setScriptDropId(scriptDropId === drop.id ? null : drop.id)}
                          title="Script item On-Use effect"
                        >
                          Script ({(drop.useBlocks ?? []).length})
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => updateEnemy({ ...activeEnemy, lootDrops: (activeEnemy.lootDrops ?? []).filter((_, i) => i !== dIdx) })}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      {scriptDropId === drop.id && (
                        <EffectBuilder
                          blocks={drop.useBlocks ?? []}
                          onChange={(useBlocks) => updateDrop({ useBlocks })}
                          title={`On-Use Script: ${drop.name}`}
                          advancedMode={advancedMode}
                          varNames={varNames}
                variableDefs={variableDefs}
                          itemNames={itemNames}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Description / Tactics</label>
                <textarea
                  rows={2}
                  style={{ width: '100%' }}
                  value={activeEnemy.description}
                  onChange={(e) => updateEnemy({ ...activeEnemy, description: e.target.value })}
                />
              </div>

              <SkillListEditor
                title="Monster Combat Skills (Auto-Execute)"
                skills={activeEnemy.combatSkills}
                advancedMode={advancedMode}
                varNames={varNames}
                variableDefs={variableDefs}
                itemNames={itemNames}
                particles={particles}
                onOpenParticleEditor={onOpenParticleEditor}
                onChange={(combatSkills) => updateEnemy({ ...activeEnemy, combatSkills })}
              />

              {advancedMode && (
                <>
                  <EffectBuilder
                    blocks={activeEnemy.onCombatStart ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onCombatStart) => updateEnemy({ ...activeEnemy, onCombatStart })}
                    title="Monster On Combat Start Script"
                  />
                  <EffectBuilder
                    blocks={activeEnemy.onCombatEnd ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onCombatEnd) => updateEnemy({ ...activeEnemy, onCombatEnd })}
                    title="Monster On Combat End Script"
                  />
                  <EffectBuilder
                    blocks={activeEnemy.onDefeat ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                    variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onDefeat) => updateEnemy({ ...activeEnemy, onDefeat })}
                    title="Monster On Defeat Script"
                  />
                  <EffectBuilder
                    blocks={activeEnemy.onTurnStart ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onTurnStart) => updateEnemy({ ...activeEnemy, onTurnStart })}
                    title="Monster On Turn Start Script"
                  />
                  <EffectBuilder
                    blocks={activeEnemy.onTurnEnd ?? []}
                    advancedMode={advancedMode}
                    varNames={varNames}
                variableDefs={variableDefs}
                    itemNames={itemNames}
                    onChange={(onTurnEnd) => updateEnemy({ ...activeEnemy, onTurnEnd })}
                    title="Monster On Turn End Script"
                  />
                </>
              )}
            </div>
          ) : (
            <div className="card">No enemies yet. Click "Add Monster" to create one.</div>
          )}
        </div>
      )}
    </div>
  );
};

const COPIED_SKILL_KEY = 'voyagescript_copied_skill_v1';

function cloneBlocksWithNewIds(blocks: EffectBlock[]): EffectBlock[] {
  return blocks.map((b) => {
    const id = nextBlockId(b.type);
    if (b.type === 'repeat') {
      return { ...b, id, children: cloneBlocksWithNewIds(b.children) };
    }
    if (b.type === 'if') {
      return {
        ...b,
        id,
        thenBlocks: cloneBlocksWithNewIds(b.thenBlocks),
        elifBranches: b.elifBranches?.map((el) => ({
          ...el,
          id: nextBlockId('elif'),
          blocks: cloneBlocksWithNewIds(el.blocks),
        })),
        elseBlocks: cloneBlocksWithNewIds(b.elseBlocks),
      };
    }
    if (b.type === 'coin_flip') {
      return {
        ...b,
        id,
        onHeads: cloneBlocksWithNewIds(b.onHeads),
        onTails: cloneBlocksWithNewIds(b.onTails),
      };
    }
    return { ...b, id };
  });
}

function cloneSkillWithNewIds(skill: Skill): Skill {
  return {
    ...skill,
    id: `sk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    blocks: cloneBlocksWithNewIds(skill.blocks),
  };
}

function readCopiedSkill(): Skill | null {
  try {
    const raw = localStorage.getItem(COPIED_SKILL_KEY);
    return raw ? (JSON.parse(raw) as Skill) : null;
  } catch {
    return null;
  }
}

const SkillListEditor: React.FC<{
  title: string;
  skills: Skill[];
  advancedMode?: boolean;
  varNames?: string[];
  variableDefs?: VariableDef[];
  itemNames?: string[];
  particles?: Record<string, ParticleEmitterConfig>;
  onOpenParticleEditor?: (emitterId?: string) => void;
  onChange: (skills: Skill[]) => void;
}> = ({
  title,
  skills,
  advancedMode = true,
  varNames = [],
  variableDefs = [],
  itemNames = [],
  particles = {},
  onOpenParticleEditor,
  onChange,
}) => {
  const [dragArmedIdx, setDragArmedIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [copiedSkill, setCopiedSkill] = useState<Skill | null>(() => readCopiedSkill());
  const [justCopiedId, setJustCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setCopiedSkill(readCopiedSkill());
    window.addEventListener('voyagescript-skill-copied', sync);
    return () => window.removeEventListener('voyagescript-skill-copied', sync);
  }, []);

  const handleCopySkill = (skill: Skill) => {
    try {
      localStorage.setItem(COPIED_SKILL_KEY, JSON.stringify(skill));
    } catch {
      // ignore storage errors
    }
    setCopiedSkill(skill);
    setJustCopiedId(skill.id);
    window.dispatchEvent(new Event('voyagescript-skill-copied'));
    setTimeout(() => setJustCopiedId((cur) => (cur === skill.id ? null : cur)), 1200);
  };

  const handlePasteSkill = () => {
    const src = copiedSkill ?? readCopiedSkill();
    if (!src) return;
    onChange([...skills, cloneSkillWithNewIds(src)]);
  };

  const updateSkill = (idx: number, updated: Skill) => {
    const next = [...skills];
    next[idx] = updated;
    onChange(next);
  };

  const reorderSkills = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= skills.length || toIdx >= skills.length) return;
    const next = [...skills];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onChange(next);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Swords size={15} color="var(--gold)" /> {title}
        </h4>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {copiedSkill && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={handlePasteSkill}
              title={`Paste copied skill "${copiedSkill.name}"`}
            >
              <ClipboardPaste size={13} /> Paste "{copiedSkill.name}"
            </button>
          )}
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onChange([...skills, makeBlankSkill()])}>
            <Plus size={13} /> Add Skill
          </button>
        </div>
      </div>

      {skills.map((skill, idx) => (
        <div
          key={skill.id}
          className="card"
          draggable={dragArmedIdx === idx}
          onDragStart={(e) => {
            if (dragArmedIdx !== idx) {
              e.preventDefault();
              return;
            }
            e.stopPropagation();
            setDragIdx(idx);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(idx));
          }}
          onDragOver={(e) => {
            if (dragIdx === null) return;
            e.preventDefault();
            e.stopPropagation();
            if (dragOverIdx !== idx) setDragOverIdx(idx);
          }}
          onDrop={(e) => {
            if (dragIdx === null) return;
            e.preventDefault();
            e.stopPropagation();
            reorderSkills(dragIdx, idx);
            setDragIdx(null);
            setDragOverIdx(null);
            setDragArmedIdx(null);
          }}
          onDragEnd={() => {
            setDragIdx(null);
            setDragOverIdx(null);
            setDragArmedIdx(null);
          }}
          style={{
            background: 'var(--surface-2)',
            opacity: dragIdx === idx ? 0.55 : 1,
            outline: dragOverIdx === idx && dragIdx !== idx ? '2px dashed var(--gold)' : undefined,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1, alignItems: 'center' }}>
              <span
                title="Drag to reorder skill"
                onMouseDown={() => setDragArmedIdx(idx)}
                onMouseUp={() => setDragArmedIdx(null)}
                style={{ cursor: 'grab', display: 'inline-flex', alignItems: 'center', color: 'var(--muted)' }}
              >
                <GripVertical size={16} />
              </span>
              <input
                style={{ minWidth: 160, fontWeight: 600 }}
                value={skill.name}
                onChange={(e) => updateSkill(idx, { ...skill, name: e.target.value })}
                placeholder="Skill Name"
              />
              <select
                value={skill.target}
                onChange={(e) => updateSkill(idx, { ...skill, target: e.target.value as Skill['target'] })}
              >
                <option value="single_monster">Single Monster</option>
                <option value="random_monster">Random Monster</option>
                <option value="all_monsters">All Monsters</option>
                <option value="self">Self</option>
                <option value="single_hero">Single Hero</option>
                <option value="random_hero">Random Hero</option>
                <option value="all_heroes">All Heroes</option>
                <option value="random_all">Random Any (All)</option>
              </select>
              <select
                value={
                  skill.attackType ??
                  (skill.target === 'single_monster' ||
                  skill.target === 'random_monster' ||
                  skill.target === 'all_monsters' ||
                  skill.target === 'random_all'
                    ? 'melee'
                    : 'support')
                }
                onChange={(e) => updateSkill(idx, { ...skill, attackType: e.target.value as SkillAttackType })}
                title="Battle animation type"
              >
                <option value="melee">Melee (Slide)</option>
                <option value="ranged">Ranged (Bolt)</option>
                <option value="magic">Magic (Spell)</option>
                <option value="support">Support (Aura)</option>
              </select>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--muted)' }}>
                SP:
                <input
                  type="number"
                  min={0}
                  style={{ width: 60 }}
                  value={skill.spCost ?? 0}
                  onChange={(e) => updateSkill(idx, { ...skill, spCost: Math.max(0, Number(e.target.value)) })}
                />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', color: 'var(--muted)' }}>
                Mana:
                <input
                  type="number"
                  min={0}
                  style={{ width: 60 }}
                  value={skill.manaCost ?? 0}
                  onChange={(e) => updateSkill(idx, { ...skill, manaCost: Math.max(0, Number(e.target.value)) })}
                />
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <select
                  value={skill.particleRef?.emitterId ?? ''}
                  onChange={(e) =>
                    updateSkill(idx, {
                      ...skill,
                      particleRef: e.target.value
                        ? { ...(skill.particleRef ?? { mode: 'impact' }), emitterId: e.target.value }
                        : undefined,
                    })
                  }
                  title="Skill Particle VFX"
                >
                  <option value="">No Particle VFX</option>
                  {Object.values(particles).map((em) => (
                    <option key={em.id} value={em.id}>{em.name}</option>
                  ))}
                </select>
                {skill.particleRef?.emitterId && (
                  <select
                    value={skill.particleRef.mode ?? 'impact'}
                    onChange={(e) =>
                      updateSkill(idx, {
                        ...skill,
                        particleRef: {
                          ...skill.particleRef!,
                          mode: e.target.value as 'impact' | 'caster' | 'projectile',
                        },
                      })
                    }
                    title="Particle placement"
                  >
                    <option value="impact">On Impact</option>
                    <option value="caster">On Caster</option>
                    <option value="projectile">Projectile Trail</option>
                  </select>
                )}
                {onOpenParticleEditor && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenParticleEditor(skill.particleRef?.emitterId)}
                    title="Open 2D Particle Editor"
                  >
                    VFX
                  </button>
                )}
              </div>
              <input
                style={{ flex: 1, minWidth: 180 }}
                value={skill.description}
                onChange={(e) => updateSkill(idx, { ...skill, description: e.target.value })}
                placeholder="Skill description..."
              />
            </div>
            <TrailConfigEditor
              compact
              label="Skill / Projectile / Strike Trail"
              value={skill.trail}
              onChange={(trail) => updateSkill(idx, { ...skill, trail })}
            />
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleCopySkill(skill)}
                title="Copy skill (can be pasted onto any Hero or Monster)"
              >
                <Copy size={13} />
                {justCopiedId === skill.id ? ' Copied!' : ''}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => onChange(skills.filter((_, i) => i !== idx))}
                title="Delete skill"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          <EffectBuilder
            blocks={skill.blocks}
            advancedMode={advancedMode}
            varNames={varNames}
                variableDefs={variableDefs}
            itemNames={itemNames}
            onChange={(blocks) => updateSkill(idx, { ...skill, blocks })}
            title="Skill Logic (Auto-Execution)"
          />
        </div>
      ))}
    </div>
  );
};
