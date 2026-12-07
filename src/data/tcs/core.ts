/**
 * Campaign-wide rules, variables, lifecycle hooks, particles & audio ids for the TCS campaign.
 */
import { PARTICLE_PRESETS } from '../../engine/particleEngine';
import type {
  MediaAsset,
  ParticleEmitterConfig,
  ScenarioRules,
  VariableDef,
  EffectBlock,
} from '../../types/scenario';
import { S } from './lib';

// ---------------------------------------------------------------------------
// Audio (ids come from the author's `mediaPool.json`)
// ---------------------------------------------------------------------------

export const BGM = {
  normal1: 'bgm_mxbhi0hh_10_wfu',
  normal2: 'bgm_mxbhi0it_9_51f',
  normal3: 'bgm_mxbhi0ib_8_r5y',
  normal4: 'bgm_mxbhi0h5_7_aem',
  ambush: 'bgm_mxbhi0i4_3_lse',
  danger: 'bgm_mxbhi0hc_4_7mp',
  boss1: 'bgm_mxbhi0ho_5_kja',
  boss2: 'bgm_mxbhi0im_6_vq5',
  boss3: 'bgm_mxbhi0id_2_yk5',
  boss4: 'bgm_mxbhi0hr_1_pyt',
  finalboss: 'bgm_mxbhi0j1_0_85c',
  // Built-in synth loops (always available) for exploration.
  hub: 'bgm_town',
  dungeon: 'bgm_dungeon',
} as const;

/** Standard battle track used by each wing's Miniboss ("standard battle music"). */
export const MINIBOSS_BGM: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: BGM.normal1,
  2: BGM.normal2,
  3: BGM.normal3,
  4: BGM.normal4,
  5: BGM.normal2,
};

/** Dedicated Main Boss track per wing. Wing 5 uses the `finalboss` track. */
export const BOSS_BGM: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: BGM.boss1,
  2: BGM.boss2,
  3: BGM.boss3,
  4: BGM.boss4,
  5: BGM.finalboss,
};

// ---------------------------------------------------------------------------
// Signed SP system
// ---------------------------------------------------------------------------

export const SP_MIN = -45;
export const SP_MAX = 45;
/** SP granted on a hero Ambush (hero strikes first) and drained on Danger (enemy strikes first). */
export const AMBUSH_SP = 10;
export const DANGER_SP = 10;
/** Heads% for every coin: 50 + SP (clamped by the engine to 0–100). */
export const COIN = '50 + SP';

// ---------------------------------------------------------------------------
// Variables (kept: the author's 5 statuses; added: hero stack resource)
// ---------------------------------------------------------------------------

export const RESONANCE_CAP = 8;

