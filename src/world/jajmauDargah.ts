import * as THREE from 'three';
import { banner, bannerMat } from './geo';
import { NIGHT } from './night';
import { C, ParkKit } from './parkKit';
import { type Building, type MapData, type P2 } from './types';

/*
 The dargah of Hazrat Makhdoom Shah Ala at Jajmau (the twenty-seventh of Kanpur's places built from references,
 2026-12-28), on the old mound above the Ganga. OpenStreetMap has only a point for it among small houses and the lane
 that passes to the west; the dargah is set at the point on ground of about 48 by 50 m, the houses the map has there
 taken out, a paved way laid to it from the lane, and its arrangement and every size are mine. The look is from
 frames of three visitors' videos (YouTube ids J_MTVLNbmgc, y8r5ao4oat0, haqTQ1O0SiM):

   the tomb       a square of white walls leaning in to a toothed parapet, a white dome with a green band on it, a
                  green door in a white surround
   the mosque     painted green and white, a verandah of pillars along its front, small domes, two slender
                  minarets banded green
   the gate       an arch between two little minarets, green and white, the dargah's name over it
   the court      marble paving, the old tamarind on its platform with a limb reaching out low, whitewashed graves,
                  an open shelter on green pillars, green flags
   the way in     stalls under green sheets with chadars and flowers along the paved way from the lane
*/

const AREA = 'shuklaganj_20';
const X0 = -444, X1 = -396, Z0 = 297, Z1 = 347, GZ = 316;        // the walls; the gate's line on the west wall
const TC: P2 = [-411, 323];                                      // the tomb's middle
export const JAJMAU: Building[] = [];
let ON = false;

/** before the city is built: the houses on the dargah's ground and on its way in out, own footprints and trees in */
export function prepareJajmauDargah(map: MapData): void {
  JAJMAU.length = 0; ON = false;
  if (map.area !== AREA) return;
  ON = true;
  const gone = (x: number, z: number): boolean => (x > X0 - 2 && x < X1 + 2 && z > Z0 - 2 && z < Z1 + 2) || (x > -480 && x <= X0 && z > GZ - 8 && z < GZ + 8);
  map.buildings = map.buildings.filter((b) => !gone(b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length));
  map.furniture = map.furniture.filter((q) => !gone(q.p[0], q.p[1]));
  const mk = (x0: number, x1: number, z0: number, z1: number, h: number): void => { JAJMAU.push({ pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h, name: '', kind: 'yes' } as unknown as Building); };
  mk(TC[0] - 6.5, TC[0] + 6.5, TC[1] - 6.5, TC[1] + 6.5, 7); mk(-440, -418, 299, 306, 6);
  map.furniture.push({ t: 'tree', p: [-430, 328], src: 'jajmau' }, { t: 'tree', p: [-400, 302], src: 'jajmau' }, { t: 'tree', p: [-452, 304], src: 'jajmau' });
}

export class JajmauDargah {
  readonly group: THREE.Group;
  private k = new ParkKit();

  static make(map: MapData): JajmauDargah | null { return map.area === AREA && ON ? new JajmauDargah() : null; }

