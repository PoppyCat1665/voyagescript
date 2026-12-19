import JSZip from 'jszip';
import type { Hero, Chest, Monster, Scenario, ScenarioMeta, VoyageScriptSave } from '../types/scenario';
import { migrateLegacySave, migrateLegacyScenario } from './scenarioMigration';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'scenario';
}

function uniqueFileName(used: Set<string>, name: string | undefined, id: string): string {
  const base = slugify(name || id);
  let candidate = `${base}.json`;
  if (used.has(candidate)) {
    candidate = `${base}-${slugify(id)}.json`;
  }
  let n = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${n++}.json`;
  }
  used.add(candidate);
  return candidate;
}

export async function scenarioToZipBlob(scenario: Scenario): Promise<Blob> {
  const zip = new JSZip();
  const rootSlug = slugify(scenario.meta.name);
  const root = zip.folder(rootSlug)!;

  root.file('scenario.json', JSON.stringify(scenario.meta, null, 2));
  root.file('world.md', scenario.worldMarkdown);

  const usedChars = new Set<string>();
  const charsDir = root.folder('characters')!;
  for (const ch of scenario.heroes) {
    charsDir.file(uniqueFileName(usedChars, ch.name, ch.id), JSON.stringify(ch, null, 2));
  }

  const usedEnemies = new Set<string>();
  const enemiesDir = root.folder('enemies')!;
  for (const en of scenario.monsters) {
    enemiesDir.file(uniqueFileName(usedEnemies, en.name, en.id), JSON.stringify(en, null, 2));
  }

  const usedChests = new Set<string>();
  const chestsDir = root.folder('chests')!;
  for (const chest of scenario.chests) {
    chestsDir.file(uniqueFileName(usedChests, chest.name, chest.id), JSON.stringify(chest, null, 2));
  }

  if (scenario.scenes && scenario.scenes.length > 0) {
    root.file('scenes.json', JSON.stringify(scenario.scenes, null, 2));
  }

  if (scenario.maps && scenario.maps.length > 0) {
    root.file('maps.json', JSON.stringify(scenario.maps, null, 2));
  } else if (scenario.map) {
    root.file('map.json', JSON.stringify(scenario.map, null, 2));
  }

  if (scenario.customTerrains && scenario.customTerrains.length > 0) {
    root.file('customTerrains.json', JSON.stringify(scenario.customTerrains, null, 2));
  }

  if (scenario.mediaPool && scenario.mediaPool.length > 0) {
    root.file('mediaPool.json', JSON.stringify(scenario.mediaPool, null, 2));
  }

  if (scenario.particles && Object.keys(scenario.particles).length > 0) {
    root.file('particles.json', JSON.stringify(scenario.particles, null, 2));
  }

  if (scenario.fieldPresets && Object.keys(scenario.fieldPresets).length > 0) {
    root.file('fieldPresets.json', JSON.stringify(scenario.fieldPresets, null, 2));
  }

  if (scenario.variables && scenario.variables.length > 0) {
    root.file('variables.json', JSON.stringify(scenario.variables, null, 2));
  }

  if (scenario.rules) {
    root.file('rules.json', JSON.stringify(scenario.rules, null, 2));
  }

  if (scenario.npcs && scenario.npcs.length > 0) {
    root.file('npcs.json', JSON.stringify(scenario.npcs, null, 2));
  }

  if (scenario.dialogues && Object.keys(scenario.dialogues).length > 0) {
    root.file('dialogues.json', JSON.stringify(scenario.dialogues, null, 2));
  }

  if (
    (scenario.globalTurnStart && scenario.globalTurnStart.length > 0) ||
    (scenario.globalTurnEnd && scenario.globalTurnEnd.length > 0) ||
    (scenario.globalCombatStart && scenario.globalCombatStart.length > 0) ||
    (scenario.globalCombatEnd && scenario.globalCombatEnd.length > 0) ||
    (scenario.globalHeroAmbush && scenario.globalHeroAmbush.length > 0) ||
    (scenario.globalEnemyDanger && scenario.globalEnemyDanger.length > 0) ||
    (scenario.globalMonsterDefeat && scenario.globalMonsterDefeat.length > 0)
  ) {
    root.file(
      'hooks.json',
      JSON.stringify(
        {
          globalTurnStart: scenario.globalTurnStart ?? [],
          globalTurnEnd: scenario.globalTurnEnd ?? [],
          globalCombatStart: scenario.globalCombatStart ?? [],
          globalCombatEnd: scenario.globalCombatEnd ?? [],
          globalHeroAmbush: scenario.globalHeroAmbush ?? [],
          globalEnemyDanger: scenario.globalEnemyDanger ?? [],
          globalMonsterDefeat: scenario.globalMonsterDefeat ?? [],
        },
        null,
        2
      )
    );
  }

  return zip.generateAsync({ type: 'blob' });
}

export async function exportScenarioVss(scenario: Scenario): Promise<void> {
  const blob = await scenarioToZipBlob(scenario);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(scenario.meta.name)}.vss`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const exportScenarioZip = exportScenarioVss;

interface RawFileEntry {
  path: string;
  text: string;
}

function parseScenarioEntries(entries: RawFileEntry[], fallbackName = 'Imported Scenario'): Scenario {
  let meta: ScenarioMeta = {
    id: `scn_${Date.now().toString(36)}`,
    name: fallbackName,
    author: 'Unknown',
    version: '1.0.0',
    summary: '',
  };
  let worldMarkdown = '# World Background\n\nDescribe your world here.';
  const heroes: Hero[] = [];
  const monsters: Monster[] = [];
  const chests: Chest[] = [];
  let scenes: Scenario['scenes'] = undefined;
  let map: Scenario['map'] = undefined;
  let maps: Scenario['maps'] = undefined;
  let customTerrains: Scenario['customTerrains'] = undefined;
  let mediaPool: Scenario['mediaPool'] = undefined;
  let particles: Scenario['particles'] = undefined;
  let fieldPresets: Scenario['fieldPresets'] = undefined;
  let variables: Scenario['variables'] = undefined;
  let rules: Scenario['rules'] = undefined;
  let npcs: Scenario['npcs'] = undefined;
  let dialogues: Scenario['dialogues'] = undefined;
  let globalTurnStart: Scenario['globalTurnStart'] = undefined;
  let globalTurnEnd: Scenario['globalTurnEnd'] = undefined;
  let globalCombatStart: Scenario['globalCombatStart'] = undefined;
  let globalCombatEnd: Scenario['globalCombatEnd'] = undefined;
  let globalHeroAmbush: Scenario['globalHeroAmbush'] = undefined;
  let globalEnemyDanger: Scenario['globalEnemyDanger'] = undefined;
  let globalMonsterDefeat: Scenario['globalMonsterDefeat'] = undefined;
  let recognizedCount = 0;

  for (const entry of entries) {
    const norm = entry.path.replace(/\\/g, '/');
    const parts = norm.split('/').filter(Boolean);
    if (parts.length === 0) continue;
    const baseName = parts[parts.length - 1];
    if (parts.includes('__MACOSX') || baseName.startsWith('._')) continue;

    // Strip optional top-level folder if present
    const rel =
      parts[0] === 'scenario.json' ||
      parts[0] === 'world.md' ||
      parts[0] === 'scenes.json' ||
      parts[0] === 'map.json' ||
      parts[0] === 'maps.json' ||
      parts[0] === 'customTerrains.json' ||
      parts[0] === 'mediaPool.json' ||
      parts[0] === 'particles.json' ||
      parts[0] === 'fieldPresets.json' ||
      parts[0] === 'variables.json' ||
      parts[0] === 'rules.json' ||
      parts[0] === 'npcs.json' ||
      parts[0] === 'dialogues.json' ||
      parts[0] === 'hooks.json' ||
      parts[0] === 'characters' ||
      parts[0] === 'heroes' ||
      parts[0] === 'enemies' ||
      parts[0] === 'monsters' ||
      parts[0] === 'chests'
        ? parts
        : parts.slice(1);

    const joined = rel.join('/');
    if (joined === 'scenario.json') {
      meta = { ...meta, ...JSON.parse(entry.text) };
      recognizedCount += 1;
    } else if (joined === 'world.md') {
      worldMarkdown = entry.text;
    } else if (joined === 'scenes.json') {
      scenes = JSON.parse(entry.text);
    } else if (joined === 'maps.json') {
      maps = JSON.parse(entry.text);
      recognizedCount += 1;
    } else if (joined === 'map.json') {
      map = JSON.parse(entry.text);
      recognizedCount += 1;
    } else if (joined === 'customTerrains.json') {
      customTerrains = JSON.parse(entry.text);
    } else if (joined === 'mediaPool.json') {
      mediaPool = JSON.parse(entry.text);
    } else if (joined === 'particles.json') {
      particles = JSON.parse(entry.text);
    } else if (joined === 'fieldPresets.json') {
      fieldPresets = JSON.parse(entry.text);
    } else if (joined === 'variables.json') {
      variables = JSON.parse(entry.text);
    } else if (joined === 'rules.json') {
      rules = JSON.parse(entry.text);
    } else if (joined === 'npcs.json') {
      npcs = JSON.parse(entry.text);
    } else if (joined === 'dialogues.json') {
      dialogues = JSON.parse(entry.text);
    } else if (joined === 'hooks.json') {
      const parsed = JSON.parse(entry.text);
      if (parsed && typeof parsed === 'object') {
        globalTurnStart = parsed.globalTurnStart;
        globalTurnEnd = parsed.globalTurnEnd;
        globalCombatStart = parsed.globalCombatStart;
        globalCombatEnd = parsed.globalCombatEnd;
        globalHeroAmbush = parsed.globalHeroAmbush;
        globalEnemyDanger = parsed.globalEnemyDanger;
        globalMonsterDefeat = parsed.globalMonsterDefeat ?? parsed.globalEnemyDefeat;
      }
    } else if ((rel[0] === 'heroes' || rel[0] === 'characters') && joined.endsWith('.json')) {
      heroes.push(JSON.parse(entry.text));
      recognizedCount += 1;
    } else if ((rel[0] === 'monsters' || rel[0] === 'enemies') && joined.endsWith('.json')) {
      monsters.push(JSON.parse(entry.text));
      recognizedCount += 1;
    } else if (rel[0] === 'chests' && joined.endsWith('.json')) {
      chests.push(JSON.parse(entry.text));
      recognizedCount += 1;
    }
  }

  if (recognizedCount === 0) {
    throw new Error('Invalid .vss archive: no scenario files found.');
  }

  return migrateLegacyScenario({
    meta,
    worldMarkdown,
    heroes,
    monsters,
    chests,
    scenes,
    map,
    maps,
    customTerrains,
    mediaPool,
    particles,
    fieldPresets,
    variables,
    rules,
    npcs,
    dialogues,
    globalTurnStart,
    globalTurnEnd,
    globalCombatStart,
    globalCombatEnd,
    globalHeroAmbush,
    globalEnemyDanger,
    globalMonsterDefeat,
  });
}

export async function importScenarioZip(data: Blob | ArrayBuffer | Uint8Array): Promise<Scenario> {
  const zip = await JSZip.loadAsync(data);
  const entries: RawFileEntry[] = [];

  const tasks: Promise<void>[] = [];
  zip.forEach((relativePath, file) => {
    if (!file.dir) {
      tasks.push(
        file.async('string').then((text) => {
          entries.push({ path: relativePath, text });
        })
      );
    }
  });
  await Promise.all(tasks);

  return parseScenarioEntries(entries);
}

export async function importScenarioFile(file: File): Promise<Scenario> {
  if (file.name.toLowerCase().endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text) as Scenario;
    if (!parsed || typeof parsed !== 'object' || !parsed.meta) {
      throw new Error('Invalid JSON scenario file (missing meta).');
    }
    const migrated = migrateLegacyScenario(parsed);
    return {
      ...migrated,
      worldMarkdown: migrated.worldMarkdown ?? '# World Background\n\nDescribe your world here.',
      heroes: Array.isArray(migrated.heroes) ? migrated.heroes : [],
      monsters: Array.isArray(migrated.monsters) ? migrated.monsters : [],
      chests: Array.isArray(migrated.chests) ? migrated.chests : [],
    };
  }
  return importScenarioZip(file);
}

export async function importScenarioFolder(fileList: FileList): Promise<Scenario> {
  const entries: RawFileEntry[] = [];
  for (const file of Array.from(fileList)) {
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    if (relPath.endsWith('.json') || relPath.endsWith('.md')) {
      entries.push({ path: relPath, text: await file.text() });
    }
  }
  return parseScenarioEntries(entries);
}

export function exportSaveVsp(save: VoyageScriptSave): void {
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(save.scenarioName)}-save.vsp`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function importSaveVsp(file: File): Promise<VoyageScriptSave> {
  const text = await file.text();
  const parsed = JSON.parse(text) as VoyageScriptSave;
  if (
    !parsed ||
    parsed.format !== 'voyagescript-save' ||
    !parsed.scenarioId ||
    !parsed.currentMapId ||
    !parsed.playerPos ||
    typeof parsed.playerPos !== 'object' ||
    !Number.isFinite(parsed.playerPos.x) ||
    !Number.isFinite(parsed.playerPos.y)
  ) {
    throw new Error('Invalid .vsp VoyageScript Save file.');
  }
  return migrateLegacySave(parsed);
}
