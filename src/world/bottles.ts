import * as THREE from 'three';
import type { Targets } from '../player/gun';
import { playSfx } from '../game/story/sfx';

/*
 Bottles to shoot at (stage 4: Lallan's practice at the ruined cinema). Empty beer and soda bottles, green, brown and
 clear, a little larger than life so they can be seen across a hall. One stands where it is put, rides on something
 (`follow`: Pappu's head), or flies (`throw`: under gravity, turning over). A bullet through one breaks it: shards fly,
 the glass sound plays, onBreak is called. A flying one that reaches the floor unbroken smashes there (onMiss).
 To the gun they are `hard` targets that make their own noise (`silent`): no blood, no ricochet. `pick` finds the one
 nearest the crosshair's line whatever stands in between (the curved shot's aim, src/player/gun.ts), and a marked bottle
 (`mark`) shows a ring that is drawn through walls, so one hidden behind a pillar can be aimed at.
*/

const SCALE = 1.3;
const H = 0.25 * SCALE, R = 0.034 * SCALE;
/** how near a bullet's line must pass to break it (a little more than the glass: the game's kindness) */
const HIT_R = R + 0.05;
const G = 9.8;

const GLASS = ['#2f6b3a', '#5a2e0e', '#b9d6cf', '#2f6b3a', '#7a4a16'];
const PROFILE: [number, number][] = [[0, 0], [0.031, 0], [0.034, 0.012], [0.034, 0.15], [0.026, 0.18], [0.013, 0.2], [0.012, 0.24], [0.015, 0.25], [0, 0.25]];
let lathe: THREE.LatheGeometry | null = null;
const mats = new Map<string, THREE.MeshStandardMaterial>();
const glassMat = (c: string): THREE.MeshStandardMaterial => {
  let m = mats.get(c);
  if (!m) mats.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.12, metalness: 0.15, emissive: c, emissiveIntensity: 0.12 })));
  return m;
};
let ringTex: THREE.Texture | null = null;
function ring(): THREE.Texture {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.strokeStyle = '#ffd24a'; x.lineWidth = 5;
  x.beginPath(); x.arc(32, 32, 24, 0, 7); x.stroke();
  x.lineWidth = 3;
  for (const a of [0, 1, 2, 3]) { x.beginPath(); x.moveTo(32 + Math.cos(a * 1.5708) * 18, 32 + Math.sin(a * 1.5708) * 18); x.lineTo(32 + Math.cos(a * 1.5708) * 30, 32 + Math.sin(a * 1.5708) * 30); x.stroke(); }
  return (ringTex = new THREE.CanvasTexture(c));
}

interface Bottle {
  mesh: THREE.Mesh;
  alive: boolean;
  colour: string;
  /** flying: its velocity, how fast it turns over */
  vel: THREE.Vector3 | null;
  spin: number;
  /** riding on something: where its foot is, every frame */
  follow: ((out: THREE.Vector3) => void) | null;
  mark: THREE.Sprite | null;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _up = new THREE.Vector3();

export class Bottles implements Targets {
  readonly group = new THREE.Group();
  readonly hard = true;
  readonly silent = true;
  private list: Bottle[] = [];
  private shards: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number }[] = [];
  /** bottle `i` broken by a bullet */
  onBreak: ((i: number) => void) | null = null;
  /** a thrown bottle `i` came down unbroken */
  onMiss: ((i: number) => void) | null = null;
  /** the floor under a flying bottle (it smashes there) */
  floor: (x: number, z: number) => number = () => 0;

  constructor() { this.group.userData.passable = true; }

  /** how many still stand (or fly) */
  get left(): number { return this.list.reduce((n, b) => n + (b.alive ? 1 : 0), 0); }
  alive(i: number): boolean { return !!this.list[i]?.alive; }

