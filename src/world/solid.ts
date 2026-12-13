import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';

/*
 The game's rule: nothing passes through anything solid. Walls, sheets, tiles, posts, trunks, stalls stop a walker (and
 the camera, and, but for railings' gaps and cloth, a bullet); only what is plainly not solid lets him through: water,
 smoke, wind, leaves, grass, a curtain of light.

 A piece of the world that builds its own solid things says where they are on the object it adds to the scene:
   object.userData.solid = [[x, z, r, h?, base?], ...]   posts of half-size r (x, z in the object's own frame)
   object.userData.solidRings = [{ ring, h, base?, thin?, cam? }]   walls round (or along) these points
   object.userData.passable = true                        it is not solid (leaves, a banner overhead): the audit skips it
 and addSolids() hands every one of them to the collision world, wherever the object stands.
*/

/** a post: x, z (the object's frame), half-size r, top h (m above the ground; 10 by default), foot `base` */
export type Solid = [number, number, number, number?, number?];
export interface SolidRing { ring: [number, number][]; h: number; base?: number; thin?: boolean; cam?: boolean }

const v = new THREE.Vector3();

/** every solid thing tagged under `root` into the collision world (once each: a tagged object is marked done) */
export function addSolids(root: THREE.Object3D, world: CollisionWorld): number {
  let n = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const u = o.userData;
    if (u.solidDone || (!u.solid && !u.solidRings)) return;
    u.solidDone = true;
    const m = o.matrixWorld, sy = new THREE.Vector3().setFromMatrixScale(m).x;
    const yBase = v.setFromMatrixPosition(m).y;
    for (const [x, z, r, h = 10, base = 0] of (u.solid as Solid[] | undefined) ?? []) {
      v.set(x, 0, z).applyMatrix4(m);
      world.addPost(v.x, v.z, r * sy, yBase + h * sy, yBase + base * sy);
      n++;
    }
    for (const w of (u.solidRings as SolidRing[] | undefined) ?? []) {
      const ring = w.ring.map(([x, z]) => { v.set(x, 0, z).applyMatrix4(m); return [v.x, v.z] as [number, number]; });
      world.addWall(ring, yBase + w.h * sy, w.cam ?? true, yBase + w.h * sy, !!w.thin, yBase + (w.base ?? 0) * sy);
      n++;
    }
  });
  return n;
}
