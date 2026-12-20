import * as THREE from 'three';
import { copyClip, isHips, type Clip } from './clip';

/*
 Changing an animation by its keys. Every frame of a clip is kept: a change made at one moment is faded out to the keys
 on both sides of it (or carried through all of it), so whatever was not touched stays exactly as it was. Nothing here
 changes the clip it is given.
*/

export type Reach = 'keys' | 'all';
const smooth = (x: number): number => x * x * (3 - 2 * x);
const order = (a: Iterable<number>): number[] => [...new Set(a)].sort((x, y) => x - y);
const A = new THREE.Quaternion(), B = new THREE.Quaternion(), Q = new THREE.Quaternion(), ID = new THREE.Quaternion();

/** the bones a person is moved by (the fingers apart: `fingers`) */
const MAIN = /(Hips|Spine[12]?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase))$/;
const FINGER = /(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)[1-3]$/;
export const isMain = (n: string): boolean => MAIN.test(n);
export const isFinger = (n: string): boolean => FINGER.test(n);
const WORDS: Record<string, string> = { Hips: 'Hips', Spine: 'Lower back', Spine1: 'Middle back', Spine2: 'Chest', Neck: 'Neck', Head: 'Head', Shoulder: 'shoulder', Arm: 'upper arm', ForeArm: 'forearm', Hand: 'hand', UpLeg: 'thigh', Leg: 'shin', Foot: 'foot', ToeBase: 'toes' };
/** a bone's name in plain words */
export function boneWord(n: string): string {
  const s = n.replace(/^mixamorig:?/, '');
  const f = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([1-3])$/.exec(s);
  if (f) return `${f[1]} ${f[2] === 'Pinky' ? 'little finger' : f[2] === 'Thumb' ? 'thumb' : `${f[2].toLowerCase()} finger`} ${f[3]}`;
  const m = /^(Left|Right)(.+)$/.exec(s);
  return m ? `${m[1]} ${WORDS[m[2]] ?? m[2]}` : WORDS[s] ?? s;
}

// ---- keys
const found = new WeakMap<Clip, number[]>();
/** a clip's keys: the ones set in the studio, or (a clip never opened before) the frames that make its movement */
export function keysOf(c: Clip): number[] {
  if (c.keys.length) return c.keys;
  let k = found.get(c);
  if (!k) found.set(c, (k = findKeys(c)));
  return k;
}
/** the frames that make the movement: between two of them a straight turn is never more than `off` radians wrong */
export function findKeys(c: Clip, off = 0.16): number[] {
  const W = c.bones.length * 4, main = c.bones.map((n, i) => (isMain(n) ? i * 4 : -1)).filter((i) => i >= 0);
  const keys = new Set([0, c.frames - 1]);
  const split = (x: number, y: number): void => {
    let worst = off, at = -1;
    for (let f = x + 1; f < y; f++) {
      const k = (f - x) / (y - x);
      for (const i of main) {
        A.fromArray(c.rot, x * W + i); B.fromArray(c.rot, y * W + i); Q.fromArray(c.rot, f * W + i);
        const e = A.slerp(B, k).angleTo(Q);
        if (e > worst) { worst = e; at = f; }
      }
      let d = 0;
      for (let j = 0; j < 3; j++) d += (c.hips[x * 3 + j] * (1 - k) + c.hips[y * 3 + j] * k - c.hips[f * 3 + j]) ** 2;
      const e = (Math.sqrt(d) / (0.06 * c.hipH)) * off;      // (6% of the hips' height counts as much as the turn)
      if (e > worst) { worst = e; at = f; }
    }
    if (at > 0 && y - x > 3) { at = Math.max(x + 2, Math.min(y - 2, at)); keys.add(at); split(x, at); split(at, y); }
  };
  split(0, c.frames - 1);
  return order(keys);
}
export const around = (keys: number[], f: number): [number, number] => [keys.filter((k) => k < f).at(-1) ?? f, keys.find((k) => k > f) ?? f];
export function addKey(c: Clip, f: number): Clip { return { ...c, keys: order([...keysOf(c), f]) }; }

