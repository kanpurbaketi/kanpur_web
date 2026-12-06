/*
 Paints a city bus's livery (tools/blender/bus_spec.json) on a canvas in headless Chromium, so the lettering can be in
 Devanagari: tools/blender/textures/<name>_livery.jpg, which build_bus.py lays on the body.

   node tools/blender/bus_livery.mjs bus bus_green

 The sheet (2048 x 1024): the left side (its front at the sheet's left), the right side (its front at the right), and
 below them the front (left half) and the back (right half), each as seen standing in front of it. Heights run from
 0.3 m to 3.0 m. Paint, then the wear on it: dust and mud up from the road, rust round the wheel arches and seams,
 streaks down from every window, scuffs, a faded ad.
*/
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const spec = JSON.parse(readFileSync(join(here, 'bus_spec.json'), 'utf8'));
const names = process.argv.slice(2);
if (!names.length) names.push(...Object.keys(spec.liveries));
mkdirSync(join(here, 'textures'), { recursive: true });

// the headless shell Playwright installed (whichever version is there)
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const shell = existsSync(cache) ? readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop() : null;
const exe = shell ? join(cache, shell, readdirSync(join(cache, shell)).find((d) => d.startsWith('chrome-')), 'chrome-headless-shell') : undefined;
const browser = await chromium.launch(exe && existsSync(exe) ? { executablePath: exe } : {});
const page = await browser.newPage();

