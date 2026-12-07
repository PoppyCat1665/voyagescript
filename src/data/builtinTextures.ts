/**
 * Built-in 16x16 pixel-art PNG textures & terrain presets (pure TS, deterministic).
 * Available globally to all scenarios via `resolveTextureAsset(textureId, mediaPool)`
 * so scenarios don't need to embed duplicate PNG data URLs in `mediaPool`.
 */
import type { CustomTerrainDef, MediaAsset } from '../types/scenario';

// ---------------------------------------------------------------------------
// Tiny deterministic PNG encoder
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function u32be(n: number): number[] {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
}

function chunk(type: string, data: Uint8Array): number[] {
  const typeBytes = Array.from(type).map((c) => c.charCodeAt(0));
  const body = new Uint8Array(typeBytes.length + data.length);
  body.set(typeBytes, 0);
  body.set(data, typeBytes.length);
  return [...u32be(data.length), ...Array.from(body), ...u32be(crc32(body))];
}

function encodePng(size: number, rgba: Uint8Array): Uint8Array {
  const raw = new Uint8Array(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 4)] = 0;
    raw.set(rgba.subarray(y * size * 4, (y + 1) * size * 4), y * (1 + size * 4) + 1);
  }
  const z: number[] = [0x78, 0x01];
  let pos = 0;
  while (pos < raw.length) {
    const len = Math.min(65535, raw.length - pos);
    const final = pos + len >= raw.length ? 1 : 0;
    z.push(final, len & 255, (len >>> 8) & 255, ~len & 255, (~len >>> 8) & 255);
    for (let i = 0; i < len; i++) z.push(raw[pos + i]);
    pos += len;
  }
  z.push(...u32be(adler32(raw)));

  const ihdr = new Uint8Array([...u32be(size), ...u32be(size), 8, 6, 0, 0, 0]);
  const out = [
    137, 80, 78, 71, 13, 10, 26, 10,
    ...chunk('IHDR', ihdr),
    ...chunk('IDAT', new Uint8Array(z)),
    ...chunk('IEND', new Uint8Array(0)),
  ];
  return new Uint8Array(out);
}

function toDataUrl(png: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < png.length; i++) bin += String.fromCharCode(png[i]);
  return `data:image/png;base64,${btoa(bin)}`;
}

// ---------------------------------------------------------------------------
// Pixel patterns
// ---------------------------------------------------------------------------

type Rgb = [number, number, number];

function hex(c: string): Rgb {
  const h = c.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function shade(c: Rgb, f: number): Rgb {
  return [
    Math.max(0, Math.min(255, Math.round(c[0] * f))),
    Math.max(0, Math.min(255, Math.round(c[1] * f))),
    Math.max(0, Math.min(255, Math.round(c[2] * f))),
  ];
}

type Pattern =
  | 'speckle'
  | 'checker'
  | 'brick'
  | 'planks'
  | 'cobble'
  | 'stripes'
  | 'hazard'
  | 'lines'
  | 'tufts'
  | 'rune'
  | 'wavy';

const SIZE = 16;

function drawPattern(pattern: Pattern, base: Rgb, accent: Rgb, seed: number): Uint8Array {
  const rnd = mulberry32(seed);
  const px = new Uint8Array(SIZE * SIZE * 4);
  const put = (x: number, y: number, c: Rgb) => {
    const i = (y * SIZE + x) * 4;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = 255;
  };
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const jitter = 0.92 + rnd() * 0.16;
      let c = shade(base, jitter);
      switch (pattern) {
        case 'checker':
          if (((x >> 3) + (y >> 3)) % 2 === 0) c = shade(accent, jitter);
          if (x % 8 === 0 || y % 8 === 0) c = shade(c, 0.82);
          break;
        case 'brick': {
          const row = y >> 2;
          const off = row % 2 === 0 ? 0 : 4;
          if (y % 4 === 3 || (x + off) % 8 === 7) c = shade(accent, 0.7 * jitter);
          else if (y % 4 === 0) c = shade(c, 1.12);
          break;
        }
        case 'planks':
          if (y % 5 === 4) c = shade(accent, 0.7);
          else if ((x + (y >> 2) * 5) % 11 === 0) c = shade(accent, 0.85);
          break;
        case 'cobble': {
          const cx = Math.floor(x / 5) + (Math.floor(y / 5) % 2);
          const edge = x % 5 === 4 || y % 5 === 4;
          c = edge ? shade(accent, 0.65) : shade(base, 0.88 + ((cx * 37) % 7) * 0.03 + rnd() * 0.05);
          break;
        }
        case 'stripes':
          if ((x + y) % 8 < 3) c = shade(accent, jitter);
          break;
        case 'hazard':
          c = (x + y) % 8 < 4 ? shade(base, jitter) : shade(accent, jitter);
          break;
        case 'lines':
          if (y === 7 || y === 8) c = shade(accent, 1);
          break;
        case 'tufts':
          if (rnd() < 0.12) c = shade(accent, 0.8 + rnd() * 0.5);
          break;
        case 'rune': {
          const dx = x - 7.5;
          const dy = y - 7.5;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (Math.abs(d - 5.5) < 0.8 || (Math.abs(dx) < 0.6 && Math.abs(dy) < 5) || (Math.abs(dy) < 0.6 && Math.abs(dx) < 5))
            c = shade(accent, 1);
          break;
        }
        case 'wavy':
          if (Math.round(Math.sin((x + seed) / 2.2) * 1.5) + 8 === y || Math.round(Math.sin((x + seed) / 2.2) * 1.5) + 3 === y)
            c = shade(accent, 1);
          break;
        case 'speckle':
        default:
          if (rnd() < 0.08) c = shade(accent, 0.8 + rnd() * 0.4);
          break;
      }
      put(x, y, c);
    }
  }
  return px;
}

