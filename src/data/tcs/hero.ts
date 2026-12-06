/**
 * Hero definition (`ch_trainee`), base skills, level-up progression (L2..L8),
 * and the 8 Skill Scrolls distributed across the 5 pocket-dimension portals.
 */
import type { Character, LevelUpReward, LootItem, Skill } from '../../types/scenario';
import { COIN, PX, SP_MAX, SP_MIN } from './core';
import { item, skill } from './lib';

// ---------------------------------------------------------------------------
// Base skills (4 basic TCS training moves)
// ---------------------------------------------------------------------------

export const SK_BATON: Skill = skill({
  id: 'sk_baton_strike',
  name: 'Baton Strike',
  description:
    '2 coins (50+SP). Heads: 4–6 dmg, +2 SP, +1 Resonance. Tails: 1–2 dmg, -1 SP.',
  attackType: 'melee',
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    flip_coins(2, "${COIN}"):
      if_heads:
        dmg(1d3 + 3, target)
        heal_sp(2, self)
        add_var(\"local\", \"Resonance\", 1, self)
      if_tails:
        dmg(1d2, target)
        heal_sp(-1, self)
    play_sound("sfx_hit")
  `,
});

export const SK_GUARD: Skill = skill({
  id: 'sk_tcs_guard',
  name: 'Guard',
  description:
    'Brace behind your regulation baton. Gain 10–12 Shield and +8 Mana. Does not recover SP.',
  target: 'self',
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    shield(1d3 + 9, self)
    heal_mana(8, self)
    play_sound("sfx_hit")
  `,
});

export const SK_FLARE: Skill = skill({
  id: 'sk_flare_toss',
  name: 'Flare Toss',
  description:
    '8 Mana. 1 coin (50+SP). Heads: 9–12 dmg + Burn (2 dmg, 2 turns). Tails: 3–4 dmg.',
  attackType: 'ranged',
  manaCost: 8,
  particle: { emitterId: PX.torch, mode: 'impact' },
  script: `
    flip_coins(1, "${COIN}"):
      if_heads:
        dmg(1d4 + 8, target)
        var_apply(\"local\", \"Burn\", { dmg: 2, count: 2 }, \"add\", target)
      if_tails:
        dmg(1d2 + 2, target)
    play_sound("sfx_magic")
  `,
});

export const SK_DRESSING: Skill = skill({
  id: 'sk_field_dressing',
  name: 'Field Dressing',
  description: '6 Mana, 3-turn CD. Heal 14–18 HP and steady your breathing (+6 SP).',
  target: 'self',
  manaCost: 6,
  cooldownTurns: 3,
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    heal(1d5 + 13, self)
    heal_sp(6, self)
    play_sound("sfx_heal")
  `,
});

// ---------------------------------------------------------------------------
// Level-up skills & upgrades (L2..L8)
// ---------------------------------------------------------------------------

export const SK_NET: Skill = skill({
  id: 'sk_containment_net',
  name: 'Containment Net',
  description:
    '10 Mana, 3-turn CD. 3–5 dmg and spends 2 Resonance to Stun the target (skip next turn).',
  attackType: 'ranged',
  manaCost: 10,
  cooldownTurns: 3,
  particle: { emitterId: PX.zap, mode: 'impact' },
  script: `
    dmg(1d3 + 2, target)
    if self.Resonance.value >= 2:
      skip_turn(1, target, "local", "Resonance", 2)
      log("Containment Net locks the target down!")
    play_sound("sfx_trap")
  `,
});

export const SK_RESONANT_STRIKE: Skill = skill({
  id: 'sk_resonant_strike',
  name: 'Resonant Strike',
  description:
    'Upgraded Baton Strike. 3 coins (50+SP). Heads: 5–7 dmg, +2 SP, +1 Resonance. Tails: 1–2 dmg.',
  attackType: 'melee',
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    flip_coins(3, "${COIN}"):
      if_heads:
        dmg(1d3 + 4, target)
        heal_sp(2, self)
        add_var(\"local\", \"Resonance\", 1, self)
      if_tails:
        dmg(1d2, target)
    play_sound("sfx_hit")
  `,
});

export const SK_SALT_GUARD: Skill = skill({
  id: 'sk_salt_guard',
  name: 'Salt-Line Guard',
  description:
    'Upgraded Guard. Gain 14–16 Shield, +10 Mana, and +1 Resonance. Does not recover SP.',
  target: 'self',
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    shield(1d3 + 13, self)
    heal_mana(10, self)
    add_var(\"local\", \"Resonance\", 1, self)
    play_sound("sfx_hit")
  `,
});

export const SK_PHOSPHOR_FLARE: Skill = skill({
  id: 'sk_phosphor_flare',
  name: 'Phosphor Flare',
  description:
    '10 Mana. 2 coins (50+SP). Heads: 7–10 dmg + Burn (3 dmg, 2 turns). +5 bonus dmg if target is already Burning.',
  attackType: 'ranged',
  manaCost: 10,
  particle: { emitterId: PX.torch, mode: 'impact' },
  script: `
    if target.Burn["count"] > 0:
      dmg(5, target)
    flip_coins(2, "${COIN}"):
      if_heads:
        dmg(1d4 + 6, target)
        var_apply(\"local\", \"Burn\", { dmg: 3, count: 2 }, \"add\", target)
      if_tails:
        dmg(1d2 + 1, target)
    play_sound("sfx_magic")
  `,
});

export const SK_CASCADE_BATON: Skill = skill({
  id: 'sk_cascade_baton',
  name: 'Cascade Baton',
  description:
    'Final Baton upgrade. 4 coins (50+SP). Heads: 6–8 dmg, +2 SP, +1 Resonance. At 5+ Resonance, discharges +12 Resonance burst and resets Resonance.',
  attackType: 'melee',
  particle: { emitterId: PX.slash, mode: 'impact' },
  script: `
    flip_coins(4, "${COIN}"):
      if_heads:
        dmg(1d3 + 5, target)
        heal_sp(2, self)
        add_var(\"local\", \"Resonance\", 1, self)
      if_tails:
        dmg(1d2 + 1, target)
    if self.Resonance.value >= 5:
      dmg(12, target)
      set_var(\"local\", \"Resonance\", 0, self)
      log("Resonance Discharge erupts across the anomaly!")
    play_sound("sfx_hit")
  `,
});

export const SK_BULWARK: Skill = skill({
  id: 'sk_threshold_bulwark',
  name: 'Threshold Bulwark',
  description:
    'Final Guard upgrade. Gain 20–24 Shield, +12 Mana, +2 Resonance, and +2 ATK for 2 turns.',
  target: 'self',
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    shield(1d5 + 19, self)
    heal_mana(12, self)
    add_var(\"local\", \"Resonance\", 2, self)
    buff("atk", 2, 2, self)
    play_sound("sfx_magic")
  `,
});

export const SK_TRIAGE: Skill = skill({
  id: 'sk_triage_protocol',
  name: 'Triage Protocol',
  description:
    'Upgraded Field Dressing. 8 Mana, 3-turn CD. Heal 28–34 HP, cure Bleed/Burn, and +8 SP.',
  target: 'self',
  manaCost: 8,
  cooldownTurns: 3,
  particle: { emitterId: PX.heal, mode: 'caster' },
  script: `
    heal(1d7 + 27, self)
    cure("Burn", self)
    cure("Bleed", self)
    heal_sp(8, self)
    play_sound("sfx_heal")
  `,
});

export const LEVEL_REWARDS: LevelUpReward[] = [
  {
    id: 'lvl_2',
    level: 2,
    kind: 'learn_skill',
    skill: SK_NET,
    note: 'Basic Containment: learned Containment Net.',
  },
  {
    id: 'lvl_3',
    level: 3,
    kind: 'upgrade_skill',
    replacesSkillId: SK_BATON.id,
    skill: SK_RESONANT_STRIKE,
    note: 'Baton Strike upgraded to Resonant Strike (3 coins).',
  },
  {
    id: 'lvl_4',
    level: 4,
    kind: 'upgrade_skill',
    replacesSkillId: SK_GUARD.id,
    skill: SK_SALT_GUARD,
    note: 'Guard upgraded to Salt-Line Guard (+Resonance).',
  },
  {
    id: 'lvl_5',
    level: 5,
    kind: 'upgrade_skill',
    replacesSkillId: SK_FLARE.id,
    skill: SK_PHOSPHOR_FLARE,
    note: 'Flare Toss upgraded to Phosphor Flare (2 coins + Burn synergy).',
  },
  {
    id: 'lvl_6',
    level: 6,
    kind: 'upgrade_skill',
    replacesSkillId: SK_RESONANT_STRIKE.id,
    skill: SK_CASCADE_BATON,
    note: 'Resonant Strike upgraded to Cascade Baton (4 coins + Discharge).',
  },
  {
    id: 'lvl_7',
    level: 7,
    kind: 'upgrade_skill',
    replacesSkillId: SK_SALT_GUARD.id,
    skill: SK_BULWARK,
    note: 'Salt-Line Guard upgraded to Threshold Bulwark.',
  },
  {
    id: 'lvl_8',
    level: 8,
    kind: 'upgrade_skill',
    replacesSkillId: SK_DRESSING.id,
    skill: SK_TRIAGE,
    note: 'Field Dressing upgraded to Triage Protocol.',
  },
];

// ---------------------------------------------------------------------------
// 8 Skill Scrolls (found across Portals 1..5)
// ---------------------------------------------------------------------------

function scroll(
  id: string,
  name: string,
  description: string,
  rarity: LootItem['rarity'],
  teaches: Skill
): LootItem {
  return item({
    id,
    name,
    type: 'scroll',
    rarity,
    description,
    teaches,
  });
}

// Portal 1 (The Basement): 1 scroll
export const SCR_BREAKER = scroll(
  'scr_breaker_switch',
  'Scroll: Breaker Switch',
  'Teaches Breaker Switch — a shock baton strike that can stun on Heads.',
  'uncommon',
  skill({
    id: 'sk_breaker_switch',
    name: 'Breaker Switch',
    description: '8 Mana, 2-turn CD. 1 coin (50+SP). Heads: 10–13 dmg + +4 SP. Tails: 4–5 dmg.',
    attackType: 'melee',
    manaCost: 8,
    cooldownTurns: 2,
    particle: { emitterId: PX.zap, mode: 'impact' },
    script: `
      flip_coins(1, "${COIN}"):
        if_heads:
          dmg(1d4 + 9, target)
          heal_sp(4, self)
          add_var(\"local\", \"Resonance\", 1, self)
        if_tails:
          dmg(1d2 + 3, target)
      play_sound("sfx_hit")
    `,
  })
);

// Portal 2 (The Empty Parking Lot): 2 scrolls
export const SCR_WRENCH = scroll(
  'scr_pipe_wrench',
  'Scroll: Pipe Wrench Pummel',
  'Teaches Pipe Wrench Pummel — 3 heavy coins at the cost of sloppy footwork on Tails.',
  'uncommon',
  skill({
    id: 'sk_pipe_wrench',
    name: 'Pipe Wrench Pummel',
    description: '10 Mana, 2-turn CD. 3 coins (50+SP). Heads: 5–8 dmg. Tails: 1 dmg, -2 SP.',
    attackType: 'melee',
    manaCost: 10,
    cooldownTurns: 2,
    particle: { emitterId: PX.slash, mode: 'impact' },
    script: `
      flip_coins(3, "${COIN}"):
        if_heads:
          dmg(1d4 + 4, target)
          add_var(\"local\", \"Resonance\", 1, self)
        if_tails:
          dmg(1, target)
          heal_sp(-2, self)
      play_sound("sfx_hit")
    `,
  })
);

export const SCR_DAZZLE = scroll(
  'scr_headlight_dazzle',
  'Scroll: Headlight Dazzle',
  'Teaches Headlight Dazzle — blinds an anomaly, draining -12 SP and -2 ATK.',
  'rare',
  skill({
    id: 'sk_headlight_dazzle',
    name: 'Headlight Dazzle',
    description: '9 Mana, 3-turn CD. 5–7 dmg, -12 enemy SP, and -2 enemy ATK for 2 turns.',
    attackType: 'ranged',
    manaCost: 9,
    cooldownTurns: 3,
    particle: { emitterId: PX.zap, mode: 'impact' },
    script: `
      dmg(1d3 + 4, target)
      heal_sp(-12, target)
      buff("atk", -2, 2, target)
      play_sound("sfx_magic")
    `,
  })
);

// Portal 3 (The Abandoned Mall): 2 scrolls
export const SCR_HAYMAKER = scroll(
  'scr_tire_haymaker',
  'Scroll: Resonance Haymaker',
  'Teaches Resonance Haymaker — spends 3 Resonance for a devastating follow-through.',
  'rare',
  skill({
    id: 'sk_resonance_haymaker',
    name: 'Resonance Haymaker',
    description: '12 Mana, 2-turn CD. 2 coins (50+SP), 7–10 dmg/Heads. If Resonance >= 3, spends 3 for +14 dmg.',
    attackType: 'melee',
    manaCost: 12,
    cooldownTurns: 2,
    particle: { emitterId: PX.slash, mode: 'impact' },
    script: `
      if self.Resonance.value >= 3:
        add_var(\"local\", \"Resonance\", -3, self)
        dmg(14, target)
        log("Resonance Haymaker lands with full kinetic charge!")
      flip_coins(2, "${COIN}"):
        if_heads:
          dmg(1d4 + 6, target)
        if_tails:
          dmg(3, target)
      play_sound("sfx_hit")
    `,
  })
);

export const SCR_CLEARANCE = scroll(
  'scr_clearance_sale',
  'Scroll: Clearance Sweep',
  'Teaches Clearance Sweep — hits every enemy in the encounter.',
  'rare',
  skill({
    id: 'sk_clearance_sweep',
    name: 'Clearance Sweep',
    description: '14 Mana, 2-turn CD. Sweeps all enemies for 9–12 dmg and +1 Resonance.',
    target: 'all_monsters',
    attackType: 'ranged',
    manaCost: 14,
    cooldownTurns: 2,
    particle: { emitterId: PX.portal, mode: 'impact' },
    script: `
      dmg(1d4 + 8, target)
      add_var(\"local\", \"Resonance\", 1, self)
      play_sound("sfx_magic")
    `,
  })
);

// Portal 4 (The Deep Forest): 2 scrolls
export const SCR_SALT_CIRCLE = scroll(
  'scr_salt_circle',
  'Scroll: Salt Circle',
  'Teaches Salt Circle — purifies status ailments, raises a Shield, and restores Mana.',
  'rare',
  skill({
    id: 'sk_salt_circle',
    name: 'Salt Circle',
    description: '6 Mana, 4-turn CD. Cure all statuses, gain 18–22 Shield, +10 Mana, +5 SP.',
    target: 'self',
    manaCost: 6,
    cooldownTurns: 4,
    particle: { emitterId: PX.heal, mode: 'caster' },
    script: `
      cure("all", self)
      shield(1d5 + 17, self)
      heal_mana(10, self)
      heal_sp(5, self)
      play_sound("sfx_heal")
    `,
  })
);

export const SCR_WHISTLE = scroll(
  'scr_hunters_whistle',
  'Scroll: Warden Whistle',
  'Teaches Warden Whistle — sharpens focus (+3 ATK for 3 turns, +8 SP, +2 Resonance).',
  'rare',
  skill({
    id: 'sk_warden_whistle',
    name: 'Warden Whistle',
    description: '8 Mana, 4-turn CD. +3 ATK for 3 turns, +8 SP, +2 Resonance.',
    target: 'self',
    manaCost: 8,
    cooldownTurns: 4,
    particle: { emitterId: PX.saveGlow, mode: 'caster' },
    script: `
      buff("atk", 3, 3, self)
      heal_sp(8, self)
      add_var(\"local\", \"Resonance\", 2, self)
      play_sound("sfx_coin")
    `,
  })
);

// Portal 5 (The Graveyard): 1 scroll
export const SCR_LAST_RITES = scroll(
  'scr_last_rites',
  'Scroll: Threshold Last Rites',
  'Teaches Threshold Last Rites — containment finisher that spikes against wounded anomalies.',
  'legendary',
  skill({
    id: 'sk_last_rites',
    name: 'Threshold Last Rites',
    description: '16 Mana, 3-turn CD. 3 coins (50+SP), 8–11 dmg/Heads. +14 dmg if target HP < 35%.',
    attackType: 'ranged',
    manaCost: 16,
    cooldownTurns: 3,
    particle: { emitterId: PX.portal, mode: 'impact' },
    script: `
      if target.hp < 35%:
        dmg(14, target)
        log("Last Rites seals the weakened anomaly!")
      flip_coins(3, "${COIN}"):
        if_heads:
          dmg(1d4 + 7, target)
          heal_sp(2, self)
        if_tails:
          dmg(3, target)
      play_sound("sfx_magic")
    `,
  })
);

export const ALL_SCROLLS: LootItem[] = [
  SCR_BREAKER,
  SCR_WRENCH,
  SCR_DAZZLE,
  SCR_HAYMAKER,
  SCR_CLEARANCE,
  SCR_SALT_CIRCLE,
  SCR_WHISTLE,
  SCR_LAST_RITES,
];

// ---------------------------------------------------------------------------
// Hero Character
// ---------------------------------------------------------------------------

export const HERO_TRAINEE: Character = {
  id: 'ch_trainee',
  name: 'Field Trainee',
  role: 'TCS Containment Agent',
  level: 1,
  xp: 0,
  maxHp: 70,
  maxSp: SP_MAX,
  minSp: SP_MIN,
  startSp: 0,
  spRegen: 0,
  maxMana: 40,
  ac: 12,
  backstory:
    'Fresh out of Threshold Containment Services basic training. Armed with a regulation baton, signal flares, and a provisional clearance badge.',
  skills: [SK_BATON, SK_GUARD, SK_FLARE, SK_DRESSING],
  maxSkillSlots: 10,
  levelUpRewards: LEVEL_REWARDS,
};
