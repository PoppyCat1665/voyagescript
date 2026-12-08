export interface ApiParam {
  name: string;
  type: string;
  description: string;
}

export interface ApiEntry {
  id: string;
  name: string;
  category:
    | 'Game: Movement & Controls'
    | 'Game: Monster AI & Spawns'
    | 'Game: Combat & Progression'
    | 'Game: Co-op & NPCs'
    | 'Game: Studio & Save Files'
    | 'Combat & Actions'
    | 'Control Flow'
    | 'Variables & Stacks'
    | 'Items & Inventory'
    | 'Luck & Coins'
    | 'Properties & Scopes'
    | 'Formulas & Hooks'
    | 'Map & Grid';
  signature: string;
  summary: string;
  params?: ApiParam[];
  returns?: string;
  examples: string[];
}

export const API_CATEGORIES: ApiEntry['category'][] = [
  'Game: Movement & Controls',
  'Game: Monster AI & Spawns',
  'Game: Combat & Progression',
  'Game: Co-op & NPCs',
  'Game: Studio & Save Files',
  'Combat & Actions',
  'Control Flow',
  'Variables & Stacks',
  'Items & Inventory',
  'Luck & Coins',
  'Properties & Scopes',
  'Formulas & Hooks',
  'Map & Grid',
];

