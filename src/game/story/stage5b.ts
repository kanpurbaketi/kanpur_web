import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import { Rider } from '../../player/rider';
import { makeActors, type RigName } from '../../world/actors';
import { gltfLoader } from '../../world/gltf';
import { findBone } from '../../world/handProp';
import { Person } from '../../world/person';
import { canvasTex } from '../../world/srinivasHome';
import { loadPBR } from '../../world/vehicleModels';

/*
 Stage 5's other people and things (the user's notes, 2026-12-21):
   wearChappals   Srinivas's chappals: on his feet whenever he is out of the house (the whole stage)
   Crowd          the market's people who come round a man thrown out through the ATM's glass, and talk
   Tail           the man waiting outside on an old motorcycle: he knows Srinivas (the old man who saved the child and
                  spoiled the plan), rings the boss, follows him home and takes a picture of the house on his phone
   BossRoom       the boss's room: dark, a sofa, his arms along its back, a girl pressing his shoulder, the only light the
                  TV's, the news on it; his phone beside him on the sofa. And the corner the news was filmed in (the
                  reporter's mic, Srinivas: "bas, Mahadev ki kripa hai"). A set of its own, high over the ATM, out of sight
*/

const UP = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _k = new THREE.Vector3(), _z = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** a chappal as worn: the sole a little bigger than his foot all round, the V strap up over it from between the toes to
 either side (its origin under the middle of the foot, on the ground; +x to the toes) */
function wornChappal(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const L = 0.15, Wd = 0.062;
  s.moveTo(-L, 0);
  s.bezierCurveTo(-L, Wd * 0.95, -L * 0.3, Wd * 0.85, L * 0.25, Wd);
  s.bezierCurveTo(L * 0.8, Wd * 1.05, L, Wd * 0.6, L, 0);
  s.bezierCurveTo(L, -Wd * 0.6, L * 0.8, -Wd * 1.05, L * 0.25, -Wd);
  s.bezierCurveTo(-L * 0.3, -Wd * 0.85, -L, -Wd * 0.95, -L, 0);
  const TH = 0.022;
  const sole = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: TH, bevelEnabled: false }).rotateX(-Math.PI / 2),
    [new THREE.MeshStandardMaterial({ color: '#e4dfd0', roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: '#2a56a0', roughness: 0.8 })]);
  g.add(sole);
  const strap = new THREE.MeshStandardMaterial({ color: '#2a56a0', roughness: 0.7 });
  for (const sz of [-1, 1]) {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.088, TH - 0.004, 0.004 * sz), new THREE.Vector3(0.04, 0.125, sz * 0.03), new THREE.Vector3(-0.035, TH - 0.004, sz * (Wd - 0.004)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.0075, 6), strap));
  }
  g.traverse((o) => { o.castShadow = true; });
  g.name = 'chappal';
  return g;
}

/** his chappals: one under each foot, turned with it (while `on` says so: not with the bouncer's shoes). Returns what to call every frame */
export function wearChappals(ramu: Ramu, scene: THREE.Object3D, on: () => boolean = () => true): () => void {
  const pair = [wornChappal(), wornChappal()];
  for (const c of pair) { c.visible = false; scene.add(c); }
  let bones: [THREE.Object3D, THREE.Object3D][] | null = null;
  /** as he stands: how far the ankle is above the ground, how steeply the foot's bone runs down to the toes */
  let ankle = 0.08, pitch = 0.4, set = false;
  return () => {
    const sk = ramu.skeleton;
    if (!sk) return;
    if (!on()) { for (const c of pair) c.visible = false; return; }
    if (!bones) {
      const b = ['Left', 'Right'].map((s) => [findBone(sk, `${s}Foot`), findBone(sk, `${s}ToeBase`)]);
      if (b.some((p) => !p[0] || !p[1])) return;
      bones = b as [THREE.Object3D, THREE.Object3D][];
    }
    bones.forEach(([foot, toe], i) => {
      foot.getWorldPosition(_f); toe.getWorldPosition(_t);
      const len = _t.distanceTo(_f);
      if (len < 0.02) return;
      if (!set && i === 0 && !ramu.posed) {
        ankle = THREE.MathUtils.clamp(_f.y - ramu.position.y, 0.04, 0.14);
        pitch = Math.asin(THREE.MathUtils.clamp((_f.y - _t.y) / len, 0, 0.9));
        set = true;
      }
      _s.copy(_t).sub(_f).normalize();
      _k.crossVectors(UP, _s);
      if (_k.lengthSq() < 1e-4) return;
      _k.normalize();
      _s.applyAxisAngle(_k, -pitch);                     // (the sole's line: the bone's, less its slope down to the toes)
      _n.crossVectors(_s, _k).normalize();
      const c = pair[i];
      c.visible = true;
      c.position.copy(_f).addScaledVector(_n, -ankle).addScaledVector(_s, 0.078);
      _z.crossVectors(_s, _n);
      c.quaternion.setFromRotationMatrix(_m.makeBasis(_s, _n, _z));
    });
  };
}

