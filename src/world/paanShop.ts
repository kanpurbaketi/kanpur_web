import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { MapData } from './types';

/*
 The paan shop on Chandra Gupta Road (stage 2, beat 10; plans/11-stage2-lallan.md): a wooden gumti at the back of the
 footpath, its counter to the road, built here like the water tank.
   the box       planks in old green paint on a brick plinth, a tin roof jutting out over the front, a shutter propped up
   the counter   a board across the opening; on it the betel leaves in a wet red cloth, the katha and chuna tins with
                 their spoons, a brass lota of water, a little tray of supari and the cut leaves
   inside        shelves of tins and cigarette packets, a mirror, a bulb on its wire
   outside       strings of pan masala and gutka sachets down the sides of the opening, a painted board on the roof
 Things the story hands about: the folded paan (paan()) and Lallan's baksa, his tin electrician's box (baksa()).
 Placed from the map: the landmark's nearest road, the gumti on the landmark's side of it, at the back of the footpath.
*/

const W = 1.6, D = 1.25, H = 2.15;       // the box: wide (along the road), deep, tall
const PLINTH = 0.3;                      // its floor, on bricks
const COUNTER = 1.0;                     // the counter's top, from the ground
const OPEN = 1.95;                       // the opening's top

export class PaanShop {
  readonly group = new THREE.Group();
  /** where Lallan stands at the counter (world, on the ground), facing it */
  readonly front: THREE.Vector3;
  readonly frontFace: number;
  /** where the paanwala stands, behind the counter (world: his feet on the gumti's floor), facing out */
  readonly keeper: THREE.Vector3;
  readonly keeperFace: number;
  /** where the baksa is thumped down: the counter's top, toward Lallan's left (world) */
  readonly boxSpot: THREE.Vector3;
  readonly walls: { ring: [number, number][]; h: number; base: number; camH: number; thin: boolean }[] = [];
  private out: THREE.Vector3;
  private along: THREE.Vector3;
  private o: THREE.Vector3;

