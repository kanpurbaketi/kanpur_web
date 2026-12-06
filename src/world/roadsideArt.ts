import * as THREE from 'three';

/*
 The painted and printed things along the Mall Road, drawn once on canvases:
  - wallAtlas: the jali (a cream concrete lattice screen, its holes cut out), a sheet of blue corrugated tin round a
    building site (rust run down it), and a stretch of wall painted by the city with folk art and a slogan;
  - signAtlas: three hoardings (made-up advertisers) and the green direction board hung over the road.
 Each piece's place on its sheet is in R (u0, v0, u1, v1, with v up as three.js reads a canvas).
*/

const FONT = '"Kohinoor Devanagari", "Devanagari Sangam MN", "Noto Sans Devanagari", "Nirmala UI", "Mangal", sans-serif';

/** where each piece is on its sheet: [u0, v0, u1, v1] */
export const R = {
  jali: [0, 0.5, 0.5, 1] as const,
  tin: [0.5, 0.5, 1, 1] as const,
  mural: [0, 0, 1, 0.5] as const,
  ad: [[0, 0.75, 1, 1], [0, 0.5, 1, 0.75], [0, 0.25, 1, 0.5]] as const,
  board: [0, 0, 1, 0.25] as const,
};

let wallMat: THREE.MeshStandardMaterial | null = null;
let signMat: THREE.MeshStandardMaterial | null = null;

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, weight = 'bold', stroke?: string): void {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (stroke) { g.lineWidth = size * 0.14; g.strokeStyle = stroke; g.strokeText(s, x, y); }
  g.fillStyle = col;
  g.fillText(s, x, y);
}