// ---------------------------------------------------------------------------
// Built-in Terrain & Texture Catalogue
// ---------------------------------------------------------------------------

interface TerrainSpec {
  key: string;
  name: string;
  color: string;
  accent: string;
  pattern: Pattern;
  passable: boolean;
  blocksSight?: boolean;
  speed?: number;
  damage?: number;
  cooldown?: number;
  soundId?: string;
}

const SPECS: TerrainSpec[] = [
  // --- Office / Hub ---
  { key: 'hub_floor', name: 'TCS Office Tile', color: '#cbd5e1', accent: '#e2e8f0', pattern: 'checker', passable: true },
  { key: 'hub_carpet', name: 'TCS Blue Carpet', color: '#1e3a5f', accent: '#27507f', pattern: 'stripes', passable: true },
  { key: 'hub_wall', name: 'TCS Partition Wall', color: '#334155', accent: '#1e293b', pattern: 'brick', passable: false, blocksSight: true },
  { key: 'hub_hazard', name: 'Hazard Stripe Floor', color: '#facc15', accent: '#171717', pattern: 'hazard', passable: true },
  { key: 'hub_pad', name: 'Portal Containment Pad', color: '#312e81', accent: '#a78bfa', pattern: 'rune', passable: true },
  // --- Basement ---
  { key: 'bsmt_floor', name: 'Basement Concrete', color: '#6b7280', accent: '#4b5563', pattern: 'speckle', passable: true },
  { key: 'bsmt_wet', name: 'Wet Concrete', color: '#475569', accent: '#7dd3fc', pattern: 'wavy', passable: true, speed: 0.8 },
  { key: 'bsmt_grate', name: 'Pipe Grate', color: '#374151', accent: '#9ca3af', pattern: 'lines', passable: true },
  { key: 'bsmt_wall', name: 'Basement Brick', color: '#7c4a3a', accent: '#3b2218', pattern: 'brick', passable: false, blocksSight: true },
  { key: 'bsmt_steam', name: 'Steam Vent Floor', color: '#7f1d1d', accent: '#fb923c', pattern: 'stripes', passable: true, damage: 3, cooldown: 2, soundId: 'sfx_trap' },
  // --- Parking Lot ---
  { key: 'lot_asphalt', name: 'Cracked Asphalt', color: '#3f3f46', accent: '#27272a', pattern: 'speckle', passable: true },
  { key: 'lot_lines', name: 'Painted Parking Line', color: '#3f3f46', accent: '#fde68a', pattern: 'lines', passable: true },
  { key: 'lot_oil', name: 'Oil Slick', color: '#18181b', accent: '#7c3aed', pattern: 'wavy', passable: true, speed: 0.65 },
  { key: 'lot_wall', name: 'Cinder Block Wall', color: '#a8a29e', accent: '#78716c', pattern: 'brick', passable: false, blocksSight: true },
  { key: 'lot_curb', name: 'Curb & Planter', color: '#65a30d', accent: '#3f6212', pattern: 'tufts', passable: true },
  // --- Mall ---
  { key: 'mall_tile', name: 'Polished Mall Tile', color: '#e7e5e4', accent: '#d6d3d1', pattern: 'checker', passable: true },
  { key: 'mall_carpet', name: 'Faded Mall Carpet', color: '#7f1d1d', accent: '#991b1b', pattern: 'stripes', passable: true },
  { key: 'mall_wall', name: 'Storefront Wall', color: '#0f766e', accent: '#134e4a', pattern: 'brick', passable: false, blocksSight: true },
  { key: 'mall_glass', name: 'Fountain Pool', color: '#38bdf8', accent: '#e0f2fe', pattern: 'wavy', passable: true, speed: 0.75 },
  { key: 'mall_neon', name: 'Neon Floor Strip', color: '#1e1b4b', accent: '#f0abfc', pattern: 'lines', passable: true },
  // --- Forest ---
  { key: 'for_dirt', name: 'Leaf Litter Path', color: '#78532c', accent: '#a16207', pattern: 'speckle', passable: true },
  { key: 'for_moss', name: 'Moss Floor', color: '#3f6212', accent: '#65a30d', pattern: 'tufts', passable: true },
  { key: 'for_mud', name: 'Bog Mud', color: '#451a03', accent: '#78350f', pattern: 'wavy', passable: true, speed: 0.55 },
  { key: 'for_trees', name: 'Dense Timber', color: '#14532d', accent: '#052e16', pattern: 'tufts', passable: false, blocksSight: true },
  { key: 'for_glow', name: 'Glowcap Floor', color: '#134e4a', accent: '#5eead4', pattern: 'tufts', passable: true },
  // --- Graveyard ---
  { key: 'grv_grass', name: 'Dead Grass', color: '#4d5a3a', accent: '#78814f', pattern: 'tufts', passable: true },
  { key: 'grv_path', name: 'Grave Cobble Path', color: '#57534e', accent: '#44403c', pattern: 'cobble', passable: true },
  { key: 'grv_wall', name: 'Crypt Stone / Iron Fence', color: '#44403c', accent: '#1c1917', pattern: 'brick', passable: false, blocksSight: true },
  { key: 'grv_dirt', name: 'Fresh Grave Dirt', color: '#292524', accent: '#57534e', pattern: 'speckle', passable: true },
  { key: 'grv_ash', name: 'Ashen Rune Floor', color: '#1c1917', accent: '#f97316', pattern: 'rune', passable: true },
];