export const TCS_VARIABLES: VariableDef[] = [
  {
    id: 'var_mxaku5wh',
    name: 'Bleed',
    scope: 'local',
    mode: 'dict',
    initialValue: 0,
    initialDict: { dmg: 0, count: 0 },
    description: '[Skill Used] Deals HP damage to self by dmg then lowers count by 1',
  },
  {
    id: 'var_mxakzyf5',
    name: 'Burn',
    scope: 'local',
    mode: 'dict',
    initialValue: 0,
    initialDict: { dmg: 0, count: 0 },
    description: '[Turn End] Deals HP damage to self by dmg then lowers count by 1',
  },
  {
    id: 'var_mxal2kcf',
    name: 'Rupture',
    scope: 'local',
    mode: 'dict',
    initialValue: 0,
    initialDict: { dmg: 0, count: 0 },
    description: '[When Struck] Deals HP damage to self by dmg then lowers count by 1',
  },
  {
    id: 'var_mxala7y0',
    name: 'Erode',
    scope: 'local',
    mode: 'dict',
    initialValue: 0,
    initialDict: { dmg: 0, count: 0 },
    description: '[Skill Used] Deals MP damage to self by dmg then lowers count by 1',
  },
  {
    id: 'var_mxald4rv',
    name: 'Sinking',
    scope: 'local',
    mode: 'dict',
    initialValue: 0,
    initialDict: { dmg: 0, count: 0 },
    description: '[When Struck] Deals SP damage to self by dmg then lowers count by 1',
  },
  {
    id: 'var_tcs_resonance',
    name: 'Resonance',
    scope: 'local',
    mode: 'single',
    initialValue: 0,
    description:
      'Trainee stack resource (0–8). Built by Baton strikes and Guard upgrades; spent by Containment Net, Cascade Baton, Haymaker and finishers. Stored per character.',
  },
  {
    id: 'var_tcs_sorrow',
    name: 'Sorrow',
    scope: 'local',
    mode: 'dict',
    initialValue: 0,
    initialDict: { sp: 3, count: 0 },
    description: '[Turn Start] Drains SP by sp (default 3) for count turns (both heroes and monsters)',
  },
  {
    id: 'var_tcs_wing',
    name: 'Wing',
    scope: 'global',
    mode: 'single',
    initialValue: 0,
    description: 'Highest portal wing cleared (0–5). Updated by Main Boss defeat hooks; drives hub NPC reactions.',
  },
];

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export function buildTcsMusicAssets(): MediaAsset[] {
  const tracks: Array<[string, string]> = [
    [BGM.normal1, 'normal1'],
    [BGM.normal2, 'normal2'],
    [BGM.normal3, 'normal3'],
    [BGM.normal4, 'normal4'],
    [BGM.ambush, 'ambush'],
    [BGM.danger, 'danger'],
    [BGM.boss1, 'boss1'],
    [BGM.boss2, 'boss2'],
    [BGM.boss3, 'boss3'],
    [BGM.boss4, 'boss4'],
    [BGM.finalboss, 'finalboss'],
  ];
  return tracks.map(([id, name]) => ({
    id,
    name,
    kind: 'music',
    mimeType: 'audio/mpeg',
    dataUrl: `./audio/tcs/${name}.mp3`,
    createdAt: '2026-12-06T00:00:00.000Z',
  }));
}

export function buildTcsRules(): ScenarioRules {
  return {
    coinHeadsFormula: COIN,
    trapDc: 12,
    trapDamageFormula: '5',
    turnOrderMode: 'initiative',
    critMin: 20,
    fumbleMax: 1,
    customDiceSides: [4, 6, 8, 10, 12, 20, 100],
    xpToNextLevelFormula: 'level * 100',
    hpPerLevelFormula: '8',
    dmgPerLevelFormula: 'level / 3',
    directionalAmbushEnabled: true,
    enemySightConeEnabled: true,
    enemySightRange: 6,
    aggroRadius: 2.5,
    backstabCheckMode: 'd20',
    backstabSuccessMin: 8,
    backstabFumbleMax: 1,
    battleBgmId: BGM.normal1,
    battleBgmIds: [BGM.normal1, BGM.normal2, BGM.normal3, BGM.normal4],
    advantageBgmId: BGM.ambush,
    advantageBgmIds: [BGM.ambush],
    disadvantageBgmId: BGM.danger,
    disadvantageBgmIds: [BGM.danger],
    bossBgmId: BGM.boss1,
    bossBgmIds: [BGM.boss1, BGM.boss2, BGM.boss3, BGM.boss4],
    exploreBgmId: BGM.dungeon,
  };
}

// ---------------------------------------------------------------------------
// Global lifecycle hooks
// ---------------------------------------------------------------------------

export interface TcsHooks {
  globalTurnStart: EffectBlock[];
  globalTurnEnd: EffectBlock[];
  globalCombatStart: EffectBlock[];
  globalCombatEnd: EffectBlock[];
  globalHeroAmbush: EffectBlock[];
  globalEnemyDanger: EffectBlock[];
  globalMonsterDefeat: EffectBlock[];
}