/** dust, stains and streaks over a part of a sheet */
function grime(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, rnd: () => number, k = 1): void {
  const grd = g.createLinearGradient(0, y0 + h, 0, y0 + h * 0.55);
  grd.addColorStop(0, `rgba(90,70,48,${0.5 * k})`); grd.addColorStop(1, 'rgba(110,90,65,0)');
  g.fillStyle = grd; g.fillRect(x0, y0, w, h);
  for (let i = 0; i < (w / 14) * k; i++) {
    const x = x0 + rnd() * w, y = y0 + rnd() * h * 0.5, len = 20 + rnd() * h * 0.5;
    const sg = g.createLinearGradient(0, y, 0, y + len);
    sg.addColorStop(0, `rgba(60,52,40,${0.22 * k})`); sg.addColorStop(1, 'rgba(60,52,40,0)');
    g.fillStyle = sg; g.fillRect(x, y, 2 + rnd() * 5, len);
  }
  for (let i = 0; i < w * h / 300; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(40,32,24,0.1)' : 'rgba(255,248,230,0.06)';
    g.fillRect(x0 + rnd() * w, y0 + rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
  }
}

/** the jali, the tin and the painted wall (a 1024 sheet; the jali's holes are transparent) */
export function wallMaterial(): THREE.MeshStandardMaterial {
  if (wallMat) return wallMat;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!;
  const rnd = seeded(9137);

  // ---- the jali (top left, 512 square = a 2 m panel): cream concrete, a lattice of eight-pointed stars and crosses
  // the lattice is one path: the panel and every hole in it, filled even-odd, so the holes stay clear
  const cell = 64;
  const lattice = new Path2D();
  lattice.rect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += cell) for (let x = 0; x < 512; x += cell) {
    const cx = x + cell / 2, cy = y + cell / 2, r = cell * 0.42;
    for (let k = 0; k < 16; k++) {                                     // a star: points and notches by turns
      const a = (k / 16) * Math.PI * 2, rr = k % 2 ? r * 0.7 : r;
      if (k) lattice.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else lattice.moveTo(cx + rr, cy);
    }
    lattice.closePath();
    // and a small diamond at each corner between the stars
    if (x && y) { lattice.moveTo(x, y - 9); lattice.lineTo(x + 9, y); lattice.lineTo(x, y + 9); lattice.lineTo(x - 9, y); lattice.closePath(); }
  }
  g.clearRect(0, 0, 512, 512);
  g.save();
  g.clip(lattice, 'evenodd');
  g.fillStyle = '#d9d0bd'; g.fillRect(0, 0, 512, 512);
  grime(g, 0, 0, 512, 512, rnd, 0.6);
  g.restore();
  // its frame (solid, so the panel has an edge)
  g.fillStyle = '#cfc5b0'; g.fillRect(0, 0, 512, 14); g.fillRect(0, 498, 512, 14); g.fillRect(0, 0, 14, 512); g.fillRect(498, 0, 14, 512);

  // ---- the tin (top right, 512 square = a 2.4 m wide, 2.8 m tall sheet): blue, corrugated, rusted, patched
  const tx = 512;
  for (let x = 0; x < 512; x++) {
    const ph = Math.sin((x / 512) * Math.PI * 2 * 18);
    const v = 0.78 + 0.22 * ph;
    g.fillStyle = `rgb(${Math.round(38 * v)},${Math.round(86 * v)},${Math.round(160 * v)})`;
    g.fillRect(tx + x, 0, 1, 512);
  }
  for (let i = 0; i < 26; i++) {                                         // rust: from the bolts and the bottom edge, run down
    const x = tx + rnd() * 512, y = rnd() < 0.5 ? 20 + rnd() * 40 : 380 + rnd() * 120, len = 30 + rnd() * 140;
    const sg = g.createLinearGradient(0, y, 0, y + len);
    sg.addColorStop(0, 'rgba(120,62,28,0.75)'); sg.addColorStop(1, 'rgba(120,62,28,0)');
    g.fillStyle = sg; g.fillRect(x, y, 3 + rnd() * 9, len);
  }
  g.fillStyle = 'rgba(200,205,210,0.5)'; g.fillRect(tx + 300, 260, 110, 90);  // a patch of bare sheet nailed over a hole
  g.fillStyle = '#e8e2cf'; g.fillRect(tx + 60, 180, 220, 90);                 // a builder's notice pasted on
  text(g, 'निर्माण कार्य प्रगति पर', tx + 170, 210, 24, '#a2261c');
  text(g, 'असुविधा के लिए खेद है', tx + 170, 245, 20, '#222');
  grime(g, tx, 0, 512, 512, rnd, 0.8);

  // ---- the painted wall (the bottom half, 1024 x 512 = 6 m x 3 m): ochre and orange, panels of folk art, a slogan
  const my = 512;
  g.fillStyle = '#d0752e'; g.fillRect(0, my, 1024, 512);
  g.fillStyle = '#e4a23a'; g.fillRect(0, my + 380, 1024, 132);
  g.fillStyle = '#7a2d1c'; g.fillRect(0, my + 372, 1024, 10);
  // four framed panels in the Madhubani manner (flat colour, black outlines, borders of little marks): the Ganga with a
  // boat under the sun, a peacock, a tree with birds, lotuses in a pond
  const panels = [[30, '#2b6c8c'], [290, '#c9483a'], [550, '#3f7a3c'], [810, '#2b6c8c']] as const;
  const ink = (w = 4) => { g.lineWidth = w; g.strokeStyle = '#1d1712'; };
  const blob = (x: number, y: number, rx: number, ry: number, col: string, rot = 0) => {
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); ink(3); g.stroke();
  };
  panels.forEach(([x, col], i) => {
    const x0 = x + 10, y0 = my + 70, w = 170, h = 210, cx = x0 + w / 2;
    g.fillStyle = '#f0e3c2'; g.fillRect(x, my + 60, 190, 230);
    g.fillStyle = col; g.fillRect(x0, y0, w, h);
    // the border: a row of little triangles all round
    g.fillStyle = '#1d1712';
    for (let t = 0; t < 190; t += 12) for (const yy of [my + 60, my + 284]) { g.beginPath(); g.moveTo(x + t, yy); g.lineTo(x + t + 6, yy + 6); g.lineTo(x + t + 12, yy); g.fill(); }
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    if (i === 0 || i === 3) {
      // the sun with its rays, the river in wavy lines, a boat with a boatman
      g.fillStyle = '#e9b23c'; g.beginPath(); g.arc(cx, y0 + 60, 26, 0, Math.PI * 2); g.fill(); ink(); g.stroke();
      for (let k = 0; k < 12; k++) { const an = (k / 12) * Math.PI * 2; ink(3); g.beginPath(); g.moveTo(cx + Math.cos(an) * 32, y0 + 60 + Math.sin(an) * 32); g.lineTo(cx + Math.cos(an) * 44, y0 + 60 + Math.sin(an) * 44); g.stroke(); }
      g.fillStyle = '#f4ecd6'; g.fillRect(x0, y0 + 130, w, 80);
      for (let yy = y0 + 140; yy < y0 + h; yy += 14) { g.strokeStyle = '#2b6c8c'; g.lineWidth = 3; g.beginPath(); for (let xx = x0; xx <= x0 + w; xx += 4) g.lineTo(xx, yy + Math.sin(xx * 0.18 + yy) * 3); g.stroke(); }
      g.fillStyle = '#8a3b1e'; g.beginPath(); g.moveTo(cx - 55, y0 + 122); g.quadraticCurveTo(cx, y0 + 150, cx + 55, y0 + 122); g.lineTo(cx + 40, y0 + 138); g.lineTo(cx - 40, y0 + 138); g.closePath(); g.fill(); ink(); g.stroke();
      blob(cx + 8, y0 + 96, 7, 8, '#d9a36a'); g.fillStyle = '#f0e3c2'; g.fillRect(cx + 2, y0 + 104, 12, 18); ink(3); g.strokeRect(cx + 2, y0 + 104, 12, 18);
      ink(3); g.beginPath(); g.moveTo(cx - 20, y0 + 92); g.lineTo(cx + 30, y0 + 150); g.stroke();
    } else if (i === 1) {
      // the peacock: a fan of eyed feathers, a blue body, a crest
      for (let k = 0; k < 9; k++) {
        const an = -Math.PI * 0.95 + (k / 8) * Math.PI * 0.9, fx = cx + 10 + Math.cos(an) * 62, fy = y0 + 125 + Math.sin(an) * 72;
        ink(2); g.beginPath(); g.moveTo(cx + 10, y0 + 130); g.lineTo(fx, fy); g.stroke();
        blob(fx, fy, 12, 15, '#2f8a5a', an + Math.PI / 2); blob(fx, fy, 5, 6, '#1f3f8a');
      }
      blob(cx - 6, y0 + 140, 24, 32, '#1f4fa0', -0.3);
      blob(cx - 26, y0 + 96, 9, 11, '#1f4fa0');
      g.fillStyle = '#e9b23c'; g.beginPath(); g.moveTo(cx - 36, y0 + 96); g.lineTo(cx - 48, y0 + 100); g.lineTo(cx - 36, y0 + 101); g.fill();
      for (let k = -1; k <= 1; k++) { ink(2); g.beginPath(); g.moveTo(cx - 26, y0 + 86); g.lineTo(cx - 26 + k * 7, y0 + 74); g.stroke(); blob(cx - 26 + k * 7, y0 + 72, 3, 3, '#e9b23c'); }
      ink(3); for (const lx of [-10, 4]) { g.beginPath(); g.moveTo(cx + lx, y0 + 170); g.lineTo(cx + lx, y0 + 196); g.stroke(); }
    } else {
      // a tree of life: a trunk, round leaves on curling branches, birds on it
      g.fillStyle = '#7a4a26'; g.beginPath(); g.moveTo(cx - 10, y0 + h); g.lineTo(cx - 5, y0 + 80); g.lineTo(cx + 5, y0 + 80); g.lineTo(cx + 10, y0 + h); g.fill(); ink(); g.stroke();
      const rr = seeded(77);
      for (let k = 0; k < 26; k++) {
        const an = rr() * Math.PI * 2, d = 20 + rr() * 50;
        blob(cx + Math.cos(an) * d * 1.1, y0 + 80 + Math.sin(an) * d * 0.8, 9, 14, k % 3 ? '#9cc24a' : '#e9b23c', an);
      }
      for (const [bx, by] of [[cx - 50, y0 + 150], [cx + 46, y0 + 160]]) {
        blob(bx, by, 16, 10, '#f0e3c2'); blob(bx + (bx < cx ? 14 : -14), by - 8, 6, 6, '#f0e3c2');
        g.fillStyle = '#1d1712'; g.beginPath(); g.arc(bx + (bx < cx ? 15 : -15), by - 9, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    ink(5); g.strokeRect(x0, y0, w, h);
  });
  // lotuses along the band under the panels
  for (let lx = 60; lx < 1024; lx += 130) {
    for (let k = -2; k <= 2; k++) blob(lx + k * 9, my + 412 - Math.abs(k) * -3, 7, 16, '#e0607a', k * 0.35);
    g.fillStyle = '#3f7a3c'; g.beginPath(); g.ellipse(lx, my + 432, 26, 6, 0, 0, Math.PI * 2); g.fill();
  }
  text(g, 'स्वच्छ कानपुर • सुंदर कानपुर', 512, my + 335, 52, '#fff6df', 'bold', '#7a2d1c');
  text(g, 'कूड़ा कूड़ेदान में ही डालें', 512, my + 470, 34, '#7a2d1c');
  grime(g, 0, my, 1024, 512, rnd, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  wallMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85 });
  return wallMat;
}

/** the hoardings and the direction board (1024 x 1024: four rows) */
export function signMaterial(): THREE.MeshStandardMaterial {
  if (signMat) return signMat;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!;
  const rnd = seeded(5521);
  // 1. a hospital's: white, a couple and a baby, the phone number
  {
    const y = 0;
    g.fillStyle = '#ffffff'; g.fillRect(0, y, 1024, 256);
    g.fillStyle = '#c2185b'; g.fillRect(0, y, 1024, 52);
    text(g, 'नवजीवन हॉस्पिटल', 560, y + 28, 40, '#ffffff');
    for (const [x, col] of [[90, '#c99a78'], [190, '#b98a6a']] as const) {
      g.fillStyle = col; g.beginPath(); g.ellipse(x, y + 120, 34, 42, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1d17'; g.beginPath(); g.ellipse(x, y + 92, 36, 22, 0, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = x < 150 ? '#d23c6e' : '#2a4f8a'; g.fillRect(x - 40, y + 166, 80, 90);
    }
    text(g, 'माँ बनने का सपना अब होगा पूरा', 620, y + 105, 44, '#7a1240');
    text(g, '24 घंटे इमरजेंसी • ☎ 90000 81234', 620, y + 170, 34, '#333');
    g.fillStyle = '#c2185b'; g.fillRect(0, y + 236, 1024, 20);
  }
  // 2. a water park's: blue and yellow, a wave and a slide
  {
    const y = 256;
    const grd = g.createLinearGradient(0, y, 0, y + 256);
    grd.addColorStop(0, '#2a8fd8'); grd.addColorStop(1, '#0c4f97');
    g.fillStyle = grd; g.fillRect(0, y, 1024, 256);
    g.fillStyle = '#ffd23a';
    g.beginPath(); g.moveTo(700, y + 256); g.bezierCurveTo(760, y + 120, 900, y + 160, 1024, y + 40); g.lineTo(1024, y + 256); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(120 + k * 160, y + 230, 90, 18, 0, Math.PI, Math.PI * 2); g.fill(); }
    text(g, 'नीलम वाटर पार्क', 380, y + 80, 70, '#ffd23a', 'bold', '#0b3a73');
    text(g, 'गर्मी की छुट्टियाँ यहीं मनाएँ!', 380, y + 160, 40, '#ffffff');
  }
  // 3. steel rods: red, a builder's promise
  {
    const y = 512;
    g.fillStyle = '#b3201b'; g.fillRect(0, y, 1024, 256);
    g.fillStyle = '#1e1e1e'; g.fillRect(0, y + 200, 1024, 56);
    for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? '#8c8f93' : '#a5a8ac'; g.fillRect(760 + k * 30, y + 30, 16, 160); }
    text(g, 'शक्ति सरिया', 360, y + 80, 76, '#ffe39a', 'bold', '#5a0d0a');
    text(g, 'मज़बूती की पक्की गारंटी', 360, y + 155, 40, '#ffffff');
    text(g, 'अधिकृत विक्रेता: गुप्ता स्टील, कानपुर', 512, y + 228, 30, '#ffe39a');
  }
  for (let r = 0; r < 3; r++) grime(g, 0, r * 256, 1024, 256, rnd, 0.45);
  // 4. the green direction board: white letters, arrows
  {
    const y = 768;
    g.fillStyle = '#14703f'; g.fillRect(0, y, 1024, 256);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(10, y + 10, 1004, 236);
    const arrow = (x: number, yy: number, dir: number) => {
      g.save(); g.translate(x, yy); g.rotate(dir); g.fillStyle = '#ffffff';
      g.fillRect(-6, -10, 12, 34); g.beginPath(); g.moveTo(-20, -6); g.lineTo(0, -30); g.lineTo(20, -6); g.fill(); g.restore();
    };
    arrow(80, y + 62, 0); text(g, 'परेड चौराहा', 330, y + 56, 54, '#ffffff');
    arrow(80, y + 140, -Math.PI / 2); text(g, 'मोती झील', 300, y + 136, 50, '#ffffff');
    arrow(940, y + 140, Math.PI / 2); text(g, 'चुन्नी गंज', 740, y + 136, 50, '#ffffff');
    g.fillStyle = '#e8e8e8'; g.fillRect(14, y + 190, 996, 52);
    text(g, 'नगर विकास विभाग, कानपुर', 512, y + 216, 32, '#14703f');
    grime(g, 0, y, 1024, 256, rnd, 0.3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.FrontSide });
  return signMat;
}

/** flat quads with uvs, gathered for one textured mesh */
export class QuadBuilder {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  /** a quad standing on the ground plane: from (ax, az) to (bx, bz), y0..y1, its uv rect (u0, v0, u1, v1); facing the
   * left of a→b (and its back, if the material is double-sided) */
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, r: readonly [number, number, number, number]): void {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    const nx = dz / L, nz = -dx / L;
    const [u0, v0, u1, v1] = r;
    const P = [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]];
    const U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 2, 1, 0, 3, 2]) {
      this.pos.push(...P[i]);
      this.nrm.push(nx, 0, nz);
      this.uv.push(...U[i]);
    }
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}
