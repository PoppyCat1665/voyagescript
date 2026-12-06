import { describe, expect, it } from 'vitest';
import {
  CC0_SFX_CATALOG,
  SYNTH_PRESETS,
  fetchArchiveAudioFiles,
  sanitizeSfxId,
  searchInternetArchiveAudio,
  synthesizeSfxWav,
} from '../sfxLibrary';

describe('sfxLibrary', () => {
  it('sanitizes and deduplicates SFX IDs cleanly', () => {
    expect(sanitizeSfxId('  Slash Heavy! ')).toBe('slash_heavy');
    expect(sanitizeSfxId('---')).toBe('custom_sfx');

    const existing = new Set(['slash_heavy', 'slash_heavy_2']);
    expect(sanitizeSfxId('Slash Heavy', existing)).toBe('slash_heavy_3');
  });

  it('provides a curated CC0 catalog covering all 5 categories with unique IDs and CDN URLs', () => {
    const ids = new Set(CC0_SFX_CATALOG.map((c) => c.id));
    expect(ids.size).toBe(CC0_SFX_CATALOG.length);

    const categories = new Set(CC0_SFX_CATALOG.map((c) => c.category));
    expect(categories.has('combat')).toBe(true);
    expect(categories.has('magic')).toBe(true);
    expect(categories.has('footsteps')).toBe(true);
    expect(categories.has('ui')).toBe(true);
    expect(categories.has('ambient')).toBe(true);

    for (const item of CC0_SFX_CATALOG) {
      expect(item.url.startsWith('https://cdn.jsdelivr.net/gh/')).toBe(true);
      expect(item.license).toBe('CC0 1.0');
    }
  });

  it('synthesizes valid 16-bit PCM WAV blobs for every preset', async () => {
    for (const preset of SYNTH_PRESETS) {
      const blob = synthesizeSfxWav({
        preset: preset.id,
        pitch: 1.15,
        decay: 0.25,
        seed: 42,
      });
      expect(blob.type).toBe('audio/wav');
      expect(blob.size).toBeGreaterThan(44);

      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
      const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      expect(riff).toBe('RIFF');
      expect(wave).toBe('WAVE');
    }
  });

  it('queries Internet Archive key-free search and filters playable audio files', async () => {
    const mockSearchFetch = (async (url: string) => {
      expect(url).toContain('https://archive.org/advancedsearch.php');
      expect(url).toContain('mediatype%3Aaudio');
      return new Response(
        JSON.stringify({
          response: {
            docs: [
              {
                identifier: 'cc0_sword_pack',
                title: 'CC0 Sword Pack',
                licenseurl: 'http://creativecommons.org/publicdomain/zero/1.0/',
              },
            ],
          },
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const results = await searchInternetArchiveAudio('sword', 5, mockSearchFetch);
    expect(results).toHaveLength(1);
    expect(results[0].identifier).toBe('cc0_sword_pack');

    const mockFilesFetch = (async (url: string) => {
      expect(url).toBe('https://archive.org/metadata/cc0_sword_pack/files');
      return new Response(
        JSON.stringify({
          result: [
            { name: 'slash_01.mp3', format: 'VBR MP3', size: '24500', length: '0.8' },
            { name: 'cover.jpg', format: 'JPEG', size: '12000' },
            { name: 'huge_podcast.mp3', format: 'VBR MP3', size: String(20 * 1024 * 1024) },
          ],
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const files = await fetchArchiveAudioFiles('cc0_sword_pack', mockFilesFetch);
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe('slash_01.mp3');
    expect(files[0].url).toBe('https://archive.org/download/cc0_sword_pack/slash_01.mp3');
  });
});
