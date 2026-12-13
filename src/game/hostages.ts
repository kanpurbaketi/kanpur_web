import * as THREE from 'three';
import { Rider } from '../player/rider';
import type { Targets } from '../player/gun';
import { findBone } from '../world/handProp';
import type { Person } from '../world/person';

/*
 Stage 2's hostages (plans/12-stage2-part2.md, 8): people held at gunpoint by the daakus.
   handsUp     their arms raised (no clip for it: both hands put up over the shoulders with the arm's IK, the palms
               forward), laid over whatever their clip has them doing; call after their update, every frame
   gunAt       a toz held at the hip in a man's right fist, its barrels on somebody (the daakus' leader at the sofas)
   Hostages    Lallan's bullets find them as they find anybody (Targets): a hostage shot is the story's to answer (onShot)
*/

const UP = new THREE.Vector3(0, 1, 0);
const riders = new WeakMap<Person, Rider>();
const rider = (p: Person) => { let r = riders.get(p); if (!r) riders.set(p, (r = new Rider(p.actor.root.children[0]))); return r; };
const _s = new THREE.Vector3(), _t = new THREE.Vector3(), _pole = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();

/** `p`'s hands up, `w` of the way (0..1) from where their clip has them */
export function handsUp(p: Person, w = 1): void {
  if (w <= 0) return;
  const r = rider(p), root = p.actor.root;
  root.updateMatrixWorld(true);
  _f.set(-Math.sin(p.facing), 0, -Math.cos(p.facing));
  _r.crossVectors(_f, UP);
  for (const side of ['Left', 'Right'] as const) {
    const arm = findBone(root, `${side}Arm`);
    if (!arm) continue;
    arm.getWorldPosition(_s);
    const out = side === 'Right' ? 1 : -1;
    // the hand a little above the head's height, out past the shoulder, a touch forward; the elbow out to the side and down
    _t.copy(_s).addScaledVector(UP, 0.5).addScaledVector(_r, out * 0.16).addScaledVector(_f, 0.1);
    _pole.copy(_s).addScaledVector(_r, out * 0.6).addScaledVector(UP, -0.1).addScaledVector(_f, -0.1);
    r.reach(side, _t, _pole, w);
    r.handTo(side, UP, _f, w);
  }
  root.updateMatrixWorld(true);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _h = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _x = new THREE.Vector3();

/** the toz (`gun`, a child of `world`) in `p`'s right fist, its barrels on `at` (world); after their update */
export function gunAt(p: Person, gun: THREE.Object3D, world: THREE.Object3D, at: THREE.Vector3): void {
  const hand = findBone(p.actor.root, 'RightHand');
  if (!hand) return;
  p.actor.root.updateMatrixWorld(true);
  hand.getWorldPosition(_h);
  _d.copy(at).sub(_h).normalize();
  _u.copy(UP).addScaledVector(_d, -_d.y).normalize();
  _m.makeBasis(_x.crossVectors(_u, _d), _u, _d);
  gun.position.copy(world.worldToLocal(_h.clone()));
  gun.quaternion.copy(world.getWorldQuaternion(_q).invert().multiply(_q2.setFromRotationMatrix(_m)));
}

/** people a bullet can hit who are not in the fight: the hostages */
export class Hostages implements Targets {
  /** a bullet of Lallan's in hostage `i` */
  onShot: (i: number) => void = () => {};
  constructor(readonly people: Person[]) {}

  shoot(o: THREE.Vector3, dir: THREE.Vector3, max: number): { i: number; t: number; head: boolean } | null {
    let best: { i: number; t: number; head: boolean } | null = null;
    const h2 = dir.x * dir.x + dir.z * dir.z, R = 0.24;
    if (h2 < 1e-6) return null;
    this.people.forEach((p, i) => {
      if (!p.visible) return;
      const P = p.position, cx = P.x - o.x, cz = P.z - o.z;
      const tc = (cx * dir.x + cz * dir.z) / h2;
      if (tc < 0 || tc > max) return;
      const mx = cx - dir.x * tc, mz = cz - dir.z * tc;
      if (mx * mx + mz * mz > R * R) return;
      const y = o.y + dir.y * tc - P.y;
      const tall = p.headPosition(_h) ? _h.y - P.y + 0.12 : 1.7;
      if (y < 0 || y > tall) return;
      if (!best || tc < best.t) best = { i, t: tc, head: y > tall * 0.85 };
    });
    return best;
  }

  shot(i: number): 'dead' | 'hurt' { this.onShot(i); return 'hurt'; }
  chestOf(i: number, out: THREE.Vector3): THREE.Vector3 { const P = this.people[i].position; return out.set(P.x, P.y + 1.3, P.z); }
  scare(): void {}
}

const _n = new THREE.Vector3(), _b = new THREE.Vector3();

/**
 `holder` with `held` in a headlock, walking with him: just behind him and as he faces, his left arm round the neck (the
 hand at the far side of the throat), the right fist's gun (`gun`, a child of `world`) at the temple. After both updates.
 `side`: m the holder stands out to the held one's right (his head out from behind, a shot at it to be had).
*/
export function headlock(holder: Person, held: Person, gun: THREE.Object3D, world: THREE.Object3D, moving: number, side = 0): void {
  _f.set(-Math.sin(held.facing), 0, -Math.cos(held.facing));
  _r.crossVectors(_f, UP);
  holder.position.set(held.position.x - _f.x * 0.36 + _r.x * side, held.position.y, held.position.z - _f.z * 0.36 + _r.z * side);
  holder.actor.root.rotation.y = held.facing;
  holder.driven = moving > 0.05 ? moving : null;
  if (!held.headPosition(_h)) return;
  holder.actor.root.updateMatrixWorld(true);
  const r = rider(holder);
  // the throat: under the chin, a little forward; the elbow out to the left, down
  _n.copy(_h).addScaledVector(UP, -0.17).addScaledVector(_f, 0.06).addScaledVector(_r, 0.05);
  const arm = findBone(holder.actor.root, 'LeftArm');
  if (arm) {
    arm.getWorldPosition(_s);
    _pole.copy(_s).addScaledVector(_r, -0.5).addScaledVector(UP, -0.3);
    r.reach('Left', _n, _pole, 1);
    r.handTo('Left', _r, _f.clone().negate(), 0.8);
  }
  // the gun at his right temple
  _b.copy(_h).addScaledVector(_r, 0.09);
  const rarm = findBone(holder.actor.root, 'RightArm');
  if (rarm) {
    rarm.getWorldPosition(_s);
    _t.copy(_h).addScaledVector(_r, 0.32).addScaledVector(_f, -0.05).addScaledVector(UP, 0.02);
    _pole.copy(_s).addScaledVector(_r, 0.5).addScaledVector(UP, -0.3);
    r.reach('Right', _t, _pole, 1);
  }
  holder.actor.root.updateMatrixWorld(true);
  gunAt(holder, gun, world, _b);
}

/** a man in a seat slumped over (shot): his spine and neck bent forward, `k` of the way (0..1); after his update */
export function slump(p: Person, k: number): void {
  if (k <= 0) return;
  for (const [name, a] of [['Spine', 0.35], ['Spine1', 0.35], ['Spine2', 0.25], ['Neck', 0.4], ['Head', 0.35]] as const) {
    const b = findBone(p.actor.root, name);
    if (b) b.rotateX(a * k);
  }
  p.actor.root.updateMatrixWorld(true);
}

/**
 Bones a story poses over someone's clip every frame (an arm held out, a lean): the mixer writes a bone only when its value
 changes, so under a clip that holds it still the last frame's posing would stay (and build up). begin() each frame,
 after their update and before posing: a bone the mixer left alone (still as end() saw it) goes back to the clip's pose.
 end() after posing.
*/
export class ClipGuard {
  private parts: { bone: THREE.Object3D; base: THREE.Quaternion; wrote: THREE.Quaternion }[] = [];
  constructor(root: THREE.Object3D, names: RegExp) {
    root.traverse((o) => { if (names.test(o.name)) this.parts.push({ bone: o, base: o.quaternion.clone(), wrote: new THREE.Quaternion(NaN, 0, 0, 0) }); });
  }
  begin(): void {
    for (const p of this.parts) { if (p.bone.quaternion.equals(p.wrote)) p.bone.quaternion.copy(p.base); p.base.copy(p.bone.quaternion); }
  }
  end(): void { for (const p of this.parts) p.wrote.copy(p.bone.quaternion); }
}
