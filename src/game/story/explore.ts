import * as THREE from 'three';
import type { Director } from './director';
import type { Ramu } from '../../player/ramu';
import type { Daakus } from '../daakus';
import { BULLET_SPEED } from '../../player/gun';
import { gltfLoader } from '../../world/gltf';
import { GALLERY } from '../../world/mautKuan';
import { KUAN, STAGE } from '../../world/melaSite';

/*
 Explore world's mission, the scripted parts (the daakus themselves: src/game/daakus.ts):
 - the ambush: Ramu climbs to the top of the maut ka kuan, where the leader is said to hide, and goes round to the side
   facing the kavi sammelan's stage (mission 1: wellSpot). Only then do the leader and his two men appear on the stage;
   one of the men fires, and the bullet comes at Ramu in slow motion (the bullet cam) and hits him; he turns, and the
   camera finds the leader with a man either side, aiming at him (a cutscene: Skip lands in the same place); then
   mission 2, kill the leader, and the three shoot at him;
 - the bullet cam: that shot, and a shot of Ramu's that will hit the leader, followed from beside the bullet in slow
   motion all the way, and a moment after it lands.
*/

/** Ramu up on the well's gallery (its floor is the wall's top) */
export const onGallery = (r: Ramu): boolean =>
  r.position.y > GALLERY.y - 1.5 && Math.hypot(r.position.x - KUAN.x, r.position.z - KUAN.z) < KUAN.r + 2;

/** the place on the well's gallery nearest the stage: where mission 1 sends Ramu, and where the ambush is sprung */
export function wellSpot(): [number, number] {
  const sx = (STAGE.x0 + STAGE.x1) / 2 - KUAN.x, sz = (STAGE.z0 + STAGE.z1) / 2 - KUAN.z, l = Math.hypot(sx, sz);
  const r = (GALLERY.r0 + GALLERY.r1) / 2;
  return [KUAN.x + (sx / l) * r, KUAN.z + (sz / l) * r];
}
const SPOT_R = 4;             // m from wellSpot that springs it

/** waits for Ramu at wellSpot, then springs the ambush; resolves once he has control again (mission 2 then) */
export async function exploreAmbush(d: Director, ramu: Ramu, daakus: Daakus, cam: BulletCam): Promise<void> {
  const [wx, wz] = wellSpot();
  await d.until(() => onGallery(ramu) && !ramu.knockedOut && Math.hypot(ramu.position.x - wx, ramu.position.z - wz) < SPOT_R);
  // they appear, aim (a moment: the guns up), and one of the men fires; the bullet cam takes it to him
  daakus.holdFire = true;
  daakus.reveal();
  const t0 = performance.now();
  await d.until(() => daakus.stageAimed || performance.now() - t0 > 1500);
  let flew = false;
  daakus.onFiring = (muzzle, end, land) => (flew = cam.start(muzzle, end, land, false, 'rifle'));
  daakus.openFire(true);
  daakus.onFiring = null;
  if (flew) await d.until(() => !cam.active);
  await d.scene(async () => {
    const L = daakus.leader, sp = L.position, R = ramu.position;
    // he turns to where it came from
    ramu.faceTowards(sp.x, sp.z);
    ramu.yaw = Math.atan2(R.x - sp.x, R.z - sp.z);
    ramu.pitch = -0.08;
    const to = new THREE.Vector3(sp.x - R.x, 0, sp.z - R.z).normalize();
    const right = new THREE.Vector3(-to.z, 0, to.x);
    const stageLook = new THREE.Vector3(sp.x, sp.y + 1.4, sp.z);
    // over his shoulder, out across the mela to the stage
    d.shot({ pos: R.clone().addScaledVector(to, -2.4).addScaledVector(right, 0.75).setY(R.y + 2.0), look: stageLook, fov: 40 }, 0.6);
    await d.wait(1.6);
    // the zoom: from far down the line to the leader's face and his gun
    const far = d.front(L, { dist: 9, side: 0.8, up: 0.9, drop: 0.2, fov: 36 });   // (inside the sammelan: its gate's banners are further out)
    d.shot(far, 0);
    await d.wait(0.15);
    d.shot(d.front(L, { dist: 3.2, side: 0.5, up: 0.05, drop: 0.25, fov: 30 }), 1.1);
    await d.wait(1.9);
    // the three of them, aiming
    const heads = daakus.stageHeads();
    const mid = heads.reduce((a, h) => a.add(h), new THREE.Vector3()).divideScalar(Math.max(1, heads.length));
    const wide = d.front(L, { dist: 5, side: -0.6, up: -0.1, drop: 0.3, fov: 52 });   // (under the sammelan's banners)
    wide.look.copy(mid).setY(mid.y - 0.35);
    d.shot(wide, 0.7);
    await d.wait(1.8);
  });
  daakus.holdFire = false;
}

