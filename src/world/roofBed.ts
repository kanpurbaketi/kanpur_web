import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeActors, type Actor } from './actors';
import { TANK, type WaterTank } from './waterTank';

/*
 Stage 2's opening (plans/11-stage2-lallan.md, beat 1): the morning after, on the water tank's roof.
   a durrie, a thin gadda on it, one printed blanket over the two of them (Lallan's legs only; the woman to her shoulders),
   the bottles (two desi tharra, a beer on its side), a steel glass, a torn namkeen packet, his phone by his head, his
   shirt thrown over the railing
   the woman: asleep on her side, half over on her front, facing away from him; only her hair, the back of her head
   and her shoulder are above the blanket, her face never seen. For now the college girl's body (models/college_girl_rig.glb) laid on its
   side; her own model replaces it when it comes
 Everything is in the bed's own frame: x across it (toward her side), z along it (toward their heads), y up from the roof.
 `at(u, w)` gives the world point `u` along and `w` across. The blanket has two shapes: over them both, and (once he has
 sat up) pushed over to her side.
*/

/** the gadda: across, along, thick */
const GW = 1.45, GL = 1.95, GT = 0.09;
/** where the gadda's middle is along the bed's line (the bed's origin is where Lallan's hips lie) */
const G0 = -0.05;
/** across: Lallan's hips, the woman's body's line */
export const BED_LALLAN_W = -0.33, BED_HER_W = 0.33;
/** her feet along the bed; how tall her body is */
const HER_FEET = -0.78, HER_H = 1.58;

export class RoofBed {
  readonly group = new THREE.Group();
  /** the bed's middle line, the roof's top, the gadda's top (world y) */
  readonly top: number;
  readonly phone: THREE.Group;
  readonly shirt: THREE.Mesh;
  /** where he stands to take his shirt off the railing (world), facing it */
  readonly shirtSpot: THREE.Vector3;
  /** the same in the bed's frame: [along, across] */
  readonly shirtUW: [number, number];
  readonly shirtFace: number;
  /** which way Lallan faces lying down (his feet that way; his head the other) */
  readonly lallanFace: number;
  woman: Actor | null = null;
  private blanket: THREE.Mesh;
  private screen: THREE.MeshStandardMaterial;
  private screenTex: THREE.CanvasTexture;
  private ringT = -1;
  private phoneRest = new THREE.Vector3();
  private readonly U: THREE.Vector3;
  private readonly W: THREE.Vector3;
  private readonly O: THREE.Vector3;

