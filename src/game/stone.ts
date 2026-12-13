import * as THREE from 'three';
import type { Ramu } from '../player/ramu';
import { HandProp } from '../world/handProp';

/*
 A stone in Lallan's hand (stage 2, mission 5; plans/12-stage2-part2.md, 6). While he holds it a dotted arc shows where
 it would go: along the way the camera looks, higher the more the camera looks up (farther, up to 45 degrees), and a
 ring where it comes down. The punch key throws it (Ramu.punchClip 'throw': Throw Object, let go on its frame). It flies
 the arc (gravity, no drag); a head it passes through is hit. Built for one stone or more (pick up again with `take`).
*/

const G = 9.8;
const SPEED = 9.0;                 // m/s off the hand
const HEAD_R = 0.26;               // m: a head is hit within this of its middle (a little kind)
const DOTS = 28;

export interface Target { headPosition(out: THREE.Vector3): boolean }

export class StoneThrow {
  readonly stone: THREE.Mesh;
  private held: HandProp;
  private dots: THREE.Points;
  private ring: THREE.Mesh;
  private holding = false;
  private flying = false;
  private seen = -1;
  private releaseIn = -1;
  private vel = new THREE.Vector3();
  /** heads it can hit */
  targets: Target[] = [];
  /** it came down: whose head it hit (an index into targets), or -1 */
  onLand: ((hit: number) => void) | null = null;

  constructor(private ramu: Ramu, private world: THREE.Object3D) {
    this.stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 1).scale(1, 0.8, 0.9),
      new THREE.MeshStandardMaterial({ color: '#8a8278', roughness: 0.95 }));
    this.stone.castShadow = true;
    world.add(this.stone);
    this.held = new HandProp(this.stone, 'palm');
    const pos = new Float32Array(DOTS * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dots = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffe9a8', size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
    this.dots.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.8, depthWrite: false }));
    this.dots.visible = this.ring.visible = false;
    world.add(this.dots, this.ring);
  }

  get inHand(): boolean { return this.holding; }
  get inAir(): boolean { return this.flying; }

  /** the stone lying at (x, z) */
  lay(at: THREE.Vector3): void {
    this.held.holder(null);
    this.holding = this.flying = false;
    this.stone.position.copy(this.world.worldToLocal(at.clone().setY(0.05)));
    this.stone.visible = true;
    this.dots.visible = this.ring.visible = false;
    if (this.ramu.punchClip === 'throw') this.ramu.punchClip = 'punch';
  }

  /** in his hand: the punch key throws it */
  take(): void {
    this.held.holder(this.ramu.model);
    this.holding = true;
    this.seen = this.ramu.punches;
    this.ramu.punchClip = 'throw';
  }

  /** where it leaves the hand and how fast, aimed as the camera looks */
  private launch(o: THREE.Vector3, v: THREE.Vector3): void {
    const r = this.ramu, yaw = r.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const up = Math.max(0.05, Math.min(0.78, 0.45 + (r.pitch + 0.3) * 1.2));
    o.set(r.position.x + fx * 0.35, r.position.y + 1.45, r.position.z + fz * 0.35);
    v.set(fx * Math.cos(up), Math.sin(up), fz * Math.cos(up)).multiplyScalar(SPEED);
  }

  update(dt: number): void {
    const r = this.ramu;
    if (this.holding) {
      this.held.update();
      // the arc: from the hand, 0.05 s a dot, till it comes down
      const o = _o, v = _v;
      this.launch(o, v);
      const pos = this.dots.geometry.getAttribute('position') as THREE.BufferAttribute;
      let land = -1;
      for (let i = 0; i < DOTS; i++) {
        const t = i * 0.05;
        const y = o.y + v.y * t - 0.5 * G * t * t;
        if (land < 0 && y < 0 && i > 0) land = i;
        const k = land >= 0 ? land : i, tt = k * 0.05;
        const p = this.world.worldToLocal(_p.set(o.x + v.x * tt, Math.max(0.02, o.y + v.y * tt - 0.5 * G * tt * tt), o.z + v.z * tt));
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      pos.needsUpdate = true;
      const tl = (v.y + Math.sqrt(v.y * v.y + 2 * G * o.y)) / G;
      this.ring.position.copy(this.world.worldToLocal(_p.set(o.x + v.x * tl, 0.03, o.z + v.z * tl)));
      const show = !r.isPunching;
      this.dots.visible = this.ring.visible = show;
      // the punch key: he turns the way he is aiming, throws, and the stone goes on the clip's frame
      if (r.punches !== this.seen) {
        this.seen = r.punches;
        if (r.punchClip === 'throw') {
          r.faceTowards(r.position.x - Math.sin(r.yaw), r.position.z - Math.cos(r.yaw));
          this.releaseIn = r.punchDelay;
        }
      }
      if (this.releaseIn >= 0 && (this.releaseIn -= dt) < 0) {
        this.releaseIn = -1;
        this.launch(o, this.vel);
        this.held.holder(null);
        this.stone.position.copy(this.world.worldToLocal(o.clone()));
        this.holding = false;
        this.flying = true;
        this.dots.visible = this.ring.visible = false;
        r.punchClip = 'punch';
      }
      return;
    }
    if (!this.flying) return;
    // in the air: in steps, so it cannot pass through a head between frames
    const steps = 4, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      const p = this.world.localToWorld(_p.copy(this.stone.position));
      const a = _a.copy(p);
      this.vel.y -= G * h;
      p.addScaledVector(this.vel, h);
      for (let i = 0; i < this.targets.length; i++) {
        if (!this.targets[i].headPosition(_h)) continue;
        if (segDist(a, p, _h) < HEAD_R) { this.flying = false; this.drop(p); this.onLand?.(i); return; }
      }
      if (p.y <= 0.05) { this.flying = false; p.y = 0.05; this.drop(p); this.onLand?.(-1); return; }
      this.stone.position.copy(this.world.worldToLocal(p));
      this.stone.rotation.x += h * 14;
    }
  }

  /** it falls where it struck */
  private drop(p: THREE.Vector3): void {
    this.stone.position.copy(this.world.worldToLocal(p.clone().setY(0.05)));
  }

  dispose(): void {
    this.held.holder(null);
    this.world.remove(this.stone, this.dots, this.ring);
    if (this.ramu.punchClip === 'throw') this.ramu.punchClip = 'punch';
  }
}

function segDist(a: THREE.Vector3, b: THREE.Vector3, p: THREE.Vector3): number {
  _ab.subVectors(b, a);
  const l2 = _ab.lengthSq();
  const t = l2 > 0 ? Math.max(0, Math.min(1, _ap.subVectors(p, a).dot(_ab) / l2)) : 0;
  return _ap.copy(a).addScaledVector(_ab, t).distanceTo(p);
}

const _o = new THREE.Vector3(), _v = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _h = new THREE.Vector3();
const _ab = new THREE.Vector3(), _ap = new THREE.Vector3();