/**
 * The bullet cam: Gun.onHitting hands it a shot at the leader; the game's clock slowed (Director.timeScale) so the
 * flight takes about FLIGHT s, the camera rides just behind and beside the bullet, the hit lands when it gets there, then
 * a beat at a quarter speed on him before it all comes back.
 */
const FLIGHT = 1.8;           // s (real time) the bullet takes to get there
const AFTER = 1.5;            // s (real) held on him after it lands

export type Round = 'pistol' | 'rifle';
/** m, nose to base (as built) */
const ROUND_LEN: Record<Round, number> = { pistol: 0.0297, rifle: 0.076 };
/** the camera's distance at the start of the flight, side-on, as a share of the stand-in's (the 9 mm is small) */
const ROUND_NEAR: Record<Round, number> = { pistol: 0.62, rifle: 0.9 };

export class BulletCam {
  private on = false;
  private t = 0;
  private hold = 0;
  private landed = false;
  private from = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private side = new THREE.Vector3();
  private len = 0;
  private land: () => void = () => {};
  private release = true;
  /** m above the line it flew, the camera once it lands (from above, by default; level, looking in through a window) */
  private landUp = 0.9;
  private bullet: THREE.Group;
  /** the rounds, their real size (tools/blender/build_props.py build_bullets): Ramu's revolver fires the 9 mm, the
   daakus' guns the big rifle round. Until they load (or if they do not), the drawn one below stands in */
  private rounds: Record<Round, THREE.Object3D | null> = { pistol: null, rifle: null };
  private stand: THREE.Object3D[] = [];
  private trail: THREE.Mesh;
  private round: Round = 'pistol';
  /** how far the camera keeps from the round, by its size: the small 9 mm closer */
  private near = 1;