export const TEX_PREFIX = 'tcs_tex_';
export const TERRAIN_PREFIX = 'tcs_';

export const T = Object.fromEntries(SPECS.map((s) => [s.key, `${TERRAIN_PREFIX}${s.key}`])) as Record<
  (typeof SPECS)[number]['key'],
  string
>;

export const BUILTIN_TERRAINS: CustomTerrainDef[] = SPECS.map((s) => ({
  id: `${TERRAIN_PREFIX}${s.key}`,
  name: s.name,
  color: s.color,
  textureId: `${TEX_PREFIX}${s.key}`,
  passable: s.passable,
  blocksSight: s.blocksSight ?? false,
  speedMultiplier: s.speed ?? 1,
  damageOnTouch: s.damage ?? 0,
  touchCooldownSec: s.cooldown ?? 0,
  onTouchSoundId: s.soundId,
  onTouchBlocks: [],
}));

export const TCS_TERRAINS = BUILTIN_TERRAINS;

export function buildBuiltinTextureAssets(): MediaAsset[] {
  return SPECS.map((s, i) => ({
    id: `${TEX_PREFIX}${s.key}`,
    name: `${s.name} (tile)`,
    kind: 'texture' as const,
    mimeType: 'image/png',
    dataUrl: toDataUrl(encodePng(SIZE, drawPattern(s.pattern, hex(s.color), hex(s.accent), 1000 + i * 17))),
    createdAt: '2026-12-06T00:00:00.000Z',
  }));
}

export const BUILTIN_TEXTURES: MediaAsset[] = buildBuiltinTextureAssets();

export const BUILTIN_TEXTURE_MAP: Map<string, MediaAsset> = new Map(
  BUILTIN_TEXTURES.map((tex) => [tex.id, tex])
);

export function resolveTextureAsset(
  textureId: string | undefined,
  mediaPool?: MediaAsset[]
): MediaAsset | undefined {
  if (!textureId) return undefined;
  return mediaPool?.find((m) => m.id === textureId) ?? BUILTIN_TEXTURE_MAP.get(textureId);
}
