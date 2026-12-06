export type SfxCategory = 'combat' | 'magic' | 'footsteps' | 'ui' | 'ambient';

export interface CuratedSfxEntry {
  id: string;
  name: string;
  category: SfxCategory;
  tags: string[];
  url: string;
  mimeType: string;
  license: 'CC0 1.0';
  source: string;
}

export interface ArchiveAudioItem {
  identifier: string;
  title: string;
  creator?: string;
  licenseurl?: string;
}

export interface ArchiveAudioFile {
  name: string;
  format: string;
  sizeBytes: number;
  lengthSec?: number;
  url: string;
  mimeType: string;
}

export type SynthPresetId = 'hit' | 'magic' | 'explosion' | 'coin' | 'ui_click';

export interface SynthSfxOptions {
  preset: SynthPresetId;
  pitch: number; // 0.5 to 2.0 (default 1.0)
  decay: number; // 0.05 to 1.5 seconds
  seed?: number;
}

export const SYNTH_PRESETS: { id: SynthPresetId; label: string; defaultId: string; defaultDecay: number }[] = [
  { id: 'hit', label: 'Hit', defaultId: 'synth_hit', defaultDecay: 0.22 },
  { id: 'magic', label: 'Magic Cast', defaultId: 'synth_magic', defaultDecay: 0.55 },
  { id: 'explosion', label: 'Explosion', defaultId: 'synth_explosion', defaultDecay: 0.75 },
  { id: 'coin', label: 'Coin / Pickup', defaultId: 'synth_coin', defaultDecay: 0.28 },
  { id: 'ui_click', label: 'UI Click', defaultId: 'synth_click', defaultDecay: 0.09 },
];

const BRAG_BASE = 'https://cdn.jsdelivr.net/gh/latent-spaces/brag@main/skills/brag/assets/sfx';
const UISFX_BASE = 'https://cdn.jsdelivr.net/gh/romainsimon/uisfx@main/packages/uisfx/sounds';

/**
 * Curated CC0 1.0 game audio index hosted on CORS-friendly jsDelivr CDN.
 * Zero API keys required.
 */