  /** on `tank`'s roof, at angle `a` round it (radians), `r` from its middle */
  constructor(tank: WaterTank, a: number, r: number) {
    const roof = TANK.roofY;
    this.top = roof + GT;
    this.O = new THREE.Vector3(tank.cx + Math.cos(a) * r, roof, tank.cz + Math.sin(a) * r);
    this.U = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));       // along: round the roof
    this.W = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));        // across: out toward the railing
    this.group.position.copy(this.O);
    this.group.rotation.y = -a;                                      // its x is W, its z is U
    this.lallanFace = Math.atan2(this.U.x, this.U.z);                 // facing -U: lying, his head toward +U

    // ---- the durrie and the gadda
    const durrie = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.6).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: durrieTexture(), roughness: 1 }));
    durrie.position.set(-0.1, 0.006, G0 - 0.1);
    durrie.receiveShadow = true;
    const gadda = new THREE.Mesh(new RoundedBoxGeometry(GW, GT, GL, 3, 0.035),
      new THREE.MeshStandardMaterial({ map: gaddaTexture(), roughness: 0.95 }));
    gadda.position.set(0, GT / 2 + 0.006, G0);
    gadda.castShadow = gadda.receiveShadow = true;
    this.group.add(durrie, gadda);

    // ---- the blanket, over them both
    this.blanket = new THREE.Mesh(blanketGeometry(false), new THREE.MeshStandardMaterial({ map: blanketTexture(), roughness: 0.92, side: THREE.DoubleSide }));
    this.blanket.castShadow = this.blanket.receiveShadow = true;
    this.group.add(this.blanket);

    // ---- what is left of the night
    const add = (o: THREE.Object3D, w: number, u: number, ry = 0, lying = false) => {
      o.position.set(w, 0.006, u);
      o.rotation.y = ry;
      if (lying) { o.rotation.z = Math.PI / 2; o.position.y += 0.035; }
      o.traverse((m) => { m.castShadow = true; });
      this.group.add(o);
    };
    add(bottle('tharra', 1), -0.98, -0.55, 0.4);
    add(bottle('tharra', 0), 1.0, -1.25, 1.2, true);
    add(bottle('beer', 0), -1.05, -0.05, 2.2, true);
    add(steelGlass(), -0.92, 0.38);
    add(namkeen(), -0.86, 0.72, 0.5);
    add(steelGlass(), 0.95, 0.9, 0, true);

    // ---- his phone, by his head
    const ph = phoneMesh();
    this.phone = ph.group;
    this.screen = ph.screen;
    this.screenTex = ph.tex;
    this.phone.position.set(-0.58, this.top - roof + 0.005, 0.8);
    this.phone.rotation.y = PHONE_RY;
    this.phoneRest.copy(this.phone.position);
    this.group.add(this.phone);

    // ---- his shirt over the railing, out past her side and a little toward their feet
    const sa = -0.2, rr = TANK.roofR - 0.05;
    const sw = rr * Math.cos(sa) - r, su = rr * Math.sin(sa);
    this.shirt = shirtOnRail();
    this.shirt.position.set(sw, 1.0, su);
    this.shirt.rotation.y = -sa;                                     // along the railing there
    this.group.add(this.shirt);
    this.shirtUW = [su + 0.05, sw - 0.6];
    this.shirtSpot = this.at(this.shirtUW[0], this.shirtUW[1], roof);
    this.shirtFace = Math.atan2(-this.W.x, -this.W.z);              // facing out, at the railing
  }

  /** the world point `u` along the bed and `w` across it, at height y (the roof's, if not given) */
  at(u: number, w: number, y = TANK.roofY): THREE.Vector3 {
    return this.O.clone().addScaledVector(this.U, u).addScaledVector(this.W, w).setY(y);
  }

  /** the woman, laid down (the girl's body for now): asleep on her right side, her back to Lallan */
  async addWoman(parent: THREE.Object3D): Promise<void> {
    const [a] = await makeActors('girl', 1);
    a.play('idle', 0, 0);                    // still: asleep
    // her up (the body's +y) along the bed toward the heads, her front (-z) out, away from him, and rolled 70 degrees on
    // toward face down (her face in the gadda, hidden from above as from his side): her right side under her
    const up = this.U.clone(), front = this.W.clone().multiplyScalar(Math.cos(1.22)).addScaledVector(new THREE.Vector3(0, -1, 0), Math.sin(1.22));
    const right = new THREE.Vector3().crossVectors(front, up);
    const m = new THREE.Matrix4().makeBasis(right, up, front.clone().negate());
    a.root.quaternion.setFromRotationMatrix(m);
    // her feet at HER_FEET along; her body's middle line 0.12 m over the gadda (nearly on her front: half her depth)
    a.root.position.copy(this.at(HER_FEET, BED_HER_W, this.top + 0.12));
    a.root.traverse((o) => { o.castShadow = true; });
    parent.add(a.root);
    this.woman = a;
  }

  /** he sits up: the blanket slides off his legs, pushed over to her side */
  blanketOff(): void {
    this.blanket.geometry.dispose();
    this.blanket.geometry = blanketGeometry(true);
  }

  /** the phone ringing (its screen lit, it buzzing on the gadda), in a call (lit, still), or dark */
  phoneState(s: 'ringing' | 'call' | 'off'): void {
    this.ringT = s === 'ringing' ? 0 : -1;
    drawScreen(this.screenTex, s);
    this.screen.emissiveIntensity = s === 'off' ? 0 : 1;
    if (s !== 'ringing' && this.phone.parent === this.group) this.phone.position.copy(this.phoneRest);
  }

  update(dt: number): void {
    if (this.woman) this.woman.update(dt);
    if (this.ringT >= 0 && this.phone.parent === this.group) {
      // the buzz: a second on, half a second off; it creeps on the cloth
      this.ringT += dt;
      const on = this.ringT % 1.5 < 1;
      this.phone.position.copy(this.phoneRest);
      if (on) this.phone.position.x += Math.sin(this.ringT * 190) * 0.0015;
      this.phone.rotation.y = PHONE_RY + (on ? Math.sin(this.ringT * 160) * 0.01 : 0);
    }
  }
}

