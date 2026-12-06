/**
 * Two-hero Co-op roster for "Threshold Containment Services: Co-op Squad":
 *  - `ch_vanguard` (Attacker): multi-coin melee/burst damage, Burn/Bleed pressure, Resonance discharge.
 *  - `ch_support`  (Support):  ally/party healing, shields, SP restoration, status cures, enemy debuffs.
 */
import type { Character, LevelUpReward, Skill } from '../../types/scenario';
import { COIN, PX, SP_MAX, SP_MIN } from './core';
import { skill } from './lib';

// ===========================================================================
// 1. BREACH VANGUARD (Attacker)
// ===========================================================================

const VG_BATON: Skill = skill({
  id: 'sk_vg_baton',
  name: 'Breach Baton',
  description: '2 coins (50+SP). Heads: 5–7 dmg, +2 SP, +1 Resonance. Tails: 1–2 dmg, -1 SP.',
  attackType: 'melee',
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    flip_coins(2, "${COIN}"):
      if_heads:
        dmg(1d3 + 4, target)
        heal_sp(2, self)
        add_var("local", "Resonance", 1, self)
      if_tails:
        dmg(1d2, target)
        heal_sp(-1, self)
    play_sound("sfx_hit")
  `,
});

const VG_GUARD: Skill = skill({
  id: 'sk_vg_guard',
  name: 'Shock Guard',
  description: 'Brace for impact. Gain 10–12 Shield, +6 Mana, and +1 Resonance. Does not recover SP.',
  target: 'self',
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    shield(1d3 + 9, self)
    heal_mana(6, self)
    add_var("local", "Resonance", 1, self)
    play_sound("sfx_hit")
  `,
});

const VG_THERMITE: Skill = skill({
  id: 'sk_vg_thermite',
  name: 'Thermite Charge',
  description: '8 Mana. 1 coin (50+SP). Heads: 10–13 dmg + Burn (3 dmg, 2 turns). Tails: 4 dmg.',
  attackType: 'ranged',
  manaCost: 8,
  particle: { emitterId: PX.torch, mode: 'impact' },
  script: `
    flip_coins(1, "${COIN}"):
      if_heads:
        dmg(1d4 + 9, target)
        var_apply("local", "Burn", {dmg: 3, count: 2}, "add", target)
      if_tails:
        dmg(4, target)
    play_sound("sfx_magic")
  `,
});

const VG_SWEEP: Skill = skill({
  id: 'sk_vg_sweep',
  name: 'Rending Sweep',
  description: '10 Mana, 2-turn CD. Strikes all enemies for 6–8 dmg + Bleed (2 dmg, 2 turns).',
  target: 'all_monsters',
  attackType: 'melee',
  manaCost: 10,
  cooldownTurns: 2,
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    dmg(1d3 + 5, target)
    var_apply("local", "Bleed", {dmg: 2, count: 2}, "add", target)
    play_sound("sfx_hit")
  `,
});

const VG_NET: Skill = skill({
  id: 'sk_vg_net',
  name: 'Breach Net',
  description: '10 Mana, 3-turn CD. 5–7 dmg and spends 2 Resonance to Stun the target.',
  attackType: 'ranged',
  manaCost: 10,
  cooldownTurns: 3,
  particle: { emitterId: PX.zap, mode: 'impact' },
  script: `
    dmg(1d3 + 4, target)
    if self.Resonance.value >= 2:
      skip_turn(1, target, "local", "Resonance", 2)
      log("Breach Net pins the target down!")
    play_sound("sfx_trap")
  `,
});

const VG_KINETIC: Skill = skill({
  id: 'sk_vg_kinetic',
  name: 'Kinetic Breaker',
  description: 'Upgraded Breach Baton. 3 coins (50+SP). Heads: 6–8 dmg, +2 SP, +1 Resonance. Tails: 1–2 dmg.',
  attackType: 'melee',
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    flip_coins(3, "${COIN}"):
      if_heads:
        dmg(1d3 + 5, target)
        heal_sp(2, self)
        add_var("local", "Resonance", 1, self)
      if_tails:
        dmg(1d2, target)
    play_sound("sfx_hit")
  `,
});