export const CC0_SFX_CATALOG: CuratedSfxEntry[] = [
  // Combat Hits
  {
    id: 'slash_heavy',
    name: 'Heavy Metal Clash',
    category: 'combat',
    tags: ['combat', 'sword', 'metal', 'heavy', 'clash', 'hit', 'slash'],
    url: `${BRAG_BASE}/impact/impactMetal_heavy_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'blade_parry',
    name: 'Blade Parry Ring',
    category: 'combat',
    tags: ['combat', 'sword', 'parry', 'metal', 'clang', 'block'],
    url: `${BRAG_BASE}/impact/impactMetal_medium_001.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'dagger_hit',
    name: 'Light Metal Strike',
    category: 'combat',
    tags: ['combat', 'dagger', 'light', 'metal', 'hit'],
    url: `${BRAG_BASE}/impact/impactMetal_light_002.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'blunt_impact',
    name: 'Blunt Body Hit',
    category: 'combat',
    tags: ['combat', 'punch', 'blunt', 'impact', 'hit'],
    url: `${BRAG_BASE}/impact/impactGeneric_light_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'shield_thud',
    name: 'Shield Thud',
    category: 'combat',
    tags: ['combat', 'shield', 'block', 'thud', 'impact'],
    url: `${BRAG_BASE}/impact/impactGeneric_light_003.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'crystal_shatter',
    name: 'Crystal / Ice Shatter',
    category: 'combat',
    tags: ['combat', 'ice', 'glass', 'shatter', 'break', 'crit'],
    url: `${BRAG_BASE}/impact/impactGlass_heavy_002.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'bell_gong',
    name: 'Heavy Battle Gong',
    category: 'combat',
    tags: ['combat', 'boss', 'gong', 'bell', 'alert'],
    url: `${BRAG_BASE}/impact/impactBell_heavy_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },

  // Magic Bursts
  {
    id: 'magic_burst',
    name: 'Arcane Power Up',
    category: 'magic',
    tags: ['magic', 'spell', 'arcane', 'power', 'burst', 'cast'],
    url: `${UISFX_BASE}/dreamy/bonus.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Dreamy (CC0)',
  },
  {
    id: 'heal_chime',
    name: 'Celestial Heal Chime',
    category: 'magic',
    tags: ['magic', 'heal', 'restore', 'chime', 'holy', 'buff'],
    url: `${UISFX_BASE}/dreamy/achievement.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Dreamy (CC0)',
  },
  {
    id: 'portal_warp',
    name: 'Portal Warp',
    category: 'magic',
    tags: ['magic', 'portal', 'teleport', 'warp', 'scifi'],
    url: `${UISFX_BASE}/scifi/forward.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX SciFi (CC0)',
  },
  {
    id: 'curse_hex',
    name: 'Dark Hex / Debuff',
    category: 'magic',
    tags: ['magic', 'curse', 'debuff', 'dark', 'error'],
    url: `${UISFX_BASE}/cinematic/error.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Cinematic (CC0)',
  },
  {
    id: 'level_up_fanfare',
    name: 'Level Up / Blessing',
    category: 'magic',
    tags: ['magic', 'level', 'quest', 'complete', 'fanfare'],
    url: `${UISFX_BASE}/cinematic/complete.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Cinematic (CC0)',
  },
  {
    id: 'crystal_spark',
    name: 'Crystal Spark',
    category: 'magic',
    tags: ['magic', 'crystal', 'spark', 'glass', 'chime'],
    url: `${UISFX_BASE}/glass/checkpoint.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Glass (CC0)',
  },

  // Footsteps
  {
    id: 'step_stone',
    name: 'Footstep (Stone)',
    category: 'footsteps',
    tags: ['footstep', 'stone', 'dungeon', 'walk', 'move'],
    url: `${BRAG_BASE}/impact/footstep_concrete_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'step_grass',
    name: 'Footstep (Grass)',
    category: 'footsteps',
    tags: ['footstep', 'grass', 'forest', 'walk', 'nature'],
    url: `${BRAG_BASE}/impact/footstep_grass_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'step_wood',
    name: 'Footstep (Wood)',
    category: 'footsteps',
    tags: ['footstep', 'wood', 'tavern', 'floor', 'walk'],
    url: `${BRAG_BASE}/impact/footstep_wood_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },
  {
    id: 'step_snow',
    name: 'Footstep (Snow)',
    category: 'footsteps',
    tags: ['footstep', 'snow', 'ice', 'winter', 'walk'],
    url: `${BRAG_BASE}/impact/footstep_snow_000.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Impact (CC0)',
  },

  // UI Clicks
  {
    id: 'ui_click',
    name: 'UI Crisp Click',
    category: 'ui',
    tags: ['ui', 'click', 'button', 'menu', 'select'],
    url: `${BRAG_BASE}/interface/click_001.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Interface (CC0)',
  },
  {
    id: 'ui_confirm',
    name: 'UI Select Chime',
    category: 'ui',
    tags: ['ui', 'confirm', 'select', 'accept', 'menu'],
    url: `${BRAG_BASE}/interface/select_008.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Interface (CC0)',
  },
  {
    id: 'ui_switch',
    name: 'UI Toggle Switch',
    category: 'ui',
    tags: ['ui', 'switch', 'toggle', 'tab'],
    url: `${BRAG_BASE}/interface/switch_002.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Interface (CC0)',
  },
  {
    id: 'ui_error',
    name: 'UI Blocked / Error',
    category: 'ui',
    tags: ['ui', 'error', 'blocked', 'locked', 'deny'],
    url: `${BRAG_BASE}/interface/error_005.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Interface (CC0)',
  },
  {
    id: 'card_draw',
    name: 'Card / Scroll Draw',
    category: 'ui',
    tags: ['ui', 'card', 'scroll', 'draw', 'paper'],
    url: `${BRAG_BASE}/casino/card-slide-1.ogg`,
    mimeType: 'audio/ogg',
    license: 'CC0 1.0',
    source: 'Kenney Casino (CC0)',
  },

  // Ambient Loops
  {
    id: 'ambient_arcane_hum',
    name: 'Arcane Portal Hum (Loop)',
    category: 'ambient',
    tags: ['ambient', 'loop', 'hum', 'portal', 'magic'],
    url: `${UISFX_BASE}/dreamy/loading.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Dreamy (CC0)',
  },
  {
    id: 'ambient_zen_wind',
    name: 'Calm Sanctuary Loop',
    category: 'ambient',
    tags: ['ambient', 'loop', 'calm', 'town', 'sanctuary', 'zen'],
    url: `${UISFX_BASE}/zen/loading.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX Zen (CC0)',
  },
  {
    id: 'ambient_scifi_pulse',
    name: 'Mystic Beacon Pulse (Loop)',
    category: 'ambient',
    tags: ['ambient', 'loop', 'pulse', 'beacon', 'scifi'],
    url: `${UISFX_BASE}/scifi/scanning.mp3`,
    mimeType: 'audio/mpeg',
    license: 'CC0 1.0',
    source: 'UISFX SciFi (CC0)',
  },
];

/**
 * Normalizes an arbitrary string into a clean, script-friendly VoyageScript SFX ID (e.g. `slash_heavy`).
 */
export function sanitizeSfxId(raw: string, existingIds?: Set<string>): string {
  const base = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'custom_sfx';

  if (!existingIds || !existingIds.has(base)) return base;
  let n = 2;
  while (existingIds.has(`${base}_${n}`)) n += 1;
  return `${base}_${n}`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode audio blob as data URL'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchAudioBlob(url: string): Promise<{ blob: Blob; mimeType: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch audio (${res.status} ${res.statusText})`);
  }
  const blob = await res.blob();
  const headerMime = res.headers.get('content-type')?.split(';')[0]?.trim();
  const mimeType = blob.type || headerMime || 'audio/mpeg';
  return { blob, mimeType };
}

