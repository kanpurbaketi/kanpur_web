import * as THREE from 'three';
import { Geo } from './geo';
import { gltfLoader } from './gltf';
import type { MapData, P2 } from './types';

/*
 Thana Kohna, on Kohna Avenue (Purana Kanpur): where Srinivas brings the boy (stage 3, mission 2's end; plans/14). From
 the user's Street View (assets/reference/kohna_thana):
   - a cream-yellow compound wall along the road, stained, posters on it (Dial 112, women's safety, a mission poster);
   - the gate in it: a paved path in, two black posts (red-and-white bands low down) carrying the board across the top:
     red, cream and blue, "थाना कोहना" big, "पुलिस कमिश्नरेट कानपुर नगर" under it, two phone numbers (made up here);
   - inside: a tin-roofed shed by the gate (rusty corrugated sheets), the thana itself a long single-storey yellow
     building with barred windows and a verandah; big neem trees over the wall;
   - outside along the wall: the police Bolero (white, the red and blue stripe, the light bar), a navy one with a soft
     top, motorbikes parked nose-in.
 Local frame: u along the road, v from the road's middle toward the thana; (0, 0) on the road in front of the gate.
*/
const ROAD_HALF = 2.75;
const WALL_V = 7.2, WALL_H = 2.0, GATE_HALF = 2.3;
const U0 = -22, U1 = 15, BACK_V = 40;
const YELLOW = '#e4d08e', YELLOW_DARK = '#cdb878', COPING = '#d9c58a';

export class KohnaThana {
  readonly group = new THREE.Group();
  readonly walls: { ring: P2[]; h: number; base: number; camH: number; thin: boolean; bullet?: boolean }[] = [];
  readonly a: P2; readonly n: P2; readonly o: P2;
  private ry: number;

  /** the story's places, in world (x, z): where the scooter stops (and its heading), the gate, the desk on the verandah
   * (the constable's chair behind it, the visitor's place in front of it, each [x, z, facing]) */
  readonly spots: { stop: [number, number, number]; gate: P2; inside: P2; desk: P2; constable: [number, number, number]; visitor: [number, number, number] };

