import * as THREE from 'three';
import { gunInFist } from '../../player/gun';
import type { Ramu } from '../../player/ramu';
import { Rider } from '../../player/rider';
import { isTouch } from '../../ui/mobile';
import { makeActors, type RigName } from '../../world/actors';
import type { AtalGhat } from '../../world/atalGhat';
import { bouncerOn, kurtaOn } from '../../world/clothShell';
import { buildEidgahRow } from '../../world/eidgahRow';
import { LEVEL } from '../../world/ganga';
import { canvasTex } from '../../world/srinivasHome';
import { findBone } from '../../world/handProp';
import { setNightLevel } from '../../world/night';
import { Person } from '../../world/person';
import { buildPub, PUB } from '../../world/pub';
import { buildHome, HOME_DOOR } from '../../world/srinivasHome';
import type { MapData } from '../../world/types';
import { t, tk } from '../../i18n';
import { Brawler, Fists } from '../brawl';
import type { Shot } from './cutcam';
import type { Director } from './director';
import { audio, playSfx } from './sfx';
import { Tail, wearChappals } from './stage5b';
import type { StoryBike, StoryHooks } from './stage1';

/*
 Stage 5, after the ATM (the user's script, 2026-12-25): his day's work, the man on the motorcycle after him all the way.
   part 2, Atal Ghat (stage5Ghat)   mission 3's end: he rides in, parks, walks to the lifeguard's post at the top of the
                steps. His kurta off, he sits on the steps by his lifebuoy and watches the river: men bathing, women at the
                water with their thalis and diyas, a pandit under his umbrella. The day goes; at sunset the diyas go out on
                the water, the bells. The man on the motorcycle by the gate the while
   part 3, the pub by night (stage5Night)   he rides there; in by the staff door down the side, the changing room (black
                shirt, black trousers, black shoes), out to the door. The manager: twenty-one and over, the Aadhaar seen
     mission 4  the queue: each one's card; let in (E) or turn away (Q) by the age on it. Three wrong and it is again
     mission 5  a boy of twenty and his twelve friends; turned away. "Jaante ho humare papa kaun hain?" "Mummy se poochho
                yaar..." His gun at Srinivas's head, the manager off; "...mere peeche aa jao": round the back to the yard,
                the twelve in a ring round him, the gun at his head again. The fight: the ring comes at him three at a
                time, the boy shooting from the corners
     mission 6  home on his scooter; the man on the motorcycle sees the house and takes a picture of it
 Test starts (stages.ts): 6 the ghat; 7 the pub, from the start; 8 at the door, dressed; 9 the boy and his friends;
 10 the ride home.
*/

const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();

/** a heading (rotation.y) facing from a to b */
const faceTo = (ax: number, az: number, bx: number, bz: number): number => Math.atan2(-(bx - ax), -(bz - az));

/** a temple bell, struck */
function bell(vol = 0.12): void {
  try {
    const a = audio();
    for (const [f, g, s] of [[620, 1, 2.6], [1240, 0.45, 1.6], [1870, 0.25, 1.1], [2760, 0.12, 0.6]] as const) {
      const o = a.createOscillator(), v = a.createGain();
      o.frequency.value = f;
      v.gain.setValueAtTime(vol * g, a.currentTime);
      v.gain.exponentialRampToValueAtTime(0.0005, a.currentTime + s);
      o.connect(v).connect(a.destination);
      o.start(); o.stop(a.currentTime + s);
    }
  } catch { /* no sound yet */ }
}

/** a phone's shutter */
function click(): void {
  try {
    const a = audio();
    for (const [hz, at] of [[2600, 0], [1900, 0.07]] as const) {
      const o = a.createOscillator(), v = a.createGain();
      o.type = 'square'; o.frequency.value = hz;
      v.gain.setValueAtTime(0.035, a.currentTime + at);
      v.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + at + 0.05);
      o.connect(v).connect(a.destination);
      o.start(a.currentTime + at); o.stop(a.currentTime + at + 0.06);
    }
  } catch { /* no sound yet */ }
}

/** his kurta: on once his body has loaded (shown or not after) */
function kurtaOf(d: Director, ramu: Ramu): { worn(on: boolean): void } {
  let k: THREE.Object3D | null = null, want = true;
  const dress = (): void => { if (!k && ramu.skeleton) { k = kurtaOn(ramu.skeleton); if (k) k.visible = want; } if (k) d.frame.delete(dress); };
  d.frame.add(dress);
  return { worn(on: boolean) { want = on; if (k) k.visible = on; } };
}

// =============================================================================================== part 2: Atal Ghat

