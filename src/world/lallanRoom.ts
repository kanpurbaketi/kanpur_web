import * as THREE from 'three';
import { HOME_RING, canvasTex, plaster } from './srinivasHome';

/*
 Lallan's room (stage 4's opening), on the ground floor of the family's house (srinivasHome.ts builds its outside: a
 solid block, drawn from outside only, so a room set inside it is seen only by a camera that is in the room).
   the takht     a plank bed along the back wall, a thin mattress and a striped sheet, his pillow at its west end, his
                 phone by the pillow
   the almirah   a steel cupboard against the west wall: its two doors open (`open`), clothes folded on its shelves,
                 and on the middle one the pistol on a red gamchha (the minister's gift, stage 2's end)
   the bag       a canvas backpack on a stool by the almirah
   a barred window in the east wall (the morning in it), a bulb, a calendar, a table fan on a shelf
 Its frame is the house's (x along the lane, z back from it); the bed has its own: u toward the pillow, w across (the
 room's side negative), as stage 2's bed on the tank.
*/

const [X0, Z0] = HOME_RING[0];
/** the room inside the ground floor: its corners (the house's frame), its height */
const RX0 = 5.4, RX1 = 10.2, RZ0 = 3.0, RZ1 = 8.0, RH = 2.85;
/** the bed: its middle, its top */
const BED_X = 7.0, BED_Z = 7.42, BED_TOP = 0.52;
/** he lies this far to the room's side of the bed's middle */
export const ROOM_LIE_W = -0.05;