const VG_IMPACT_BRACE: Skill = skill({
  id: 'sk_vg_impact_brace',
  name: 'Impact Brace',
  description: 'Upgraded Shock Guard. Gain 14–16 Shield, +8 Mana, +2 ATK for 2 turns, +1 Resonance.',
  target: 'self',
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    shield(1d3 + 13, self)
    heal_mana(8, self)
    buff("atk", 2, 2, self)
    add_var("local", "Resonance", 1, self)
    play_sound("sfx_hit")
  `,
});

const VG_NAPALM: Skill = skill({
  id: 'sk_vg_napalm',
  name: 'Napalm Breach',
  description: 'Upgraded Thermite Charge. 10 Mana. +6 dmg if Burning. 2 coins: Heads 8–11 dmg + Burn (3, 2).',
  attackType: 'ranged',
  manaCost: 10,
  particle: { emitterId: PX.torch, mode: 'impact' },
  script: `
    if target.Burn["count"] > 0:
      dmg(6, target)
    flip_coins(2, "${COIN}"):
      if_heads:
        dmg(1d4 + 7, target)
        var_apply("local", "Burn", {dmg: 3, count: 2}, "add", target)
      if_tails:
        dmg(2, target)
    play_sound("sfx_magic")
  `,
});

const VG_OVERDRIVE: Skill = skill({
  id: 'sk_vg_overdrive',
  name: 'Overdrive Combo',
  description: 'Final Baton upgrade. 4 coins (50+SP). Heads: 7–9 dmg, +2 SP, +1 Resonance. At 5+ Resonance, +15 dmg & reset.',
  attackType: 'melee',
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    flip_coins(4, "${COIN}"):
      if_heads:
        dmg(1d3 + 6, target)
        heal_sp(2, self)
        add_var("local", "Resonance", 1, self)
      if_tails:
        dmg(2, target)
    if self.Resonance.value >= 5:
      dmg(15, target)
      set_var("local", "Resonance", 0, self)
      log("Overdrive Discharge shatters the target!")
    play_sound("sfx_hit")
  `,
});

const VG_JUGGERNAUT: Skill = skill({
  id: 'sk_vg_juggernaut',
  name: 'Juggernaut Stance',
  description: 'Final Guard upgrade. Gain 20–24 Shield, +10 Mana, +3 ATK for 2 turns, +2 Resonance.',
  target: 'self',
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    shield(1d5 + 19, self)
    heal_mana(10, self)
    buff("atk", 3, 2, self)
    add_var("local", "Resonance", 2, self)
    play_sound("sfx_magic")
  `,
});

const VG_EXECUTION: Skill = skill({
  id: 'sk_vg_execution',
  name: 'Executioner Cleave',
  description: 'Upgraded Rending Sweep. 12 Mana, 2-turn CD. All enemies: 10–13 dmg + Bleed (3, 2), +8 dmg if <35% HP.',
  target: 'all_monsters',
  attackType: 'melee',
  manaCost: 12,
  cooldownTurns: 2,
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    if target.hp < 35%:
      dmg(8, target)
    dmg(1d4 + 9, target)
    var_apply("local", "Bleed", {dmg: 3, count: 2}, "add", target)
    play_sound("sfx_hit")
  `,
});

const VG_REWARDS: LevelUpReward[] = [
  { id: 'vg_l2', level: 2, kind: 'learn_skill', skill: VG_NET, note: 'Learned Breach Net (Stun).' },
  { id: 'vg_l3', level: 3, kind: 'upgrade_skill', replacesSkillId: VG_BATON.id, skill: VG_KINETIC, note: 'Breach Baton -> Kinetic Breaker (3 coins).' },
  { id: 'vg_l4', level: 4, kind: 'upgrade_skill', replacesSkillId: VG_GUARD.id, skill: VG_IMPACT_BRACE, note: 'Shock Guard -> Impact Brace (+2 ATK).' },
  { id: 'vg_l5', level: 5, kind: 'upgrade_skill', replacesSkillId: VG_THERMITE.id, skill: VG_NAPALM, note: 'Thermite Charge -> Napalm Breach (2 coins).' },
  { id: 'vg_l6', level: 6, kind: 'upgrade_skill', replacesSkillId: VG_KINETIC.id, skill: VG_OVERDRIVE, note: 'Kinetic Breaker -> Overdrive Combo (4 coins).' },
  { id: 'vg_l7', level: 7, kind: 'upgrade_skill', replacesSkillId: VG_IMPACT_BRACE.id, skill: VG_JUGGERNAUT, note: 'Impact Brace -> Juggernaut Stance (+3 ATK).' },
  { id: 'vg_l8', level: 8, kind: 'upgrade_skill', replacesSkillId: VG_SWEEP.id, skill: VG_EXECUTION, note: 'Rending Sweep -> Executioner Cleave.' },
];

export const HERO_VANGUARD: Character = {
  id: 'ch_vanguard',
  name: 'Breach Vanguard',
  role: 'TCS Frontline Attacker',
  level: 1,
  xp: 0,
  maxHp: 78,
  maxSp: SP_MAX,
  minSp: SP_MIN,
  startSp: 0,
  spRegen: 0,
  maxMana: 32,
  ac: 13,
  backstory: 'TCS assault specialist trained in kinetic baton combos, thermite charges, and frontline breaches.',
  skills: [VG_BATON, VG_GUARD, VG_THERMITE, VG_SWEEP],
  maxSkillSlots: 10,
  levelUpRewards: VG_REWARDS,
};

