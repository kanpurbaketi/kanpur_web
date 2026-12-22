import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import { playSfx } from '../game/story/sfx';
import { grimeMat } from './grime';
import { canvasTex } from './srinivasHome';
import { pointInPoly } from './types';
import { ATM_PLACE } from './aryaNagarRoad';

/*
 The ATM in Arya Nagar (stage 5): a cash-machine lobby on the north-east side of Sabzi Mandi Road, just past the
 concrete lane, where the user's map has the bank's ATM (aryaNagarRoad.ts: ATM_PLACE), in front of the houses there. A fictional bank ("Ganga
 Kinara Bank"). A glass front with a glass door in its middle; inside, two machines against the back wall, a CCTV dome
 over them, a tube light. Its panes break (`shatter`: a man thrown through one: the door's, or the big one on either side of it).
 Its own frame: u along the road (north-west +), d out from the road's middle (north-east), `at(u, d, y)` gives
 world coordinates. The room is u -3.2..3.2, d 7..13.4.
 Seen from inside (the story's camera stands behind the back wall): `cut(true)` takes the outer shell and the roof away;
 the room's own faces are one-sided, so they do not hide what is in it.
*/

type P2 = [number, number];
const C: P2 = ATM_PLACE.c, T: P2 = ATM_PLACE.t, N: P2 = ATM_PLACE.n;
const W = (u: number, d: number): P2 => [C[0] + T[0] * u + N[0] * d, C[1] + T[1] * u + N[1] * d];
/** the room: half its width, its front and back (d), its height; the door's half width and height */
const HW = 3.2, D0 = 7, D1 = 13.4, H = 3.0, DOOR_W = 0.62, DOOR_H = 2.15;
/** the machines: where along the back wall (u), how wide, tall and deep */
const MACH_U = [-2.2, 2.2], MACH = { w: 0.86, h: 1.78, d: 0.66 };

/** the plot (the booth and its paving): kept clear of the city's trees, poles, rubbish and weeds */
export const ATM_RING: P2[] = [W(-5, 4.3), W(5, 4.3), W(5, D1 + 0.6), W(-5, D1 + 0.6)];
export const atmGround = (x: number, z: number): boolean => pointInPoly(x, z, ATM_RING);

const tiles = (): THREE.CanvasTexture => {
  const t = canvasTex(256, 256, (x) => {
    x.fillStyle = '#d9d4c6'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      x.fillStyle = `rgba(${(i + j) % 2 ? '255,255,255' : '120,110,95'},${0.05 + Math.random() * 0.05})`;
      x.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
    }
    x.strokeStyle = 'rgba(70,62,50,0.55)'; x.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); }
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(60,50,40,${Math.random() * 0.12})`; x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 14, 2 + Math.random() * 8, Math.random() * 3, 0, 7); x.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
};

/** the inside walls: cream above, the bank's blue band at the dado, scuffed low down */
const wallTex = (): THREE.CanvasTexture => canvasTex(512, 256, (x) => {
  x.fillStyle = '#e9e6dc'; x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#1f4f8f'; x.fillRect(0, 150, 512, 22);
  x.fillStyle = '#e8a628'; x.fillRect(0, 172, 512, 5);
  x.fillStyle = '#d5d1c4'; x.fillRect(0, 177, 512, 79);
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,60,50,${Math.random() * 0.1})`; x.fillRect(Math.random() * 512, 185 + Math.random() * 70, 4 + Math.random() * 40, 1 + Math.random() * 3); }
  for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(90,80,60,0.05)'; x.fillRect(Math.random() * 512, 0, 2 + Math.random() * 4, 30 + Math.random() * 90); }
});

const signTex = (): THREE.CanvasTexture => canvasTex(1024, 160, (x) => {
  x.fillStyle = '#1f4f8f'; x.fillRect(0, 0, 1024, 160);
  x.fillStyle = '#e8a628'; x.fillRect(0, 146, 1024, 14);
  x.fillStyle = '#fff'; x.textBaseline = 'middle';
  x.font = 'bold 70px sans-serif'; x.textAlign = 'left'; x.fillText('गंगा किनारा बैंक', 34, 56);
  x.font = 'bold 30px sans-serif'; x.fillText('GANGA KINARA BANK', 38, 116);
  x.fillStyle = '#e8a628'; x.textAlign = 'right'; x.font = 'bold 104px sans-serif'; x.fillText('ATM', 992, 62);
  x.fillStyle = '#fff'; x.font = 'bold 28px sans-serif'; x.fillText('24 x 7', 990, 122);
});

