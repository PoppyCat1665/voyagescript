/**
 * Dialogue tree & NPC definition helpers for the TCS campaign.
 */
import type {
  DialogueNode,
  DialogueTree,
  NpcDefinition,
  NpcWorldOverrideRule,
} from '../../types/scenario';
import { S } from './lib';

export interface LineSpec {
  speaker?: string;
  title?: string;
  emotion?: string;
  text: string;
}

/** Builds a linear sequence of dialogue lines ending cleanly. */
export function linearTree(
  id: string,
  name: string,
  speakerName: string,
  speakerTitle: string,
  lines: Array<string | LineSpec>,
  voiceSfxId = 'sfx_blip'
): DialogueTree {
  const nodes: DialogueNode[] = lines.map((raw, i) => {
    const spec: LineSpec = typeof raw === 'string' ? { text: raw } : raw;
    const isLast = i === lines.length - 1;
    return {
      id: `${id}_n${i}`,
      kind: 'line',
      x: 120 + i * 240,
      y: 120,
      speakerName: spec.speaker ?? speakerName,
      speakerTitle: spec.title ?? speakerTitle,
      emotionTag: spec.emotion,
      text: spec.text,
      voiceSfxId,
      nextNodeId: isLast ? null : `${id}_n${i + 1}`,
    };
  });
  return {
    id,
    name,
    entryNodeId: nodes[0]?.id ?? `${id}_n0`,
    nodes,
  };
}

export interface NpcSpec {
  id: string;
  name: string;
  title: string;
  mapId: string;
  x: number;
  y: number;
  dialogueId: string;
  icon?: string;
  color?: string;
  voice?: 'sfx_blip' | 'sfx_blip_high' | 'sfx_blip_low';
  proximity?: number;
  visible?: boolean;
  overrides?: NpcWorldOverrideRule[];
}

export function npc(spec: NpcSpec): NpcDefinition {
  return {
    id: spec.id,
    name: spec.name,
    title: spec.title,
    tokenIcon: spec.icon ?? '🧑‍💼',
    tokenColor: spec.color ?? '#38bdf8',
    voiceSfxId: spec.voice ?? 'sfx_blip',
    proximityRadius: spec.proximity ?? 2,
    defaultMapId: spec.mapId,
    defaultX: spec.x,
    defaultY: spec.y,
    defaultVisible: spec.visible ?? true,
    defaultDialogueId: spec.dialogueId,
    indicator: 'auto',
    overrideRules: spec.overrides,
  };
}

/**
 * Helper for an action-backed dialogue tree (e.g. Infirmary Medic full restore + SP reset).
 * Flow: greeting line -> choice (Accept / Decline) -> action + confirmation line.
 */
export function serviceTree(opts: {
  id: string;
  name: string;
  speakerName: string;
  speakerTitle: string;
  greeting: string;
  acceptLabel: string;
  declineLabel: string;
  actionScript: string;
  afterText: string;
  declineText: string;
  voiceSfxId?: string;
}): DialogueTree {
  const { id, name, speakerName, speakerTitle, voiceSfxId = 'sfx_blip' } = opts;
  return {
    id,
    name,
    entryNodeId: `${id}_greet`,
    nodes: [
      {
        id: `${id}_greet`,
        kind: 'line',
        x: 100,
        y: 120,
        speakerName,
        speakerTitle,
        text: opts.greeting,
        voiceSfxId,
        nextNodeId: `${id}_choice`,
      },
      {
        id: `${id}_choice`,
        kind: 'choice',
        x: 360,
        y: 120,
        speakerName,
        speakerTitle,
        promptText: 'How would you like to proceed?',
        choices: [
          { id: `${id}_c_yes`, label: opts.acceptLabel, nextNodeId: `${id}_act` },
          { id: `${id}_c_no`, label: opts.declineLabel, nextNodeId: `${id}_decl` },
        ],
      },
      {
        id: `${id}_act`,
        kind: 'action',
        x: 620,
        y: 60,
        title: 'Apply Service',
        effects: S(opts.actionScript, `dialogue ${id}`),
        nextNodeId: `${id}_done`,
      },
      {
        id: `${id}_done`,
        kind: 'line',
        x: 880,
        y: 60,
        speakerName,
        speakerTitle,
        text: opts.afterText,
        voiceSfxId,
        nextNodeId: null,
      },
      {
        id: `${id}_decl`,
        kind: 'line',
        x: 620,
        y: 220,
        speakerName,
        speakerTitle,
        text: opts.declineText,
        voiceSfxId,
        nextNodeId: null,
      },
    ],
  };
}
