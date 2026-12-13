import * as THREE from 'three';
import { Geo, rnd } from './geo';

/*
 Harsh Nagar's water tank (stage 2, plans/11-stage2-lallan.md step 4): an overhead tank of the Jal Sansthan's kind, in a
 walled compound.
   eight concrete columns on a ring, tied by ring beams, carry the tank 16 m up;
   the tank: a flat slab whose edge runs on round it as a gallery (railed), the round wall (weathered paint, a blue band
     with the Jal Sansthan's name, streaks down from the top), the flat roof with a low pipe railing;
   a steel ladder on one side, from the roof down to the gallery (the railing open there);
   a steel stair that winds round outside the columns from the ground up into an opening in the gallery (almost a full
     turn: its foot by the compound's gate, its top right round the other way);
   the compound: a plastered brick wall, the gate on the west (the open side: houses stand close on the east and south).
 Local frame: the tank's centre at (0, 0); an angle a points at (cos a, sin a) in (x, z) (z is south).
 Walkable (floors): the ground, the stair (a ramp through its treads), the gallery (but not over the opening), the roof.
 Walls: the tank and the column ring (so nobody walks in under it), the railings (up where they are), the compound wall.
*/

const TAU = Math.PI * 2;
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

export const TANK = {
  colR: 4.6, cols: 8, col: 0.45,
  /** the gallery's floor (the slab's top) */
  slabY: 16,
  wallR: 6.0,
  /** the roof's top */
  roofY: 21,
  roofR: 6.22,
  galR: 7.05,
  /** the stair: its treads from stairR0 to stairR1; its foot at a0, rising as the angle falls, `span` round to its top */
  stairR0: 6.12, stairR1: 7.0, a0: Math.PI - 0.45, span: 5.4,
  /** the gallery's opening over the stair's top: this much of the angle back from the top */
  open: 0.85,
  /** the ladder's angle (east-south-east: half round the gallery from the stair's top) */
  ladderA: 0.6,
  ladderR: 6.2,
  /** the compound wall's half size, and its gate (on the west wall, at this z, this wide) */
  half: 9, gateZ: 2.5, gateW: 3.6,
  wallH: 1.9,
};
const T = TANK;
const A1 = T.a0 - T.span;
const TREADS = 84;