/** a machine's screen: what it says (`n`: 0 welcome, 1 the PIN, 2 counting, 3 take your cash) */
const SCREENS: [string, string][] = [['स्वागत है', 'कार्ड डालें · INSERT CARD'], ['पिन डालें · ENTER PIN', '* * * *'], ['कृपया प्रतीक्षा करें', 'PLEASE WAIT …'], ['अपनी नकदी लें', 'TAKE YOUR CASH']];
const screenTex = (n: number): THREE.CanvasTexture => canvasTex(256, 192, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 192);
  g.addColorStop(0, '#1b5fb0'); g.addColorStop(1, '#0c2f66');
  x.fillStyle = g; x.fillRect(0, 0, 256, 192);
  x.fillStyle = '#e8a628'; x.fillRect(0, 0, 256, 26);
  x.fillStyle = '#10305f'; x.font = 'bold 16px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GANGA KINARA BANK', 128, 14);
  x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif'; x.fillText(SCREENS[n][0], 128, 84);
  x.font = 'bold 20px sans-serif'; x.fillText(SCREENS[n][1], 128, 132);
});

const noteTex = (): THREE.CanvasTexture => canvasTex(128, 64, (x) => {
  x.fillStyle = '#8f9a6a'; x.fillRect(0, 0, 128, 64);
  x.strokeStyle = '#55603a'; x.lineWidth = 3; x.strokeRect(4, 4, 120, 56);
  x.fillStyle = '#4d5733'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('500', 86, 34);
  x.beginPath(); x.arc(30, 32, 15, 0, 7); x.fillStyle = 'rgba(70,80,45,0.55)'; x.fill();
});