// ---------------------------------------------------------------- the blanket

/**
 The blanket as cloth lying over them: a sheet whose height over the gadda is the tallest of the bodies under it, each a
 soft rise (his legs and feet; her side, hip and shoulder), off the gadda's edges it falls to the roof. `off`: pushed over
 to her side (he has sat up): his side bare, a roll of it along the middle.
*/
function blanketGeometry(off: boolean): THREE.BufferGeometry {
  const NU = 64, NW = 46;
  const w0 = off ? -0.1 : -0.88, w1 = 0.9;
  const footU = G0 - GL / 2 - 0.16;
  // its top edge: at his hips on his side, at her shoulders on hers
  const herShoulder = HER_FEET + HER_H - 0.27;
  const edge = (w: number) => {
    const k = THREE.MathUtils.smoothstep(w, -0.25, 0.35);
    return THREE.MathUtils.lerp(off ? herShoulder - 0.25 : 0.05, herShoulder, off ? Math.max(k, 0.6) : k);
  };
  const g2 = (d: number, s: number) => Math.exp(-(d * d) / (s * s));
  const height = (u: number, w: number): number => {
    // over the gadda or off its edge, falling to the roof
    const out = Math.max(Math.abs(w) - GW / 2, (G0 - GL / 2) - u, 0);
    const base = 0.006 + GT * (1 - THREE.MathUtils.smoothstep(out, 0, 0.13)) + 0.004;
    let h = 0;
    if (!off) {
      // his legs: from his hips to his ankles, a little apart; his feet (toes up) higher
      for (const side of [-1, 1]) {
        // each leg from his hip (10 cm out) to his foot (19 cm out)
        const along = THREE.MathUtils.clamp((0.05 - u) / 0.85, 0, 1);
        const lw = BED_LALLAN_W + side * THREE.MathUtils.lerp(0.1, 0.19, along);
        const r = THREE.MathUtils.lerp(0.35, 0.25, along);        // (his clip keeps his legs as high as his hips)
        if (u < 0.15 && u > -0.95) h = Math.max(h, r * g2(w - lw, 0.12 + r * 0.4));
        h = Math.max(h, 0.4 * g2(w - BED_LALLAN_W - side * 0.19, 0.11) * g2(u + 0.86, 0.14));     // his feet, toes up
      }
    } else {
      // the part pushed off him: a soft roll along the middle
      h = Math.max(h, 0.1 * g2(w + 0.02, 0.09) * THREE.MathUtils.smoothstep(u, footU, footU + 0.4));
    }
    // her: on her side, the outline of her (ankles, knees, hip, waist, shoulder) along her length; the cloth's fall
    // across it wider than she is
    const s = u - HER_FEET;
    const prof = s < 0 ? 0.08 * g2(s, 0.1)
      : s < 0.45 ? THREE.MathUtils.lerp(0.12, 0.2, s / 0.45)
      : s < 0.82 ? THREE.MathUtils.lerp(0.2, 0.34, THREE.MathUtils.smoothstep(s, 0.45, 0.82))
      : s < 1.02 ? THREE.MathUtils.lerp(0.34, 0.27, (s - 0.82) / 0.2)
      : THREE.MathUtils.lerp(0.27, 0.37, THREE.MathUtils.smoothstep(s, 1.02, 1.25));
    // over her the cloth lies flat across the top of her (a flat-topped rise as wide as she is), then falls away
    const dw = (w - BED_HER_W) / 0.26, her = prof + 0.08;
    h = Math.max(h, her * Math.exp(-dw * dw * dw * dw), her * g2(w - BED_HER_W, 0.38));
    // creases
    h += 0.006 * Math.sin(u * 23 + w * 7) * Math.sin(w * 17 - u * 3) + 0.004 * Math.sin(u * 51 + w * 33);
    return base + Math.max(0, h);
  };
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j < NW; j++) {
    const w = THREE.MathUtils.lerp(w0, w1, j / (NW - 1));
    const uTop = edge(w);
    for (let i = 0; i < NU; i++) {
      const u = THREE.MathUtils.lerp(footU, uTop, i / (NU - 1));
      // its hem rolled a little at the top edge
      const hem = i === NU - 1 ? 0.012 : i === NU - 2 ? 0.008 : 0;
      pos.push(w, height(u, w) + hem, u);
      uv.push((w - w0) / 1.8, (u - footU) / 2.1);
    }
  }
  for (let j = 0; j < NW - 1; j++) for (let i = 0; i < NU - 1; i++) {
    const a = j * NU + i, b = a + 1, c = a + NU, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- textures (painted here)

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function tex(c: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
/** fine noise over everything: weave, dirt */
function grain(x: CanvasRenderingContext2D, w: number, h: number, a: number): void {
  const im = x.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * a;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  x.putImageData(im, 0, 0);
}

/** a cotton durrie: bands of blue, red and cream, frayed */
function durrieTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 512);
  const bands = ['#2f3e66', '#b5402e', '#e4d8bd', '#2f3e66', '#c99a3a', '#e4d8bd'];
  for (let y = 0, k = 0; y < 512; k++) { const h = 18 + (k % 3) * 14; x.fillStyle = bands[k % bands.length]; x.fillRect(0, y, 256, h); y += h; }
  grain(x, 256, 512, 26);
  // dust from the roof
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(150,130,100,${0.05 + Math.random() * 0.08})`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 512, 6 + Math.random() * 24, 0, 7); x.fill(); }
  return tex(c);
}

/** the gadda's ticking: off-white with thin blue and red stripes, old stains */
function gaddaTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  x.fillStyle = '#d9d2c2'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) { x.fillStyle = '#4a5c8c'; x.fillRect(i, 0, 3, 256); x.fillStyle = '#a3483c'; x.fillRect(i + 7, 0, 1.5, 256); }
  for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(140,110,60,${0.06 + Math.random() * 0.1})`; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 30, 8 + Math.random() * 20, Math.random() * 3, 0, 7); x.fill(); }
  grain(x, 256, 256, 18);
  return tex(c, 2);
}

