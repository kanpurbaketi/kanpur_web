import * as THREE from 'three';
import type { Ramu } from '../../player/ramu';
import type { MapData } from '../../world/types';
import type { Director } from './director';
import type { StoryHooks } from './stage1';
import { RoadPath } from './roadPath';
import { Bandage } from '../../world/bandage';
import { buildEidgahRow } from '../../world/eidgahRow';
import { buildHome, HOME_DOOR, HOME_START } from '../../world/srinivasHome';

/*
 Stage 3, mission 3 (the user's map, 2026-12-09): home. After the thana, Harsh Nagar in the evening: Srinivas on his
 scooter on BS Park Lane, north-west of Palika Stadium, the thana's bandage on his left forearm. He rides down past the
 stadium's gates and under the metro, left into the lane by Ravi Jan Seva, to his house (src/world/srinivasHome.ts).
 There: off the scooter, to the red door. Stage passed.
*/
export async function stage3Home(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, scene: THREE.Object3D): Promise<void> {
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  // the bandage, put on the forearm each frame (after the clip)
  const bandage = new Bandage(ramu.root);
  scene.add(bandage.mesh);
  d.frame.add(() => bandage.update(scene));

  // the way home: from the start along the roads to the lane before the door
  const front: [number, number] = [HOME_DOOR[0], HOME_DOOR[1] - 3.6];
  const way = RoadPath.find(map.roads, [HOME_START, front]);
  const [sx, sz] = way ? way.point(4) : HOME_START;
  const sh = way ? way.heading(4) : 0.69;
  hooks.keepTrafficOff?.(sx, sz, 18);
  hooks.keepTrafficOff?.(front[0], front[1], 14);
  const bike = hooks.bike?.(sx, sz, sh, 'scooter') ?? null;
  if (bike) bike.mount?.();
  else ramu.standAt(sx, sz, 0);
  if (import.meta.env.DEV) (window as unknown as { __home: unknown }).__home = { bike, way, front };

  await d.scene(async () => {
    await d.wait(0.6);
    d.shot(d.front(ramu, { dist: 3.6, side: 1.3, drop: 0.3, fov: 40 }), 0);
    await d.say('srinivas', null, 'home1');
  });

  // ---- mission 3: home
  const at = (): [number, number] => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  for (;;) {
    let out = false;
    await d.mission(3, 'm.s3.home', [{
      at: front, hint: 'm.s3.home.h1',
      done: () => (out ||= !!hooks.knockedOut?.()) || Math.hypot(at()[0] - front[0], at()[1] - front[1]) < 9,
    }]);
    if (!out) break;
    await d.until(() => !hooks.knockedOut?.());
  }

  // ---- at the door
  const P = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);
  await d.scene(async () => {
    d.shot({ pos: P(HOME_DOOR[0] - 7, HOME_DOOR[1] - 9, 1.7), look: P(HOME_DOOR[0], HOME_DOOR[1], 1.6), fov: 44 }, 0);
    let [ox, oz] = at();
    if (bike?.on) {
      // in to the side of the lane before the house, off
      const x0 = bike.x, z0 = bike.z, h0 = bike.heading, tx = front[0] - 2.5, tz = front[1] + 0.6;
      const th = Math.atan2(tx - x0, tz - z0);
      await d.tween(1.2, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + (tx - x0) * e, z0 + (tz - z0) * e, h0 + Math.atan2(Math.sin(th - h0), Math.cos(th - h0)) * e); });
      [ox, oz] = bike.off() ?? [bike.x + Math.cos(bike.heading), bike.z - Math.sin(bike.heading)];
      ramu.standAt(ox, oz, 0);
      await d.wait(0.4);
    }
    // to the red door
    const dx = HOME_DOOR[0], dz = HOME_DOOR[1] - 0.55;
    const len = Math.hypot(dx - ox, dz - oz), ry = Math.atan2(-(dx - ox), -(dz - oz));
    await d.tween(Math.max(0.4, len / 1.3), (k) => ramu.sitAt(ox + (dx - ox) * k, 0, oz + (dz - oz) * k, ry, 'walk'));
    ramu.standUp(dx, dz, 0);
    ramu.faceTowards(HOME_DOOR[0], HOME_DOOR[1] + 2);
    // over his shoulder from the lane, the red door ahead (in front of him is the wall)
    d.shot({ pos: P(dx - 1.3, dz - 3.0, 1.75), look: P(dx + 0.1, dz + 0.6, 1.3), fov: 42 }, 0);
    await d.say('srinivas', null, 'home2');
    await d.fade(1, 1.2);
  });
  hooks.step(6);
  await d.fade(0, 0.8);
  await hooks.done('m.s3.home.done', true);
}