  /** from the map: the landmark kohna_thana and the road nearest it */
  static fromMap(map: MapData): KohnaThana | null {
    const L = map.landmarks.kohna_thana;
    if (!L) return null;
    let best: { d: number; px: number; pz: number; dx: number; dz: number } | null = null;
    for (const r of map.roads) for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      const k = Math.max(0, Math.min(1, ((L[0] - ax) * dx + (L[1] - az) * dz) / l2));
      const px = ax + dx * k, pz = az + dz * k, d = Math.hypot(px - L[0], pz - L[1]);
      if (!best || d < best.d) best = { d, px, pz, dx, dz };
    }
    if (!best || best.d > 40) return null;
    const l = Math.hypot(best.dx, best.dz);
    const a: P2 = [best.dx / l, best.dz / l];
    let n: P2 = [-a[1], a[0]];
    if ((L[0] - best.px) * n[0] + (L[1] - best.pz) * n[1] < 0) n = [-n[0], -n[1]];
    return new KohnaThana([best.px, best.pz], a, n);
  }

  constructor(o: P2, a: P2, n: P2) {
    this.o = o; this.a = a; this.n = n;
    this.ry = Math.atan2(-a[1], a[0]);
    const P = (u: number, v: number): P2 => this.at(u, v);
    this.spots = {
      stop: [...P(-1.5, 1.4), this.face(1, 0)] as [number, number, number],
      gate: P(0, WALL_V), inside: P(0, WALL_V + 6),
      desk: P(-4, 22.2),
      constable: [...P(-4, 22.9), this.face(0, -1)] as [number, number, number],
      visitor: [...P(-4, 21.2), this.face(0, 1)] as [number, number, number],
    };
    this.build();
  }

  at(u: number, v: number): P2 { return [this.o[0] + this.a[0] * u + this.n[0] * v, this.o[1] + this.a[1] * u + this.n[1] * v]; }
  local(x: number, z: number): P2 {
    const rx = x - this.o[0], rz = z - this.o[1];
    return [rx * this.a[0] + rz * this.a[1], rx * this.n[0] + rz * this.n[1]];
  }
  /** a facing (rotation.y) along frame direction (du, dv) */
  face(du: number, dv: number): number {
    const x = this.a[0] * du + this.n[0] * dv, z = this.a[1] * du + this.n[1] * dv;
    return Math.atan2(x, z);
  }
  /** the compound and the strip in front of it (the city keeps its houses and trees off) */
  grounds(x: number, z: number): boolean {
    const [u, v] = this.local(x, z);
    return u > U0 - 3 && u < U1 + 3 && v > ROAD_HALF && v < BACK_V + 3;
  }

  private box(g: Geo, u: number, v: number, y0: number, y1: number, lu: number, lv: number, c: string): void {
    const [x, z] = this.at(u, v);
    g.box(x, (y0 + y1) / 2, z, lu, y1 - y0, lv, c, this.ry);
  }
  private ring(u0: number, u1: number, v0: number, v1: number): P2[] { return [this.at(u0, v0), this.at(u1, v0), this.at(u1, v1), this.at(u0, v1)]; }
  /** a flat picture on a wall face (facing the road: -v), its middle at (u, v, y) */
  private plate(tex: THREE.Texture, u: number, v: number, y: number, w: number, h: number, facing = this.face(0, -1)): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    const [x, z] = this.at(u, v);
    m.position.set(x, y, z);
    m.rotation.y = facing;
    this.group.add(m);
    return m;
  }

  private build(): void {
    const g = new Geo(), dark = new Geo(), tin = new Geo();
    // ---- the ground: the strip in front (interlocking tiles, worn), the path in, the compound's yard (packed earth)
    this.box(g, (U0 + U1) / 2, (ROAD_HALF + WALL_V) / 2, 0, 0.05, U1 - U0 + 6, WALL_V - ROAD_HALF, '#9d978a');
    this.box(g, 0, WALL_V + 5, 0, 0.05, 2 * GATE_HALF, 10, '#a39d90');
    this.box(g, (U0 + U1) / 2, (WALL_V + BACK_V) / 2, 0, 0.03, U1 - U0, BACK_V - WALL_V, '#8f8370');
    // ---- the compound wall: the front (the gate in it), the sides, the back; a coping on top, stains low down
    const wallRun = (u0: number, u1: number, v0: number, v1: number) => {
      const lu = Math.abs(u1 - u0) || 0.3, lv = Math.abs(v1 - v0) || 0.3, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
      this.box(g, cu, cv, 0, WALL_H, lu, lv, YELLOW);
      this.box(g, cu, cv, WALL_H, WALL_H + 0.1, lu + 0.08, lv + 0.08, COPING);
      this.box(g, cu, cv, 0, 0.45, lu + 0.02, lv + 0.02, YELLOW_DARK);           // the damp and dirt along the foot
      this.walls.push({ ring: this.ring(cu - lu / 2, cu + lu / 2, cv - lv / 2, cv + lv / 2), h: WALL_H + 0.1, base: 0, camH: WALL_H, thin: true });
    };
    wallRun(U0, -GATE_HALF, WALL_V, WALL_V);
    wallRun(GATE_HALF, U1, WALL_V, WALL_V);
    wallRun(U0, U0, WALL_V, BACK_V);
    wallRun(U1, U1, WALL_V, BACK_V);
    wallRun(U0, U1, BACK_V, BACK_V);
    // piers either side of the gate, a little higher
    for (const u of [-GATE_HALF - 0.25, GATE_HALF + 0.25]) {
      this.box(g, u, WALL_V, 0, WALL_H + 0.35, 0.5, 0.5, YELLOW);
      this.box(g, u, WALL_V, WALL_H + 0.35, WALL_H + 0.45, 0.58, 0.58, COPING);
    }
    // ---- the gate's posts and the board across them
    for (const u of [-GATE_HALF + 0.15, GATE_HALF - 0.15]) {
      const [x, z] = this.at(u, WALL_V - 0.35);
      dark.cyl(x, 0, z, 0.07, 4.6, '#1f2224', 8);
      for (let k = 0; k < 4; k++) dark.cyl(x, 0.2 + k * 0.32, z, 0.075, 0.16, k % 2 ? '#f2efe8' : '#b8302a', 8);
    }
    this.plate(signTexture(), 0, WALL_V - 0.42, 4.05, 6.4, 1.75);
    this.box(dark, 0, WALL_V - 0.36, 3.15, 4.95, 6.5, 0.06, '#2a2d30');           // its frame, behind
    // posters on the wall's road side (left of the gate and right of it)
    const posters: [number, number, number, number, THREE.Texture][] = [
      [-6.5, 1.15, 3.4, 1.4, posterTexture('112')], [-3.6, 1.2, 0.9, 1.2, posterTexture('notice')], [-14, 1.15, 2.6, 1.2, posterTexture('mission')],
      [4.4, 1.25, 1.6, 0.9, posterTexture('mahila')], [6.6, 1.25, 1.8, 0.9, posterTexture('mission')], [9.6, 1.3, 1.1, 0.8, posterTexture('notice')],
    ];
    for (const [u, y, w, h, tex] of posters) this.plate(tex, u, WALL_V - 0.16, y, w, h);
    // ---- the shed inside the gate, to the right: a room at its back, the tin roof on poles over the front
    {
      const u0 = 3.2, u1 = 13.5, v0 = WALL_V + 1.2, v1 = WALL_V + 8.5;
      this.box(g, (u0 + u1) / 2, v1 - 1.5, 0, 2.6, u1 - u0, 3.0, YELLOW_DARK);
      this.walls.push({ ring: this.ring(u0, u1, v1 - 3, v1), h: 2.6, base: 0, camH: 2.6, thin: false, bullet: true });
      for (let u = u0 + 0.2; u <= u1; u += 2.5) { const [x, z] = this.at(u, v0 + 0.2); dark.cyl(x, 0, z, 0.05, 2.45, '#4a4440', 6); }
      for (let k = 0; k < 9; k++) {
        const u = u0 + (k + 0.5) * (u1 - u0) / 9;
        this.box(tin, u, (v0 + v1) / 2, 2.55 + (k % 3) * 0.01, 2.6 + (k % 3) * 0.01, (u1 - u0) / 9 + 0.05, v1 - v0 + 0.4, k % 2 ? '#7a6a58' : '#8a7660');
      }
      // a few bricks and tyres weighing the sheets down, as they do
      for (const [du, dv] of [[1.5, 1], [4.2, 3], [7.4, 1.6]]) this.box(g, u0 + du, v0 + dv, 2.62, 2.75, 0.24, 0.12, '#8a4a34');
      // a desk and a bench in its shade
      this.box(g, u0 + 2, v0 + 1.8, 0.72, 0.76, 1.2, 0.6, '#6b4a30');
      for (const du of [-0.55, 0.55]) for (const dv of [-0.25, 0.25]) this.box(dark, u0 + 2 + du, v0 + 1.8 + dv, 0, 0.72, 0.05, 0.05, '#3a3a3a');
    }
    // ---- the thana: a long single storey, its verandah on square pillars, barred windows, doors, a flat roof with a parapet
    {
      const u0 = -16, u1 = 6, v0 = 24, v1 = 33, H = 3.5;
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2, 0, H, u1 - u0, v1 - v0, YELLOW);
      this.box(g, (u0 + u1) / 2, (v0 + v1) / 2 - 1.5, H, H + 0.25, u1 - u0 + 0.3, v1 - v0 + 3.3, COPING);     // the roof slab (over the verandah)
      this.box(g, (u0 + u1) / 2, v0 - 3.1, H + 0.25, H + 0.75, u1 - u0 + 0.3, 0.15, YELLOW);                    // the parapet
      this.box(g, (u0 + u1) / 2, v0 - 1.5, 0, 0.3, u1 - u0, 3.0, '#b9b2a2');                                      // the verandah's floor
      for (let u = u0 + 0.2; u <= u1; u += 3.6) this.box(g, u, v0 - 2.9, 0.3, H, 0.32, 0.32, YELLOW);
      for (let u = u0 + 1.8; u < u1 - 1; u += 3.6) {
        const door = Math.abs(u - (u0 + 1.8 + 3.6 * 3)) < 0.1 || Math.abs(u - (u0 + 1.8 + 3.6)) < 0.1;
        if (door) this.box(dark, u, v0 - 0.02, 0.3, 2.4, 1.1, 0.04, '#5a3a24');
        else {
          this.box(dark, u, v0 - 0.02, 1.0, 2.3, 1.5, 0.04, '#26282a');
          for (let k = -3; k <= 3; k++) this.box(dark, u + k * 0.2, v0 - 0.06, 1.0, 2.3, 0.025, 0.025, '#4a4d50');
        }
      }
      this.box(g, (u0 + u1) / 2, v0 - 0.02, 0, 0.6, u1 - u0, 0.03, YELLOW_DARK);
      this.walls.push({ ring: this.ring(u0, u1, v0, v1), h: H, base: 0, camH: H, thin: false, bullet: true });
      // the board over the middle door
      this.plate(boardTexture(), u0 + 1.8 + 3.6 * 3, v0 - 0.06, 2.9, 2.2, 0.5);
      // the duty desk on the verandah, a chair behind it, a register on it
      const [du, dv] = [-4, 22.2];
      this.box(g, du, dv, 0.3, 1.06, 1.4, 0.7, '#6b4a30');
      this.box(g, du + 0.2, dv, 1.06, 1.09, 0.4, 0.3, '#e8e2d2');
      this.box(dark, du, dv + 0.75, 0.3, 0.78, 0.5, 0.5, '#2e3134');
      this.box(dark, du, dv + 1.0, 0.78, 1.3, 0.5, 0.06, '#2e3134');
    }
    // ---- neem trees: two over the front wall, one in the yard (long trunks, wide light crowns)
    const leaves = new Geo();
    for (const [u, v, s] of [[4.6, WALL_V + 1.0, 1.15], [-9.5, WALL_V + 1.6, 1.3], [-18, 18, 1.0], [11, 22, 1.1]] as [number, number, number][]) {
      const [x, z] = this.at(u, v);
      dark.cyl(x, 0, z, 0.26 * s, 5.2 * s, '#5d4b3b', 8, 0.2 * s);
      for (let k = 0; k < 7; k++) {
        const t = k * 2.4, r = 1.6 * s + (k % 3) * 0.5;
        leaves.sphere(x + Math.cos(t) * r * 0.8, (5.4 + (k % 2) * 1.2) * s, z + Math.sin(t) * r * 0.8, 1.7 * s, k % 2 ? '#4f7a32' : '#5d8a3a', 1.2, 0.7, 1.2);
      }
      this.walls.push({ ring: this.ring(u - 0.3, u + 0.3, v - 0.3, v + 0.3), h: 4, base: 0, camH: 0, thin: true });
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const m = new THREE.Mesh(g.build(), mat);
    m.castShadow = m.receiveShadow = true;
    const dm = new THREE.Mesh(dark.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
    dm.castShadow = true;
    const tm = new THREE.Mesh(tin.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5 }));
    tm.castShadow = tm.receiveShadow = true;
    const lm = new THREE.Mesh(leaves.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    lm.castShadow = true;
    this.group.add(m, dm, tm, lm);
    // ---- the vehicles along the wall: their places now (walls), the models when they have loaded
    const cars: { model: string; u: number; v: number; along: boolean; paint: string; police?: 'stripe' | 'soft' }[] = [
      { model: 'bolero', u: -11, v: 4.9, along: true, paint: '#f1f1ee', police: 'stripe' },
      { model: 'bolero', u: 9.0, v: 4.9, along: true, paint: '#1f2c52', police: 'soft' },
      { model: 'pulsar', u: -4.6, v: 5.8, along: false, paint: '' }, { model: 'pulsar', u: -3.6, v: 5.8, along: false, paint: '' },
      { model: 'pulsar', u: 3.4, v: 5.8, along: false, paint: '' }, { model: 'pulsar', u: 13.2, v: 5.8, along: false, paint: '' },
    ];
    for (const c of cars) {
      const [hl, hw] = c.model === 'bolero' ? [2.05, 0.9] : [1.0, 0.36];
      const [lu, lv] = c.along ? [hl, hw] : [hw, hl];
      this.walls.push({ ring: this.ring(c.u - lu, c.u + lu, c.v - lv, c.v + lv), h: c.model === 'bolero' ? 1.9 : 1.1, base: 0, camH: 0, thin: false, bullet: true });
    }
    void this.park(cars);
  }

  private async park(cars: { model: string; u: number; v: number; along: boolean; paint: string; police?: 'stripe' | 'soft' }[]): Promise<void> {
    const models = new Map<string, Promise<THREE.Object3D>>();
    const get = (n: string) => { let p = models.get(n); if (!p) { p = gltfLoader().loadAsync(`models/${n}.glb`).then((g) => g.scene); models.set(n, p); } return p; };
    for (const c of cars) {
      let src: THREE.Object3D;
      try { src = await get(c.model); } catch { continue; }
      const car = src.clone(true);
      car.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (c.paint && mat.name === 'paint') { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set(c.paint); }
        else if (c.paint && c.police === 'soft' && mat.map) { m.material = mat.clone(); (m.material as THREE.MeshStandardMaterial).color.set(c.paint).lerp(new THREE.Color('#ffffff'), 0.15); }
      });
      const [x, z] = this.at(c.u, c.v);
      car.position.set(x, 0.02, z);
      car.rotation.y = c.along ? this.face(c.u < 0 ? 1 : -1, 0) : this.face(0, 1) + (c.u % 2 ? 0.12 : -0.1);
      if (c.police) {
        const box = new THREE.Box3().setFromObject(car.clone().rotateY(-car.rotation.y).translateX(0));
        const sz = box.getSize(new THREE.Vector3()), lo = box.min.clone().sub(car.position);
        const top = lo.y + sz.y, extra = new THREE.Group();
        if (c.police === 'stripe') {
          // the red over blue band along both sides, the light bar on the roof
          for (const side of [-1, 1]) for (const [y, col] of [[0.8, '#c8302a'], [0.68, '#2a4fb0']] as [number, string][]) {
            const s = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.09, sz.z * 0.78), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
            s.position.set(side * (sz.x / 2 + 0.005), y, lo.z + sz.z * 0.5);
            extra.add(s);
          }
          for (const [dx, col] of [[-0.3, '#d22b24'], [0.3, '#2448c8']] as [number, string][]) {
            const l = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.3 }));
            l.position.set(dx, top + 0.06, lo.z + sz.z * 0.55);
            extra.add(l);
          }
        } else {
          // the soft top: black canvas over the back, a white-red band low on the side
          const t = new THREE.Mesh(new THREE.BoxGeometry(sz.x * 0.96, 0.5, sz.z * 0.45), new THREE.MeshStandardMaterial({ color: '#1d1e20', roughness: 0.95 }));
          t.position.set(0, top - 0.2, lo.z + sz.z * 0.27);
          extra.add(t);
          for (const side of [-1, 1]) for (const [y, col] of [[0.55, '#f0efe9'], [0.45, '#c8302a']] as [number, string][]) {
            const s = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.08, sz.z * 0.8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
            s.position.set(side * (sz.x / 2 + 0.005), y, lo.z + sz.z * 0.5);
            extra.add(s);
          }
        }
        car.add(extra);
      }
      this.group.add(car);
    }
  }
}