export class AtmBooth {
  readonly group = new THREE.Group();
  /** the outer walls and the roof: away while the story's camera looks in from behind (`cut`) */
  private shell = new THREE.Group();
  private door: THREE.Group;
  private pane: THREE.Mesh;
  /** the panes that are gone: -1 the glass left of the door (seen from the road), 0 the door's, 1 the glass right of it */
  private gone = new Set<number>();
  private sides: Record<number, THREE.Object3D[]> = { [-1]: [], 1: [] };
  private shards: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number; lie: boolean }[] = [];
  private glass: THREE.MeshStandardMaterial;
  private screens: THREE.MeshBasicMaterial[] = [];
  private screenMaps = [0, 1, 2, 3].map(screenTex);
  /** the notes in the first machine's slot (`cashOut`) */
  readonly cash: THREE.Mesh;
  private cashAt = new THREE.Vector3();

  /** world places: where he stands at the machine (the left one), in front of the door outside, the door's middle, the CCTV dome */
  readonly machine: THREE.Vector3;
  readonly front: THREE.Vector3;
  readonly doorAt: THREE.Vector3;
  readonly cctv: THREE.Vector3;
  /** where his scooter is left: on the paving, to one side of the door */
  readonly park: THREE.Vector3;
  /** the heading of somebody looking out through the door (to the road), and in at the machines */
  readonly out: number;
  readonly in: number;

  at(u: number, d: number, y = 0): THREE.Vector3 { const [x, z] = W(u, d); return new THREE.Vector3(x, y, z); }

  constructor(world: CollisionWorld | null) {
    const g = this.group;
    g.userData.passable = true;                     // (its walls go into the collision world here: autoSolid leaves it alone)
    g.position.set(C[0], 0, C[1]);
    g.rotation.y = Math.atan2(-T[1], T[0]);         // local +x along the road (u), local +z out from it (d)
    g.add(this.shell);
    this.machine = this.at(MACH_U[0], D1 - MACH.d - 0.55);
    this.front = this.at(0, D0 - 1.5);
    this.doorAt = this.at(0, D0);
    this.cctv = this.at(MACH_U[0] + 0.9, D1 - 0.35, H - 0.14);
    this.park = this.at(3.6, 5.4);
    this.out = Math.atan2(N[0], N[1]);              // (a person's facing f looks along (-sin f, -cos f): here -N)
    this.in = Math.atan2(-N[0], -N[1]);

    const cream = new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.92 });
    const outer = grimeMat({ color: '#d8d2c2', roughness: 1 }, { streak: 0.8, dirt: 0.7, crack: 0.3, grain: 0.8, bump: 1.2, edge: 0.6 });
    const metal = new THREE.MeshStandardMaterial({ color: '#8d9399', roughness: 0.45, metalness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.6, metalness: 0.3 });
    const mid = (D0 + D1) / 2, len = D1 - D0;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, to: THREE.Object3D = g, shadow = true): THREE.Mesh => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = shadow; b.receiveShadow = true;
      to.add(b);
      return b;
    };
    const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry: number, rx = 0): THREE.Mesh => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      p.position.set(x, y, z);
      p.rotation.set(rx, ry, 0, 'YXZ');
      p.receiveShadow = true;
      g.add(p);
      return p;
    };

    // ---- the paving before it, the floor
    const paving = grimeMat({ color: '#a9a498', roughness: 1 }, { dirt: 0.9, crack: 0.8, grain: 1, bump: 1.4 });
    const apron = box(HW * 2 + 2.4, 0.06, D0 - 4.4, 0, 0.0, (D0 + 4.4) / 2, paving, g, false);
    apron.position.y = -0.012;
    const floorMat = new THREE.MeshStandardMaterial({ map: tiles(), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    plane(HW * 2, len, floorMat, 0, 0.022, mid, 0, -Math.PI / 2);

    // ---- the room's own faces (one-sided, facing in): back, the two sides, the ceiling
    plane(HW * 2, H, cream, 0, H / 2, D1, Math.PI);
    plane(len, H, cream, -HW, H / 2, mid, Math.PI / 2);
    plane(len, H, cream, HW, H / 2, mid, -Math.PI / 2);
    plane(HW * 2, len, new THREE.MeshStandardMaterial({ color: '#f0eee8', roughness: 1 }), 0, H, mid, 0, Math.PI / 2);

    // ---- the shell: the walls' outsides, the roof slab
    const TH = 0.16;
    box(HW * 2 + TH * 2, H + 0.25, TH, 0, (H + 0.25) / 2, D1 + TH / 2 + 0.01, outer, this.shell);
    box(TH, H + 0.25, len + TH, -HW - TH / 2 - 0.01, (H + 0.25) / 2, mid + TH / 2, outer, this.shell);
    box(TH, H + 0.25, len + TH, HW + TH / 2 + 0.01, (H + 0.25) / 2, mid + TH / 2, outer, this.shell);
    box(HW * 2 + TH * 2 + 0.3, 0.2, len + 0.9, 0, H + 0.2, mid - 0.2, outer, this.shell);

    // ---- the front: the sign over it, the posts, the glass
    const sign = box(HW * 2 + TH * 2, 0.78, 0.2, 0, H - 0.2, D0 - 0.02, new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.6 }));
    sign.material = [dark, dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.6 })];
    const GH = H - 0.6;                              // the glass's top (under the sign)
    for (const x of [-HW, -DOOR_W - 0.04, DOOR_W + 0.04, HW]) box(0.08, GH, 0.1, x, GH / 2, D0, metal);
    box(HW * 2, 0.08, 0.1, 0, GH, D0, metal);
    box(DOOR_W * 2 + 0.16, 0.07, 0.1, 0, DOOR_H + 0.04, D0, metal);
    for (const s of [-1, 1]) box(HW - DOOR_W - 0.08, 0.12, 0.1, s * (HW + DOOR_W + 0.04) / 2, 0.06, D0, metal);
    this.glass = new THREE.MeshStandardMaterial({ color: '#bcd6dc', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
    const band = new THREE.MeshStandardMaterial({ color: '#f2f5f6', roughness: 0.9, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    for (const s of [-1, 1]) {
      const w = HW - DOOR_W - 0.12, x = s * (HW + DOOR_W + 0.04) / 2;
      const p = plane(w, GH - 0.14, this.glass, x, 0.12 + (GH - 0.14) / 2, D0, 0);
      p.renderOrder = 3;
      const bd = plane(w, 0.16, band, x, 1.05, D0 - 0.004, 0);
      bd.renderOrder = 4;
      this.sides[s].push(p, bd);
    }
    plane(DOOR_W * 2, GH - DOOR_H - 0.1, this.glass, 0, DOOR_H + 0.08 + (GH - DOOR_H - 0.1) / 2, D0, 0).renderOrder = 3;
    // the door: hung at its left post, a steel bar across it to push
    this.door = new THREE.Group();
    this.door.position.set(-DOOR_W, 0, D0);
    this.pane = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 2, DOOR_H), this.glass);
    this.pane.position.set(DOOR_W, DOOR_H / 2, 0);
    this.pane.renderOrder = 3;
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W * 2, 0.16), band);
    stripe.position.set(0, 1.05 - DOOR_H / 2, -0.004);
    stripe.renderOrder = 4;
    this.pane.add(stripe);
    this.door.add(this.pane);
    box(0.03, 0.5, 0.05, DOOR_W * 2 - 0.12, 1.05, -0.05, metal, this.door, false);
    for (const [x, h] of [[0.02, DOOR_H], [DOOR_W * 2 - 0.02, DOOR_H]] as const) box(0.04, h, 0.04, x, h / 2, 0, metal, this.door, false);
    box(DOOR_W * 2, 0.04, 0.04, DOOR_W, DOOR_H - 0.02, 0, metal, this.door, false);
    box(DOOR_W * 2, 0.06, 0.04, DOOR_W, 0.03, 0, metal, this.door, false);
    g.add(this.door);

    // ---- the machines, against the back wall
    const body = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.5, metalness: 0.35 });
    const blue = new THREE.MeshStandardMaterial({ color: '#1f4f8f', roughness: 0.55 });
    let cash: THREE.Mesh | null = null;
    MACH_U.forEach((u, i) => {
      const z = D1 - MACH.d / 2 - 0.02, f = D1 - MACH.d - 0.02;     // its middle, its front
      box(MACH.w, MACH.h, MACH.d, u, MACH.h / 2, z, body);
      box(MACH.w + 0.04, 0.34, MACH.d + 0.04, u, MACH.h + 0.17, z, blue);
      box(MACH.w - 0.1, 0.5, 0.05, u, 1.38, f - 0.01, dark, g, false).rotation.x = 0.2;
      const sm = new THREE.MeshBasicMaterial({ map: this.screenMaps[0] });
      this.screens.push(sm);
      const s = plane(0.6, 0.4, sm, u, 1.385, f - 0.042, Math.PI);
      s.rotation.x = -0.2;
      // the shelf: keypad, card slot, the cash slot under it
      box(MACH.w - 0.06, 0.05, 0.3, u, 1.02, f - 0.13, body, g, false).rotation.x = 0.16;
      const pad = box(0.2, 0.012, 0.16, u + 0.08, 1.06, f - 0.15, dark, g, false);
      pad.rotation.x = 0.16;
      for (let k = 0; k < 12; k++) {
        const key = box(0.036, 0.01, 0.026, u + 0.08 - 0.06 + (k % 3) * 0.06, 1.071 - (Math.floor(k / 3) - 1.5) * 0.006, f - 0.15 - (Math.floor(k / 3) - 1.5) * 0.036, new THREE.MeshStandardMaterial({ color: k === 11 ? '#3c9a4a' : k === 9 ? '#b33' : '#cfd3d6', roughness: 0.6 }), g, false);
        key.rotation.x = 0.16;
      }
      box(0.13, 0.012, 0.02, u - 0.24, 1.2, f - 0.012, new THREE.MeshStandardMaterial({ color: '#111', emissive: '#2d6', emissiveIntensity: 0.5 }), g, false);
      box(0.34, 0.035, 0.03, u, 0.84, f - 0.012, new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.4 }), g, false);
      if (i === 0) {
        cash = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.07), [0, 1, 2, 3, 4, 5].map((k) => new THREE.MeshStandardMaterial(k === 2 || k === 3 ? { map: noteTex(), roughness: 0.9 } : { color: '#8f9a6a', roughness: 0.9 })));
        cash.position.set(u, 0.842, f + 0.03);
        cash.rotation.y = Math.PI / 2;
        cash.visible = false;
        g.add(cash);
        this.cashAt.copy(cash.position);
      }
    });
    this.cash = cash!;

    // ---- the CCTV dome over the first machine, the tube light, a bin, the notices
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.15, metalness: 0.5 }));
    dome.position.set(MACH_U[0] + 0.9, H - 0.04, D1 - 0.35);
    g.add(dome);
    box(0.24, 0.04, 0.24, MACH_U[0] + 0.9, H - 0.02, D1 - 0.35, new THREE.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.7 }), g, false);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff2a1a' }));
    led.position.set(MACH_U[0] + 0.9, H - 0.1, D1 - 0.44);
    g.add(led);
    box(1.3, 0.05, 0.12, 0, H - 0.03, mid, new THREE.MeshBasicMaterial({ color: '#f6faff' }), g, false);
    const lamp = new THREE.PointLight('#eef4ff', 16, 10, 1.6);
    lamp.position.set(0, H - 0.3, mid);
    g.add(lamp);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.42, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#3a6a44', roughness: 0.8, side: THREE.DoubleSide }));
    bin.position.set(HW - 0.4, 0.23, D1 - 1.6);
    g.add(bin);
    const notice = (lines: string[], bg: string, fg: string, x: number, y: number, w: number, h: number): void => {
      const tx = canvasTex(256, Math.round(256 * h / w), (c) => {
        const hh = Math.round(256 * h / w);
        c.fillStyle = bg; c.fillRect(0, 0, 256, hh);
        c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 22px sans-serif';
        lines.forEach((l, i) => c.fillText(l, 128, hh * (i + 1) / (lines.length + 1)));
      });
      plane(w, h, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }), x, y, D1 - 0.012, Math.PI);
    };
    notice(['आप CCTV की', 'निगरानी में हैं'], '#f4e14a', '#222', 0, 2.05, 0.62, 0.34);
    notice(['अपना पिन किसी', 'को न बताएँ', 'हेल्पलाइन 1800-000-0000'], '#fff', '#1f4f8f', 0, 1.45, 0.62, 0.44);
    notice(['एक बार में', 'एक ही ग्राहक'], '#1f4f8f', '#fff', 0.02, 0.95, 0.5, 0.26);

    // ---- solid: the whole booth (he goes in by the story), the door's posts with it
    if (world) world.addWall([W(-HW - TH, D0 - 0.06), W(HW + TH, D0 - 0.06), W(HW + TH, D1 + TH), W(-HW - TH, D1 + TH)], H, true, H);
  }

  /** the shell and roof away (the camera behind the back wall), or back */
  cut(on: boolean): void { this.shell.visible = !on; }

  /** the door swung in by `k` (0 shut, 1 wide open) */
  swing(k: number): void { this.door.rotation.y = -k * 1.35; }

  /** the first machine's screen (0 welcome, 1 the PIN, 2 wait, 3 take your cash); the second stays at welcome */
  screen(n: number): void { this.screens[0].map = this.screenMaps[n]; this.screens[0].needsUpdate = true; }

  /** the notes out of the slot by `k` (0: not there; 1: all the way out) */
  cashOut(k: number): void {
    this.cash.visible = k > 0;
    this.cash.position.copy(this.cashAt);
    this.cash.position.z = this.cashAt.z - 0.085 * Math.min(1, k);
  }

  get doorBroken(): boolean { return this.gone.has(0); }
  isBroken(which: number): boolean { return this.gone.has(which); }

  /** a pane's glass gone (`which`: 0 the door's, -1 / 1 the big one on that side of it), its pieces flung out toward the
   road (`push`: how hard, m/s) */
  shatter(push = 5, which = 0): void {
    if (this.gone.has(which)) return;
    this.gone.add(which);
    const cx = which * (HW + DOOR_W + 0.04) / 2, hw = which ? (HW - DOOR_W - 0.12) / 2 : DOOR_W, top = which ? H - 0.6 : DOOR_H;
    if (which) for (const o of this.sides[which]) o.visible = false;
    else { this.pane.visible = false; this.door.rotation.y = 0; }
    void playSfx('glass', 1);
    const mat = this.glass.clone();
    mat.opacity = 0.42;
    for (let k = 0; k < (which ? 150 : 90); k++) {
      const s = 0.03 + Math.random() * 0.09;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, s, 0, -s * 0.8, -s * 0.5, 0, s * 0.7, -s * 0.6, s * 0.15], 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.position.set(cx + (Math.random() - 0.5) * hw * 2, 0.1 + Math.random() * (top - 0.15), D0 - 0.02);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.group.add(m);
      const near = 1 - Math.min(1, Math.hypot(m.position.x - cx, m.position.y - 1.1) / 1.3);     // (the middle goes hardest: where he went through)
      this.shards.push({
        m, t: 0, lie: false,
        v: new THREE.Vector3((Math.random() - 0.5) * 3.4, 0.4 + Math.random() * 2.4, -(0.6 + Math.random() * push * (0.35 + near * 0.65))),
        w: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
      });
    }
  }

  update(dt: number): void {
    for (const s of this.shards) {
      if (s.lie) continue;
      s.t += dt;
      s.v.y -= 9.8 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt;
      if (s.m.position.y < 0.03) {
        s.m.position.y = 0.03 + Math.random() * 0.01;
        s.m.rotation.set(Math.PI / 2, 0, Math.random() * 6);
        s.lie = true;
      }
    }
  }
}
