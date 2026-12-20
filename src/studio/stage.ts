import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { gltfLoader } from '../world/gltf';
import { prepareClips } from '../world/actors';
import { isHips, pose, type Clip } from './clip';
import { isFinger, isMain, reach } from './edit';

/*
 The studio's view: the people of a scene (or the one whose animation is open) on a floor, a dot on every joint to
 click, and the handle that turns or moves what was clicked. It knows nothing of keys or saving: it shows a clip's pose
 at a time, and tells the page when a drag has ended and what the bones are now.
*/

export interface Source { scene: THREE.Object3D; clips: THREE.AnimationClip[] }
const sources = new Map<string, Promise<Source>>();
/** a body's file, loaded once: its model and the clips as the game plays them (before the studio's changes) */
export function source(file: string): Promise<Source> {
  let p = sources.get(file);
  if (!p) sources.set(file, (p = gltfLoader().loadAsync(file).then((g) => ({ scene: g.scene, clips: prepareClips(g.animations) }))));
  return p;
}

export class Figure {
  readonly root = new THREE.Group();
  readonly model: THREE.Object3D;
  readonly bones = new Map<string, THREE.Bone>();
  readonly hips: THREE.Bone;
  readonly hipH: number;
  readonly dots = new Map<string, THREE.Mesh>();
  clip: Clip | null = null;
  /** when its clip starts, s on the scene's clock; holds its last pose after the end, or goes round */
  start = 0; loop = false;
  /** bent forward at the waist (a low blow), rad over the two lower back bones */
  bend = 0;
  private rest = new Map<string, [THREE.Vector3, THREE.Quaternion]>();

  constructor(readonly id: string, readonly file: string, src: Source) {
    this.model = clone(src.scene);
    this.model.rotation.y = Math.PI;                 // (the files face +z, the game's people -z)
    this.root.add(this.model);
    this.model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) { o.frustumCulled = false; const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; m.roughness = 0.85; m.metalness = 0; }
      if ((o as THREE.Bone).isBone) { this.bones.set(o.name, o as THREE.Bone); this.rest.set(o.name, [o.position.clone(), o.quaternion.clone()]); }
    });
    this.hips = [...this.bones.values()].find((b) => isHips(b.name))!;
    this.hipH = this.hips.position.y;
  }
  bone(end: string): THREE.Bone | undefined { for (const [n, b] of this.bones) if (n.endsWith(end) && n.replace(/^mixamorig:?/, '') === end) return b; return undefined; }
  /** the pose of its clip at `t` on the scene's clock */
  show(t: number): void {
    for (const [n, b] of this.bones) { const r = this.rest.get(n)!; b.position.copy(r[0]); b.quaternion.copy(r[1]); }
    const c = this.clip;
    if (!c) return;
    const len = (c.frames - 1) / 30;
    let x = t - this.start;
    x = this.loop && len > 0 ? ((x % len) + len) % len : Math.max(0, Math.min(len, x));
    pose(c, x, this.bones, this.hipH / (c.hipH || 1));
    if (this.bend) for (const n of ['Spine', 'Spine1']) { const b = this.bone(n); if (b) b.rotateX(this.bend / 2); }
  }
}