  /** the gumti's middle (ground) at (x, z); its front facing (fx, fz) */
  constructor(x: number, z: number, fx: number, fz: number) {
    this.o = new THREE.Vector3(x, 0, z);
    this.out = new THREE.Vector3(fx, 0, fz).normalize();
    this.along = new THREE.Vector3(this.out.z, 0, -this.out.x);      // its +x: Lallan's right at the counter
    this.group.position.copy(this.o);
    this.group.rotation.y = Math.atan2(fx, fz);           // its +z is out (the front)
    const P = (a: number, f: number, y = 0) => this.o.clone().addScaledVector(this.along, a).addScaledVector(this.out, f).setY(y);
    this.front = P(0.05, D / 2 + 0.55);
    this.frontFace = Math.atan2(this.out.x, this.out.z);  // facing -out: at the counter
    this.keeper = P(0.15, -0.15, PLINTH);
    this.keeperFace = Math.atan2(-this.out.x, -this.out.z);
    // (Lallan's left, at the counter, is -along)
    this.boxSpot = P(-0.35, D / 2 + 0.02, COUNTER + 0.025);
    this.build();
    // he walks round it, not through it (the counter's front at the counter's height; the box above)
    const c = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2 + 0.2], [-W / 2, D / 2 + 0.2]].map(([a, f]) => {
      const p = P(a, f);
      return [p.x, p.z] as [number, number];
    });
    this.walls.push({ ring: c, h: H + 0.3, base: 0, camH: 0, thin: false });
  }

  /** placed at the map's paan_shop landmark: on its side of the nearest road, at the back of that road's footpath */
  static fromMap(map: MapData): PaanShop | null {
    const lm = map.landmarks.paan_shop;
    if (!lm) return null;
    const [px, pz] = lm;
    let best: { d: number; cx: number; cz: number; dx: number; dz: number; w: number } | null = null;
    for (const r of map.roads) {
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        const cx = ax + t * dx, cz = az + t * dz, d = Math.hypot(px - cx, pz - cz);
        if (!best || d < best.d) best = { d, cx, cz, dx, dz, w: r.w };
      }
    }
    if (!best) return null;
    const l = Math.hypot(best.dx, best.dz);
    let nx = -best.dz / l, nz = best.dx / l;
    if ((px - best.cx) * nx + (pz - best.cz) * nz < 0) { nx = -nx; nz = -nz; }   // the landmark's side
    const back = best.w / 2 + 2.2 + D / 2;                // the road's half, the footpath, half the box
    return new PaanShop(best.cx + nx * back, best.cz + nz * back, -nx, -nz);
  }

  private build(): void {
    const g = this.group;
    const wood = new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2a2118', roughness: 0.9 });
    const tin = new THREE.MeshStandardMaterial({ map: tinTexture(), roughness: 0.6, metalness: 0.5, side: THREE.DoubleSide });
    const brick = new THREE.MeshStandardMaterial({ color: '#8a4b34', roughness: 0.95 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, ry = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.rotation.y = ry;
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      return b;
    };
    // plinth, floor, the three closed sides and the front below the counter and above the opening
    box(W + 0.1, PLINTH, D + 0.1, 0, PLINTH / 2, 0, brick);
    box(W, 0.04, D, 0, PLINTH + 0.02, 0, dark);
    box(W, H - PLINTH, 0.04, 0, (H + PLINTH) / 2, -D / 2 + 0.02, wood);
    for (const s of [-1, 1]) box(0.04, H - PLINTH, D, s * (W / 2 - 0.02), (H + PLINTH) / 2, 0, wood);
    box(W, COUNTER - PLINTH, 0.04, 0, (COUNTER + PLINTH) / 2, D / 2 - 0.02, wood);
    box(W, H - OPEN, 0.04, 0, (H + OPEN) / 2, D / 2 - 0.02, wood);
    // the counter board, jutting out
    box(W + 0.06, 0.04, 0.42, 0, COUNTER, D / 2 + 0.05, new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.7 }));
    // the tin roof, sloping back, over the front; the shutter propped up on two sticks
    const roof = box(W + 0.4, 0.02, D + 0.7, 0, H + 0.08, 0.2, tin);
    roof.rotation.x = 0.1;
    const shutter = box(W - 0.04, 0.02, 0.85, 0, OPEN + 0.08, D / 2 + 0.38, wood);
    shutter.rotation.x = -0.25;
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95), dark);
      st.position.set(s * (W / 2 + 0.02), COUNTER + 0.47, D / 2 + 0.72);
      st.rotation.x = 0.35;
      g.add(st);
    }
    // the painted board on top
    const board = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.2, 0.42), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.8 }));
    board.position.set(0, H + 0.38, D / 2 + 0.25);
    board.rotation.x = -0.05;
    g.add(board);
    const brace = box(W + 0.2, 0.44, 0.03, 0, H + 0.38, D / 2 + 0.23, dark);
    brace.renderOrder = -1;

    // ---- on the counter
    const leaves = new THREE.Group();
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9c1d1d', roughness: 0.6 }));
    cloth.position.y = 0.022;
    leaves.add(cloth);
    const leafM = new THREE.MeshStandardMaterial({ color: '#4f8a2c', roughness: 0.45, side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const l = new THREE.Mesh(leafGeometry(), leafM);
      l.position.set(-0.12 + (i % 3) * 0.1, 0.03 + i * 0.002, -0.06 + Math.floor(i / 3) * 0.06);
      l.rotation.y = i * 0.7;
      leaves.add(l);
    }
    leaves.position.set(0.3, COUNTER, D / 2 + 0.06);
    g.add(leaves);
    // the katha and chuna tins with their spoons, the supari tray, a lota
    const steel = new THREE.MeshStandardMaterial({ color: '#b9bcc0', metalness: 0.9, roughness: 0.3 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.9, roughness: 0.35 });
    const katha = new THREE.MeshStandardMaterial({ color: '#5a1e12', roughness: 0.5 });
    const chuna = new THREE.MeshStandardMaterial({ color: '#efefe8', roughness: 0.7 });
    [[-0.05, katha], [0.07, chuna]].forEach(([x, fill]) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 18, 1, true), steel);
      t.position.set(x as number, COUNTER + 0.055, D / 2 - 0.02);
      const f = new THREE.Mesh(new THREE.CircleGeometry(0.043, 18).rotateX(-Math.PI / 2), fill as THREE.Material);
      f.position.set(x as number, COUNTER + 0.08, D / 2 - 0.02);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.16), steel);
      sp.position.set((x as number) + 0.02, COUNTER + 0.12, D / 2 - 0.02);
      sp.rotation.z = 0.4;
      g.add(t, f, sp);
    });
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.02, 20), brass);
    tray.position.set(-0.32, COUNTER + 0.03, D / 2 - 0.05);
    g.add(tray);
    const supari = new THREE.MeshStandardMaterial({ color: '#8a5a2e', roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.005, 0.008), supari);
      s.position.set(-0.32 + (Math.random() - 0.5) * 0.11, COUNTER + 0.043, D / 2 - 0.05 + (Math.random() - 0.5) * 0.11);
      g.add(s);
    }
    const lota = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.075, 0.06], [0.06, 0.12], [0.035, 0.15], [0.045, 0.17], [0, 0.17]].map(([r, y]) => new THREE.Vector2(r, y)), 20), brass);
    lota.position.set(-0.62, COUNTER + 0.02, D / 2 - 0.15);
    g.add(lota);

    // ---- inside: shelves of tins and packets, a mirror, the bulb
    const shelfM = new THREE.MeshStandardMaterial({ color: '#5b4026', roughness: 0.8 });
    const colours = ['#c0392b', '#f1c40f', '#2e86c1', '#27ae60', '#ecf0f1', '#8e44ad', '#e67e22'];
    for (const y of [1.35, 1.65]) {
      box(W - 0.1, 0.025, 0.22, 0, y, -D / 2 + 0.13, shelfM);
      for (let i = 0; i < 11; i++) {
        const m = new THREE.MeshStandardMaterial({ color: colours[(i * 3 + Math.round(y * 10)) % colours.length], roughness: 0.6 });
        const p = new THREE.Mesh(i % 3 ? new THREE.BoxGeometry(0.055, 0.085, 0.03) : new THREE.CylinderGeometry(0.035, 0.035, 0.11, 12), m);
        p.position.set(-W / 2 + 0.14 + i * 0.12, y + 0.06, -D / 2 + 0.12);
        g.add(p);
      }
    }
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36), new THREE.MeshStandardMaterial({ color: '#cfd8dc', metalness: 1, roughness: 0.05 }));
    mirror.position.set(W / 2 - 0.05, 1.5, -0.1);
    mirror.rotation.y = -Math.PI / 2;
    g.add(mirror);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffd27a', emissiveIntensity: 0.6 }));
    bulb.position.set(0.5, OPEN - 0.1, 0.3);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18), dark);
    wire.position.set(0.5, OPEN - 0.02, 0.3);
    g.add(bulb, wire);

    // ---- the sachet strings down both sides of the opening
    const sachetTex = sachetTextures();
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.9), new THREE.MeshStandardMaterial({ map: sachetTex[(k + (s > 0 ? 1 : 0)) % sachetTex.length], roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }));
      strip.position.set(s * (W / 2 - 0.08 - k * 0.1), OPEN - 0.47, D / 2 + 0.03 + k * 0.004);
      strip.rotation.z = (k - 1) * 0.02;
      g.add(strip);
    }
  }
}

