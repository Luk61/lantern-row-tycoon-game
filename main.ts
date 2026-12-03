// Lantern Row's hand-in program (Node 22, standard library only). It copies
// this repository's game/ and screenshots/ into the output directory and writes
// output/dossier.json with the vendored make.fun library, the summary the
// judge reads. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it twice with /output as the target; both runs must write
// the same bytes, which they do, because the dossier is built purely from the
// files on disk.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The gate's own limits, from the kit: at most 4 screenshots of 256 KiB, a
// game/ of at most 993 entries and 48 MiB, and the dossier text at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(listAllProblems(outDir, caps, err));
  process.exitCode = 1;
}

// ---- what went wrong, in full ----

// buildDossier stops at the first problem it meets. This walks the same trees
// and lists every problem, so one local run shows them all instead of one at
// a time. It only reads directory listings and the first bytes of each
// screenshot.
function listAllProblems(dir: string, caps: DossierCaps, firstError: Error): string {
  const problems: string[] = [];
  const count = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const stack = [''];
  try {
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const abs = rel === '' ? gameDir : join(gameDir, rel);
      for (const entry of readdirSync(abs, { withFileTypes: true })) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > GAME_PATH_MAX_BYTES) {
          problems.push(`game/${relPath}: path is ${count(Buffer.byteLength(relPath))} bytes (max ${count(GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const info = lstatSync(join(gameDir, relPath));
        if (info.isDirectory()) stack.push(relPath);
        else if (info.isFile()) {
          bytes += info.size;
          if (relPath === 'index.html') indexBytes = info.size;
        } else {
          problems.push(`game/${relPath}: not a plain file (no links or special files)`);
        }
      }
    }
  } catch {
    problems.push('game/: cannot be read');
  }
  if (indexBytes === -1) problems.push('game/index.html is missing');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`game/index.html is ${count(indexBytes)} bytes (max ${count(INDEX_HTML_MAX_BYTES)})`);
  if (entries > (caps.game_max_files ?? 993)) problems.push(`game/ has ${count(entries)} entries (max ${count(caps.game_max_files ?? 993)})`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) problems.push(`game/ totals ${count(bytes)} bytes (max ${count(caps.game_max_bytes ?? 50331648)})`);

  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > maxShots) problems.push(`screenshots/ has ${shots.length} files (max ${maxShots})`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: bad name (letters, digits, . _ -, not starting with . or -)`);
      }
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > maxShotBytes) problems.push(`screenshots/${name} is ${count(size)} bytes (max ${count(maxShotBytes)})`);
    }
  } catch {
    problems.push('screenshots/ cannot be read');
  }

  if (problems.length === 0) return `main.ts: no dossier.json written: ${firstError.message}`;
  return [
    `main.ts: no dossier.json written (${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}):`,
    ...problems.map((p) => `  ${p}`),
    `(buildDossier stopped at: ${firstError.message})`,
  ].join('\n');
}