/** how much of a change made at frame `f` each frame takes: all of it at `f`, none at the keys beside it */
function weights(c: Clip, f: number, reach: Reach): Float32Array {
  const w = new Float32Array(c.frames);
  if (reach === 'all') return w.fill(1);
  const [a, b] = around(keysOf(c).filter((k) => k !== f), f);
  for (let g = 0; g < c.frames; g++) {
    if (g === f) w[g] = 1;
    else if (g < f && g > a) w[g] = smooth((g - a) / (f - a));
    else if (g > f && g < b) w[g] = smooth((b - g) / (b - f));
    // the first and the last frame have no key beyond them: a change there holds to the end
    if ((f === 0 && g === 0) || (f === c.frames - 1 && g === f)) w[g] = 1;
  }
  return w;
}

/** A pose: some bones' turns (in their parents) and, with the hips, their place. */
export interface Pose { rot: Record<string, number[]>; hips?: number[] }

/**
 * The pose at frame `f` changed to this one (only the bones given), faded to the keys beside it; `f` becomes a key.
 */
export function setPose(c: Clip, f: number, p: Pose, reach: Reach): Clip {
  const out = addKey(copyClip(c), f), w = weights(out, f, reach), W = c.bones.length;
  for (const [bone, q] of Object.entries(p.rot)) {
    const i = c.bones.indexOf(bone);
    if (i < 0) continue;
    A.fromArray(c.rot, (f * W + i) * 4); B.fromArray(q);
    const d = B.clone().multiply(A.invert());                    // the change, in the bone's parent
    if (Math.abs(d.w) > 0.999999) continue;
    for (let g = 0; g < c.frames; g++) {
      if (!w[g]) continue;
      Q.copy(ID).slerp(d, w[g]).multiply(A.fromArray(c.rot, (g * W + i) * 4)).normalize().toArray(out.rot, (g * W + i) * 4);
    }
  }
  if (p.hips) {
    const d = [0, 1, 2].map((j) => p.hips![j] - c.hips[f * 3 + j]);
    for (let g = 0; g < c.frames; g++) for (let j = 0; j < 3; j++) out.hips[g * 3 + j] += d[j] * w[g];
  }
  return out;
}

/** the pose at frame `f` of these bones (all of them if none are named) */
export function poseAt(c: Clip, f: number, bones?: string[]): Pose {
  const W = c.bones.length, rot: Record<string, number[]> = {};
  c.bones.forEach((n, i) => { if (!bones || bones.includes(n)) rot[n] = Array.from(c.rot.subarray((f * W + i) * 4, (f * W + i) * 4 + 4)); });
  const hips = !bones || bones.some(isHips) ? Array.from(c.hips.subarray(f * 3, f * 3 + 3)) : undefined;
  return { rot, hips };
}

/** without this key: the movement goes smoothly from the key before to the key after (the first and the last stay) */
export function deleteKey(c: Clip, f: number): Clip {
  const keys = keysOf(c);
  if (f <= 0 || f >= c.frames - 1 || !keys.includes(f)) return c;
  const out = copyClip(c), [a, b] = around(keys, f), W = c.bones.length;
  out.keys = keys.filter((k) => k !== f);
  for (let g = a + 1; g < b; g++) {
    const k = smooth((g - a) / (b - a));
    for (let i = 0; i < W; i++) {
      A.fromArray(c.rot, (a * W + i) * 4); B.fromArray(c.rot, (b * W + i) * 4);
      A.slerp(B, k).toArray(out.rot, (g * W + i) * 4);
    }
    for (let j = 0; j < 3; j++) out.hips[g * 3 + j] = c.hips[a * 3 + j] + (c.hips[b * 3 + j] - c.hips[a * 3 + j]) * k;
  }
  return out;
}