export const API_DOCS: ApiEntry[] = [
  {
    id: 'dmg',
    name: 'dmg',
    category: 'Combat & Actions',
    signature: 'dmg(expr: number | min..max | formula, scope: Scope)',
    summary:
      'Deals deterministic damage to the specified target(s). Absorbed by Shield first before reducing HP. Supports fixed numbers, predetermined ranges, or math/variable formulas.',
    params: [
      { name: 'expr', type: 'number | range | formula', description: 'e.g. 10, 6..10, 10 * Burn["dmg"], or Burn["turns"] * Burn["dmg"]' },
      { name: 'scope', type: 'Scope', description: 'target, self, all_enemy, or all_ally' },
    ],
    examples: [
      'dmg(10, self)',
      'dmg(6..10, target)',
      'dmg(10 * Burn["dmg"], target)',
      'dmg(Burn["turns"] * Burn["dmg"], all_enemy)',
    ],
  },
  {
    id: 'heal',
    name: 'heal',
    category: 'Combat & Actions',
    signature: 'heal(expr: number | min..max | formula, scope: Scope)',
    summary: 'Restores HP to the target(s), clamped at their maxHp.',
    params: [
      { name: 'expr', type: 'number | range | formula', description: 'e.g. 8, 5..9, or Charge * 2' },
      { name: 'scope', type: 'Scope', description: 'target, self, all_enemy, or all_ally' },
    ],
    examples: ['heal(5..9, self)', 'heal(Burn["dmg"] * 2, all_ally)'],
  },
  {
    id: 'shield',
    name: 'shield',
    category: 'Combat & Actions',
    signature: 'shield(expr: number | min..max | formula, scope: Scope)',
    summary: 'Grants temporary Shield to the target(s) that absorbs incoming damage before HP.',
    params: [
      { name: 'expr', type: 'number | range | formula', description: 'e.g. 5, 4..7, or Charge * 3' },
      { name: 'scope', type: 'Scope', description: 'target, self, all_enemy, or all_ally' },
    ],
    examples: ['shield(4..7, self)', 'shield(Charge * 3, self)'],
  },
  {
    id: 'buff',
    name: 'buff',
    category: 'Combat & Actions',
    signature: 'buff(stat: string, amount: number, turns: number, scope: Scope)',
    summary: 'Applies a temporary stat or AC modifier to target(s) for N turns.',
    params: [
      { name: 'stat', type: '"str" | "dex" | "con" | "int" | "wis" | "cha" | "ac"', description: 'Stat to modify' },
      { name: 'amount', type: 'number', description: 'Positive or negative modifier (e.g. +2 or -1)' },
      { name: 'turns', type: 'number', description: 'Duration in turns' },
      { name: 'scope', type: 'Scope', description: 'target, self, all_enemy, or all_ally' },
    ],
    examples: ['buff("ac", +2, 2, self)', 'buff("str", +3, 3, all_ally)'],
  },
  {
    id: 'log',
    name: 'log',
    category: 'Combat & Actions',
    signature: 'log(message: string)',
    summary: 'Prints a custom narrative message to the Session Log.',
    params: [{ name: 'message', type: 'string', description: 'Text to display in the log' }],
    examples: ['log("Dawnlight Execution triggered!")'],
  },
  {
    id: 'if_elif_else',
    name: 'if / elif / else',
    category: 'Control Flow',
    signature: 'if <condition>:\n  ...\nelif <condition>:\n  ...\nelse:\n  ...',
    summary: 'Python-style conditional branching with unlimited elif branches and an optional else fallback. Uses 2-space indentation.',
    examples: [
      'if has_item("Sunstone Shard", 1):\n  dmg(20, target)\nelif target.hp < 50%:\n  dmg(10..14, target)\nelse:\n  dmg(6..8, target)',
    ],
  },
  {
    id: 'for_range',
    name: 'for _ in range(N)',
    category: 'Control Flow',
    signature: 'for _ in range(count: number):',
    summary: 'Repeats the indented block N times (1–10), ideal for multi-hit skills.',
    params: [{ name: 'count', type: 'number', description: 'Number of repetitions (1–10)' }],
    examples: ['for _ in range(3):\n  dmg(3..5, target)'],
  },
  {
    id: 'dict_assign',
    name: 'Dictionary Variables (dict["key"])',
    category: 'Variables & Stacks',
    signature: 'scope.VarName["key"] += amount | scope.VarName["key"] = value | scope.VarName["key"] -= amount',
    summary: 'Reads or mutates custom key-value pairs inside a Python-style Dictionary variable on target, self, all_enemy, all_ally, or global.',
    params: [
      { name: 'scope', type: 'target | self | all_enemy | all_ally | global', description: 'Which unit(s) or global state to modify' },
      { name: 'VarName', type: 'identifier', description: 'Dictionary variable name (e.g. Burn, Bleed, Quest)' },
      { name: 'key', type: 'string', description: 'Any custom key (e.g. "dmg", "turns", "stage")' },
      { name: 'amount', type: 'number', description: 'Integer value to add, subtract, or assign' },
    ],
    examples: [
      'target.Burn["dmg"] += 4',
      'target.Burn["turns"] += 2',
      'self.Burn["turns"] -= 1',
      'global.Quest["stage"] = 2',
    ],
  },
  {
    id: 'var_apply',
    name: 'var_apply (Apply Declared Variable)',
    category: 'Variables & Stacks',
    signature: 'var_apply(varScope: "global" | "local", varName: string, values: number | {key: number}, op: "add" | "set", targetScope?: Scope)',
    summary:
      'Applies a variable declared in the Variables & Rules tab. For Dictionary variables (e.g. Burn {dmg, count}), sets or adds all keys in one block; for Single variables (e.g. Doom), updates the single value.',
    params: [
      { name: 'varScope', type: '"global" | "local"', description: 'Scope defined in Variables & Rules' },
      { name: 'varName', type: 'string', description: 'Declared variable name (e.g. "Burn", "Wound", "Doom")' },
      { name: 'values', type: 'number | {key: number}', description: 'Single value or dictionary key deltas/values' },
      { name: 'op', type: '"add" | "set"', description: 'Add to existing values (+=) or overwrite (=)' },
      { name: 'targetScope', type: 'Scope (local only)', description: 'target, self, all_enemy, all_ally, lowest_hp_ally, lowest_sp_ally, lowest_mana_ally' },
    ],
    examples: [
      'var_apply("local", "Burn", {dmg: 3, count: 2}, "add", target)',
      'var_apply("global", "Doom", 1, "add", self)',
    ],
  },
  {
    id: 'var_unit',
    name: 'var (Unit-Exclusive Local Variable)',
    category: 'Variables & Stacks',
    signature: 'var(varName: string, op: "+=" | "=", amount: number, targetScope?: Scope)',
    summary:
      'Creates or modifies a unit-exclusive local counter or tag (such as Charge, Marked, or Combo) directly on the actor or target without needing a global declaration.',
    params: [
      { name: 'varName', type: 'string', description: 'Local variable name (e.g. "Charge", "Marked")' },
      { name: 'op', type: '"+=" | "="', description: 'Increment (+=) or set (=)' },
      { name: 'amount', type: 'number', description: 'Numeric value or delta' },
      { name: 'targetScope', type: 'Scope', description: 'self, target, all_ally, all_enemy, etc.' },
    ],
    examples: [
      'var("Charge", "+=", 1, self)',
      'var("Marked", "=", 1, target)',
    ],
  },
  {
    id: 'has_item',
    name: 'has_item',
    category: 'Items & Inventory',
    signature: 'has_item(itemName: string, minQty?: number): boolean',
    summary: 'Condition that returns true if the party bag contains at least minQty of the named item (case-insensitive).',
    params: [
      { name: 'itemName', type: 'string', description: 'Exact name of the item' },
      { name: 'minQty', type: 'number', description: 'Minimum quantity required (defaults to 1)' },
    ],
    returns: 'boolean (use inside if / elif)',
    examples: ['if has_item("Sunstone Shard", 1):\n  take_item("Sunstone Shard", 1)\n  dmg(25, target)'],
  },
  {
    id: 'give_gold_take_gold',
    name: 'give_gold / take_gold',
    category: 'Items & Inventory',
    signature: 'give_gold(amount: number) | take_gold(amount: number)',
    summary: 'Awards Gold to or deducts Gold from the party purse.',
    params: [
      { name: 'amount', type: 'number', description: 'Gold amount to add or subtract' },
    ],
    examples: [
      'give_gold(25)',
      'take_gold(10)',
    ],
  },
  {
    id: 'cure',
    name: 'cure',
    category: 'Combat & Actions',
    signature: 'cure(varName: string | "all", scope: Scope)',
    summary: 'Clears a specific status stack (e.g. "Burn", "Bleed") or "all" local status stacks on the target(s).',
    params: [
      { name: 'varName', type: 'string', description: 'Variable name to cleanse, or "all"' },
      { name: 'scope', type: 'Scope', description: 'self, target, all_heroes, all_monsters, ran_hero, ran_monster, ran_all, or a var target' },
    ],
    examples: [
      'cure("Burn", all_heroes)',
      'cure("all", self)',
    ],
  },
  {
    id: 'clear_shield',
    name: 'clear_shield',
    category: 'Combat & Actions',
    signature: 'clear_shield(scope: Scope)',
    summary: 'Resets temporary Shield to 0 on the target(s). Useful in Global On Combat End hooks so shields expire after each battle.',
    params: [
      { name: 'scope', type: 'Scope', description: 'self, target, all_heroes, all_monsters, ran_hero, ran_monster, ran_all, or a var target' },
    ],
    examples: [
      'clear_shield(self)',
      'clear_shield(all_heroes)',
    ],
  },
  {
    id: 'revive',
    name: 'revive',
    category: 'Combat & Actions',
    signature: 'revive(hp: number, scope: Scope)',
    summary: 'Revives defeated (0 HP) units in the target scope with the specified HP. Random scopes pick 1 random fallen unit.',
    params: [
      { name: 'hp', type: 'number', description: 'HP restored on revival (clamped to maxHp)' },
      { name: 'scope', type: 'Scope', description: 'all_heroes, ran_hero, target, self, all_monsters, ran_monster, ran_all, or a var target' },
    ],
    examples: ['revive(18, all_heroes)', 'revive(15, ran_hero)'],
  },
  {
    id: 'give_take_item',
    name: 'give_item / take_item',
    category: 'Items & Inventory',
    signature: 'give_item(itemName: string, qty: number)\ntake_item(itemName: string, qty: number)',
    summary: 'Adds or removes items from the party inventory bag.',
    params: [
      { name: 'itemName', type: 'string', description: 'Item name' },
      { name: 'qty', type: 'number', description: 'Quantity to give or take' },
    ],
    examples: ['give_item("Crimson Vitality Vial", 1)', 'take_item("Flower", 5)'],
  },
  {
    id: 'flip_coins',
    name: 'flip_coins',
    category: 'Luck & Coins',
    signature: 'flip_coins(coins: number, headsChanceFormula: string):\n  if_heads:\n    ...\n  if_tails:\n    ...',
    summary: 'Flips N coins where each coin’s Heads % is computed from a formula (clamped 0–100%), running if_heads or if_tails per flip.',
    params: [
      { name: 'coins', type: 'number', description: 'Number of coins to flip (1–10)' },
      { name: 'headsChanceFormula', type: 'string', description: 'Formula for Heads % (e.g. "50 + SP * 2")' },
    ],
    examples: [
      'flip_coins(2, "50 + SP * 2"):\n  if_heads:\n    dmg(6..10, target)\n  if_tails:\n    log("Tails!")',
    ],
  },
  {
    id: 'luck_conditions',
    name: 'Luck Conditions (d20 / coin)',
    category: 'Luck & Coins',
    signature: 'd20 >= 12 | coin == "Heads"',
    summary: 'Inline luck conditions usable inside if / elif statements.',
    examples: [
      'if d20 >= 15:\n  dmg(18, target)',
      'if coin == "Heads":\n  heal(10, self)',
    ],
  },
  {
    id: 'faction_conditions',
    name: 'Faction Checks (IsHero / IsMonster)',
    category: 'Control Flow',
    signature: 'IsHero(unit) | IsMonster(unit)',
    summary: 'Checks whether a unit (target, actor, or a stored var target like Target1) is a Hero or a Monster. Defaults to target if omitted.',
    examples: [
      'var Target1 = ran_all\nif IsMonster(Target1):\n  dmg(10, Target1)\nelif IsHero(Target1):\n  heal(8, Target1)',
    ],
  },
  {
    id: 'target_var',
    name: 'Store Target Variable (var)',
    category: 'Properties & Scopes',
    signature: 'var Target1 = ran_monster | ran_hero | ran_all | target | self',
    summary: 'Picks and stores a specific unit in a named variable so multiple blocks and if-checks can act on that exact unit.',
    examples: [
      'var Target1 = ran_monster\ndmg(5..8, Target1)\nTarget1.Burn["dmg"] += 2',
    ],
  },
  {
    id: 'scopes',
    name: 'Scopes (target, self, all_monsters/heroes, ran_*, lowest_*_ally)',
    category: 'Properties & Scopes',
    signature: 'target | self | all_monsters | all_heroes | ran_monster | ran_hero | ran_all | lowest_hp_ally | lowest_sp_ally | lowest_mana_ally | <TargetVar>',
    summary:
      'Defines which combatant(s) receive an effect. Random scopes roll a fresh living unit each time they run, and lowest_hp_ally / lowest_sp_ally / lowest_mana_ally target the living ally with the lowest HP%, SP%, or Mana%.',
    examples: [
      'dmg(8..12, all_monsters)',
      'heal(5..8, lowest_hp_ally)',
      'heal_sp("dmgDealt * 0.2", lowest_sp_ally)',
      'dmg(6..9, ran_monster)',
      'heal(6, ran_hero)',
      'dmg(10, ran_all)',
    ],
  },
  {
    id: 'unit_props',
    name: 'Unit & Variable Properties',
    category: 'Properties & Scopes',
    signature: 'actor.hp | actor.sp | actor.mana | target.hp | dmgDealt | lastDmg | Var["key"] | global.Var.value',
    summary:
      'Readable properties inside conditions and math formulas. SP, maxSP, Mana, maxMana, dmgDealt (cumulative damage dealt so far in the skill), and lastDmg (most recent hit damage) are available as standalone identifiers.',
    examples: [
      'if target.hp < 50%:\n  dmg(10 * Burn["dmg"], target)',
      'if global.Doom.value >= 3:\n  dmg(global.Doom.value * 2, all_monsters)',
      'flip_coins(1, "50 + SP * 2"):\n  if_heads:\n    heal_sp("dmgDealt * 0.2", lowest_sp_ally)',
    ],
  },
  {
    id: 'heal_sp_mana',
    name: 'Restore Sanity (SP) & Mana',
    category: 'Combat & Actions',
    signature: 'heal_sp(amount, scope) | heal_mana(amount, scope)',
    summary: 'Restores Sanity (SP) or Mana up to the target unit\'s maxSp / maxMana. Great for Turn Start Scripts or restorative skills/items.',
    params: [
      { name: 'amount', type: 'number | range | formula', description: 'e.g. 15, 10..20, or "level * 3"' },
      { name: 'scope', type: 'TargetScope', description: 'target, self, all_enemy, or all_ally' },
    ],
    examples: [
      '# Global Turn Start SP regen:\nheal_sp(15, self)',
      '# Arcane Meditation skill:\nheal_mana(20, self)',
    ],
  },
  {
    id: 'skip_turn',
    name: 'Skip Turn (with Optional Stack Cost)',
    category: 'Combat & Actions',
    signature: 'skip_turn(turns, scope[, "local"|"global", "VarName", cost])',
    summary: 'Stuns target(s) so their upcoming turn(s) are skipped. Optionally requires and consumes X stacks of a variable from the caster.',
    params: [
      { name: 'turns', type: 'number', description: 'Number of turns to skip (1+)' },
      { name: 'scope', type: 'TargetScope', description: 'target, self, all_enemy, or all_ally' },
      { name: 'stackScope / stackVar / stackCost', type: 'optional', description: 'Variable scope, name, and stack cost required on caster' },
    ],
    examples: [
      'skip_turn(1, target)',
      'skip_turn(1, target, "local", "Focus", 2)',
    ],
  },
  {
    id: 'multiplayer_overview',
    name: 'Multiplayer & Proximity Encounters (v2.8.0-dev21)',
    category: 'Formulas & Hooks',
    signature: 'Host room code -> Lobby (1 hero per player) -> Host-authoritative encounters',
    summary:
      'Serverless WebRTC multiplayer: the Host holds canonical state, runs enemy AI, proximity pulls and SP coin flips; peers send intents and render broadcasts. Combat starts a single-tile encounter pulling everything within aggroRadius. Free-roam heroes stepping on the combat tile (SP coin flip, Heads fires On Ambush) and free-roam enemies (no scripts) join after the current action, inserted by advantage / normal / disadvantage rules. Disconnected peers re-bind to their hero and teleport to the Host tile.',
    examples: [
      '# Invite link:\nhttps://<host>/?room=ABC123',
    ],
  },
  {
    id: 'hooks_overview',
    name: 'Lifecycle Hooks (Combat & Turn)',
    category: 'Formulas & Hooks',
    signature: 'On Combat Start | On Combat End | On Turn Start | On Turn End | On Combat Enter | On Ambush | On Defeat | On Monster Defeat',
    summary:
      'Attach scripts to Characters, Enemies, or Global Rules to run automatically when combat starts/ends or at the start/end of every turn. Characters also support On Combat Enter, On Ambush, and On Monster Defeat. Enemies support On Defeat (fires when that enemy drops to 0 HP, with target = killer). Global Rules also support Global On Monster Defeat (fires whenever any enemy is defeated in combat).',
    examples: [
      '# Example Global On Turn End (Burn tick):\nif actor.Burn["turns"] > 0:\n  dmg(actor.Burn["dmg"], self)\n  self.Burn["turns"] -= 1',
      '# Example Hero On Combat Enter:\nshield(4, self)\nlog("Entered the fray!")',
      '# Example Monster On Defeat (target = killer) & Global On Monster Defeat:\nvar_apply("local", "Sorrow", { sp: 3, count: 3 }, "add", all_monsters)',
    ],
  },
  {
    id: 'locked_doors',
    name: 'Conditional Locked Doors',
    category: 'Map & Grid',
    signature: 'kind: "door" + doorCondition (has_item | enemy_defeated | event_resolved | global_var)',
    summary:
      'Placed in Map Editor via Locked Door (🔒). Blocks movement until its unlock condition is satisfied, toggling open (🔓) automatically or unlocked via [E] / Interact when holding a key.',
    params: [
      { name: 'has_item', type: 'itemName, minQty, consumeKey', description: 'Unlocks when party holds the key/item (optionally consumes it on interact)' },
      { name: 'enemy_defeated', type: 'placementId', description: 'Unlocks when the linked Monster Node is defeated' },
      { name: 'event_resolved', type: 'placementId', description: 'Unlocks when the linked Event Trigger is resolved' },
      { name: 'global_var', type: 'varName, field?, op, value', description: 'Unlocks when a global variable or dict key satisfies the comparison' },
    ],
    examples: [
      '{ kind: "has_item", itemName: "Bastion Gate Key", minQty: 1, consumeKey: true }',
      '{ kind: "enemy_defeated", placementId: "ae_p2_boss" }',
      '{ kind: "global_var", varName: "Quest", field: "stage", op: ">=", value: 1 }',
    ],
  },
  {
    id: 'event_triggers',
    name: 'Event Triggers (0-Action, Choices & Combat)',
    category: 'Map & Grid',
    signature: 'kind: "event" + eventChoices[] + enemyIds[]',
    summary:
      'Placed in Map Editor via Event / Gate Trigger. Supports 0-action narrative popups (with a Continue button), optional On-Event Combat (enemyIds), and "+ Add Action" presets (Direct, Luck d20, Coin Toss, Combat) with On-Success / On-Fail enemy pickers.',
    examples: [
      '0 actions + no enemies -> Narrative briefing popup with Continue button',
      '0 actions + enemyIds -> Narrative ambush popup that starts combat on Continue',
      'With actions -> Player picks Direct, d20 Check, or Coin Toss choices',
    ],
  },
  {
    id: 'play_mode_2d',
    name: '2D Exploration, Sight Cones & Directional Encounters',
    category: 'Map & Grid',
    signature: 'WASD/Arrows + [E] Interact | Mobile Joystick + Interact | 90° Sight Cones',
    summary:
      'Play Mode runs at 60fps with smooth 2D movement (no grid stepping), [E] / Interact button for Chests, Shops, Events, Doors, and Portals, directional enemy sight cones, selectable Combat Intro Transitions (Diagonal Slash / Classic / Instant) in Rules & Play Settings, and customizable rules in Rules, Vars & Hooks.',
    examples: [
      'Backstab (player_behind): d20 >= backstabSuccessMin -> Hero Ambush; <= backstabFumbleMax -> Monster Advantage; else normal combat',
      'Front Clash: Level-difference coin flip; Monster from behind: immediate Monster Advantage',
    ],
  },
  {
    id: 'play_sound_api',
    name: 'Audio & Sounds API (play_sound)',
    category: 'Combat & Actions',
    signature: 'play_sound("soundId_or_name"[, volume])',
    summary:
      'Plays a built-in starter SFX (sfx_hit, sfx_magic, sfx_heal, sfx_coin, sfx_dice, sfx_chest, sfx_door, sfx_trap, sfx_victory, sfx_ambush) or any uploaded audio clip in your Media Pool.',
    examples: [
      'play_sound("sfx_magic")',
      'play_sound("Dragon Roar", 0.8)',
    ],
  },
  {
    id: 'custom_ground_api',
    name: 'Custom Ground Types & Media Pool',
    category: 'Map & Grid',
    signature: 'customTerrains[] + mediaPool[] (passable, passableCondition, speedMultiplier, damageOnTouch, onTouchBlocks)',
    summary:
      'Create unlimited custom ground tiles in Map Editor with uploaded or pixel-drawn textures from Media Pool, conditional passability (e.g. requires Fire Boots), movement speed multipliers, touch damage/cooldown, sound, and full onTouch scripts.',
    examples: [
      'Mud: speedMultiplier = 0.55, onTouchSoundId = "sfx_trap"',
      'Sacred Spring: passable = true, touchCooldownSec = 2, onTouchBlocks = [heal(5, self), heal_mana(5, self)]',
    ],
  },
  {
    id: 'enemy_skill_sequence_api',
    name: 'Monster Skill Sequences & Smart Target Selection',
    category: 'Map & Grid',
    signature: 'enemySkillSequences[slotIdx] = [{ skillId, targetRule }]',
    summary:
      'Configure an ordered, looping Skill Sequence for each enemy slot in a Map Monster Node, with optional per-step Target Rules (auto, lowest_hp, highest_hp, random, self, lowest_hp_ally, unbuffed_ally). Unconfigured slots or unaffordable sequences fall back to priority-based Smart AI (heal/shield injured allies, buff unbuffed allies/self, or attack heroes).',
    examples: [
      'Slot #1 (Shaman): #1 War Cry (unbuffed_ally) -> #2 Healing Mist (lowest_hp_ally) -> #3 Shadow Bolt (lowest_hp)',
      'Empty sequence -> Smart AI (heals < 60% HP allies, ~30% buff/shield, else tactical attack)',
    ],
  },
  {
    id: 'decorations_api',
    name: 'Map Decorations (50 Props) & Persistent Events',
    category: 'Map & Grid',
    signature: 'kind: "decoration" (passable, blocksSight, interactable, persistAfterResolve, onInteractBlocks)',
    summary:
      'Place 50 categorized decorations (Nature, Dungeon & Ruins, Town & Interior, Magic & Shrines, Lighting & Utility) on any terrain tile. Configure per-prop Passable, Blocks Monster Sight, Interactable ([E]) with Narrative/Choices/Script, and Stay on Map vs Disappear (also available on Event Triggers).',
    examples: [
      'Wall Torch / Sewage Cover: passable = true, blocksSight = false',
      'Stone Fountain: passable = false, interactable = true, persistAfterResolve = true, onInteractBlocks = [heal(10, all_ally)]',
    ],
  },
  // --- Game: Movement & Controls ---
  {
    id: 'game_movement_2d',
    name: '60fps 2D Movement & Collision',
    category: 'Game: Movement & Controls',
    signature: 'Base Speed: 4.8 tiles/sec × terrain.speedMultiplier | Axis-independent sliding collision',
    summary:
      'Players move continuously at 60fps across maps with smooth wall, water, closed-door, and impassable-prop sliding collision (checked independently on X and Y axes). Custom Ground tiles can modify movement speed via speedMultiplier, trigger touch damage/scripts on a cooldown, or require items for passability.',
    examples: [
      'PC: WASD or Arrow Keys to move, [E] to interact with chests/doors/portals/shops/NPCs/savepoints.',
      'Overworld Sword Swing: Left-Click (M1), Space, or [F] on PC; Sword button on touch devices.',
    ],
  },
  {
    id: 'game_floating_joystick',
    name: 'Mobile Floating Joystick & Touch Controls',
    category: 'Game: Movement & Controls',
    signature: 'Zone: bottom-left (45% W × 50% H) | maxRadius: 55px | Deadzone: 10% | Limit Glow: ≥95%',
    summary:
      'On touch devices and compact mobile viewports (e.g. iPad/phones), a Floating Joystick covers the bottom-left zone strictly below all HUD panels, action buttons, and modals (zIndex 17). On first load, a faint dashed zone and pulsing ghost joystick appear; on first touch anywhere in the zone, they fade out permanently (0.25s) and spawn the active ring at your exact finger origin, tracked by pointerId so right-side button taps never hijack movement.',
    examples: [
      'Drag ≥ 95% of maxRadius (55px): outer ring brightens/glows to signal maximum speed.',
      'Release finger: vector resets to (0, 0) and ring fades out smoothly (0.15s).',
    ],
  },
  {
    id: 'game_sword_interact',
    name: 'Overworld Sword Swing & Interactions',
    category: 'Game: Movement & Controls',
    signature: 'Reach: 1.55 tiles (facing cone) | Cooldown: 340ms | Interact [E]: nearest object within range',
    summary:
      'Swinging your sword strikes enemies within 1.55 tiles in your facing direction. Striking an unaware (!chasing) non-boss enemy triggers AMBUSH!! (Heroes Act First); striking a chasing enemy enters Normal combat; striking a Guardian/Boss opens the Engage/Retreat prompt. In P2P co-op, sword swings sync across all players and hits are resolved authoritatively by the Host on your current map.',
    examples: [
      'Approach an unaware patrol from behind and press Space / Sword -> AMBUSH!!',
      'Stand near a Chest, Locked Door, Portal, Shop, Savepoint, or NPC -> press [E] / Interact.',
    ],
  },
  // --- Game: Monster AI & Spawns ---
  {
    id: 'game_enemy_vision',
    name: 'Monster Facing, 90° Sight Cones & Line of Sight',
    category: 'Game: Monster AI & Spawns',
    signature: 'roamMode: "wander_chase" | "stationary" • sightRange (default 7) • 90° forward cone + LOS raycast',
    summary:
      'Roaming enemies display a directional arrow (▲ ▼ ◀ ▶) and wander organically until a free-roaming hero enters their forward 90° sight cone within sightRange with unobstructed Line of Sight (blocked by walls, water, closed doors, and blocksSight props). Once aggroed, they chase the nearest visible hero across the map until contact.',
    examples: [
      'Stationary Guardians (Minibosses & Bosses) never wander and require Engage & Fight confirmation.',
      'If a Boss/Miniboss is higher level than your party, a Danger level warning appears before fighting.',
    ],
  },
  {
    id: 'game_spawn_zones',
    name: 'Monster Spawn Zones, Respawns & Boss Clear',
    category: 'Game: Monster AI & Spawns',
    signature: 'spawnCount • spawnRadius • minPlayerDist • spawnGroups • spawnRespawnSeconds • spawnDisabledWhenDefeatedId',
    summary:
      'Spawn Zones populate up to spawnCount solo or multi-enemy patrol packs spread evenly across passable tiles (avoiding walls, water, portals/doors, and staying outside minPlayerDist). If spawnRespawnSeconds > 0, defeated patrols respawn 1 slot every N seconds while exploring. When spawnDisabledWhenDefeatedId is linked to a Boss, defeating that Boss immediately clears all remaining enemies from that zone and stops future respawns.',
    examples: [
      'TCS Portals 1–5: 3–4 patrol groups, 20s respawn, linked to each Portal Main Boss.',
      'Even Spread: greedy distance scoring keeps spawned patrols distributed across the zone.',
    ],
  },
  {
    id: 'game_enemy_combat_ai',
    name: 'Monster Combat AI & Skill Sequences',
    category: 'Game: Monster AI & Spawns',
    signature: 'Per-slot enemySkillSequences[] -> fallback Smart AI (Heal < 60% HP, Buff/Shield, Tactical Attack)',
    summary:
      'During an enemy’s turn in combat, it first follows any configured Skill Sequence for its slot (with optional Target Rules like lowest_hp, highest_hp, unbuffed_ally, lowest_hp_ally). If no sequence is set or affordable, Smart AI heals injured allies (<60% HP), applies buffs/shields (~30%), or targets heroes tactically.',
    examples: [
      'Monster turns animate a two-step cursor preview (selecting skill -> selecting target) before impact.',
    ],
  },
  // --- Game: Combat & Progression ---
  {
    id: 'game_combat_flow',
    name: 'Turn-Based Combat, Ambush & Danger',
    category: 'Game: Combat & Progression',
    signature: 'AMBUSH!! (Heroes First) • NORMAL (Initiative d20 + Lv) • DANGER!! (Enemies First)',
    summary:
      'Encounters start via Ambush (striking an unaware patrol or winning a clash/join coin flip), Normal (direct clash or Guardian/Boss), or Danger (caught from behind). Turn order sorts by d20 + Level (or round-robin) with global/hero/enemy lifecycle hooks running on Combat Start, Turn Start, Turn End, and Combat End.',
    examples: [
      'Adjacent roaming enemies within aggroRadius on the same map are pulled into the fight.',
      'Stepping onto an active battle tile (⚔️) in co-op queues you into the battle screen for the next post-action boundary.',
    ],
  },
  {
    id: 'game_resources_status',
    name: 'HP, Shield, Sanity (SP), Mana & Status Effects',
    category: 'Game: Combat & Progression',
    signature: 'SP: -45..+45 (Heads% = 50 + SP) • Shield absorbs damage before HP • Stacks & Turn Decay',
    summary:
      'Combatants track HP, temporary Shield, Sanity/Poise (SP), Mana (MP), AC, and skill cooldowns. SP directly shifts Coin Flip odds (50 + SP% Heads). Skills and items can apply stacking or timed status effects (such as Burn, Bleed, Stun/skip_turn, and stat/AC buffs) that tick or decay each turn.',
    examples: [
      'Applying Burn (2 dmg, 2 turns) twice stacks to Burn (4 dmg, 4 turns), decaying by 1 turn per round.',
      'Coin Tosses & d20 rolls trigger a center-screen animation synced to all players in the encounter.',
    ],
  },
  {
    id: 'game_escape_and_party',
    name: 'Escape Odds, Party Menu, Gear & Level-Ups',
    category: 'Game: Combat & Progression',
    signature: 'Escape Chance = clamp(10..95, 50 + (Ally% - Monster%)×0.35 + (AvgHeroLv - AvgEnemyLv)×6)',
    summary:
      'In non-Boss/non-Guardian battles, any player on their turn can press Escape to flip a coin: Heads escapes safely (in co-op, only the escaping player leaves while teammates keep fighting); Tails grants living enemies 1 bonus turn. Out of combat, open the Party Menu for Consumables, Skill Scrolls, Equipment (Weapon/Armor ATK & AC), and Gold/Item transfers. Leveling up awards custom stats, new skills, or skill upgrades.',
    examples: [
      'Boss & Guardian encounters disable Escape and show a danger warning if enemy Lv > hero Lv.',
      'Completing a campaign displays the S/A/B/C Results Screen with MVP awards and Discord summary export.',
    ],
  },
  // --- Game: Co-op & NPCs ---
  {
    id: 'game_p2p_coop',
    name: 'P2P Co-op Rooms, Lobby & Split-World Sync',
    category: 'Game: Co-op & NPCs',
    signature: 'WebRTC P2P (Trystero) • Host-Authoritative • Split-World Multi-Map • Saved Display Name',
    summary:
      'Host a room to generate a 6-character code and shareable invite link. Players set and persist their display name (before joining or inline in the lobby), claim 1 hero from the roster (or resume a locked .vsp savepoint), and explore maps independently. Host ticks all occupied maps, broadcasts lightweight 10Hz snapshots with 60fps client interpolation, and syncs sword swings, combat animations, coin tosses, and round-robin combat loot splits.',
    examples: [
      'Boss Ready Check: Engaging a Boss/Miniboss in co-op lets teammates Ready Up together—or click Start Fight Immediately.',
      'Mid-Combat Join: Step onto a teammate’s ⚔️ battle tile to enter the waiting battle screen and flip an SP coin to Ambush!',
    ],
  },
  {
    id: 'game_npcs_dialogue',
    name: 'World-Reactive NPCs & Branching Dialogue',
    category: 'Game: Co-op & NPCs',
    signature: 'NpcDefinition (overrideRules[]) + DialogueTree (line / choice nodes) • Initiator-Locked',
    summary:
      'NPCs evaluate world-state override rules (checking defeated bosses, items, events, or variables) to dynamically swap portraits, badges (!/?/💬), locations, or dialogue trees. Talking to an NPC opens a typewriter dialogue overlay; nearby teammates can spectate in proximity (synced to the initiator’s typewriter progress) without skipping or controlling choices.',
    examples: [
      'Walk out of proximity and back in as a spectator -> typewriter resumes where the initiator currently is.',
    ],
  },
  // --- Game: Studio & Save Files ---
  {
    id: 'game_studio_saves',
    name: 'Scenario Studio, .vss Packages & .vsp Savepoints',
    category: 'Game: Studio & Save Files',
    signature: '.vss (ZIP Scenario Package) • .vsp (Progress Savepoint + worldChecksum) • IndexedDB Autosave',
    summary:
      'Build complete campaigns in Scenario Studio: Map Editor (multi-area portals, terrains, props, shops, doors, spawn zones), Entity Creator (heroes, enemies, level-up rewards), Chest/Loot/Shop Manager, NPC & Visual Dialogue Graph, 2D Particle Editor, and Media & Audio Pool (with zero-key CC0 SFX browser & offline synth). Export .vss scenarios, save/load .vsp progress at Savepoint nodes or in co-op lobbies, and rely on automatic IndexedDB + localStorage dual autosaving.',
    examples: [
      'Dual Autosave preserves large Media Pools in IndexedDB even when localStorage hits 5MB.',
    ],
  },
];