/** the board over the gate: red, cream and blue; the thana's name, the commissionerate's, two phone numbers (made up) */
function signTexture(): THREE.CanvasTexture {
  const W = 1024, H = 280, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const top = H * 0.48;
  x.fillStyle = '#ece2c4'; x.fillRect(0, 0, W, top);
  x.fillStyle = '#c4302b'; x.fillRect(0, 0, W * 0.16, top); x.fillRect(W * 0.8, 0, W * 0.2, top);
  x.fillStyle = '#2a4a9a'; x.fillRect(0, top, W, H - top);
  x.fillStyle = '#1e3a82'; x.fillRect(0, top, W * 0.16, H - top); x.fillRect(W * 0.8, top, W * 0.2, H - top);
  // a plain round badge (not any real force's crest)
  x.fillStyle = '#e0a83a'; x.beginPath(); x.arc(W * 0.755, top * 0.5, top * 0.33, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#7a2420'; x.beginPath(); x.arc(W * 0.755, top * 0.5, top * 0.2, 0, Math.PI * 2); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  // each line as big as fits its room
  const fit = (text: string, px: number, room: number) => {
    let size = px;
    for (; size > 8; size -= 2) { x.font = `bold ${size}px "Noto Sans Devanagari", "Mangal", sans-serif`; if (x.measureText(text).width <= room) break; }
  };
  x.fillStyle = '#b22a26'; fit('थाना कोहना', Math.round(top * 0.72), W * 0.5);
  x.fillText('थाना कोहना', W * 0.43, top * 0.54);
  x.fillStyle = '#ffffff'; fit('पुलिस कमिश्नरेट कानपुर नगर', Math.round((H - top) * 0.36), W * 0.6);
  x.fillText('पुलिस कमिश्नरेट कानपुर नगर', W * 0.48, top + (H - top) * 0.3);
  fit('टेलीफोन नं. 0512-2000000', Math.round((H - top) * 0.2), W * 0.24);
  x.strokeStyle = '#ffffff'; x.lineWidth = 3;
  for (const [cx, text] of [[W * 0.33, 'सीयूजी 90000 00112'], [W * 0.62, 'टेलीफोन नं. 0512-2000000']] as [number, string][]) {
    x.strokeRect(cx - W * 0.13, top + (H - top) * 0.62, W * 0.26, (H - top) * 0.3);
    x.fillText(text, cx, top + (H - top) * 0.77);
  }
  // weathered: a few pale streaks
  x.fillStyle = 'rgba(255,255,255,0.08)';
  for (let k = 0; k < 14; k++) x.fillRect((k * 173) % W, 0, 6 + (k % 4) * 5, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the posters on the wall (generic public notices, Hindi) */
function posterTexture(kind: '112' | 'notice' | 'mission' | 'mahila'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const x = c.getContext('2d')!;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const font = (px: number) => `bold ${px}px "Noto Sans Devanagari", "Mangal", sans-serif`;
  if (kind === '112') {
    const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, '#f6e7a8'); g.addColorStop(1, '#b8c8ef');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#1d3f9a'; x.font = font(110); x.fillText('112', 330, 110);
    x.font = font(30); x.fillText('किसी भी आपात स्थिति में', 330, 200);
    x.fillStyle = '#2a4fb0'; for (let k = 0; k < 5; k++) x.fillRect(20, 40 + k * 40, 150, 26);
  } else if (kind === 'mission') {
    x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#2a7ac0'; x.fillRect(0, 196, 512, 60);
    x.fillStyle = '#c4302b'; x.font = font(46); x.fillText('मिशन शक्ति', 256, 90);
    x.fillStyle = '#ffffff'; x.font = font(26); x.fillText('नारी सुरक्षा  नारी सम्मान', 256, 226);
  } else if (kind === 'mahila') {
    x.fillStyle = '#1e2a44'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#ffffff'; x.font = font(40); x.fillText('महिला हेल्पलाइन', 256, 90);
    x.fillStyle = '#f2c230'; x.font = font(58); x.fillText('1090', 256, 180);
  } else {
    x.fillStyle = '#efe9dc'; x.fillRect(0, 0, 512, 256);
    x.strokeStyle = '#b8302a'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 240);
    x.fillStyle = '#b8302a'; x.font = font(34); x.fillText('सूचना', 256, 50);
    x.fillStyle = '#555'; for (let k = 0; k < 5; k++) x.fillRect(50, 90 + k * 30, 412 - (k % 2) * 80, 10);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** the small board over the thana's door */
function boardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 116;
  const x = c.getContext('2d')!;
  x.fillStyle = '#2a4a9a'; x.fillRect(0, 0, 512, 116);
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 52px "Noto Sans Devanagari", "Mangal", sans-serif';
  x.fillText('कार्यालय थानाध्यक्ष', 256, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