export async function stage5Ghat(d: Director, ramu: Ramu, ghat: AtalGhat, map: MapData, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  void map; void from;
  const world = hooks.solid?.() ?? null;
  const fy = (x: number, z: number, hint = 0.5): number => world?.floorAt(x, z, hint) ?? 0;
  const G = (u: number, v: number): [number, number] => ghat.at(u, v);
  // (the ghat's facings are a thing's, looking down +z; a person looks down -z: theirs to the river is the other way round)
  const objRiver = ghat.face(0, 1), river = objRiver + Math.PI;
  setNightLevel(0);

  // ---- the lifeguard's post: a big umbrella over a wooden chowki, the lifebuoy on its post, a coil of rope, the board
  const post = new THREE.Group();
  {
    const [px, pz] = G(19.5, -1.6);
    post.position.set(px, fy(px, pz), pz);
    post.rotation.y = objRiver;
    const wood = new THREE.MeshStandardMaterial({ color: '#7a5634', roughness: 0.85 });
    const chowki = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.9), wood); chowki.position.y = 0.45; post.add(chowki);
    for (const [x, z] of [[-0.62, -0.38], [0.62, -0.38], [-0.62, 0.38], [0.62, 0.38]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.07), wood); l.position.set(x, 0.22, z); post.add(l); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 8), new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: 0.6, roughness: 0.4 })); pole.position.y = 1.3; post.add(pole);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.5, 10, 1, true), [new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.8, side: THREE.DoubleSide })]);
    shade.position.y = 2.55; post.add(shade);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 10, 24), new THREE.MeshStandardMaterial({ color: '#f26a1b', roughness: 0.6 }));
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.079, 6, 4, 0.28), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.6 })); b.rotation.z = k * Math.PI / 2; ring.add(b); }
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8), wood); stand.position.set(0.95, 0.75, 0.2); post.add(stand);
    ring.position.set(0.95, 1.25, 0.28); post.add(ring);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 20), new THREE.MeshStandardMaterial({ color: '#b39a6a', roughness: 0.95 }));
    rope.rotation.x = Math.PI / 2; rope.position.set(-0.3, 0.52, 0.1); post.add(rope);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.4), new THREE.MeshStandardMaterial({ map: canvasTex(256, 112, (x) => {
      x.fillStyle = '#f4f1e6'; x.fillRect(0, 0, 256, 112); x.fillStyle = '#c8102e'; x.fillRect(0, 0, 256, 30);
      x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('गोताखोर • LIFEGUARD', 128, 22);
      x.fillStyle = '#1b2a4a'; x.font = 'bold 19px sans-serif'; x.fillText('गहरे पानी में न जाएँ', 128, 62); x.font = '16px sans-serif'; x.fillText('Do not go into deep water', 128, 92);
    }), roughness: 0.8 }));
    board.position.set(-0.95, 1.5, 0.16); board.rotation.y = Math.PI; post.add(board);
    const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), wood); bp.position.set(-0.95, 0.75, 0.18); post.add(bp);
    post.traverse((o) => { o.castShadow = true; });
    scene.add(post);
  }
  // where he sits: on the steps below the post, a little down, looking out at the river; his folded kurta beside him
  const seatU = 18, seatV = 1.75;
  const [sx, sz] = G(seatU, seatV);
  const seatY = fy(sx, sz, 0.2);
  const folded = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.26), new THREE.MeshStandardMaterial({ color: '#cdc4aa', roughness: 1 }));
  { const [x, z] = G(seatU + 0.75, seatV - 0.1); folded.position.set(x, fy(x, z, 0.2) + 0.04, z); folded.rotation.y = river + 0.2; folded.visible = false; scene.add(folded); }

  // ---- the people at the water: men bathing, women with their thalis, the pandit and one who has come to him
  const [bathers, women, [pandit, devotee]] = await Promise.all([
    makeActors('uncle', 4, false, ['uncle_b', 'uncle_d', 'uncle_f', 'uncle_c']), makeActors('aunty', 3), makeActors('uncle', 2, false, ['uncle_e', 'uncle_g'])]);
  const folk: Person[] = [];
  const put = (a: (typeof bathers)[number], u: number, v: number, y: number, ry: number): Person => {
    const [x, z] = G(u, v);
    const p = new Person(a, x, y, z, ry);
    scene.add(a.root);
    folk.push(p);
    return p;
  };
  const bath = bathers.map((a, i) => put(a, [-4, 1.5, 6.5, 11][i], 12.1 + (i % 2) * 0.9, LEVEL - 0.92, river + Math.PI + (i - 1.5) * 0.4));
  const ladies = women.map((a, i) => { const [x, z] = G([0.5, 2.0, 3.6][i], 10.15); return put(a, [0.5, 2.0, 3.6][i], 10.15, fy(x, z, -5.5), river); });
  const [px0, pz0] = G(-6, -3.4);
  const pandi = put(pandit, -6, -3.4, fy(px0, pz0), river);
  const dev = put(devotee, -6, -2.35, fy(px0, pz0), river + Math.PI);
  pandi.talkClip = null;
  // the pandit's chowki and his umbrella
  {
    const g = new THREE.Group();
    g.position.set(px0, fy(px0, pz0), pz0);
    g.rotation.y = objRiver;
    const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2c', roughness: 0.85 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.9), wood); top.position.y = 0.45; g.add(top);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.02, 0.92), new THREE.MeshStandardMaterial({ color: '#e8a020', roughness: 0.9 })); cloth.position.y = 0.5; g.add(cloth);
    for (const [x, z] of [[-0.55, -0.4], [0.55, -0.4], [-0.55, 0.4], [0.55, 0.4]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), wood); l.position.set(x, 0.22, z); g.add(l); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6), wood); pole.position.set(0.5, 1.25, 0.3); g.add(pole);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.55, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#f2efe4', roughness: 0.85, side: THREE.DoubleSide })); um.position.set(0.5, 2.5, 0.3); g.add(um);
    g.traverse((o) => { o.castShadow = true; });
    scene.add(g);
  }
  // the thalis and their diyas, at the water's edge before the women; and the diyas they will set on the river
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb347' });
  const diya = (): THREE.Group => {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.03, 10), new THREE.MeshStandardMaterial({ color: '#a8552c', roughness: 0.9 }));
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5).scale(1, 2, 1), flameMat);
    f.position.y = 0.04; g.add(cup, f);
    return g;
  };
  for (const [i, p] of ladies.entries()) {
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.025, 18), new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.85, roughness: 0.3 }));
    const fwd = new THREE.Vector3(-Math.sin(river), 0, -Math.cos(river));
    th.position.copy(p.position).addScaledVector(fwd, 0.45); th.position.y += 0.02;
    const dy = diya(); dy.position.copy(th.position); dy.position.y += 0.02;
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshStandardMaterial({ color: i % 2 ? '#ff8c1a' : '#e8c020', roughness: 0.9 }));
    flower.position.copy(th.position).add(new THREE.Vector3(0.07, 0.03, 0.05));
    scene.add(th, dy, flower);
  }
  const floats: { g: THREE.Group; v: THREE.Vector3; on: boolean }[] = [];
  const flow = new THREE.Vector3(ghat.a[0], 0, ghat.a[1]);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a6a2a', roughness: 0.9, side: THREE.DoubleSide }));
    const pet = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshStandardMaterial({ color: '#ff8c1a', roughness: 0.9 }));
    pet.position.set(0.05, 0.02, 0.03);
    const dy = diya(); dy.position.y = 0.01;
    g.add(leaf, pet, dy);
    const [x, z] = G(-1 + i * 0.85, 11.4 + (i % 3) * 0.35);
    g.position.set(x, LEVEL + 0.01, z);
    g.visible = false;
    scene.add(g);
    floats.push({ g, v: flow.clone().multiplyScalar(0.28 + (i % 4) * 0.05).add(new THREE.Vector3(ghat.n[0], 0, ghat.n[1]).multiplyScalar(0.06)), on: false });
  }
  const dusk = new THREE.PointLight('#ffb070', 0, 9, 1.6);
  { const [x, z] = G(2, 11); dusk.position.set(x, LEVEL + 0.6, z); scene.add(dusk); }

  // the bathers dip now and then; the women's hands at their thalis; the pandit talks
  let tt = 0;
  bath.forEach((p, i) => { p.hold(i % 2 ? 'idle_b' : 'idle'); p.talkClip = null; });
  ladies.forEach((p, i) => { p.hold(i === 1 ? 'recite' : 'floor_knees', 0.8); p.talkClip = null; });
  pandi.hold('sitting_talking', 0.8);
  dev.hold('idle_b');
  d.frame.add((dt) => {
    tt += dt;
    for (const p of folk) p.update(dt);
    bath.forEach((p, i) => {
      // a dip: down under and up again, now and then
      const ph = (tt * 0.23 + i * 0.37) % 1;
      p.position.y = LEVEL - 0.92 - (ph < 0.08 ? Math.sin((ph / 0.08) * Math.PI) * 0.75 : 0);
    });
    for (const f of floats) if (f.on) { f.g.position.addScaledVector(f.v, dt); f.g.position.y = LEVEL + 0.01 + Math.sin(tt * 2 + f.g.position.x) * 0.008; }
  });

  // ---- the scooter, and the man on the motorcycle
  const [scx, scz, sch] = ghat.spots.scooter;
  const bike: StoryBike | null = hooks.bike?.(scx, scz, sch, 'scooter') ?? null;
  const tail = await Tail.make(scene);
  d.frame.add((dt) => tail.update(dt));
  d.frame.add(wearChappals(ramu, scene));
  const kurta = kurtaOf(d, ramu);
  const [gx, gz] = ghat.spots.gate;
  const [pkx, pkz] = ghat.spots.parking;
  tail.visible = false;

  // ---- he rides in
  const way: [number, number][] = [G(4, -63), G(3, -50), G(-2, -45.5), [scx, scz]];
  await d.scene(async () => {
    if (bike) { bike.put(way[0][0], way[0][1], Math.atan2(way[1][0] - way[0][0], way[1][1] - way[0][1])); bike.mount?.(); }
    else ramu.standAt(scx, scz);
    // from beside where he parks: he comes in through the parking toward us, the camera turning with him
    const cam = P(...G(-7.5, -40.6), 1.65);
    const look = (x: number, z: number) => d.shot({ pos: cam, look: P(x, z, 0.9), fov: 46 }, 0);
    look(way[0][0], way[0][1]);
    await d.fade(0, 0.8);
    if (bike) {
      const lens = way.slice(1).map((p, i) => dist(p[0], p[1], way[i][0], way[i][1]));
      const total = lens.reduce((a, b) => a + b, 0);
      await d.tween(total / 4.5, (k) => {
        let s = k * total, i = 0;
        while (i < lens.length - 1 && s > lens[i]) { s -= lens[i]; i++; }
        const a = way[i], b = way[i + 1], f = Math.min(1, s / lens[i]);
        bike.put(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[0] - a[0], b[1] - a[1]));
        look(bike.x, bike.z);
      });
      const at = bike.off(scx, scz, sch);
      ramu.standAt(at?.[0] ?? scx + 1, at?.[1] ?? scz);
    }
    // the motorcycle after him, to the gate: he waits there
    tail.visible = true;
    tail.put(pkx, pkz, gx - pkx, gz - pkz);
    const [ix, iz] = G(3.5, -31);
    await d.tween(2.6, (k) => {
      const [ax, az, bx, bz, f] = k < 0.6 ? [pkx, pkz, gx, gz, k / 0.6] : [gx, gz, ix, iz, (k - 0.6) / 0.4];
      tail.x = ax + (bx - ax) * f; tail.z = az + (bz - az) * f;
      tail.dir.set(bx - ax, 0, bz - az).normalize();
    });
    tail.dir.set(sx - tail.x, 0, sz - tail.z).normalize();
    const th = new THREE.Vector3(); tail.headAt(th);
    d.shot({ pos: th.clone().addScaledVector(tail.dir, 2.2).add(new THREE.Vector3(0.8, 0.05, 0.4)), look: th.clone().setY(th.y - 0.04), fov: 36 }, 0);
    await d.wait(1.6);
  });
  ramu.faceTowards(sx, sz);
  ramu.yaw = ramu.facing;
  d.cam.release(0.6);

  // ---- mission 3, the rest of it: to his post
  const [pox, poz] = G(19.5, -2.8);
  if (import.meta.env.DEV) Object.assign(window, { __s5g: { post: [pox, poz], ghat, tail, bath, ladies } });
  await d.mission(3, 'm.s5.ghat', [{ at: [pox, poz], hint: 'm.s5.ghat.h3', done: () => dist(ramu.position.x, ramu.position.z, pox, poz) < 2.6 }]);

  // ---- the day at the ghat
  await d.scene(async () => {
    const [ax, az] = G(16.4, -0.7);
    const x0 = ramu.position.x, z0 = ramu.position.z, ry = faceTo(x0, z0, ax, az), len = dist(x0, z0, ax, az);
    if (len > 0.1) await d.tween(len / 1.2, (k) => { const x = x0 + (ax - x0) * k, z = z0 + (az - z0) * k; ramu.sitAt(x, fy(x, z), z, ry, 'walk'); });
    ramu.sitAt(ax, fy(ax, az), az, river, 'idle');
    // the kurta off
    d.shot({ pos: P(...G(13.6, 1.4), 1.55), look: P(ax, az, 1.2), fov: 42 }, 0);
    ramu.gesture('shirt_on');
    await d.wait(1.3);
    kurta.worn(false);
    folded.visible = true;
    await d.wait(1.0);
    // down a few steps to his place, and sits
    ramu.sitAt(sx, seatY, sz, river, 'sitting_talking');
    // (behind him and over his shoulder, out to the river: the camera up off the steps)
    const fwd = new THREE.Vector3(-Math.sin(river), 0, -Math.cos(river)), right = new THREE.Vector3(Math.cos(river), 0, -Math.sin(river));
    const behind = (back: number, side: number, up: number, out: number, fov: number): Shot => ({
      pos: P(sx, sz, seatY + up).addScaledVector(fwd, -back).addScaledVector(right, side),
      look: P(sx, sz, seatY + 0.2).addScaledVector(fwd, out), fov });
    d.shot(behind(2.4, 1.1, 2.0, 7, 46), 0, new THREE.Vector3(0.04, 0, 0));
    await d.wait(3.0);
    // the river: the bathers, the women at the water, the pandit
    { const b = bath[1].position; d.shot({ pos: P(...G(4, 8.8), LEVEL + 1.6), look: P(b.x, b.z, LEVEL + 0.5), fov: 38 }, 0, new THREE.Vector3(0.05, 0, 0)); }
    await d.wait(2.6);
    d.shot(d.front(ladies[0], { dist: 2.0, side: 0.8, up: 0, drop: 0.5, fov: 40 }), 0);
    bell(0.06);
    await d.wait(2.6);
    d.shot({ pos: P(...G(-5.0, -1.2), fy(px0, pz0) + 1.7), look: P(px0, pz0, fy(px0, pz0) + 0.95), fov: 40 }, 0, new THREE.Vector3(0.02, 0, 0.02));
    await d.wait(2.2);
    // the man at the gate, watching him
    const th = new THREE.Vector3(); tail.headAt(th);
    d.shot(d.front(tail.man, { dist: 3.2, side: 1.0, drop: 0.1, fov: 34 }), 0);
    await d.wait(1.4);
    { const side = new THREE.Vector3().crossVectors(tail.dir, UP).normalize(); d.shot({ pos: th.clone().addScaledVector(tail.dir, -0.7).addScaledVector(side, 0.55).add(new THREE.Vector3(0, 0.12, 0)), look: P(sx, sz, seatY + 1.0), fov: 20 }, 0); }
    await d.wait(2.0);
    // the day goes: the sun down over the river, the lamps on
    d.shot(behind(3.4, -0.8, 2.3, 40, 52), 0, new THREE.Vector3(0.1, 0, 0));
    await d.tween(d.skipped ? 0 : 7.5, (k) => setNightLevel(0.55 * k));
    setNightLevel(0.55);
    // the diyas on the water, the bells
    for (const f of floats) { f.on = true; f.g.visible = true; }
    dusk.intensity = 6;
    d.shot({ pos: P(...G(-3.2, 12.6), LEVEL + 0.85), look: P(...G(4.5, 11.0), LEVEL + 0.5), fov: 46 }, 0, new THREE.Vector3(0.06, 0, 0));
    for (let i = 0; i < 4; i++) { if (!d.skipped) bell(0.1); await d.wait(0.9); }
    d.shot({ pos: P(sx, sz, seatY + 1.2).add(new THREE.Vector3(Math.cos(river), 0, -Math.sin(river)).multiplyScalar(1.9)).add(new THREE.Vector3(-Math.sin(river), 0, -Math.cos(river)).multiplyScalar(1.2)), look: P(sx, sz, seatY + 0.9), fov: 40 }, 0);
    await d.wait(2.4);
    await d.fade(1, 1.2);
  });
  setNightLevel(0.55);
  hooks.step(3);
  await hooks.passed?.('m.s5.ghat.done');
  hooks.nextPart?.();
}