/** the people of the market who come round a man lying on the road */
export class Crowd {
  readonly people: Person[] = [];
  private spot: (THREE.Vector3 | null)[] = [];
  private at: THREE.Vector3[] = [];
  private settled: boolean[] = [];

  static async make(scene: THREE.Object3D): Promise<Crowd> {
    const c = new Crowd();
    const sets = await Promise.all([makeActors('uncle', 2, true, ['uncle_b', 'uncle_f']), makeActors('aunty', 2, true), makeActors('boy', 2, true), makeActors('girl', 1, true)]);
    for (const a of sets.flat()) {
      scene.add(a.root);
      const p = new Person(a, 0, 0, 0, 0);
      p.visible = false;
      c.people.push(p); c.spot.push(null); c.at.push(new THREE.Vector3()); c.settled.push(false);
    }
    return c;
  }

  /**
   * They come from `starts` (one each, in turn) to stand round `c`, on the side of it that `out` points to (and a little
   * round the sides); `only`: just these of them; `snap`: there already
   */
  gather(c: THREE.Vector3, out: THREE.Vector3, starts: THREE.Vector3[], only?: number[], snap = false): void {
    const who = only ?? this.people.map((_, i) => i);
    const a0 = Math.atan2(out.z, out.x);
    who.forEach((i, k) => {
      const p = this.people[i];
      const a = a0 + (who.length > 1 ? (k / (who.length - 1) - 0.5) * 3.7 : 0), r = 1.55 + (k % 3) * 0.32;
      const to = new THREE.Vector3(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r);
      this.spot[i] = to; this.at[i].copy(c); this.settled[i] = false;
      if (!p.visible) { p.visible = true; const s = starts[k % starts.length]; p.place(s.x + (k % 2) * 0.7, s.z + (k % 3) * 0.6); }
      if (snap) p.place(to.x, to.z);
      else p.walkTo(to.x, to.z, 2.6 + (k % 3) * 0.5);
    });
  }

  /** every one who was sent for has come */
  get ready(): boolean { return this.people.every((p, i) => !p.visible || !this.spot[i] || this.settled[i]); }