/** a key at another time, between its neighbours: the movement around it goes faster or slower */
export function moveKey(c: Clip, f: number, to: number): Clip {
  const keys = keysOf(c), [a, b] = around(keys, f);
  if (a === f || b === f || !keys.includes(f)) return c;
  to = Math.max(a + 1, Math.min(b - 1, Math.round(to)));
  if (to === f) return c;
  const out = copyClip(c), W = c.bones.length;
  out.keys = order(keys.map((k) => (k === f ? to : k)));
  for (let g = a + 1; g < b; g++) {
    const x = g <= to ? a + ((g - a) * (f - a)) / (to - a) : f + ((g - to) * (b - f)) / (b - to), f0 = Math.min(c.frames - 2, Math.floor(x)), k = x - f0;
    for (let i = 0; i < W; i++) {
      A.fromArray(c.rot, (f0 * W + i) * 4); B.fromArray(c.rot, ((f0 + 1) * W + i) * 4);
      A.slerp(B, k).toArray(out.rot, (g * W + i) * 4);
    }
    for (let j = 0; j < 3; j++) out.hips[g * 3 + j] = c.hips[f0 * 3 + j] + (c.hips[(f0 + 1) * 3 + j] - c.hips[f0 * 3 + j]) * k;
  }
  return out;
}

/** the end made the same as the start (for an animation that goes round and round), faded over the last key */
export function closeLoop(c: Clip): Clip {
  return setPose(c, c.frames - 1, poseAt(c, 0), 'keys');
}

// ---- a hand or a foot put somewhere: the two bones above it turned to reach
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _ax = new THREE.Vector3(), _ax2 = new THREE.Vector3();
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _r = new THREE.Quaternion();
const ang = (u: THREE.Vector3, v: THREE.Vector3): number => Math.acos(THREE.MathUtils.clamp(u.dot(v) / (u.length() * v.length() || 1), -1, 1));
/**
 * The limb `upper` > `lower` > `end` bent so that `end` is at `target` (world); the end keeps the way it was turned
 * (in the world) if `keep` is given.
 */
export function reach(upper: THREE.Object3D, lower: THREE.Object3D, end: THREE.Object3D, target: THREE.Vector3, keep?: THREE.Quaternion): void {
  upper.updateWorldMatrix(true, true);
  upper.getWorldPosition(_a); lower.getWorldPosition(_b); end.getWorldPosition(_c);
  const lab = _a.distanceTo(_b), lcb = _b.distanceTo(_c), lat = THREE.MathUtils.clamp(_a.distanceTo(target), 0.02 * (lab + lcb), (lab + lcb) * 0.999);
  const ac = _c.clone().sub(_a), ab = _b.clone().sub(_a), at = _t.copy(target).sub(_a), ba = _a.clone().sub(_b), bc = _c.clone().sub(_b);
  const acab0 = ang(ac, ab), babc0 = ang(ba, bc), acat0 = ang(ac, at);
  const acab1 = Math.acos(THREE.MathUtils.clamp((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat), -1, 1));
  const babc1 = Math.acos(THREE.MathUtils.clamp((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb), -1, 1));
  _ax.crossVectors(ac, ab);
  if (_ax.lengthSq() < 1e-8) _ax.set(1, 0, 0).applyQuaternion(lower.getWorldQuaternion(_qb));   // (a straight limb: it bends about its own side)
  _ax.normalize();
  _ax2.crossVectors(ac, at);
  upper.getWorldQuaternion(_qa); lower.getWorldQuaternion(_qb);
  const inA = _qa.clone().invert(), inB = _qb.clone().invert();
  const r0 = new THREE.Quaternion().setFromAxisAngle(_ax.clone().applyQuaternion(inA).normalize(), acab1 - acab0);
  const r1 = new THREE.Quaternion().setFromAxisAngle(_ax.clone().applyQuaternion(inB).normalize(), babc1 - babc0);
  upper.quaternion.multiply(r0);
  if (_ax2.lengthSq() > 1e-10) upper.quaternion.multiply(_r.setFromAxisAngle(_ax2.normalize().applyQuaternion(inA).normalize(), acat0));
  lower.quaternion.multiply(r1);
  if (keep) {
    upper.updateWorldMatrix(true, true);
    lower.getWorldQuaternion(_qb);
    end.quaternion.copy(_qb.invert().multiply(keep));
  }
}
