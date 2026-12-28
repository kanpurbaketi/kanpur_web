import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { isTouch } from '../../ui/mobile';
import { makeActors, type Actor } from '../../world/actors';
import { banyanOn, catererOn } from '../../world/clothShell';
import { buildEidgahRow } from '../../world/eidgahRow';
import { findBone, HandProp } from '../../world/handProp';
import { BUNGALOW, buildMinisterSites, RALLY } from '../../world/ministerSites';
import { Person } from '../../world/person';
import { buildHome, HOME_DOOR } from '../../world/srinivasHome';
import type { MapData } from '../../world/types';
import { cloneCar, loadPBR } from '../../world/vehicleModels';
import { Daakus } from '../daakus';
import { handsUp } from '../hostages';
import type { Director } from './director';
import { playSfx } from './sfx';
import type { Combat, StoryBike, StoryHooks } from './stage1';
import { PoliceVan } from './stage4b';
import { BossRoom } from './stage5b';

/*
 Stage 6 (the user's script, 2026-12-26): Lallan, the minister's errand, the opposition's rally. Harsh Nagar, by day.
   mission 1   to the minister's bungalow (src/world/ministerSites.ts): its guards; the minister in the same dark room
               as stage 5's boss (stage5b.ts BossRoom: it was he), in his banyan, the girl pressing his shoulder. Cash
               on the table; a man to be lifted. Out in the garden the girl tells him who (the social worker, who has
               photographs of the minister) and where (the opposition's rally tomorrow)
   mission 2   the next day: to the rally in Sisamau Bazar. The leader calls the social worker up, garlands him, gives
               him the mic; snipers on the roofs, a frisking at the way in
   mission 3   no gun gets past that; but it is the leader's birthday and a cake is coming, down the lane beside the
               way in. Knock the man with it on the head, hide the pistol in the cake, put on his whites, wheel it in
               to the stage
   mission 4   the speech over, the leader draws a sword to cut the cake; it sticks ("ye kya hai?"). Lallan comes to
               see, takes the pistol out and puts it to the leader's head: "maaf kijiye Netaji, inko bulaya hai", and on
               to the social worker. A sniper's bullet in his leg; the two run off into the crowd. He fights the snipers
               and the security from behind the cake
   mission 5   after them, limping (ramu.ts `limp`): left into the gully, the security coming at him lane after lane.
               Three gullies on, a shot. Round the corner the social worker sits against a wall, all fright; the leader
               lies dead; the police come ("haath upar"), and Lallan is in the lock-up
 Lines the script does not give (the guards', the leader's from the stage, the frisking, the last ones) are made up, as
 are the party's and the leader's names. `from`: 0 the stage from its start; else a test start (stages.ts TEST_STARTS[6]).
*/

type P2 = [number, number];
const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
const UP = new THREE.Vector3(0, 1, 0);
/** how hard the security's shots land (of a daaku's), and how long they hold fire when a fight starts */
const SEC_DMG = 0.45, GRACE = 2.2;
/** the cake as cover: this high above the stage's deck */
const CAKE_COVER = 1.25;

/** the cake on its trolley: +z the way it is wheeled, the handle at its back */
class CakeTrolley {
  readonly group = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  heading = 0;
  constructor(scene: THREE.Object3D) {
    const g = this.group;
    const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
    const steel = std('#b9bec2', { metalness: 0.7, roughness: 0.35 }), cloth = std('#f4f1e8', { roughness: 0.95, side: THREE.DoubleSide });
    add(new THREE.BoxGeometry(0.78, 0.03, 1.28), steel, 0, 0.85, 0);
    add(new THREE.BoxGeometry(0.74, 0.02, 1.2), steel, 0, 0.3, 0);
    for (const x of [-0.36, 0.36]) for (const z of [-0.6, 0.6]) {
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.76, 6), steel, x, 0.47, z);
      const w = add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12).rotateZ(Math.PI / 2), std('#1a1a1c'), x, 0.045, z);
      this.wheels.push(w);
    }
    // the cloth over it: down three sides, open at the back where he pushes
    add(new THREE.BoxGeometry(0.82, 0.012, 1.32), cloth, 0, 0.871, 0);
    for (const x of [-0.41, 0.41]) add(new THREE.BoxGeometry(0.012, 0.5, 1.32), cloth, x, 0.62, 0);
    add(new THREE.BoxGeometry(0.82, 0.5, 0.012), cloth, 0, 0.62, 0.66);
    // the handle
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 8).rotateZ(Math.PI / 2), steel, 0, 0.99, -0.74);
    for (const x of [-0.3, 0.3]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6).rotateX(0.75), steel, x, 0.92, -0.69);
    // the cake: three tiers on a board, piped round each foot, candles, a sugar plaque
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.015, 24), std('#d9b24a', { metalness: 0.4 }), 0, 0.885, 0.05);
    const icing = std('#fbf6ea', { roughness: 0.5 }), pink = std('#e86a8a', { roughness: 0.5 }), choc = std('#5a2f1c', { roughness: 0.5 });
    let y = 0.892;
    for (const [r, h] of [[0.36, 0.2], [0.27, 0.18], [0.18, 0.16]] as const) {
      add(new THREE.CylinderGeometry(r, r, h, 28), icing, 0, y + h / 2, 0.05);
      for (let i = 0; i < Math.round(r * 60); i++) { const a = (i / Math.round(r * 60)) * Math.PI * 2; add(new THREE.SphereGeometry(0.016, 6, 5), i % 2 ? pink : choc, Math.sin(a) * r, y + 0.016, 0.05 + Math.cos(a) * r); }
      add(new THREE.TorusGeometry(r - 0.012, 0.012, 6, 28).rotateX(Math.PI / 2), pink, 0, y + h, 0.05);
      y += h;
    }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; add(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 5), std(['#3a86ff', '#f2c230', '#e86a8a'][i % 3]), Math.sin(a) * 0.11, y + 0.035, 0.05 + Math.cos(a) * 0.11); add(new THREE.SphereGeometry(0.008, 5, 4), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), Math.sin(a) * 0.11, y + 0.078, 0.05 + Math.cos(a) * 0.11); }
    add(new THREE.BoxGeometry(0.16, 0.09, 0.008), pink, 0, y + 0.05, 0.05);
    scene.add(g);
  }
  put(x: number, z: number, heading: number, y = 0, rolled = 0): void {
    this.heading = heading;
    this.group.position.set(x, y, z);
    this.group.rotation.y = heading;
    for (const w of this.wheels) w.rotation.x += rolled / 0.045;
  }
  /** a place on it, in the world (x across, y up, z along) */
  at(x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 { this.group.updateMatrixWorld(true); return this.group.localToWorld(out.set(x, y, z)); }
  get x(): number { return this.group.position.x; }
  get z(): number { return this.group.position.z; }
}

/** words over a black screen (the next day; the lock-up) */
function card(text: string, sub = ''): HTMLElement {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5em;color:#f4efe2;font-family:Georgia,serif;pointer-events:none;text-shadow:0 2px 12px #000;transition:opacity .6s;opacity:0';
  el.innerHTML = `<div style="font-size:clamp(28px,5vw,64px);font-weight:700;letter-spacing:.04em">${text}</div>${sub ? `<div style="font-size:clamp(14px,2vw,24px);opacity:.8">${sub}</div>` : ''}`;
  document.body.append(el);
  requestAnimationFrame(() => { el.style.opacity = '1'; });
  return el;
}

