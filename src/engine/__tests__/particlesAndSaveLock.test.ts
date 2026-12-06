import { describe, expect, it } from 'vitest';
import { STARTER_SCENARIO } from '../../data/starterScenario';
import { PARTICLE_PRESETS, ParticleSystem } from '../particleEngine';
import { importScenarioZip, scenarioToZipBlob } from '../scenarioIO';
import { applyLobbyIntent, createInitialLobbyState } from '../p2pTransport';
import { computeWorldChecksum, validateSaveForScenario } from '../worldChecksum';
import type { Scenario, VoyageScriptSave } from '../../types/scenario';

describe('2D Particle System & .vss Serialization', () => {
  it('spawns pooled one-shot bursts and continuous loop particles without exceeding pool', () => {
    const sys = new ParticleSystem(50);
    const burstCfg = PARTICLE_PRESETS.find((p) => p.id === 'preset_slash_impact')!;
    sys.spawnBurst(burstCfg, 100, 100);
    expect(sys.getActiveCount()).toBe(burstCfg.burstCount);

    sys.update(0.1);
    expect(sys.getActiveCount()).toBeGreaterThan(0);

    // Advance past max lifetime so particles expire
    for (let i = 0; i < 20; i += 1) {
      sys.update(0.05);
    }
    expect(sys.getActiveCount()).toBe(0);

    const loopCfg = PARTICLE_PRESETS.find((p) => p.id === 'preset_torch_fire')!;
    sys.syncContinuousEmitters([{ key: 'torch_1', config: loopCfg, x: 50, y: 50 }]);
    sys.update(0.05);
    sys.update(0.05);
    expect(sys.getActiveCount()).toBeGreaterThan(0);
    expect(sys.getActiveCount()).toBeLessThanOrEqual(50);
  });

  it('round-trips scenario.particles in particles.json inside .vss ZIP', async () => {
    const scenario: Scenario = {
      ...STARTER_SCENARIO,
      particles: {
        preset_torch_fire: PARTICLE_PRESETS[0],
      },
    };
    const blob = await scenarioToZipBlob(scenario);
    const loaded = await importScenarioZip(blob);
    expect(loaded.particles?.preset_torch_fire?.name).toBe('Torch Fire');
    expect(loaded.particles?.preset_torch_fire?.blendMode).toBe('lighter');
  });
});

describe('Lobby .vsp Savepoint Matching & Character Lock', () => {
  it('validates matching scenarioId + worldChecksum and rejects mismatched worlds', () => {
    const checksum = computeWorldChecksum(STARTER_SCENARIO);
    const validSave: VoyageScriptSave = {
      format: 'voyagescript-save',
      version: 1,
      savedAt: '2026-12-06T00:00:00.000Z',
      scenarioId: STARTER_SCENARIO.meta.id,
      scenarioName: STARTER_SCENARIO.meta.name,
      worldChecksum: checksum,
      currentMapId: STARTER_SCENARIO.maps?.[0]?.id ?? 'map_1',
      playerPos: { x: 2, y: 2 },
      playerFacing: 'E',
      heroes: [],
      globalVars: {},
      openedChestIds: [],
      resolvedEventIds: [],
      defeatedPlacementIds: [],
      unlockedDoorIds: [],
      partyGold: 100,
      inventory: [],
      equippedGear: {},
    };

    expect(validateSaveForScenario(validSave, STARTER_SCENARIO).valid).toBe(true);

    const wrongScenario = validateSaveForScenario(
      { ...validSave, scenarioId: 'other_world', scenarioName: 'Other World' },
      STARTER_SCENARIO
    );
    expect(wrongScenario.valid).toBe(false);
    expect(wrongScenario.error).toContain('Savepoint mismatch');

    const wrongChecksum = validateSaveForScenario(
      { ...validSave, worldChecksum: 'deadbeef' },
      STARTER_SCENARIO
    );
    expect(wrongChecksum.valid).toBe(false);
    expect(wrongChecksum.error).toContain('World checksum mismatch');
  });

  it('auto-assigns joining peers to saved heroes and locks ClaimHeroIntent when lockedSaveInfo is active', () => {
    const baseLobby = createInitialLobbyState({
      roomCode: 'ABC123',
      hostPeerId: 'host',
      hostControllerId: 'ctrl_host',
      hostDisplayName: 'Host',
      scenario: STARTER_SCENARIO,
    });
    const savedHeroIds = STARTER_SCENARIO.characters.map((c) => c.id);
    const lockedLobby = {
      ...baseLobby,
      players: baseLobby.players.map((p) => ({ ...p, claimedHeroId: savedHeroIds[0] })),
      heroClaims: { [savedHeroIds[0]]: 'ctrl_host' },
      lockedSaveInfo: {
        savedAt: '2026-12-06T00:00:00.000Z',
        scenarioName: STARTER_SCENARIO.meta.name,
        worldChecksum: computeWorldChecksum(STARTER_SCENARIO),
        currentMapId: 'map_1',
        partyGold: 50,
        heroCount: savedHeroIds.length,
        savedHeroIds,
      },
    };

    const joinRes = applyLobbyIntent(
      lockedLobby,
      { type: 'JoinLobbyIntent', controllerId: 'ctrl_p2', displayName: 'Peer2' },
      'peer_2',
      STARTER_SCENARIO.characters
    );
    expect(joinRes.accepted).toBe(true);
    const peer2 = joinRes.state.players.find((p) => p.controllerId === 'ctrl_p2');
    expect(peer2?.claimedHeroId).toBe(savedHeroIds[1]);

    const claimRes = applyLobbyIntent(
      joinRes.state,
      { type: 'ClaimHeroIntent', controllerId: 'ctrl_p2', characterId: null },
      'peer_2',
      STARTER_SCENARIO.characters
    );
    expect(claimRes.accepted).toBe(false);
    expect(claimRes.reason).toContain('Savepoint Loaded');
  });
});
