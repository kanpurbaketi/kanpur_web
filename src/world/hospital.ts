import * as THREE from 'three';
import type { CutCam } from '../game/story/cutcam';
import { canvasTex } from './srinivasHome';
import type { P2 } from './types';

/*
 The hospital ward he wakes in when his life bar has run out (the user's note, 2026-12-21): a general ward of the
 hospital in Arya Nagar (aryaNagarRoad.ts: on Sabzi Mandi Road, a made-up name): green below and cream above, three iron
 beds along the back wall, a drip stand, a tube light, a barred window, a calendar. He lies in the middle bed.
 A set seen only from inside (a camera in the room): in Harsh Nagar it is inside the hospital's own building and he
 walks out of its door afterwards; in the other parts of the city it stands off the map and he is back where the
 stage began.
 wake(): the screen goes dark, he is in the bed, two shots of him, dark again, and he is let go (`done`).
*/

const W = 7.2, D = 5.0, H = 3.0, BED_TOP = 0.62;
/** his lying clips' floor is this far below where they are played (stage2.ts LIE) */
const LIE = 0.78;

const wallTex = (): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.fillStyle = '#e9e4d0'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#9dbba6'; x.fillRect(0, 150, 256, 106);
  x.fillStyle = '#6f8f7a'; x.fillRect(0, 146, 256, 5);
  for (let i = 0; i < 50; i++) { x.fillStyle = `rgba(60,60,50,${Math.random() * 0.07})`; x.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 40, 2 + Math.random() * 10); }
});
const floorTex = (): THREE.CanvasTexture => {
  const t = canvasTex(128, 128, (x) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#d9d6cc' : '#c4c0b4'; x.fillRect(i * 64, j * 64, 64, 64); }
    x.strokeStyle = 'rgba(70,66,58,0.5)'; x.strokeRect(0, 0, 64, 64); x.strokeRect(64, 64, 64, 64);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3);
  return t;
};

export class Hospital {
  readonly group = new THREE.Group();
  private fade: HTMLElement;
  private t = -1;
  private stage = 0;
  private done: (() => void) | null = null;
  private who: { sitAt(x: number, y: number, z: number, ry: number, clip?: string): void } | null = null;
  private cam: CutCam | null = null;

