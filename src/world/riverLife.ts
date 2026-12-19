import * as THREE from 'three';
import { Geo, rnd } from './geo';
import { grimeMat } from './grime';
import type { P2 } from './types';

/*
 What lives in and by the Ganga (stage 3): from the water it was one flat sheet between two bare banks. Here:
   stones     boulders on the mud banks, at the water's edge (some standing out of it) and on the bed;
   plants     reed beds along the water's edge and dry scrub up the bank (crossed cards, swaying), water weed standing
              on the bed in the shallows, mats of water hyacinth afloat (some drifting down with the current);
   fish       shoals turning under the surface, a small fish leaping now and then near whoever is in the water;
   birds      egrets standing at the edge, cormorants on the stones, kites wheeling over the river;
   a dolphin  the river's own, rolling out of the deep water every so often.
 Everything is placed from the river's own bed (how deep it is there), by fixed random numbers. Nothing here stops a
 swimmer but the stones that stand out of the water (`walls`).
*/
export interface RiverOpts {
  /** the bed's height at (x, z), and whether it is on the river */
  heightAt(x: number, z: number): number;
  onRiver(x: number, z: number): boolean;
  /** the water's level */
  level: number;
  /** the shore in short pieces: x0, z0, x1, z1 each (ganga.ts) */
  shore: number[];
  /** where nothing of this goes (the ghat's steps, the barrage) */
  keepOff(x: number, z: number): boolean;
  /** which way the current runs (a unit vector) */
  flow: P2;
  /** the stretch that is dressed: the points of a line, and how far from it (m) */
  line: P2[]; reach: number;
}

const SHOALS = 14, PER = 11, FLYERS = 12, MATS = 14;

export class RiverLife {
  readonly group = new THREE.Group();
  readonly walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[] = [];
  private t = 0;
  private sway = { value: 0 };
  private eye = new THREE.Vector3();
  private fish: THREE.InstancedMesh | null = null;
  private shoals: { x: number; y: number; z: number; r: number; w: number; ph: number }[] = [];
  private wings: THREE.InstancedMesh | null = null;
  private bodies: THREE.InstancedMesh | null = null;
  private flocks: { x: number; z: number; r: number; y: number; w: number }[] = [];
  private mats: { m: THREE.Object3D; x: number; z: number; ph: number }[] = [];
  private dolphin: THREE.Group | null = null;
  private dolphinT = 9; private dolphinK = -1;
  private dolphinAt = new THREE.Vector3(); private dolphinH = 0;
  private leaper: THREE.Mesh | null = null;
  private leapT = 4; private leapK = -1;
  private leapAt = new THREE.Vector3(); private leapH = 0;
  private rings: { m: THREE.Mesh; t: number }[] = [];
  private deep: P2[] = [];

