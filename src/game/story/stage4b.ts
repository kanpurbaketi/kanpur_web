import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { Rider, type RidePose } from '../../player/rider';
import { makeActors } from '../../world/actors';
import { gltfLoader } from '../../world/gltf';
import { isTouch } from '../../ui/mobile';
import { HandProp } from '../../world/handProp';
import { RIDE } from '../../world/lallanRide';
import { SISAMAU } from '../../world/sisamauBazar';
import { Person } from '../../world/person';
import { canvasTex } from '../../world/srinivasHome';
import { cloneCar, loadPBR, loadWheels } from '../../world/vehicleModels';
import { Brawler, Fists } from '../brawl';
import { Daakus } from '../daakus';
import type { Director } from './director';
import { audio, playSfx } from './sfx';
import type { Combat, StoryBike, StoryHooks } from './stage1';

/*
 Stage 4, after the shooting (the user's script, 2026-12-22): Bips rings on the way back (stage4.ts: the call, Pappu sent
 home with the cycle), then
   mission 6  a good bike: the black Bullet in the private parking under the metro (lallanRide.ts). At its lock the
              owner's son sees him ("Papa! Chor!"), he and his father come out of the house at him (brawl.ts); laid out,
              Lallan wakes in hospital and goes back. The lock again, out of the gate on it: the son rings the police
   mission 7  to Bips's house on Ganges Club Lane: she comes out of her gate and up behind him; a siren, a police van turning
              in behind them
   mission 8  lose the van: it follows the way he goes (his trail), fast on the wide roads, slow round corners and in the
              lanes; out of its sight long enough and far enough ahead, it has lost him; too close, it has him (again from
              her gate). Then the chai at Bhole Chai (the user's script of 2026-12-24): while they wait, a lad on the other
              bench stares at Bips till she is uneasy; Lallan goes over and slaps him, and he runs off shouting. The chai:
              "Yahan ki chai vishva prasiddh hai." "Accha." As Lallan puts his kulhad down a bullet smashes it: the lad is
              back with five friends ("Ladki ke saamne bada dada ban raha tha..."), each with a desi katta, getting down
              behind what stands about the lane. Lallan and Bips get down behind the counter: "Aap bahar mat aaiyega..."
   mission 9  the gang, with the chai in him (the trip coming on): he stays down behind the counter (crouch), comes up to
              shoot (aim), the six behind the cart, the crates, the drums, the bricks (daakus.ts with a katta each)
   mission 10 the chai was special: everything slow and swimming, the shouts in the street slow and echoing (the trip:
              main.ts's pass, the sounds here). Bips home; a kiss on his cheek
 `from` (a test start, stages.ts TEST_STARTS[4]): 9 mission 6; 10 on the Bullet out of the parking; 11 at Bips's gate,
 her on behind (the van comes); 12 at the tapri; 13 behind the counter, the gang out there; 14 the ride home through the trip.
*/

const P = (x: number, z: number, y = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x: number): number => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
/** a person's heading (facing (-sin, -cos)) to look along v */
const ryAlong = (vx: number, vz: number): number => Math.atan2(-vx, -vz);

/** the police: how close is caught (m along his way, and straight), how far ahead and how long out of sight is lost */
const CAUGHT_TRAIL = 7, CAUGHT_NEAR = 5, LOST_UNSEEN = 5, LOST_GAP = 45, LOST_FAR = 170;
/** where the van starts behind him (m along the lane toward the junction) */
const VAN_BEHIND = 42;
/** the gang at the tapri: the lad who stared first (his look on the bench too), his five friends; where they come from
 *  (m along the lane past the tapri: where he ran off to) */
const GANG_LOOKS = ['college_boy_c', 'college_boy_b', 'college_boy_d', 'college_boy_f', 'college_boy_h', 'college_boy_i'];
/** how far their bullets hurt (the daakus' TOZ hurts this much more), the grace before they first shoot (s) */
const GANG_DMG = 0.5, GANG_GRACE = 2.5;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0);

// ============================================================================================ the phone at his ear

/** a phone held to the ear (two-bone IK on the right arm, over whatever the clip does): `on` brings it up, takes it down */
export class EarPhone {
  readonly mesh: THREE.Mesh;
  on = false;
  private rig: Rider;
  private w = 0;
  private head = new THREE.Vector3();

  constructor(scene: THREE.Object3D, private body: THREE.Object3D, private headAt: (out: THREE.Vector3) => boolean, private fwd: (out: THREE.Vector3) => THREE.Vector3) {
    this.rig = new Rider(body);
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.009), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 4 ? { color: '#0d1014', emissive: '#7fa6d8', emissiveIntensity: 0.5, roughness: 0.2 } : { color: '#1a1c20', roughness: 0.45 })));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(dt: number): void {
    this.w = Math.max(0, Math.min(1, this.w + (this.on ? dt : -dt) * 2.4));
    const w = smooth(this.w);
    this.mesh.visible = w > 0.35;
    if (w <= 0) return;
    this.body.updateMatrixWorld(true);
    if (!this.headAt(this.head)) return;
    const f = this.fwd(_a).setY(0).normalize(), right = _b.set(-f.z, 0, f.x);
    const at = _c.copy(this.head).addScaledVector(right, 0.115).addScaledVector(UP, -0.02).addScaledVector(f, 0.03);
    const hand = at.clone().addScaledVector(right, 0.03).addScaledVector(UP, -0.06);
    const pole = at.clone().addScaledVector(right, 0.35).addScaledVector(UP, -0.4);
    this.rig.reach('Right', hand, pole, w);
    this.rig.grip('Right', 0.6 * w);
    this.body.updateMatrixWorld(true);
    this.mesh.position.copy(at);
    this.mesh.quaternion.setFromRotationMatrix(_m.lookAt(at, this.head, UP));
    this.mesh.rotateY(Math.PI);
  }
}

// ============================================================================================ Bips behind him

/** somebody on the bike's pillion: up (w 0 -> 1) from where they stood, posed on it every frame */
class Pillion {
  on = false;
  private rig: Rider;
  private pose: RidePose;
  private w = 0;
  constructor(private p: Person, private bike: () => StoryBike | null, kind: string) {
    this.rig = new Rider(p.actor.root.children[0]);
    this.pose = { frame: new THREE.Matrix4(), kind, steer: 0, dist: 0, w: 0, sx: 0, sz: 0 };
  }
  /** up on it (now: already sitting) */
  seat(now = false): void {
    this.on = true; this.w = now ? 1 : 0;
    this.pose.sx = this.p.position.x; this.pose.sz = this.p.position.z;
    this.p.walkTo(this.p.position.x, this.p.position.z);
    this.p.idle();
  }
  off(x: number, z: number): void {
    this.on = false; this.w = 0;
    this.p.actor.root.quaternion.identity();
    this.p.place(x, z);
    this.p.position.y = 0;
    this.p.idle();
  }
  update(dt: number): void {
    const b = this.bike();
    if (!this.on || !b) return;
    this.w = Math.min(1, this.w + dt / 0.9);
    this.pose.w = this.w;
    b.frame(this.pose.frame);
    this.rig.apply(this.p.actor.root, this.p.actor.root, this.pose);
  }
}

// ============================================================================================ the police van

/** the Scorpio's roof (m), where the light bar sits on it (z forward of the middle), the bar's length */
const ROOF_Y = 1.78, BAR_Z = 0.12, BAR_W = 1.2, WHEELBASE = 2.75;