  /** a bottle standing with its foot at `at`; returns its number */
  add(at: THREE.Vector3): number {
    lathe ??= new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r * SCALE, y * SCALE)), 14);
    const colour = GLASS[this.list.length % GLASS.length];
    const mesh = new THREE.Mesh(lathe, glassMat(colour));
    mesh.position.copy(at);
    mesh.castShadow = true;
    this.group.add(mesh);
    this.list.push({ mesh, alive: true, colour, vel: null, spin: 0, follow: null, mark: null });
    return this.list.length - 1;
  }

  /** bottle `i` rides on something from now on (null: stays where it is) */
  ride(i: number, follow: ((out: THREE.Vector3) => void) | null): void { const b = this.list[i]; if (b) b.follow = follow; }

  /** bottle `i` thrown: from `from` with velocity `v` */
  throw(i: number, from: THREE.Vector3, v: THREE.Vector3): void {
    const b = this.list[i];
    if (!b) return;
    b.follow = null;
    b.mesh.position.copy(from);
    b.vel = v.clone();
    b.spin = 5 + Math.random() * 5;
  }

  /** a ring on bottle `i` that shows through whatever is in front of it */
  mark(i: number, on = true): void {
    const b = this.list[i];
    if (!b) return;
    if (on && !b.mark) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ring(), depthTest: false, depthWrite: false, transparent: true, opacity: 0.85 }));
      s.scale.setScalar(0.5);
      s.renderOrder = 20;
      this.group.add(s);
      b.mark = s;
    }
    if (b.mark) b.mark.visible = on && b.alive;
  }

  /** all of them gone (no shards) */
  clear(): void {
    for (const b of this.list) { this.group.remove(b.mesh); if (b.mark) this.group.remove(b.mark); }
    this.list.length = 0;
  }

  /** its middle (world) */
  centre(i: number, out: THREE.Vector3): THREE.Vector3 {
    const b = this.list[i];
    _up.set(0, 1, 0).applyQuaternion(b.mesh.quaternion);
    return out.copy(b.mesh.position).addScaledVector(_up, H / 2);
  }

  // ---- Targets (the gun's)

  shoot(o: THREE.Vector3, d: THREE.Vector3, max: number): { i: number; t: number; head: boolean } | null {
    let best: { i: number; t: number; head: boolean } | null = null;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (!b.alive) continue;
      // the bottle's axis, foot to mouth, against the bullet's line: the nearest the two come
      _up.set(0, 1, 0).applyQuaternion(b.mesh.quaternion);
      const p = b.mesh.position, w = _a.copy(o).sub(p);
      const bb = d.dot(_up), dd = d.dot(w), ee = _up.dot(w), den = 1 - bb * bb;
      let t = den > 1e-6 ? (bb * ee - dd) / den : -dd;
      t = Math.max(0, Math.min(max, t));
      const s = Math.max(0, Math.min(H, ee + bb * t));
      t = Math.max(0, Math.min(max, s * bb - dd));
      const gap = _b.copy(o).addScaledVector(d, t).sub(_c.copy(p).addScaledVector(_up, s)).length();
      if (gap < HIT_R && (!best || t < best.t)) best = { i, t, head: false };
    }
    return best;
  }

  shot(i: number, d: THREE.Vector3): 'dead' | 'hurt' {
    const b = this.list[i];
    if (!b?.alive) return 'hurt';
    this.smash(b, d);
    this.onBreak?.(i);
    return 'dead';
  }

  chestOf(i: number, out: THREE.Vector3): THREE.Vector3 { return this.centre(i, out); }
  scare(): void { /* glass does not run */ }

  /** the bottle nearest the line from `o` along `d` (within `tol` radians of it), whatever stands between */
  pick(o: THREE.Vector3, d: THREE.Vector3, max: number, tol = 0.07): { i: number; t: number; at: THREE.Vector3 } | null {
    let best: { i: number; t: number; at: THREE.Vector3 } | null = null, off = tol;
    for (let i = 0; i < this.list.length; i++) {
      if (!this.list[i].alive) continue;
      const c = this.centre(i, _a), t = _b.copy(c).sub(o).dot(d);
      if (t < 0.5 || t > max) continue;
      const a = _c.copy(o).addScaledVector(d, t).distanceTo(c) / t;
      if (a < off) { off = a; best = { i, t, at: c.clone() }; }
    }
    return best;
  }

  private smash(b: Bottle, d: THREE.Vector3): void {
    b.alive = false;
    b.mesh.visible = false;
    if (b.mark) b.mark.visible = false;
    void playSfx('glass', 1);
    const c = b.mesh.position.clone().setY(b.mesh.position.y + H / 2), mat = glassMat(b.colour);
    for (let k = 0; k < 14; k++) {
      const s = 0.02 + Math.random() * 0.04;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, s, 0, -s * 0.8, -s * 0.5, 0, s * 0.7, -s * 0.6, s * 0.2], 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      m.position.copy(c).add(_a.set((Math.random() - 0.5) * R * 2, (Math.random() - 0.5) * H, (Math.random() - 0.5) * R * 2));
      this.group.add(m);
      const v = new THREE.Vector3((Math.random() - 0.5) * 3.2, 0.6 + Math.random() * 2.6, (Math.random() - 0.5) * 3.2).addScaledVector(d, 1.5 + Math.random() * 2.5);
      if (b.vel) v.addScaledVector(b.vel, 0.6);
      this.shards.push({ m, v, w: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14), t: 0 });
    }
    b.vel = null;
  }

  /** time stopped (stage 4): the thrown ones hang where they are, the glass in the air too */
  hold = false;

  update(dt: number): void {
    if (this.hold) return;
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      if (!b.alive) continue;
      if (b.follow) b.follow(b.mesh.position);
      else if (b.vel) {
        b.vel.y -= G * dt;
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mesh.rotateX(b.spin * dt);
        if (b.mesh.position.y < this.floor(b.mesh.position.x, b.mesh.position.z) + 0.03) { this.smash(b, _a.set(0, 1, 0)); this.onMiss?.(i); }
      }
      if (b.mark?.visible) this.centre(i, b.mark.position);
    }
    for (let k = this.shards.length - 1; k >= 0; k--) {
      const s = this.shards[k];
      s.t += dt;
      s.v.y -= G * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt;
      const fl = this.floor(s.m.position.x, s.m.position.z) + 0.01;
      if (s.m.position.y < fl) { s.m.position.y = fl; s.v.set(0, 0, 0); s.w.set(0, 0, 0); }
      if (s.t > 6) { this.group.remove(s.m); s.m.geometry.dispose(); this.shards.splice(k, 1); }
    }
  }
}