/** a printed cotton blanket: maroon, rows of mustard and green block-print flowers, a border */
function blanketTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#7a2230'; x.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
    const cx = k * 64 + (r % 2) * 32 + 16, cy = r * 64 + 32;
    x.fillStyle = '#d6a43c';
    for (let p = 0; p < 6; p++) { x.beginPath(); x.ellipse(cx + Math.cos(p) * 8, cy + Math.sin(p) * 8, 7, 3.5, p, 0, 7); x.fill(); }
    x.fillStyle = '#2e5e4a'; x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill();
    x.fillStyle = 'rgba(230,200,150,0.5)'; x.fillRect(cx + 22, cy - 1, 10, 2);
  }
  // the border
  x.fillStyle = '#2b1f3a'; x.fillRect(0, 0, 512, 18); x.fillRect(0, 0, 18, 512);
  x.fillStyle = '#d6a43c'; x.fillRect(0, 18, 512, 4); x.fillRect(18, 0, 4, 512);
  grain(x, 512, 512, 22);
  return tex(c);
}

// ---------------------------------------------------------------- the things on the roof

/** a bottle standing on its origin: desi tharra (a flat clear quarter, `full` 0..1 of it left) or a brown beer */
function bottle(kind: 'tharra' | 'beer', full: number): THREE.Group {
  const g = new THREE.Group();
  const prof: [number, number][] = kind === 'beer'
    ? [[0, 0], [0.031, 0], [0.033, 0.01], [0.033, 0.15], [0.026, 0.18], [0.013, 0.2], [0.012, 0.24], [0.014, 0.25], [0, 0.25]]
    : [[0, 0], [0.034, 0], [0.036, 0.01], [0.036, 0.11], [0.03, 0.13], [0.012, 0.145], [0.011, 0.175], [0, 0.175]];
  const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 18);
  const glass = new THREE.Mesh(lathe, new THREE.MeshStandardMaterial({
    color: kind === 'beer' ? '#5a2e0e' : '#cfe0d8', roughness: 0.08, metalness: 0.1, transparent: true, opacity: kind === 'beer' ? 0.85 : 0.4, depthWrite: false,
  }));
  if (kind === 'tharra') glass.scale.z = 0.55;                    // the flat quarter
  g.add(glass);
  if (full > 0 && kind === 'tharra') {
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.1 * full, 14).translate(0, 0.05 * full + 0.004, 0),
      new THREE.MeshStandardMaterial({ color: '#e8e4c8', roughness: 0.1, transparent: true, opacity: 0.5 }));
    liq.scale.z = 0.55;
    g.add(liq);
  }
  // the label and the cap
  const [c, x] = canvas(128, 64);
  x.fillStyle = kind === 'beer' ? '#c9a238' : '#f2efe4'; x.fillRect(0, 0, 128, 64);
  x.fillStyle = kind === 'beer' ? '#7a1c12' : '#b0262a';
  x.font = 'bold 20px sans-serif'; x.textAlign = 'center';
  x.fillText(kind === 'beer' ? 'KANPUR' : 'गंगा देसी', 64, 28);
  x.font = '13px sans-serif'; x.fillText(kind === 'beer' ? 'STRONG 8%' : 'मसालेदार', 64, 50);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(kind === 'beer' ? 0.0335 : 0.0365, kind === 'beer' ? 0.0335 : 0.0365, 0.06, 18, 1, true, -1.2, 2.4).translate(0, kind === 'beer' ? 0.08 : 0.06, 0),
    new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.8 }));
  if (kind === 'tharra') label.scale.z = 0.56;
  g.add(label);
  const top = kind === 'beer' ? 0.25 : 0.175;
  if (full > 0) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.014, 12).translate(0, top + 0.004, 0),
      new THREE.MeshStandardMaterial({ color: '#c8a646', metalness: 0.8, roughness: 0.35 }));
    g.add(cap);
  }
  return g;
}

