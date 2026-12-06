/**
 * CLI script to pack the TCS campaign `.vss` file, preserving the audio
 * and customTerrains from `untitled-scenario(1).vss`.
 *
 * Usage:
 *   npx tsx scripts/build-tcs-vss.ts [base.vss] [out.vss]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { importScenarioZip, scenarioToZipBlob } from '../src/engine/scenarioIO';
import { buildTcsScenario } from '../src/data/tcs';

const DEFAULT_BASE =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/10d937c1-a084-4ead-b10e-aa43568646ef/scratch/scenario.vss';
const DEFAULT_OUT =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/10d937c1-a084-4ead-b10e-aa43568646ef/scratch/tcs-field-trainee.vss';

async function main() {
  const basePath = process.argv[2] ?? DEFAULT_BASE;
  const outPath = process.argv[3] ?? DEFAULT_OUT;

  console.log(`Reading base .vss: ${basePath}`);
  const raw = await fs.readFile(basePath);
  const base = await importScenarioZip(new Uint8Array(raw));
  console.log(
    `Base loaded: ${base.mediaPool?.length ?? 0} media assets, ${base.customTerrains?.length ?? 0} custom terrains`
  );

  const scenario = buildTcsScenario(base);
  const blob = await scenarioToZipBlob(scenario);
  const buf = Buffer.from(await blob.arrayBuffer());

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, buf);
  console.log(`Wrote ${outPath} (${(buf.byteLength / (1024 * 1024)).toFixed(2)} MB)`);

  // Round-trip verification
  const reimported = await importScenarioZip(new Uint8Array(buf));
  console.log(
    `Verified round-trip: maps=${reimported.maps?.length ?? 0}, enemies=${reimported.enemies.length}, chests=${reimported.chests.length}, npcs=${reimported.npcs?.length ?? 0}, dialogues=${Object.keys(reimported.dialogues ?? {}).length}, media=${reimported.mediaPool?.length ?? 0}, terrains=${reimported.customTerrains?.length ?? 0}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