const DEVA = "'Noto Sans Devanagari','Kohinoor Devanagari','Devanagari Sangam MN',Arial,sans-serif";
/** the car's own number (made up; UP 112's cars carry their registration, of the series UP 32 DG, as their number) */
const PRV = '4127';
/** the doors' livery: 112 large in red, the force's name, the blue band and the red line along the bottom */
const policeSide = (): THREE.CanvasTexture => canvasTex(1024, 352, (x) => {
  x.clearRect(0, 0, 1024, 352);
  x.textBaseline = 'middle';
  x.fillStyle = '#c0161c'; x.font = 'bold 200px Arial, sans-serif'; x.textAlign = 'left'; x.fillText('112', 40, 118);
  x.fillStyle = '#1d3f9e'; x.font = `bold 96px ${DEVA}`; x.fillText('पुलिस', 420, 70, 300);
  x.font = 'bold 84px Arial, sans-serif'; x.fillText('POLICE', 420, 168, 330);
  x.fillStyle = '#c0161c'; x.font = `bold 40px ${DEVA}`; x.textAlign = 'right'; x.fillText('आपातकालीन सेवा', 1000, 52, 240);
  x.fillStyle = '#1b1b1d'; x.font = 'bold 44px Arial, sans-serif'; x.fillText(`PRV ${PRV}`, 1000, 120, 240);
  x.fillStyle = '#c0161c'; x.fillRect(0, 226, 1024, 16);
  x.fillStyle = '#1d3f9e'; x.fillRect(0, 248, 1024, 92);
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.font = `bold 54px ${DEVA}`; x.fillText('उत्तर प्रदेश पुलिस   ·   UP POLICE   ·   DIAL 112', 512, 296, 980);
});
const policeBack = (): THREE.CanvasTexture => canvasTex(512, 96, (x) => {
  x.clearRect(0, 0, 512, 96);
  x.textBaseline = 'middle'; x.textAlign = 'center';
  x.fillStyle = '#1d3f9e'; x.font = 'bold 76px Arial, sans-serif'; x.fillText('POLICE', 170, 50, 300);
  x.fillStyle = '#c0161c'; x.font = 'bold 84px Arial, sans-serif'; x.fillText('112', 420, 50, 160);
});
const plateTex = (): THREE.CanvasTexture => canvasTex(256, 64, (x) => {
  x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = '#111'; x.lineWidth = 3; x.strokeRect(2, 2, 252, 60);
  x.fillStyle = '#1d3f9e'; x.fillRect(4, 4, 22, 56);
  x.fillStyle = '#111'; x.font = 'bold 36px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`UP 32 DG ${PRV}`, 140, 34, 216);
});
const roofTex = (): THREE.CanvasTexture => canvasTex(512, 256, (x) => {
  x.clearRect(0, 0, 512, 256);
  x.fillStyle = '#1b1b1d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 120px Arial, sans-serif'; x.fillText('PRV', 256, 70, 480); x.fillText(PRV, 256, 190, 480);
});

/** a white Scorpio in UP 112's colours: the light bar on its roof flashing, the PA horns, the wireless aerial and the
 camera behind it (what the force's patrol cars carry), its siren wailing; it follows the way he has gone */
export class PoliceVan {
  readonly group = new THREE.Group();
  x = 0; z = 0; y = 0; v = 0;
  readonly dir = new THREE.Vector3(0, 0, 1);
  /** following him (else standing, or moved by the story) */
  chasing = false;
  private crumbs: [number, number, number][] = [];
  private len = 0;
  private red: THREE.MeshBasicMaterial;
  private blue: THREE.MeshBasicMaterial;
  private glow: THREE.Sprite[] = [];
  private clock = 0;
  private siren: { o: OscillatorNode; lfo: OscillatorNode; g: GainNode } | null = null;
  private vol = 0;
  private wheels: { hub: THREE.Group; spin: THREE.Group; r: number; steer: boolean }[] = [];
  /** where it was last drawn (x, z, heading): what its wheels have rolled and turned since */
  private last: [number, number, number] | null = null;
  private steer = 0;

  static async make(scene: THREE.Object3D): Promise<PoliceVan> {
    const van = new PoliceVan();
    const [parts, wheels] = await Promise.all([loadPBR('scorpio').catch(() => []), loadWheels('scorpio').catch(() => [])]);
    // the body without its wheels; each wheel on its own hub, to roll (and the front two to steer)
    const car = cloneCar(parts.filter((q) => !q.wheel), '#ffffff');
    for (const w of wheels) {
      if (w.r <= 0 || !w.parts.length) continue;
      const hub = new THREE.Group(), spin = new THREE.Group();
      hub.position.copy(w.hub);
      for (const q of w.parts) { const m = new THREE.Mesh(q.geo, q.mat); m.castShadow = true; spin.add(m); }
      hub.add(spin);
      van.group.add(hub);
      van.wheels.push({ hub, spin, r: w.r, steer: w.steer });
    }
    // its tyres and black trim are dull (their baked gloss, on a mesh cut this far down, glints in blotches)
    car.traverse((o) => {
      const m = o as THREE.Mesh, mat = m.material as THREE.MeshStandardMaterial;
      if (!m.isMesh || mat.name === 'paint' || mat.name === 'glass') return;
      const dull = mat.clone();
      dull.roughnessMap = null; dull.roughness = 0.82; dull.metalness = 0; dull.normalScale.setScalar(0.35);
      m.material = dull;
    });
    van.group.add(car);
    // the light bar (models/police_lights.glb): across the roof over the front seats, 1.2 m long
    void gltfLoader().loadAsync('models/police_lights.glb').then((g) => {
      const bar = g.scene, box = new THREE.Box3().setFromObject(bar), size = box.getSize(new THREE.Vector3());
      if (size.z > size.x) bar.rotation.y = Math.PI / 2;
      const k = BAR_W / Math.max(size.x, size.z);
      bar.scale.setScalar(k);
      bar.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(bar), c = b2.getCenter(new THREE.Vector3());
      bar.position.set(-c.x, ROOF_Y - b2.min.y, BAR_Z - c.z);
      bar.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
      van.group.add(bar);
    }).catch(() => undefined);
    scene.add(van.group);
    return van;
  }