  /** the ones standing nearest (x, z) */
  nearest(x: number, z: number, n: number): number[] {
    return this.people.map((p, i) => [Math.hypot(p.position.x - x, p.position.z - z), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map((e) => e[1]);
  }

  /** all of them turn to look at (x, z) */
  look(x: number, z: number): void {
    this.people.forEach((p, i) => { if (p.visible && this.settled[i]) { p.faceTowards(x, z); } });
  }

  update(dt: number): void {
    this.people.forEach((p, i) => {
      if (!p.visible) return;
      p.update(dt);
      if (this.spot[i] && !p.walking && !this.settled[i]) {
        this.settled[i] = true;
        p.faceTowards(this.at[i].x, this.at[i].z);
        p.hold(i % 3 === 0 ? 'argue' : i % 3 === 1 ? 'talk' : 'look_around', 0.8 + (i % 4) * 0.1);
      }
    });
  }
}

/** the man on the old motorcycle */
export class Tail {
  readonly bike = new THREE.Group();
  readonly man: Person;
  readonly phone: THREE.Mesh;
  /** 'ride': both hands on the bars; 'call': the phone at his ear; 'shoot': held up in front of him, a picture taken */
  mode: 'ride' | 'call' | 'shoot' = 'ride';
  x = 0; z = 0;
  /** the way the motorcycle points (unit) */
  readonly dir = new THREE.Vector3(0, 0, 1);
  private rig: Rider;
  private F = new THREE.Matrix4();
  private crumbs: [number, number][] = [];
  private len = 0;
  private head = new THREE.Vector3();
  private modeW = 0;
  private wrap = new THREE.Group();

  static async make(scene: THREE.Object3D): Promise<Tail> {
    const [[a], parts] = await Promise.all([makeActors('uncle', 1, false, ['uncle_h']), loadPBR('enfield').catch(() => [])]);
    const t = new Tail(a);
    for (const p of parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; t.bike.add(m); }
    scene.add(a.root, t.bike, t.phone);
    return t;
  }

  private constructor(a: Awaited<ReturnType<typeof makeActors>>[number]) {
    this.man = new Person(a, 0, 0, 0, 0);
    // (the rider turns what holds the rig, and a person's body has its own half turn: a holder between the two)
    const body = a.root.children[0];
    a.root.add(this.wrap);
    this.wrap.add(body);
    this.rig = new Rider(body);
    this.bike.matrixAutoUpdate = false;
    this.phone = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.009), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 4 ? { color: '#0d1014', emissive: '#7fa6d8', emissiveIntensity: 0.5, roughness: 0.2 } : { color: '#1a1c20', roughness: 0.45 })));
    this.phone.visible = false;
  }

  set visible(v: boolean) { this.man.visible = v; this.bike.visible = v; if (!v) this.phone.visible = false; }
  get visible(): boolean { return this.bike.visible; }

  put(x: number, z: number, dx: number, dz: number): void {
    this.x = x; this.z = z;
    this.dir.set(dx, 0, dz).normalize();
    this.crumbs.length = 0; this.len = 0;
  }

  /** he keeps `gap` metres behind (x, z) along the way it has come */
  follow(x: number, z: number, dt: number, gap = 15): void {
    const last = this.crumbs[this.crumbs.length - 1];
    if (!last) this.crumbs.push([x, z]);
    else { const s = Math.hypot(x - last[0], z - last[1]); if (s > 1) { this.crumbs.push([x, z]); this.len += s; } }
    const c = this.crumbs[0];
    const d0 = Math.hypot(c[0] - this.x, c[1] - this.z);
    const left = d0 + this.len;
    const v = Math.min(17, Math.max(0, (left - gap) * 1.3));
    let step = v * dt;
    if (step <= 0) return;
    while (step > 0 && this.crumbs.length) {
      const [cx, cz] = this.crumbs[0], dd = Math.hypot(cx - this.x, cz - this.z);
      if (dd > 0.05) { _k.set((cx - this.x) / dd, 0, (cz - this.z) / dd); this.dir.lerp(_k, Math.min(1, dt * 5)).normalize(); }
      if (dd > step || this.crumbs.length === 1) { const m = Math.min(step, dd); if (dd > 1e-4) { this.x += ((cx - this.x) / dd) * m; this.z += ((cz - this.z) / dd) * m; } break; }
      this.x = cx; this.z = cz; step -= dd;
      const nx = this.crumbs[1];
      this.len -= Math.hypot(nx[0] - cx, nx[1] - cz);
      this.crumbs.shift();
    }
  }

  /** where his head is (after update) */
  headAt(out: THREE.Vector3): THREE.Vector3 { this.update(0); return out.copy(this.head); }

  update(dt: number): void {
    if (!this.visible) return;
    const f = this.dir, left = _k.crossVectors(UP, f).normalize();
    this.F.makeBasis(left, UP, f).setPosition(this.x, 0, this.z);
    this.bike.matrix.copy(this.F);
    this.bike.matrixWorldNeedsUpdate = true;
    const root = this.man.actor.root;
    this.man.update(dt);
    root.rotation.set(0, 0, 0);
    this.rig.apply(root, this.wrap, { frame: this.F, kind: 'enfield', steer: 0, dist: 0, w: 1, sx: this.x, sz: this.z });
    root.updateMatrixWorld(true);
    if (!this.man.headPosition(this.head)) this.head.set(this.x, 1.55, this.z);
    this.modeW = THREE.MathUtils.clamp(this.modeW + (this.mode === 'ride' ? -dt : dt) * 2.4, 0, 1);
    const w = this.modeW * this.modeW * (3 - 2 * this.modeW);
    this.phone.visible = w > 0.35;
    if (w <= 0) return;
    const right = _n.copy(left).negate();
    const at = this.mode === 'shoot' || (this.mode === 'ride' && this.lastShoot)
      ? _t.copy(this.head).addScaledVector(f, 0.36).addScaledVector(right, 0.1).addScaledVector(UP, 0.04)
      : _t.copy(this.head).addScaledVector(right, 0.115).addScaledVector(UP, -0.02).addScaledVector(f, 0.03);
    this.lastShoot = this.mode === 'shoot' || (this.mode === 'ride' && this.lastShoot);
    if (this.mode === 'call') this.lastShoot = false;
    const pole = _s.copy(at).addScaledVector(right, 0.35).addScaledVector(UP, -0.4);
    this.rig.reach('Right', _z.copy(at).addScaledVector(right, 0.03).addScaledVector(UP, -0.06), pole, w);
    this.rig.grip('Right', 0.6 * w);
    root.updateMatrixWorld(true);
    this.phone.position.copy(at);
    // its screen (the box's +z face) to his face
    this.phone.quaternion.setFromRotationMatrix(_m.lookAt(at, this.head, UP));
    this.phone.rotateY(Math.PI);
    if (this.lastShoot) this.phone.rotateZ(Math.PI / 2);             // (held across, for the picture)
  }
  private lastShoot = false;
}

