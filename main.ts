// Lantern Tide — make.fun entry program (Node 22+, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory and
// writes dossier.json with the vendored make.fun library, so the judge can read
// the game outline and its screenshots. Paths resolve from this file's own
// location (import.meta.url), never the working directory: the grader runs
// from the filesystem root.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Lantern Tide dossier written to', join(out, 'dossier.json'));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// Print every dossier refusal (path + measured cap), not just the first, so a
// local run shows everything to fix before submitting.
function refusalReport(root: string, gameDir: string, caps: DossierCaps, first: DossierError): string {
  const lines: string[] = [`dossier refused: ${first.message}`];
  const walk = (dir: string, rel: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const r = rel ? `${rel}/${name}` : name;
      const st = lstatSync(full);
      if (st.isDirectory()) { walk(full, r); continue; }
      if (r.startsWith(gameDir + '/')) {
        if (st.size > caps.game_max_bytes) lines.push(`dossier cap: ${r} is ${st.size} bytes`);
        if (Buffer.byteLength(r) > GAME_PATH_MAX_BYTES) lines.push(`dossier cap: path ${r} too long`);
        if (r === `${gameDir}/index.html` && st.size > INDEX_HTML_MAX_BYTES) {
          lines.push(`dossier cap: ${r} is ${st.size} bytes, over index cap ${INDEX_HTML_MAX_BYTES}`);
        }
      }
      if (r.startsWith('screenshots/')) {
        if (st.size > caps.screenshots.max_bytes) lines.push(`dossier cap: ${r} is ${st.size} bytes, over ${caps.screenshots.max_bytes}`);
        const fd = openSync(full, 'r');
        const head = Buffer.alloc(8);
        readSync(fd, head, 0, 8, 0);
        closeSync(fd);
        const isJpeg = head[0] === 0xff && head[1] === 0xd8;
        const isPng = head[0] === 0x89 && head[1] === 0x50;
        if (!isJpeg && !isPng) lines.push(`dossier: ${r} is not a JPEG or PNG`);
      }
    }
  };
  try { walk(root, ''); } catch { /* report what we have */ }
  const shots = existsSync(join(root, 'screenshots')) ? readdirSync(join(root, 'screenshots')).length : 0;
  if (shots > DOSSIER_MAX_IMAGES) lines.push(`dossier cap: ${shots} screenshots, over ${DOSSIER_MAX_IMAGES}`);
  if (DOSSIER_MAX_BYTES <= 0) lines.push('dossier cap: invalid byte cap');
  return lines.join('\n');
}
