import type {
  FieldAsset,
  FieldAssetLayer,
  FieldBlendMode,
  FieldCylinderConfig,
  FieldEasingMode,
  FieldGridLayer,
  FieldKeyframe,
  FieldKeyframeProperty,
  FieldLayer,
  FieldLayerTransform,
  FieldMatrixCellShape,
  FieldMatrixLayer,
  FieldParticleLayer,
  FieldParticleShape,
  FieldProjectionMode,
  FieldTriggerMarker,
  VsfFieldPreset,
} from '../types/scenario';

export const VSF_FORMAT = 'vsf' as const;
export const VSF_SCHEMA_VERSION = 1 as const;

const VALID_PROJECTIONS = new Set<FieldProjectionMode>(['screen', 'cylinder3d', 'radial']);
const VALID_BLENDS = new Set<FieldBlendMode>([
  'source-over',
  'lighter',
  'screen',
  'multiply',
  'overlay',
]);
const VALID_EASINGS = new Set<FieldEasingMode>(['linear', 'easeIn', 'easeOut', 'easeInOut']);
const VALID_KF_PROPS = new Set<FieldKeyframeProperty>([
  'x',
  'y',
  'scaleX',
  'scaleY',
  'rotationDeg',
  'opacity',
  'spawnRate',
  'color',
]);
const VALID_PARTICLE_SHAPES = new Set<FieldParticleShape>([
  'dot',
  'crosshair',
  'shard',
  'wind_streak',
  'glyph',
  'sprite',
]);
const VALID_MATRIX_SHAPES = new Set<FieldMatrixCellShape>([
  'dot',
  'crosshair',
  'shard',
  'glyph',
  'square',
]);
const VALID_TRIGGER_ACTIONS = new Set<FieldTriggerMarker['action']>([
  'burst',
  'pulse',
  'flash',
  'reset_seed',
]);
const VALID_ASSET_KINDS = new Set<FieldAsset['kind']>([
  'image',
  'svg',
  'sprite_sheet',
  'video_frames',
]);

function isRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val));
}

function finiteNum(val: unknown, fallback: number, min?: number, max?: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  let clamped = n;
  if (min !== undefined) clamped = Math.max(min, clamped);
  if (max !== undefined) clamped = Math.min(max, clamped);
  return clamped;
}