export type Mode = 'rotate' | 'move';

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
  readonly orbit: OrbitControls;
  readonly figures: Figure[] = [];
  readonly set = new THREE.Group();
  private renderer: THREE.WebGLRenderer;
  private gizmo: TransformControls;
  private proxy = new THREE.Object3D();
  private dots = new THREE.Group();
  private picked: { fig: Figure; bone: string } | null = null;
  private mode: Mode = 'rotate';
  private dragFrom: { pose: Map<string, THREE.Quaternion>; hips: THREE.Vector3; end: THREE.Quaternion } | null = null;
  fingers = false;
  /** a joint (or nothing) was clicked */
  onPick: (fig: Figure | null, bone: string | null) => void = () => {};
  /** a drag of the handle has ended: the figure's bones are as they were left */
  onDrop: (fig: Figure, bones: string[], whole: boolean) => void = () => {};
  /** every frame, before drawing (s since the last) */
  onFrame: (dt: number) => void = () => {};
  /** true while the handle is held: the page must not put the clip's pose back on the figure */
  dragging = false;
  /** the figure itself is being moved over the floor (the scenes), not a bone */
  private placing: Figure | null = null;

  constructor(private host: HTMLElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.outputColorSpace = THREE.SRGBColorSpace;
    host.append(r.domElement);
    this.scene.background = new THREE.Color('#cfd6dc');
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a8378', 2.3));
    const sun = new THREE.DirectionalLight('#fff4e0', 1.6);
    sun.position.set(3, 6, 4);
    this.scene.add(sun, this.set, this.dots, this.proxy);
    this.ground(true);
    this.camera.position.set(2.2, 1.5, -3.4);
    this.orbit = new OrbitControls(this.camera, r.domElement);
    this.orbit.target.set(0, 0.95, 0);
    this.orbit.enableDamping = true;
    this.orbit.maxPolarAngle = Math.PI * 0.55;
    const g = (this.gizmo = new TransformControls(this.camera, r.domElement));
    g.setSpace('local'); g.setSize(0.75);
    this.scene.add(g.getHelper());
    g.addEventListener('dragging-changed', (e) => {
      this.orbit.enabled = !e.value;
      this.dragging = !!e.value;
      if (e.value) this.grab(); else this.drop();
    });
    g.addEventListener('objectChange', () => this.dragged());

    let from: [number, number] | null = null;
    r.domElement.addEventListener('pointerdown', (e) => { from = e.button === 0 ? [e.clientX, e.clientY] : null; });
    r.domElement.addEventListener('pointerup', (e) => {
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5 && !this.dragging) this.click(e.clientX, e.clientY);
      from = null;
    });
    new ResizeObserver(() => this.size()).observe(host);
    this.size();
    let last = performance.now();
    const loop = (now: number): void => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      this.onFrame(dt);
      this.orbit.update();
      this.placeDots();
      r.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private floor: THREE.Object3D | null = null;
  /** the plain floor with its squares (off when a scene brings its own place) */
  ground(on: boolean): void {
    if (!this.floor) {
      const f = new THREE.Group();
      const m = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.MeshStandardMaterial({ color: '#b9bfc4', roughness: 1 }));
      m.rotation.x = -Math.PI / 2; m.position.y = -0.002;
      const grid = new THREE.GridHelper(28, 28, '#7d868d', '#a3abb1');
      f.add(m, grid);
      this.scene.add((this.floor = f));
    }
    this.floor.visible = on;
  }
  private size(): void {
    const w = this.host.clientWidth || 800, h = this.host.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  clear(): void {
    this.pick(null, null);
    for (const f of this.figures) { this.scene.remove(f.root); for (const d of f.dots.values()) this.dots.remove(d); }
    this.figures.length = 0;
    this.set.clear();
    this.ground(true);
  }
  async add(id: string, file: string): Promise<Figure> {
    const f = new Figure(id, file, await source(file));
    this.figures.push(f);
    this.scene.add(f.root);
    const geo = new THREE.SphereGeometry(1, 12, 8);
    for (const [n] of f.bones) {
      if (!isMain(n) && !isFinger(n)) continue;
      const d = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.9 }));
      d.renderOrder = 10; d.userData = { fig: f, bone: n };
      f.dots.set(n, d); this.dots.add(d);
    }
    return f;
  }
  look(at: THREE.Vector3, from: THREE.Vector3): void { this.orbit.target.copy(at); this.camera.position.copy(from); this.orbit.update(); }

  private v = new THREE.Vector3();
  private placeDots(): void {
    for (const f of this.figures) {
      f.root.updateWorldMatrix(true, true);
      for (const [n, d] of f.dots) {
        const sel = this.picked?.fig === f && this.picked.bone === n, fin = isFinger(n);
        d.visible = !fin || this.fingers;
        f.bones.get(n)!.getWorldPosition(d.position);
        d.scale.setScalar(this.camera.position.distanceTo(d.position) * (fin ? 0.0035 : 0.0075) * (sel ? 1.5 : 1));
        (d.material as THREE.MeshBasicMaterial).color.set(sel ? '#ff7a1a' : isHips(n) ? '#ffd23a' : '#ffffff');
      }
    }
  }
  private click(cx: number, cy: number): void {
    const b = this.renderer.domElement.getBoundingClientRect();
    // the joint nearest the pointer on screen (the dots are small: a little way off still counts)
    let best: THREE.Mesh | null = null, bd = 0.045;
    for (const d of this.dots.children as THREE.Mesh[]) {
      if (!d.visible) continue;
      const p = this.v.copy(d.position).project(this.camera);
      if (p.z > 1) continue;
      const dist = Math.hypot(p.x - (((cx - b.left) / b.width) * 2 - 1), (p.y - (-((cy - b.top) / b.height) * 2 + 1)) * (b.height / b.width));
      if (dist < bd) { bd = dist; best = d; }
    }
    if (best) this.pick(best.userData.fig as Figure, best.userData.bone as string);
    else this.pick(null, null);
    this.onPick(this.picked?.fig ?? null, this.picked?.bone ?? null);
  }

  /** what the handle is on */
  pick(fig: Figure | null, bone: string | null): void {
    this.picked = fig && bone ? { fig, bone } : null;
    this.placing = null;
    this.attach();
  }
  /** the handle on the figure itself: moved over the floor and turned (the scenes) */
  place(fig: Figure | null): void {
    this.picked = null; this.placing = fig;
    if (!fig) { this.gizmo.detach(); return; }
    this.gizmo.setSpace('world');
    this.gizmo.setMode(this.mode === 'rotate' ? 'rotate' : 'translate');
    this.gizmo.showX = this.mode !== 'rotate'; this.gizmo.showZ = this.mode !== 'rotate'; this.gizmo.showY = this.mode === 'rotate';
    this.gizmo.attach(fig.root);
  }
  get placed(): Figure | null { return this.placing; }
  setMode(m: Mode): void { this.mode = m; if (this.placing) this.place(this.placing); else this.attach(); }
  /** which joints can be moved to a place (the others only turn) */
  static movable(bone: string): boolean { return /(Hips|Hand|Foot)$/.test(bone); }
  private attach(): void {
    const p = this.picked;
    this.gizmo.showX = this.gizmo.showY = this.gizmo.showZ = true;
    if (!p) { this.gizmo.detach(); return; }
    const b = p.fig.bones.get(p.bone)!;
    if (this.mode === 'move' && Stage.movable(p.bone)) {
      b.getWorldPosition(this.proxy.position); this.proxy.quaternion.identity();
      this.gizmo.setSpace('world'); this.gizmo.setMode('translate'); this.gizmo.attach(this.proxy);
    } else { this.gizmo.setSpace('local'); this.gizmo.setMode('rotate'); this.gizmo.attach(b); }
  }
  /** after the page has put a pose on the figures: the move handle goes back on its joint */
  settle(): void {
    const p = this.picked;
    if (p && !this.dragging && this.gizmo.object === this.proxy) { p.fig.root.updateWorldMatrix(true, true); p.fig.bones.get(p.bone)!.getWorldPosition(this.proxy.position); }
  }

  private chain(fig: Figure, bone: string): [THREE.Bone, THREE.Bone, THREE.Bone] | null {
    const side = /Left/.test(bone) ? 'Left' : 'Right', arm = /Hand$/.test(bone);
    const a = fig.bone(side + (arm ? 'Arm' : 'UpLeg')), b = fig.bone(side + (arm ? 'ForeArm' : 'Leg')), c = fig.bone(side + (arm ? 'Hand' : 'Foot'));
    return a && b && c ? [a, b, c] : null;
  }
  private grab(): void {
    const p = this.picked;
    if (!p) return;
    const pose = new Map<string, THREE.Quaternion>();
    for (const [n, b] of p.fig.bones) pose.set(n, b.quaternion.clone());
    this.dragFrom = { pose, hips: p.fig.hips.position.clone(), end: p.fig.bones.get(p.bone)!.getWorldQuaternion(new THREE.Quaternion()) };
  }
  private dragged(): void {
    const p = this.picked, from = this.dragFrom;
    if (!p || !from || this.gizmo.object !== this.proxy) return;
    if (isHips(p.bone)) {
      // the hips to the handle: its place in the hips' parent
      p.fig.hips.position.copy(p.fig.hips.parent!.worldToLocal(this.v.copy(this.proxy.position)));
      return;
    }
    const ch = this.chain(p.fig, p.bone);
    if (!ch) return;
    for (const b of ch) b.quaternion.copy(from.pose.get(b.name)!);
    reach(ch[0], ch[1], ch[2], this.proxy.position, from.end);
  }
  private drop(): void {
    if (this.placing) { this.onDrop(this.placing, [], true); return; }
    const p = this.picked;
    if (!p) return;
    const ch = this.gizmo.object === this.proxy && !isHips(p.bone) ? this.chain(p.fig, p.bone) : null;
    this.onDrop(p.fig, ch ? ch.map((b) => b.name) : [p.bone], false);
    this.dragFrom = null;
  }
  /** the canvas was put in another element (the page rebuilt its panels) */
  rehost(host: HTMLElement): void { this.host = host; new ResizeObserver(() => this.size()).observe(host); this.size(); }
  /** a picture of the view (the tests) */
  shot(): string { return this.renderer.domElement.toDataURL('image/png'); }
}