// ---------------------------------------------------------------- things handed about

/** a folded paan (a leaf folded into a triangle round its filling, a clove through it): ~5 cm, its middle at its origin */
export function paan(): THREE.Group {
  const g = new THREE.Group();
  const leaf = new THREE.MeshStandardMaterial({ color: '#3f7a24', roughness: 0.45 });
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.03); shape.lineTo(-0.027, -0.018); shape.quadraticCurveTo(0, -0.026, 0.027, -0.018); shape.closePath();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }).translate(0, 0, -0.007).rotateX(-Math.PI / 2), leaf);
  const clove = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.03), new THREE.MeshStandardMaterial({ color: '#3a2214', roughness: 0.8 }));
  clove.position.set(0, 0.006, 0.004);
  clove.rotation.x = 0.3;
  g.add(body, clove);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

/** the handle's top, above the baksa's origin (its bottom's middle): what the hand holds */
export const BAKSA_GRIP = 0.285;

/** Lallan's baksa: a dented tin box (blue paint chipped to rust), 42 x 20 x 24 cm, a handle on top, a hasp and a padlock */
export function baksa(): THREE.Group {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ map: baksaTexture(), roughness: 0.55, metalness: 0.45 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.2, 0.2, 2, 0.012), paint);
  body.position.y = 0.1;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.43, 0.05, 0.21, 2, 0.012), paint);
  lid.position.y = 0.215;
  const steel = new THREE.MeshStandardMaterial({ color: '#6f7275', metalness: 0.9, roughness: 0.45 });
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 14, Math.PI), steel);
  handle.position.y = 0.24;
  const hasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.006), steel);
  hasp.position.set(0, 0.19, 0.106);
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.04, 0.014, 2, 0.004), new THREE.MeshStandardMaterial({ color: '#8a6a2a', metalness: 0.9, roughness: 0.35 }));
  lock.position.set(0, 0.145, 0.118);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0025, 6, 12, Math.PI), steel);
  shackle.position.set(0, 0.165, 0.118);
  g.add(body, lid, handle, hasp, lock, shackle);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