function nonEmptyStr(val: unknown, fallback: string): string {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_COLOR_RE =
  /^(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|rgba?\(\s*[\d.\s,/%+-]+\)|hsla?\(\s*[\d.\s,/%+-a-zA-Z]+\))$/;

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return VALID_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

function isSafeImageDataUrl(val: unknown): val is string {
  return typeof val === 'string' && val.startsWith('data:image/');
}

function sanitizeTransform(raw: unknown): FieldLayerTransform {
  const rec = isRecord(raw) ? raw : {};
  return {
    x: finiteNum(rec.x, 0, -2, 2),
    y: finiteNum(rec.y, 0, -2, 2),
    z: finiteNum(rec.z, 0, -1000, 1000),
    scaleX: finiteNum(rec.scaleX, 1, 0.01, 20),
    scaleY: finiteNum(rec.scaleY, 1, 0.01, 20),
    rotationDeg: finiteNum(rec.rotationDeg, 0, -3600, 3600),
  };
}

function sanitizeCylinderConfig(raw: unknown): FieldCylinderConfig | undefined {
  if (!isRecord(raw)) return undefined;
  return {
    perspective: finiteNum(raw.perspective, 1650, 200, 5000),
    radiusX: finiteNum(raw.radiusX, 0.56, 0.1, 2.5),
    radiusZ: finiteNum(raw.radiusZ, 180, 10, 1000),
    speed: finiteNum(raw.speed, 0.22, -5, 5),
    verticalSpread: finiteNum(raw.verticalSpread, 1.15, 0.1, 2),
    angleVariance: finiteNum(raw.angleVariance, 40, 0, 180),
    stagger: finiteNum(raw.stagger, 1, 0, 1),
  };
}

export function createDefaultLayer(
  type: FieldLayer['type'],
  index = 1
): FieldLayer {
  const id = `layer_${Date.now().toString(36)}_${index}`;
  const base = {
    id,
    visible: true,
    locked: false,
    opacity: 0.9,
    blendMode: 'source-over' as FieldBlendMode,
    projection: (type === 'grid' ? 'screen' : type === 'particle' ? 'cylinder3d' : 'screen') as FieldProjectionMode,
    transform: { x: 0, y: 0, z: 0, scaleX: 1, scaleY: 1, rotationDeg: 0 },
    seed: 1000 + index * 37,
    color: '#22d3ee',
    glowColor: '#22d3ee',
    glowBlur: 10,
  };

  if (type === 'grid') {
    const layer: FieldGridLayer = {
      ...base,
      name: `Tactical Grid ${index}`,
      type: 'grid',
      gridSize: 56,
      driftSpeed: 10,
      showGrid: true,
      showRings: true,
      ringRadius: 176,
      ringSpeedCw: 6,
      ringSpeedCcw: 4,
      radialMask: true,
      secondaryColor: '#38bdf8',
    };
    return layer;
  }

  if (type === 'particle') {
    const layer: FieldParticleLayer = {
      ...base,
      name: `Particle Emitter ${index}`,
      type: 'particle',
      blendMode: 'lighter',
      cylinderConfig: {
        perspective: 1650,
        radiusX: 0.56,
        radiusZ: 160,
        speed: 0.22,
        verticalSpread: 1.15,
        angleVariance: 24,
        stagger: 1,
      },
      spawnRate: 18,
      burstCount: 16,
      lifetimeMin: 4,
      lifetimeMax: 8,
      speedMin: 18,
      speedMax: 48,
      angleDeg: 0,
      angleVariance: 360,
      gravityX: 0,
      gravityY: 0,
      drag: 0.02,
      sizeStart: 12,
      sizeEnd: 4,
      opacityStart: 0.95,
      opacityEnd: 0.15,
      colorStart: '#22d3ee',
      colorEnd: '#38bdf8',
      shape: 'dot',
      glyphText: '!',
      spinStart: 0,
      spinEnd: 45,
      spawnCadence: 'staggered',
    };
    return layer;
  }

  if (type === 'matrix') {
    const layer: FieldMatrixLayer = {
      ...base,
      name: `Frame Matrix ${index}`,
      type: 'matrix',
      assetId: '',
      cols: 48,
      rows: 27,
      threshold: 128,
      invertBrightness: false,
      sampleMode: 'brightness',
      cellShape: 'dot',
      glyphSet: '!*+.',
      dotScale: 0.85,
      fps: 24,
      loop: true,
      colorMode: 'tint',
    };
    return layer;
  }

  const assetLayer: FieldAssetLayer = {
    ...base,
    name: `Asset Sprite ${index}`,
    type: 'asset',
    assetId: '',
    tint: '#ffffff',
    tintAmount: 0,
    playbackSpeed: 1,
    spriteCols: 1,
    spriteRows: 1,
    spriteFps: 12,
  };
  return assetLayer;
}

export function createEmptyVsfPreset(
  name = 'Untitled Field',
  author = 'Creator'
): VsfFieldPreset {
  return {
    format: VSF_FORMAT,
    schemaVersion: VSF_SCHEMA_VERSION,
    fieldId: `field_${Date.now().toString(36)}`,
    name,
    author,
    createdAt: new Date().toISOString(),
    duration: 8,
    fps: 60,
    loop: true,
    layers: [createDefaultLayer('grid', 1), createDefaultLayer('particle', 2)],
    keyframes: [],
    triggers: [],
    assets: {},
  };
}

function sanitizeLayer(raw: unknown, warnings: string[], idx: number): FieldLayer | null {
  if (!isRecord(raw)) {
    warnings.push(`Layer #${idx + 1} is not an object and was skipped.`);
    return null;
  }
  const type = raw.type;
  if (type !== 'asset' && type !== 'particle' && type !== 'matrix' && type !== 'grid') {
    warnings.push(`Layer #${idx + 1} has unknown type "${String(type)}" and was skipped.`);
    return null;
  }
  const id = nonEmptyStr(raw.id, '');
  if (!id) {
    warnings.push(`Layer #${idx + 1} is missing an id and was skipped.`);
    return null;
  }

  const base = {
    id,
    name: nonEmptyStr(raw.name, `Layer ${idx + 1}`),
    type,
    visible: typeof raw.visible === 'boolean' ? raw.visible : true,
    locked: typeof raw.locked === 'boolean' ? raw.locked : false,
    opacity: finiteNum(raw.opacity, 1, 0, 1),
    blendMode: VALID_BLENDS.has(raw.blendMode as FieldBlendMode)
      ? (raw.blendMode as FieldBlendMode)
      : 'source-over',
    projection: VALID_PROJECTIONS.has(raw.projection as FieldProjectionMode)
      ? (raw.projection as FieldProjectionMode)
      : 'screen',
    transform: sanitizeTransform(raw.transform),
    seed: Math.round(finiteNum(raw.seed, 1000 + idx)),
    color: sanitizeColor(raw.color, '#22d3ee'),
    glowColor: typeof raw.glowColor === 'string' ? sanitizeColor(raw.glowColor, '#22d3ee') : undefined,
    glowBlur: raw.glowBlur !== undefined ? finiteNum(raw.glowBlur, 8, 0, 64) : undefined,
    cylinderConfig: sanitizeCylinderConfig(raw.cylinderConfig),
  };

  if (type === 'asset') {
    const assetLayer: FieldAssetLayer = {
      ...base,
      type: 'asset',
      assetId: typeof raw.assetId === 'string' ? raw.assetId : '',
      tint: typeof raw.tint === 'string' ? sanitizeColor(raw.tint, '#ffffff') : undefined,
      tintAmount: raw.tintAmount !== undefined ? finiteNum(raw.tintAmount, 0, 0, 1) : undefined,
      playbackSpeed: raw.playbackSpeed !== undefined ? finiteNum(raw.playbackSpeed, 1, 0.05, 10) : 1,
      spriteCols: raw.spriteCols !== undefined ? Math.round(finiteNum(raw.spriteCols, 1, 1, 64)) : 1,
      spriteRows: raw.spriteRows !== undefined ? Math.round(finiteNum(raw.spriteRows, 1, 1, 64)) : 1,
      spriteFps: raw.spriteFps !== undefined ? finiteNum(raw.spriteFps, 12, 1, 60) : 12,
    };
    return assetLayer;
  }

  if (type === 'particle') {
    const shape = VALID_PARTICLE_SHAPES.has(raw.shape as FieldParticleShape)
      ? (raw.shape as FieldParticleShape)
      : 'dot';
    const cadence =
      raw.spawnCadence === 'continuous' || raw.spawnCadence === 'staggered' || raw.spawnCadence === 'burst'
        ? raw.spawnCadence
        : 'staggered';
    const particleLayer: FieldParticleLayer = {
      ...base,
      type: 'particle',
      spawnRate: finiteNum(raw.spawnRate, 16, 0, 500),
      burstCount: Math.round(finiteNum(raw.burstCount, 18, 0, 1000)),
      lifetimeMin: finiteNum(raw.lifetimeMin, 2, 0.05, 60),
      lifetimeMax: finiteNum(raw.lifetimeMax, 5, 0.05, 60),
      speedMin: finiteNum(raw.speedMin, 15, 0, 2000),
      speedMax: finiteNum(raw.speedMax, 55, 0, 2000),
      angleDeg: finiteNum(raw.angleDeg, 0, -360, 360),
      angleVariance: finiteNum(raw.angleVariance, 360, 0, 360),
      gravityX: finiteNum(raw.gravityX, 0, -1000, 1000),
      gravityY: finiteNum(raw.gravityY, 0, -1000, 1000),
      drag: finiteNum(raw.drag, 0, 0, 10),
      sizeStart: finiteNum(raw.sizeStart, 10, 0.5, 256),
      sizeEnd: finiteNum(raw.sizeEnd, 2, 0, 256),
      opacityStart: finiteNum(raw.opacityStart, 0.9, 0, 1),
      opacityEnd: finiteNum(raw.opacityEnd, 0, 0, 1),
      colorStart: sanitizeColor(raw.colorStart, base.color),
      colorEnd: sanitizeColor(raw.colorEnd, base.color),
      shape,
      glyphText: typeof raw.glyphText === 'string' ? raw.glyphText.slice(0, 8) : '!',
      assetId: typeof raw.assetId === 'string' ? raw.assetId : undefined,
      spinStart: raw.spinStart !== undefined ? finiteNum(raw.spinStart, 0, -720, 720) : 0,
      spinEnd: raw.spinEnd !== undefined ? finiteNum(raw.spinEnd, 0, -720, 720) : 0,
      spawnCadence: cadence,
    };
    return particleLayer;
  }

  if (type === 'matrix') {
    const cellShape = VALID_MATRIX_SHAPES.has(raw.cellShape as FieldMatrixCellShape)
      ? (raw.cellShape as FieldMatrixCellShape)
      : 'dot';
    const sampleMode =
      raw.sampleMode === 'brightness' || raw.sampleMode === 'alpha' || raw.sampleMode === 'luma_invert'
        ? raw.sampleMode
        : 'brightness';
    const matrixLayer: FieldMatrixLayer = {
      ...base,
      type: 'matrix',
      assetId: typeof raw.assetId === 'string' ? raw.assetId : '',
      cols: Math.round(finiteNum(raw.cols, 48, 4, 160)),
      rows: Math.round(finiteNum(raw.rows, 27, 4, 120)),
      threshold: finiteNum(raw.threshold, 128, 0, 255),
      invertBrightness: typeof raw.invertBrightness === 'boolean' ? raw.invertBrightness : false,
      sampleMode,
      cellShape,
      glyphSet: typeof raw.glyphSet === 'string' && raw.glyphSet.length > 0 ? raw.glyphSet.slice(0, 32) : '!*+.',
      dotScale: finiteNum(raw.dotScale, 0.85, 0.1, 3),
      fps: finiteNum(raw.fps, 24, 1, 60),
      loop: typeof raw.loop === 'boolean' ? raw.loop : true,
      colorMode: raw.colorMode === 'source' ? 'source' : 'tint',
    };
    return matrixLayer;
  }

  const gridLayer: FieldGridLayer = {
    ...base,
    type: 'grid',
    gridSize: finiteNum(raw.gridSize, 56, 12, 240),
    driftSpeed: finiteNum(raw.driftSpeed, 10, -200, 200),
    showGrid: typeof raw.showGrid === 'boolean' ? raw.showGrid : true,
    showRings: typeof raw.showRings === 'boolean' ? raw.showRings : true,
    ringRadius: finiteNum(raw.ringRadius, 176, 20, 600),
    ringSpeedCw: finiteNum(raw.ringSpeedCw, 6, -180, 180),
    ringSpeedCcw: finiteNum(raw.ringSpeedCcw, 4, -180, 180),
    radialMask: typeof raw.radialMask === 'boolean' ? raw.radialMask : true,
    secondaryColor: typeof raw.secondaryColor === 'string' ? sanitizeColor(raw.secondaryColor, base.color) : undefined,
  };
  return gridLayer;
}

function sanitizeAsset(id: string, raw: unknown, warnings: string[]): FieldAsset | null {
  if (FORBIDDEN_KEYS.has(id)) {
    warnings.push(`Asset id "${id}" is not allowed and was skipped.`);
    return null;
  }
  if (!isRecord(raw)) {
    warnings.push(`Asset "${id}" is malformed and was skipped.`);
    return null;
  }
  const kind = raw.kind;
  if (!VALID_ASSET_KINDS.has(kind as FieldAsset['kind'])) {
    warnings.push(`Asset "${id}" has unsupported kind "${String(kind)}" and was skipped.`);
    return null;
  }
  const dataUrl = isSafeImageDataUrl(raw.dataUrl) ? raw.dataUrl : undefined;
  const frames = Array.isArray(raw.frames)
    ? raw.frames.filter((f): f is string => isSafeImageDataUrl(f))
    : undefined;

  if (typeof raw.dataUrl === 'string' && raw.dataUrl.length > 0 && !dataUrl) {
    warnings.push(`Asset "${id}" dataUrl must be a data:image/ URL and was stripped.`);
  }
  if (Array.isArray(raw.frames) && raw.frames.length > (frames?.length ?? 0)) {
    warnings.push(`Asset "${id}" contained non-data:image/ frame URLs that were stripped.`);
  }

  if (kind === 'video_frames' && (!frames || frames.length === 0) && !dataUrl) {
    warnings.push(`Video/frame asset "${id}" has no frames and was skipped.`);
    return null;
  }
  if (kind !== 'video_frames' && !dataUrl && (!frames || frames.length === 0)) {
    warnings.push(`Asset "${id}" is missing image data and was skipped.`);
    return null;
  }

  return {
    id,
    name: nonEmptyStr(raw.name, id),
    kind: kind as FieldAsset['kind'],
    mimeType: nonEmptyStr(raw.mimeType, 'image/png'),
    width: Math.round(finiteNum(raw.width, 128, 1, 4096)),
    height: Math.round(finiteNum(raw.height, 128, 1, 4096)),
    ...(dataUrl ? { dataUrl } : {}),
    ...(frames && frames.length > 0 ? { frames } : {}),
    ...(raw.frameFps !== undefined ? { frameFps: finiteNum(raw.frameFps, 15, 1, 60) } : {}),
    ...(raw.cols !== undefined ? { cols: Math.round(finiteNum(raw.cols, 1, 1, 64)) } : {}),
    ...(raw.rows !== undefined ? { rows: Math.round(finiteNum(raw.rows, 1, 1, 64)) } : {}),
  };
}

export type DecodeVsfResult =
  | { ok: true; preset: VsfFieldPreset; warnings: string[] }
  | { ok: false; error: string };

/**
 * Validates and decodes a `.vsf` (VoyageScript Field) JSON string or object.
 * Never throws; strips malformed entries safely and surfaces clear errors.
 */
export function decodeVsf(raw: unknown): DecodeVsfResult {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { ok: false, error: 'Empty .vsf file.' };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        ok: false,
        error: `Invalid .vsf JSON: ${err instanceof Error ? err.message : 'parse error'}`,
      };
    }
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Invalid .vsf envelope: expected a JSON object.' };
  }

  if (parsed.format !== VSF_FORMAT) {
    return {
      ok: false,
      error: `Invalid .vsf header: expected format "${VSF_FORMAT}", got "${String(parsed.format)}".`,
    };
  }

  if (parsed.schemaVersion !== VSF_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported .vsf schemaVersion "${String(parsed.schemaVersion)}". Expected ${VSF_SCHEMA_VERSION}.`,
    };
  }

  if (typeof parsed.fieldId !== 'string' || parsed.fieldId.trim().length === 0) {
    return { ok: false, error: 'Invalid .vsf header: missing fieldId.' };
  }

  const warnings: string[] = [];
  const rawLayers = Array.isArray(parsed.layers) ? parsed.layers : [];
  if (!Array.isArray(parsed.layers)) {
    warnings.push('Missing layers array; defaulted to empty.');
  }

  const layers: FieldLayer[] = [];
  const layerIds = new Set<string>();
  rawLayers.forEach((entry, idx) => {
    const clean = sanitizeLayer(entry, warnings, idx);
    if (clean) {
      if (layerIds.has(clean.id)) {
        clean.id = `${clean.id}_${idx}`;
      }
      layerIds.add(clean.id);
      layers.push(clean);
    }
  });

  const assets: Record<string, FieldAsset> = {};
  if (isRecord(parsed.assets)) {
    for (const [key, val] of Object.entries(parsed.assets)) {
      if (FORBIDDEN_KEYS.has(key)) {
        warnings.push(`Asset key "${key}" is not allowed and was skipped.`);
        continue;
      }
      const assetId = isRecord(val) && typeof val.id === 'string' && val.id.trim() ? val.id.trim() : key;
      const clean = sanitizeAsset(assetId, val, warnings);
      if (clean && !FORBIDDEN_KEYS.has(clean.id)) {
        assets[clean.id] = clean;
      }
    }
  } else if (Array.isArray(parsed.assets)) {
    parsed.assets.forEach((val, idx) => {
      if (isRecord(val)) {
        const assetId = nonEmptyStr(val.id, `asset_${idx}`);
        const clean = sanitizeAsset(assetId, val, warnings);
        if (clean && !FORBIDDEN_KEYS.has(clean.id)) assets[clean.id] = clean;
      }
    });
  }

  const keyframes: FieldKeyframe[] = [];
  if (Array.isArray(parsed.keyframes)) {
    parsed.keyframes.forEach((rawKf, idx) => {
      if (!isRecord(rawKf)) {
        warnings.push(`Keyframe #${idx + 1} is malformed and was skipped.`);
        return;
      }
      const layerId = typeof rawKf.layerId === 'string' ? rawKf.layerId : '';
      const prop = rawKf.property as FieldKeyframeProperty;
      if (!layerIds.has(layerId) || !VALID_KF_PROPS.has(prop)) {
        warnings.push(`Keyframe #${idx + 1} references missing layer or invalid property and was skipped.`);
        return;
      }
      const time = finiteNum(rawKf.time, -1, 0, 3600);
      if (time < 0) {
        warnings.push(`Keyframe #${idx + 1} has invalid time and was skipped.`);
        return;
      }
      const easing = VALID_EASINGS.has(rawKf.easing as FieldEasingMode)
        ? (rawKf.easing as FieldEasingMode)
        : 'linear';
      const value =
        prop === 'color'
          ? sanitizeColor(rawKf.value, '#ffffff')
          : finiteNum(rawKf.value, 0, -10000, 10000);
      keyframes.push({
        id: nonEmptyStr(rawKf.id, `kf_${idx}`),
        layerId,
        property: prop,
        time,
        value,
        easing,
      });
    });
  }

  const triggers: FieldTriggerMarker[] = [];
  if (Array.isArray(parsed.triggers)) {
    parsed.triggers.forEach((rawTrig, idx) => {
      if (!isRecord(rawTrig)) {
        warnings.push(`Trigger #${idx + 1} is malformed and was skipped.`);
        return;
      }
      const action = rawTrig.action as FieldTriggerMarker['action'];
      if (!VALID_TRIGGER_ACTIONS.has(action)) {
        warnings.push(`Trigger #${idx + 1} has invalid action "${String(rawTrig.action)}" and was skipped.`);
        return;
      }
      const time = finiteNum(rawTrig.time, -1, 0, 3600);
      if (time < 0) {
        warnings.push(`Trigger #${idx + 1} has invalid time and was skipped.`);
        return;
      }
      triggers.push({
        id: nonEmptyStr(rawTrig.id, `trig_${idx}`),
        time,
        label: nonEmptyStr(rawTrig.label, action),
        action,
        ...(typeof rawTrig.layerId === 'string' && layerIds.has(rawTrig.layerId)
          ? { layerId: rawTrig.layerId }
          : {}),
      });
    });
  }

  const fpsRaw = Number(parsed.fps);
  const fps: 30 | 60 = fpsRaw === 30 ? 30 : 60;

  const preset: VsfFieldPreset = {
    format: VSF_FORMAT,
    schemaVersion: VSF_SCHEMA_VERSION,
    fieldId: parsed.fieldId.trim(),
    name: nonEmptyStr(parsed.name, 'Imported Field'),
    author: nonEmptyStr(parsed.author, 'Unknown'),
    createdAt: nonEmptyStr(parsed.createdAt, new Date().toISOString()),
    duration: finiteNum(parsed.duration, 8, 0.5, 600),
    fps,
    loop: typeof parsed.loop === 'boolean' ? parsed.loop : true,
    layers,
    keyframes,
    triggers,
    assets,
  };

  return { ok: true, preset, warnings };
}

export function encodeVsf(preset: VsfFieldPreset): string {
  const normalized: VsfFieldPreset = {
    ...preset,
    format: VSF_FORMAT,
    schemaVersion: VSF_SCHEMA_VERSION,
    duration: finiteNum(preset.duration, 8, 0.5, 600),
    fps: preset.fps === 30 ? 30 : 60,
  };
  return JSON.stringify(normalized, null, 2);
}

export function validateFieldPresetsRecord(
  raw: unknown
): Record<string, VsfFieldPreset> | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Record<string, VsfFieldPreset> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    const res = decodeVsf(val);
    if (res.ok) {
      const id = res.preset.fieldId || key;
      if (FORBIDDEN_KEYS.has(id)) continue;
      out[id] = { ...res.preset, fieldId: id };
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function exportVsfFile(preset: VsfFieldPreset): void {
  const json = encodeVsf(preset);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const slug =
    preset.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'field';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.vsf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importVsfFile(file: File): Promise<DecodeVsfResult> {
  try {
    const text = await file.text();
    return decodeVsf(text);
  } catch (err) {
    return {
      ok: false,
      error: `Failed to read .vsf file: ${err instanceof Error ? err.message : 'read error'}`,
    };
  }
}