/** a steel tumbler */
function steelGlass(): THREE.Group {
  const prof = [[0, 0], [0.029, 0], [0.031, 0.004], [0.036, 0.11], [0.0365, 0.112], [0.034, 0.112], [0.029, 0.006], [0, 0.006]];
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 22),
    new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.28, side: THREE.DoubleSide }));
  const g = new THREE.Group();
  g.add(m);
  return g;
}

/** a torn-open namkeen packet, puffed, lying flat */
function namkeen(): THREE.Group {
  const geo = new THREE.BoxGeometry(0.13, 0.03, 0.2, 8, 2, 10);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i) / 0.065, nz = p.getZ(i) / 0.1;
    const puff = (1 - nx * nx) * (1 - nz * nz * 0.8);
    p.setY(i, p.getY(i) * Math.max(0.15, puff) + 0.015 * Math.max(0.15, puff));
  }
  geo.computeVertexNormals();
  const [c, x] = canvas(128, 192);
  const gr = x.createLinearGradient(0, 0, 0, 192);
  gr.addColorStop(0, '#f4c21f'); gr.addColorStop(1, '#e0781a');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 192);
  x.fillStyle = '#b31d1d'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center';
  x.fillText('भुजिया', 64, 90);
  x.fillStyle = '#1b4d1b'; x.font = 'bold 13px sans-serif'; x.fillText('KANPURIYA', 64, 115);
  x.fillStyle = '#7a4a1a'; for (let i = 0; i < 30; i++) x.fillRect(30 + Math.random() * 70, 130 + Math.random() * 40, 4, 1.5);
  x.fillStyle = '#e8e2d0'; x.fillRect(0, 0, 128, 12);                 // the torn top
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.35, metalness: 0.3 }));
  // crumbs spilt
  const g = new THREE.Group();
  g.add(m);
  const crumb = new THREE.MeshStandardMaterial({ color: '#b5782c', roughness: 0.9 });
  for (let i = 0; i < 14; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.004), crumb);
    b.position.set(-0.05 + Math.random() * 0.12, 0.002, 0.1 + Math.random() * 0.1);
    b.rotation.y = Math.random() * 3;
    g.add(b);
  }
  return g;
}