const newsTex = (): THREE.CanvasTexture => canvasTex(512, 288, (x) => {
  // the footage: the river, the ghat's steps, out of focus
  const g = x.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, '#9fc3e0'); g.addColorStop(0.45, '#cfdde2'); g.addColorStop(0.46, '#7d9a94'); g.addColorStop(0.7, '#6b8a80'); g.addColorStop(0.71, '#b8a78c'); g.addColorStop(1, '#8c7a62');
  x.fillStyle = g; x.fillRect(0, 0, 512, 288);
  // the old man at the mic, as shapes
  x.fillStyle = '#c9a07a'; x.beginPath(); x.ellipse(200, 118, 30, 38, 0, 0, 7); x.fill();
  x.fillStyle = '#e9e6de'; x.beginPath(); x.ellipse(200, 92, 31, 18, 0, 0, 7); x.fill();
  x.fillStyle = '#d9d2c2'; x.fillRect(150, 156, 100, 132);
  x.fillStyle = '#22252a'; x.fillRect(252, 150, 60, 12); x.beginPath(); x.arc(250, 156, 13, 0, 7); x.fill();
  // the channel's dressing
  x.fillStyle = '#c4161c'; x.fillRect(0, 206, 512, 44);
  x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('बुज़ुर्ग ने गंगा में कूदकर बचाई बच्चे की जान', 14, 236, 486);
  x.fillStyle = '#111a3a'; x.fillRect(0, 250, 512, 38);
  x.fillStyle = '#ffd84a'; x.font = 'bold 17px sans-serif'; x.fillText('समाजसेवी दिनेश कपाड़िया का बेटा सुरक्षित  •  अटल घाट, कानपुर', 14, 275, 486);
  x.fillStyle = '#c4161c'; x.fillRect(396, 12, 104, 30);
  x.fillStyle = '#fff'; x.font = 'bold 18px sans-serif'; x.fillText('● LIVE', 412, 33);
  x.fillStyle = '#111a3a'; x.fillRect(12, 12, 132, 30);
  x.fillStyle = '#fff'; x.fillText('गंगा न्यूज़ 24', 20, 33, 118);
});

