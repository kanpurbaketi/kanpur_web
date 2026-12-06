/*
 Paints the goods truck's body (build_truck.py) on a canvas in headless Chromium, so the lettering can be in Devanagari:
 tools/blender/textures/truck_livery.jpg.

   node tools/blender/truck_livery.mjs

 The sheet (2048 x 2048), each piece as seen standing in front of it:
   0..512      the load body's left side (its front at the sheet's left), z 1.02 .. -2.8 m, y 2.0 (top) .. 1.0 m
   512..1024   its right side (its front at the right)
   1024..1536  the tailgate (left half: x 1.2 .. -1.2, y 2.0 .. 1.0) and the cab doors' lettering (right half)
   1536..2048  the board over the windscreen (left half, its top 168 px) and the mudflaps (right half, 256 px wide)
 Truck art over all of it (the painted borders, the flowers, the slogans), then the wear: dust, mud, rust, scrapes.
 All the names on it are made up.
*/
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
mkdirSync(join(here, 'textures'), { recursive: true });
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const shell = existsSync(cache) ? readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop() : null;
const exe = shell ? join(cache, shell, readdirSync(join(cache, shell)).find((d) => d.startsWith('chrome-')), 'chrome-headless-shell') : undefined;
const browser = await chromium.launch(exe && existsSync(exe) ? { executablePath: exe } : {});
const page = await browser.newPage();

