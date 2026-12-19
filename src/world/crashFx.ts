import * as THREE from 'three';

/*
 What flies off a vehicle when it is hit: chips of its paint, bits of glass, a spray of sparks. Small boxes, all in two
 draws (the bits lit by the world; the sparks their own light), thrown out from the point of the blow, falling, a bounce
 on the ground, lying a moment and gone.
*/

const BITS = 140, SPARKS = 70;
const G = 13;
const GLASS = new THREE.Color('#cfe3ea'), DARK = new THREE.Color('#2a2c2e');
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; spin: number; size: number; t: number; life: number; floor: number }

export class CrashFx {
  readonly group = new THREE.Group();
  private bits: THREE.InstancedMesh;
  private sparks: THREE.InstancedMesh;
  private b: Bit[] = [];
  private s: Bit[] = [];
  private nb = 0;
  private ns = 0;
  private live = false;

  constructor() {
    const box = new THREE.BoxGeometry(1, 0.35, 0.7);
    this.bits = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.2 }), BITS);
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), SPARKS);
    const blank = (): Bit => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, spin: 0, size: 0, t: 1, life: 0, floor: 0 });
    M.makeScale(0, 0, 0);
    for (const [mesh, list, n] of [[this.bits, this.b, BITS], [this.sparks, this.s, SPARKS]] as [THREE.InstancedMesh, Bit[], number][]) {
      for (let i = 0; i < n; i++) { list.push(blank()); mesh.setMatrixAt(i, M); mesh.setColorAt(i, GLASS); }
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
    }
    this.bits.castShadow = false;
    this.group.userData.passable = true;
  }

  /**
   * A blow at (x, y, z), the body pushed along (nx, nz): bits out the other way and to the sides. `hard`: m/s lost.
   * `paint`: the body's colour; `glass`: a lamp or a window went with it
   */
  burst(x: number, y: number, z: number, nx: number, nz: number, hard: number, paint: THREE.Color | null, glass: boolean, floor = 0): void {
    const k = Math.min(1, hard / 12);
    const n = Math.round(4 + k * 22) + (glass ? 10 : 0), ns = hard > 2.5 ? Math.round(6 + k * 16) : 0;
    const out = (list: Bit[], i: number, speed: number, up: number, size: number, life: number) => {
      const q = list[i], a = Math.atan2(-nz, -nx) + (Math.random() - 0.5) * 2.6, v = speed * (0.35 + Math.random() * 0.65);
      q.x = x + (Math.random() - 0.5) * 0.3; q.y = y + (Math.random() - 0.5) * 0.35; q.z = z + (Math.random() - 0.5) * 0.3;
      q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = up * (0.3 + Math.random() * 0.7);
      q.rx = Math.random() * 6; q.ry = Math.random() * 6; q.spin = (Math.random() - 0.5) * 22;
      q.size = size * (0.5 + Math.random()); q.t = 0; q.life = life * (0.7 + Math.random() * 0.6); q.floor = floor;
    };
    for (let j = 0; j < n; j++) {
      const i = this.nb++ % BITS, isGlass = glass ? j % 2 === 0 : j % 5 === 0;
      out(this.b, i, 2.2 + k * 4.5, 2 + k * 3.2, isGlass ? 0.035 : 0.06, 3.2);
      this.bits.setColorAt(i, isGlass ? GLASS : j % 4 === 1 || !paint ? DARK : C.copy(paint));
    }
    if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
    for (let j = 0; j < ns; j++) out(this.s, this.ns++ % SPARKS, 4 + k * 7, 1.5 + k * 3, 0.09, 0.45);
    this.live = true;
  }

  update(dt: number): void {
    if (!this.live) return;
    let any = false;
    for (const [mesh, list, bounce] of [[this.bits, this.b, true], [this.sparks, this.s, false]] as [THREE.InstancedMesh, Bit[], boolean][]) {
      for (let i = 0; i < list.length; i++) {
        const q = list[i];
        if (q.t >= q.life) continue;
        q.t += dt;
        if (q.t >= q.life) { M.makeScale(0, 0, 0); mesh.setMatrixAt(i, M); any = true; continue; }
        q.vy -= G * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const low = q.floor + q.size * 0.3;
        if (q.y < low) {
          q.y = low;
          if (bounce && q.vy < -1.2) { q.vy *= -0.3; q.vx *= 0.55; q.vz *= 0.55; q.spin *= 0.5; }
          else { q.vy = 0; q.vx *= Math.max(0, 1 - dt * 7); q.vz *= Math.max(0, 1 - dt * 7); q.spin *= Math.max(0, 1 - dt * 9); }
        }
        q.rx += q.spin * dt; q.ry += q.spin * 0.7 * dt;
        const fade = Math.min(1, (q.life - q.t) / 0.4);
        if (bounce) E.set(q.rx, q.ry, 0); else E.set(0, Math.atan2(-q.vz, q.vx), Math.atan2(q.vy, Math.hypot(q.vx, q.vz)));
        Q.setFromEuler(E);
        const sz = q.size * fade * (bounce ? 1 : 1 + Math.hypot(q.vx, q.vy, q.vz) * 0.12);
        mesh.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q, S.set(sz, bounce ? sz : q.size * fade, bounce ? sz : q.size * fade)));
        any = true;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.live = any;
  }
}