// ---------------------------------------------------------------- painted here

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function tex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function speckle(x: CanvasRenderingContext2D, w: number, h: number, a: number): void {
  const im = x.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(im, 0, 0);
}

/** planks in old green paint, worn to the wood */
function plankTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#3f6b4c' : '#47735a';
    x.fillRect(i * 32, 0, 32, 256);
    x.fillStyle = 'rgba(20,20,10,0.5)'; x.fillRect(i * 32, 0, 2, 256);
  }
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(${120 + Math.random() * 40},${85 + Math.random() * 20},50,${0.4 + Math.random() * 0.4})`; x.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 18, 2 + Math.random() * 6); }
  speckle(x, 256, 256, 22);
  return tex(c);
}
/** corrugated tin, rusty */
function tinTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  for (let i = 0; i < 256; i += 8) { const gr = x.createLinearGradient(i, 0, i + 8, 0); gr.addColorStop(0, '#7d8285'); gr.addColorStop(0.5, '#a9adaf'); gr.addColorStop(1, '#6d7275'); x.fillStyle = gr; x.fillRect(i, 0, 8, 256); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${130 + Math.random() * 40},60,25,${0.2 + Math.random() * 0.35})`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 22, 0, 7); x.fill(); }
  return tex(c);
}
/** the shop's board (a made-up shop): yellow, red letters */
function boardTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(512, 128);
  x.fillStyle = '#f2c230'; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#b3261e'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
  x.fillStyle = '#b3261e'; x.textAlign = 'center';
  x.font = 'bold 52px sans-serif'; x.fillText('मुन्ना पान भंडार', 256, 66);
  x.font = 'bold 22px sans-serif'; x.fillStyle = '#1e4d8c'; x.fillText('MUNNA PAAN BHANDAR  ·  मीठा पान · सादा पान', 256, 104);
  speckle(x, 512, 128, 18);
  return tex(c);
}
/** strings of sachets: a few kinds (made-up names), each a column of the same packet */
function sachetTextures(): THREE.CanvasTexture[] {
  const kinds = [['#c62828', '#ffd54f', 'रजनी'], ['#1b5e20', '#fff59d', 'कमला'], ['#0d47a1', '#ffffff', 'तुलसा'], ['#4a148c', '#ffcc80', 'सिकंदर']];
  return kinds.map(([bg, fg, name]) => {
    const [c, x] = canvas(64, 512);
    for (let k = 0; k < 10; k++) {
      const y = k * 51;
      x.fillStyle = bg; x.fillRect(2, y + 2, 60, 47);
      x.fillStyle = fg; x.font = 'bold 15px sans-serif'; x.textAlign = 'center'; x.fillText(name, 32, y + 30);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(2, y + 2, 60, 5);
    }
    return tex(c);
  });
}
/** the baksa's paint: blue, chipped and rusted at the edges, a stencilled name */
function baksaTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#2f5d8a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 55; i++) { x.fillStyle = `rgba(${110 + Math.random() * 50},${55 + Math.random() * 20},30,${0.4 + Math.random() * 0.5})`; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 9, 1 + Math.random() * 6, Math.random() * 3, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(240,240,230,0.75)'; x.font = 'bold 26px monospace'; x.textAlign = 'center'; x.fillText('LALLAN', 128, 120); x.font = 'bold 18px monospace'; x.fillText('ELECTRICALS', 128, 148);
  speckle(x, 256, 256, 20);
  return tex(c);
}

/** a betel leaf: heart shaped, pointed, a little cupped */
function leafGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.05);
  s.bezierCurveTo(0.05, -0.04, 0.055, 0.02, 0, 0.065);
  s.bezierCurveTo(-0.055, 0.02, -0.05, -0.04, 0, -0.05);
  const g = new THREE.ShapeGeometry(s, 8).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.006 * (p.getX(i) / 0.05) ** 2);
  g.computeVertexNormals();
  return g;
}