/**
 * Key-free Internet Archive public-domain / CC0 audio search.
 */
export async function searchInternetArchiveAudio(
  query: string,
  rows = 12,
  fetchFn: typeof fetch = fetch
): Promise<ArchiveAudioItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const safeTerms = trimmed.replace(/[()[\]{}"]/g, ' ').trim();
  const q = `mediatype:audio AND (licenseurl:*zero* OR licenseurl:*publicdomain*) AND (${safeTerms})`;
  const url =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}` +
    `&fl[]=identifier,title,creator,licenseurl&rows=${rows}&output=json`;

  const res = await fetchFn(url);
  if (!res.ok) {
    throw new Error(`Internet Archive search failed (${res.status})`);
  }
  const data = (await res.json()) as {
    response?: { docs?: ArchiveAudioItem[] };
  };
  return (data.response?.docs ?? []).filter((d) => Boolean(d.identifier));
}

export async function fetchArchiveAudioFiles(
  identifier: string,
  fetchFn: typeof fetch = fetch
): Promise<ArchiveAudioFile[]> {
  const url = `https://archive.org/metadata/${encodeURIComponent(identifier)}/files`;
  const res = await fetchFn(url);
  if (!res.ok) {
    throw new Error(`Failed to load Archive.org metadata (${res.status})`);
  }
  const data = (await res.json()) as {
    result?: Array<{ name?: string; format?: string; size?: string; length?: string }>;
  };
  const files = data.result ?? [];
  const out: ArchiveAudioFile[] = [];
  for (const f of files) {
    if (!f.name) continue;
    const lower = f.name.toLowerCase();
    if (!/\.(mp3|ogg|wav)$/.test(lower)) continue;
    const sizeBytes = Number(f.size ?? 0) || 0;
    // Skip huge multi-hour files (> 8 MB) to keep scenario bundles lightweight
    if (sizeBytes > 8 * 1024 * 1024) continue;
    const lengthSec = f.length ? Number(f.length) : undefined;
    const mimeType = lower.endsWith('.ogg')
      ? 'audio/ogg'
      : lower.endsWith('.wav')
        ? 'audio/wav'
        : 'audio/mpeg';
    out.push({
      name: f.name,
      format: f.format ?? (lower.endsWith('.ogg') ? 'Ogg Vorbis' : lower.endsWith('.wav') ? 'WAVE' : 'MP3'),
      sizeBytes,
      lengthSec: Number.isFinite(lengthSec) ? lengthSec : undefined,
      url: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name)}`,
      mimeType,
    });
  }
  return out.slice(0, 10);
}

/**
 * Deterministic PRNG for procedural synth noise & variations.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Offline procedural SFX synthesizer (jsfxr-style) that renders directly to a 16-bit PCM .wav Blob.
 * Zero external dependencies and works completely offline.
 */
export function synthesizeSfxWav(options: SynthSfxOptions): Blob {
  const sampleRate = 44100;
  const pitch = Math.max(0.4, Math.min(2.5, options.pitch || 1));
  const decay = Math.max(0.05, Math.min(2.0, options.decay || 0.25));
  const totalSamples = Math.max(1024, Math.floor(sampleRate * decay));
  const samples = new Float32Array(totalSamples);
  const rand = mulberry32(options.seed ?? 1337);

  let phase = 0;
  let phase2 = 0;
  let lpState = 0;
  let noiseHold = 0;
  let holdCounter = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const progress = i / totalSamples;
    const env = Math.pow(1 - progress, options.preset === 'ui_click' ? 2.4 : 1.6);

    let val = 0;

    if (options.preset === 'hit') {
      const freq = (260 * pitch) * Math.pow(0.28, progress);
      phase += (2 * Math.PI * freq) / sampleRate;
      const body = Math.sin(phase) * 0.6 + (Math.sin(phase) >= 0 ? 0.2 : -0.2);
      const noise = (rand() * 2 - 1) * Math.pow(1 - progress, 2.5) * 0.65;
      val = (body + noise) * env * 0.75;
    } else if (options.preset === 'magic') {
      const shimmer = 1 + 0.08 * Math.sin(2 * Math.PI * 14 * t);
      const freq1 = (440 + 480 * progress) * pitch * shimmer;
      const freq2 = freq1 * 1.5;
      phase += (2 * Math.PI * freq1) / sampleRate;
      phase2 += (2 * Math.PI * freq2) / sampleRate;
      const attack = Math.min(1, t / 0.025);
      val = (Math.sin(phase) * 0.55 + Math.sin(phase2) * 0.35) * attack * env * 0.65;
    } else if (options.preset === 'explosion') {
      const holdPeriod = Math.max(1, Math.floor((4 + progress * 18) / pitch));
      if (holdCounter <= 0) {
        noiseHold = rand() * 2 - 1;
        holdCounter = holdPeriod;
      }
      holdCounter -= 1;
      // Simple one-pole lowpass for deep rumble
      const cutoff = Math.max(0.03, 0.32 * (1 - progress * 0.75) * pitch);
      lpState += cutoff * (noiseHold - lpState);
      const subFreq = 95 * pitch * (1 - progress * 0.65);
      phase += (2 * Math.PI * subFreq) / sampleRate;
      val = (lpState * 0.85 + Math.sin(phase) * 0.35) * env * 0.85;
    } else if (options.preset === 'coin') {
      const jumpAt = 0.28;
      const freq = (progress < jumpAt ? 987.77 : 1318.51) * pitch;
      phase += (2 * Math.PI * freq) / sampleRate;
      const sq = Math.sin(phase) >= 0 ? 0.45 : -0.45;
      const sine = Math.sin(phase) * 0.45;
      val = (sq * 0.5 + sine * 0.5) * env * 0.6;
    } else {
      // ui_click
      const freq = (1200 * pitch) * (1 - progress * 0.55);
      phase += (2 * Math.PI * freq) / sampleRate;
      val = Math.sin(phase) * env * 0.55;
    }

    samples[i] = Math.max(-1, Math.min(1, val));
  }

  // Encode 16-bit PCM WAV
  const dataBytes = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