const data = await page.evaluate(() => {
  const N = 2048;
  const c = document.createElement('canvas');
  c.width = N; c.height = N;
  const g = c.getContext('2d');
  let seed = 4242;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const FONT = '"Kohinoor Devanagari", "Devanagari Sangam MN", "Noto Sans Devanagari", sans-serif';
  const LATIN = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
  const BASE = '#2a6f86', YEL = '#e6b425', RED = '#c2321f', GRN = '#2f7a3a', WHITE = '#efe9da', DARK = '#1a1a1a';

  const text = (s, x, y, size, col, font = FONT, stroke = null, sx = 1) => {
    g.save(); g.translate(x, y); g.scale(sx, 1);
    g.font = `bold ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (stroke) { g.lineWidth = size * 0.12; g.strokeStyle = stroke; g.strokeText(s, 0, 0); }
    g.fillStyle = col; g.fillText(s, 0, 0);
    g.restore();
  };
  const flower = (x, y, r, petal, centre) => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.fillStyle = petal; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, r * 0.22, a, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = centre; g.beginPath(); g.arc(x, y, r * 0.3, 0, Math.PI * 2); g.fill();
  };
  const zigzag = (x0, x1, y, h, col) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x0, y + h);
    for (let x = x0, up = true; x <= x1; x += h, up = !up) g.lineTo(x, up ? y : y + h);
    g.lineTo(x1, y + h); g.fill();
  };

  // ---- a side of the load body: planks between painted posts, borders, flowers, the transporter's name
  const side = (top, left) => {
    const H = 512;
    const X = (z) => (left ? (1.02 - z) : (z + 2.8)) / 3.82 * N;
    const Y = (y) => top + (2.0 - y) / 1.0 * H;
    g.fillStyle = BASE; g.fillRect(0, top, N, H);
    // the planks: a line every 15 cm, the boards a shade apart
    for (let y = 1.0, i = 0; y < 2.0; y += 0.15, i++) {
      g.fillStyle = i % 2 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
      g.fillRect(0, Y(y + 0.15), N, Y(y) - Y(y + 0.15));
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, Y(y) - 2, N, 3);
    }
    // the deck's edge (steel, black) and a yellow border along the top with a red zigzag
    g.fillStyle = DARK; g.fillRect(0, Y(1.12), N, Y(1.0) - Y(1.12));
    g.fillStyle = YEL; g.fillRect(0, Y(2.0), N, Y(1.88) - Y(2.0));
    zigzag(0, N, Y(1.95), 20, RED);
    g.fillStyle = YEL; g.fillRect(0, Y(1.2), N, Y(1.12) - Y(1.2));
    // the posts: red and yellow
    for (const z of [-2.78, -1.83, -0.88, 0.07, 0.98]) {
      const x = X(z);
      g.fillStyle = RED; g.fillRect(x - 14, Y(1.88), 28, Y(1.2) - Y(1.88));
      g.fillStyle = YEL; g.fillRect(x - 5, Y(1.88), 10, Y(1.2) - Y(1.88));
    }
    // flowers in the end panels, the name in the middle two
    const panels = [-2.78, -1.83, -0.88, 0.07, 0.98];
    for (let i = 0; i < panels.length - 1; i++) {
      const xa = X(panels[i]), xb = X(panels[i + 1]), xm = (xa + xb) / 2, ym = Y(1.54);
      if (i === 1 || i === 2) continue;
      flower(xm - 80, ym, 70, RED, YEL); flower(xm + 80, ym, 70, '#e86aa0', WHITE); flower(xm, ym - 6, 46, YEL, RED);
    }
    const xm = (X(-1.83) + X(0.07)) / 2;
    g.fillStyle = 'rgba(240,230,205,0.92)'; g.fillRect(xm - 330, Y(1.82), 660, Y(1.26) - Y(1.82));
    g.strokeStyle = RED; g.lineWidth = 8; g.strokeRect(xm - 322, Y(1.82) + 8, 644, Y(1.26) - Y(1.82) - 16);
    text('ज्वाला रोडवेज़', xm, Y(1.64), 92, RED, FONT, null, 1.05);
    text('कानपुर — दिल्ली — कोलकाता', xm, Y(1.43), 46, '#1d3d7a');
    text('मो. 90000 47213', xm, Y(1.32), 34, DARK);
  };
  side(0, true);
  side(512, false);

  // ---- the tailgate: HORN OK PLEASE and the rest of the back's sayings, the number painted on
  {
    const top = 1024, H = 512, W = 1024;
    const Y = (y) => top + (2.0 - y) / 1.0 * H;
    g.fillStyle = BASE; g.fillRect(0, top, W, H);
    for (let y = 1.0; y < 2.0; y += 0.15) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, Y(y) - 2, W, 3); }
    g.fillStyle = DARK; g.fillRect(0, Y(1.12), W, Y(1.0) - Y(1.12));
    g.fillStyle = YEL; g.fillRect(0, Y(2.0), W, Y(1.88) - Y(2.0));
    zigzag(0, W, Y(1.95), 16, RED);
    text('बुरी नज़र वाले तेरा मुँह काला', W / 2, Y(1.8), 40, WHITE, FONT, DARK);
    // HORN [OK] PLEASE
    g.fillStyle = YEL; g.fillRect(W / 2 - 70, Y(1.72), 140, Y(1.48) - Y(1.72));
    text('HORN', W / 2 - 215, Y(1.6), 78, WHITE, LATIN, DARK, 0.85);
    text('OK', W / 2, Y(1.6), 84, RED, LATIN, null, 0.9);
    text('PLEASE', W / 2 + 250, Y(1.6), 78, WHITE, LATIN, DARK, 0.85);
    text('USE DIPPER AT NIGHT', W / 2, Y(1.4), 40, YEL, LATIN, DARK, 0.9);
    flower(70, Y(1.3), 50, RED, YEL); flower(W - 70, Y(1.3), 50, RED, YEL);
    g.fillStyle = YEL; g.fillRect(W / 2 - 190, Y(1.33), 380, Y(1.2) - Y(1.33));
    text('UP 78 AT 6342', W / 2, Y(1.265), 52, DARK, LATIN, null, 0.85);
  }
  // ---- the cab doors' lettering (cream on the red)
  {
    const ox = 1024, top = 1024, W = 1024, H = 512;
    g.fillStyle = '#b3261c'; g.fillRect(ox, top, W, H);
    g.fillStyle = YEL; g.fillRect(ox, top + 30, W, 18); g.fillRect(ox, top + H - 48, W, 18);
    text('ज्वाला रोडवेज़', ox + W / 2, top + 190, 130, WHITE, FONT, '#5a120c', 0.62);
    text('कानपुर', ox + W / 2, top + 350, 100, YEL, FONT, '#5a120c', 0.62);
  }
  // ---- the board over the windscreen
  {
    const top = 1536, W = 1024, H = 168;
    g.fillStyle = YEL; g.fillRect(0, top, W, H);
    g.fillStyle = RED; g.fillRect(0, top, W, 14); g.fillRect(0, top + H - 14, W, 14);
    text('॥ जय बजरंगबली ॥', W / 2, top + H / 2 + 4, 92, RED, FONT, null, 0.85);
  }
  // ---- the mudflaps: black rubber, a white painted saying
  {
    const ox = 1024, top = 1536, W = 256, H = 384;
    g.fillStyle = '#151515'; g.fillRect(ox, top, W, H);
    g.strokeStyle = '#c9c3b5'; g.lineWidth = 6; g.strokeRect(ox + 16, top + 16, W - 32, H - 32);
    text('माँ का', ox + W / 2, top + 120, 52, '#e8e2d2');
    text('आशीर्वाद', ox + W / 2, top + 200, 52, '#e8e2d2');
    flower(ox + W / 2, top + 300, 40, '#c9c3b5', '#151515');
  }

  // ---- wear over the painted parts
  const wear = (x0, y0, w, h, yLow) => {
    const grd = g.createLinearGradient(0, yLow, 0, yLow - h * 0.55);
    grd.addColorStop(0, 'rgba(96,74,50,0.55)'); grd.addColorStop(1, 'rgba(120,100,75,0)');
    g.fillStyle = grd; g.fillRect(x0, y0, w, h);
    g.fillStyle = 'rgba(150,138,115,0.14)'; g.fillRect(x0, y0, w, h);       // dust over all of it
    for (let i = 0; i < w * h / 200; i++) {
      const x = x0 + rnd() * w, y = y0 + rnd() * h, r = 0.6 + rnd() * 2.6;
      g.fillStyle = rnd() < 0.5 ? 'rgba(50,40,30,0.13)' : 'rgba(255,248,230,0.08)';
      g.fillRect(x, y, r, r);
    }
    for (let i = 0; i < w / 50; i++) {                                   // rust blooms and their runs
      const x = x0 + rnd() * w, y = y0 + rnd() * h, r = 4 + rnd() * 16;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(100,50,22,0.55)'); rg.addColorStop(1, 'rgba(110,60,30,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(96,52,26,0.2)'; g.fillRect(x - 1, y, 2 + rnd() * 2, 10 + rnd() * 40);
    }
    g.strokeStyle = 'rgba(205,200,190,0.5)';                             // scrapes through to bare metal
    for (let i = 0; i < w / 90; i++) {
      const x = x0 + rnd() * w, y = y0 + rnd() * h;
      g.lineWidth = 1 + rnd() * 2.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + rnd() * 120, y + (rnd() - 0.5) * 14); g.stroke();
    }
  };
  wear(0, 0, N, 512, 512);
  wear(0, 512, N, 512, 1024);
  wear(0, 1024, 1024, 512, 1536);
  wear(1024, 1024, 1024, 512, 1536);
  wear(0, 1536, 1024, 168, 1704);
  return c.toDataURL('image/jpeg', 0.9);
});
const out = join(here, 'textures', 'truck_livery.jpg');
writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
console.log('livery', out);
await browser.close();