  private constructor() {
    const g = this.group;
    g.visible = false;
    const flat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
    const decal = (tex: THREE.Texture, w: number, h: number): THREE.Mesh =>
      new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }));
    // the doors' livery on each side (between the wheel arches), the word across the tailgate, the number on the roof
    const side = policeSide();
    for (const s of [-1, 1]) {
      const d = decal(side, 1.74, 0.6);
      d.position.set(s * 0.972, 0.88, 0.1);
      d.rotation.y = s * Math.PI / 2;
      g.add(d);
    }
    const back = decal(policeBack(), 0.95, 0.18);
    back.position.set(0, 1.12, -2.3); back.rotation.y = Math.PI;
    const roof = decal(roofTex(), 0.9, 0.45);
    roof.position.set(0, ROOF_Y + 0.025, -1.35); roof.rotation.set(-Math.PI / 2, 0, Math.PI);
    g.add(back, roof);
    // its number plates
    const plate = plateTex();
    for (const [z, y, ry] of [[2.345, 0.5, 0], [-2.31, 0.86, Math.PI]] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.4 }));
      p.position.set(0, y, z); p.rotation.y = ry;
      g.add(p);
    }
    // the lamps in the bar: red on the driver's side, blue on the other (lit through its lens), their glow
    this.red = new THREE.MeshBasicMaterial({ color: '#ff2020', toneMapped: false, transparent: true, opacity: 0.85 });
    this.blue = new THREE.MeshBasicMaterial({ color: '#2050ff', toneMapped: false, transparent: true, opacity: 0.85 });
    for (const [m, s] of [[this.red, -1], [this.blue, 1]] as const) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(BAR_W * 0.44, 0.07, 0.34), m);
      lamp.position.set(s * BAR_W * 0.25, ROOF_Y + 0.13, BAR_Z);
      g.add(lamp);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: m.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      spr.position.set(s * BAR_W * 0.27, ROOF_Y + 0.16, BAR_Z);
      spr.scale.setScalar(1.6);
      g.add(spr);
      this.glow.push(spr);
    }
    // the PA system's two horns behind the bar, facing forward; the wireless set's aerial at the back of the roof;
    // the camera on its short mast (UP 112's cars: light bar, PA system, digital wireless, a mounted camera)
    const grey = flat('#c9cbcc', { metalness: 0.3 }), dark = flat('#1b1b1d');
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.035, 0.26, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#c9cbcc', roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }));
      horn.rotation.x = Math.PI / 2; horn.position.set(s * 0.3, ROOF_Y + 0.15, BAR_Z - 0.42);
      const drv = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), dark);
      drv.rotation.x = Math.PI / 2; drv.position.set(s * 0.3, ROOF_Y + 0.15, BAR_Z - 0.6);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.16), dark);
      foot.position.set(s * 0.3, ROOF_Y + 0.04, BAR_Z - 0.5);
      g.add(horn, drv, foot);
    }
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 1.05, 5), dark);
    whip.position.set(0.5, ROOF_Y + 0.5, -1.85); whip.rotation.x = -0.16;
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.09, 8), dark);
    coil.position.set(0.5, ROOF_Y + 0.03, -1.77);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.2, 8), grey);
    mast.position.set(0, ROOF_Y + 0.1, -0.72);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 14), flat('#f1f1ee'));
    head.position.set(0, ROOF_Y + 0.23, -0.72);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), flat('#101216', { roughness: 0.15, metalness: 0.4 }));
    eye.position.set(0, ROOF_Y + 0.2, -0.72);
    g.add(whip, coil, mast, head, eye);
  }

  get visible(): boolean { return this.group.visible; }
  set visible(v: boolean) { this.group.visible = v; if (!v) this.sirenOn(false); }

  /** stood at (x, z) facing along (dx, dz); `to`: the way on to him (the trail so far) */
  put(x: number, z: number, dx: number, dz: number, to: [number, number][] = [], y = 0): void {
    this.x = x; this.z = z; this.y = y; this.v = 0;
    this.dir.set(dx, 0, dz).normalize();
    this.crumbs.length = 0; this.len = 0;
    let lx = x, lz = z;
    for (const [px, pz] of to) { this.crumbs.push([px, pz, y]); this.len += dist(px, pz, lx, lz); lx = px; lz = pz; }
    if (this.crumbs.length) this.len -= dist(this.crumbs[0][0], this.crumbs[0][1], x, z);
    this.place();
  }

  /** where he is now: a crumb of his way every metre */
  track(x: number, z: number, y: number): void {
    const last = this.crumbs[this.crumbs.length - 1];
    if (!last) { this.crumbs.push([x, z, y]); return; }
    const s = dist(x, z, last[0], last[1]);
    if (s > 1) { this.crumbs.push([x, z, y]); this.len += s; }
  }

  /** how far behind him it is, along his way */
  get gap(): number {
    const c = this.crumbs[0];
    return c ? dist(c[0], c[1], this.x, this.z) + this.len : 0;
  }

  /**
   * On along his way: fast on the wide roads (a little faster than he goes), slow in the lanes and slower still off the
   * roads, slow into a turn. `half`: the road's half width where it is.
   */
  update(dt: number, half: (x: number, z: number) => number, hisSpeed: number): void {
    this.clock += dt;
    // the lights: red, blue, red, blue; the glow with them
    const k = Math.floor(this.clock * 6) % 4, r = k === 0 || k === 2 ? 1 : 0.12, b = k === 1 || k === 3 ? 1 : 0.12;
    this.red.color.setRGB(3.2 * r, 0.18 * r, 0.18 * r);
    this.blue.color.setRGB(0.2 * b, 0.5 * b, 3.4 * b);
    this.glow[0].material.opacity = 0.25 + 0.75 * r; this.glow[1].material.opacity = 0.25 + 0.75 * b;
    if (this.siren) this.siren.g.gain.setTargetAtTime(this.vol, audio().currentTime, 0.15);
    if (!this.chasing) return;
    const hw = half(this.x, this.z);
    let target = hw >= 3.6 ? Math.min(26, Math.max(15, hisSpeed + 2.5)) : hw >= 2.5 ? 9.5 : hw > 0 ? 6 : 4.5;
    // into a turn: how far the way ahead bends from the way it points
    const ahead = this.pointAhead(12);
    if (ahead) {
      const ax = ahead[0] - this.x, az = ahead[1] - this.z, l = Math.hypot(ax, az);
      if (l > 1) target = Math.min(target, 26 - 20 * Math.min(1, Math.acos(Math.max(-1, Math.min(1, (ax * this.dir.x + az * this.dir.z) / l))) / 1.1));
    }
    this.v += Math.max(-9 * dt, Math.min(4 * dt, target - this.v));
    let step = this.v * dt;
    while (step > 0 && this.crumbs.length) {
      const [cx, cz, cy] = this.crumbs[0], dd = dist(cx, cz, this.x, this.z);
      if (dd > 0.05) { _a.set((cx - this.x) / dd, 0, (cz - this.z) / dd); this.dir.lerp(_a, Math.min(1, dt * 4)).normalize(); }
      if (dd > step || this.crumbs.length === 1) {
        const m = Math.min(step, dd);
        if (dd > 1e-4) { this.x += ((cx - this.x) / dd) * m; this.z += ((cz - this.z) / dd) * m; this.y += (cy - this.y) * Math.min(1, m / dd); }
        break;
      }
      this.x = cx; this.z = cz; this.y = cy; step -= dd;
      const nx = this.crumbs[1];
      this.len -= dist(nx[0], nx[1], cx, cz);
      this.crumbs.shift();
    }
    this.place();
  }

  private pointAhead(m: number): [number, number] | null {
    let x = this.x, z = this.z, left = m;
    for (const [cx, cz] of this.crumbs) {
      const s = dist(cx, cz, x, z);
      if (s >= left) return [x + ((cx - x) / s) * left, z + ((cz - z) / s) * left];
      left -= s; x = cx; z = cz;
    }
    return this.crumbs.length ? [x, z] : null;
  }

  /** moved by the story along a line (its arrival) */
  moveTo(x: number, z: number): void {
    const dx = x - this.x, dz = z - this.z;
    if (Math.hypot(dx, dz) > 0.01) this.dir.set(dx, 0, dz).normalize();
    this.x = x; this.z = z;
    this.place();
  }

  private place(): void {
    const yaw = Math.atan2(this.dir.x, this.dir.z);
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.set(0, yaw, 0);
    // the wheels: rolled by how far it has come along its heading, the front two turned into the bend it is making
    const l = this.last;
    if (l) {
      const dx = this.x - l[0], dz = this.z - l[1], d = dx * this.dir.x + dz * this.dir.z;
      if (Math.abs(d) < 4) {                                         // (not when the story has put it somewhere else)
        let dy = yaw - l[2];
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        if (Math.abs(d) > 0.01) this.steer += (Math.max(-0.55, Math.min(0.55, Math.atan(WHEELBASE * dy / d))) - this.steer) * 0.25;
        for (const w of this.wheels) { w.spin.rotation.x += d / w.r; if (w.steer) w.hub.rotation.y = this.steer; }
      }
    }
    this.last = [this.x, this.z, yaw];
  }

  /** the siren: on (wailing) or off; `vol` how loud it is heard */
  sirenOn(on: boolean, vol = 0.12): void {
    this.vol = on ? vol : 0;
    if (on && !this.siren) {
      const c = audio();
      if (c.state === 'suspended') void c.resume();
      const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 1000;
      lfo.type = 'sine'; lfo.frequency.value = 0.42; lg.gain.value = 420;
      f.type = 'lowpass'; f.frequency.value = 2400;
      g.gain.value = 0;
      lfo.connect(lg).connect(o.frequency);
      o.connect(f).connect(g).connect(c.destination);
      o.start(); lfo.start();
      this.siren = { o, lfo, g };
    } else if (!on && this.siren) {
      const s = this.siren, c = audio();
      s.g.gain.setTargetAtTime(0, c.currentTime, 0.3);
      setTimeout(() => { try { s.o.stop(); s.lfo.stop(); } catch { /* already */ } }, 1500);
      this.siren = null;
    }
  }

  /** how loud, by how far it is from the listener */
  hearFrom(x: number, z: number): void { if (this.siren) this.vol = 0.16 / (1 + dist(x, z, this.x, this.z) / 22); }
}

let glowT: THREE.CanvasTexture | null = null;
const glowTex = (): THREE.CanvasTexture => (glowT ??= canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
}));

// ============================================================================================ the trip's sounds