  constructor(private o: RiverOpts) {
    this.group.userData.passable = true;      // (the stones that stand in his way have their own walls)
    const near = (x: number, z: number) => distLine(o.line, x, z) < o.reach && !o.keepOff(x, z);
    const L = o.level;
    // ---- the banks: along the shore, inward (the bank slopes to the water about 14 m in, and on down)
    const bank: { x: number; z: number; h: number; d: number; seed: number }[] = [];
    for (let i = 0; i < o.shore.length; i += 4) {
      const ax = o.shore[i], az = o.shore[i + 1], bx = o.shore[i + 2], bz = o.shore[i + 3];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (distLine(o.line, mx, mz) > o.reach + 30) continue;
      const len = Math.hypot(bx - ax, bz - az) || 1;
      let nx = -(bz - az) / len, nz = (bx - ax) / len;
      if (!o.onRiver(mx + nx * 3, mz + nz * 3)) { nx = -nx; nz = -nz; }
      if (!o.onRiver(mx + nx * 3, mz + nz * 3)) continue;
      for (let k = 0; k < 7; k++) {
        const seed = i * 3.1 + k * 17.7, d = 1.5 + rnd(seed) * 19, along = rnd(seed + 1) - 0.5;
        const x = mx + (bx - ax) * along + nx * d, z = mz + (bz - az) * along + nz * d;
        if (!o.onRiver(x, z) || !near(x, z)) continue;
        bank.push({ x, z, h: o.heightAt(x, z), d, seed });
      }
    }
    // ---- out in the stream: the bed
    const bed: { x: number; z: number; h: number; seed: number }[] = [];
    {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of o.line) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
      x0 -= o.reach; z0 -= o.reach; x1 += o.reach; z1 += o.reach;
      const n = Math.round(((x1 - x0) * (z1 - z0)) / 55);
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd(i * 1.37 + 5) * (x1 - x0), z = z0 + rnd(i * 2.11 + 9) * (z1 - z0);
        if (!o.onRiver(x, z) || !near(x, z)) continue;
        const h = o.heightAt(x, z);
        if (h < L - 0.8) bed.push({ x, z, h, seed: i });
      }
    }
    this.deep = bed.filter((b) => b.h < L - 3.5).map((b) => [b.x, b.z] as P2);
    this.stones(bank, bed);
    this.plants(bank, bed);
    this.hyacinth(bank, bed);
    this.makeFish(bed);
    this.birds(bank);
    this.makeDolphin();
    // the camera's place (the fish that leap, the dolphin: near whoever looks)
    const probe = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
    probe.frustumCulled = false;
    probe.onBeforeRender = (_r, _s, cam) => { this.eye.setFromMatrixPosition(cam.matrixWorld); };
    this.group.add(probe);
  }

  /** a stone: a lump with a few flat faces, wider than it is high */
  private static rock(seed: number): THREE.BufferGeometry {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // (the same push for the same corner, whichever face it is on: no cracks)
      const k = 0.72 + 0.5 * rnd(Math.round(v.x * 50) * 1.3 + Math.round(v.y * 50) * 7.1 + Math.round(v.z * 50) * 3.7 + seed * 11.3);
      pos.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  private stones(bank: { x: number; z: number; h: number; d: number; seed: number }[], bed: { x: number; z: number; h: number; seed: number }[]): void {
    const o = this.o, L = o.level, g = new Geo();
    const shapes = [0, 1, 2, 3, 4].map((s) => RiverLife.rock(s));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const tones = ['#8c867a', '#7a7468', '#958d7c', '#6e6a62', '#a09684'];
    const put = (x: number, y: number, z: number, r: number, seed: number) => {
      q.setFromEuler(e.set((rnd(seed + 2) - 0.5) * 0.5, rnd(seed + 3) * 6.28, (rnd(seed + 4) - 0.5) * 0.5));
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r, r * (0.8 + rnd(seed + 5) * 0.5), r * (0.75 + rnd(seed + 6) * 0.5)));
      g.add(shapes[Math.floor(rnd(seed + 7) * shapes.length)], tones[Math.floor(rnd(seed + 8) * tones.length)], m);
    };
    // on the bank and at the water's edge: in runs (a few together), most small
    for (const b of bank) {
      if (rnd(b.seed + 20) > 0.2) continue;
      const big = rnd(b.seed + 21) < 0.16, r = big ? 0.55 + rnd(b.seed + 22) * 0.55 : 0.14 + rnd(b.seed + 22) * 0.3;
      put(b.x, b.h + r * 0.22, b.z, r, b.seed);
      // a big one that stands out of the water: it is in a swimmer's way
      if (big && b.h < L - 0.2 && b.h + r * 0.9 > L - 0.25) {
        const w = r * 0.7;
        this.walls.push({ ring: [[b.x - w, b.z - w], [b.x + w, b.z - w], [b.x + w, b.z + w], [b.x - w, b.z + w]], h: b.h + r * 1.1, base: b.h, camH: 0, thin: false, bullet: false });
      }
      for (let k = 0; k < 3; k++) {
        if (rnd(b.seed + 30 + k) > 0.5) continue;
        const a = rnd(b.seed + 40 + k) * 6.28, dd = r + 0.2 + rnd(b.seed + 50 + k) * 0.7, x = b.x + Math.cos(a) * dd, z = b.z + Math.sin(a) * dd;
        if (!o.onRiver(x, z) || o.keepOff(x, z)) continue;
        const rr = 0.08 + rnd(b.seed + 60 + k) * 0.2;
        put(x, o.heightAt(x, z) + rr * 0.2, z, rr, b.seed + k * 3);
      }
    }
    // on the bed
    for (const b of bed) {
      if (rnd(b.seed * 3.3 + 1) > 0.3) continue;
      const r = rnd(b.seed * 3.3 + 2) < 0.12 ? 0.7 + rnd(b.seed + 3) * 0.8 : 0.18 + rnd(b.seed + 3) * 0.4;
      put(b.x, b.h + r * 0.2, b.z, r, b.seed * 1.9);
    }
    const mesh = new THREE.Mesh(g.build(), grimeMat({ vertexColors: true, roughness: 0.96 }, { dirt: 0.7, streak: 0, crack: 0.5, grain: 0.9, water: L, bump: 1 }));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'river_stones';
    this.group.add(mesh);
  }

  /** reeds, scrub and water weed: clumps of three crossed cards, each its own height and green, swaying from the foot */
  private plants(bank: { x: number; z: number; h: number; d: number; seed: number }[], bed: { x: number; z: number; h: number; seed: number }[]): void {
    const L = this.o.level;
    const pos: number[] = [], uv: number[] = [], col: number[] = [], ph: number[] = [];
    const c = new THREE.Color();
    /** `kind`: the picture's column (0 reeds, 1 scrub, 2 weed) */
    const clump = (x: number, y: number, z: number, w: number, h: number, kind: number, seed: number, tint: string, k: number) => {
      c.set(tint).multiplyScalar(0.8 + rnd(seed + 1) * 0.4);
      const a0 = rnd(seed + 2) * Math.PI;
      for (let i = 0; i < 3; i++) {
        const a = a0 + (i * Math.PI) / 3, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
        const u0 = kind / 3, u1 = (kind + 1) / 3;
        const quad: [number, number, number, number, number][] = [[x - dx, y, z - dz, u0, 0], [x + dx, y, z + dz, u1, 0], [x + dx, y + h, z + dz, u1, 1], [x - dx, y + h, z - dz, u0, 1]];
        for (const j of [0, 1, 2, 0, 2, 3]) {
          const v = quad[j];
          pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); col.push(c.r, c.g, c.b); ph.push(rnd(seed + 3) * 6.28, k);
        }
      }
    };
    for (const b of bank) {
      const patch = rnd(Math.floor(b.x / 9) * 13.7 + Math.floor(b.z / 9) * 5.3);        // beds of them, and bare mud between
      // reeds: at the water's edge, their feet wet
      if (b.h < L + 1.1 && b.h > L - 0.55 && patch > 0.3 && rnd(b.seed + 70) < 0.85) {
        const h = 1.5 + rnd(b.seed + 71) * 1.3;
        clump(b.x, b.h - 0.05, b.z, 0.9 + rnd(b.seed + 72) * 0.7, h, 0, b.seed, rnd(b.seed + 73) < 0.25 ? '#a39a5c' : '#6f8a45', 0.09);
      } else if (b.h >= L + 1.1 && b.h < -0.4 && patch > 0.5 && rnd(b.seed + 74) < 0.4) {
        // up the bank: dry grass and scrub
        clump(b.x, b.h - 0.04, b.z, 0.8 + rnd(b.seed + 75) * 0.6, 0.5 + rnd(b.seed + 76) * 0.6, 1, b.seed, rnd(b.seed + 77) < 0.5 ? '#9a9058' : '#7a8648', 0.04);
      }
    }
    for (const b of bed) {
      // weed standing on the bed where the light reaches it
      if (b.h > L - 4.6 && b.h < L - 1.0 && rnd(b.seed * 2.7 + 4) < 0.5) {
        const top = L - 0.35 - b.h;
        clump(b.x, b.h - 0.05, b.z, 0.7 + rnd(b.seed + 5) * 0.5, Math.min(top, 0.9 + rnd(b.seed + 6) * 1.4), 2, b.seed, '#55703a', 0.16);
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('sway', new THREE.Float32BufferAttribute(ph, 2));
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: plantTexture(), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95 });
    mat.userData.passable = true;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.rT = this.sway;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 sway;\nuniform float rT;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float b = uv.y * uv.y * sway.y; transformed.x += sin(rT * 1.3 + sway.x) * b; transformed.z += cos(rT * 1.05 + sway.x * 1.7) * b; }`);
    };
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'river_plants';
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  /** water hyacinth: mats of round leaves afloat by the banks (still) and a few out in the stream, going down with it */
  private hyacinth(bank: { x: number; z: number; h: number; d: number; seed: number }[], bed: { x: number; z: number; h: number; seed: number }[]): void {
    const L = this.o.level, tex = matTexture();
    const flat = new THREE.MeshStandardMaterial({ map: tex, color: '#a9b09a', alphaTest: 0.35, roughness: 0.75, side: THREE.DoubleSide });
    flat.userData.passable = true;
    const one = (size: number, seed: number): THREE.BufferGeometry => {
      const pos: number[] = [], uv: number[] = [];
      const quad = (p: number[][], u0: number, u1: number) => { for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(p[j][0], p[j][1], p[j][2]); uv.push(j === 0 || j === 3 ? u0 : u1, j < 2 ? 0 : 1); } };
      const s = size / 2;
      // the mat lying on the water (the picture's left half), and a few leaves and a flower spike standing out of it (its right)
      quad([[-s, 0, s], [s, 0, s], [s, 0, -s], [-s, 0, -s]], 0, 0.5);
      for (let i = 0; i < 4; i++) {
        const a = rnd(seed + i) * Math.PI, r = rnd(seed + i + 9) * s * 0.6, cx = Math.cos(a * 2.3) * r, cz = Math.sin(a * 2.3) * r, w = 0.3, h = 0.3 + rnd(seed + i + 4) * 0.16;
        const dx = Math.cos(a) * w, dz = Math.sin(a) * w;
        quad([[cx - dx, 0, cz - dz], [cx + dx, 0, cz + dz], [cx + dx, h, cz + dz], [cx - dx, h, cz - dz]], 0.5, 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    };
    // by the banks: caught in the slack water, in rafts
    const still: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();
    for (const b of bank) {
      if (b.h > L - 0.25 || b.h < L - 2.4) continue;
      if (rnd(Math.floor(b.x / 14) * 3.9 + Math.floor(b.z / 14) * 8.3) < 0.62 || rnd(b.seed + 90) > 0.6) continue;
      still.push(one(1.0 + rnd(b.seed + 91) * 1.5, b.seed).applyMatrix4(m.makeRotationY(rnd(b.seed + 92) * 6.28).setPosition(b.x, L + 0.035, b.z)));
    }
    if (still.length) {
      const sm = new THREE.Mesh(merge(still), flat);
      sm.name = 'river_hyacinth';
      this.group.add(sm);
    }
    // adrift
    const deep = bed.filter((b) => b.h < L - 2.5);
    for (let i = 0; i < MATS && deep.length; i++) {
      const b = deep[Math.floor(rnd(i * 7.7 + 3) * deep.length)];
      const mm = new THREE.Mesh(one(0.9 + rnd(i + 0.5) * 1.3, i * 5), flat);
      mm.rotation.y = rnd(i * 2.2) * 6.28;
      this.group.add(mm);
      this.mats.push({ m: mm, x: b.x, z: b.z, ph: rnd(i * 9.1) * 6.28 });
    }
  }

  private makeFish(bed: { x: number; z: number; h: number; seed: number }[]): void {
    const L = this.o.level, water = bed.filter((b) => b.h < L - 2.2);
    if (!water.length) return;
    // a fish: a flat body pointed both ends, a forked tail; its nose toward +z
    const body = new THREE.SphereGeometry(1, 8, 5).scale(0.16, 0.42, 1);
    const tail = new THREE.BufferGeometry();
    tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.85, 0, 0.42, -1.5, 0, -0.42, -1.5], 3));
    tail.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
    tail.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
    const geo = merge([body.toNonIndexed(), tail]);
    const mat = new THREE.MeshStandardMaterial({ color: '#b9c0b6', roughness: 0.35, metalness: 0.55, side: THREE.DoubleSide });
    this.fish = new THREE.InstancedMesh(geo, mat, SHOALS * PER);
    this.fish.frustumCulled = false;
    this.fish.name = 'river_fish';
    const c = new THREE.Color();
    for (let i = 0; i < SHOALS * PER; i++) this.fish.setColorAt(i, c.set(rnd(i * 3.3) < 0.3 ? '#8f9a86' : '#c2c8be').multiplyScalar(0.8 + rnd(i) * 0.4));
    for (let s = 0; s < SHOALS; s++) {
      const b = water[Math.floor(rnd(s * 5.9 + 1) * water.length)];
      const depth = 0.5 + rnd(s + 2) * Math.min(2.6, L - b.h - 1);
      this.shoals.push({ x: b.x, y: L - depth, z: b.z, r: 1.6 + rnd(s + 3) * 2.4, w: (0.25 + rnd(s + 4) * 0.3) * (rnd(s + 5) < 0.5 ? 1 : -1), ph: rnd(s + 6) * 6.28 });
    }
    this.group.add(this.fish);
    // the one that leaps
    this.leaper = new THREE.Mesh(geo, mat);
    this.leaper.scale.setScalar(0.2);
    this.leaper.visible = false;
    this.group.add(this.leaper);
    // rings on the water where something breaks it
    const ringTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const x = cv.getContext('2d')!;
      const gr = x.createRadialGradient(32, 32, 14, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(240,244,238,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(cv);
    })();
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false }));
      r.visible = false;
      r.renderOrder = 3;
      this.group.add(r);
      this.rings.push({ m: r, t: 9 });
    }
  }

  private ring(x: number, z: number, size: number): void {
    const r = this.rings.reduce((a, b) => (b.t > a.t ? b : a));
    r.t = 0;
    r.m.position.set(x, this.o.level + 0.05, z);
    r.m.userData.size = size;
    r.m.visible = true;
  }

  /** egrets at the water's edge, cormorants on the stones (still), kites over the river (wheeling) */
  private birds(bank: { x: number; z: number; h: number; d: number; seed: number }[]): void {
    const L = this.o.level, g = new Geo();
    const edge = bank.filter((b) => b.h < L + 0.12 && b.h > L - 0.22);
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    let n = 0;
    for (let i = 0; i < edge.length && n < 16; i += Math.max(1, Math.floor(edge.length / 22))) {
      const b = edge[i], ry = rnd(b.seed + 5) * 6.28, s = 0.9 + rnd(b.seed + 6) * 0.25;
      const at = (x: number, y: number, z: number) => V(b.x + (x * Math.cos(ry) + z * Math.sin(ry)) * s, b.h + y * s, b.z + (-x * Math.sin(ry) + z * Math.cos(ry)) * s);
      const black = n % 4 === 3;                       // a cormorant: black, upright, shorter in the leg
      const white = black ? '#1d1f1e' : '#f1f0ea', leg = black ? '#2a2a28' : '#3a3a34', leggy = black ? 0.16 : 0.42;
      for (const lx of [-0.035, 0.035]) g.rod(at(lx, 0, 0), at(lx, leggy, 0.01), 0.008 * s, leg, 4);
      const c = at(0, leggy + 0.1, 0);
      g.sphere(c.x, c.y, c.z, 0.11 * s, white, 0.8, black ? 1.25 : 0.8, 1.45);
      // the neck: an S up from the breast to the head, then the bill
      const neck = black ? [at(0, leggy + 0.2, 0.1), at(0, leggy + 0.36, 0.13), at(0, leggy + 0.47, 0.12)] : [at(0, leggy + 0.16, 0.13), at(0, leggy + 0.3, 0.06), at(0, leggy + 0.44, 0.13)];
      g.rod(c.clone(), neck[0], 0.028 * s, white, 5);
      g.rod(neck[0], neck[1], 0.02 * s, white, 5);
      g.rod(neck[1], neck[2], 0.018 * s, white, 5);
      g.sphere(neck[2].x, neck[2].y, neck[2].z, 0.032 * s, white);
      g.rod(neck[2], at(0, leggy + (black ? 0.47 : 0.42), black ? 0.2 : 0.24), 0.008 * s, black ? '#6b6a55' : '#d8a521', 4);
      n++;
    }
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.castShadow = true;
    m.name = 'river_birds';
    this.group.add(m);
    // over the water: kites, each a body and two wings that beat
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.75, 0, 0.02, 0.7, 0, -0.14, 0, 0, 0.16, 0.7, 0, -0.14, 0, 0, -0.16], 3));
    wing.computeVertexNormals();
    const dark = new THREE.MeshStandardMaterial({ color: '#4a3c2e', roughness: 0.9, side: THREE.DoubleSide });
    this.wings = new THREE.InstancedMesh(wing, dark, FLYERS * 2);
    this.bodies = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4).scale(0.07, 0.06, 0.26), dark, FLYERS);
    this.wings.frustumCulled = this.bodies.frustumCulled = false;
    this.group.add(this.wings, this.bodies);
    const mid = this.deep.length ? this.deep : [[0, 0] as P2];
    for (let f = 0; f < 3; f++) {
      const p = mid[Math.floor(rnd(f * 4.1 + 2) * mid.length)];
      this.flocks.push({ x: p[0], z: p[1], r: 22 + rnd(f + 1) * 26, y: 16 + rnd(f + 2) * 16, w: (0.1 + rnd(f + 3) * 0.08) * (f % 2 ? 1 : -1) });
    }
  }

  private makeDolphin(): void {
    // the Ganga's dolphin: grey-brown, a long thin snout, a low hump of a fin; its nose toward +z
    const g = new Geo(), c = '#6f6a63';
    g.sphere(0, 0, 0, 1, c, 0.22, 0.24, 0.95);
    g.sphere(0, 0.02, 0.8, 1, c, 0.13, 0.14, 0.3);
    g.rod(new THREE.Vector3(0, 0, 0.95), new THREE.Vector3(0, -0.02, 1.5), 0.035, '#77716a', 6);
    g.add(new THREE.ConeGeometry(0.1, 0.16, 5).scale(0.5, 1, 1.6), c, new THREE.Matrix4().makeTranslation(0, 0.27, -0.2));
    for (const sx of [-1, 1]) g.add(new THREE.SphereGeometry(1, 6, 4).scale(0.2, 0.03, 0.1), c, new THREE.Matrix4().makeRotationZ(sx * 0.5).setPosition(sx * 0.26, -0.12, 0.35));
    g.add(new THREE.SphereGeometry(1, 6, 4).scale(0.32, 0.03, 0.14), c, new THREE.Matrix4().makeTranslation(0, 0, -1.02));
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1 }));
    this.dolphin = new THREE.Group();
    this.dolphin.add(m);
    this.dolphin.visible = false;
    this.group.add(this.dolphin);
  }

  update(dt: number): void {
    this.t += dt;
    this.sway.value = this.t;
    const o = this.o, L = o.level, t = this.t, e = this.eye;
    // ---- the mats adrift: down with the current, and back to where they started once well past
    for (const a of this.mats) {
      const run = ((t * 0.55 + a.ph * 40) % 260) - 130;
      a.m.position.set(a.x + o.flow[0] * run, L + 0.035 + Math.sin(t * 1.1 + a.ph) * 0.012, a.z + o.flow[1] * run);
      a.m.visible = o.onRiver(a.m.position.x, a.m.position.z) && !o.keepOff(a.m.position.x, a.m.position.z);
    }
    // ---- the shoals
    if (this.fish) {
      let i = 0;
      for (const s of this.shoals) {
        const far = Math.hypot(s.x - e.x, s.z - e.z) > 70;
        for (let k = 0; k < PER; k++, i++) {
          if (far) { this.fish.setMatrixAt(i, ZERO); continue; }
          const a = s.ph + t * s.w + (k / PER) * 2.2 + Math.sin(t * 0.7 + k) * 0.15, r = s.r * (0.75 + 0.3 * rnd(k * 3.1 + s.ph));
          _p.set(s.x + Math.cos(a) * r, s.y + Math.sin(t * 0.9 + k * 1.7) * 0.25 + (rnd(k + s.ph) - 0.5) * 0.9, s.z + Math.sin(a) * r);
          // along the circle, the tail going from side to side
          _q.setFromEuler(_e.set(0, -a + (s.w > 0 ? 0 : Math.PI) + Math.sin(t * 9 + k) * 0.18, 0));
          this.fish.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(0.14 + 0.1 * rnd(k * 1.3 + s.ph * 2))));
        }
      }
      this.fish.instanceMatrix.needsUpdate = true;
    }
    // ---- a small fish leaps near whoever is by the water
    if (this.leaper) {
      if (this.leapK < 0 && (this.leapT -= dt) <= 0) {
        this.leapT = 3 + Math.random() * 5;
        const a = Math.random() * 6.28, d = 6 + Math.random() * 16, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d;
        if (e.y < L + 12 && o.onRiver(x, z) && !o.keepOff(x, z) && o.heightAt(x, z) < L - 1) {
          this.leapK = 0; this.leapAt.set(x, L, z); this.leapH = Math.random() * 6.28;
          this.ring(x, z, 0.7);
        }
      }
      if (this.leapK >= 0) {
        this.leapK += dt / 0.55;
        const k = this.leapK, f = this.leaper;
        f.visible = k < 1;
        f.position.set(this.leapAt.x + Math.sin(this.leapH) * k * 0.9, L + Math.sin(k * Math.PI) * 0.42, this.leapAt.z + Math.cos(this.leapH) * k * 0.9);
        f.rotation.set(-Math.cos(k * Math.PI) * 1.1, this.leapH, 0, 'YXZ');
        if (k >= 1) { this.leapK = -1; this.ring(f.position.x, f.position.z, 0.9); }
      }
    }
    for (const r of this.rings) {
      if (!r.m.visible) { r.t += dt; continue; }
      r.t += dt;
      const k = r.t / 1.4, size = (r.m.userData.size as number) ?? 1;
      r.m.scale.setScalar(size * (0.4 + k * 2.2));
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - k));
      if (k >= 1) r.m.visible = false;
    }
    // ---- the dolphin: out of the deep water, over, and in again
    if (this.dolphin && this.deep.length) {
      if (this.dolphinK < 0 && (this.dolphinT -= dt) <= 0) {
        this.dolphinT = 14 + Math.random() * 18;
        // somewhere in the deep water he can be seen from: 25 to 80 m off
        for (let tries = 0; tries < 12; tries++) {
          const p = this.deep[Math.floor(Math.random() * this.deep.length)], d = Math.hypot(p[0] - e.x, p[1] - e.z);
          if (d < 25 || d > 80 || o.keepOff(p[0], p[1])) continue;
          this.dolphinK = 0; this.dolphinAt.set(p[0], L, p[1]);
          this.dolphinH = Math.atan2(o.flow[0], o.flow[1]) + Math.PI + (Math.random() - 0.5) * 1.2;       // (against the current, as they swim)
          this.ring(p[0], p[1], 2.2);
          break;
        }
      }
      if (this.dolphinK >= 0) {
        this.dolphinK += dt / 1.7;
        const k = this.dolphinK, d = this.dolphin, run = 3.4;
        d.visible = k < 1;
        d.position.set(this.dolphinAt.x + Math.sin(this.dolphinH) * k * run, L - 0.35 + Math.sin(k * Math.PI) * 0.75, this.dolphinAt.z + Math.cos(this.dolphinH) * k * run);
        d.rotation.set(-Math.cos(k * Math.PI) * 0.75, this.dolphinH, 0, 'YXZ');
        if (k >= 1) { this.dolphinK = -1; this.ring(d.position.x, d.position.z, 2.6); }
      }
    }
    // ---- the kites
    if (this.wings && this.bodies) {
      for (let i = 0; i < FLYERS; i++) {
        const f = this.flocks[i % this.flocks.length], a = t * f.w + i * 1.9, r = f.r * (0.6 + 0.5 * rnd(i * 2.3));
        _p.set(f.x + Math.cos(a) * r, f.y + Math.sin(t * 0.2 + i) * 2 + rnd(i) * 6, f.z + Math.sin(a) * r);
        const h = -a + (f.w > 0 ? 0 : Math.PI), bank = f.w > 0 ? -0.3 : 0.3;
        _q.setFromEuler(_e.set(0, h, bank, 'YXZ'));
        this.bodies.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(1)));
        // they glide, a few slow beats now and then
        const beat = Math.max(0, Math.sin(t * 0.5 + i * 2.1) - 0.55) * 2.2, flap = 0.12 + Math.sin(t * 7 + i) * 0.5 * beat;
        for (const side of [0, 1]) {
          _q2.setFromEuler(_e.set(0, side ? Math.PI : 0, side ? flap : flap, 'YXZ'));
          this.wings.setMatrixAt(i * 2 + side, _m.compose(_p, _q3.copy(_q).multiply(_q2), _s.set(1, 1, side ? -1 : 1)));
        }
      }
      this.wings.instanceMatrix.needsUpdate = true;
      this.bodies.instanceMatrix.needsUpdate = true;
    }
  }
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();

function distLine(pts: P2[], x: number, z: number): number {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
    d = Math.min(d, Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z));
  }
  return d;
}

function merge(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = name === 'uv' ? 2 : 3, arr: number[] = [];
    for (const x of gs) arr.push(...(x.getAttribute(name).array as unknown as number[]));
    g.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
  }
  return g;
}

/** the plants' picture, three across: reeds (long blades, some with a brown head), dry scrub, water weed (soft strands) */
function plantTexture(): THREE.CanvasTexture {
  const W = 384, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const blade = (x0: number, bend: number, h: number, w: number, col: string) => {
    x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(x0, H); x.quadraticCurveTo(x0 + bend * 0.3, H - h * 0.6, x0 + bend, H - h); x.stroke();
  };
  for (let i = 0; i < 46; i++) {
    const x0 = 14 + rnd(i * 1.7) * 100, h = 120 + rnd(i * 2.3) * 128, bend = (rnd(i * 3.1) - 0.5) * 44;
    blade(x0, bend, h, 2 + rnd(i) * 2.5, `hsl(${70 + rnd(i * 5) * 30}, ${30 + rnd(i * 7) * 25}%, ${38 + rnd(i * 9) * 26}%)`);
    if (i % 5 === 0) { x.fillStyle = '#7a5a3a'; x.beginPath(); x.ellipse(Math.max(6, Math.min(122, x0 + bend)), H - h + 9, 3.2, 13, bend * 0.01, 0, 7); x.fill(); }
  }
  for (let i = 0; i < 60; i++) {
    const x0 = 128 + 10 + rnd(i * 1.9 + 3) * 108, h = 70 + rnd(i * 2.9) * 180, bend = (rnd(i * 3.7) - 0.5) * 70;
    blade(Math.max(132, Math.min(252, x0)), bend * 0.5, h, 1.2 + rnd(i) * 1.6, `hsl(${48 + rnd(i * 5) * 34}, ${28 + rnd(i * 7) * 22}%, ${44 + rnd(i * 9) * 26}%)`);
  }
  for (let i = 0; i < 30; i++) {
    const x0 = 256 + 16 + rnd(i * 2.1 + 7) * 96, h = 110 + rnd(i * 3.3) * 140;
    x.strokeStyle = `hsl(${88 + rnd(i * 5) * 30}, 38%, ${30 + rnd(i * 9) * 22}%)`; x.lineWidth = 3 + rnd(i) * 4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(x0, H);
    x.bezierCurveTo(x0 + 12, H - h * 0.3, x0 - 12, H - h * 0.6, x0 + (rnd(i * 4) - 0.5) * 20, H - h);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** water hyacinth's picture: the mat from above (left), and a few leaves on their swollen stalks with a lilac spike (right) */
function matTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 46; i++) {
    const a = rnd(i * 2.9) * 6.28, r = Math.sqrt(rnd(i * 4.1)) * 50, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, s = 7 + rnd(i * 1.3) * 7;
    x.fillStyle = `hsl(${92 + rnd(i * 6) * 26}, ${42 + rnd(i * 8) * 20}%, ${26 + rnd(i * 3) * 20}%)`;
    x.beginPath(); x.ellipse(px, py, s, s * 0.8, a, 0, 7); x.fill();
    x.strokeStyle = 'rgba(210,230,170,0.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * s * 0.8, py + Math.sin(a) * s * 0.8); x.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const px = 148 + i * 22, h = 60 + rnd(i * 3) * 40;
    x.strokeStyle = '#5d8a3a'; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath(); x.moveTo(px, 128); x.quadraticCurveTo(px + 6, 128 - h * 0.5, px + (i % 2 ? 8 : -8), 128 - h); x.stroke();
    x.fillStyle = `hsl(${98 + i * 5}, 48%, ${32 + i * 3}%)`;
    x.beginPath(); x.ellipse(px + (i % 2 ? 8 : -8), 128 - h - 6, 13, 10, 0.3, 0, 7); x.fill();
  }
  // the flower: a spike of lilac
  for (let k = 0; k < 9; k++) { x.fillStyle = k % 2 ? '#b9a0e0' : '#9f84d2'; x.beginPath(); x.ellipse(200 + (k % 3 - 1) * 6, 22 + k * 6, 6, 5, 0, 0, 7); x.fill(); }
  x.strokeStyle = '#5d8a3a'; x.lineWidth = 3; x.beginPath(); x.moveTo(200, 128); x.lineTo(200, 70); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