// ===========================================================================
// 2. THRESHOLD MEDIC (Support)
// ===========================================================================

const SP_PROBE: Skill = skill({
  id: 'sk_sp_probe',
  name: 'Taser Probe',
  description: '1 coin (50+SP). Heads: 4–6 dmg, +2 SP, +1 Resonance, -4 enemy SP. Tails: 2 dmg.',
  attackType: 'ranged',
  particle: { emitterId: PX.zap, mode: 'impact' },
  script: `
    flip_coins(1, "${COIN}"):
      if_heads:
        dmg(1d3 + 3, target)
        heal_sp(2, self)
        heal_sp(-4, target)
        add_var("local", "Resonance", 1, self)
      if_tails:
        dmg(2, target)
    play_sound("sfx_hit")
  `,
});

const SP_AEGIS: Skill = skill({
  id: 'sk_sp_aegis',
  name: 'Aegis Ward',
  description: 'Grant target ally 12–15 Shield and restore +8 Mana to yourself.',
  target: 'single_hero',
  particle: { emitterId: PX.heal, mode: 'impact' },
  script: `
    shield(1d4 + 11, target)
    heal_mana(8, self)
    play_sound("sfx_magic")
  `,
});

const SP_TRIAGE: Skill = skill({
  id: 'sk_sp_triage',
  name: 'Field Triage',
  description: '7 Mana, 2-turn CD. Heal target ally for 18–22 HP, cure Burn & Bleed, and grant +6 SP.',
  target: 'single_hero',
  manaCost: 7,
  cooldownTurns: 2,
  particle: { emitterId: PX.heal, mode: 'impact' },
  script: `
    heal(1d5 + 17, target)
    cure("Burn", target)
    cure("Bleed", target)
    heal_sp(6, target)
    play_sound("sfx_heal")
  `,
});

const SP_PULSE: Skill = skill({
  id: 'sk_sp_pulse',
  name: 'Stabilizing Pulse',
  description: '10 Mana, 3-turn CD. Heal all allies for 8–10 HP and restore +4 SP to the squad.',
  target: 'all_heroes',
  manaCost: 10,
  cooldownTurns: 3,
  particle: { emitterId: PX.heal, mode: 'impact' },
  script: `
    heal(1d3 + 7, target)
    heal_sp(4, target)
    play_sound("sfx_heal")
  `,
});

const SP_DAMPEN: Skill = skill({
  id: 'sk_sp_dampen',
  name: 'Dampening Field',
  description: '8 Mana, 2-turn CD. 4–6 dmg, -2 enemy ATK for 2 turns, and -8 enemy SP.',
  attackType: 'ranged',
  manaCost: 8,
  cooldownTurns: 2,
  particle: { emitterId: PX.zap, mode: 'impact' },
  script: `
    dmg(1d3 + 3, target)
    buff("atk", -2, 2, target)
    heal_sp(-8, target)
    play_sound("sfx_trap")
  `,
});

const SP_DISRUPTOR: Skill = skill({
  id: 'sk_sp_disruptor',
  name: 'Arc Disruptor',
  description: 'Upgraded Taser Probe. 2 coins (50+SP). Heads: 5–7 dmg, +2 SP, -5 enemy SP, +1 Resonance.',
  attackType: 'ranged',
  particle: { emitterId: PX.zap, mode: 'impact' },
  script: `
    flip_coins(2, "${COIN}"):
      if_heads:
        dmg(1d3 + 4, target)
        heal_sp(2, self)
        heal_sp(-5, target)
        add_var("local", "Resonance", 1, self)
      if_tails:
        dmg(2, target)
    play_sound("sfx_hit")
  `,
});

const SP_BARRIER: Skill = skill({
  id: 'sk_sp_barrier',
  name: 'Resonant Barrier',
  description: 'Upgraded Aegis Ward. 6 Mana. Grant all allies 10–13 Shield, +1 Resonance, and +8 Mana to self.',
  target: 'all_heroes',
  manaCost: 6,
  particle: { emitterId: PX.heal, mode: 'impact' },
  script: `
    shield(1d4 + 9, target)
    add_var("local", "Resonance", 1, target)
    heal_mana(8, self)
    play_sound("sfx_magic")
  `,
});