/** the street through the chai: shouts slowed down and echoing, now and then; a low drone under it */
class TripSound {
  private bufs: (AudioBuffer | null)[] = [];
  private bus: { inp: GainNode; drone: OscillatorNode[]; dg: GainNode } | null = null;
  private next = 1.5;
  constructor() {
    for (const n of [1, 2, 3]) void fetch(`audio/shout${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => audio().decodeAudioData(b)).then((b) => { this.bufs.push(b); }, () => {});
  }
  start(): void {
    if (this.bus) return;
    const c = audio();
    if (c.state === 'suspended') void c.resume();
    // the echo: a long delay fed back on itself, dulled each time round
    const inp = c.createGain(), dl = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(), out = c.createGain();
    dl.delayTime.value = 0.42; fb.gain.value = 0.58; lp.type = 'lowpass'; lp.frequency.value = 1500; out.gain.value = 0.9;
    inp.connect(out); inp.connect(dl); dl.connect(lp).connect(fb).connect(dl); lp.connect(out);
    out.connect(c.destination);
    const dg = c.createGain(); dg.gain.value = 0;
    const drone = [55, 55.6, 82.4].map((f) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(dg); o.start(); return o; });
    dg.connect(c.destination);
    dg.gain.setTargetAtTime(0.05, c.currentTime, 2);
    this.bus = { inp, drone, dg };
  }
  stop(): void {
    const b = this.bus;
    if (!b) return;
    const c = audio();
    b.dg.gain.setTargetAtTime(0, c.currentTime, 0.8);
    setTimeout(() => { for (const o of b.drone) try { o.stop(); } catch { /* */ } }, 3000);
    this.bus = null;
  }
  update(dt: number): void {
    if (!this.bus || !this.bufs.length || (this.next -= dt) > 0) return;
    this.next = 2.2 + Math.random() * 3.2;
    const c = audio(), src = c.createBufferSource(), g = c.createGain();
    src.buffer = this.bufs[Math.floor(Math.random() * this.bufs.length)];
    src.playbackRate.value = 0.5 + Math.random() * 0.12;
    g.gain.value = 0.35 + Math.random() * 0.25;
    src.connect(g).connect(this.bus.inp);
    src.start();
  }
}

// ============================================================================================ the story

export async function stage4Ride(d: Director, ramu: Ramu, hooks: StoryHooks, scene: THREE.Object3D, from: number): Promise<void> {
  const L = RIDE.lot, B = RIDE.bips, T = RIDE.tapri;
  hooks.keepTrafficOff?.(L.middle[0], L.middle[1], 16);
  hooks.keepTrafficOff?.(B.kerb[0], B.kerb[1], 10);
  hooks.keepTrafficOff?.(T.lane[0] + T.along[0] * 4, T.lane[1] + T.along[1] * 4, 24);   // (the tapri, the cars parked by it)

  // ---- the black Bullet, locked, in its bay
  const bike: StoryBike | null = hooks.bike?.(L.bike[0], L.bike[1], L.bikeHeading, 'enfield_black') ?? null;
  if (from <= 9) bike?.lock?.(true);
  const here = (): [number, number] => (bike?.on ? [bike.x, bike.z] : [ramu.position.x, ramu.position.z]);
  const near = (p: [number, number], r: number): boolean => dist(here()[0], here()[1], p[0], p[1]) < r;
  /** the bike to (x, z, h) over `secs`, slowing to a stop (him on it) */
  const pullUp = async (x: number, z: number, h: number, secs = 1.3): Promise<void> => {
    if (!bike) return;
    const x0 = bike.x, z0 = bike.z, h0 = bike.heading, dh = Math.atan2(Math.sin(h - h0), Math.cos(h - h0));
    await d.tween(secs, (k) => { const e = 1 - (1 - k) * (1 - k); bike.put(x0 + (x - x0) * e, z0 + (z - z0) * e, h0 + dh * e); });
  };
  const fwdOf = (h: number): [number, number] => [Math.sin(h), Math.cos(h)];
  const leftOf = (h: number): [number, number] => [Math.cos(h), -Math.sin(h)];

  // ---- the people: the owner and his son; Bips; the chaiwala
  const [[fa], [so], [bi], [cw], [lb]] = await Promise.all([
    makeActors('uncle', 1, false, ['uncle_d']), makeActors('boy', 1, false, ['college_boy_g']), makeActors('bips', 1), makeActors('uncle', 1, false, ['uncle_g']),
    makeActors('boy', 1, false, [GANG_LOOKS[0]]),
  ]);
  const father = new Person(fa, L.door[0], 0, L.door[1], 0), son = new Person(so, L.door[0], 0, L.door[1], 0);
  const bips = new Person(bi, B.door[0], 0, B.door[1], 0), wala = new Person(cw, T.wala[0], 0, T.wala[1], 0);
  const launda = new Person(lb, T.seatFar[0], 0, T.seatFar[1], 0);          // (the lad on the other bench)
  for (const p of [father, son, bips, wala, launda]) { scene.add(p.actor.root); p.talkClip = 'talk'; }
  father.visible = son.visible = false;
  bips.visible = false;
  launda.visible = false;
  wala.faceTowards(T.kerb[0], T.kerb[1]);
  const fam = [new Brawler(father, 3, ramu, (n) => hooks.hurt?.(n), 7), new Brawler(son, 4, ramu, (n) => hooks.hurt?.(n), 8)];
  const fists = new Fists(ramu, fam, () => void playSfx('punch', 1));
  let fight = false;
  const pill = new Pillion(bips, () => bike, 'enfield_black_pillion');
  d.frame.add((dt) => {
    if (fight) { fists.update(dt); for (const b of fam) b.update(dt); } else { father.update(dt); son.update(dt); }
    bips.update(dt);
    pill.update(dt);
    wala.update(dt);
    if (launda.visible) launda.update(dt);
  });

  // ---- the van, the trip
  const van = await PoliceVan.make(scene);
  const trip = new TripSound();
  if (import.meta.env.DEV) Object.assign(window, { __s4b: { bike, father, son, bips, fam, pill, van, RIDE, wala, gang: () => gang } });
  let tripK = 0, tripTo = 0, tripWas = false;
  d.frame.add((dt) => {
    if (tripK !== tripTo) tripK += Math.sign(tripTo - tripK) * Math.min(Math.abs(tripTo - tripK), dt / 3.5);
    if (tripK > 0 || tripWas) hooks.trip?.(tripK);
    tripWas = tripK > 0;
    trip.update(dt);
  });

  // ======================================================== mission 6: a good bike
  if (from <= 9) {
    if (from === 9) {
      const [lx, lz] = L.lane;
      ramu.standUp(lx + L.along[0] * 26, lz + L.along[1] * 26, 0);
      ramu.faceTowards(lx, lz);
    }
    const gateIn: [number, number] = [L.gate[0] - L.out[0] * 1.5, L.gate[1] - L.out[1] * 1.5];
    let seenBike = false;
    for (;;) {
      await d.mission(6, 'm.s4.steal', [{ at: L.gate, hint: 'm.s4.steal.h1', done: () => near(gateIn, 4.5) }]);
      if (!seenBike) {
        seenBike = true;
        await d.scene(async () => {
          ramu.faceTowards(L.bike[0], L.bike[1]);
          d.shot({ pos: P(L.gate[0] - L.along[0] * 2.5, L.gate[1] - L.along[1] * 2.5, 1.6), look: P(L.bike[0], L.bike[1], 0.8), fov: 40 }, 0);
          await d.wait(1.2);
          // over his shoulder to it
          const bx = L.bike[0] - ramu.position.x, bz = L.bike[1] - ramu.position.z, bl = Math.hypot(bx, bz) || 1;
          d.shot({ pos: P(ramu.position.x - (bx / bl) * 1.6 + (-bz / bl) * 0.5, ramu.position.z - (bz / bl) * 1.6 + (bx / bl) * 0.5, 1.75), look: P(L.bike[0], L.bike[1], 0.7), fov: 40 }, 0);
          await d.say('lallan', ramu.face, 'bullet');
        });
      }
      // at its lock: a moment in, the son at the window
      await d.mission(6, 'm.s4.steal', [{ at: L.bike, hint: 'm.s4.steal.h2', done: () => (hooks.picking?.()?.t ?? 0) > 1.3 || !bike || !!bike?.on }]);
      if (!bike || bike.on) break;
      hooks.stopPicking?.();
      // caught at it: out of the door they come
      await d.scene(async () => {
        son.place(L.door[0], L.door[1]); father.place(L.door[0] + L.along[0] * 0.9, L.door[1] + L.along[1] * 0.9);
        son.visible = father.visible = true;
        for (const p of [son, father]) { p.faceTowards(ramu.position.x, ramu.position.z); p.idle(); }
        d.shot({ pos: P(L.bike[0] - L.out[0] * 1.2 + L.along[0] * 2.2, L.bike[1] - L.out[1] * 1.2 + L.along[1] * 2.2, 1.5), look: P(L.door[0], L.door[1], 1.5), fov: 40 }, 0);
        son.gesture('angry_point', 'chor', 1.6);
        await d.say('owner_son', son.face, 'chor');
        father.walkTo(L.door[0] - L.out[0] * -2.5, L.door[1] - L.out[1] * -2.5, 1.6);
        await d.say('owner', father.face, 'pakdo');
        ramu.faceTowards(L.door[0], L.door[1]);
        d.shot(d.front(ramu, { dist: 2.1, side: -0.6, drop: 0.25, fov: 40 }), 0);
        await d.wait(0.6);
      });
      // the fight
      // the father first; his son round the other side a moment later (not both from the one place)
      fam[0].hp = 3; fam[1].hp = 4;
      fam[0].go();
      son.walkTo(ramu.position.x + L.along[0] * 2.2, ramu.position.z + L.along[1] * 2.2, 2.6);
      setTimeout(() => { if (fam[1].state === 'wait') fam[1].go(); }, 1600);
      fight = true;
      let out = false;
      await d.mission(6, 'm.s4.steal', [{ at: null, hint: 'm.s4.steal.h3', done: () => (out = !!hooks.knockedOut?.()) || fam.every((b) => b.out) }]);
      fight = false;
      if (out) {
        // laid out: he wakes in the hospital (main.ts); they go back in, the Bullet stays locked
        hooks.note('fail.s4.beaten');
        for (const p of [father, son]) { p.visible = false; p.place(L.door[0], L.door[1]); p.idle(); }
        for (const b of fam) b.state = 'wait';
        await d.until(() => !hooks.knockedOut?.());
        await d.wait(2);
        continue;
      }
      await d.wait(0.8);
      await d.scene(async () => {
        d.shot(d.front(ramu, { dist: 2.0, side: 0.7, drop: 0.25, fov: 40 }), 0);
        await d.say('lallan', ramu.face, 'maaf_uncle');
      });
      break;
    }
    // the lock again, and away
    await d.mission(6, 'm.s4.steal', [{ at: () => (bike ? [bike.x, bike.z] : L.bike), hint: 'm.s4.steal.h4', done: () => !bike || bike.on }]);
    hooks.step(6);
    // out of the gate: the son on his phone to the police
    await d.mission(7, 'm.s4.bips', [{ at: B.kerb, hint: 'm.s4.bips.h1', done: () => !near(L.middle, 14) || near(B.kerb, 8) }]);
    void d.say('owner_son', null, 'police_call');
    void hooks.passed?.('m.s4.steal.done');
  } else if (bike) {
    bike.lock?.(false);
    if (from === 10) {
      const [lx, lz] = L.lane;
      bike.put(lx, lz, Math.atan2(L.along[0], L.along[1]));
      bike.mount?.();
    }
  }

  // ======================================================== mission 7: Bips
  const vanStart = (): void => {
    // behind them on the lane, toward the junction, facing them; its way on to them along the lane
    const [kx, kz] = B.kerb, [ux, uz] = B.toJunction;
    const sx = kx + ux * VAN_BEHIND - B.out[0] * 1.8, sz = kz + uz * VAN_BEHIND - B.out[1] * 1.8;
    const way: [number, number][] = [];
    for (let s = VAN_BEHIND - 2; s >= 0; s -= 2) way.push([kx + ux * s - B.out[0] * 0.4, kz + uz * s - B.out[1] * 0.4]);
    van.put(sx, sz, -ux, -uz, way);
    van.visible = true;
  };
  const atKerb = (): void => {
    if (!bike) return;
    bike.put(B.kerb[0], B.kerb[1], B.kerbHeading);
    if (!bike.on) bike.mount?.();
  };
  if (from <= 10) {
    await d.mission(7, 'm.s4.bips', [{ at: B.kerb, hint: 'm.s4.bips.h1', done: () => near(B.kerb, 8) }]);
    await d.scene(async () => {
      await pullUp(B.kerb[0], B.kerb[1], B.kerbHeading);
      // out of her door, down the path, out of the gate to the bike
      bips.visible = true;
      bips.place(B.door[0], B.door[1]);
      const [lx, lz] = leftOf(B.kerbHeading), [fx, fz] = fwdOf(B.kerbHeading);
      const side: [number, number] = [B.kerb[0] + lx * 0.75 - fx * 0.55, B.kerb[1] + lz * 0.75 - fz * 0.55];
      d.shot({ pos: P(B.kerb[0] - fx * 4.5 - lx * 2.5, B.kerb[1] - fz * 4.5 - lz * 2.5, 1.6), look: P(B.gate[0], B.gate[1], 1.3), fov: 46 }, 0);
      bips.walkTo(B.gate[0], B.gate[1], 1.5);
      await d.until(() => !bips.walking || d.skipped);
      bips.walkTo(side[0], side[1], 1.4);
      await d.wait(0.6);
      await d.say('bips', bips.face, 'bips_aayi');
      await d.until(() => !bips.walking || d.skipped);
      bips.place(side[0], side[1]);
      bips.faceTowards(ramu.position.x, ramu.position.z);
      d.shot(d.front(ramu, { dist: 2.0, side: -0.8, drop: 0.25, fov: 40 }), 0);
      await d.say('lallan', ramu.face, 'baithiye');
      pill.seat();
      d.shot({ pos: P(B.kerb[0] + lx * 3.2 + fx * 1.0, B.kerb[1] + lz * 3.2 + fz * 1.0, 1.4), look: P(B.kerb[0], B.kerb[1], 1.1), fov: 42 }, 0);
      await d.wait(1.3);
    });
    if (!pill.on) { bips.visible = true; const [lx, lz] = leftOf(B.kerbHeading); bips.place(B.kerb[0] + lx * 0.75, B.kerb[1] + lz * 0.75); pill.seat(true); }
    hooks.step(7);
  } else {
    atKerb();
    bips.visible = true;
    pill.seat(true);
  }

  // ======================================================== mission 8: the police; the chai
  const half = (x: number, z: number): number => hooks.roadHalf?.(x, z) ?? 4;
  const solid = hooks.solid?.() ?? null;
  if (from <= 11) {
    // the siren, the van turning in behind them
    vanStart();
    van.sirenOn(true);
    await d.scene(async () => {
      const [fx, fz] = fwdOf(B.kerbHeading);
      const toV = (): THREE.Vector3 => P(van.x, van.z, 1.2);
      d.shot({ pos: P(B.kerb[0] + fx * 4.2 + B.out[0] * 0.9, B.kerb[1] + fz * 4.2 + B.out[1] * 0.9, 1.5), look: P(B.kerb[0], B.kerb[1], 1.25), fov: 44 }, 0);
      const x0 = van.x, z0 = van.z, [ux, uz] = B.toJunction;
      void d.tween(4.5, (k) => { const e = 1 - (1 - k) * (1 - k); van.moveTo(x0 - ux * 14 * e, z0 - uz * 14 * e); });
      await d.say('bips', bips.face, 'police_aa');
      d.shot({ pos: P(B.kerb[0] + fx * 2.0 - B.out[0] * 1.5, B.kerb[1] + fz * 2.0 - B.out[1] * 1.5, 1.4), look: toV(), fov: 34 }, 0);
      await d.wait(1.6);
      d.shot(d.front(ramu, { dist: 2.2, side: 0.5, drop: 0.25, fov: 40 }), 0);
      await d.say('lallan', ramu.face, 'pakad_ke');
    });
    // the chase: again from her gate if they have him
    for (;;) {
      van.chasing = true;
      let unseen = 0, caught = false, lost = false;
      const watch = (dt: number): void => {
        const [x, z] = here();
        van.track(x, z, ramu.position.y > 1.5 ? ramu.position.y - 0.6 : 0);
        van.update(dt, half, bike ? Math.abs(bike.speed) : 0);
        van.hearFrom(x, z);
        const g = van.gap, straight = dist(x, z, van.x, van.z);
        const seen = !solid || solid.sightLine(van.x, van.y + 1.6, van.z, x, 1.3, z) >= 1;
        unseen = seen && straight < 90 ? 0 : unseen + dt;
        if (g < CAUGHT_TRAIL || straight < CAUGHT_NEAR) caught = true;
        if ((unseen > LOST_UNSEEN && g > LOST_GAP) || g > LOST_FAR) lost = true;
      };
      d.frame.add(watch);
      let inBazaar = false;                                // (the marker: the bazaar's mouth, then its far end)
      await d.mission(8, 'm.s4.chase', [{ at: () => ((inBazaar ||= near(SISAMAU.mouth, 10)) ? SISAMAU.far : SISAMAU.mouth), hint: () => t('m.s4.chase.h1', { m: Math.round(van.gap) }), done: () => caught || lost }]);
      d.frame.delete(watch);
      van.chasing = false;
      if (lost) break;
      // they have him: again from her gate
      await d.scene(async () => {
        d.shot({ pos: P(van.x + van.dir.x * 6 + 2, van.z + van.dir.z * 6 + 2, 2.2), look: P(van.x, van.z, 1.2), fov: 46 }, 0);
        await d.wait(1.6);
        await d.fade(1, 0.6);
      });
      hooks.note('fail.s4.caught');
      atKerb();
      vanStart();
      await d.fade(0, 0.6);
    }
    // lost them
    van.sirenOn(false);
    van.visible = false;
    void d.say('bips', bips.face, 'bach_gaye');
    hooks.step(8);
    void hooks.passed?.('m.s4.chase.done');
    await d.mission(8, 'm.s4.chase', [{ at: T.kerb, hint: 'm.s4.chase.h2', done: () => near(T.kerb, 8) }]);
  } else if (bike) {
    bike.put(T.kerb[0], T.kerb[1], T.kerbHeading);
    if (!bike.on) bike.mount?.();
  }

  // ---- the chai: off the bike, on to the bench; two kulhads of the special
  const kulhads = [0, 1].map(() => {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.085, 12), new THREE.MeshStandardMaterial({ color: '#a4502c', roughness: 0.85 }));
    k.geometry.translate(0, 0.0425, 0);
    k.visible = false;
    scene.add(k);
    return k;
  });
  const held = [new HandProp(kulhads[0], 'palm'), new HandProp(kulhads[1], 'palm')];
  const inHands = (): void => { for (const h of held) if (h.held) h.update(); };
  d.frame.add(inHands);
  const sitRy = ryAlong(Math.sin(T.face), Math.cos(T.face));            // (facing the lane)
  const [tlx, tlz] = T.toLane;

  // ---- the gang: the lad and his five friends, each behind something in the lane, a katta each (daakus.ts)
  let combat: Combat | null = null;
  const arms = (): Combat => {
    if (!combat) {
      combat = hooks.combat!();
      void combat.gun.useModel('beretta');
      combat.gun.ammo = null;
    }
    return combat;
  };
  /** where a man gets down behind each thing (out of its far side from the counter), and where he first stands (the
   *  lane's middle before it); the lad behind the drums, past the tapri, the way he ran */
  const behind: [number, number][] = T.cover.map((c) => {
    let dx = c.at[0] - T.counter[0], dz = c.at[1] - T.counter[1];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const ext = Math.abs(dx * T.u[0] + dz * T.u[1]) * c.hs + Math.abs(dx * T.n[0] + dz * T.n[1]) * c.hd;
    return [c.at[0] + dx * (ext + 0.55), c.at[1] + dz * (ext + 0.55)];
  });
  // (the lad first, behind the drums: the leader, three bullets; the transformer far down the lane is somewhere to run to)
  const drums = T.cover.findIndex((c) => c.kind === 'drums');
  const order = [drums, ...T.cover.map((c, i) => i).filter((i) => i !== drums && T.cover[i].kind !== 'transformer')].slice(0, 6);
  const inLane = (p: [number, number]): [number, number] => {
    const s = (p[0] - T.lane[0]) * T.u[0] + (p[1] - T.lane[1]) * T.u[1];
    return [T.lane[0] + T.u[0] * s - tlx * 0.4, T.lane[1] + T.u[1] * s - tlz * 0.4];
  };
  let gang: Daakus | null = null;
  const gangTick = (dt: number): void => { gang?.update(dt); };
  const makeGang = async (inCover: boolean): Promise<Daakus> => {
    const c = arms();
    const g = await Daakus.placed(c.world, ramu, order.map((k, i) => {
      const [x, z] = inCover ? behind[k] : inLane(behind[k]);
      return { x, z, heading: Math.atan2(x - T.counter[0], z - T.counter[1]), leader: i === 0, look: GANG_LOOKS[i] };
    }), { rig: 'boy', katta: true });
    g.cover = behind.map((p) => [p[0], p[1]] as [number, number]);
    g.sightRange = 60; g.shootRange = 50;
    g.blind = true; g.holdFire = true;
    g.onShot = (muzzle, end, loud, flesh, streak) => c.gun.shotFx(muzzle, end, loud, flesh, streak);
    g.onHurt = (dmg) => c.shotBy(Math.max(1, Math.round(dmg * GANG_DMG)));
    scene.add(g.group);
    return g;
  };
  const dropGang = (): void => {
    if (!gang) return;
    scene.remove(gang.group);
    combat?.gun.removeTargets(gang);
    gang = null;
  };
  /** the fight on: they see him, get down behind their things, and after a moment start shooting */
  const loose = (g: Daakus): void => {
    g.blind = false;
    for (let i = 0; i < 6; i++) g.rouse(i);
    setTimeout(() => { if (gang === g) g.holdFire = false; }, GANG_GRACE * 1000);
  };
  /** down behind the counter: him (a held crouch, till the scene lets him go), Bips, the chaiwala */
  const hideAll = (): void => {
    const ryL = ryAlong(tlx, tlz);
    ramu.sitAt(T.hideL[0], 0, T.hideL[1], ryL, 'crouch');
    bips.visible = true;
    bips.place(T.hideB[0], T.hideB[1]); bips.faceTowards(T.lane[0], T.lane[1]); bips.hold('crouch');
    wala.place(T.hideW[0], T.hideW[1]); wala.faceTowards(T.lane[0], T.lane[1]); wala.hold('crouch');
  };
  /** the pistol out, the fight's rules: aiming brings him up out of his crouch */
  const draw = (): void => {
    const c = arms();
    c.gun.sealed = false;
    c.gun.choose('revolver');
    document.body.classList.add('armed');
    ramu.upToAim = true;
  };
  const holster = (): void => {
    ramu.upToAim = false;
    if (!combat) return;
    combat.gun.sealed = false;
    combat.gun.choose('fists');
    combat.gun.sealed = true;
    ramu.lowerGun();
    document.body.classList.remove('armed');
  };
  /** a kulhad hit: bits of clay flying, the chai thrown out of it */
  const shatter = (at: THREE.Vector3): void => {
    const clay = kulhads[0].material as THREE.Material, chai = new THREE.MeshStandardMaterial({ color: '#8a5a2a', roughness: 0.4 });
    const bits = Array.from({ length: 22 }, (_, i) => {
      const m = new THREE.Mesh(i < 12 ? new THREE.BoxGeometry(0.018 + Math.random() * 0.02, 0.012, 0.015 + Math.random() * 0.02) : new THREE.SphereGeometry(0.007 + Math.random() * 0.008, 5, 4), i < 12 ? clay : chai);
      m.position.copy(at);
      scene.add(m);
      const a = Math.random() * Math.PI * 2, up = 1 + Math.random() * 2.2, out = 0.8 + Math.random() * 2.2;
      return { m, v: new THREE.Vector3(Math.sin(a) * out, up, Math.cos(a) * out), spin: new THREE.Vector3(Math.random() * 20, Math.random() * 20, 0) };
    });
    let life = 1.6;
    const fly = (dt: number): void => {
      for (const b of bits) {
        if (b.m.position.y > 0.01) {
          b.v.y -= 9.8 * dt;
          b.m.position.addScaledVector(b.v, dt);
          b.m.rotation.x += b.spin.x * dt; b.m.rotation.y += b.spin.y * dt;
        } else b.m.position.y = 0.01;
      }
      if ((life -= dt) <= 0) { d.frame.delete(fly); for (const b of bits) { scene.remove(b.m); b.m.geometry.dispose(); } chai.dispose(); }
    };
    d.frame.add(fly);
  };

  if (from <= 12) {
    const made = makeGang(false);                                        // (loading while they sit)
    await d.scene(async () => {
      await pullUp(T.kerb[0], T.kerb[1], T.kerbHeading);
      const [lx, lz] = leftOf(T.kerbHeading);
      pill.off(T.kerb[0] + lx * 0.8, T.kerb[1] + lz * 0.8);
      const [ox, oz] = bike?.off() ?? [T.kerb[0] - lx * 0.8, T.kerb[1] - lz * 0.8];
      ramu.standUp(ox, oz, 0);
      // to the bench (a cut), sitting side by side, the stall behind them; the lad on the other bench
      ramu.sitAt(T.seatL[0], 0, T.seatL[1], sitRy, 'sitting_talking');
      bips.place(T.seatR[0], T.seatR[1], sitRy);
      bips.hold('sitting_talking');
      bips.talkClip = null;                                           // (her lines said sitting, or down behind the counter)
      launda.visible = true;
      launda.place(T.seatFar[0], T.seatFar[1], sitRy);
      launda.hold('sitting_talking');
      wala.faceTowards(T.seatL[0], T.seatL[1]);
      const [vx, vz] = T.view;
      d.shot({ pos: P(vx, vz, 1.5), look: P((T.seatL[0] + T.counter[0]) / 2, (T.seatL[1] + T.counter[1]) / 2, 1.1), fov: 46 }, 0);
      await d.wait(0.8);
      await d.say('chaiwala', wala.face, 'special');
      wala.faceTowards(T.hideW[0] + tlx * -3, T.hideW[1] + tlz * -3);   // (to his kettle)
      // while it boils: the lad's eyes on her
      launda.lookAt(bips);
      d.shot({ pos: P(T.seatFar[0] + tlx * 1.6 - T.along[0] * 0.9, T.seatFar[1] + tlz * 1.6 - T.along[1] * 0.9, 1.1), look: P(T.seatFar[0], T.seatFar[1], 1.05), fov: 34 }, 0);
      await d.wait(1.8);
      bips.lookAt(launda);
      d.shot({ pos: P(T.seatR[0] + tlx * 1.5 + T.along[0] * 0.7, T.seatR[1] + tlz * 1.5 + T.along[1] * 0.7, 1.1), look: P(T.seatR[0], T.seatR[1], 1.05), fov: 32 }, 0);
      await d.wait(0.9);
      bips.lookAt(ramu);
      await d.say('bips', bips.face, 'ghoor');
      // up, and over to him; the lad gets up to meet him
      const at: [number, number] = [T.seatFar[0] + tlx * 1.05 - T.along[0] * 0.15, T.seatFar[1] + tlz * 1.05 - T.along[1] * 0.15];
      ramu.standUp(at[0], at[1], 0);
      launda.lookAt(null);
      launda.place(T.seatFar[0] + tlx * 0.35, T.seatFar[1] + tlz * 0.35);
      launda.faceTowards(at[0], at[1]);
      launda.idle();
      ramu.faceTowards(launda.position.x, launda.position.z);
      bips.lookAt(launda);
      d.shot({ pos: P(at[0] + T.along[0] * 2.4 + tlx * 0.6, at[1] + T.along[1] * 2.4 + tlz * 0.6, 1.55), look: P((at[0] + launda.position.x) / 2, (at[1] + launda.position.z) / 2, 1.4), fov: 40 }, 0);
      await d.say('lallan', ramu.face, 'kya_dekh');
      await d.say('launda', launda.face, 'tumse_matlab');
      // the slap
      ramu.gesture('punch', 1.4);
      await d.wait(0.28);
      void playSfx('punch', 1);
      launda.gesture('hit', 'slap', 1.1);
      await d.wait(1.0);
      // off down the lane, shouting back
      const away: [number, number] = [T.lane[0] + T.along[0] * 26, T.lane[1] + T.along[1] * 26];
      launda.walkTo(away[0], away[1], 4.6);
      d.shot({ pos: P(at[0] - T.along[0] * 1.2 + tlx * 0.4, at[1] - T.along[1] * 1.2 + tlz * 0.4, 1.6), look: P(away[0], away[1], 1.2), fov: 44 }, 0);
      await d.say('launda', launda.face, 'dekh_lenge');
      await d.until(() => !launda.walking || d.skipped);
      launda.visible = false;
      bips.lookAt(null);
      // back on the bench; the kulhads
      ramu.sitAt(T.seatL[0], 0, T.seatL[1], sitRy, 'sitting_talking');
      wala.faceTowards(T.seatL[0], T.seatL[1]);
      wala.gesture('give', 'kulhad', 1.4);
      held[0].holder(ramu.model); held[1].holder(bips.actor.root);
      kulhads[0].visible = kulhads[1].visible = true;
      d.shot({ pos: P(T.seatL[0] - Math.sin(T.face) * 2.2, T.seatL[1] - Math.cos(T.face) * 2.2, 1.15), look: P((T.seatL[0] + T.seatR[0]) / 2, (T.seatL[1] + T.seatR[1]) / 2, 0.95), fov: 40 }, 0);
      await d.say('lallan', ramu.face, 'vishva');
      await d.say('bips', bips.face, 'accha');
      // a sip, and another; the world begins to go
      ramu.sitAt(T.seatL[0], 0, T.seatL[1], sitRy, 'sit_eat');
      bips.hold('sit_eat');
      await d.wait(2.2);
      tripTo = 0.3;                                                   // (enough to feel it, not so much he cannot shoot)
      trip.start();
      // the kulhad going down, and a bullet through it
      ramu.sitAt(T.seatL[0], 0, T.seatL[1], sitRy, 'sitting_talking');
      bips.hold('sitting_talking');
      d.shot(d.front(ramu, { dist: 1.25, side: 0.55, drop: 0.45, fov: 34 }), 0);
      gang = await made;
      const lad = gang.leader.position;
      await d.wait(0.7);
      const cup = kulhads[0].getWorldPosition(new THREE.Vector3());
      const from_ = new THREE.Vector3(lad.x, 1.45, lad.z).lerp(cup, 0.04);
      arms().gun.shotFx(from_, cup, 0.9, false, true);
      held[0].holder(null);
      kulhads[0].visible = false;
      shatter(cup);
      ramu.flinch();
      await d.wait(0.9);
      // there in the lane: the lad, back with five friends
      gang.group.visible = true;
      d.frame.add(gangTick);
      ramu.faceTowards(lad.x, lad.z);
      d.shot({ pos: P(T.seatL[0] + tlx * 0.3 + T.along[0] * 0.5, T.seatL[1] + tlz * 0.3 + T.along[1] * 0.5, 1.3), look: P(T.lane[0] + T.along[0] * 7, T.lane[1] + T.along[1] * 7, 1.2), fov: 52 }, 0);
      await d.wait(1.4);
      d.shot(d.front(gang.leader, { dist: 3.2, side: 0.9, drop: 0.1, fov: 38 }), 0);
      await d.say('launda', null, 'garmi');
      // the first shots, and down behind the counter (a cut)
      for (let i = 0; i < 2; i++) {
        const m = new THREE.Vector3(lad.x, 1.45, lad.z), hit = P(T.counter[0] + T.along[0] * (i - 0.5), T.counter[1] + T.along[1] * (i - 0.5), 0.6 + i * 0.3);
        arms().gun.shotFx(m.lerp(hit, 0.03), hit, 0.85, false, true);
        await d.wait(0.35);
      }
      for (const h of held) h.holder(null);
      kulhads[0].visible = kulhads[1].visible = false;
      hideAll();
      // (inside the stall, from its far corner: the two of them down behind the counter, the chaiwala by them)
      d.shot({ pos: P(T.hideW[0] + T.along[0] * 0.35 - tlx * 0.35, T.hideW[1] + T.along[1] * 0.35 - tlz * 0.35, 1.35), look: P((T.hideL[0] + T.hideB[0]) / 2, (T.hideL[1] + T.hideB[1]) / 2, 0.55), fov: 62 }, 0);
      await d.wait(0.6);
      ramu.faceTowards(T.hideB[0], T.hideB[1]);
      await d.say('lallan', ramu.face, 'makeup');
    });
    if (!gang) { gang = await made; gang.group.visible = true; d.frame.add(gangTick); }
    for (const h of held) h.holder(null);
    kulhads[0].visible = kulhads[1].visible = false;
    launda.visible = false;
    hideAll();
  } else if (from === 13) {
    // (off the bike, left at the kerb, as the chai leaves them)
    const [lx, lz] = leftOf(T.kerbHeading);
    pill.off(T.kerb[0] + lx * 0.8, T.kerb[1] + lz * 0.8);
    if (bike?.on) bike.off();
    bike?.put(T.kerb[0], T.kerb[1], T.kerbHeading);
    tripTo = 0.3;
    trip.start();
    gang = await makeGang(false);
    gang.group.visible = true;
    d.frame.add(gangTick);
    hideAll();
  }

  // ======================================================== mission 9: the gang
  if (from <= 13 && gang) {
    hooks.keepTrafficOff?.(T.lane[0] + T.along[0] * 8, T.lane[1] + T.along[1] * 8, 34);
    draw();
    const c = arms();
    for (;;) {
      const g = gang!;
      c.gun.addTargets(g);
      ramu.standUp(T.hideL[0], T.hideL[1], 0);
      ramu.faceTowards(T.lane[0], T.lane[1]);
      ramu.yaw = ramu.facing; ramu.pitch = -0.04;
      loose(g);
      let out = false;
      await d.mission(9, 'm.s4.gang', [{ at: null, hint: () => t(isTouch ? 'm.s4.gang.h1.touch' : 'm.s4.gang.h1', { n: g.left }), done: () => (out = !!hooks.knockedOut?.()) || g.left === 0 }]);
      if (!out) break;
      // shot down: he wakes in the hospital (main.ts); again from behind the counter, the six back in the lane
      hooks.note('fail.s4.shot');
      g.holdFire = true; g.blind = true;
      await d.until(() => !hooks.knockedOut?.());
      await d.wait(1.5);
      await d.fade(1, 0.6);
      d.frame.delete(gangTick);
      dropGang();
      gang = await makeGang(false);
      gang.group.visible = true;
      d.frame.add(gangTick);
      draw();
      hideAll();
      await d.fade(0, 0.6);
    }
    c.gun.removeTargets(gang!);
    await d.wait(1.2);
    holster();
    hooks.step(9);
    void hooks.passed?.('m.s4.gang.done');
    await d.scene(async () => {
      // (out from behind the counter, before it: face to face)
      const mid: [number, number] = [T.counter[0] + tlx * 1.4, T.counter[1] + tlz * 1.4];
      const me: [number, number] = [mid[0] + T.along[0] * 0.45, mid[1] + T.along[1] * 0.45];
      const her: [number, number] = [mid[0] - T.along[0] * 0.45, mid[1] - T.along[1] * 0.45];
      ramu.standUp(me[0], me[1], 0);
      bips.place(her[0], her[1]); bips.idle(); bips.faceTowards(me[0], me[1]);
      ramu.faceTowards(her[0], her[1]);
      wala.place(T.wala[0], T.wala[1]); wala.idle(); wala.faceTowards(mid[0], mid[1]);
      bips.talkClip = 'talk';
      d.shot({ pos: P(mid[0] + tlx * 2.6, mid[1] + tlz * 2.6, 1.5), look: P(mid[0], mid[1], 1.4), fov: 40 }, 0);
      await d.say('bips', bips.face, 'theek');
      d.shot(d.front(ramu, { dist: 1.6, side: -0.55, drop: 0.1, fov: 36 }), 0);
      await d.say('lallan', ramu.face, 'makeup_theek');
      d.shot(d.front(bips, { dist: 1.6, side: 0.55, drop: 0.1, fov: 36 }), 0);
      bips.gesture('talk', 'ekdum', 1.6);
      await d.say('bips', bips.face, 'ekdum');
      await d.wait(0.6);
      await d.fade(1, 1.0);
    });
    d.frame.delete(gangTick);
    dropGang();
    wala.place(T.wala[0], T.wala[1]); wala.idle(); wala.faceTowards(T.kerb[0], T.kerb[1]);
    if (bike) { bike.put(T.kerb[0], T.kerb[1], T.kerbHeading + Math.PI); bike.mount?.(); }
    else ramu.standUp(T.kerb[0], T.kerb[1], 0);
    bips.visible = true;
    bips.place(T.kerb[0], T.kerb[1]);
    pill.seat(true);
    await d.fade(0, 1.0);
  } else {
    if (bike) { bike.put(T.kerb[0], T.kerb[1], T.kerbHeading + Math.PI); bike.mount?.(); }
    bips.visible = true;
    pill.seat(true);
    trip.start();
  }

  // ======================================================== mission 10: Bips home, through the trip
  tripTo = 1;
  d.timeScale = 0.62;
  await d.mission(10, 'm.s4.trip', [{ at: B.kerb, hint: 'm.s4.trip.h1', done: () => near(B.kerb, 7) }]);
  await d.scene(async () => {
    await pullUp(B.kerb[0], B.kerb[1], B.kerbHeading, 1.6);
    const [lx, lz] = leftOf(B.kerbHeading), [fx, fz] = fwdOf(B.kerbHeading);
    pill.off(B.kerb[0] + lx * 0.85 - fx * 0.5, B.kerb[1] + lz * 0.85 - fz * 0.5);
    bips.faceTowards(ramu.position.x, ramu.position.z);
    d.shot({ pos: P(B.kerb[0] + fx * 3.0 + lx * 1.6, B.kerb[1] + fz * 3.0 + lz * 1.6, 1.5), look: P(B.kerb[0] + lx * 0.4, B.kerb[1] + lz * 0.4, 1.35), fov: 40 }, 0);
    await d.wait(1.2);
    // she steps in to his left cheek, leans, a kiss
    const head = new THREE.Vector3();
    if (!ramu.headPosition(head)) head.set(ramu.position.x, 1.55, ramu.position.z);
    const sx = head.x + lx * 0.4 + fx * 0.05, sz = head.z + lz * 0.4 + fz * 0.05;
    bips.walkTo(sx, sz, 0.8);
    await d.until(() => !bips.walking || d.skipped);
    bips.place(sx, sz);
    bips.faceTowards(head.x, head.z);
    d.shot({ pos: P(head.x + fx * 1.2 + lx * 0.1, head.z + fz * 1.2 + lz * 0.1, head.y + 0.02), look: P(head.x + lx * 0.12, head.z + lz * 0.12, head.y - 0.04), fov: 30 }, 0);
    const spine = ['Spine', 'Spine1', 'Spine2'].map((n) => bips.actor.root.getObjectByName(n) ?? findBoneLoose(bips.actor.root, n)).filter((b): b is THREE.Object3D => !!b);
    // her head is steered to his cheek: the bend tips her in, and her feet and a rise
    // on her toes take up what is left, so her lips meet it however tall the bike sits him
    let lean = 0, reach = 0;
    const base = bips.position.clone(), hers = new THREE.Vector3();
    const cheek = new THREE.Vector3(head.x + lx * 0.17 + fx * 0.04, head.y - 0.03, head.z + lz * 0.17 + fz * 0.04);
    const bend = (): void => {
      for (const s of spine) s.quaternion.multiply(_q.setFromAxisAngle(_x, lean / Math.max(1, spine.length)));
      bips.position.copy(base);
      if (!bips.headPosition(hers)) return;
      bips.position.x += (cheek.x - hers.x) * reach;
      bips.position.z += (cheek.z - hers.z) * reach;
      bips.position.y += Math.min(0.12, Math.max(0, cheek.y - hers.y)) * reach;
    };
    d.frame.add(bend);
    await d.tween(0.7, (k) => { lean = 0.2 * smooth(k); reach = smooth(k); });
    void playSfx('thud', 0.05);
    await d.wait(0.9);
    await d.tween(0.6, (k) => { lean = 0.2 * (1 - smooth(k)); reach = 1 - smooth(k); });
    d.frame.delete(bend);
    bips.position.copy(base);
    d.shot(d.front(ramu, { dist: 1.5, side: 0.3, drop: 0.15, fov: 36 }), 0);
    await d.wait(1.8);
    bips.walkTo(B.gate[0], B.gate[1], 1.2);
    d.shot({ pos: P(B.kerb[0] - fx * 3.5 - lx * 1.5, B.kerb[1] - fz * 3.5 - lz * 1.5, 1.6), look: P(B.gate[0], B.gate[1], 1.3), fov: 44 }, 0);
    await d.wait(2.5);
    await d.fade(1, 1.4);
  });
  tripTo = 0;
  trip.stop();
  d.timeScale = 1;
  bips.visible = false;
  hooks.step(10);
  await d.fade(0, 0.8);
  await d.wait(1.0);
  await hooks.done('m.s4.trip.done', true);
}

/** a bone by its name with the rig's prefix (mixamorig:Spine1) */
function findBoneLoose(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => { if (!hit && (o as THREE.Bone).isBone && o.name.replace(/[^A-Za-z0-9]/g, '').replace(/^mixamorig\d*/, '') === name) hit = o; });
  return hit;
}
