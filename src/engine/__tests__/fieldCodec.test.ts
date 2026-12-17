import { describe, expect, it } from 'vitest';
import {
  VSF_FORMAT,
  VSF_SCHEMA_VERSION,
  createDefaultLayer,
  createEmptyVsfPreset,
  decodeVsf,
  encodeVsf,
} from '../fieldCodec';
import type {
  FieldAssetLayer,
  FieldMatrixLayer,
  FieldParticleLayer,
  VsfFieldPreset,
} from '../../types/scenario';

describe('.vsf fieldCodec round-trip & validation', () => {
  it('round-trips a full .vsf preset with layers, keyframes, triggers, and embedded assets', () => {
    const particleLayer: FieldParticleLayer = {
      ...(createDefaultLayer('particle', 2) as FieldParticleLayer),
      id: 'layer_cyl',
      projection: 'cylinder3d',
      shape: 'crosshair',
    };
    const matrixLayer: FieldMatrixLayer = {
      ...(createDefaultLayer('matrix', 3) as FieldMatrixLayer),
      id: 'layer_matrix',
      assetId: 'asset_vid_1',
      cols: 64,
      rows: 36,
      threshold: 110,
      invertBrightness: true,
      cellShape: 'dot',
    };
    const assetLayer: FieldAssetLayer = {
      ...(createDefaultLayer('asset', 4) as FieldAssetLayer),
      id: 'layer_sprite',
      assetId: 'asset_img_1',
    };

    const preset: VsfFieldPreset = {
      ...createEmptyVsfPreset('Bad Apple Matrix', 'PoppyCat'),
      fieldId: 'field_bad_apple_v1',
      duration: 16,
      fps: 30,
      loop: true,
      layers: [
        createDefaultLayer('grid', 1),
        particleLayer,
        matrixLayer,
        assetLayer,
      ],
      keyframes: [
        {
          id: 'kf_1',
          layerId: 'layer_matrix',
          property: 'opacity',
          time: 0,
          value: 0.2,
          easing: 'easeInOut',
        },
        {
          id: 'kf_2',
          layerId: 'layer_matrix',
          property: 'opacity',
          time: 4.5,
          value: 1,
          easing: 'linear',
        },
      ],
      triggers: [
        {
          id: 'trig_1',
          time: 2.0,
          label: 'Drop Burst',
          action: 'burst',
          layerId: 'layer_cyl',
        },
      ],
      assets: {
        asset_img_1: {
          id: 'asset_img_1',
          name: 'crest.png',
          kind: 'image',
          mimeType: 'image/png',
          width: 64,
          height: 64,
          dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        },
        asset_vid_1: {
          id: 'asset_vid_1',
          name: 'silhouette',
          kind: 'video_frames',
          mimeType: 'image/webp',
          width: 128,
          height: 72,
          frames: ['data:image/webp;base64,UklGRg==', 'data:image/webp;base64,UklGRh=='],
          frameFps: 15,
        },
      },
    };

    const encoded = encodeVsf(preset);
    const decoded = decodeVsf(encoded);

    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.warnings).toEqual([]);
    expect(decoded.preset.format).toBe(VSF_FORMAT);
    expect(decoded.preset.schemaVersion).toBe(VSF_SCHEMA_VERSION);
    expect(decoded.preset.fieldId).toBe('field_bad_apple_v1');
    expect(decoded.preset.name).toBe('Bad Apple Matrix');
    expect(decoded.preset.fps).toBe(30);
    expect(decoded.preset.layers).toHaveLength(4);
    expect(decoded.preset.keyframes).toHaveLength(2);
    expect(decoded.preset.triggers).toHaveLength(1);
    expect(Object.keys(decoded.preset.assets)).toEqual(['asset_img_1', 'asset_vid_1']);
    expect(decoded.preset.assets.asset_vid_1.frames).toHaveLength(2);
  });

  it('rejects malformed JSON, wrong format header, unsupported schemaVersion, and missing fieldId without throwing', () => {
    expect(decodeVsf('')).toEqual({ ok: false, error: 'Empty .vsf file.' });
    expect(decodeVsf('{not-json').ok).toBe(false);
    expect(decodeVsf([]).ok).toBe(false);

    const wrongFmt = decodeVsf({ format: 'vss', schemaVersion: 1, fieldId: 'x' });
    expect(wrongFmt.ok).toBe(false);

    const wrongVer = decodeVsf({ format: 'vsf', schemaVersion: 99, fieldId: 'x' });
    expect(wrongVer.ok).toBe(false);

    const missingId = decodeVsf({ format: 'vsf', schemaVersion: 1, fieldId: '   ' });
    expect(missingId.ok).toBe(false);
  });

  it('strips malformed layers, keyframes, triggers, and assets safely with warnings', () => {
    const res = decodeVsf({
      format: 'vsf',
      schemaVersion: 1,
      fieldId: 'field_partial',
      name: 'Partial',
      duration: 10,
      fps: 60,
      loop: true,
      layers: [
        { id: 'ok_1', type: 'grid', name: 'Grid' },
        { id: 'bad_type', type: 'unknown_layer' },
        'not-an-object',
      ],
      keyframes: [
        { id: 'kf_ok', layerId: 'ok_1', property: 'opacity', time: 1, value: 0.5, easing: 'linear' },
        { id: 'kf_bad', layerId: 'missing_layer', property: 'opacity', time: 1, value: 0.5 },
      ],
      triggers: [
        { id: 'tr_ok', time: 2, label: 'Flash', action: 'flash' },
        { id: 'tr_bad', time: -5, action: 'explode' },
      ],
      assets: {
        bad_asset: { id: 'bad_asset', kind: 'image' }, // missing dataUrl
      },
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.preset.layers).toHaveLength(1);
    expect(res.preset.keyframes).toHaveLength(1);
    expect(res.preset.triggers).toHaveLength(1);
    expect(Object.keys(res.preset.assets)).toHaveLength(0);
    expect(res.warnings.length).toBeGreaterThanOrEqual(4);
  });
});