export function buildTcsHooks(): TcsHooks {
  return {
    globalTurnStart: S(
      `
      if self.Sorrow["count"] > 0:
        heal_sp(-self.Sorrow["sp"], self)
        self.Sorrow["count"] -= 1
      `,
      'globalTurnStart'
    ),
    // Status ticks (Burn: turn end; Bleed: after the unit's skill, i.e. at turn end) + stack cap.
    globalTurnEnd: S(
      `
      if self.Burn["count"] > 0:
        deal_var("local", "Burn", "dmg", self)
        self.Burn["count"] -= 1
      if self.Bleed["count"] > 0:
        deal_var("local", "Bleed", "dmg", self)
        self.Bleed["count"] -= 1
      if self.Resonance.value > ${RESONANCE_CAP}:
        set_var("local", "Resonance", ${RESONANCE_CAP}, self)
      `,
      'globalTurnEnd'
    ),
    // Every new fight begins with a clean slate of Resonance so stacks never leak across encounters.
    globalCombatStart: S(`set_var("local", "Resonance", 0, self)`, 'globalCombatStart'),
    globalCombatEnd: S(
      `
      cure("all", self)
      clear_shield(self)
      `,
      'globalCombatEnd'
    ),
    // Ambush: the lead hero strikes first and gains +SP.
    globalHeroAmbush: S(
      `
      heal_sp(${AMBUSH_SP}, self)
      log("AMBUSH! The Trainee strikes first (+${AMBUSH_SP} SP)")
      `,
      'globalHeroAmbush'
    ),
    // Danger: the lead enemy strikes first, hero (target) loses SP.
    globalEnemyDanger: S(
      `
      heal_sp(-${DANGER_SP}, target)
      log("DANGER! The enemy strikes first (-${DANGER_SP} SP)")
      `,
      'globalEnemyDanger'
    ),
    // When an enemy falls, surviving enemies suffer Sorrow (-3 SP at turn start for 3 turns).
    globalMonsterDefeat: S(
      `
      var_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", all_monsters)
      log("A monster fell — surviving monsters are afflicted with Sorrow (-3 SP/turn for 3 turns)!")
      `,
      'globalMonsterDefeat'
    ),
  };
}

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------

const byId = (id: string) => PARTICLE_PRESETS.find((p) => p.id === id)!;

export const PX = {
  torch: 'preset_torch_fire',
  slash: 'preset_slash_impact',
  heal: 'preset_healing_sparkles',
  poison: 'preset_poison_cloud',
  portal: 'preset_portal_swirl',
  saveGlow: 'tcs_save_glow',
  bossAura: 'tcs_boss_aura',
  steam: 'tcs_steam',
  fireflies: 'tcs_fireflies',
  spirits: 'tcs_spirits',
  zap: 'tcs_zap',
} as const;

export function buildTcsParticles(): Record<string, ParticleEmitterConfig> {
  const base = byId('preset_healing_sparkles');
  const custom: ParticleEmitterConfig[] = [
    {
      ...base,
      id: PX.saveGlow,
      name: 'Savepoint Glow',
      loop: true,
      emissionRate: 10,
      burstCount: 8,
      spread: 360,
      speedStart: 16,
      speedEnd: 4,
      gravityY: -10,
      colorStart: '#6ee7b7',
      colorEnd: '#10b981',
    },
    {
      ...byId('preset_torch_fire'),
      id: PX.bossAura,
      name: 'Boss Aura',
      emissionRate: 36,
      burstCount: 24,
      sizeStart: 18,
      sizeEnd: 4,
      spread: 90,
      colorStart: '#f87171',
      colorEnd: '#4c0519',
    },
    {
      ...byId('preset_poison_cloud'),
      id: PX.steam,
      name: 'Steam Plume',
      colorStart: '#e5e7eb',
      colorEnd: '#9ca3af',
      alphaStart: 0.5,
      speedStart: 30,
      gravityY: -30,
    },
    {
      ...byId('preset_healing_sparkles'),
      id: PX.fireflies,
      name: 'Fireflies',
      loop: true,
      emissionRate: 8,
      burstCount: 6,
      spread: 360,
      speedStart: 14,
      speedEnd: 6,
      gravityY: -6,
      colorStart: '#fef08a',
      colorEnd: '#4ade80',
    },
    {
      ...byId('preset_poison_cloud'),
      id: PX.spirits,
      name: 'Restless Spirits',
      colorStart: '#c4b5fd',
      colorEnd: '#312e81',
      alphaStart: 0.45,
      emissionRate: 10,
    },
    {
      ...byId('preset_slash_impact'),
      id: PX.zap,
      name: 'Arc Zap',
      colorStart: '#7dd3fc',
      colorEnd: '#6366f1',
      burstCount: 30,
    },
  ];
  const out: Record<string, ParticleEmitterConfig> = {};
  for (const p of PARTICLE_PRESETS) out[p.id] = p;
  for (const p of custom) out[p.id] = p;
  return out;
}