// =============================================================================================== part 3: the pub by night

/** a pistol: a slide over a frame, a grip (its origin in the fist, the barrel along +z) */
function pistol(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#202225', roughness: 0.4, metalness: 0.8 });
  const grip = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.8 });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.03, 0.18), steel); slide.position.set(0, 0.04, 0.07);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.13), steel); frame.position.set(0, 0.018, 0.05);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.1, 0.034), grip); handle.position.set(0, -0.025, -0.005); handle.rotation.x = -0.25;
  g.add(slide, frame, handle);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

/** someone in the queue: their name and birthday as on their card */
interface Guest { p: Person; name: string; dob: Date; male: boolean; seed: number }

/** age in whole years on `today` */
const ageOn = (dob: Date, today: Date): number => {
  let a = today.getFullYear() - dob.getFullYear();
  if (today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) a--;
  return a;
};
/** a birthday `years` years and `days` days before today (days < 0: the birthday is still to come this year) */
const born = (today: Date, years: number, days: number): Date => { const d = new Date(today.getFullYear() - years, today.getMonth(), today.getDate()); d.setDate(d.getDate() - days); return d; };
const fmt = (d: Date): string => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

/** the card (made up: no emblem, the number hidden but its last four) */
function cardCanvas(g: { name: string; dob: Date; male: boolean; seed: number }): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 520; c.height = 328;
  const x = c.getContext('2d')!;
  const r = (k: number) => { const s = Math.sin((g.seed + k) * 127.1) * 43758.5453; return s - Math.floor(s); };
  x.fillStyle = '#fbfaf5'; x.beginPath(); x.roundRect(0, 0, 520, 328, 18); x.fill();
  // the header bands
  x.fillStyle = '#f29a2e'; x.fillRect(0, 0, 520, 18);
  x.fillStyle = '#ffffff'; x.fillRect(0, 18, 520, 14);
  x.fillStyle = '#2e8b3a'; x.fillRect(0, 32, 520, 10);
  x.fillStyle = '#1b2a4a'; x.font = 'bold 30px sans-serif'; x.fillText('आधार', 24, 82); x.font = 'bold 24px sans-serif'; x.fillText('Aadhaar', 120, 82);
  // a faint guilloche behind
  x.strokeStyle = 'rgba(200,120,60,0.12)';
  for (let i = 0; i < 18; i++) { x.beginPath(); x.ellipse(360, 200, 40 + i * 9, 20 + i * 5, 0.3, 0, 7); x.stroke(); }
  // the photo: a face, shoulders
  x.fillStyle = '#dfe4ea'; x.fillRect(24, 104, 128, 156);
  const skin = `hsl(${24 + r(1) * 8},${38 + r(2) * 14}%,${44 + r(3) * 16}%)`;
  x.fillStyle = g.male ? `hsl(${210 + r(4) * 40},30%,${30 + r(5) * 25}%)` : `hsl(${300 + r(4) * 60},40%,${40 + r(5) * 20}%)`;
  x.beginPath(); x.ellipse(88, 262, 58, 46, 0, Math.PI, 0); x.fill();
  x.fillStyle = skin; x.fillRect(78, 196, 20, 22);
  x.beginPath(); x.ellipse(88, 170, 30, 37, 0, 0, 7); x.fill();
  x.fillStyle = '#1a1410';
  if (g.male) { x.beginPath(); x.ellipse(88, 140, 31, 15, 0, Math.PI, 0); x.fill(); }
  else { x.beginPath(); x.ellipse(88, 150, 34, 30, 0, Math.PI * 1.05, -0.05); x.fill(); x.fillRect(56, 150, 10, 60); x.fillRect(110, 150, 10, 60); }
  // the lines
  x.fillStyle = '#222'; x.font = '18px sans-serif';
  x.fillText('नाम / Name', 176, 126); x.font = 'bold 24px sans-serif'; x.fillText(g.name, 176, 154);
  x.font = '18px sans-serif'; x.fillText('जन्म तिथि / DOB', 176, 192); x.font = 'bold 26px sans-serif'; x.fillStyle = '#b3121e'; x.fillText(fmt(g.dob), 176, 222);
  x.fillStyle = '#222'; x.font = '18px sans-serif'; x.fillText(g.male ? 'पुरुष / Male' : 'महिला / Female', 176, 254);
  x.fillStyle = '#1b2a4a'; x.font = 'bold 30px monospace'; x.fillText(`XXXX XXXX ${String(1000 + Math.floor(r(6) * 8999))}`, 120, 306);
  x.strokeStyle = '#c9c4b4'; x.lineWidth = 3; x.beginPath(); x.roundRect(1.5, 1.5, 517, 325, 17); x.stroke();
  return c;
}

