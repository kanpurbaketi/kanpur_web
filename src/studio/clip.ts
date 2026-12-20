import * as THREE from 'three';

/*
 An animation as the studio keeps it (and as it goes to the database and back to the game): every bone's turn, frame
 by frame at 30 a second, and the hips' place. About 50-150 KB each. The game's rigs all stand on one skeleton (the
 Mixamo one: 65 bones on the players, 41 on the crowd, who have no fingers), so one of these plays on any of them: bones
 a body does not have are left out, and the hips' place is scaled to its size.
*/

export const FPS = 30;

export interface Clip {
  name: string;
  frames: number;
  /** the bones' node names (as three.js names them: mixamorigHips, ...) */
  bones: string[];
  /** frames * bones * 4: each bone's turn in its parent */
  rot: Float32Array;
  /** frames * 3: the hips' place in the model (m, at the size of the body it was made on) */
  hips: Float32Array;
  /** the hips' height at rest on the body it was made on (to scale `hips` to another body) */
  hipH: number;
  /** the frames that are keys in the editor */
  keys: number[];
}

export interface PackedClip { v: 1; name: string; frames: number; bones: string[]; rot: string; hips: string; hipH: number; keys: number[] }

const to64 = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const from64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function pack(c: Clip): PackedClip {
  const q = new Int16Array(c.rot.length);
  for (let i = 0; i < q.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, c.rot[i])) * 32767);
  const raw = (a: Float32Array | Int16Array) => to64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  return { v: 1, name: c.name, frames: c.frames, bones: c.bones, rot: raw(q), hips: raw(c.hips), hipH: c.hipH, keys: c.keys };
}

export function unpack(p: PackedClip): Clip {
  const q = new Int16Array(from64(p.rot).buffer), rot = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) rot[i] = q[i] / 32767;
  const hips = new Float32Array(from64(p.hips).buffer);
  if (rot.length !== p.frames * p.bones.length * 4 || hips.length !== p.frames * 3) throw new Error('The animation is damaged');
  return { name: p.name, frames: p.frames, bones: p.bones, rot, hips, hipH: p.hipH, keys: p.keys ?? [] };
}

export const seconds = (c: { frames: number }): number => (c.frames - 1) / FPS;
export const copyClip = (c: Clip, name = c.name): Clip => ({ ...c, name, bones: [...c.bones], rot: c.rot.slice(), hips: c.hips.slice(), keys: [...c.keys] });

/** the hips: the bone every other hangs from */
export const isHips = (n: string): boolean => /Hips$/.test(n);

/**
 * A three.js clip read off frame by frame on a body (`root`: its model, in its rest pose or any other: it is put back).
 * Bones the clip does not move keep their rest turn.
 */
export function sample(clip: THREE.AnimationClip, root: THREE.Object3D, name = clip.name): Clip {
  const bones: THREE.Bone[] = [];
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
  const rest = bones.map((b) => [b.position.clone(), b.quaternion.clone(), b.scale.clone()] as const);
  const hipsB = bones.find((b) => isHips(b.name));
  const hipH = hipsB ? hipsB.position.y : 1;
  const mixer = new THREE.AnimationMixer(root), action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
  const frames = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const rot = new Float32Array(frames * bones.length * 4), hips = new Float32Array(frames * 3);
  for (let f = 0; f < frames; f++) {
    mixer.setTime(Math.min(clip.duration - 1e-4, f / FPS));
    bones.forEach((b, i) => b.quaternion.toArray(rot, (f * bones.length + i) * 4));
    if (hipsB) hipsB.position.toArray(hips, f * 3);
  }
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  bones.forEach((b, i) => { b.position.copy(rest[i][0]); b.quaternion.copy(rest[i][1]); b.scale.copy(rest[i][2]); });
  return { name, frames, bones: bones.map((b) => b.name), rot, hips, hipH, keys: [] };
}

