import * as THREE from 'three';

/*
 Things that fall. Anything given to `drop` (a crate, a pot, a body's stand-in, any Object3D) is let go at a point with
 a speed: it falls under gravity, turning, and where it comes down it matters: a blow to whatever and whoever is under it
 (`onImpact`: the people thrown down, a vehicle's roof pushed in, the player hurt: main.ts), a bounce, a roll, and it
 lies there. Walls stop it (it comes down along them, not through them); a floor above the ground catches it.
*/

const G = 9.8;

export interface FallWorld {
  floorAt(x: number, z: number, y: number): number;
  resolve(x: number, z: number, r: number, y: number): [number, number];
}

export interface Impact { x: number; y: number; z: number; r: number; speed: number; mass: number; vx: number; vz: number; first: boolean }

interface Body {
  o: THREE.Object3D; r: number; mass: number; v: THREE.Vector3; spin: THREE.Vector3; rest: number; hits: number; keep: number; air: boolean;
  /** what stands in the way on its way down (a person's head, a roof): looked for while it falls */
  done?: () => void;
}

export class Falling {
  readonly group = new THREE.Group();
  /** it has come down on something (the ground too): what is there takes it */
  onImpact: ((i: Impact) => void) | null = null;
  /** the height of whatever stands at (x, z) above the floor that it would meet first (a person's head, a car's roof): 0 none */
  topAt: ((x: number, z: number, y: number) => number) | null = null;
  private bodies: Body[] = [];

  constructor(private world: FallWorld) {
    this.group.userData.passable = true;
  }

  /**
   * Let `o` go at `at` with speed `v` (m/s). `r`: its radius; `mass` kg (how hard it lands); `keep`: seconds it lies
   * there afterwards before it is taken away (Infinity: stays; `done` is called when it has gone, or come to rest if it stays)
   */
  drop(o: THREE.Object3D, at: THREE.Vector3, v = new THREE.Vector3(), opts: { r?: number; mass?: number; keep?: number; done?: () => void } = {}): void {
    o.position.copy(at);
    if (!o.parent) this.group.add(o);
    this.bodies.push({
      o, r: opts.r ?? 0.3, mass: opts.mass ?? 20, v: v.clone(), keep: opts.keep ?? 25, rest: 0, hits: 0, air: true, done: opts.done,
      spin: new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5),
    });
  }

  get count(): number { return this.bodies.length; }

  update(dt: number): void {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i], p = b.o.position;
      if (!b.air) {
        if ((b.rest += dt) > b.keep) { if (b.o.parent === this.group) this.group.remove(b.o); b.done?.(); this.bodies.splice(i, 1); }
        continue;
      }
      // in steps short enough that it passes through nothing
      const steps = Math.max(1, Math.ceil((b.v.length() * dt) / Math.max(0.12, b.r * 0.6)));
      const h = dt / steps;
      for (let s = 0; s < steps && b.air; s++) {
        b.v.y -= G * h;
        const y0 = p.y;
        let nx = p.x + b.v.x * h, nz = p.z + b.v.z * h;
        const [rx, rz] = this.world.resolve(nx, nz, b.r, Math.max(0, p.y - b.r));
        if (rx !== nx || rz !== nz) { b.v.x *= -0.25; b.v.z *= -0.25; nx = rx; nz = rz; }     // a wall: off it, most of its way lost
        p.x = nx; p.z = nz;
        p.y += b.v.y * h;
        const floor = this.world.floorAt(p.x, p.z, Math.max(y0, p.y) - b.r + 0.4);
        const top = b.v.y < 0 ? this.topAt?.(p.x, p.z, floor) ?? 0 : 0;
        const low = floor + top + b.r;
        if (p.y <= low && b.v.y < 0) {
          const speed = -b.v.y;
          p.y = low;
          if (speed > 1.5) this.onImpact?.({ x: p.x, y: floor, z: p.z, r: b.r, speed, mass: b.mass, vx: b.v.x, vz: b.v.z, first: b.hits === 0 });
          b.hits++;
          if (top > 0) {
            // off what it hit, to one side of it, and on down
            const a = Math.random() * 6.283;
            b.v.set(b.v.x * 0.4 + Math.cos(a) * 1.6, speed * 0.18, b.v.z * 0.4 + Math.sin(a) * 1.6);
          } else if (speed > 2.2 && b.hits < 4) {
            b.v.set(b.v.x * 0.55, speed * 0.28, b.v.z * 0.55);
            b.spin.multiplyScalar(0.6);
          } else {
            b.air = false; b.rest = 0;
            b.v.set(0, 0, 0);
            if (b.keep === Infinity) { b.done?.(); this.bodies.splice(i, 1); }
          }
        }
      }
      if (b.air) { b.o.rotation.x += b.spin.x * dt; b.o.rotation.y += b.spin.y * dt; b.o.rotation.z += b.spin.z * dt; }
    }
  }
}
