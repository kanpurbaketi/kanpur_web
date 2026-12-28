// the clips a rig carries: node tools/studio/clips.mjs shreeniwas_rig   (no name: every rig's)
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../../public/models/', import.meta.url);
export function clipsOf(rig) {
  const b = readFileSync(new URL(`${rig}.glb`, dir)), n = b.readUInt32LE(12);
  return (JSON.parse(b.subarray(20, 20 + n).toString('utf8')).animations ?? []).map((a) => a.name).sort();
}
if (process.argv[1].endsWith('clips.mjs')) {
  const rigs = process.argv[2] ? [process.argv[2]] : readdirSync(dir).filter((f) => /_rig\.glb$/.test(f)).map((f) => f.slice(0, -4));
  for (const r of rigs) console.log(`${r} (${clipsOf(r).length}): ${clipsOf(r).join(' ')}`);
}
