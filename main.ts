// Starlight Odyssey — the hand-in program for a make.fun game entry.
//
// The game this file hands in is "Starlight Odyssey", a space-exploration game for the
// best-space-exploration-game bounty. It lives in game/: static files a desktop browser
// loads offline (game/index.html and its ES modules, no libraries, no network requests).
// The player charts 12 star systems with 4 planets each, flying one of 2 ships — the
// nimble KESTREL or the heavy MAMMOTH — collecting 10 resources, braving 6 hazards,
// meeting 8 alien species, and tracking down 6 Ancient Relics. Finding all 6 relics
// wins the run; the run is lost if the hull drops to 0 or the fuel runs out.
//
// This program itself does only the hand-in: it copies game/ and screenshots/ from beside
// this file into the output directory (/output, or $MAKEFUN_OUTPUT_DIR when set) and
// writes dossier.json there using the vendored make.fun library — the summary the judge
// reads. If the library refuses the entry, the program lists every refusal it can find
// and exits 1, so a local run shows the problem before submitting:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play the game locally instead, run `node serve.ts` and open http://localhost:8080.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The game being handed in, and the two directories this program works with.
const GAME_NAME = 'Starlight Odyssey';
const sourceDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stop the hand-in at once with a plain error on stderr and exit code 1.
function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Starlight Odyssey checks: the hand-in is meaningless without the game's entry page
// or its screenshots, so say so plainly instead of handing in a broken entry.
const entryPage = join(sourceDir, 'game', 'index.html');
if (!existsSync(entryPage)) {
  fail(`${GAME_NAME}: game/index.html is missing, so there is no game to hand in.`);
}
const shotsSource = join(sourceDir, 'screenshots');
if (!existsSync(shotsSource)) {
  fail(`${GAME_NAME}: screenshots/ is missing, so there is nothing to show the judge.`);
}

// Stage the game and its screenshots in the output directory.
mkdirSync(outputDir, { recursive: true });
cpSync(join(sourceDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });

// The scorer's caps, from the bounty's reference/gate.json. Only text_max_bytes changes
// the dossier's bytes; the others mirror refusals the scorer would make — no more than
// 4 screenshots of 256 KiB each, no more than 993 entries or 48 MiB under game/, and no
// path under game/ longer than 1000 bytes (game/ sits beside the output's own 1000-entry
// cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Write the dossier the judge reads. When the library refuses, print every refusal
// this file can find and exit 1 — the grader keeps a run's output, so a local run is
// where the problem gets read before submitting.
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(buildRefusalReport(outputDir, 'game', caps, error));
  process.exitCode = 1;
}

// --- Refusals: every objection the library would raise, found in one pass --------
//
// buildDossier stops at the first refusal it meets. To make a local failure useful,
// the helpers below walk the staged hand-in the same way the library does and collect
// every refusal at once. They only read directory listings and the first 8 bytes of
// each screenshot, so they never change the hand-in.

function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (value: number): string => value.toLocaleString('en-US');

  // The caps for this root, read as `${root}_max_files` and friends from the caps object.
  const capFor = (kind: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${kind}`];

  const isDir = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };

  const readEntries = (path: string, label: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${label} cannot be read`);
      return [];
    }
  };

  // --- The game tree -----------------------------------------------------------
  const treeRoot = join(dir, root);
  const entryCap = capFor('max_files') ?? Infinity;
  const bytesCap = capFor('max_bytes') ?? Infinity;
  const pathCap = capFor('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  const files: { rel: string; bytes: number }[] = [];
  const folders: string[] = [];
  const overlong: string[] = [];
  const perTopLevel = new Map<string, number>();
  let entries = 0;

  const walk = (rel: string): void => {
    const abs = rel === '' ? treeRoot : join(treeRoot, rel);
    const label = rel === '' ? `${root}/` : `${root}/${rel}/`;
    for (const item of readEntries(abs, label)) {
      const relPath = rel === '' ? item.name : `${rel}/${item.name}`;
      const pathBytes = Buffer.byteLength(relPath);
      if (pathBytes > pathCap) {
        overlong.push(`dossier cap: ${root}/${relPath} is a path of ${fmt(pathBytes)} bytes (max ${fmt(pathCap)})`);
      }
      entries += 1;
      const top = relPath.split('/')[0] as string;
      const stat = lstatSync(join(treeRoot, relPath));
      if (stat.isDirectory()) {
        folders.push(relPath);
        walk(relPath);
      } else if (stat.isFile()) {
        files.push({ rel: relPath, bytes: stat.size });
      } else {
        problems.push(`dossier: ${root}/${relPath} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
      if (rel !== '') perTopLevel.set(top, (perTopLevel.get(top) ?? 0) + 1);
    }
  };

  if (!isDir(treeRoot)) {
    problems.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    walk('');
    problems.push(...overlong.slice(0, 5));
    if (overlong.length > 5) {
      problems.push(`dossier cap: ... and ${fmt(overlong.length - 5)} more paths under ${root}/ over ${fmt(pathCap)} bytes`);
    }
    if (entries > entryCap) {
      const busiest = [...perTopLevel]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `${root}/${top}/ (${fmt(count)})`);
      problems.push(
        `dossier cap: ${root}/ has ${fmt(entries)} files and directories (max ${fmt(entryCap)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`,
      );
    }
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (totalBytes > bytesCap) {
      const biggest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((file) => `${root}/${file.rel} (${fmt(file.bytes)} bytes)`);
      problems.push(`dossier cap: ${root}/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(bytesCap)}); the largest: ${biggest.join(', ')}`);
    }
    const index = files.find((file) => file.rel === 'index.html');
    if (folders.includes('index.html')) {
      problems.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (index === undefined) {
      problems.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: ${root}/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // --- screenshots/ ------------------------------------------------------------
  const shotsDir = join(dir, 'screenshots');
  const shotCap = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotBytesCap = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readEntries(shotsDir, 'screenshots/')
      .filter((item) => item.isFile() && !item.name.startsWith('.'))
      .map((item) => item.name)
      .sort();
    if (shots.length === 0) {
      problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    }
    if (shots.length > shotCap) {
      problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(shotCap)}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > shotBytesCap) {
        problems.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(shotBytesCap)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }

  return problems;
}

// What main.ts prints on stderr when buildDossier refuses: every refusal
// collectRefusals finds, then the library's own words.
function buildRefusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, error: Error): string {
  let problems: string[] = [];
  try {
    problems = collectRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: the library's own words below still name what it refused.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  const howMany = problems.length === 1 ? '1 reason' : `${problems.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${howMany}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}