export async function stage6(d: Director, ramu: Ramu, map: MapData, hooks: StoryHooks, scene: THREE.Object3D, from = 0): Promise<void> {
  void map;
  const solid = hooks.solid?.() ?? null;
  scene.add(buildHome(solid));
  scene.add(buildEidgahRow(solid));
  const sites = buildMinisterSites(solid);
  scene.add(sites.group);
  const start = Math.max(1, from);
  const at = (n: number): boolean => start <= n;

  // ---- the places
  const lane: P2 = [HOME_DOOR[0], HOME_DOOR[1] - 1.9];
  const cycleAt: P2 = [HOME_DOOR[0] + 2.6, HOME_DOOR[1] - 2.0];
  for (const [p, r] of [[cycleAt, 10], [BUNGALOW.road, 16], [RALLY.at(70, RALLY.mid), 46], [RALLY.at(100, RALLY.mid), 22]] as const) hooks.keepTrafficOff?.(p[0], p[1], r);
  const bikeAt: [number, number, number] = start === 2 ? BUNGALOW.park : start >= 4 ? RALLY.park : [cycleAt[0], cycleAt[1], -Math.PI / 2];
  const bike: StoryBike | null = hooks.bike?.(bikeAt[0], bikeAt[1], bikeAt[2], 'cycle') ?? null;
  const here = (): P2 => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  const near = (p: readonly [number, number, ...number[]], r: number): boolean => dist(here()[0], here()[1], p[0], p[1]) < r;
  const afoot = (p: readonly [number, number, ...number[]], r: number): boolean => !bike?.on && dist(ramu.position.x, ramu.position.z, p[0], p[1]) < r;
  const offBike = (): void => { if (bike?.on) { const o = bike.off(); if (o) ramu.standAt(o[0], o[1]); } };
  const ryTo = (fx: number, fz: number): number => Math.atan2(-fx, -fz);

  // ---- the cast
  const [guardsA, thinA, [ga], [na], [ka], seatedA, liveA, liveB, [ca], copsA, room, van, amb, scorpio] = await Promise.all([
    makeActors('security', 4), makeActors('security_thin', 3), makeActors('girl', 1, false, ['college_girl_e']), makeActors('buddha', 1), makeActors('pa', 1),
    makeActors('uncle', 3, true), makeActors('uncle', 6, true), makeActors('boy', 4, true), makeActors('boy', 1, false, ['college_boy_f']),
    Promise.all([makeActors('security', 1, false, ['police_khaki']), makeActors('security', 1, false, ['police_khaki'])]).then((p) => p.flat()),
    BossRoom.make(scene, BUNGALOW.room[0], BUNGALOW.room[1], 'politician'), PoliceVan.make(scene), loadPBR('ambassador').catch(() => []), loadPBR('scorpio').catch(() => []),
  ]);
  const person = (a: Actor, p: readonly [number, number, ...number[]], ry = 0, shown = true): Person => {
    scene.add(a.root);
    const q = new Person(a, p[0], 0, p[1], ry);
    q.talkClip = 'talk';
    q.visible = shown;
    d.frame.add((dt) => { if (q.visible) q.update(dt); });
    return q;
  };
  // the bungalow's guards; the girl (in the garden: the room has its own)
  const guards = [...guardsA, ...thinA.slice(0, 2)].map((a, i) => person(a, BUNGALOW.guards[i][0], BUNGALOW.guards[i][1], start < 3));
  for (const g of guards) g.hold('guard_stand');
  const ladki = person(ga, BUNGALOW.girl, 0, false);
  banyanOn(room.boss.actor.root);
  d.frame.add((dt) => room.update(dt));
  // his cars on the forecourt: the white Ambassador with its red light, a Scorpio
  for (const [i, parts] of [amb, scorpio].entries()) {
    if (!parts.length) continue;
    const car = cloneCar(parts, i ? '#1c1d20' : '#f4f4f0'), [x, z, h] = BUNGALOW.cars[i];
    car.position.set(x, 0, z); car.rotation.y = h;
    if (!i) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d31f1f', emissive: '#7a0a0a', roughness: 0.25 })); lamp.position.set(0, 1.56, 0.1); car.add(lamp); }
    scene.add(car);
  }
  // the rally's people: the leader, the social worker, three of the party on the chairs, those who stand by the carpet,
  // the man with the cake, the one who frisks at the way in; the police who come at the end
  const chairRy = RALLY.along(1) + Math.PI;                 // (a person's heading that faces the crowd)
  const netaji = person(na, RALLY.chairs[0], chairRy, false), kapadia = person(ka, RALLY.chairs[1], chairRy, false);
  const seated = seatedA.map((a, i) => person(a, RALLY.chairs[i + 2], chairRy, false));
  const live = [...liveA, ...liveB].map((a, i) => person(a, RALLY.live(i), chairRy + Math.PI, false));
  const cakeman = person(ca, RALLY.cakeman, 0, false), frisker = person(thinA[2], RALLY.entry, 0, false);
  const cops = copsA.map((a) => person(a, RALLY.end, 0, false));
  const onStage = [netaji, kapadia, ...seated];
  const sitDown = (p: Person, i: number): void => { p.place(RALLY.chairs[i][0], RALLY.chairs[i][1], chairRy); p.position.y = RALLY.stageH - 0.3; p.hold('sitting_talking', 0.3 + (i % 3) * 0.1); };
  const standOn = (p: Person, to: readonly [number, number], ry?: number): void => { p.place(to[0], to[1], ry); p.position.y = RALLY.stageH; p.idle(); };
  const rallyOn = (on: boolean): void => {
    sites.crowd.visible = on; sites.crowdSolid(on);
    for (const p of [...onStage, ...live, frisker]) p.visible = on;
    if (!on) return;
    onStage.forEach((p, i) => sitDown(p, i));
    live.forEach((p, i) => { const [x, z] = RALLY.live(i); p.place(x, z, chairRy + Math.PI); p.position.y = 0; p.idle(); });
    frisker.place(RALLY.at(RALLY.in(...RALLY.entry)[0] - 1.0, 3.6)[0], RALLY.at(RALLY.in(...RALLY.entry)[0] - 1.0, 3.6)[1], RALLY.along(1) + Math.PI);
    frisker.hold('guard_stand');
  };
  rallyOn(false);

  // ---- things: the cake, the caterer's caps, the garland, the sword, the photograph, the bundles of notes
  const trolley = new CakeTrolley(scene);
  trolley.group.visible = false;
  const cap = (): THREE.Mesh => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.092, 0.075, 16), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.9 })); m.visible = false; m.castShadow = true; scene.add(m); return m; };
  const hisCap = cap(), myCap = cap();
  const hisWhites = catererOn(ca.root);
  let myWhites: THREE.Group | null = null, dressed = false;
  const _h = new THREE.Vector3();
  d.frame.add(() => {
    if (!myWhites && ramu.skeleton) { myWhites = catererOn(ramu.skeleton); }
    if (myWhites) myWhites.visible = dressed;
    myCap.visible = dressed;
    if (dressed && ramu.headPosition(_h)) { myCap.position.copy(_h).setY(_h.y + 0.1); myCap.rotation.y = ramu.facing; }
    hisCap.visible = cakeman.visible && !!hisWhites?.visible;
    if (hisCap.visible && cakeman.headPosition(_h)) { hisCap.position.copy(_h).setY(_h.y + 0.1); hisCap.rotation.y = cakeman.facing; }
  });
  const mala = new THREE.Group();
  { const flower = new THREE.MeshStandardMaterial({ color: '#f08a1a', roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.8 });
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), i % 3 ? flower : gold); m.position.set(Math.sin(a) * 0.15, -0.17 - Math.cos(a) * 0.2, -0.05 - (1 + Math.cos(a)) * 0.055); mala.add(m); }
    mala.visible = false; scene.add(mala); }
  let malaOn: Person | null = null;
  d.frame.add(() => {
    mala.visible = !!malaOn?.visible;
    if (!malaOn) return;
    const n = findBone(malaOn.actor.root, 'Neck');
    if (n) { n.getWorldPosition(mala.position); mala.position.y += 0.06; mala.rotation.y = malaOn.facing; }
  });
  const sword = new THREE.Group();
  { const steel = new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 0.9, roughness: 0.22 }), brass = new THREE.MeshStandardMaterial({ color: '#c8a24a', metalness: 0.7, roughness: 0.35 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.78, 0.005), steel); blade.position.y = 0.47;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 4), steel); tip.position.y = 0.895; tip.scale.z = 0.2;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.03), brass); guard.position.y = 0.075;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), new THREE.MeshStandardMaterial({ color: '#6a1a1a', roughness: 0.7 }));
    sword.add(blade, tip, guard, grip); sword.visible = false; scene.add(sword); }
  const swordHand = new HandProp(sword, 'stick', 0.02);
  const photo = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.004, 0.14), new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: 0.6 }));
  photo.visible = false; scene.add(photo);
  const photoHand = new HandProp(photo, 'palm');
  d.frame.add(() => { if (swordHand.held) swordHand.update(); if (photoHand.held) photoHand.update(); });
  const notes = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.07), new THREE.MeshStandardMaterial({ color: ['#c98ab0', '#b9a0d0', '#c98ab0'][i], roughness: 0.7 })); m.visible = false; scene.add(m); return m; });

  // ---- pushing the cake: it goes before him, his hands on its bar
  let pushing = false;
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  let lastPush: P2 | null = null;
  d.frame.add(() => {
    if (!pushing) { lastPush = null; return; }
    const f = ramu.facing, fx = -Math.sin(f), fz = -Math.cos(f), x = ramu.position.x + fx * 0.98, z = ramu.position.z + fz * 0.98;
    const rolled = lastPush ? (x - lastPush[0]) * fx + (z - lastPush[1]) * fz : 0;
    lastPush = [x, z];
    trolley.put(x, z, Math.atan2(fx, fz), ramu.position.y, rolled);
    const rig = ramu.rider;
    if (!rig) return;
    for (const [side, sx] of [['Left', 0.24], ['Right', -0.24]] as const) {
      trolley.at(sx, 0.995, -0.74, _a);
      _b.copy(_a).addScaledVector(UP, -0.35).add(_c.set(-fx * 0.25 - fz * sx * 1.2, 0, -fz * 0.25 + fx * sx * 1.2));
      rig.reach(side, _a, _b, 1);
      rig.grip(side, 0.85);
    }
  });

  // ---- the pistol; the security (snipers on the roofs, men on the ground), as a gang (daakus.ts)
  let combat: Combat | null = null;
  const arms = (): Combat => {
    if (!combat) { combat = hooks.combat!(); void combat.gun.useModel('beretta'); combat.gun.ammo = null; combat.gun.sealed = true; }
    return combat;
  };
  const draw = (): void => { const c = arms(); c.gun.sealed = false; c.gun.choose('revolver'); document.body.classList.add('armed'); };
  const holster = (): void => {
    ramu.upToAim = false;
    if (!combat) return;
    combat.gun.sealed = false; combat.gun.choose('fists'); combat.gun.sealed = true;
    ramu.lowerGun();
    document.body.classList.remove('armed');
  };
  /** how high the roof is at a place on the bazaar's main street (s along it, on which side) */
  const roofY = (s: number, side: number): number => {
    let top: THREE.Object3D = scene;
    while (top.parent) top = top.parent;
    const baz = top.getObjectByName('sisamau_bazar');
    if (!baz) return 7;
    const rc = new THREE.Raycaster();
    let best = Infinity;
    for (const back of [0, 0.6]) {
      const [x, z] = RALLY.at(s, RALLY.front(side) + side * back);
      rc.set(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, -1, 0));
      try { const hit = rc.intersectObject(baz, true).find((q) => (q.object as THREE.Mesh).isMesh && q.point.y > 4); if (hit) best = Math.min(best, hit.point.y); } catch { /* something that cannot be raycast */ }
    }
    return Number.isFinite(best) ? best : 7;
  };
  const SNIPERS = RALLY.snipers.length;
  const gangs = new Set<Daakus>();
  d.frame.add((dt) => { for (const g of gangs) g.update(dt); });
  const wire = (g: Daakus): Daakus => {
    const c = arms();
    g.onShot = (muzzle, end, loud, flesh, streak) => c.gun.shotFx(muzzle, end, loud, flesh, streak);
    g.onHurt = (dmg) => c.shotBy(Math.max(1, Math.round(dmg * SEC_DMG)));
    g.blind = true; g.holdFire = true;
    scene.add(g.group);
    gangs.add(g);
    return g;
  };
  const dropGang = (g: Daakus | null): void => { if (!g) return; scene.remove(g.group); combat?.gun.removeTargets(g); gangs.delete(g); };
  /** the rally's security: four on the roofs (they keep their places), six on the ground */
  const makeSecurity = async (): Promise<Daakus> => {
    const c = arms();
    const face = (x: number, z: number): number => Math.atan2(RALLY.cake[0] - x, RALLY.cake[1] - z);
    const g = await Daakus.placed(c.world, ramu, [
      ...RALLY.snipers.map(([s, side]) => { const [x, z] = RALLY.at(s, RALLY.front(side)); return { x, z, heading: face(x, z), y: roofY(s, side), stay: true }; }),
      ...RALLY.ground.map(([x, z]) => ({ x, z, heading: face(x, z) })),
    ], { rig: 'security' });
    g.cover = RALLY.cover.map((p) => [p[0], p[1]] as P2);
    g.sightRange = 70; g.shootRange = 60;
    return wire(g);
  };
  /** the fight on: they see him, and after a moment start shooting */
  const loose = (g: Daakus, n: number): void => {
    arms().gun.addTargets(g);
    g.blind = false;
    for (let i = 0; i < n; i++) g.rouse(i);
    setTimeout(() => { if (gangs.has(g)) g.holdFire = false; }, GRACE * 1000);
  };
  let security: Daakus | null = null;
  let cakeCover: ((on: boolean) => void) | null = null;
  /** the cake where it stands for the cutting, across the stage's front; solid from now on */
  const cakeOnStage = (): void => {
    trolley.group.visible = true;
    trolley.put(RALLY.cake[0], RALLY.cake[1], RALLY.across(1), RALLY.stageH);
    if (!cakeCover && solid) {
      const [s, dd] = RALLY.in(...RALLY.cake);
      cakeCover = solid.addHull([RALLY.at(s - 0.42, dd - 0.68), RALLY.at(s + 0.42, dd - 0.68), RALLY.at(s + 0.42, dd + 0.68), RALLY.at(s - 0.42, dd + 0.68)], RALLY.stageH + CAKE_COVER, RALLY.stageH);
    }
    cakeCover?.(true);
  };

  // ---- helpers for the scenes
  const walkP = async (p: Person, to: readonly [number, number, ...number[]], speed = 1.5): Promise<void> => {
    p.walkTo(to[0], to[1], speed);
    await d.until(() => !p.walking || d.skipped);
    p.place(to[0], to[1]);
  };
  const walkMe = async (to: readonly [number, number, ...number[]], face?: number, speed = 1.4, clip = 'walk'): Promise<void> => {
    const x0 = ramu.position.x, z0 = ramu.position.z, y = ramu.position.y, dx = to[0] - x0, dz = to[1] - z0, len = Math.hypot(dx, dz);
    const ry = Math.atan2(-dx, -dz);
    if (len > 0.05) await d.tween(Math.max(0.3, len / speed), (k) => ramu.sitAt(x0 + dx * k, y, z0 + dz * k, ry, clip));
    ramu.sitAt(to[0], y, to[1], face ?? ry, 'idle');
  };
  const two = (a: { position: THREE.Vector3 }, b: { position: THREE.Vector3 }, back = 3.2, up = 1.5, fov = 42, side = 1): void => {
    const mx = (a.position.x + b.position.x) / 2, mz = (a.position.z + b.position.z) / 2, y = (a.position.y + b.position.y) / 2, dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, l = Math.hypot(dx, dz) || 1;
    d.shot({ pos: P(mx - (dz / l) * back * side, mz + (dx / l) * back * side, y + up), look: P(mx, mz, y + 1.25), fov }, 0);
  };
  const face = (who: Person | Ramu, fov = 38, side = 0.5, distance = 2.0): void => d.shot(d.front(who, { dist: distance, side, drop: 0.12, fov }), 0);
  /** every light but `keep` out (a room of its own, somewhere dark), or back */
  const dark = (() => {
    let saved: { l: THREE.Light; v: number }[] | null = null, env = 1;
    const hold = (): void => { for (const e of saved ?? []) e.l.intensity = 0; };
    return (on: boolean, keep: THREE.Light[] = []): void => {
      let top: THREE.Object3D = scene;
      while (top.parent) top = top.parent;
      const sc = top as THREE.Scene;
      if (on && !saved) {
        saved = [];
        top.traverse((o) => { const l = o as THREE.Light; if (l.isLight && !keep.includes(l)) saved!.push({ l, v: l.intensity }); });
        env = sc.environmentIntensity ?? 1;
        if ('environmentIntensity' in sc) sc.environmentIntensity = 0;
        d.frame.add(hold);
      } else if (!on && saved) {
        d.frame.delete(hold);
        for (const e of saved) e.l.intensity = e.v;
        if ('environmentIntensity' in sc) sc.environmentIntensity = env;
        saved = null;
      }
    };
  })();
  /** his hands up (the police): 0 .. 1 */
  let surrender = 0;
  const _s = new THREE.Vector3(), _t = new THREE.Vector3(), _pole = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();
  d.frame.add(() => {
    const rig = ramu.rider, sk = ramu.skeleton;
    if (surrender <= 0 || !rig || !sk) return;
    _f.set(-Math.sin(ramu.facing), 0, -Math.cos(ramu.facing)); _r.crossVectors(_f, UP);
    for (const side of ['Left', 'Right'] as const) {
      const arm = findBone(sk, `${side}Arm`);
      if (!arm) continue;
      arm.getWorldPosition(_s);
      const out = side === 'Right' ? 1 : -1;
      _t.copy(_s).addScaledVector(UP, 0.5).addScaledVector(_r, out * 0.16).addScaledVector(_f, 0.1);
      _pole.copy(_s).addScaledVector(_r, out * 0.6).addScaledVector(UP, -0.1).addScaledVector(_f, -0.1);
      rig.reach(side, _t, _pole, surrender);
    }
  });
  if (import.meta.env.DEV) Object.assign(window, { __s6: { bike, guards, ladki, room, netaji, kapadia, cakeman, trolley, live, cops, van, BUNGALOW, RALLY, gangs, sites } });

  // =========================================================================== mission 1: to the minister's bungalow
  if (at(1)) {
    ramu.standAt(lane[0] - 0.6, lane[1] - 0.2);
    ramu.faceTowards(cycleAt[0], cycleAt[1]);
    ramu.yaw = ramu.facing;
    await d.scene(async () => {
      d.shot({ pos: P(HOME_DOOR[0] - 4.6, HOME_DOOR[1] - 6.6, 1.7), look: P(HOME_DOOR[0] + 0.6, HOME_DOOR[1] - 1.8, 1.25), fov: 44 }, 0, new THREE.Vector3(0.08, 0, 0.03));
      await d.wait(1.4);
      face(ramu, 38);
      await d.say('lallan', ramu.face, 'bulawa');
    });
    await d.mission(1, 'm.s6.bungalow', [
      { at: () => (bike ? [bike.x, bike.z] : BUNGALOW.road), hint: 'm.s6.bungalow.h1', done: () => !bike || bike.on },
      { at: BUNGALOW.road, hint: 'm.s6.bungalow.h2', done: () => near(BUNGALOW.road, 8) },
    ]);
  }
  if (at(2)) {
    const stopper = guards[1];
    await d.scene(async () => {
      if (bike?.on) bike.put(BUNGALOW.park[0], BUNGALOW.park[1], BUNGALOW.park[2]);
      offBike();
      bike?.put(BUNGALOW.park[0], BUNGALOW.park[1], BUNGALOW.park[2]);
      ramu.standAt(BUNGALOW.road[0], BUNGALOW.road[1]);
      ramu.faceTowards(BUNGALOW.gate[0], BUNGALOW.gate[1]);
      // the house from the lane: the wall, the gate, the men at it
      d.shot({ pos: BUNGALOW.V(18, -3.2, 2.4), look: BUNGALOW.V(34, 18, 3.4), fov: 52 }, 0, new THREE.Vector3(0.25, 0, 0.1));
      await d.wait(2.6);
      stopper.idle();
      await walkP(stopper, BUNGALOW.stop, 1.6);
      stopper.faceTowards(ramu.position.x, ramu.position.z);
      two(ramu, stopper, 3.0, 1.5, 42);
      stopper.gesture('angry_point', 'ruko', 1.5);
      await d.say('guard', stopper.face, 'ruko');
      await d.say('lallan', ramu.face, 'bulaya');
      await d.say('guard', stopper.face, 'jao');
      await walkP(stopper, BUNGALOW.guards[1][0], 1.6);
      stopper.facing = BUNGALOW.guards[1][1];
      stopper.hold('guard_stand');
      await walkMe(BUNGALOW.inside, undefined, 1.5);
    });
    ramu.standUp(BUNGALOW.inside[0], BUNGALOW.inside[1], 0);
    ramu.faceTowards(BUNGALOW.porch[0], BUNGALOW.porch[1]);
    ramu.yaw = ramu.facing; ramu.pitch = -0.12;
    await d.mission(1, 'm.s6.bungalow', [{ at: BUNGALOW.porch, hint: 'm.s6.bungalow.h3', done: (x, z) => dist(x, z, BUNGALOW.porch[0], BUNGALOW.porch[1]) < 2.4 }]);
    // the dark room: the minister on his sofa in the TV's light
    await d.fade(1, 0.6);
    await d.scene(async () => {
      room.show(true);
      const boss = room.boss;
      const me = room.at(1.75, 0, 0.5), bp = boss.position;
      ramu.sitAt(me.x, me.y, me.z, ryTo(bp.x - me.x, bp.z - me.z), 'idle');
      const wide = (): void => d.shot({ pos: room.at(-1.9, 1.55, 2.2), look: room.at(0.5, 1.0, -0.7), fov: 50 }, 0, new THREE.Vector3(0.03, 0, -0.02));
      const onBoss = (): void => d.shot({ pos: room.at(0.75, 1.15, 0.75), look: room.at(-0.05, 1.08, -1.25), fov: 34 }, 0);
      const onMe = (): void => d.shot({ pos: room.at(0.45, 1.35, -0.6), look: room.at(1.75, 1.45, 0.5), fov: 36 }, 0);
      wide();
      await d.fade(0, 0.8);
      await d.wait(1.0);
      onBoss();
      await d.say('sharma', boss.face, 'aao');
      onMe();
      await d.say('lallan', ramu.face, 'ji_malik');
      // the cash: three bundles on to the table
      wide();
      room.lean = 1;
      await d.wait(0.5);
      await Promise.all(notes.map(async (m, i) => {
        await d.wait(i * 0.16);
        const a = room.at(0.3, 0.95, -0.85), b = room.at(-0.18 + i * 0.17, 0.39 + (i === 2 ? 0.03 : 0), 0.06 + (i % 2) * 0.09);
        m.visible = true; m.rotation.set(0, i * 0.7, 0);
        await d.tween(0.42, (k) => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 0.22; m.rotation.x = (1 - k) * 2; });
        void playSfx('thud', 0.25);
      }));
      onBoss();
      await d.say('sharma', boss.face, 'itna');
      onMe();
      await d.say('lallan', ramu.face, 'karna_kya');
      room.lean = 0;
      onBoss();
      await d.say('sharma', boss.face, 'uthwana');
      onMe();
      await d.say('lallan', ramu.face, 'kidnap');
      wide();
      await d.say('sharma', boss.face, 'talent');
      onMe();
      await d.say('lallan', ramu.face, 'par');
      d.shot({ pos: room.at(1.5, 1.4, 1.1), look: room.at(-0.3, 1.15, -1.5), fov: 40 }, 0);
      await d.say('sharma', boss.face, 'chamiya');
      await d.wait(0.5);
      await d.fade(1, 0.7);
      room.show(false);
      for (const m of notes) m.visible = false;
      // out in the garden: the girl, a photograph in her hand
      ramu.sitAt(BUNGALOW.walk[0][0] - 0.5, 0.3, BUNGALOW.walk[0][1], 0, 'idle');
      ladki.visible = true;
      ladki.place(BUNGALOW.walk[0][0] + 0.5, BUNGALOW.walk[0][1]);
      ladki.position.y = 0.3;
      d.shot({ pos: BUNGALOW.V(44, 15, 1.7), look: BUNGALOW.V(40, 27, 1.2), fov: 46 }, 0, new THREE.Vector3(0.1, 0, 0.05));
      await d.fade(0, 0.7);
      ladki.position.y = 0;
      void walkP(ladki, BUNGALOW.walk[1], 1.3).then(() => walkP(ladki, BUNGALOW.girl, 1.3));
      ramu.sitAt(ramu.position.x, 0, ramu.position.z, 0, 'idle');
      await walkMe([BUNGALOW.walk[1][0] - 0.9, BUNGALOW.walk[1][1] + 0.4], undefined, 1.3);
      await walkMe(BUNGALOW.lallan, undefined, 1.3);
      await d.until(() => !ladki.walking || d.skipped);
      ladki.place(BUNGALOW.girl[0], BUNGALOW.girl[1]);
      ladki.faceTowards(BUNGALOW.lallan[0], BUNGALOW.lallan[1]);
      ramu.sitAt(BUNGALOW.lallan[0], 0, BUNGALOW.lallan[1], ryTo(BUNGALOW.girl[0] - BUNGALOW.lallan[0], BUNGALOW.girl[1] - BUNGALOW.lallan[1]), 'idle');
      photo.visible = true; photoHand.holder(ga.root);
      ladki.gesture('give', 'photo', 1.6);
      two(ramu, ladki, 2.9, 1.5, 40, -1);
      await d.say('ladki', ladki.face, 'social');
      face(ladki, 34, -0.5);
      await d.say('ladki', ladki.face, 'rally');
      face(ramu, 36);
      await d.say('lallan', ramu.face, 'accha');
      await d.wait(0.5);
    });
    photoHand.holder(null); photo.visible = false;
    hooks.step(1);
    await hooks.passed?.('m.s6.bungalow.done');
  }

  // =========================================================================== mission 2: the next day, to the rally
  for (const g of guards) g.visible = false;
  ladki.visible = false;
  security = await makeSecurity();
  rallyOn(true);
  if (at(3)) {
    await d.fade(1, 0.8);
    const c = card(t('s6.nextday'), t('s6.nextday.sub'));
    offBike();
    bike?.put(cycleAt[0], cycleAt[1], -Math.PI / 2);
    ramu.standUp(lane[0] - 0.6, lane[1] - 0.2, 0);
    ramu.faceTowards(cycleAt[0], cycleAt[1]);
    ramu.yaw = ramu.facing; ramu.pitch = -0.1;
    await d.wait(2.2);
    c.style.opacity = '0';
    setTimeout(() => c.remove(), 700);
    await d.fade(0, 0.8);
    await d.mission(2, 'm.s6.rally', [
      { at: () => (bike ? [bike.x, bike.z] : RALLY.arrive), hint: 'm.s6.rally.h1', done: () => !bike || bike.on },
      { at: RALLY.arrive, hint: 'm.s6.rally.h2', done: () => near(RALLY.arrive, 9) },
    ]);
  }
  const podiumRy = RALLY.along(1) + Math.PI;
  if (at(4)) {
    await d.scene(async () => {
      if (bike?.on) bike.put(RALLY.park[0], RALLY.park[1], RALLY.park[2]);
      offBike();
      bike?.put(RALLY.park[0], RALLY.park[1], RALLY.park[2]);
      ramu.standAt(RALLY.arrive[0], RALLY.arrive[1]);
      ramu.faceTowards(RALLY.door[0], RALLY.door[1]);
      // the street from over the way in: the crowd, the flags, the stage at its end
      standOn(netaji, [RALLY.podium[0] - RALLY.u[0] * 0.75, RALLY.podium[1] - RALLY.u[1] * 0.75], podiumRy);
      void playSfx('applause', 0.5);
      d.shot({ pos: RALLY.V(93, RALLY.mid + 0.8, 5.6), look: RALLY.V(58, RALLY.mid, 2.2), fov: 50 }, 0, new THREE.Vector3(-RALLY.u[0] * 0.5, -0.05, -RALLY.u[1] * 0.5));
      await d.wait(3.0);
      d.shot({ pos: RALLY.V(63.4, 1.6, 2.5), look: RALLY.V(57.4, -1.6, RALLY.stageH + 1.45), fov: 40 }, 0);
      netaji.gesture('talk', 'bulata', 2.6);
      await d.say('netaji', netaji.face, 'bulata');
      // the social worker up from his chair; the garland over his head
      standOn(kapadia, RALLY.chairs[1], podiumRy);
      kapadia.walkTo(RALLY.cutter[0] - RALLY.u[0] * 0.2, RALLY.cutter[1] - RALLY.u[1] * 0.2, 1.3);
      await d.until(() => !kapadia.walking || d.skipped);
      netaji.faceTowards(kapadia.position.x, kapadia.position.z);
      kapadia.faceTowards(netaji.position.x, netaji.position.z);
      d.shot({ pos: RALLY.V(61.6, -0.6, RALLY.stageH + 1.5), look: RALLY.V(57.9, -1.2, RALLY.stageH + 1.4), fov: 34 }, 0);
      netaji.gesture('give', 'mala', 1.5);
      await d.wait(0.7);
      malaOn = kapadia;
      void playSfx('applause', 0.6);
      await d.wait(1.2);
      await d.say('netaji', netaji.face, 'do_shabd');
      sitDown(netaji, 0);
      standOn(kapadia, [RALLY.podium[0] - RALLY.u[0] * 0.75, RALLY.podium[1] - RALLY.u[1] * 0.75], podiumRy);
      d.shot({ pos: RALLY.V(62.2, -3.0, 1.9), look: RALLY.V(57.5, -2.0, RALLY.stageH + 1.45), fov: 32 }, 0);
      kapadia.gesture('talk', 'bhashan', 3.2);
      await d.say('kapadia', kapadia.face, 'bhashan1');
      kapadia.hold('talk');
      // up on the roofs; then the way in
      { const v = new THREE.Vector3(); security!.at(0, v);
        const [s] = RALLY.in(v.x, v.z);
        d.shot({ pos: RALLY.V(s + 3.2, RALLY.front(1) + 1.2, v.y + 1.9), look: RALLY.V(s - 6, RALLY.mid, v.y - 2.5), fov: 46 }, 0, new THREE.Vector3(0.05, 0, 0.05)); }
      await d.wait(2.4);
      { const v = new THREE.Vector3(); security!.at(1, v);
        d.shot({ pos: RALLY.V(70, RALLY.mid + 1.5, 1.7), look: v.clone().setY(v.y + 1.2), fov: 24 }, 0); }
      await d.wait(2.0);
      d.shot({ pos: RALLY.V(93.2, -1.4, 1.7), look: RALLY.V(89, 2.4, 1.2), fov: 44 }, 0);
      frisker.gesture('ticket_check', 'frisk', 2.0);
      await d.wait(2.0);
      face(ramu, 36, -0.5);
      await d.say('lallan', ramu.face, 'security');
      d.shot({ pos: RALLY.V(92.4, 0.6, 1.6), look: RALLY.V(89.4, 3.6, 1.45), fov: 36 }, 0);
      frisker.hold('talk');
      await d.say('guard', frisker.face, 'cake_aa');
      frisker.hold('guard_stand');
      face(ramu, 34, 0.5, 1.6);
      await d.say('lallan', ramu.face, 'cake');
    });
    hooks.step(2);
  }
  // (as the scene leaves them)
  malaOn = kapadia;
  sitDown(netaji, 0);
  standOn(kapadia, [RALLY.podium[0] - RALLY.u[0] * 0.75, RALLY.podium[1] - RALLY.u[1] * 0.75], podiumRy);
  kapadia.hold('talk');

  // =========================================================================== mission 3: the cake
  /** nobody with a gun gets past the way in: turned back at it until he has the cake */
  let cleared = false, toldT = 0;
  d.frame.add((dt) => {
    toldT -= dt;
    if (cleared || d.cutting || !RALLY.inside(ramu.position.x, ramu.position.z)) return;
    ramu.standAt(RALLY.entry[0], RALLY.entry[1]);
    if (toldT <= 0) { toldT = 4; hooks.note('m.s6.cake.frisk'); frisker.gesture('angry_point', `no${performance.now()}`, 1.5); }
  });
  const laneRy = ryTo(-RALLY.n[0], -RALLY.n[1]);            // (down the lane, toward the street)
  if (at(5)) {
    if (start === 5) { ramu.standAt(RALLY.arrive[0], RALLY.arrive[1]); ramu.faceTowards(RALLY.mouth[0], RALLY.mouth[1]); ramu.yaw = ramu.facing; }
    else ramu.standUp(RALLY.arrive[0], RALLY.arrive[1], 0);
    cakeman.visible = true;
    cakeman.place(RALLY.cakeman[0], RALLY.cakeman[1], laneRy);
    cakeman.faceTowards(RALLY.trolley[0], RALLY.trolley[1]);
    cakeman.hold('talk', 0.6);
    trolley.group.visible = true;
    trolley.put(RALLY.trolley[0], RALLY.trolley[1], Math.atan2(-RALLY.n[0], -RALLY.n[1]));
    let hit = false, hidden = false;
    d.prompt = { key: 'act.s6.hit', when: () => !hit && afoot([cakeman.position.x, cakeman.position.z], 1.7), act: () => { hit = true; } };
    await d.mission(3, 'm.s6.cake', [
      { at: RALLY.cakeman, hint: 'm.s6.cake.h1', done: () => afoot(RALLY.cakeman, 9) },
      { at: () => [cakeman.position.x, cakeman.position.z], hint: 'm.s6.cake.h2', done: () => hit },
    ]);
    d.prompt = null;
    // the blow: down he goes
    ramu.faceTowards(cakeman.position.x, cakeman.position.z);
    ramu.gesture('punch', 1.3);
    await d.wait(0.3);
    void playSfx('punch', 1);
    cakeman.gesture('fall', `out${performance.now()}`, 9999);
    await d.wait(1.3);
    // the pistol into the cake
    const slot: P2 = [trolley.at(0, 0, -1.25).x, trolley.at(0, 0, -1.25).z];
    d.prompt = { key: 'act.s6.hide', when: () => !hidden && afoot(slot, 1.5), act: () => { hidden = true; } };
    await d.mission(3, 'm.s6.cake', [{ at: slot, hint: 'm.s6.cake.h3', done: () => hidden }]);
    d.prompt = null;
    await d.scene(async () => {
      ramu.sitAt(slot[0], 0, slot[1], ryTo(trolley.x - slot[0], trolley.z - slot[1]), 'idle');
      d.shot({ pos: trolley.at(1.5, 1.45, -1.2), look: trolley.at(0, 1.0, -0.1), fov: 36 }, 0);
      draw();
      ramu.gesture('give', 0.9, 0.6);
      await d.wait(0.9);
      holster();
      void playSfx('thud', 0.2);
      await d.wait(0.9);
      // his whites
      await d.fade(1, 0.5);
      dressed = true;
      if (hisWhites) hisWhites.visible = false;
      await d.wait(0.6);
      d.shot(d.front(ramu, { dist: 2.4, side: 0.7, drop: 0.2, fov: 40 }), 0);
      await d.fade(0, 0.5);
      await d.wait(1.2);
    });
    ramu.standUp(slot[0], slot[1], 0);
    hooks.note('m.s6.cake.dressed');
  }
  if (at(6)) {
    dressed = true;
    if (hisWhites) hisWhites.visible = false;
    cakeman.visible = true;
    if (start === 6) {
      cakeman.place(RALLY.cakeman[0], RALLY.cakeman[1], laneRy);
      cakeman.gesture('fall', 'out', 9999);
      trolley.group.visible = true;
      trolley.put(RALLY.trolley[0], RALLY.trolley[1], Math.atan2(-RALLY.n[0], -RALLY.n[1]));
      const b = trolley.at(0, 0, -1.25);
      ramu.standAt(b.x, b.z);
      ramu.faceTowards(trolley.x, trolley.z); ramu.yaw = ramu.facing;
    }
    d.prompt = { key: 'act.s6.push', when: () => !pushing && afoot([trolley.at(0, 0, -1.1).x, trolley.at(0, 0, -1.1).z], 1.6), act: () => { pushing = true; } };
    await d.mission(3, 'm.s6.cake', [
      { at: () => [trolley.x, trolley.z], hint: 'm.s6.cake.h4', done: () => pushing },
      { at: RALLY.entry, hint: 'm.s6.cake.h5', done: (x, z) => pushing && dist(x, z, RALLY.entry[0], RALLY.entry[1]) < 2.6 },
    ]);
    d.prompt = null;
    // at the way in: the frisking that is not one
    await d.scene(async () => {
      ramu.sitAt(RALLY.entry[0], 0, RALLY.entry[1], ryTo(-RALLY.u[0], -RALLY.u[1]), 'idle');
      frisker.idle();
      frisker.faceTowards(ramu.position.x, ramu.position.z);
      d.shot({ pos: RALLY.V(92.6, -0.4, 1.7), look: RALLY.V(90.4, 2.6, 1.3), fov: 42 }, 0);
      frisker.gesture('angry_point', 'ruk', 1.4);
      await d.say('guard', frisker.face, 'ruk_cake');
      await d.say('lallan', ramu.face, 'cake_hai');
      frisker.gesture('ticket_check', 'look', 1.8);
      await d.wait(1.6);
      await d.say('guard', frisker.face, 'jaa');
      cleared = true;
      d.shot({ pos: RALLY.V(86.2, 4.2, 1.9), look: RALLY.V(89.4, 2.1, 1.2), fov: 44 }, 0);
      await walkMe(RALLY.within, undefined, 1.2);
    });
    cleared = true;
    ramu.standUp(RALLY.within[0], RALLY.within[1], 0);
    ramu.yaw = ramu.facing; ramu.pitch = -0.1;
    await d.mission(3, 'm.s6.cake', [{ at: RALLY.stepsFoot, hint: 'm.s6.cake.h6', done: (x, z) => dist(x, z, RALLY.stepsFoot[0], RALLY.stepsFoot[1]) < 1.9 }]);
    hooks.step(3);
    await hooks.passed?.('m.s6.cake.done');
  }
  cleared = true;
  dressed = true;
  pushing = false;
  if (hisWhites) hisWhites.visible = false;
  cakeOnStage();

  // =========================================================================== mission 4: the cake cut; the fight
  const stageRy = podiumRy;
  /** the crowd gone (the standing ones at a cut; the live ones running for the way in), the stage empty */
  const scatter = (now: boolean): void => {
    sites.crowd.visible = false; sites.crowdSolid(false);
    frisker.visible = false;
    for (const p of seated) p.visible = false;
    live.forEach((p, i) => {
      if (now) { p.visible = false; return; }
      p.solid = null;
      void (async () => {
        p.walkTo(RALLY.within[0] + (i % 3 - 1) * 0.4, RALLY.within[1] + (i % 2) * 0.4, 4.2 + (i % 4) * 0.3);
        await d.until(() => !p.walking);
        const [x, z] = RALLY.at(112 + i * 1.5, RALLY.mid + (i % 5 - 2) * 1.2);
        p.walkTo(x, z, 4.6);
        await d.until(() => !p.walking);
        p.visible = false;
      })();
    });
  };
  const behind = RALLY.behindCake;
  const toCake = ryTo(RALLY.u[0], RALLY.u[1]);              // (facing the crowd, the cake before him)
  const downBehindCake = (): void => { ramu.sitAt(behind[0], RALLY.stageH, behind[1], toCake, 'crouch'); };
  if (at(7)) {
    await d.fade(1, 0.5);
    await d.scene(async () => {
      ramu.sitAt(RALLY.beside[0], RALLY.stageH, RALLY.beside[1], ryTo(RALLY.cutter[0] - RALLY.beside[0], RALLY.cutter[1] - RALLY.beside[1]), 'idle');
      sitDown(netaji, 0);
      d.shot({ pos: RALLY.V(63.0, -0.2, 2.0), look: RALLY.V(57.6, -1.2, RALLY.stageH + 1.35), fov: 40 }, 0);
      await d.fade(0, 0.6);
      kapadia.gesture('talk', 'bhashan2', 3.0);
      await d.say('kapadia', kapadia.face, 'bhashan2');
      void playSfx('applause', 0.7);
      kapadia.idle();
      // the leader up, to the cake; the sword
      standOn(netaji, RALLY.chairs[0], stageRy);
      netaji.walkTo(RALLY.cutter[0], RALLY.cutter[1], 1.2);
      d.shot({ pos: RALLY.V(62.6, 1.4, 1.9), look: RALLY.V(58.0, 0.1, RALLY.stageH + 1.2), fov: 38 }, 0);
      await d.until(() => !netaji.walking || d.skipped);
      netaji.place(RALLY.cutter[0], RALLY.cutter[1]);
      netaji.faceTowards(RALLY.cake[0], RALLY.cake[1]);
      await d.say('netaji', netaji.face, 'cake_kato');
      sword.visible = true; swordHand.holder(na.root);
      netaji.gesture('mic_take', 'draw', 1.4);
      await d.wait(1.5);
      d.shot({ pos: RALLY.V(60.6, 1.5, RALLY.stageH + 1.6), look: RALLY.V(58.2, 0.3, RALLY.stageH + 1.25), fov: 34 }, 0);
      netaji.gesture('throw', 'cut', 1.2);
      await d.wait(0.75);
      // it sticks: left standing in the cake
      swordHand.holder(null);
      { const p = trolley.at(0.08, 1.33, 0.02); sword.position.copy(p); sword.rotation.set(Math.PI - 0.5, RALLY.across(1), 0.12); sword.position.y += 0.62; }
      void playSfx('thud', 0.5);
      netaji.gesture('disappointed', 'stuck', 1.5);
      await d.wait(1.0);
      netaji.faceTowards(ramu.position.x, ramu.position.z);
      face(netaji, 34, 0.5);
      await d.say('netaji', netaji.face, 'ye_kya');
      // he comes round to look; the pistol out of the cake, to the leader's head
      d.shot({ pos: RALLY.V(60.9, 2.6, RALLY.stageH + 1.55), look: RALLY.V(57.7, 0.3, RALLY.stageH + 1.2), fov: 40 }, 0);
      await walkMe(behind, toCake, 1.2);
      ramu.gesture('take', 1.1, 0.3);
      await d.wait(0.8);
      draw();
      ramu.sitAt(behind[0], RALLY.stageH, behind[1], ryTo(netaji.position.x - behind[0], netaji.position.z - behind[1]), 'gun_aim');
      ramu.holdClip('gun_aim', true);
      void playSfx('cock', 0.8);
      netaji.gesture('hit', 'start', 0.8);
      d.shot({ pos: RALLY.V(59.9, 0.5, RALLY.stageH + 1.6), look: RALLY.V(57.7, 0.0, RALLY.stageH + 1.45), fov: 36 }, 0);
      await d.wait(0.9);
      await d.say('lallan', ramu.face, 'maaf');
      // and round on to the social worker
      ramu.sitAt(behind[0], RALLY.stageH, behind[1], ryTo(kapadia.position.x - behind[0], kapadia.position.z - behind[1]), 'gun_aim');
      ramu.holdClip('gun_aim', true);
      kapadia.faceTowards(behind[0], behind[1]);
      d.shot({ pos: RALLY.V(60.4, -2.9, RALLY.stageH + 1.55), look: RALLY.V(57.8, -0.9, RALLY.stageH + 1.4), fov: 38 }, 0);
      await d.wait(1.1);
      // a sniper: his leg
      { const v = new THREE.Vector3(); security!.at(0, v);
        d.shot({ pos: v.clone().add(new THREE.Vector3(RALLY.u[0] * 1.6, 1.75, RALLY.u[1] * 1.6)), look: P(behind[0], behind[1], RALLY.stageH + 0.9), fov: 30 }, 0);
        await d.wait(0.8);
        const leg = P(behind[0], behind[1], RALLY.stageH + 0.45);
        arms().gun.shotFx(v.clone().setY(v.y + 1.45).lerp(leg, 0.04), leg, 1, true, true);
        arms().shotBy(14); }
      ramu.limp = true;
      ramu.flinch();
      void playSfx('screams', 0.9);
      d.shot({ pos: RALLY.V(60.2, 2.4, RALLY.stageH + 1.2), look: RALLY.V(57.4, 0.6, RALLY.stageH + 0.7), fov: 40 }, 0);
      ramu.sitAt(behind[0], RALLY.stageH, behind[1], toCake, 'crouch');
      await d.wait(0.9);
      // the two off the stage and away through the crowd, out at the way in and left into the gully
      scatter(false);
      for (const [i, p] of [netaji, kapadia].entries()) {
        const [x, z] = RALLY.at(64 + i * 1.4, 2.2 - i * 0.5);
        p.place(x, z); p.position.y = 0; p.idle(); p.solid = null;
        void (async () => {
          await walkP(p, RALLY.within, 4.4 - i * 0.2);
          await walkP(p, RALLY.at(RALLY.crossS - 0.4 + i * 0.5, 2.4), 4.4);
          await walkP(p, RALLY.lane(16), 4.6);
          p.visible = false;
        })();
      }
      d.shot({ pos: RALLY.V(59.2, -2.6, RALLY.stageH + 2.1), look: RALLY.V(80, 2.0, 1.0), fov: 46 }, 0);
      await d.wait(3.4);
      d.shot({ pos: RALLY.V(99.5, -3.4, 2.2), look: RALLY.V(RALLY.crossS, 5.5, 1.1), fov: 44 }, 0);
      await d.until(() => !netaji.visible || d.skipped);
      await d.wait(0.4);
    });
  }
  ramu.limp = true;
  scatter(true);
  for (const p of [netaji, kapadia]) p.visible = false;
  malaOn = null;
  swordHand.holder(null);
  { const p = trolley.at(0.08, 1.33, 0.02); sword.visible = true; sword.position.copy(p); sword.rotation.set(Math.PI - 0.5, RALLY.across(1), 0.12); sword.position.y += 0.62; }
  if (at(8)) {
    const c = arms();
    for (;;) {
      const g = security!;
      draw();
      downBehindCake();
      ramu.standUp(behind[0], behind[1], RALLY.stageH);
      ramu.faceTowards(behind[0] + RALLY.u[0] * 5, behind[1] + RALLY.u[1] * 5);
      ramu.yaw = ramu.facing; ramu.pitch = 0.02;
      ramu.upToAim = true;
      loose(g, SNIPERS + RALLY.ground.length);
      let out = false;
      await d.mission(4, 'm.s6.fight', [{ at: null, hint: () => t(isTouch ? 'm.s6.fight.h1.touch' : 'm.s6.fight.h1', { n: g.left }), done: () => (out = !!hooks.knockedOut?.()) || g.left === 0 }]);
      if (!out) break;
      // shot down: he wakes in the hospital (main.ts); again from behind the cake, all of them back at their places
      hooks.note('fail.s6.shot');
      g.holdFire = true; g.blind = true;
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(1.5);
      await d.fade(1, 0.6);
      dropGang(g);
      security = await makeSecurity();
      downBehindCake();
      await d.fade(0, 0.6);
    }
    c.gun.removeTargets(security!);
    ramu.upToAim = false;
    hooks.step(4);
    await hooks.passed?.('m.s6.fight.done');
  }
  dropGang(security);
  security = null;

  // =========================================================================== mission 5: after them, limping
  const endAt: P2 = RALLY.at(RALLY.endS - 0.6, RALLY.lane2D + 3.6);                    // where he comes round the corner to
  const body: P2 = RALLY.at(RALLY.endS - 0.4, RALLY.lane2D + 7.6), cower: P2 = RALLY.at(RALLY.endS + 1.5, RALLY.lane2D + 9.4);
  if (at(9)) {
    const c = arms();
    draw();
    ramu.upToAim = false;
    if (start === 9) { ramu.standAt(behind[0], behind[1], RALLY.stageH); ramu.faceTowards(RALLY.stepsTop[0], RALLY.stepsTop[1]); ramu.yaw = ramu.facing; }
    // the security in the gullies: three and three and three, each lot let loose as he comes to their lane
    const laneCover = (pts: P2[]): P2[] => pts;
    const waves: { g: Daakus; on: boolean; when: () => boolean }[] = [];
    const wave = async (places: P2[], cover: P2[], when: () => boolean): Promise<void> => {
      const g = await Daakus.placed(c.world, ramu, places.map(([x, z]) => ({ x, z, heading: Math.atan2(RALLY.mouth[0] - x, RALLY.mouth[1] - z) })), { rig: 'security' });
      g.cover = laneCover(cover);
      g.hunt = true;
      g.sightRange = 46; g.shootRange = 38;
      wire(g);
      g.group.visible = false;
      waves.push({ g, on: false, when });
    };
    const inR = (): [number, number] => RALLY.in(ramu.position.x, ramu.position.z);
    const crossCover: P2[] = [], lane2Cover: P2[] = [];
    for (let dd = 9; dd < 56; dd += 5.5) crossCover.push(RALLY.lane(dd, (Math.round(dd) % 2 ? 1 : -1) * 1.15));
    for (let s = RALLY.crossS + 6; s < RALLY.endS - 4; s += 5.5) lane2Cover.push(RALLY.lane2(s, (Math.round(s) % 2 ? 1 : -1) * 1.15));
    await Promise.all([
      wave([RALLY.lane(17, 0.8), RALLY.lane(24, -0.9), RALLY.lane(34, 0.6)], crossCover, () => { const [s, dd] = inR(); return dd > 2.5 && Math.abs(s - RALLY.crossS) < 9; }),
      wave([RALLY.lane2(113, 0.8), RALLY.lane2(121, -0.8), RALLY.lane2(130, 0.5)], lane2Cover, () => { const [s, dd] = inR(); return dd > 16 && s > RALLY.crossS - 3; }),
      wave([RALLY.lane2(148, -0.8), RALLY.lane2(157, 0.8), RALLY.lane2(166, -0.4)], lane2Cover, () => { const [s, dd] = inR(); return dd > 24 && s > 126; }),
    ]);
    const watch = (): void => {
      for (const w of waves) if (!w.on && w.when()) { w.on = true; w.g.group.visible = true; loose(w.g, 3); }
    };
    d.frame.add(watch);
    const left = (): number => waves.reduce((n, w) => n + w.g.left, 0);
    // where he is put back if they shoot him down: the last corner he had come to
    const marks: P2[] = [[behind[0], behind[1]], RALLY.mouth, RALLY.turn2, RALLY.lane2(140)];
    let mark = 0, heard = false;
    const steps = [
      { at: RALLY.mouth, hint: 'm.s6.chase.h1', r: 4.5 }, { at: RALLY.turn2, hint: 'm.s6.chase.h2', r: 3.6 },
      { at: RALLY.lane2(140), hint: 'm.s6.chase.h3', r: 4.5 }, { at: endAt, hint: 'm.s6.chase.h4', r: 3.2 },
    ];
    d.frame.add(() => {
      if (heard) return;
      const [s, dd] = inR();
      if (dd > RALLY.lane2D - 3 && s > RALLY.endS - 22) { heard = true; void playSfx('shot', 1); hooks.note('m.s6.chase.shot'); }
    });
    for (let i = mark; i < steps.length;) {
      const st = steps[i];
      let out = false;
      await d.mission(5, 'm.s6.chase', [{ at: st.at, hint: () => t(st.hint as Parameters<typeof t>[0], { n: left() }), done: (x, z) => (out = !!hooks.knockedOut?.()) || dist(x, z, st.at[0], st.at[1]) < st.r }]);
      if (!out) { mark = ++i; continue; }
      hooks.note('fail.s6.shot');
      for (const w of waves) { w.g.holdFire = true; w.g.blind = true; w.g.calm(); }
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(1.5);
      await d.fade(1, 0.6);
      const m = marks[mark];
      ramu.standUp(m[0], m[1], mark ? 0 : RALLY.stageH);
      ramu.limp = true;
      draw();
      for (const w of waves) if (w.on && w.g.left) { w.g.blind = false; setTimeout(() => { w.g.holdFire = false; }, GRACE * 1000); }
      await d.fade(0, 0.6);
    }
    d.frame.delete(watch);
    for (const w of waves) { w.g.holdFire = true; w.g.blind = true; c.gun.removeTargets(w.g); }
  }

  // =========================================================================== the end: the corner, the police, the lock-up
  {
    const cellAt = P(RALLY.end[0], RALLY.end[1], 320);
    const cell = new THREE.Group();
    cell.position.copy(cellAt);
    const bulb = new THREE.PointLight('#ffd9a0', 0, 9, 1.4);
    { const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
      const wall = std('#6f6a5c', { side: THREE.BackSide }), flr = std('#4a463e', { side: THREE.BackSide });
      const shell = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3, 6.4), [wall, wall, wall, flr, wall, wall]); shell.position.y = 1.5; cell.add(shell);
      const iron = std('#1d1e21', { metalness: 0.6, roughness: 0.5 });
      for (let x = -1.65; x <= 1.66; x += 0.15) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 3, 6), iron); b.position.set(x, 1.5, 0.6); cell.add(b); }
      for (const y of [0.25, 1.4, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 0.03), iron); b.position.set(0, y, 0.6); cell.add(b); }
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), std('#5a4632')); bench.position.set(-0.4, 0.44, -2.75); cell.add(bench);
      for (const x of [-1.2, 0.4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.46), std('#3a3a3c')); l.position.set(x, 0.22, -2.75); cell.add(l); }
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 10), std('#8a4a2c')); pot.position.set(1.3, 0.12, -2.7); cell.add(pot);
      bulb.position.set(0, 2.6, 1.9); cell.add(bulb);
      cell.visible = false; scene.add(cell); }
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.62, 22).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a0808', roughness: 0.25, transparent: true, opacity: 0.92 }));
    pool.position.set(body[0] - 0.25, 0.1, body[1] + 0.1); pool.scale.set(0.1, 1, 0.1); scene.add(pool);
    const dropped = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.19), new THREE.MeshStandardMaterial({ color: '#1a1a1c', metalness: 0.6, roughness: 0.4 }));
    dropped.position.set(body[0] + 0.9, 0.11, body[1] - 0.8); dropped.rotation.y = 0.8; scene.add(dropped);
    hooks.keepTrafficOff?.(endAt[0], endAt[1], 40);
    holster();
    await d.scene(async () => {
      ramu.limp = true;
      ramu.standUp(endAt[0], endAt[1], 0);
      ramu.sitAt(endAt[0], 0, endAt[1], ryTo(body[0] - endAt[0], body[1] - endAt[1]), 'idle');
      for (const p of [netaji, kapadia]) { p.visible = true; p.solid = null; p.position.y = 0; }
      netaji.place(body[0], body[1], ryTo(RALLY.n[0], RALLY.n[1]));
      netaji.gesture('fall', 'dead', 99999);
      kapadia.place(cower[0], cower[1]);
      kapadia.faceTowards(endAt[0], endAt[1]);
      kapadia.talkClip = null;                             // (he speaks from where he crouches: no standing up to shout)
      kapadia.hold('crouch', 0.7);
      let shield = 1;
      const cowering = (): void => { if (shield > 0 && kapadia.visible) handsUp(kapadia, shield * 0.8); };
      d.frame.add(cowering);
      void d.tween(6, (k) => pool.scale.set(0.1 + k * 0.9, 1, 0.1 + k * 0.9));
      // round the corner: the leader on the ground, the blood, the other against the wall
      d.shot({ pos: P(endAt[0] - RALLY.n[0] * 2.4 + RALLY.u[0] * 0.6, endAt[1] - RALLY.n[1] * 2.4 + RALLY.u[1] * 0.6, 1.5), look: P(body[0], body[1], 0.4), fov: 46 }, 0, new THREE.Vector3(RALLY.n[0] * 0.2, 0, RALLY.n[1] * 0.2));
      await d.wait(2.4);
      d.shot({ pos: P(body[0] + RALLY.u[0] * 1.3 - RALLY.n[0] * 0.8, body[1] + RALLY.u[1] * 1.3 - RALLY.n[1] * 0.8, 0.9), look: P(body[0], body[1], 0.25), fov: 40 }, 0);
      await d.wait(1.8);
      face(ramu, 36);
      await d.say('lallan', ramu.face, 'netaji');
      d.shot({ pos: P(cower[0] - RALLY.n[0] * 1.9 - RALLY.u[0] * 0.5, cower[1] - RALLY.n[1] * 1.9 - RALLY.u[1] * 0.5, 0.95), look: P(cower[0], cower[1], 0.75), fov: 34 }, 0);
      await d.say('kapadia', kapadia.face, 'mat_maaro');
      // the police: the siren, the Scorpio up the lane, two of them out of it
      const stopAt: P2 = [body[0] + RALLY.n[0] * 9.5, body[1] + RALLY.n[1] * 9.5], farAt: P2 = [body[0] + RALLY.n[0] * 34, body[1] + RALLY.n[1] * 34];
      van.put(farAt[0], farAt[1], -RALLY.n[0], -RALLY.n[1]);
      van.visible = true;
      van.sirenOn(true, 0.1);
      const flash = (dt: number): void => van.update(dt, () => 3, 0);
      d.frame.add(flash);
      ramu.sitAt(endAt[0], 0, endAt[1], ryTo(farAt[0] - endAt[0], farAt[1] - endAt[1]), 'idle');
      d.shot({ pos: P(endAt[0] + RALLY.u[0] * 1.2 - RALLY.n[0] * 1.5, endAt[1] + RALLY.u[1] * 1.2 - RALLY.n[1] * 1.5, 1.7), look: P(stopAt[0], stopAt[1], 1.2), fov: 44 }, 0);
      await d.tween(3.2, (k) => { const e = 1 - (1 - k) * (1 - k); van.moveTo(farAt[0] + (stopAt[0] - farAt[0]) * e, farAt[1] + (stopAt[1] - farAt[1]) * e); });
      van.sirenOn(false);
      cops.forEach((p, i) => {
        const sd = i ? 1 : -1;
        p.visible = true; p.position.y = 0;
        p.place(stopAt[0] + RALLY.u[0] * sd * 1.5, stopAt[1] + RALLY.u[1] * sd * 1.5);
        p.walkTo(body[0] + RALLY.n[0] * 3.2 + RALLY.u[0] * sd * 1.2, body[1] + RALLY.n[1] * 3.2 + RALLY.u[1] * sd * 1.2, 2.4);
      });
      await d.until(() => cops.every((p) => !p.walking) || d.skipped);
      for (const p of cops) { p.faceTowards(endAt[0], endAt[1]); p.gesture('angry_point', `hu${performance.now()}`, 2.4); }
      d.shot({ pos: P(endAt[0] - RALLY.n[0] * 1.4 - RALLY.u[0] * 1.6, endAt[1] - RALLY.n[1] * 1.4 - RALLY.u[1] * 1.6, 1.6), look: P(cops[0].position.x, cops[0].position.z, 1.4), fov: 42 }, 0);
      await d.say('police', cops[0].face, 'haath_upar');
      face(ramu, 38, -0.5, 2.3);
      await d.tween(0.7, (k) => { surrender = k; });
      await d.say('lallan', ramu.face, 'maine_nahi');
      await d.say('police', cops[1].face, 'chup');
      // the other one, watching between his fingers
      shield = 0.45;
      kapadia.lookAt(ramu);
      d.shot({ pos: P(cower[0] - RALLY.n[0] * 1.3 - RALLY.u[0] * 0.3, cower[1] - RALLY.n[1] * 1.3 - RALLY.u[1] * 0.3, 0.85), look: P(cower[0], cower[1], 0.8), fov: 26 }, 0, new THREE.Vector3(-RALLY.n[0] * 0.05, 0, -RALLY.n[1] * 0.05));
      await d.wait(2.6);
      await d.fade(1, 0.9);
      d.frame.delete(cowering);
      d.frame.delete(flash);
      van.visible = false;
      surrender = 0;
      for (const p of [netaji, kapadia, ...cops]) p.visible = false;
      // the lock-up
      const c = card(t('s6.lockup'), t('s6.lockup.sub'));
      await d.wait(2.0);
      c.style.opacity = '0';
      setTimeout(() => c.remove(), 700);
      cell.visible = true;
      dark(true, [bulb]);
      bulb.intensity = 9;
      dressed = false;
      ramu.limp = false;
      ramu.sitAt(cellAt.x - 0.4, cellAt.y - 0.02, cellAt.z - 2.62, 0, 'sitting_talking');
      cops[0].visible = true;
      cops[0].place(cellAt.x + 0.9, cellAt.z + 1.5, Math.PI);
      cops[0].position.y = cellAt.y;
      d.shot({ pos: P(cellAt.x + 0.2, cellAt.z + 2.6, cellAt.y + 1.45), look: P(cellAt.x - 0.4, cellAt.z - 2.6, cellAt.y + 0.95), fov: 40 }, 0, new THREE.Vector3(0, 0, -0.12));
      await d.fade(0, 1.0);
      void playSfx('thud', 0.7);
      await d.wait(1.2);
      cops[0].walkTo(cellAt.x + 3.4, cellAt.z + 1.5, 1.2);
      await d.wait(2.6);
      d.shot({ pos: P(cellAt.x - 0.1, cellAt.z + 0.95, cellAt.y + 1.25), look: P(cellAt.x - 0.4, cellAt.z - 2.6, cellAt.y + 1.0), fov: 30 }, 0, new THREE.Vector3(0, 0, -0.06));
      await d.wait(3.2);
      await d.fade(1, 1.2);
    });
    hooks.step(5);
    await hooks.done(undefined, true);
  }
}