const backdropTex = (): THREE.CanvasTexture => canvasTex(512, 288, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, '#8fb9de'); g.addColorStop(0.42, '#d4e2e6'); g.addColorStop(0.44, '#86a39c'); g.addColorStop(0.62, '#70908a'); g.addColorStop(0.64, '#c2b294'); g.addColorStop(1, '#93826a');
  x.fillStyle = g; x.fillRect(0, 0, 512, 288);
  for (let i = 0; i < 7; i++) { x.fillStyle = `rgba(90,78,60,${0.12 + (i % 2) * 0.06})`; x.fillRect(0, 190 + i * 14, 512, 3); }
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${150 + Math.random() * 80},${110 + Math.random() * 70},${70 + Math.random() * 80},0.35)`; x.beginPath(); x.ellipse(Math.random() * 512, 168 + Math.random() * 40, 5, 12, 0, 0, 7); x.fill(); }
});

/** his heading on the sofa, to face the TV (the sitting clip sits a quarter turn round from the heading it is given) */
const BOSS_RY = Math.PI * 1.5;

/** the boss's room, and the corner the news was filmed in */
export class BossRoom {
  readonly group = new THREE.Group();
  boss!: Person;
  girl!: Person;
  reporter!: Person;
  private bossRig!: Rider;
  private girlRig!: Rider;
  private tv: THREE.PointLight;
  private fill: THREE.PointLight;
  private phone: THREE.Mesh;
  private phoneLit: THREE.MeshStandardMaterial;
  private lights: { l: THREE.Light; v: number }[] = [];
  private env = 1;
  private isDark = false;
  private t = 0;
  /** 0 on the sofa beside him .. 0.5 his hand on it .. 1 at his ear */
  pick = 0;
  /** he sits forward, listening */
  lean = 0;
  private overlay: HTMLElement | null = null;
  /** where the news corner is, in the room's frame */
  private readonly NX = 40;

  /** `boss`: whose body sits on the sofa (stage 6: the minister's own, the man the room was his all along) */
  static async make(scene: THREE.Object3D, x: number, z: number, boss: RigName = 'daaku_leader'): Promise<BossRoom> {
    const r = new BossRoom(scene, x, z);
    const [[b], [g], [rep], micObj] = await Promise.all([makeActors(boss, 1), makeActors('girl', 1, false, ['college_girl_e']), makeActors('boy', 1, false, ['college_boy_d']),
      gltfLoader().loadAsync('models/handmic.glb').then((m) => m.scene, () => new THREE.Group())]);
    const P = (lx: number, lz: number) => r.group.localToWorld(new THREE.Vector3(lx, 0, lz));
    r.group.updateMatrixWorld(true);
    const Y = r.group.position.y;
    const mk = (a: typeof b, lx: number, lz: number, ry: number): Person => { const w = P(lx, lz); const p = new Person(a, w.x, Y, w.z, ry); scene.add(a.root); p.visible = false; return p; };
    r.boss = mk(b, 0, -1.24, BOSS_RY);
    r.girl = mk(g, -0.42, -1.9, Math.PI);
    r.reporter = mk(rep, r.NX + 0.62, 0.12, Math.PI - 1.05);
    r.repRig = new Rider(rep.root.children[0]);
    r.bossRig = new Rider(b.root.children[0]);
    r.girlRig = new Rider(g.root.children[0]);
    scene.add(micObj);
    micObj.visible = false;
    r.micObj = micObj;
    return r;
  }
  private micObj: THREE.Object3D | null = null;
  private repRig!: Rider;
  /** whose mouth the reporter's mic is at: his own (null), or this one's (a point in the world) */
  micTo: THREE.Vector3 | null = null;
  private micW = 0;

  private constructor(private scene: THREE.Object3D, x: number, z: number) {
    const g = this.group;
    g.position.set(x, 300, z);
    g.visible = false;
    scene.add(g);
    const W = 6, H = 3, D = 5.6;
    const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
    const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], bx: number, by: number, bz: number): THREE.Mesh => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(bx, by + h / 2, bz); g.add(b); return b; };
    const wall = std('#4a3f38', { side: THREE.BackSide, roughness: 0.95 }), floor = std('#3a2c22', { side: THREE.BackSide, roughness: 0.6 });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [wall, wall, wall, floor, wall, wall]);
    shell.position.y = H / 2;
    g.add(shell);
    // the sofa: its seat, its back, its arms; a cushion
    const leather = std('#5a1f1a', { roughness: 0.45 });
    box(2.7, 0.42, 0.72, leather, 0, 0, -1.32);
    box(2.7, 0.56, 0.18, leather, 0, 0.42, -1.69);
    for (const s of [-1, 1]) box(0.24, 0.66, 0.86, leather, s * 1.47, 0, -1.3);
    box(0.42, 0.14, 0.4, std('#8a6a2c'), 0.95, 0.42, -1.25);
    // a low table: a glass, a bottle, an ashtray
    box(1.1, 0.36, 0.55, std('#2a1c12', { roughness: 0.35 }), 0, 0, 0.1);
    box(0.07, 0.1, 0.07, std('#c9d6dc', { transparent: true, opacity: 0.6, roughness: 0.1 }), -0.2, 0.36, 0.05);
    box(0.08, 0.26, 0.08, std('#3a2a12', { transparent: true, opacity: 0.85, roughness: 0.15 }), 0.18, 0.36, 0.12);
    box(0.14, 0.03, 0.14, std('#8c8c88', { metalness: 0.6 }), -0.02, 0.36, 0.22);
    // the TV on its cabinet, against the far wall: its picture to the sofa
    box(1.9, 0.5, 0.42, std('#1f1712'), 0, 0, D / 2 - 0.3);
    box(1.72, 1.0, 0.07, std('#0c0c0d', { roughness: 0.3 }), 0, 0.62, D / 2 - 0.25);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.91), new THREE.MeshBasicMaterial({ map: newsTex(), toneMapped: false }));
    screen.position.set(0, 1.12, D / 2 - 0.29);
    screen.rotation.y = Math.PI;
    g.add(screen);
    // a curtain, a framed picture: shapes in the dark
    box(1.6, 2.4, 0.06, std('#3c2430'), -1.9, 0.3, -D / 2 + 0.05);
    box(0.7, 0.9, 0.04, std('#6a5a3a'), 1.9, 1.3, -D / 2 + 0.04);
    // his phone on the sofa beside him
    this.phoneLit = new THREE.MeshStandardMaterial({ color: '#0d1014', emissive: '#9fc0ff', emissiveIntensity: 0, roughness: 0.2 });
    const dark = std('#1a1c20', { roughness: 0.45 });
    this.phone = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.009, 0.15), [dark, dark, this.phoneLit, dark, dark, dark]);
    g.add(this.phone);
    // the TV's light (and the little it throws back off the walls): always there, at nothing until the scene
    this.tv = new THREE.PointLight('#9bbcff', 0, 9, 1.3);
    this.tv.position.set(0, 1.15, D / 2 - 0.7);
    this.fill = new THREE.PointLight('#5a6a9a', 0, 7, 1.2);
    this.fill.position.set(0, 2.2, -0.4);
    g.add(this.tv, this.fill);
    // the news corner: what is behind them, out of focus
    const back = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.2), new THREE.MeshBasicMaterial({ map: backdropTex(), toneMapped: false }));
    back.position.set(this.NX, 1.6, -3.2);
    g.add(back);
    g.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  }

  at(lx: number, ly: number, lz: number): THREE.Vector3 { return this.group.localToWorld(new THREE.Vector3(lx, ly, lz)); }
  /** a place in the news corner */
  news(lx: number, ly: number, lz: number): THREE.Vector3 { return this.at(this.NX + lx, ly, lz); }

  /** the city's lights out (the room has its own) or back as they were */
  private dark(on: boolean): void {
    if (on === this.isDark) return;
    this.isDark = on;
    const sc = this.scene as THREE.Scene;
    if (on) {
      this.lights.length = 0;
      let top: THREE.Object3D = this.scene;
      while (top.parent) top = top.parent;
      top.traverse((o) => { const l = o as THREE.Light; if (l.isLight && l !== this.tv && l !== this.fill) this.lights.push({ l, v: l.intensity }); });
      this.env = sc.environmentIntensity ?? 1;
    }
    for (const e of this.lights) e.l.intensity = on ? 0 : e.v;
    if ('environmentIntensity' in sc) sc.environmentIntensity = on ? 0 : this.env;
  }

  /** into the room (dark, the TV on) or out of it */
  show(on: boolean): void {
    this.group.visible = on;
    this.boss.visible = on; this.girl.visible = on;
    this.dark(on);
    if (!on) { this.tv.intensity = 0; this.fill.intensity = 0; this.pick = 0; this.lean = 0; this.ringing(false); }
    else { this.boss.hold('sitting_talking', 0.35); this.girl.idle(); this.group.updateMatrixWorld(true); }
  }

  ringing(on: boolean): void { this.phoneLit.emissiveIntensity = on ? 2.4 : 0; }

  /** the news as it was filmed: daylight, the channel's dressing over the picture */
  interview(on: boolean, lines: { head: string; sub: string; channel: string }): void {
    this.reporter.visible = on;
    if (this.micObj) this.micObj.visible = on;
    if (on) { this.reporter.idle(); this.micTo = null; this.micW = 0; }
    this.boss.visible = !on && this.group.visible; this.girl.visible = this.boss.visible;
    this.dark(this.boss.visible);
    this.overlay?.remove();
    this.overlay = null;
    if (!on) return;
    const o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;font-family:system-ui,sans-serif;background:repeating-linear-gradient(0deg,rgba(0,0,0,0.05) 0 2px,transparent 2px 4px)';
    o.innerHTML = `<div style="position:absolute;left:3%;top:12%;background:#111a3a;color:#fff;font-weight:800;padding:.35em .8em;font-size:clamp(13px,1.7vw,22px)">${lines.channel}</div>