/** a ring's piece, a0..a1 (either way), r0..r1, y0..y1: a slab, a tread, a band */
function sector(a0: number, a1: number, r0: number, r1: number, y0: number, y1: number, segs: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const p = (a: number, r: number, y: number) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < segs; i++) {
    const ta = a0 + ((a1 - a0) * i) / segs, tb = a0 + ((a1 - a0) * (i + 1)) / segs;
    quad(p(ta, r0, y1), p(ta, r1, y1), p(tb, r1, y1), p(tb, r0, y1));     // top
    quad(p(ta, r0, y0), p(tb, r0, y0), p(tb, r1, y0), p(ta, r1, y0));     // bottom
    quad(p(ta, r1, y0), p(tb, r1, y0), p(tb, r1, y1), p(ta, r1, y1));     // outer
    quad(p(ta, r0, y0), p(ta, r0, y1), p(tb, r0, y1), p(tb, r0, y0));     // inner
  }
  quad(p(a0, r0, y0), p(a0, r1, y0), p(a0, r1, y1), p(a0, r0, y1));       // the ends
  quad(p(a1, r0, y0), p(a1, r0, y1), p(a1, r1, y1), p(a1, r1, y0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** the tank's round wall: old cream paint, the shuttering's lines, black streaks down from the roof and damp at the
 bottom, and a blue band with the Jal Sansthan's name (Hindi, then English) twice round */
function wallTexture(): THREE.CanvasTexture {
  const W = 3072, H = 392, mpp = H / 4.8;           // 4.8 m high, 37.7 m round
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d6cdbb';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {                   // the paint's patchiness
    const x = rnd(i * 1.3) * W, y = rnd(i * 2.1) * H, r = 6 + rnd(i * 3.7) * 40;
    g.fillStyle = `rgba(${120 + rnd(i) * 60},${110 + rnd(i * 5) * 50},${90 + rnd(i * 7) * 40},${0.05 + rnd(i * 9) * 0.08})`;
    g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, TAU); g.fill();
  }
  g.strokeStyle = 'rgba(90,80,65,0.25)';             // the shuttering: rows 1.2 m, boards 2.4 m
  g.lineWidth = 2;
  for (let y = 1.2; y < 4.8; y += 1.2) { g.beginPath(); g.moveTo(0, y * mpp); g.lineTo(W, y * mpp); g.stroke(); }
  for (let x = 0; x < 37.7; x += 2.4) { g.beginPath(); g.moveTo((x / 37.7) * W, 0); g.lineTo((x / 37.7) * W, H); g.stroke(); }
  // the band (1.6 m to 2.5 m down from the top)
  const b0 = 1.5 * mpp, b1 = 2.45 * mpp;
  g.fillStyle = '#2c5f8a';
  g.fillRect(0, b0, W, b1 - b0);
  g.fillStyle = '#e9eef2';
  g.fillRect(0, b0 - 5, W, 5);
  g.fillRect(0, b1, W, 5);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  const words = ['जल संस्थान कानपुर', 'JAL SANSTHAN KANPUR', 'जल ही जीवन है', 'उच्च जलाशय  ·  2.5 लाख लीटर'];
  for (let i = 0; i < 4; i++) {
    g.font = `bold ${Math.round((b1 - b0) * 0.62)}px "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", sans-serif`;
    g.fillStyle = '#f4f1e8';
    g.fillText(words[i], ((i + 0.5) / 4) * W, (b0 + b1) / 2 + 2);
  }
  // the band's paint gone in places
  for (let i = 0; i < 160; i++) {
    const x = rnd(i * 4.4 + 1) * W, y = b0 + rnd(i * 6.1) * (b1 - b0), r = 3 + rnd(i * 8.8) * 14;
    g.fillStyle = `rgba(200,192,175,${0.3 + rnd(i * 2.9) * 0.5})`;
    g.beginPath(); g.ellipse(x, y, r * 1.5, r, 0, 0, TAU); g.fill();
  }
  // black streaks down from the roof's edge (rain off the slab), thicker at the top
  for (let i = 0; i < 260; i++) {
    const x = rnd(i * 3.3 + 7) * W, len = (0.4 + rnd(i * 1.9) * 3.6) * mpp, w = 2 + rnd(i * 2.7) * 9;
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, `rgba(40,38,32,${0.25 + rnd(i * 5.3) * 0.4})`);
    gr.addColorStop(1, 'rgba(40,38,32,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, w, len);
  }
  // damp and moss along the bottom (the slab's edge holds water)
  const damp = g.createLinearGradient(0, H - 0.9 * mpp, 0, H);
  damp.addColorStop(0, 'rgba(60,66,48,0)');
  damp.addColorStop(1, 'rgba(52,58,40,0.75)');
  g.fillStyle = damp;
  g.fillRect(0, H - 0.9 * mpp, W, 0.9 * mpp);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** the board on the compound wall by the gate */
function signTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, 512, 200);
  g.strokeStyle = '#2c5f8a'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 190);
  g.fillStyle = '#1f3e5c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 46px "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", sans-serif';
  g.fillText('उच्च जलाशय, हर्ष नगर', 256, 62);
  g.font = 'bold 30px "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", sans-serif';
  g.fillText('जल संस्थान, कानपुर', 256, 118);
  g.fillStyle = '#9b2b22';
  g.fillText('बिना अनुमति प्रवेश वर्जित', 256, 162);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(110,80,50,${rnd(i) * 0.25})`; g.fillRect(rnd(i * 3) * 512, rnd(i * 5) * 200, 4 + rnd(i * 7) * 30, 2 + rnd(i * 9) * 10); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface TankWall { ring: [number, number][]; h: number; base: number; camH: number; thin: boolean }

export class WaterTank {
  readonly group = new THREE.Group();
  readonly walls: TankWall[] = [];
  readonly floors: ((x: number, z: number) => number | null)[] = [];
  /** the ladder (world): where he stands on the roof to go down, where he hangs on it, where he steps off on the gallery,
   and the way he faces on it (to the tank) */
  readonly ladder: { top: THREE.Vector3; on: THREE.Vector3; bottom: THREE.Vector3; face: number };
  /** on the roof, away from the ladder: where the story's opening is (world x, y, z), facing the ladder's side */
  readonly roofSpot: THREE.Vector3;
  /** just outside the compound's gate, and the stair's foot (world x, z) */
  readonly gate: [number, number];
  readonly stairFoot: [number, number];
  /** the stair's top, where it leaves the gallery (world x, z): the way down is from here, round the long way from the
   ladder (the opening's other end is railed) */
  readonly stairTop: [number, number];

  constructor(readonly cx: number, readonly cz: number) {
    this.group.position.set(cx, 0, cz);
    const P = (a: number, r: number) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as [number, number];
    const v = (a: number, r: number, y: number) => new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
    const la = T.ladderA;
    this.ladder = { top: v(la, 5.4, T.roofY), on: v(la, 6.48, T.roofY - 1.1), bottom: v(la, 6.6, T.slabY), face: Math.atan2(Math.cos(la), Math.sin(la)) };
    this.roofSpot = v(la + Math.PI, 2.2, T.roofY);
    this.gate = [cx - T.half - 2.5, cz + T.gateZ];
    this.stairFoot = P(T.a0 + 0.25, (T.stairR0 + T.stairR1) / 2);
    this.stairTop = P(A1 - 0.15, (T.stairR0 + T.stairR1) / 2);
    this.build();
    this.collide();
  }

  /** stair height at local angle a (null off its span) */
  private static stairY(a: number): number | null {
    const da = wrap(T.a0 - a);
    return da <= T.span ? T.slabY * (da / T.span) : null;
  }

  private build(): void {
    const concrete = new Geo(), steel = new Geo(), wall = new Geo();
    const CON = '#b4ad9f', CON_D = '#9d968a', STEEL = '#46524b', TREAD = '#5a5f5b', RUST = '#6d4b37';
    const p3 = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const beam = (a: THREE.Vector3, b: THREE.Vector3, w: number, h: number, color: string, g: Geo) => {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      g.box((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, len, h, w, color, Math.atan2(-dz, dx));
    };
    const colA = (i: number) => (i / T.cols) * TAU + Math.PI / T.cols;

    // ---- the frame: footings, columns, ring beams, the haunch under the tank
    for (let i = 0; i < T.cols; i++) {
      const c = p3(colA(i), T.colR, 0);
      concrete.box(c.x, 0.2, c.z, 1.1, 0.4, 1.1, CON_D);
      concrete.box(c.x, 7.9, c.z, T.col, 15.4, T.col, CON);
    }
    for (const y of [4.2, 8.4, 12.6]) for (let i = 0; i < T.cols; i++) {
      beam(p3(colA(i), T.colR, y), p3(colA(i + 1), T.colR, y), 0.3, 0.45, CON, concrete);
    }
    concrete.add(new THREE.CylinderGeometry(T.wallR + 0.05, T.colR + 0.35, 0.8, 32), CON_D, new THREE.Matrix4().makeTranslation(0, 15.3, 0));
    // ---- the slab: the tank's floor, and round it the gallery, open over the stair's top
    concrete.add(new THREE.CylinderGeometry(T.wallR, T.wallR, 0.3, 40), CON, new THREE.Matrix4().makeTranslation(0, T.slabY - 0.15, 0));
    concrete.add(sector(A1 + T.open, A1 + TAU, T.wallR - 0.02, T.galR, T.slabY - 0.3, T.slabY, 56), CON);
    // ---- the roof slab and what is up there: the manhole, two vent pipes, the lightning rod
    concrete.add(new THREE.CylinderGeometry(T.roofR, T.roofR, 0.22, 40), CON_D, new THREE.Matrix4().makeTranslation(0, T.roofY - 0.11, 0));
    steel.box(-1.8, T.roofY + 0.06, 1.2, 0.75, 0.12, 0.75, '#3a3d3b');
    for (const [x, z] of [[2.4, -1.5], [-2.6, -2.2]] as const) {
      steel.cyl(x, T.roofY, z, 0.07, 0.9, '#8a8f8c', 6);
      steel.cyl(x, T.roofY + 0.9, z, 0.2, 0.12, '#8a8f8c', 8, 0.1);
    }
    steel.rod(new THREE.Vector3(0, T.roofY, 0), new THREE.Vector3(0, T.roofY + 2.6, 0), 0.02, '#9aa0a0', 4);

    // ---- railings: the roof's (open at the ladder) and the gallery's, posts and two pipes
    const railRing = (r: number, y: number, a0: number, a1: number, posts: number) => {
      const n = Math.max(2, Math.round(Math.abs(a1 - a0) * r / 0.8));
      for (const hy of [0.55, 1.0]) for (let k = 0; k < n; k++) {
        steel.rod(p3(a0 + ((a1 - a0) * k) / n, r, y + hy), p3(a0 + ((a1 - a0) * (k + 1)) / n, r, y + hy), 0.025, STEEL, 4);
      }
      for (let k = 0; k <= posts; k++) steel.rod(p3(a0 + ((a1 - a0) * k) / posts, r, y), p3(a0 + ((a1 - a0) * k) / posts, r, y + 1.02), 0.025, STEEL, 4);
    };
    railRing(T.roofR - 0.05, T.roofY, T.ladderA + 0.1, T.ladderA + TAU - 0.1, 26);
    railRing(T.galR - 0.05, T.slabY, 0, TAU, 30);
    // across the opening's low end (the stair is 2.5 m down there): the way down is from its other end, level with the top
    const ea = A1 + T.open;
    for (const hy of [0.55, 1.0]) steel.rod(p3(ea, T.wallR, T.slabY + hy), p3(ea, T.galR - 0.05, T.slabY + hy), 0.025, STEEL, 4);
    steel.rod(p3(ea, (T.wallR + T.galR) / 2, T.slabY), p3(ea, (T.wallR + T.galR) / 2, T.slabY + 1.02), 0.025, STEEL, 4);

    // ---- the ladder: two rails, rungs every 0.3 m, stand-offs to the wall; the rails go on up past the roof to hold
    const t = new THREE.Vector3(-Math.sin(T.ladderA), 0, Math.cos(T.ladderA));
    const at = (side: number, y: number, r = T.ladderR) => p3(T.ladderA, r, y).addScaledVector(t, side * 0.22);
    for (const s of [-1, 1]) {
      steel.rod(at(s, T.slabY), at(s, T.roofY + 0.95), 0.025, STEEL, 5);
      for (const y of [T.slabY + 1.2, T.slabY + 3.4]) steel.rod(at(s, y), at(s, y, T.wallR), 0.02, STEEL, 4);
    }
    for (let y = T.slabY + 0.3; y < T.roofY - 0.1; y += 0.3) steel.rod(at(-1, y), at(1, y), 0.016, RUST, 4);

    // ---- the stair: chequer-plate treads, the strings, handrails both sides, brackets out from the columns
    const sa = (k: number) => T.a0 - (T.span * k) / TREADS;
    const sy = (k: number) => (T.slabY * k) / TREADS;
    for (let k = 0; k < TREADS; k++) steel.add(sector(sa(k), sa(k + 1), T.stairR0, T.stairR1, sy(k + 1) - 0.05, sy(k + 1), 1), TREAD);
    for (let k = 0; k < TREADS; k += 2) for (const r of [T.stairR0, T.stairR1]) {
      steel.rod(p3(sa(k), r, sy(k) - 0.12), p3(sa(k + 2), r, sy(k + 2) - 0.12), 0.05, STEEL, 4);
    }
    for (let k = 0; k <= TREADS; k += 3) {
      const k1 = Math.min(TREADS, k + 3);
      for (const r of [T.stairR0 - 0.02, T.stairR1 + 0.04]) {
        steel.rod(p3(sa(k), r, sy(k) + 0.95), p3(sa(k1), r, sy(k1) + 0.95), 0.022, STEEL, 4);
        steel.rod(p3(sa(k), r, sy(k)), p3(sa(k), r, sy(k) + 0.95), 0.016, STEEL, 4);
      }
    }
    for (let i = 0; i < T.cols; i++) {
      const y = WaterTank.stairY(colA(i));
      if (y === null || y < 1) continue;
      beam(p3(colA(i), T.colR, y - 0.18), p3(colA(i), T.stairR1, y - 0.18), 0.14, 0.2, STEEL, steel);
      steel.rod(p3(colA(i), T.colR, y - 1.4), p3(colA(i), T.stairR0 + 0.3, y - 0.2), 0.04, STEEL, 4);
    }

    // ---- the compound wall: plaster on brick, a coping, piers; the gate's pillars and its leaf, swung in
    const H = T.half, WH = T.wallH, g0 = T.gateZ - T.gateW / 2, g1 = T.gateZ + T.gateW / 2;
    const runs: [number, number, number, number][] = [[-H, -H, H, -H], [H, -H, H, H], [H, H, -H, H], [-H, H, -H, g1], [-H, g0, -H, -H]];
    for (const [x0, z0, x1, z1] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
      wall.box((x0 + x1) / 2, WH / 2, (z0 + z1) / 2, len + 0.23, WH, 0.23, '#cdbfa6', ry);
      wall.box((x0 + x1) / 2, WH + 0.04, (z0 + z1) / 2, len + 0.3, 0.08, 0.32, '#a39887', ry);
      for (let s = 0; s <= len; s += 3) {
        const k = s / len;
        wall.box(x0 + (x1 - x0) * k, WH / 2, z0 + (z1 - z0) * k, 0.34, WH + 0.05, 0.34, '#c4b59b', ry);
      }
    }
    for (const z of [g0, g1]) wall.box(-H, 1.15, z, 0.45, 2.3, 0.45, '#b9a98e');
    // the leaf: hinged at the south pillar, swung in (its frame and bars)
    const hinge = new THREE.Vector3(-H + 0.2, 0, g1 - 0.25), ang = 0.3, lw = T.gateW - 0.5;   // (shut, it would point -z)
    const d = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
    const gp = (s: number, y: number) => hinge.clone().addScaledVector(d, s).setY(y);
    for (const y of [0.12, 1.0, 1.75]) steel.rod(gp(0, y), gp(lw, y), 0.025, RUST, 4);
    for (let s = 0; s <= lw + 1e-3; s += 0.14) steel.rod(gp(s, 0.12), gp(s, 1.75), 0.012, RUST, 4);

    const conMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide });
    const steelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide });
    const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      this.group.add(o);
      return o;
    };
    mesh(concrete.build(), conMat);
    mesh(steel.build(), steelMat);
    mesh(wall.build(), wallMat);
    // the tank's round wall, painted
    const tw = new THREE.CylinderGeometry(T.wallR, T.wallR, T.roofY - 0.22 - T.slabY, 72, 1, true);
    tw.translate(0, (T.slabY + T.roofY - 0.22) / 2, 0);
    mesh(tw, new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
    // the board by the gate, on the wall's outside face
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.8 }));
    sign.position.set(-H - 0.13, 1.25, g1 + 3.2);         // between the piers
    sign.rotation.y = -Math.PI / 2;
    this.group.add(sign);
  }

  private collide(): void {
    const { cx, cz } = this;
    const P = (a: number, r: number) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r] as [number, number];
    const arc = (a0: number, a1: number, r: number, n: number) => Array.from({ length: n + 1 }, (_, k) => P(a0 + ((a1 - a0) * k) / n, r));
    const loop = (a: [number, number][], b: [number, number][]) => [...a, ...b.reverse()];
    // the tank and the ring of columns under it: nobody in under it, nobody through the wall (the roof is on top of it)
    this.walls.push({ ring: arc(0, TAU, T.wallR, 48).slice(0, 48), h: T.roofY, base: 0, camH: T.roofY, thin: false });
    // the roof's railing, open at the ladder
    this.walls.push({ ring: loop(arc(T.ladderA + 0.1, T.ladderA + TAU - 0.1, T.roofR - 0.03, 60), arc(T.ladderA + 0.1, T.ladderA + TAU - 0.1, T.roofR + 0.03, 60)), h: T.roofY + 1.05, base: T.roofY - 0.5, camH: 0, thin: true });
    // the gallery's railing (up there only: the stair's top passes inside it)
    this.walls.push({ ring: loop(arc(0, TAU, T.galR + 0.01, 72), arc(0, TAU, T.galR + 0.07, 72)), h: T.slabY + 1.05, base: T.slabY - 2.1, camH: 0, thin: true });
    // across the opening's low end
    const e0 = P(A1 + T.open + 0.012, T.wallR - 0.05), e1 = P(A1 + T.open + 0.012, T.galR + 0.05), e2 = P(A1 + T.open + 0.024, T.galR + 0.05), e3 = P(A1 + T.open + 0.024, T.wallR - 0.05);
    this.walls.push({ ring: [e0, e1, e2, e3], h: T.slabY + 1.05, base: T.slabY - 0.5, camH: 0, thin: true });
    // the stair's outer handrail, in lengths that rise with it
    for (let k = 0; k < 14; k++) {
      const a0 = T.a0 - (T.span * k) / 14, a1 = T.a0 - (T.span * (k + 1)) / 14;
      this.walls.push({ ring: loop(arc(a0, a1, T.stairR1 + 0.04, 4), arc(a0, a1, T.stairR1 + 0.1, 4)), h: (T.slabY * (k + 1)) / 14 + 1.0, base: 0, camH: 0, thin: true });
    }
    // the compound wall (the gate's gap on the west)
    const H = T.half, g0 = T.gateZ - T.gateW / 2, g1 = T.gateZ + T.gateW / 2;
    const runs: [number, number, number, number][] = [[-H, -H, H, -H], [H, -H, H, H], [H, H, -H, H], [-H, H, -H, g1], [-H, g0, -H, -H]];
    for (const [x0, z0, x1, z1] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / len * 0.13, nz = (x1 - x0) / len * 0.13;
      this.walls.push({ ring: [[cx + x0 + nx, cz + z0 + nz], [cx + x1 + nx, cz + z1 + nz], [cx + x1 - nx, cz + z1 - nz], [cx + x0 - nx, cz + z0 - nz]], h: T.wallH, base: 0, camH: 0, thin: false });
    }
    // walkable: the stair (a ramp through its treads), the gallery (not over the opening), the roof
    this.floors.push((x, z) => {
      const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz);
      if (r < T.stairR0 - 0.1 || r > T.stairR1 + 0.06) return null;
      return WaterTank.stairY(Math.atan2(dz, dx));
    });
    this.floors.push((x, z) => {
      const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz);
      if (r < T.wallR - 0.05 || r > T.galR) return null;
      return wrap(Math.atan2(dz, dx) - A1) < T.open ? null : T.slabY;
    });
    this.floors.push((x, z) => (Math.hypot(x - cx, z - cz) <= T.roofR ? T.roofY : null));
  }

  /** on the roof, at the ladder's top (where "climb down" is offered) */
  atLadderTop(p: THREE.Vector3): boolean {
    return p.y > T.roofY - 0.4 && Math.hypot(p.x - this.ladder.top.x, p.z - this.ladder.top.z) < 1.2;
  }

  /** on the gallery, at the ladder's foot */
  atLadderFoot(p: THREE.Vector3): boolean {
    return Math.abs(p.y - T.slabY) < 0.4 && Math.hypot(p.x - this.ladder.bottom.x, p.z - this.ladder.bottom.z) < 1.0;
  }
}
