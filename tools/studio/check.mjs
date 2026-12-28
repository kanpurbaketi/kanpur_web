// the catalogue checked: every moment's clip is on its rig (or on Ramu's, which the studio borrows from), ids are
// unique, every src names a real line.   node tools/studio/check.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { clipsOf } from './clips.mjs';
const dir = new URL('../../src/studio/moments/', import.meta.url), root = new URL('../../', import.meta.url);
const out = execFileSync('npx', ['esbuild', ...readdirSync(dir).filter((f) => /^(stage\d+|common)\.ts$/.test(f)).map((f) => new URL(f, dir).pathname), '--bundle=false', '--format=esm', '--outdir=' + new URL('../../node_modules/.cache/studio-check/', import.meta.url).pathname], { cwd: root.pathname, stdio: ['ignore', 'pipe', 'pipe'] });
void out;
const cache = new Map(), has = (rig, clip) => { if (!cache.has(rig)) cache.set(rig, new Set(clipsOf(rig))); return cache.get(rig).has(clip); };
const ids = new Set(); let bad = 0, total = 0; const cats = {};
for (const f of readdirSync(new URL('../../node_modules/.cache/studio-check/', import.meta.url)).filter((f) => f.endsWith('.js'))) {
  const mod = await import(new URL(`../../node_modules/.cache/studio-check/${f}?${Date.now()}`, import.meta.url));
  const list = Object.values(mod).find(Array.isArray);
  console.log(f, list.length);
  for (const m of list) {
    total++; cats[m.cat] = (cats[m.cat] ?? 0) + 1;
    const say = (w) => { bad++; console.log(`  ${m.id}: ${w}`); };
    if (ids.has(m.id)) say('id used twice'); ids.add(m.id);
    for (const w of m.who) {
      if (!existsSync(new URL(`public/models/${w.rig}.glb`, root))) say(`no rig ${w.rig}`);
      else if (!has(w.rig, w.clip) && !has('ramu_rig', w.clip)) say(`${w.rig} has no ${w.clip}`);
    }
    const [file, line] = m.src.split(':');
    if (!existsSync(new URL(file, root))) say(`no file ${file}`);
    else if (+line > readFileSync(new URL(file, root), 'utf8').split('\n').length) say(`no line ${m.src}`);
    if (!['stand','talk','sit','fight','gun','hurt','move','ride','object','crowd'].includes(m.cat)) say(`kind ${m.cat}`);
  }
}
console.log(total, 'moments', JSON.stringify(cats), bad ? `${bad} wrong` : 'all right');