/** as a three.js clip for a body whose hips stand `hipH` high at rest (its own bones only: `has`) */
export function toThree(c: Clip, hipH = c.hipH, has?: (bone: string) => boolean): THREE.AnimationClip {
  const times = Float32Array.from({ length: c.frames }, (_, f) => f / FPS), B = c.bones.length;
  const tracks: THREE.KeyframeTrack[] = [];
  c.bones.forEach((bone, i) => {
    if (has && !has(bone)) return;
    const v = new Float32Array(c.frames * 4);
    for (let f = 0; f < c.frames; f++) for (let k = 0; k < 4; k++) v[f * 4 + k] = c.rot[(f * B + i) * 4 + k];
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, v));
    if (isHips(bone)) {
      const s = hipH / (c.hipH || 1), p = new Float32Array(c.frames * 3);
      for (let k = 0; k < p.length; k++) p[k] = c.hips[k] * s;
      tracks.push(new THREE.VectorKeyframeTrack(`${bone}.position`, times, p));
    }
  });
  return new THREE.AnimationClip(c.name, seconds(c), tracks);
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
/** the pose at `t` seconds put on a body's bones (by name), the hips scaled to it */
export function pose(c: Clip, t: number, bones: Map<string, THREE.Bone>, hipScale = 1): void {
  const x = Math.max(0, Math.min(c.frames - 1, t * FPS)), f0 = Math.min(c.frames - 2, Math.floor(x)), k = x - f0, B = c.bones.length;
  for (let i = 0; i < B; i++) {
    const b = bones.get(c.bones[i]);
    if (!b) continue;
    qa.fromArray(c.rot, (f0 * B + i) * 4); qb.fromArray(c.rot, ((f0 + 1) * B + i) * 4);
    b.quaternion.copy(qa).slerp(qb, k);
    if (isHips(c.bones[i])) {
      const a = f0 * 3, d = a + 3;
      b.position.set((c.hips[a] + (c.hips[d] - c.hips[a]) * k) * hipScale, (c.hips[a + 1] + (c.hips[d + 1] - c.hips[a + 1]) * k) * hipScale, (c.hips[a + 2] + (c.hips[d + 2] - c.hips[a + 2]) * k) * hipScale);
    }
  }
}

/** made longer or shorter: the same movement over `frames` frames */
export function resample(c: Clip, frames: number): Clip {
  frames = Math.max(2, Math.round(frames));
  const B = c.bones.length, rot = new Float32Array(frames * B * 4), hips = new Float32Array(frames * 3);
  for (let f = 0; f < frames; f++) {
    const x = (f / (frames - 1)) * (c.frames - 1), f0 = Math.min(c.frames - 2, Math.floor(x)), k = x - f0;
    for (let i = 0; i < B; i++) {
      qa.fromArray(c.rot, (f0 * B + i) * 4); qb.fromArray(c.rot, ((f0 + 1) * B + i) * 4);
      qa.slerp(qb, k).toArray(rot, (f * B + i) * 4);
    }
    for (let j = 0; j < 3; j++) hips[f * 3 + j] = c.hips[f0 * 3 + j] + (c.hips[(f0 + 1) * 3 + j] - c.hips[f0 * 3 + j]) * k;
  }
  const s = (frames - 1) / (c.frames - 1);
  return { ...c, frames, rot, hips, keys: [...new Set(c.keys.map((k) => Math.round(k * s)))] };
}

/** only the frames from `a` to `b` */
export function trim(c: Clip, a: number, b: number): Clip {
  a = Math.max(0, Math.min(c.frames - 2, a)); b = Math.max(a + 1, Math.min(c.frames - 1, b));
  const B = c.bones.length;
  return { ...c, frames: b - a + 1, rot: c.rot.slice(a * B * 4, (b + 1) * B * 4), hips: c.hips.slice(a * 3, (b + 1) * 3), keys: c.keys.filter((k) => k >= a && k <= b).map((k) => k - a) };
}

/** the other hand's: left and right bones changed over, every turn mirrored across the body's middle */
export function mirrored(c: Clip, name = c.name): Clip {
  const B = c.bones.length, out = copyClip(c, name);
  const other = c.bones.map((n) => c.bones.indexOf(n.includes('Left') ? n.replace('Left', 'Right') : n.includes('Right') ? n.replace('Right', 'Left') : n));
  for (let f = 0; f < c.frames; f++) {
    for (let i = 0; i < B; i++) {
      const from = (f * B + (other[i] < 0 ? i : other[i])) * 4, to = (f * B + i) * 4;
      out.rot[to] = c.rot[from]; out.rot[to + 1] = -c.rot[from + 1]; out.rot[to + 2] = -c.rot[from + 2]; out.rot[to + 3] = c.rot[from + 3];
    }
    out.hips[f * 3] = -c.hips[f * 3];
  }
  return out;
}