const SP_SURGE: Skill = skill({
  id: 'sk_sp_surge',
  name: 'Trauma Surge',
  description: 'Upgraded Field Triage. 9 Mana, 2-turn CD. Heal ally 28–34 HP, cure all statuses, +10 SP, +2 ATK (2T).',
  target: 'single_hero',
  manaCost: 9,
  cooldownTurns: 2,
  particle: { emitterId: PX.heal, mode: 'impact' },
  script: `
    heal(1d7 + 27, target)
    cure("all", target)
    heal_sp(10, target)
    buff("atk", 2, 2, target)
    play_sound("sfx_heal")
  `,
});

const SP_SANCTUARY: Skill = skill({
  id: 'sk_sp_sanctuary',
  name: 'Sanctuary Beacon',
  description: 'Upgraded Stabilizing Pulse. 14 Mana, 3-turn CD. All allies: +14–18 HP, +10 Shield, +6 SP.',
  target: 'all_heroes',
  manaCost: 14,
  cooldownTurns: 3,
  particle: { emitterId: PX.heal, mode: 'impact' },
  script: `
    heal(1d5 + 13, target)
    shield(10, target)
    heal_sp(6, target)
    play_sound("sfx_heal")
  `,
});

const SP_BASTION: Skill = skill({
  id: 'sk_sp_bastion',
  name: 'Threshold Bastion',
  description: 'Final Ward upgrade. 10 Mana, 2-turn CD. All allies: +16–20 Shield, +2 ATK (2T), +2 Resonance.',
  target: 'all_heroes',
  manaCost: 10,
  cooldownTurns: 2,
  particle: { emitterId: PX.saveGlow, mode: 'impact' },
  script: `
    shield(1d5 + 15, target)
    buff("atk", 2, 2, target)
    add_var("local", "Resonance", 2, target)
    play_sound("sfx_magic")
  `,
});

const SP_LOCKDOWN: Skill = skill({
  id: 'sk_sp_lockdown',
  name: 'Containment Lockdown',
  description: 'Upgraded Dampening Field. 14 Mana, 3-turn CD. All enemies: 8–10 dmg, -3 ATK (2T), -10 SP.',
  target: 'all_monsters',
  attackType: 'ranged',
  manaCost: 14,
  cooldownTurns: 3,
  particle: { emitterId: PX.zap, mode: 'impact' },
  script: `
    dmg(1d3 + 7, target)
    buff("atk", -3, 2, target)
    heal_sp(-10, target)
    play_sound("sfx_trap")
  `,
});

const SP_REWARDS: LevelUpReward[] = [
  { id: 'sp_l2', level: 2, kind: 'learn_skill', skill: SP_DAMPEN, note: 'Learned Dampening Field (ATK/SP debuff).' },
  { id: 'sp_l3', level: 3, kind: 'upgrade_skill', replacesSkillId: SP_PROBE.id, skill: SP_DISRUPTOR, note: 'Taser Probe -> Arc Disruptor (2 coins).' },
  { id: 'sp_l4', level: 4, kind: 'upgrade_skill', replacesSkillId: SP_AEGIS.id, skill: SP_BARRIER, note: 'Aegis Ward -> Resonant Barrier (Allies).' },
  { id: 'sp_l5', level: 5, kind: 'upgrade_skill', replacesSkillId: SP_TRIAGE.id, skill: SP_SURGE, note: 'Field Triage -> Trauma Surge (+2 ATK).' },
  { id: 'sp_l6', level: 6, kind: 'upgrade_skill', replacesSkillId: SP_PULSE.id, skill: SP_SANCTUARY, note: 'Stabilizing Pulse -> Sanctuary Beacon.' },
  { id: 'sp_l7', level: 7, kind: 'upgrade_skill', replacesSkillId: SP_BARRIER.id, skill: SP_BASTION, note: 'Resonant Barrier -> Threshold Bastion.' },
  { id: 'sp_l8', level: 8, kind: 'upgrade_skill', replacesSkillId: SP_DAMPEN.id, skill: SP_LOCKDOWN, note: 'Dampening Field -> Containment Lockdown (AoE).' },
];

export const HERO_SUPPORT: Character = {
  id: 'ch_support',
  name: 'Threshold Medic',
  role: 'TCS Field Support',
  level: 1,
  xp: 0,
  maxHp: 68,
  maxSp: SP_MAX,
  minSp: SP_MIN,
  startSp: 0,
  spRegen: 0,
  maxMana: 55,
  ac: 12,
  backstory: 'TCS medical and containment support specialist equipped with field wards, SP stabilizers, and dampening tech.',
  skills: [SP_PROBE, SP_AEGIS, SP_TRIAGE, SP_PULSE],
  maxSkillSlots: 10,
  levelUpRewards: SP_REWARDS,
};
