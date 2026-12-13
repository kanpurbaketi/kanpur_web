// Surface textures (photographs, CC0, polyhaven.com): colour and normal map of each, 1k, to public/textures/<name>.webp
// and <name>_n.webp. Prints each one's mean colour (linear), which src/world/surface.ts divides by (the textures give
// the detail; the palette's colours stay the base).
//   node tools/textures/fetch.mjs            (downloads to a temp folder, converts)
import sharp from 'sharp';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SETS = { asphalt: 'asphalt_02', dirt: 'grass_path_2', grass: 'sparse_grass', concrete: 'dirty_concrete', plaster: 'peeling_painted_wall', brick: 'red_brick_03', bark: 'bark_brown_02' };
const dir = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'ph-'));
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const get = async (url) => Buffer.from(await (await fetch(url, { headers: { 'User-Agent': 'texture-fetch' } })).arrayBuffer());

for (const [name, id] of Object.entries(SETS)) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': 'texture-fetch' } })).json();
  for (const [kind, suffix] of [['Diffuse', ''], ['nor_gl', '_n']]) {
    const src = join(dir, `${id}_${kind}.jpg`);
    let buf;
    try { buf = await sharp(src).toBuffer(); } catch { buf = await get(files[kind]['1k'].jpg.url); writeFileSync(src, buf); }
    await sharp(buf).resize(1024, 1024).webp({ quality: suffix ? 86 : 80 }).toFile(`public/textures/${name}${suffix}.webp`);
    if (!suffix) {
      const { data, info } = await sharp(buf).resize(64, 64).raw().toBuffer({ resolveWithObject: true });
      const m = [0, 0, 0];
      for (let i = 0; i < data.length; i += info.channels) for (let c = 0; c < 3; c++) m[c] += lin(data[i + c] / 255);
      console.log(`${name}: [${m.map((v) => (v / (data.length / info.channels)).toFixed(4)).join(', ')}],   // ${id}`);
    }
  }
}