  private constructor() {
    const k = this.k, g = k.geo, mb = k.mb;
    this.group = k.group;
    const WHITE = '#f3f1ea', GREEN = '#1f8a4c', DGREEN = '#146b3a', GOLD = '#d8b24a', MINT = '#bfe3cf';
    const rect = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const face = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material, nx: number, nz: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); this.group.add(m);
    };
    const minaret = (x: number, z: number, y0: number, h: number, r: number): void => {
      g.cyl(x, y0, z, r, h * 0.55, WHITE, 8, r * 0.85).cyl(x, y0 + h * 0.55, z, r * 1.5, 0.22, GREEN, 8).cyl(x, y0 + h * 0.55 + 0.22, z, r * 0.8, h * 0.3, WHITE, 8, r * 0.7).cyl(x, y0 + h * 0.85 + 0.22, z, r * 1.25, 0.18, GREEN, 8)
        .cyl(x, y0 + h * 0.85 + 0.4, z, r * 0.6, h * 0.1, WHITE, 8).sphere(x, y0 + h * 0.96 + 0.4, z, r * 0.8, GREEN, 1, 1.15, 1).cyl(x, y0 + h + 0.5, z, 0.04, 0.7, GOLD, 4, 0.01);
      for (const t of [0.18, 0.36]) g.cyl(x, y0 + h * t, z, r * 0.97, 0.3, GREEN, 8, r * 0.94);
    };
    // ---- the ground: marble in the court, brick on the way in from the lane, sand before the gate
    mb.polygon(rect(X0, X1, Z0, Z1), 0.05, C('#e6e2d8'));
    mb.polygon(rect(-481, X0, GZ - 3, GZ + 3), 0.05, C('#a8806e'));
    mb.polygon(rect(-462, X0, GZ - 9, GZ + 9), 0.04, C('#cdbf9f'));
    // ---- the walls round the court, whitewashed, a green band at the foot
    const run = (pts: P2[]): void => {
      for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), ew = Math.abs(bx - ax) > Math.abs(bz - az);
        g.box((ax + bx) / 2, 1.3, (az + bz) / 2, ew ? L : 0.4, 2.6, ew ? 0.4 : L, WHITE); g.box((ax + bx) / 2, 0.3, (az + bz) / 2, ew ? L : 0.46, 0.6, ew ? 0.46 : L, GREEN); g.box((ax + bx) / 2, 2.66, (az + bz) / 2, ew ? L : 0.55, 0.12, ew ? 0.55 : L, GREEN); }
      k.rings.push({ ring: pts, h: 2.6, thin: true });
    };
    run([[X0, GZ - 3.6], [X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1], [X0, GZ + 3.6]]);
    // ---- the gate on the west wall: an arch between two little minarets, the name over it
    for (const d of [-1, 1]) { g.box(X0, 2.6, GZ + d * 3.6, 1.6, 5.2, 1.6, WHITE); g.box(X0, 0.4, GZ + d * 3.6, 1.8, 0.8, 1.8, GREEN); minaret(X0, GZ + d * 3.6, 5.2, 5.6, 0.5); k.solid.push([X0, GZ + d * 3.6, 0.9, 5]); }
    g.box(X0, 5.6, GZ, 1.4, 1.6, 5.8, WHITE); g.box(X0, 6.5, GZ, 1.6, 0.2, 6.2, GREEN);
    for (let z = GZ - 2.6; z <= GZ + 2.61; z += 0.65) g.box(X0, 6.85, z, 1.4, 0.5, 0.36, WHITE);
    g.cyl(X0, 6.6, GZ, 1.1, 0.4, WHITE, 10).sphere(X0, 7.0, GZ, 1.05, GREEN, 1, 0.9, 1).cyl(X0, 7.9, GZ, 0.04, 0.6, GOLD, 4, 0.01);
    { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d')!;
      c.fillStyle = WHITE; c.fillRect(0, 0, 512, 512); c.strokeStyle = GREEN; c.lineWidth = 14;
      const p = (gr: number): void => { c.beginPath(); c.moveTo(80 - gr, 512); c.lineTo(80 - gr, 250); c.bezierCurveTo(80 - gr, 120 - gr, 200, 70 - gr, 256, 30 - gr); c.bezierCurveTo(312, 70 - gr, 432 + gr, 120 - gr, 432 + gr, 250); c.lineTo(432 + gr, 512); c.closePath(); };
      p(16); c.stroke(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000000'; p(0); c.fill();
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
      face(X0 - 0.5, 2.4, GZ, 5.6, 4.8, mat, -1, 0); face(X0 + 0.5, 2.4, GZ, 5.6, 4.8, mat, 1, 0); }
    { const t = banner(1024, 256, '#146b3a', '#f3f1ea', [{ text: 'दरगाह हज़रत मख़दूम शाह आला', size: 76, color: '#ffffff', y: 108 }, { text: 'जाजमऊ शरीफ़', size: 64, color: '#f6d23a', y: 200 }]);
      face(X0 - 0.72, 5.6, GZ, 5.2, 1.3, bannerMat(t, NIGHT ? 0.6 : 0.05), -1, 0); face(X0 + 0.72, 5.6, GZ, 5.2, 1.3, bannerMat(t, NIGHT ? 0.6 : 0.05), 1, 0); }
    // ---- the tomb: white walls leaning in, the toothed parapet, the dome with its green band, the door
    { const [cx, cz] = TC, H = 6.6;
      g.add(new THREE.CylinderGeometry(5.5 * Math.SQRT2, 6.5 * Math.SQRT2, H, 4, 1), WHITE, new THREE.Matrix4().makeTranslation(cx, H / 2, cz).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)));
      g.box(cx, 0.3, cz, 13.3, 0.6, 13.3, '#dcd8cc'); g.box(cx, H + 0.1, cz, 11.3, 0.2, 11.3, WHITE);
      for (let i = -5; i <= 5; i++) for (const d of [-1, 1]) { g.box(cx + i * 1.05, H + 0.55, cz + d * 5.45, 0.6, 0.7, 0.35, WHITE); g.box(cx + d * 5.45, H + 0.55, cz + i * 1.05, 0.35, 0.7, 0.6, WHITE); }
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.cyl(cx + dx * 5.4, H + 0.2, cz + dz * 5.4, 0.3, 1.3, WHITE, 6, 0.22).sphere(cx + dx * 5.4, H + 1.6, cz + dz * 5.4, 0.34, GREEN);
      g.cyl(cx, H + 0.2, cz, 4.3, 1.1, WHITE, 16).cyl(cx, H + 1.3, cz, 4.4, 0.55, GREEN, 16).sphere(cx, H + 1.85, cz, 4.2, WHITE, 1, 0.82, 1).cyl(cx, H + 5.2, cz, 0.3, 0.4, GREEN, 8, 0.2).cyl(cx, H + 5.6, cz, 0.06, 1.1, GOLD, 4, 0.01);
      g.box(cx - 6.4, 1.8, cz, 0.9, 3.6, 3.4, WHITE); g.box(cx - 6.4, 3.7, cz, 1.1, 0.2, 3.8, GREEN);
      face(cx - 6.86, 1.5, cz, 1.9, 2.9, new THREE.MeshStandardMaterial({ color: DGREEN, roughness: 0.7 }), -1, 0);
      for (let i = 0; i < 3; i++) g.box(cx - 7.2 - i * 0.4, 0.3 - i * 0.1, cz, 0.4, 0.6 - i * 0.2, 3.8, '#dcd8cc');
      for (const dz of [-4.4, 4.4]) { g.cyl(cx - 7.4, 0, cz + dz, 0.04, 5.2, '#c9cdd0', 5); g.box(cx - 7.4 - 0.55, 4.8, cz + dz, 1.1, 0.7, 0.02, GREEN); }
      if (NIGHT) { k.bulbs.add(cx - 8, 3, cz, '#d8ffd8', -1, 10); k.bulbs.add(cx, H + 3, cz - 6, '#eaffea', -1, 12); } }
    // ---- the mosque along the north wall: green and white, a verandah of pillars, domes, two minarets
    { g.box(-429, 3, 302.5, 22, 6, 7, MINT); g.box(-429, 6.1, 302.5, 22.4, 0.25, 7.4, GREEN); g.box(-429, 0.3, 302.5, 22.1, 0.6, 7.1, GREEN);
      g.box(-429, 4.3, 308.2, 22, 0.3, 4.4, WHITE); g.box(-429, 4.55, 310.3, 22, 0.5, 0.25, GREEN);
      for (let x = -439.4; x <= -418.5; x += 3.48) { g.box(x, 2.1, 310.2, 0.42, 4.2, 0.42, GREEN); g.box(x, 0.25, 310.2, 0.6, 0.5, 0.6, WHITE); }
      for (let x = -437.6; x <= -420; x += 3.48) face(x, 2.0, 306.04, 2.0, 3.2, new THREE.MeshStandardMaterial({ color: '#24402f', roughness: 0.7 }), 0, 1);
      for (const [x, r] of [[-429, 2.2], [-436, 1.4], [-422, 1.4]] as P2[]) g.cyl(x, 6.2, 302.5, r, 0.5, WHITE, 12).sphere(x, 6.7, 302.5, r * 0.96, GREEN, 1, 0.9, 1).cyl(x, 6.7 + r * 0.85, 302.5, 0.04, 0.7, GOLD, 4, 0.01);
      minaret(-439.4, 306.2, 0, 13, 0.62); minaret(-418.6, 306.2, 0, 13, 0.62);
      if (NIGHT) for (const x of [-435, -423]) k.bulbs.add(x, 3.6, 308.5, '#fff0c8', -1, 8); }
    // ---- the court: the tamarind's platform and its low limb, the open shelter, the graves, flags, lamps
    g.cyl(-430, 0, 328, 3, 0.5, '#dcd8cc', 14).cyl(-430, 0.5, 328, 3.1, 0.06, '#f3f1ea', 14).cyl(-430, 0.2, 328, 3.06, 0.12, GREEN, 14);
    k.rod([-430, 1.6, 328], [-424.5, 2.3, 331], '#5a4634', 0.32); k.rod([-424.5, 2.3, 331], [-420.5, 3.6, 332], '#5a4634', 0.22); g.sphere(-421, 4.3, 332, 2.4, '#3f7a3d', 1, 0.6, 1);
    k.solid.push([-430, 328, 3, 0.5]);
    { g.box(-433, 3.5, 342, 15, 0.3, 7.4, WHITE); g.box(-433, 3.75, 342, 15.3, 0.2, 7.7, GREEN);
      for (const x of [-440, -435.4, -430.6, -426]) for (const z of [338.8, 345.2]) { g.box(x, 1.7, z, 0.4, 3.4, 0.4, GREEN); k.solid.push([x, z, 0.3, 3]); }
      mb.polygon(rect(-440.5, -425.5, 338.3, 345.7), 0.12, C('#cfe7d8'));
      for (const x of [-438, -433, -428]) g.box(x, 0.35, 344.6, 2.4, 0.5, 0.7, '#dcd8cc');
      if (NIGHT) k.bulbs.add(-433, 3, 342, '#fff0c8', -1, 9); }
    let gi = 0;
    for (const [x, z] of [[-408, 338], [-403, 338.4], [-408.4, 342.6], [-403.2, 343], [-399.4, 340.6], [-413.4, 342.8]] as P2[]) {
      g.box(x, 0.2, z, 2.6, 0.4, 1.4, '#dcd8cc').box(x, 0.6, z, 2.1, 0.4, 0.9, WHITE).box(x + 1.15, 0.9, z, 0.14, 1.0, 0.8, WHITE);
      if (gi++ % 2 === 0) g.box(x - 0.1, 0.82, z, 1.9, 0.04, 0.96, gi % 3 ? GREEN : '#b8201a');
      k.solid.push([x, z, 1.2, 0.8]);
    }
    for (const [x, z] of [[-441, 322], [-399, 312], [-417, 344]] as P2[]) { g.cyl(x, 0, z, 0.05, 7.5, '#c9cdd0', 5).box(x + 0.75, 7, z, 1.5, 0.9, 0.02, GREEN).sphere(x + 0.75, 7, z + 0.02, 0.18, WHITE, 1, 1, 0.1); }
    for (const [x, z] of [[-436, 318], [-420, 314], [-420, 334], [-400, 330]] as P2[]) { k.lamp(x, z, 3.4); if (NIGHT) k.bulbs.add(x, 3.6, z, '#ffe9b0', -1, 8); }
    // ---- the way in: stalls under green sheets, chadars hung on them, baskets of rose petals
    const CH = ['#1f8a4c', '#b8201a', '#d8b24a', '#1f5fb0', '#c2356a'];
    let si = 0;
    for (const zs of [-1, 1]) for (const x of [-474, -467, -458, -451]) {
      const z = GZ + zs * 5.6;
      for (const dx of [-2, 2]) for (const dz of [-1.3, 1.3]) g.cyl(x + dx, 0, z + dz, 0.05, 2.5, '#8a6a48', 5);
      g.box(x, 2.56, z, 4.6, 0.06, 3.2, si % 3 ? '#2e9a5c' : '#e8c61c'); g.box(x, 0.45, z, 3.6, 0.9, 1.6, '#c9b89a'); g.box(x, 0.93, z, 3.8, 0.05, 1.8, '#6b4a30');
      for (let i = 0; i < 5; i++) g.box(x - 1.5 + i * 0.75, 1.9, z + zs * 1.2, 0.6, 1.1, 0.03, CH[(i + si) % CH.length]);
      for (let i = 0; i < 3; i++) g.cyl(x - 1.1 + i * 1.1, 0.95, z - zs * 0.3, 0.32, 0.14, '#a8854e', 8, 0.38).sphere(x - 1.1 + i * 1.1, 1.1, z - zs * 0.3, 0.34, i % 2 ? '#d8436a' : '#e8862a', 1, 0.4, 1);
      k.solid.push([x, z, 1.9, 1.2]); if (NIGHT) k.bulbs.add(x, 2.2, z, '#ffe9b0', -1, 5);
      si++;
    }
    k.finish();
  }
}
