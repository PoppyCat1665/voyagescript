import { describe, expect, it } from 'vitest';
import { audioEngine, getBgmIdList, pickRandomBgmId, resolveBgmSelection } from '../audioEngine';
import { BGM } from '../../data/tcs/core';
import { TCS_CAMPAIGN } from '../../data/tcs';

describe('Multi-track BGM playlist selection', () => {
  it('returns single track or fallback when playlist is empty', () => {
    expect(getBgmIdList(undefined, 'bgm_battle')).toEqual(['bgm_battle']);
    expect(getBgmIdList([], undefined)).toEqual([]);
    expect(pickRandomBgmId(undefined, undefined, 'bgm_battle')).toBe('bgm_battle');
    expect(pickRandomBgmId(undefined, 'custom_1', 'bgm_battle')).toBe('custom_1');
  });

  it('picks one track from multi-track playlist based on rng', () => {
    const pool = ['t1', 't2', 't3', 't4'];
    expect(pickRandomBgmId(pool, undefined, 'bgm_battle', () => 0.0)).toBe('t1');
    expect(pickRandomBgmId(pool, undefined, 'bgm_battle', () => 0.26)).toBe('t2');
    expect(pickRandomBgmId(pool, undefined, 'bgm_battle', () => 0.51)).toBe('t3');
    expect(pickRandomBgmId(pool, undefined, 'bgm_battle', () => 0.99)).toBe('t4');
  });

  it('resolves custom playlist references and falls back when missing or empty', () => {
    const playlists = [
      { id: 'pl_forest', name: 'Forest Battle', trackIds: ['t_a', 't_b', 't_c'] },
      { id: 'pl_empty', name: 'Empty', trackIds: [] },
    ];
    expect(resolveBgmSelection('bgm_boss', playlists, 'bgm_battle')).toBe('bgm_boss');
    expect(resolveBgmSelection(undefined, playlists, 'bgm_battle')).toBe('bgm_battle');
    expect(resolveBgmSelection('playlist:pl_forest', playlists, 'bgm_battle', () => 0.0)).toBe('t_a');
    expect(resolveBgmSelection('playlist:pl_forest', playlists, 'bgm_battle', () => 0.5)).toBe('t_b');
    expect(resolveBgmSelection('playlist:pl_forest', playlists, 'bgm_battle', () => 0.9)).toBe('t_c');
    expect(resolveBgmSelection('playlist:pl_empty', playlists, 'bgm_battle')).toBe('bgm_battle');
    expect(resolveBgmSelection('playlist:missing', playlists, 'bgm_battle')).toBe('bgm_battle');
  });

  it('preloadMediaPool handles media arrays safely in headless/node environments', () => {
    expect(() => audioEngine.preloadMediaPool(TCS_CAMPAIGN.mediaPool ?? [])).not.toThrow();
  });

  it('configures TCS_CAMPAIGN with all 11 Drive tracks and 4-track Normal Battle playlist', () => {
    expect(TCS_CAMPAIGN.rules?.battleBgmIds).toEqual([
      BGM.normal1,
      BGM.normal2,
      BGM.normal3,
      BGM.normal4,
    ]);
    expect(TCS_CAMPAIGN.rules?.advantageBgmIds).toEqual([BGM.ambush]);
    expect(TCS_CAMPAIGN.rules?.disadvantageBgmIds).toEqual([BGM.danger]);
    const musicAssets = (TCS_CAMPAIGN.mediaPool ?? []).filter((m) => m.kind === 'music');
    expect(musicAssets.length).toBe(11);
  });
});
