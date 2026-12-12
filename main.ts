// Lantern of the Sunken Vault — hand-in program (Node 22, standard library
// only). The game is the static site under game/ beside this file: plain
// HTML and ES modules, no build step, no network. This program copies
// game/ and screenshots/ into the output directory (/output in the grader,
// MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with the
// vendored make.fun library, so the judge reads exactly what was built.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play:   node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text budget, at most four
// screenshots of at most 256 KiB each, and the game tree limits that share
// the output directory's own entry and size ceilings.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

// When buildDossier refuses, it names only the first problem. Walk the two
// copied trees and list every cap that is broken, so one local run shows
// the whole fix list instead of one error per attempt.
function refusalLines(): string[] {
  const lines: string[] = [];
  const walk = (dir: string, prefix: string): { entries: number; bytes: number } => {
    let entries = 0;
    let bytes = 0;
    let names: string[] = [];
    try {
      names = readdirSync(dir);
    } catch {
      lines.push(`dossier: ${prefix}/ cannot be read`);
      return { entries, bytes };
    }
    for (const name of names) {
      const path = join(dir, name);
      const shown = `${prefix}/${name}`;
      entries += 1;
      if (Buffer.byteLength(shown.slice(prefix.indexOf('/') + 1)) > (caps.game_path_max_bytes ?? 1000)) {
        lines.push(`dossier cap: ${shown} path is over ${caps.game_path_max_bytes} bytes`);
      }
      const stats = statSync(path);
      if (stats.isDirectory()) {
        const sub = walk(path, shown);
        entries += sub.entries;
        bytes += sub.bytes;
      } else if (stats.isFile()) {
        bytes += stats.size;
      } else {
        lines.push(`dossier: ${shown} is not a plain file or directory`);
      }
    }
    return { entries, bytes };
  };

  const game = walk(join(outputDir, 'game'), 'game');
  if (game.entries > (caps.game_max_files ?? Infinity)) {
    lines.push(`dossier cap: game/ has ${game.entries} entries (max ${caps.game_max_files})`);
  }
  if (game.bytes > (caps.game_max_bytes ?? Infinity)) {
    lines.push(`dossier cap: game/ is ${game.bytes} bytes (max ${caps.game_max_bytes})`);
  }
  if (!existsSync(join(outputDir, 'game', 'index.html'))) {
    lines.push('dossier: game/index.html is missing');
  }

  const shotsDir = join(outputDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
  if (shots.length > (caps.screenshots?.max ?? 4)) {
    lines.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots?.max}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > (caps.screenshots?.max_bytes ?? 262144)) {
      lines.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max ${caps.screenshots?.max_bytes})`);
    }
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      lines.push(`dossier: screenshots/${name} has an invalid name`);
    }
  }
  return lines;
}

copyEntry();
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(`dossier.json written to ${join(outputDir, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const lines = refusalLines();
  console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length} reason${lines.length === 1 ? '' : 's'}):`);
  for (const line of lines) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}