/** the door's box: the card, today's date, the two buttons. `ask` shows one and waits for the choice */
class DoorBox {
  private el: HTMLElement;
  private cardHost: HTMLElement;
  private pick: ((v: 'in' | 'out') => void) | null = null;
  /** the card being looked at (test scripts) */
  current: { name: string; dob: Date } | null = null;
  private onKey = (e: KeyboardEvent): void => {
    if (!this.pick || e.repeat) return;
    if (e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); this.choose('in'); }
    else if (e.code === 'KeyQ') { e.preventDefault(); e.stopPropagation(); this.choose('out'); }
  };
  constructor(today: Date) {
    if (!document.getElementById('door-css')) {
      const st = document.createElement('style'); st.id = 'door-css';
      st.textContent = `
  .door-box { position: fixed; left: 50%; bottom: 13vh; transform: translateX(-50%); display: none; gap: 16px; align-items: center; padding: 14px 16px; border-radius: 14px; background: rgba(8,10,14,.72); color: #fff; font: 600 14px system-ui, sans-serif; z-index: 30; box-shadow: 0 8px 28px rgba(0,0,0,.45); }
  .door-box.on { display: flex; }
  .door-box canvas { width: min(46vw, 300px); height: auto; border-radius: 10px; display: block; }
  .door-box .side { display: flex; flex-direction: column; gap: 10px; min-width: 150px; }
  .door-box .today { font-size: 13px; opacity: .85; }
  .door-box .today b { font-size: 17px; color: #ffd36a; display: block; }
  .door-box button { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 10px; border: 1.5px solid rgba(255,255,255,.45); background: rgba(255,255,255,.08); color: #fff; font: 700 14px system-ui, sans-serif; cursor: pointer; touch-action: none; }
  .door-box button.in { border-color: #4cc36a; } .door-box button.out { border-color: #e2584a; }
  .door-box button:active { background: rgba(255,255,255,.3); }
  .door-box kbd { font: 700 12px system-ui; padding: 2px 7px; border-radius: 5px; background: rgba(255,255,255,.18); }
  @media (max-width: 640px) { .door-box { bottom: 22vh; gap: 10px; padding: 10px; } .door-box .side { min-width: 120px; } }`;
      document.head.appendChild(st);
    }
    this.el = document.createElement('div');
    this.el.className = 'door-box';
    this.cardHost = document.createElement('div');
    const side = document.createElement('div'); side.className = 'side';
    const today_ = document.createElement('div'); today_.className = 'today';
    today_.innerHTML = `${t('door.today')}<b>${fmt(today)}</b>${t('door.rule')}`;
    const mk = (cls: 'in' | 'out', key: string, label: string): HTMLButtonElement => {
      const b = document.createElement('button'); b.className = cls;
      b.innerHTML = `${isTouch ? '' : `<kbd>${key}</kbd>`}<span>${label}</span>`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.choose(cls); });
      return b;
    };
    side.append(today_, mk('in', 'E', t('door.in')), mk('out', 'Q', t('door.out')));
    this.el.append(this.cardHost, side);
    document.body.appendChild(this.el);
    addEventListener('keydown', this.onKey, true);
  }
  private choose(v: 'in' | 'out'): void { const f = this.pick; this.pick = null; this.current = null; this.el.classList.remove('on'); f?.(v); }
  ask(g: { name: string; dob: Date; male: boolean; seed: number }): Promise<'in' | 'out'> {
    this.cardHost.replaceChildren(cardCanvas(g));
    this.current = g;
    this.el.classList.add('on');
    return new Promise((res) => { this.pick = res; });
  }
  /** shut without a choice (a skip) */
  close(): void { this.pick = null; this.el.classList.remove('on'); }
  dispose(): void { this.close(); removeEventListener('keydown', this.onKey, true); this.el.remove(); }
}

/** the boy with the gun: away from Srinivas to the yard's corners, shooting; hit, he runs off to another corner */
/** the gun arm up and out: the pistol clip held still where the arm is straight, which the person's own update keeps */
function aim(p: Person): void {
  if (!p.actor.has('shotting_pistol')) return;
  p.talkClip = null;   // talking would play the yell over the held arm (and start the clip again from 0 after)
  p.hold('shotting_pistol', 0, 0.15);
  p.actor.holdAt('shotting_pistol', 0.9, 0.15);
}

class Gunman {
  state: 'shoot' | 'reel' | 'run' | 'out' = 'shoot';
  hp = 3;
  private fireT = 1.6;
  private t = 0;
  private aimed = 0;
  private posed = false;
  constructor(readonly p: Person, private me: Ramu, private corners: [number, number][], private fire: (hit: boolean) => void, private onDown: () => void) {}
  get out(): boolean { return this.state === 'out'; }
  get fighting(): boolean { return this.state !== 'out'; }
  /** aiming now (the gun up) */
  get aiming(): boolean { return this.state === 'shoot' && !this.p.walking; }
  private far(): [number, number] {
    const r = this.me.position;
    let best = this.corners[0], bd = -1;
    for (const c of this.corners) { const dd = dist(c[0], c[1], r.x, r.z) - 0.4 * dist(c[0], c[1], this.p.position.x, this.p.position.z); if (dd > bd) { bd = dd; best = c; } }
    return best;
  }
  struck(): void {
    if (this.state === 'out') return;
    this.hp--;
    this.p.faceTowards(this.me.position.x, this.me.position.z);
    if (this.hp <= 0) { this.p.gesture('fall', `gm${Math.random()}`, 99); this.state = 'out'; this.onDown(); return; }
    this.p.gesture(Math.random() < 0.5 ? 'hit2' : 'hit', `gh${Math.random()}`, 0.7);
    this.state = 'reel'; this.t = 0.7;
  }
  update(dt: number): void {
    const p = this.p, r = this.me.position;
    const d = dist(p.position.x, p.position.z, r.x, r.z);
    this.t -= dt;
    switch (this.state) {
      case 'reel':
        if (this.t <= 0) { const [x, z] = this.far(); p.walkTo(x, z, 3.4); this.state = 'run'; }
        break;
      case 'run':
        if (!p.walking) { this.state = 'shoot'; this.fireT = 0.9 + Math.random() * 0.6; }
        break;
      case 'shoot': {
        // too near: off to the corner furthest from him
        if (d < 3.2 && !p.walking) { const [x, z] = this.far(); if (dist(x, z, p.position.x, p.position.z) > 2) { p.walkTo(x, z, 3.2); this.state = 'run'; break; } }
        p.faceTowards(r.x, r.z);
        if (!this.posed) { aim(p); this.posed = true; }
        this.aimed = Math.min(1, this.aimed + dt * 3);
        if ((this.fireT -= dt) <= 0 && this.aimed >= 1) {
          this.fireT = 2.2 + Math.random() * 1.3;
          this.fire(Math.random() < (d < 8 ? 0.5 : 0.32));
        }
        break;
      }
    }
    if (this.state !== 'shoot') { this.aimed = 0; this.posed = false; }
    p.update(dt);
  }
}