for (const name of names) {
  const data = await page.evaluate(({ spec, name }) => {
    const L = spec.liveries[name], T = spec.tex;
    const c = document.createElement('canvas');
    c.width = T.w; c.height = T.h;
    const g = c.getContext('2d');
    let seed = name.length * 977;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const Y0 = 0.3, Y1 = 3.0;
    const FONT = '"Kohinoor Devanagari", "Devanagari Sangam MN", "Noto Sans Devanagari", sans-serif';

    // ---- a side: z along it (metres), y up; `left`: the door side (its front at the sheet's left)
    const side = (row, left, open) => {
      const H = T.side, top = row;
      const X = (z) => (left ? (spec.L / 2 - z) : (z + spec.L / 2)) / spec.L * T.w;
      const Y = (y) => top + (1 - (y - Y0) / (Y1 - Y0)) * H;
      const rect = (z0, z1, y0, y1, col) => { g.fillStyle = col; const a = X(z0), b = X(z1); g.fillRect(Math.min(a, b), Y(y1), Math.abs(b - a), Y(y0) - Y(y1)); };
      rect(-spec.L / 2, spec.L / 2, Y0, Y1, L.base);
      rect(-spec.L / 2, spec.L / 2, 2.52, Y1, L.roof);                                   // the band under the roof
      rect(-spec.L / 2, spec.L / 2, Y0, 1.3, L.skirt);                                   // the skirt
      rect(-spec.L / 2, spec.L / 2, 1.33, 1.41, L.stripe);
      rect(-spec.L / 2, spec.L / 2, 1.44, 1.47, L.skirt);
      // rubber round the windows and the doors
      for (const [z0, z1] of open.windows) rect(z0 - 0.04, z1 + 0.04, spec.band[0] - 0.04, spec.band[1] + 0.04, L.trim);
      for (const [z0, z1] of open.doors) rect(z0 - 0.05, z1 + 0.05, spec.skirt, 2.55, L.trim);
      // the wheel arches: a dark lip
      for (const zc of [spec.wheel.front, spec.wheel.rear]) {
        g.strokeStyle = '#1c1b1a'; g.lineWidth = 9;
        g.beginPath();
        g.ellipse(X(zc), Y(spec.wheel.r), spec.wheel.arch / spec.L * T.w + 4, spec.wheel.arch / (Y1 - Y0) * H + 4, 0, Math.PI, 2 * Math.PI);
        g.stroke();
      }
      // the name in the roof band, and on the skirt
      g.fillStyle = '#ffffff'; g.font = `bold ${H * 0.085}px ${FONT}`; g.textBaseline = 'middle';
      const mid = X(left ? 0.6 : -0.6);
      g.textAlign = 'center';
      g.fillText(L.name, mid, Y(2.64));
      g.fillStyle = '#f4efe3'; g.font = `bold ${H * 0.075}px ${FONT}`;
      if (!left) g.fillText(`${L.name}  •  ${L.fleet}`, X(3.2), Y(0.62));          // (the door side has no room for it)
      // an ad between the wheels, under the windows (faded, its corner torn)
      const az0 = -1.25, az1 = 0.85, ay0 = 0.55, ay1 = 1.25;
      const ax = Math.min(X(az0), X(az1)), aw = Math.abs(X(az1) - X(az0));
      const grd = g.createLinearGradient(ax, 0, ax + aw, 0);
      const ads = [['#d23b2a', '#f2b632', 'मिश्रा कोचिंग सेंटर', 'IIT • NEET • 11वीं-12वीं'], ['#1f5aa6', '#43b0e0', 'शर्मा ज्वैलर्स', 'सोना • चाँदी • हीरा']];
      const ad = ads[(left ? 0 : 1) ^ (name === 'bus' ? 0 : 1)];
      grd.addColorStop(0, ad[0]); grd.addColorStop(1, ad[1]);
      g.fillStyle = grd; g.fillRect(ax, Y(ay1), aw, Y(ay0) - Y(ay1));
      g.fillStyle = '#ffffff'; g.font = `bold ${H * 0.085}px ${FONT}`; g.fillText(ad[2], ax + aw / 2, Y(1.02));
      g.font = `${H * 0.05}px ${FONT}`; g.fillText(ad[3], ax + aw / 2, Y(0.74));
      g.fillStyle = 'rgba(235,230,215,0.35)'; g.fillRect(ax, Y(ay1), aw, Y(ay0) - Y(ay1));           // sun-faded
      g.fillStyle = L.skirt; g.beginPath(); g.moveTo(ax + aw, Y(ay1)); g.lineTo(ax + aw - 40, Y(ay1)); g.lineTo(ax + aw, Y(ay1) + 34); g.fill();
      // seams between the panels
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2;
      for (let z = -4.2; z < 4.6; z += 1.2) { g.beginPath(); g.moveTo(X(z), Y(Y0)); g.lineTo(X(z), Y(1.47)); g.stroke(); }
      g.beginPath(); g.moveTo(X(-spec.L / 2), Y(1.3)); g.lineTo(X(spec.L / 2), Y(1.3)); g.stroke();
      // fleet number by the front, the "Ladies" seats
      g.fillStyle = '#111'; g.font = `bold ${H * 0.07}px ${FONT}`;
      g.fillText(L.fleet, X(4.3), Y(2.62));
      return { X, Y, top, H };
    };

    // ---- wear: dust and mud up from the road, streaks, rust, scuffs
    const wear = (x0, y0, w, h, Ymap, winStreaks) => {
      // mud and dust, thickest at the bottom
      const grd = g.createLinearGradient(0, Ymap(0.3), 0, Ymap(1.4));
      grd.addColorStop(0, 'rgba(92,70,48,0.62)'); grd.addColorStop(0.35, 'rgba(120,98,72,0.32)'); grd.addColorStop(1, 'rgba(140,120,95,0)');
      g.fillStyle = grd; g.fillRect(x0, Ymap(1.4), w, Ymap(0.3) - Ymap(1.4));
      // a grey film of dust over all of it
      g.fillStyle = 'rgba(150,140,120,0.10)'; g.fillRect(x0, y0, w, h);
      for (let i = 0; i < w * h / 260; i++) {
        const x = x0 + rnd() * w, y = y0 + rnd() * h, r = 0.6 + rnd() * 2.4;
        g.fillStyle = rnd() < 0.5 ? 'rgba(60,50,40,0.10)' : 'rgba(255,250,235,0.07)';
        g.fillRect(x, y, r, r);
      }
      // streaks down from the windows and the roof
      for (const [sx, sy] of winStreaks) {
        for (let k = 0; k < 4; k++) {
          const x = sx + (rnd() - 0.5) * 60, len = 20 + rnd() * 90;
          const sg = g.createLinearGradient(0, sy, 0, sy + len);
          sg.addColorStop(0, 'rgba(70,58,44,0.35)'); sg.addColorStop(1, 'rgba(70,58,44,0)');
          g.fillStyle = sg; g.fillRect(x, sy, 2 + rnd() * 4, len);
        }
      }
      // rust: blooms low down and along the seams
      for (let i = 0; i < w / 90; i++) {
        const x = x0 + rnd() * w, y = Ymap(0.33 + rnd() * rnd() * rnd() * 1.0), r = 4 + rnd() * 18;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(96,48,22,0.5)'); rg.addColorStop(0.5, 'rgba(120,70,36,0.22)'); rg.addColorStop(1, 'rgba(120,70,36,0)');
        g.fillStyle = rg; g.beginPath(); g.ellipse(x, y, r * (1 + rnd() * 1.5), r * (0.4 + rnd() * 0.5), 0, 0, Math.PI * 2); g.fill();
        // and a run of it down from the bloom
        g.fillStyle = 'rgba(96,52,26,0.18)'; g.fillRect(x - 1, y, 2 + rnd() * 2, 10 + rnd() * 30);
      }
      // scuffs and scrapes (the paint through to grey primer)
      g.strokeStyle = 'rgba(200,200,195,0.55)';
      for (let i = 0; i < w / 120; i++) {
        const x = x0 + rnd() * w, y = Ymap(0.5 + rnd() * 0.8);
        g.lineWidth = 1 + rnd() * 2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + rnd() * 70, y + (rnd() - 0.5) * 8); g.stroke();
      }
    };

    for (const [row, left] of [[0, true], [T.side, false]]) {
      const open = left ? spec.left : spec.right;
      const s = side(row, left, open);
      wear(0, row, T.w, T.side, s.Y, open.windows.map(([z0, z1]) => [(s.X(z0) + s.X(z1)) / 2, s.Y(spec.band[0] - 0.05)]));
    }

    // ---- the front and the back, as seen standing before them
    const end = (back) => {
      const top = 2 * T.side, H = T.end, ox = back ? T.w / 2 : 0, w = T.w / 2;
      const X = (x) => ox + (back ? (spec.W / 2 - x) : (x + spec.W / 2)) / spec.W * w;
      const Y = (y) => top + (1 - (y - Y0) / (Y1 - Y0)) * H;
      const rect = (x0, x1, y0, y1, col) => { g.fillStyle = col; const a = X(x0), b = X(x1); g.fillRect(Math.min(a, b), Y(y1), Math.abs(b - a), Y(y0) - Y(y1)); };
      rect(-1.3, 1.3, Y0, Y1, L.base);
      rect(-1.3, 1.3, Y0, 1.25, L.skirt);
      rect(-1.3, 1.3, 1.27, 1.34, L.stripe);
      rect(-1.3, 1.3, 2.86, Y1, L.roof);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (!back) {
        const [wx0, wx1, wy0, wy1] = spec.windscreen, [bx0, bx1, by0, by1] = spec.board;
        rect(wx0 - 0.05, wx1 + 0.05, wy0 - 0.05, wy1 + 0.04, L.trim);
        rect(bx0, bx1, by0, by1, '#141312');                                                     // the destination board
        g.fillStyle = '#ffb020'; g.font = `bold ${H * 0.05}px ${FONT}`; g.fillText(L.dest, X(0), Y((by0 + by1) / 2));
        // the grille: dark slats, a chrome surround
        rect(-0.62, 0.62, 0.66, 1.16, '#b8b6b0');
        rect(-0.58, 0.58, 0.69, 1.13, '#1e1d1c');
        for (let y = 0.73; y < 1.12; y += 0.07) rect(-0.56, 0.56, y, y + 0.025, '#3a3936');
        rect(-0.34, 0.34, 0.44, 0.6, '#f2c21b');                                               // the plate
        g.fillStyle = '#111'; g.font = `bold ${H * 0.042}px sans-serif`; g.fillText(L.plate, X(0), Y(0.52));
        g.fillStyle = '#fff'; g.font = `bold ${H * 0.045}px ${FONT}`; g.fillText(L.name, X(0), Y(1.3));
        wear(ox, top, w, H, Y, [[X(-0.6), Y(wy0 - 0.06)], [X(0.6), Y(wy0 - 0.06)]]);
      } else {
        const [rx0, rx1, ry0, ry1] = spec.rearWindow;
        rect(rx0 - 0.05, rx1 + 0.05, ry0 - 0.05, ry1 + 0.05, L.trim);
        g.fillStyle = '#1a1a1a'; g.font = `bold ${H * 0.09}px ${FONT}`; g.fillText(L.fleet, X(0), Y(1.5));
        g.font = `bold ${H * 0.04}px ${FONT}`; g.fillText('हॉर्न दें • दूरी बनाए रखें', X(0), Y(1.06));
        rect(-0.34, 0.34, 0.62, 0.78, '#f2c21b');
        g.fillStyle = '#111'; g.font = `bold ${H * 0.042}px sans-serif`; g.fillText(L.plate, X(0), Y(0.7));
        wear(ox, top, w, H, Y, [[X(-0.5), Y(ry0 - 0.06)], [X(0.5), Y(ry0 - 0.06)]]);
        // soot round the exhaust, low on the right
        const sg = g.createRadialGradient(X(-0.9), Y(0.45), 0, X(-0.9), Y(0.45), 90);
        sg.addColorStop(0, 'rgba(20,18,16,0.7)'); sg.addColorStop(1, 'rgba(20,18,16,0)');
        g.fillStyle = sg; g.fillRect(X(-0.2), Y(1.2), X(-1.3) - X(-0.2), Y(0.3) - Y(1.2));
      }
    };
    end(false);
    end(true);
    return c.toDataURL('image/jpeg', 0.9);
  }, { spec, name });
  const out = join(here, 'textures', `${name}_livery.jpg`);
  writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
  console.log('livery', out);
}
await browser.close();