const stripes = (): THREE.CanvasTexture => canvasTex(128, 128, (x) => {
  x.fillStyle = '#d9d2bf'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#8a3a34' : '#39527a'; x.fillRect(i * 16 + 3, 0, 4, 128); }
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(60,50,40,${Math.random() * 0.08})`; x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 14, 3 + Math.random() * 8, 0, 0, 7); x.fill(); }
});

const calendarTex = (): THREE.CanvasTexture => canvasTex(128, 192, (x) => {
  x.fillStyle = '#f1ead8'; x.fillRect(0, 0, 128, 192);
  x.fillStyle = '#b3352b'; x.fillRect(0, 0, 128, 44);
  x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('दिसंबर', 64, 30);
  x.fillStyle = '#3a3329'; x.font = '11px sans-serif';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const n = r * 7 + c + 1; if (n <= 31) x.fillText(String(n), 14 + c * 17, 66 + r * 26); }
});

export class LallanRoom {
  readonly group = new THREE.Group();
  readonly bedTop = BED_TOP;
  /** the heading he lies at: his head toward the pillow */
  readonly lieFace = -Math.PI / 2;
  readonly phone = new THREE.Group();
  readonly bag: THREE.Group;
  /** the pistol's place on the shelf (the story lays the gun's model here) */
  readonly shelf: THREE.Vector3;
  /** where he stands before the almirah (facing it: west), beside the bed, at the stool, inside the door */
  readonly almirahSpot: THREE.Vector3;
  readonly almirahFace = Math.PI / 2;
  readonly bedSide: THREE.Vector3;
  readonly doorSpot: THREE.Vector3;
  /** the bag's place on the stool */
  readonly stool: THREE.Vector3;
  private doors: THREE.Group[] = [];
  private screen: THREE.MeshStandardMaterial;

  /** a point of the house's frame, in the world */
  private P(x: number, z: number, y = 0): THREE.Vector3 { return new THREE.Vector3(X0 + x, y, Z0 + z); }
  /** a point of the bed's frame: u toward the pillow (west), w across (the room: negative), y up */
  at(u: number, w: number, y: number): THREE.Vector3 { return this.P(BED_X - u, BED_Z + w, y); }

  constructor() {
    const g = this.group;
    g.userData.passable = true;
    g.position.set(X0, 0, Z0);
    const std = (color: string, rough = 0.9, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g): THREE.Mesh => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = b.receiveShadow = true;
      parent.add(b);
      return b;
    };
    const W = RX1 - RX0, D = RZ1 - RZ0, cx = (RX0 + RX1) / 2, cz = (RZ0 + RZ1) / 2;

    // the shell: distempered walls gone patchy, a red-oxide floor, a whitewashed ceiling (each seen from inside)
    const wallTex = plaster('#9cc4b4', 12);
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(2, 1);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 1 });
    const quad = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry: number, rx = 0): THREE.Mesh => {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      q.position.set(x, y, z); q.rotation.set(rx, ry, 0, 'YXZ');
      q.receiveShadow = true;
      g.add(q);
      return q;
    };
    quad(W, RH, wallMat, cx, RH / 2, RZ0, 0);                 // the lane's side (the door in it)
    quad(W, RH, wallMat, cx, RH / 2, RZ1, Math.PI);           // the back
    quad(D, RH, wallMat, RX0, RH / 2, cz, Math.PI / 2);       // west (the almirah)
    quad(D, RH, wallMat, RX1, RH / 2, cz, -Math.PI / 2);      // east (the window)
    quad(W, D, std('#7a3b30', 0.75), cx, 0.005, cz, 0, -Math.PI / 2);
    quad(W, D, std('#d8d3c6', 1), cx, RH, cz, 0, Math.PI / 2);
    // a dado band of darker paint round the foot of the walls
    const dado = std('#5f8576', 1);
    quad(W, 0.9, dado, cx, 0.45, RZ0 + 0.004, 0); quad(W, 0.9, dado, cx, 0.45, RZ1 - 0.004, Math.PI);
    quad(D, 0.9, dado, RX0 + 0.004, 0.45, cz, Math.PI / 2); quad(D, 0.9, dado, RX1 - 0.004, 0.45, cz, -Math.PI / 2);

    // the door (plank, shut) and the window (bars, the morning beyond)
    const woodM = std('#6b4a30', 0.85), darkWood = std('#4a3322', 0.9);
    box(0.95, 2.05, 0.05, woodM, 6.15, 1.025, RZ0 + 0.03);
    for (const y of [0.5, 1.5]) box(0.95, 0.09, 0.07, darkWood, 6.15, y, RZ0 + 0.04);
    box(0.05, 0.18, 0.05, std('#8c8c8c', 0.4, { metalness: 0.8 }), 6.5, 1.1, RZ0 + 0.08);
    const sky = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
    quad(1.1, 1.0, sky, RX1 - 0.006, 1.55, 5.2, -Math.PI / 2);
    const iron = std('#2c2a28', 0.6, { metalness: 0.6 });
    for (let k = 0; k < 6; k++) box(0.02, 1.0, 0.02, iron, RX1 - 0.03, 1.55, 4.72 + k * 0.19);
    box(0.06, 0.06, 1.2, darkWood, RX1 - 0.03, 2.08, 5.2); box(0.06, 0.06, 1.2, darkWood, RX1 - 0.03, 1.02, 5.2);
    // the light of it, and the bulb's
    const sun = new THREE.PointLight('#fff0d0', 26, 7, 1.6);
    sun.position.set(RX1 - 0.5, 1.7, 5.2);
    const bulb = new THREE.PointLight('#ffd9a0', 9, 6, 1.8);
    bulb.position.set(cx, RH - 0.5, cz);
    g.add(sun, bulb);
    box(0.012, 0.4, 0.012, iron, cx, RH - 0.2, cz);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe7b0' }));
    lamp.position.set(cx, RH - 0.43, cz);
    g.add(lamp);

    // the takht: planks on four legs, a thin mattress, the striped sheet, his pillow at the west end
    box(2.0, 0.06, 1.0, woodM, BED_X, 0.39, BED_Z);
    for (const sx of [-0.92, 0.92]) for (const sz of [-0.42, 0.42]) box(0.07, 0.36, 0.07, darkWood, BED_X + sx, 0.18, BED_Z + sz);
    box(1.94, 0.1, 0.94, new THREE.MeshStandardMaterial({ map: stripes(), roughness: 1 }), BED_X, 0.47, BED_Z);
    const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), std('#c9c0ae', 1));
    pillow.scale.set(0.9, 0.3, 1.5);
    pillow.position.set(BED_X - 0.8, 0.57, BED_Z + ROOM_LIE_W);
    g.add(pillow);
    // a crumpled chadar at the foot
    const chadar = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), std('#8a6f3a', 1));
    chadar.scale.set(1.3, 0.3, 1.4);
    chadar.position.set(BED_X + 0.72, 0.56, BED_Z + 0.1);
    g.add(chadar);

    // his phone, by the pillow (in the world, not this group: it goes to his hand)
    {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.009, 0.142), std('#17181c', 0.4, { metalness: 0.5 }));
      this.screen = new THREE.MeshStandardMaterial({ color: '#0b0c10', roughness: 0.2, emissive: '#7fb0ff', emissiveIntensity: 0 });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.13).rotateX(-Math.PI / 2), this.screen);
      glass.position.y = 0.0052;
      this.phone.add(body, glass);
      this.phone.position.copy(this.at(0.62, ROOM_LIE_W - 0.3, BED_TOP + 0.006));
      this.phone.rotation.y = 0.5;
    }

    // the almirah against the west wall: its carcase, shelves, clothes; two doors on their outer edges
    const steel = std('#6f7b6c', 0.55, { metalness: 0.55 }), inside = std('#59645a', 0.7, { metalness: 0.3 });
    const AX = RX0 + 0.27, AZ = 4.1, AW = 0.96, AD = 0.5, AH = 1.95;       // its middle (x, z), width along z, depth along x
    box(0.02, AH, AW, steel, RX0 + 0.03, AH / 2, AZ);                                  // back
    box(AD, AH, 0.02, steel, AX, AH / 2, AZ - AW / 2); box(AD, AH, 0.02, steel, AX, AH / 2, AZ + AW / 2);
    box(AD, 0.02, AW, steel, AX, AH - 0.01, AZ); box(AD, 0.08, AW, steel, AX, 0.04, AZ);
    for (const y of [0.55, 1.1, 1.55]) box(AD - 0.04, 0.015, AW - 0.04, inside, AX, y, AZ);
    const cloth = ['#d9d4c6', '#39527a', '#8a3a34', '#c7a24a', '#4f6b4a', '#b9b3a6'];
    [[0.57, -0.22, 0], [0.57, 0.2, 1], [1.57, -0.2, 3], [1.57, 0.18, 4], [0.1, 0.05, 5]].forEach(([y, dz, c]) => {
      for (let k = 0; k < 3; k++) box(0.32, 0.05, 0.3, std(cloth[(c + k) % cloth.length], 1), AX - 0.02, y + 0.03 + k * 0.052, AZ + dz);
    });
    // the red gamchha on the middle shelf, the pistol's place on it
    const gamchha = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.36), std('#a8322a', 1));
    gamchha.position.set(AX + 0.02, 1.114, AZ);
    g.add(gamchha);
    this.shelf = this.P(AX + 0.03, AZ, 1.124);
    for (const s of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(RX0 + AD + 0.02, 0, AZ + s * AW / 2);
      const panel = box(0.018, AH - 0.1, AW / 2 - 0.01, steel, 0, AH / 2 + 0.02, -s * AW / 4, leaf);
      panel.castShadow = false;
      box(0.03, 0.14, 0.02, std('#cfcfcf', 0.3, { metalness: 0.9 }), 0.02, 1.05, -s * (AW / 2 - 0.07), leaf);
      if (s > 0) box(0.004, 0.9, AW / 2 - 0.1, std('#7f8d92', 0.3, { metalness: 0.7 }), 0.012, 1.3, -s * AW / 4, leaf);   // a mirror on one
      g.add(leaf);
      this.doors.push(leaf);
    }

    // the stool by it, the bag on it
    const SX = 6.35, SZ = 5.05;
    box(0.36, 0.035, 0.36, woodM, SX, 0.45, SZ);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.04, 0.44, 0.04, darkWood, SX + a * 0.14, 0.22, SZ + b * 0.14);
    this.stool = this.P(SX, SZ, 0.47);
    this.bag = backpack();
    this.bag.position.copy(this.stool);
    this.bag.rotation.y = -0.5;

    // a calendar, a shelf with a table fan and a steel glass
    quad(0.34, 0.5, new THREE.MeshStandardMaterial({ map: calendarTex(), roughness: 1 }), 8.4, 1.7, RZ0 + 0.012, 0);
    box(0.9, 0.03, 0.24, woodM, 9.2, 1.25, RZ1 - 0.14);
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 18), iron);
    fan.position.set(9.3, 1.47, RZ1 - 0.16);
    g.add(fan);
    box(0.05, 0.14, 0.05, iron, 9.3, 1.33, RZ1 - 0.14);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 12), std('#c9cdd2', 0.25, { metalness: 0.9 }));
    glass.position.set(8.95, 1.315, RZ1 - 0.14);
    g.add(glass);

    this.almirahSpot = this.P(RX0 + AD + 0.62, AZ);
    this.bedSide = this.P(BED_X + 0.1, BED_Z - 1.05);
    this.doorSpot = this.P(6.15, RZ0 + 0.7);
  }

  /** the almirah's doors: 0 shut .. 1 wide open */
  open(k: number): void {
    const a = THREE.MathUtils.smoothstep(k, 0, 1) * 1.9;
    this.doors[0].rotation.y = a;
    this.doors[1].rotation.y = -a;
  }

  /** the phone's screen lit (a call coming, or on it) or dark */
  phoneLit(on: boolean): void { this.screen.emissiveIntensity = on ? 1.6 : 0; }
}

/** a canvas backpack, its back against -z (toward whoever wears it), its foot at the origin */
export function backpack(): THREE.Group {
  const g = new THREE.Group();
  const canvas = new THREE.MeshStandardMaterial({ color: '#2d3b52', roughness: 1 });
  const trim = new THREE.MeshStandardMaterial({ color: '#1b2433', roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), canvas);
  body.scale.set(0.78, 1.0, 0.42);
  body.position.set(0, 0.2, 0.07);
  const flap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), trim);
  flap.scale.set(0.95, 0.5, 0.5);
  flap.position.set(0, 0.3, 0.085);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.04), trim);
  pocket.position.set(0, 0.12, 0.155);
  g.add(body, flap, pocket);
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.012), trim);
    strap.position.set(s * 0.09, 0.22, -0.012);
    g.add(strap);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