export async function stage5Night(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  void map;
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  const pub = buildPub(solid);
  scene.add(pub.group);
  d.frame.add((dt) => { const e = new THREE.Vector3(); d.camera.getWorldPosition(e); pub.update(dt, e); });
  const today = new Date();

  // ---- his clothes: the kurta he comes in, the bouncer's black
  const kurta = kurtaOf(d, ramu);
  let black: THREE.Object3D | null = null, inBlack = from === 8 || from === 9;
  const dress = (): void => { if (!black && ramu.skeleton) black = bouncerOn(ramu.skeleton); if (black) { black.visible = inBlack; d.frame.delete(dress); } };
  d.frame.add(dress);
  const wearBlack = (on: boolean): void => { inBlack = on; kurta.worn(!on); if (black) black.visible = on; };
  wearBlack(inBlack);
  d.frame.add(wearChappals(ramu, scene, () => !inBlack));

  // ---- the cast: the manager, the queue, the boy and his twelve, the man on the motorcycle, the wife at home
  const QLOOKS: [RigName, string][] = [['boy', 'college_boy_b'], ['girl', 'college_girl_b'], ['boy', 'college_boy_c'], ['girl', 'college_girl_c'], ['boy', 'college_boy_e'], ['girl', 'college_girl_d'], ['boy', 'college_boy_g'], ['boy', 'college_boy_f']];
  const GLOOKS = ['college_boy_h', 'college_boy_i', 'college_boy_j', 'college_boy_d', 'college_boy_e', 'college_boy_b', 'college_boy_g', 'college_boy_c', 'college_boy_f', '', 'college_boy_h', 'college_boy_j'];
  const [[ma], qb, qg, [la], ga, tail, [wa]] = await Promise.all([
    makeActors('uncle', 1, false, ['uncle_d']),
    makeActors('boy', 5, false, QLOOKS.filter((q) => q[0] === 'boy').map((q) => q[1])),
    makeActors('girl', 3, false, QLOOKS.filter((q) => q[0] === 'girl').map((q) => q[1])),
    makeActors('boy', 1, false, ['']),
    makeActors('boy', 12, false, GLOOKS),
    Tail.make(scene), makeActors('aunty', 1)]);
  const people: Person[] = [];
  const mk = (a: (typeof qb)[number], at: [number, number], ry: number): Person => {
    scene.add(a.root);
    const p = new Person(a, at[0], 0, at[1], ry);
    if (solid) p.solid = solid;
    people.push(p);
    return p;
  };
  const manager = mk(ma, PUB.manager, PUB.managerRy);
  manager.talkClip = 'talk';
  const NAMES: [string, boolean, number, number][] = [
    // name, male, years, days since the last birthday (< 0: still to come)
    ['Rohit Verma', true, 24, 95], ['Ananya Mishra', false, 22, 40], ['Kunal Saxena', true, 19, 120], ['Pooja Yadav', false, 21, 4],
    ['Aman Tiwari', true, 21, -6], ['Sneha Gupta', false, 26, 200], ['Rahul Awasthi', true, 17, 60], ['Vikas Pandey', true, 30, 15],
  ];
  // (in the queue's order: boys and girls as the looks above)
  let bi = 0, gi = 0;
  const guests: Guest[] = NAMES.map(([name, male, years, days], i) => {
    const a = male ? qb[bi++] : qg[gi++];
    return { p: mk(a, PUB.queue(i), PUB.queueRy), name, dob: born(today, years, days), male, seed: 11 + i * 7 };
  });
  const lead = mk(la, PUB.at(40, 7.2), PUB.queueRy);
  const gang = ga.map((a, i) => mk(a, PUB.at(42 + (i % 4) * 0.9, 6.6 + Math.floor(i / 4) * 0.8), PUB.queueRy));
  const leadCard = { name: 'Aryan Shukla', dob: born(today, 21, -130), male: true, seed: 97 };
  for (const p of [lead, ...gang]) p.visible = false;
  const wife = new Person(wa, HOME_DOOR[0] - 0.15, 0, HOME_DOOR[1] - 0.55, 0);
  wife.talkClip = 'talk';
  scene.add(wa.root);
  people.push(wife);
  /** in the fight the brawlers and the boy update their own */
  let fightOn = false;
  d.frame.add((dt) => { for (const p of people) if (p.visible && !(fightOn && (p === lead || gang.includes(p)))) p.update(dt); tail.update(dt); });
  tail.put(PUB.tail[0], PUB.tail[1], PUB.door[0] - PUB.tail[0], PUB.door[1] - PUB.tail[1]);

  // ---- the boy's pistol in his right fist
  const gun = pistol();
  gun.visible = false;
  scene.add(gun);
  const grip = { rig: new Rider(lead.actor.root.children[0]), hand: findBone(lead.actor.root, 'RightHand'), arm: findBone(lead.actor.root, 'RightForeArm'), index: findBone(lead.actor.root, 'RightHandIndex1'), fwd: new THREE.Vector3(0, 0, 1), held: false };
  d.frame.add(() => {
    gun.visible = grip.held && lead.visible;
    if (!gun.visible || !grip.hand) return;
    lead.actor.root.updateMatrixWorld(true);
    grip.rig.grip('Right', 1);
    const f = gunInFist(grip.rig, grip.hand, grip.index);
    if (!f) return;
    const fwd = grip.arm ? grip.hand.getWorldPosition(_a).sub(grip.arm.getWorldPosition(_b)).normalize() : f.fwd;
    const up = _b.set(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize();
    gun.position.copy(f.fist);
    gun.quaternion.setFromRotationMatrix(_m.makeBasis(new THREE.Vector3().crossVectors(up, fwd), up, fwd));
    grip.fwd.copy(fwd);
  });
  const flash = new THREE.PointLight('#ffd9a0', 0, 7, 1.5);
  scene.add(flash);
  let flashT = 0;
  d.frame.add((dt) => { flashT = Math.max(0, flashT - dt); flash.intensity = flashT > 0 ? 60 : 0; });
  const bang = (): void => { flash.position.copy(gun.position).addScaledVector(grip.fwd, 0.25); flashT = 0.07; void playSfx('shot', 0.9); };

  // ---- his scooter on the forecourt
  const bike: StoryBike | null = hooks.bike?.(PUB.scooter[0], PUB.scooter[1], Math.atan2(PUB.u[0], PUB.u[1]), 'scooter') ?? null;
  const here = (): [number, number] => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  const near = (p: [number, number], r: number) => dist(here()[0], here()[1], p[0], p[1]) < r;
  hooks.keepTrafficOff?.(HOME_DOOR[0] + 2.6, HOME_DOOR[1] - 2.0, 10);
  for (let sk = 1; sk <= 37; sk += 6) hooks.keepTrafficOff?.(...PUB.at(sk, 9.0), 4.2);

  /** he walks (a scene moves him) to a place, and stands facing `face` (or the way he came) */
  const walkMe = async (to: [number, number], face?: number, speed = 1.3, y = 0): Promise<void> => {
    const x0 = ramu.position.x, z0 = ramu.position.z, dx = to[0] - x0, dz = to[1] - z0, len = Math.hypot(dx, dz);
    const ry = Math.atan2(-dx, -dz);
    if (len > 0.05) await d.tween(Math.max(0.3, len / speed), (k) => ramu.sitAt(x0 + dx * k, y, z0 + dz * k, ry, 'walk'));
    ramu.sitAt(to[0], y, to[1], face ?? ry, 'idle');
  };
  const walkP = async (p: Person, to: [number, number], speed = 1.5): Promise<void> => {
    p.walkTo(to[0], to[1], speed);
    await d.until(() => !p.walking || d.skipped);
    p.place(to[0], to[1]);
  };
  const atPost = (): void => ramu.sitAt(PUB.post[0], 0, PUB.post[1], PUB.postRy, 'guard_stand');
  const doorCam = (): Shot => ({ pos: P(...PUB.at(13.0, 5.3), 1.8), look: P(...PUB.at(17.4, 8.1), 1.3), fov: 46 });
  /** the one at the door, from beside the door (over Srinivas's right shoulder, the face three-quarters on) */
  const guestCU = (): Shot => ({ pos: P(...PUB.at(18.1, 9.0), 1.62), look: P(...PUB.check, 1.52), fov: 36 });
  /** Srinivas at the door, from the forecourt */
  const meCU = (): Shot => ({ pos: P(...PUB.at(17.9, 6.0), 1.58), look: P(...PUB.post, 1.55), fov: 36 });
  const box = new DoorBox(today);
  let gunman: Gunman | null = null;
  if (import.meta.env.DEV) Object.assign(window, { __s5n: { PUB, pub, box, today, guests, lead, gang, manager, tail, bike, HOME_DOOR, get gunman() { return gunman; } } });

  // =========================================================== the pub: in by the staff door, the changing room
  if (from <= 7) {
    ramu.standAt(PUB_SPAWN_OFF[0], PUB_SPAWN_OFF[1]);
    await d.scene(async () => {
      d.shot({ pos: P(...PUB.at(4, -9), 2.2), look: P(...PUB.at(19, 9.5), 3.2), fov: 46 }, 0, new THREE.Vector3(0.1, 0, 0.05));
      await d.fade(0, 1.0);
      await d.wait(2.4);
      d.shot({ pos: P(...PUB.at(12, 3.5), 1.7), look: P(...PUB.at(20, 8.5), 1.5), fov: 44 }, 0);
      await d.wait(1.8);
    });
    ramu.faceTowards(PUB.mouth[0], PUB.mouth[1]);
    ramu.yaw = ramu.facing;
    d.cam.release(0.6);
    await d.mission(4, 'm.s5.door', [
      { at: PUB.mouth, hint: 'm.s5.door.h1', done: () => near(PUB.mouth, 2.6) || near(PUB.staffFront, 2.0) },
      { at: PUB.staffFront, hint: 'm.s5.door.h1', done: () => near(PUB.staffFront, 1.6) },
    ]);
    await d.scene(async () => {
      await walkMe(PUB.staffFront, PUB.staffRy + Math.PI, 1.2);
      d.shot({ pos: P(...PUB.at(33.6, 16.5), 1.7), look: P(...PUB.staff, 1.3), fov: 46 }, 0);
      await d.wait(0.8);
      await d.fade(1, 0.5);
      // the changing room
      // (in the room's own frame: the lockers along -z, the mirror on the +z wall; a person faces -z at the room's own heading)
      const R = pub.room;
      R.group.visible = true;
      const locker = R.at(-0.55, 0, -0.95), mirror = R.at(0.9, 0, 0.95);
      ramu.sitAt(locker.x, locker.y, locker.z, R.ry, 'idle');
      d.shot({ pos: R.at(1.0, 1.6, 0.9), look: R.at(-0.55, 1.15, -1.3), fov: 46 }, 0);
      await d.fade(0, 0.5);
      ramu.gesture('take');
      await d.wait(1.4);
      d.shot({ pos: R.at(1.7, 1.45, -0.1), look: R.at(-0.55, 1.1, -0.9), fov: 44 }, 0);
      ramu.gesture('shirt_on');
      await d.wait(1.2);
      wearBlack(true);
      await d.wait(1.4);
      ramu.sitAt(mirror.x, mirror.y, mirror.z, R.ry + Math.PI, 'idle');
      d.shot({ pos: R.at(0.85, 1.58, 1.65), look: R.at(0.9, 1.5, 0.5), fov: 42 }, 0);
      await d.wait(1.8);
      await d.fade(1, 0.5);
      R.group.visible = false;
      ramu.standUp(PUB.post[0], PUB.post[1], 0);
    });
    wearBlack(true);
    pub.room.group.visible = false;
  }

  // =========================================================== mission 4: the door
  if (from <= 8) {
    await d.scene(async () => {
      atPost();
      manager.lookAt(ramu);
      d.shot({ pos: P(...PUB.at(19.5, 4.6), 1.6), look: P(...PUB.at(18.6, 9.0), 1.45), fov: 40 }, 0);
      await d.fade(0, 0.5);
      d.shot(d.front(manager, { dist: 2.2, side: -0.6, drop: 0.12, fov: 38 }), 0);
      await d.say('manager', manager.face, 'brief1');
      d.shot(d.front(ramu, { dist: 2.3, side: 0.6, drop: 0.15, fov: 38 }), 0);
      await d.say('srinivas', ramu.face, 'brief2');
      manager.lookAt(null);
    });
    atPost();
    d.shot(doorCam(), 0.6);
    for (let again = false; ; again = true) {
      if (again) {
        // all of them back in the queue
        guests.forEach((g, i) => { g.p.visible = true; g.p.place(...PUB.queue(i), PUB.queueRy); g.p.idle(); });
      }
      let wrong = 0, left = guests.length;
      const state = { hint: '' };
      const setHint = (): void => { state.hint = tk(isTouch ? 'm.s5.door.h2.touch' : 'm.s5.door.h2', { n: left, w: wrong }); };
      setHint();
      let doneQueue = false, failed = false;
      const run = (async () => {
        for (let i = 0; i < guests.length; i++) {
          const g = guests[i];
          // up to him
          await walkP(g.p, PUB.check, 1.2);
          g.p.facing = PUB.checkRy;
          for (let k = i + 1; k < guests.length; k++) guests[k].p.walkTo(...PUB.queue(k - i - 1), 1.0);
          g.p.gesture('give', `card${i}`, 1.2);
          await d.wait(0.5);
          ramu.gesture('ticket_check');
          const choice = await box.ask(g);
          const ok = ageOn(g.dob, today) >= 21;
          left--;
          if (choice === 'in') {
            if (!ok) { wrong++; manager.lookAt(ramu); void d.say('manager', manager.face, 'galat_in'); }
            void (async () => { await walkP(g.p, PUB.door, 1.3); await walkP(g.p, PUB.inside, 1.3); g.p.visible = false; })();
          } else {
            ramu.gesture('shove_aside');
            await d.wait(0.35);
            g.p.gesture('hit', `push${i}`, 0.6);
            if (ok) { wrong++; void (async () => { await d.say('guest', g.p.face, 'galat_out'); await d.say('manager', manager.face, 'galat_out2'); })(); }
            else if (i === 2 || i === 6) void d.say('guest', g.p.face, i === 2 ? 'q_no1' : 'q_no2');
            const to = PUB.away(i);
            void (async () => { await d.wait(0.6); await walkP(g.p, to, 1.3); g.p.faceTowards(PUB.door[0], PUB.door[1]); g.p.hold(i % 2 ? 'disappointed' : 'argue', 0.7); })();
          }
          setHint();
          await d.wait(1.1);
          if (wrong >= 3) { failed = true; return; }
        }
        doneQueue = true;
      })();
      await d.mission(4, 'm.s5.door', [{ at: null, hint: () => state.hint || ' ', done: () => doneQueue || failed }]);
      await run;
      box.close();
      if (!failed) break;
      await d.say('manager', manager.face, 'nikal');
      hooks.note('m.s5.door.again');
      await d.fade(1, 0.5);
      atPost();
      await d.fade(0, 0.5);
    }
    manager.lookAt(null);
    hooks.step(4);
    await hooks.passed?.('m.s5.door.done');
  } else {
    // (a test start past the door: the queue gone in)
    for (const g of guests) g.p.visible = false;
  }

  // =========================================================== the boy and his twelve friends
  /** the ring: twelve round the yard's middle, facing in */
  const RING_R = 3.3;
  const ringAt = (i: number): [number, number] => { const a = (i / 12) * Math.PI * 2 + 0.3; return [PUB.yard[0] + Math.cos(a) * RING_R, PUB.yard[1] + Math.sin(a) * RING_R]; };
  if (from <= 9) {
    atPost();
    manager.place(...PUB.manager, PUB.managerRy);
    await d.scene(async () => {
      // they come up the road, all thirteen
      lead.visible = true;
      for (const p of gang) p.visible = true;
      d.shot({ pos: P(...PUB.at(13.5, 4.2), 1.7), look: P(...PUB.at(26, 7.2), 1.4), fov: 46 }, 0);
      lead.place(...PUB.at(34, 6.9), PUB.queueRy);
      gang.forEach((p, i) => p.place(...PUB.at(35.5 + (i % 4) * 0.9, 6.3 + Math.floor(i / 4) * 0.75), PUB.queueRy));
      gang.forEach((p, i) => p.walkTo(...PUB.at(19.2 + (i % 4) * 0.85, 5.6 + Math.floor(i / 4) * 0.75), 1.5));
      await walkP(lead, PUB.check, 1.5);
      lead.facing = PUB.checkRy;
      lead.lookAt(ramu);
      d.shot(guestCU(), 0);
      lead.gesture('give', 'leadcard', 1.2);
      await d.say('rais', lead.face, 'card');
    });
    // the card: twenty, not twenty-one (in: the manager says so, and it is asked again)
    ramu.gesture('ticket_check');
    d.shot(doorCam(), 0.4);
    let chose = false, said = false;
    void (async () => {
      for (;;) {
        const c = await box.ask(leadCard);
        if (c === 'out') { chose = true; return; }
        if (!said) { said = true; void d.say('manager', manager.face, 'bees'); }
      }
    })();
    await d.mission(5, 'm.s5.gang', [{ at: null, hint: 'm.s5.gang.card', done: () => chose }]);
    box.close();
    await d.scene(async () => {
      d.shot(meCU(), 0);
      ramu.gesture('head_no');
      await d.say('srinivas', ramu.face, 'bees_no');
      d.shot(guestCU(), 0);
      lead.gesture('angry_point', 'papa', 1.8);
      await d.say('rais', lead.face, 'papa');
      d.shot(meCU(), 0);
      await d.say('srinivas', ramu.face, 'mummy');
      // the twelve: "oooh"; the guests turned away laugh
      d.shot({ pos: P(...PUB.at(16.8, 9.6), 1.75), look: P(...PUB.at(20, 5.8), 1.4), fov: 48 }, 0);
      gang.forEach((p, i) => { if (i % 3 === 0) p.gesture('disappointed', `ooh${i}`, 1.4); });
      await d.say('gang', gang[1].face, 'ooh');
      // the gun, at his head: a step in, the arm up
      grip.held = true;
      { const [px, pz] = PUB.post, [cx, cz] = PUB.check, l = dist(px, pz, cx, cz); lead.place(px + (cx - px) / l * 0.78, pz + (cz - pz) / l * 0.78, PUB.checkRy); }
      aim(lead);
      d.shot({ pos: P(...PUB.at(13.4, 7.9), 1.62), look: P(...PUB.at(16.4, 8.2), 1.55), fov: 38 }, 0);
      await d.say('rais', lead.face, 'goli');
      // the manager runs for it
      manager.lookAt(null);
      d.shot({ pos: P(...PUB.at(25, 6.0), 1.6), look: P(...PUB.manager, 1.3), fov: 44 }, 0);
      void d.say('manager', manager.face, 'bhaag');
      manager.walkTo(...PUB.at(36, 6.4), 4.2);
      await d.wait(1.6);
      manager.visible = false;
      // "come round the back"
      d.shot(meCU(), 0);
      await d.say('srinivas', ramu.face, 'jugaad');
    });
    // round the back: he goes first, the boy's gun at his back, the twelve after
    const lane: [number, number][] = [PUB.mouth, PUB.at(32.3, 16), PUB.passEnd];
    const march = { on: true };
    await d.scene(async () => {
      lead.lookAt(null);
      lead.idle();
      ramu.sitAt(PUB.post[0], 0, PUB.post[1], PUB.postRy, 'idle');
      d.shot({ pos: P(...PUB.at(27.5, 4.2), 1.9), look: P(...PUB.at(32, 10), 1.3), fov: 50 }, 0);
      // each after the one before, down the passage (the walks stop when the scene does)
      const follow = async (p: Person, k: number, delay: number): Promise<void> => {
        await d.wait(delay);
        for (const w of lane) { if (!march.on) return; p.walkTo(w[0] + ((k % 3) - 1) * 0.45, w[1], 1.7); await d.until(() => !p.walking || !march.on); }
      };
      const me = (async () => {
        let x = ramu.position.x, z = ramu.position.z;
        for (const w of lane) {
          const x0 = x, z0 = z, l = dist(x0, z0, w[0], w[1]), ry = faceTo(x0, z0, w[0], w[1]);
          await d.tween(l / 1.5, (k) => { if (march.on) ramu.sitAt(x0 + (w[0] - x0) * k, 0, z0 + (w[1] - z0) * k, ry, 'walk'); });
          [x, z] = w;
          if (!march.on) return;
        }
      })();
      void follow(lead, 0, 0.7);
      gang.forEach((p, i) => void follow(p, i + 1, 1.0 + i * 0.25));
      await d.wait(3.2);
      d.shot({ pos: P(...PUB.at(31.6, 24.2), 2.0), look: P(...PUB.at(32.3, 12), 1.3), fov: 48 }, 0);
      await d.wait(4.2);
      march.on = false;
      void me;
      await d.fade(1, 0.35);
    });
    march.on = false;
  }
  // the yard: he in the middle, the boy before him, the twelve round them
  const yardFace = faceTo(PUB.yard[0], PUB.yard[1], PUB.back[0], PUB.back[1]);
  const leadSpot: [number, number] = [PUB.yard[0] - Math.sin(yardFace) * 0.8, PUB.yard[1] - Math.cos(yardFace) * 0.8];
  const setRing = (): void => {
    ramu.sitAt(PUB.yard[0], 0, PUB.yard[1], yardFace, 'idle');
    lead.visible = true; lead.place(...leadSpot, faceTo(...leadSpot, ...PUB.yard)); lead.idle();
    grip.held = true;
    gang.forEach((p, i) => { p.visible = true; const at = ringAt(i); p.place(...at, faceTo(...at, ...PUB.yard)); p.hold('fight_idle'); });
    manager.visible = false;
    for (const g of guests) g.p.visible = false;
  };
  if (from <= 9) {
    pub.music = false;
    setRing();
    await d.scene(async () => {
      d.shot({ pos: P(...PUB.at(12.5, 25.5), 3.2), look: P(...PUB.yard, 1.0), fov: 50 }, 0, new THREE.Vector3(0.05, 0, 0.04));
      await d.fade(0, 0.4);
      await d.wait(1.4);
      // (the two of them face to face along the yard: the camera off to one side of the line between them)
      const side = new THREE.Vector3(Math.cos(yardFace), 0, -Math.sin(yardFace));
      const mid = P((PUB.yard[0] + leadSpot[0]) / 2, (PUB.yard[1] + leadSpot[1]) / 2, 1.55);
      const meShot: Shot = { pos: mid.clone().addScaledVector(side, 1.7).add(P(leadSpot[0] - mid.x, leadSpot[1] - mid.z).multiplyScalar(0.9)).setY(1.6), look: P(...PUB.yard, 1.55), fov: 38 };
      const kidShot: Shot = { pos: mid.clone().addScaledVector(side, -1.7).add(P(PUB.yard[0] - mid.x, PUB.yard[1] - mid.z).multiplyScalar(0.9)).setY(1.6), look: P(...leadSpot, 1.5), fov: 38 };
      d.shot(meShot, 0);
      await d.say('srinivas', ramu.face, 'tamasha');
      // the gun at his head again
      aim(lead);
      d.shot(kidShot, 0);
      await d.say('rais', lead.face, 'ghoda');
      // the ring, from above him
      d.shot({ pos: P(...PUB.yard, 6.5).add(new THREE.Vector3(0.6, 0, 0.4)), look: P(...PUB.yard, 0.8), fov: 54 }, 0, new THREE.Vector3(0, 0.03, 0));
      await d.wait(1.8);
      // he knocks the gun up; it goes off into the sky
      d.shot({ pos: P(...PUB.at(16.5, 29.5), 1.6), look: P(...PUB.yard, 1.4), fov: 42 }, 0);
      ramu.gesture('shove');
      await d.wait(0.3);
      bang();
      lead.gesture('hit', 'knock', 0.7);
      await d.wait(0.8);
    });

    // =========================================================== mission 5: the fight
    const corners: [number, number][] = [PUB.at(10.2, 25.4), PUB.at(28.8, 25.4), PUB.at(10.6, 35.2), PUB.at(28.6, 35.6), PUB.at(32.4, 14.5)];
    const hurt = (n: number): void => hooks.hurt?.(n);
    for (let again = false; ; again = true) {
      if (again) setRing();
      ramu.standUp(PUB.yard[0], PUB.yard[1], 0);      // (out of the scene's held pose: he walks and falls again)
      hooks.heal?.();
      const crew = gang.map((p) => new Brawler(p, 2, ramu, hurt, 4));
      let shots = 0;
      gunman = new Gunman(lead, ramu, corners, (hit) => { bang(); shots++; if (hit) { hurt(7); ramu.flinch(); void playSfx('flesh', 0.7); } }, () => { grip.held = false; gun.visible = false; });
      const gm = gunman;
      const fists = new Fists(ramu, [...crew, gm as unknown as Brawler], () => void playSfx('punch', 1));
      const waiting = new Set(crew);
      if (import.meta.env.DEV) Object.assign((window as unknown as { __s5n: object }).__s5n, { crew, gm });
      // three at a time: the nearest of those waiting steps in as one goes down; the rest keep the ring, turned to him
      const control = (dt: number): void => {
        fists.update(dt);
        gm.update(dt);
        let active = 0;
        for (const b of crew) { if (!waiting.has(b) && !b.out) active++; }
        const r = ramu.position;
        for (const b of [...waiting]) {
          const dd = dist(b.p.position.x, b.p.position.z, r.x, r.z);
          if (active < 3 || dd < 2.0) { waiting.delete(b); b.go(); active++; continue; }
          b.p.turn(b.p.towards(r.x, r.z));
        }
        for (const b of crew) b.update(dt);
      };
      d.frame.add(control);
      fightOn = true;
      d.cam.release(0.5);
      const left = () => crew.filter((b) => !b.out).length + (gm.out ? 0 : 1);
      await d.mission(5, 'm.s5.gang', [{ at: null, hint: () => tk('m.s5.gang.h1', { n: left() }), done: () => left() === 0 || !!hooks.knockedOut?.() }]);
      d.frame.delete(control);
      fightOn = false;
      void shots;
      if (left() === 0) break;
      hooks.note('m.s5.gang.again');
      await d.fade(1, 0.5);
      await d.until(() => !hooks.knockedOut?.());
      hooks.heal?.();
      await d.fade(0, 0.5);
    }
    const done = gunman;
    gunman = null;
    void done;
    hooks.step(5);
    // after: the manager back at the back door
    await d.scene(async () => {
      ramu.sitAt(ramu.position.x, 0, ramu.position.z, ramu.facing, 'idle');
      manager.visible = true;
      manager.place(...PUB.back, faceTo(...PUB.back, ramu.position.x, ramu.position.z));
      manager.idle();
      d.shot({ pos: P(...PUB.at(14, 33.5), 2.4), look: P(...PUB.yard, 0.6), fov: 52 }, 0, new THREE.Vector3(0.05, 0, 0));
      await d.wait(1.8);
      d.shot(d.front(manager, { dist: 2.2, side: -0.6, drop: 0.12, fov: 38 }), 0);
      await d.say('manager', manager.face, 'kamaal');
      ramu.faceTowards(manager.position.x, manager.position.z);
      d.shot(d.front(ramu, { dist: 2.2, side: 0.6, drop: 0.15, fov: 38 }), 0);
      await d.say('srinivas', ramu.face, 'duty');
      await d.fade(1, 0.6);
      wearBlack(false);
      ramu.standUp(PUB.scooter[0] - PUB.w[0] * 1.2, PUB.scooter[1] - PUB.w[1] * 1.2, 0);
      for (const p of [lead, ...gang]) p.visible = false;
      pub.music = true;
      await d.fade(0, 0.6);
    });
    await hooks.passed?.('m.s5.gang.done');
    wearBlack(false);
  }
  for (const p of [lead, ...gang]) p.visible = false;
  manager.place(...PUB.manager, PUB.managerRy); manager.idle();

  // =========================================================== mission 6: home (the man on the motorcycle after him)
  if (from >= 10) ramu.standAt(PUB.scooter[0] - PUB.w[0] * 1.2, PUB.scooter[1] - PUB.w[1] * 1.2);
  ramu.faceTowards(PUB.scooter[0], PUB.scooter[1]);
  ramu.yaw = ramu.facing;
  d.cam.release(0.4);
  tail.mode = 'ride';
  const trail = (dt: number): void => { const [hx, hz] = here(); tail.follow(hx, hz, dt, 16); };
  d.frame.add(trail);
  const front: [number, number] = [HOME_DOOR[0], HOME_DOOR[1] - 3.6];
  await d.mission(6, 'm.s5.home', [
    { at: () => (bike ? [bike.x, bike.z] : front), hint: 'm.s5.home.h1', done: () => !bike || bike.on },
    { at: front, hint: 'm.s5.home.h2', done: () => near(front, 8) },
  ]);
  await d.scene(async () => {
    d.shot({ pos: P(HOME_DOOR[0] - 6, HOME_DOOR[1] - 8, 1.7), look: P(HOME_DOOR[0], HOME_DOOR[1], 1.4), fov: 44 }, 0);
    let [ox, oz] = here();
    if (bike?.on) {
      const x0 = bike.x, z0 = bike.z, h0 = bike.heading, tx = front[0] + 2.6, tz = front[1] + 1.4, th = -Math.PI / 2;
      await d.tween(1.1, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + (tx - x0) * e, z0 + (tz - z0) * e, h0 + Math.atan2(Math.sin(th - h0), Math.cos(th - h0)) * e); });
      [ox, oz] = bike.off() ?? [tx - 1, tz];
      ramu.standAt(ox, oz, 0);
      await d.wait(0.3);
    }
    ramu.sitAt(ox, 0, oz, ramu.facing, 'idle');
    wife.lookAt(ramu);
    await walkMe([HOME_DOOR[0] + 0.15, HOME_DOOR[1] - 1.75], 0, 1.3);
    ramu.faceTowards(wife.position.x, wife.position.z);
    wife.faceTowards(ramu.position.x, ramu.position.z);
    d.shot(d.front(wife, { dist: 1.9, side: -0.5, drop: 0.12, fov: 36 }), 0);
    await d.say('wife', wife.face, 'der');
    d.shot({ pos: P(HOME_DOOR[0] - 1.7, HOME_DOOR[1] - 1.5, 1.5), look: P(HOME_DOOR[0] + 0.15, HOME_DOOR[1] - 1.75, 1.42), fov: 38 }, 0);
    await d.say('srinivas', ramu.face, 'bheed2');
    d.shot({ pos: P(HOME_DOOR[0] + 2.3, HOME_DOOR[1] - 2.9, 1.55), look: P(HOME_DOOR[0], HOME_DOOR[1] - 1.1, 1.3), fov: 40 }, 0);
    ramu.gesture('give');
    await d.say('srinivas', ramu.face, 'paise');
    wife.gesture('take', 'money', 1.5);
    // the man who came after him: a picture of the house, on his phone
    d.frame.delete(trail);
    { const tx = HOME_DOOR[0] - 6.5, tz = HOME_DOOR[1] - 7.5, l = Math.hypot(6.5, 7.5); tail.put(tx, tz, 6.5 / l, 7.5 / l); }
    const th = new THREE.Vector3();
    tail.headAt(th);
    const sideV = new THREE.Vector3().crossVectors(tail.dir, UP);
    d.shot({ pos: th.clone().addScaledVector(tail.dir, 1.9).addScaledVector(sideV, 0.9).setY(th.y + 0.05), look: th.clone().setY(th.y - 0.05), fov: 38 }, 0);
    tail.mode = 'shoot';
    await d.wait(1.6);
    d.shot({ pos: th.clone().addScaledVector(tail.dir, -1.3).addScaledVector(sideV, -0.55).setY(th.y + 0.25), look: P(HOME_DOOR[0], HOME_DOOR[1], 1.4), fov: 40 }, 0);
    await d.wait(0.9);
    if (!d.skipped) click();
    flash.position.copy(th).addScaledVector(tail.dir, 0.5);
    flashT = 0.09;
    await d.wait(1.5);
    await d.fade(1, 1.2);
  });
  box.dispose();
  ramu.standUp(HOME_DOOR[0] + 0.15, HOME_DOOR[1] - 1.75, 0);
  hooks.step(6);
  await d.fade(0, 0.8);
  await hooks.done('m.s5.home.done', true);
}

/** where part 3 starts him: beside his scooter on the forecourt */
const PUB_SPAWN_OFF: [number, number] = [PUB.scooter[0] - PUB.w[0] * 1.1, PUB.scooter[1] - PUB.w[1] * 1.1];