  constructor(scene: THREE.Scene, private d: Director) {
    // the stand-in: a revolver round, a lead nose on a brass case, its long axis on +z
    this.bullet = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.85, roughness: 0.3, emissive: '#1a1205' });
    const lead = new THREE.MeshStandardMaterial({ color: '#8d8f94', metalness: 0.7, roughness: 0.35, emissive: '#202226' });
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 16).rotateX(Math.PI / 2), brass);
    caseM.position.z = -0.025;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.6), lead);
    // a faint streak of disturbed air behind it, so its path reads at a glance
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, 1.6, 8, 1, true).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff4d8', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    trail.position.z = -0.05 - 0.8;
    this.trail = trail;
    this.stand = [caseM, nose];
    this.bullet.add(caseM, nose, trail);
    this.bullet.visible = false;
    scene.add(this.bullet);
    const loader = gltfLoader();
    for (const [k, url] of [['pistol', 'models/bullet_9mm.glb'], ['rifle', 'models/bullet_rifle.glb']] as const) {
      loader.loadAsync(url).then((g) => {
        const o = g.scene;
        o.visible = false;
        this.bullet.add(o);
        this.rounds[k] = o;
        if (this.on) this.show();
      }).catch(() => { /* the stand-in flies */ });
    }
  }

  /** the round this shot flies (its model when it has loaded, else the stand-in), and its trail behind it */
  private show(): void {
    const o = this.rounds[this.round];
    for (const k of ['pistol', 'rifle'] as const) { const r = this.rounds[k]; if (r) r.visible = r === o; }
    for (const m of this.stand) m.visible = !o;
    const len = o ? ROUND_LEN[this.round] : 0.08;
    this.trail.position.z = -len / 2 - 0.8;
    this.near = o ? ROUND_NEAR[this.round] : 1;
  }

  get active(): boolean { return this.on; }

  /**
   * a shot to follow: from `muzzle` to `end`; `land` when it gets there. False if one is already flying. `release`
   * false: the camera and the black bars are left as they are at the end (a cutscene follows on). `round`: which one
   * flies (Ramu's revolver: 'pistol'; the daakus' guns: 'rifle')
   */
  start(muzzle: THREE.Vector3, end: THREE.Vector3, land: () => void, release = true, round: Round = 'pistol', landUp = 0.9): boolean {
    if (this.on) return false;
    this.landUp = landUp;
    this.round = round;
    this.show();
    this.release = release;
    this.on = true;
    this.t = 0; this.hold = 0; this.landed = false;
    this.from.copy(muzzle);
    this.len = Math.max(0.5, muzzle.distanceTo(end));
    this.dir.copy(end).sub(muzzle).divideScalar(this.len);
    this.side.set(-this.dir.z, 0, this.dir.x).normalize();
    this.land = land;
    this.d.timeScale = Math.max(0.012, Math.min(0.25, this.len / BULLET_SPEED / FLIGHT));
    this.d.locked = true;
    this.d.subs.cinema(true);
    this.bullet.visible = true;
    this.frame();
    return true;
  }

  /** `dt` the game's (slowed) time, `real` the wall clock's */
  update(dt: number, real: number): void {
    if (!this.on) return;
    this.t += dt;
    if (!this.landed && this.t * BULLET_SPEED >= this.len) {
      this.landed = true;
      this.bullet.visible = false;
      this.land();
      this.d.timeScale = 0.25;                           // the fall, slowed
    }
    if (this.landed && (this.hold += real) >= AFTER) {
      this.on = false;
      this.d.timeScale = 1;
      if (this.release) {
        this.d.subs.cinema(false);
        this.d.cam.release(0.6);
        this.d.locked = false;
      }
      return;
    }
    this.frame();
  }

  /** the camera just behind and beside the bullet, looking on down its way (after it lands: where it landed) */
  private frame(): void {
    const run = Math.min(this.len, this.t * BULLET_SPEED);
    const head = this.from.clone().addScaledVector(this.dir, run);
    this.bullet.position.copy(head);
    this.bullet.lookAt(head.clone().add(this.dir));
    // side-on at first (the round whole, its lead nose and brass case), swinging round behind it over the second half
    // of the flight, so the leader comes into view down the line ahead of it; once it lands, back a little on him
    const end = this.from.clone().addScaledVector(this.dir, this.len);
    const k = THREE.MathUtils.smoothstep(run / this.len, 0.3, 0.75);
    const back = this.landed ? 2.4 : THREE.MathUtils.lerp(0.12 * this.near, 0.6, k);
    const side = this.landed ? (this.landUp < 0.5 ? 0.05 : 0.6) : THREE.MathUtils.lerp(0.3 * this.near, 0.22, k);
    const pos = (this.landed ? end.clone() : head.clone())
      .addScaledVector(this.dir, -back).addScaledVector(this.side, side).add(new THREE.Vector3(0, this.landed ? this.landUp : 0.05, 0));   // (landed: from above, over the well's banner)
    const look = this.landed ? end.clone().setY(end.y - 0.3 * this.landUp / 0.9) : head.clone().addScaledVector(this.dir, THREE.MathUtils.lerp(0.01, 2, k));   // on the round itself at first (its real size: small)
    this.d.shot({ pos, look, fov: this.landed ? 38 : 32 }, 0);
  }
}