  /** `c`: the room's middle; `u`: along its back wall (unit) */
  constructor(c: P2, u: P2) {
    const g = this.group;
    g.position.set(c[0], 0, c[1]);
    g.rotation.y = Math.atan2(-u[1], u[0]);                  // (the room's own frame: x along the back wall, z out to its front)
    const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); g.add(b); return b; };
    // the shell, seen from inside
    const wt = wallTex(); wt.wrapS = THREE.RepeatWrapping; wt.repeat.set(3, 1);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [0, 1, 2, 3, 4, 5].map((i) => i === 2 ? std('#e6e2d4', { side: THREE.BackSide }) : i === 3 ? new THREE.MeshStandardMaterial({ map: floorTex(), roughness: 0.6, side: THREE.BackSide }) : new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9, side: THREE.BackSide })));
    shell.position.y = H / 2;
    g.add(shell);
    // the beds along the back wall (z = -D/2), heads to the wall
    const iron = std('#e8e8e4', { metalness: 0.4, roughness: 0.5 }), sheet = std('#b9d2c4'), blanket = std('#8fb3c9'), pillow = std('#f4f4f0');
    for (const bx of [-2.3, 0, 2.3]) {
      box(0.95, 0.06, 2.0, iron, bx, BED_TOP - 0.2, -D / 2 + 1.15);
      box(0.9, 0.14, 1.95, sheet, bx, BED_TOP - 0.14, -D / 2 + 1.15);
      if (bx !== 0) box(0.9, 0.05, 1.1, blanket, bx, BED_TOP, -D / 2 + 1.55);
      box(0.6, 0.1, 0.36, pillow, bx, BED_TOP, -D / 2 + 0.38);
      for (const [lx, lz] of [[-0.45, 0.17], [0.45, 0.17], [-0.45, 2.12], [0.45, 2.12]]) box(0.04, lz < 1 ? 1.15 : 0.85, 0.04, iron, bx + lx, 0, -D / 2 + lz);
      box(0.94, 0.04, 0.04, iron, bx, 1.1, -D / 2 + 0.17); box(0.94, 0.04, 0.04, iron, bx, 0.8, -D / 2 + 2.12);
      box(0.4, 0.5, 0.36, std('#cfd3d0', { metalness: 0.3 }), bx + 0.8, 0, -D / 2 + 0.3);                // a locker by each
    }
    // the drip by his bed: a stand, a bottle, its tube
    box(0.03, 1.9, 0.03, iron, -0.72, 0, -D / 2 + 0.75); box(0.3, 0.02, 0.02, iron, -0.72, 1.88, -D / 2 + 0.75);
    box(0.09, 0.2, 0.09, std('#dfe9ee', { transparent: true, opacity: 0.7 }), -0.6, 1.62, -D / 2 + 0.75);
    box(0.008, 0.95, 0.008, std('#d8e0e4'), -0.6, 0.68, -D / 2 + 0.75);
    // the tube light, the window in the side wall, a calendar, a stool, the door in the front wall
    const lit = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f4f8ff', emissiveIntensity: 2.2 });
    box(1.2, 0.05, 0.08, lit, 0, H - 0.4, -D / 2 + 0.06);
    box(0.04, 1.2, 1.5, new THREE.MeshStandardMaterial({ color: '#cfe3f2', emissive: '#bcd6ea', emissiveIntensity: 1.1 }), -W / 2 + 0.03, 1.2, 0.4);
    for (let i = 0; i < 6; i++) box(0.05, 1.2, 0.02, std('#3a3d40'), -W / 2 + 0.06, 1.2, -0.3 + i * 0.28);
    const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.65), new THREE.MeshStandardMaterial({ map: canvasTex(128, 192, (x) => { x.fillStyle = '#f1ead8'; x.fillRect(0, 0, 128, 192); x.fillStyle = '#1f6f8f'; x.fillRect(0, 0, 128, 50); x.fillStyle = '#fff'; x.font = 'bold 18px sans-serif'; x.textAlign = 'center'; x.fillText('आरोग्य हॉस्पिटल', 64, 30, 120); x.fillStyle = '#3a3329'; x.font = '11px sans-serif'; for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 7; c2++) { const n = r * 7 + c2 + 1; if (n <= 31) x.fillText(String(n), 14 + c2 * 17, 76 + r * 24); } }) }));
    cal.position.set(1.15, 1.75, -D / 2 + 0.02); g.add(cal);
    box(0.34, 0.45, 0.34, std('#7a5a3a'), 0.75, 0, -D / 2 + 1.4);
    box(1.0, 2.1, 0.05, std('#b9c4bb'), 2.2, 0, D / 2 - 0.04);
    // light of its own: always there (turning one on would recompile every material), reaching only the room
    const lamp = new THREE.PointLight('#f2f6ff', 6, 8, 1.6);
    lamp.position.set(0, H - 0.5, -0.4);
    g.add(lamp);
    g.traverse((o) => { o.castShadow = false; });
    this.fade = document.createElement('div');
    this.fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .5s;z-index:5';
    document.body.append(this.fade);
  }

  get busy(): boolean { return this.t >= 0; }

  private P(x: number, y: number, z: number): THREE.Vector3 { return this.group.localToWorld(new THREE.Vector3(x, y, z)); }

  /** he is brought in: dark, the bed, dark, then `done` (he is put on his feet by it) */
  wake(who: { sitAt(x: number, y: number, z: number, ry: number, clip?: string): void }, cam: CutCam, done: () => void): void {
    this.who = who; this.cam = cam; this.done = done;
    this.t = 0; this.stage = 0;
    this.fade.style.opacity = '1';
    this.group.updateMatrixWorld(true);
  }

  update(dt: number): void {
    if (this.t < 0 || !this.who || !this.cam) return;
    this.t += dt;
    const next = (at: number, f: () => void) => { if (this.t >= at && this.stage === Math.round(at * 10)) return; if (this.t >= at && this.stage < Math.round(at * 10)) { this.stage = Math.round(at * 10); f(); } };
    next(0.6, () => {
      const p = this.P(0, BED_TOP - LIE + 0.09, -D / 2 + 1.02), head = this.P(0, 0, -D / 2).sub(this.P(0, 0, 0));
      this.who!.sitAt(p.x, p.y, p.z, Math.atan2(head.x, head.z), 'lie_sleep');
      this.cam!.to({ pos: this.P(1.5, 1.75, 1.9), look: this.P(0, BED_TOP + 0.15, -D / 2 + 1.1), fov: 46 }, 0, new THREE.Vector3(-0.05, 0, 0));
      this.fade.style.opacity = '0';
    });
    next(4.2, () => this.cam!.to({ pos: this.P(-1.25, 1.25, -D / 2 + 1.9), look: this.P(0, BED_TOP + 0.12, -D / 2 + 0.55), fov: 34 }, 0, new THREE.Vector3(0.03, 0, 0)));
    next(7.0, () => { this.fade.style.opacity = '1'; });
    next(7.6, () => {
      this.cam!.release(0);
      this.t = -1;
      const d = this.done; this.done = null;
      d?.();
      this.fade.style.opacity = '0';
    });
  }
}