<div style="position:absolute;right:3%;top:12%;background:#c4161c;color:#fff;font-weight:800;padding:.35em .8em;font-size:clamp(13px,1.7vw,22px)">● LIVE</div>
<div style="position:absolute;left:0;right:0;bottom:24%;background:#c4161c;color:#fff;font-weight:800;padding:.4em 3%;font-size:clamp(15px,2.3vw,30px)">${lines.head}</div>
<div style="position:absolute;left:0;right:0;bottom:calc(24% - 2.4em);background:#111a3a;color:#ffd84a;font-weight:700;padding:.4em 3%;font-size:clamp(12px,1.6vw,21px)">${lines.sub}</div>`;
    document.body.append(o);
    this.overlay = o;
  }

  update(dt: number): void {
    if (this.reporter.visible) {
      // the reporter: the mic at his own mouth as he asks, held out to the other's as he answers
      const r = this.reporter, root = r.actor.root;
      r.update(dt);
      root.updateMatrixWorld(true);
      this.micW = THREE.MathUtils.clamp(this.micW + (this.micTo ? dt : -dt) * 2.5, 0, 1);
      const head = new THREE.Vector3();
      if (!r.headPosition(head)) head.set(r.position.x, r.position.y + 1.55, r.position.z);
      const f = r.facing, fwd = new THREE.Vector3(-Math.sin(f), 0, -Math.cos(f));
      const own = head.clone().addScaledVector(fwd, 0.16).setY(head.y - 0.2);
      const mouth = this.micTo ? own.clone().lerp(this.micTo, this.micW) : own;
      const from = this.micTo ? head.clone().setY(head.y - 0.3).lerp(this.micTo, 0.5) : null;
      const tip = this.micTo && from ? mouth.clone().add(from.clone().sub(this.micTo).setY(-0.1).normalize().multiplyScalar(0.12 * this.micW)) : mouth;
      const dir = new THREE.Vector3(0, 1, 0).lerp(this.micTo ? this.micTo.clone().sub(tip).normalize() : new THREE.Vector3(0, 1, 0), this.micW).addScaledVector(fwd, -0.25 * (1 - this.micW)).normalize();
      const fist = tip.clone().addScaledVector(dir, -0.15);
      this.repRig.reach('Right', fist, fist.clone().add(new THREE.Vector3(0, -0.4, 0)).addScaledVector(fwd, -0.1), 1);
      this.repRig.grip('Right', 0.9);
      if (this.micObj) { this.micObj.position.copy(fist).addScaledVector(dir, -0.05); this.micObj.quaternion.setFromUnitVectors(UP, dir); }
    }
    if (!this.group.visible || !this.boss.visible) return;
    this.t += dt;
    if (this.isDark) for (const e of this.lights) e.l.intensity = 0;      // (whatever sets the sun each frame)
    // the TV's light: never still
    const fl = 0.78 + 0.14 * Math.sin(this.t * 7.3) + 0.1 * Math.sin(this.t * 17.1 + 1) + (Math.sin(this.t * 0.9) > 0.92 ? -0.3 : 0);
    this.tv.intensity = 15 * fl;
    this.fill.intensity = 1.1 * fl;
    const b = this.boss, g = this.girl;
    b.update(dt); g.update(dt);
    const broot = b.actor.root;
    broot.rotation.x = 0;
    broot.updateMatrixWorld(true);
    // his arms along the sofa's back; the right comes off it for the phone
    const k = this.pick, toPhone = THREE.MathUtils.smoothstep(k, 0, 0.5), toEar = THREE.MathUtils.smoothstep(k, 0.5, 1);
    const head = new THREE.Vector3();
    if (!b.headPosition(head)) head.copy(this.at(0, 1.2, -1.2));
    const rest = this.at(0.72, 0.94, -0.95);                               // (the phone, lying on the seat)
    const ear = head.clone().add(this.at(0.105, -0.03, 0.03).sub(this.at(0, 0, 0)));
    const shL = findBone(broot, 'LeftArm')?.getWorldPosition(new THREE.Vector3()) ?? this.at(0.2, 1.0, -1.3), shR = findBone(broot, 'RightArm')?.getWorldPosition(new THREE.Vector3()) ?? this.at(-0.2, 1.0, -1.3);
    const o = this.at(0, 0, 0);
    const backL = this.group.worldToLocal(shL.clone()).setY(1.0).add(new THREE.Vector3(0.5, 0, 0)).setZ(-1.62), backR = this.group.worldToLocal(shR.clone()).setY(1.0).add(new THREE.Vector3(-0.5, 0, 0)).setZ(-1.62);
    this.group.localToWorld(backL); this.group.localToWorld(backR);
    void o;
    // (he faces the TV, +z of the room: his left is the room's +x) the hand nearer the phone is his left
    const hand = backL.clone().lerp(rest.clone().setY(rest.y + 0.05), toPhone).lerp(ear, toEar);
    this.bossRig.reach('Left', hand, hand.clone().add(this.at(0.3, -0.35, -0.1).sub(this.at(0, 0, 0))), 1);
    this.bossRig.reach('Right', backR, backR.clone().add(this.at(0, -0.35, -0.2).sub(this.at(0, 0, 0))), 1);
    this.bossRig.grip('Left', toPhone * 0.7);
    // the phone: on the seat, then in his hand
    const ph = this.phone;
    const seat = new THREE.Vector3(0.72, 0.43, -0.95);
    if (toPhone < 1) { ph.position.copy(seat); ph.rotation.set(0, 0.5, 0); }
    else {
      const w = ear.clone().lerp(rest, 1 - toEar);
      this.group.worldToLocal(w);
      ph.position.copy(w).add(new THREE.Vector3(-0.015, 0, 0));
      // (at his ear: on its end, its face to his head)
      ph.quaternion.setFromEuler(new THREE.Euler(0, 0.5, 0)).slerp(new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - 0.25)), toEar);
    }
    // the girl behind the sofa: her hands on his shoulder and arm, pressing
    const sh = findBone(broot, 'RightArm'), fa = findBone(broot, 'RightForeArm');
    if (sh && fa) {
      const a = sh.getWorldPosition(new THREE.Vector3()), c = fa.getWorldPosition(new THREE.Vector3());
      const press = Math.sin(this.t * 3.1) * 0.012;
      const h1 = a.clone().lerp(c, 0.12); h1.y += 0.05 + press;
      const h2 = a.clone().lerp(c, 0.62 + Math.sin(this.t * 1.3) * 0.2); h2.y += 0.045 - press;
      const down = new THREE.Vector3(0, -0.4, 0).add(this.at(0, 0, -0.25).sub(this.at(0, 0, 0)));
      this.girlRig.reach('Left', h1, h1.clone().add(down), 1);
      this.girlRig.reach('Right', h2, h2.clone().add(down), 1);
    }
  }
}