/** the phone's turn on the gadda: its top toward his feet, so the screen reads the right way up in the shot from there */
const PHONE_RY = 0.5 + Math.PI;

/** a cheap smartphone, lying on its back: 7.2 x 15 cm; its screen a canvas (dark, ringing "Unknown", in a call) */
function phoneMesh(): { group: THREE.Group; screen: THREE.MeshStandardMaterial; tex: THREE.CanvasTexture } {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.009, 0.15, 2, 0.004), new THREE.MeshStandardMaterial({ color: '#1c1d22', roughness: 0.4, metalness: 0.4 }));
  body.position.y = 0.0045;
  const [c] = canvas(128, 256);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const screen = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, roughness: 0.15, metalness: 0.2 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142).rotateX(-Math.PI / 2), screen);
  glass.position.y = 0.0092;
  g.add(body, glass);
  drawScreen(t, 'off');
  return { group: g, screen, tex: t };
}

function drawScreen(t: THREE.CanvasTexture, s: 'ringing' | 'call' | 'off'): void {
  const c = t.image as HTMLCanvasElement, x = c.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256);
  if (s !== 'off') {
    const gr = x.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#1d3557'); gr.addColorStop(1, '#0b1320');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 256);
    x.fillStyle = '#9fb3c8'; x.beginPath(); x.arc(64, 70, 22, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 16px sans-serif';
    x.fillText('Unknown', 64, 122);
    x.font = '11px sans-serif'; x.fillStyle = '#c8d2dc';
    x.fillText(s === 'ringing' ? 'Incoming call' : '00:12', 64, 140);
    if (s === 'ringing') {
      x.fillStyle = '#d33'; x.beginPath(); x.arc(34, 210, 15, 0, 7); x.fill();
      x.fillStyle = '#2b2'; x.beginPath(); x.arc(94, 210, 15, 0, 7); x.fill();
    } else { x.fillStyle = '#d33'; x.beginPath(); x.arc(64, 210, 15, 0, 7); x.fill(); }
  }
  t.needsUpdate = true;
}

/** his shirt thrown over the railing's top pipe: half hanging each side, a sleeve longer on the outside */
function shirtOnRail(): THREE.Mesh {
  const NX = 14, NV = 30, wide = 0.5;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j < NV; j++) {
    const v = j / (NV - 1) * 2 - 1;                // -1 inside .. +1 outside
    for (let i = 0; i < NX; i++) {
      const s = i / (NX - 1) - 0.5;
      const len = v < 0 ? 0.42 : 0.5 + (s > 0.3 ? 0.12 : 0);
      const d = Math.abs(v) * len;                 // down the cloth from the pipe
      const over = Math.min(d, 0.03);
      const across = (v < 0 ? -1 : 1) * (0.028 * Math.sin((over / 0.03) * Math.PI / 2) + Math.max(0, d - 0.03) * 0.08);
      const y = 0.028 * Math.cos((over / 0.03) * Math.PI / 2) - Math.max(0, d - 0.03);
      pos.push(across + 0.01 * Math.sin(s * 19 + v * 4), y, s * wide * (1 - 0.15 * Math.abs(v)) + 0.01 * Math.sin(v * 9));
      uv.push(i / (NX - 1), j / (NV - 1));
    }
  }
  for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the shirt's chambray blue, a fine check, a seam
  const [c, x] = canvas(128, 256);
  x.fillStyle = '#4d6382'; x.fillRect(0, 0, 128, 256);
  x.strokeStyle = 'rgba(30,40,60,0.25)';
  for (let i = 0; i < 128; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); }
  for (let i = 0; i < 256; i += 8) { x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
  x.fillStyle = 'rgba(230,230,230,0.6)'; for (let i = 20; i < 256; i += 40) { x.beginPath(); x.arc(64, i, 3, 0, 7); x.fill(); }
  grain(x, 128, 256, 20);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.9, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}
