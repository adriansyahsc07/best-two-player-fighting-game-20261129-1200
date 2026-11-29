// Skyline Showdown — Rooftop Duel: the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file into the
// output directory and writes output/dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program never removes the output directory itself; it only empties what is in it,
// so a second run over the same directory writes exactly the same bytes.

import { cpSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed scorer enforces: game/ at most 993 entries and 48 MiB, paths at
// most 1000 bytes, index.html at most 1 MiB, and 3-4 screenshots at most 256 KiB each.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function emptyDirContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

interface TreeWalk {
  entries: number;
  bytes: number;
  paths: string[];
  indexBytes: number | null;
}

// Walk a directory tree the way the dossier builder sees it: every file, directory
// and link counts as an entry, and only regular files add bytes.
function walkTree(root: string, rel = ''): TreeWalk {
  const found: TreeWalk = { entries: 0, bytes: 0, paths: [], indexBytes: null };
  const items = readdirSync(root, { withFileTypes: true });
  for (const item of items) {
    const path = rel === '' ? item.name : `${rel}/${item.name}`;
    const full = join(root, item.name);
    found.entries += 1;
    found.paths.push(path);
    const st = lstatSync(full);
    if (st.isDirectory()) {
      const child = walkTree(full, path);
      found.entries += child.entries;
      found.bytes += child.bytes;
      found.paths.push(...child.paths);
      if (child.indexBytes !== null) found.indexBytes = child.indexBytes;
    } else if (st.isFile()) {
      found.bytes += st.size;
      if (path === 'index.html') found.indexBytes = st.size;
    }
  }
  return found;
}

function isPngOrJpeg(path: string): boolean {
  const head = readFileSync(path).subarray(0, 8);
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return png || jpeg;
}

// My own pre-flight: the same limits buildDossier enforces, checked up front so a
// broken entry fails here with a plain message instead of deep inside the library.
function preflight(): string[] {
  const problems: string[] = [];
  const gameRoot = join(repoRoot, 'game');
  const tree = walkTree(gameRoot);
  if (tree.entries > CAPS.game_max_files) {
    problems.push(`game/ holds ${tree.entries} entries (max ${CAPS.game_max_files})`);
  }
  if (tree.bytes > CAPS.game_max_bytes) {
    problems.push(`game/ totals ${tree.bytes} bytes (max ${CAPS.game_max_bytes})`);
  }
  const long = tree.paths.filter((p) => Buffer.byteLength(p) > CAPS.game_path_max_bytes);
  if (long.length > 0) problems.push(`game/ path over ${CAPS.game_path_max_bytes} bytes: ${long[0]}`);
  if (tree.indexBytes === null) problems.push('game/index.html is missing');
  else if (tree.indexBytes > 1024 * 1024) problems.push(`game/index.html is ${tree.indexBytes} bytes (max 1 MiB)`);
  const shotsRoot = join(repoRoot, 'screenshots');
  const shots = readdirSync(shotsRoot).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  }
  for (const name of shots) {
    const full = join(shotsRoot, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: name must be letters, digits and . _ -`);
    }
    if (statSync(full).size > CAPS.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is over 256 KiB`);
    }
    if (!isPngOrJpeg(full)) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

function handIn(): number {
  emptyDirContents(outDir);
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

  const problems = preflight();
  if (problems.length > 0) {
    for (const p of problems) console.error(`main.ts: ${p}`);
    return 1;
  }

  let dossier: string | Uint8Array; // buildDossier returns bytes; both forms write the same file.
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      return 1;
    }
    throw err;
  }
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);

  const gameTree = walkTree(join(outDir, 'game'));
  const shotNames = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  console.log(
    `Skyline Showdown handed in: ${gameTree.entries} game entries (${gameTree.bytes} bytes), `
    + `${shotNames.length} screenshots (${shotNames.join(', ')}), `
    + `dossier.json ${Buffer.byteLength(dossier)} bytes -> ${outDir}`,
  );
  return 0;
}

process.exitCode = handIn();
