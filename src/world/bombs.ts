import * as THREE from 'three';
import { playSfx } from '../game/story/sfx';

/*
 Country bombs (stage 3's chase): a ball of jute and twine with a fuse, thrown in an arc. Where it lands a red ring warns
 for FUSE s (the fuse sparking and fizzing), then it bursts (at once, if what `trips` it comes inside the ring): a ball of fire and a flash of light, grey-brown smoke
 rolling up, bits thrown out, and a black scorch on the road that fades over a while. `onBurst` says where (and the
 ring's radius): the story hurts whoever is inside it.
*/
export const FUSE = 1.2, RING = 0.91;
/** the road's top above the ground (city.ts's road surface stands 0.065 m up): what lies on it sits above that */
const TOP = 0.075;
/** how long the smoke hangs about after a burst (s) */
const LINGER = 3.2;
const SLOTS = 8, BITS = 26, PUFFS = 11, FLAMES = 9;

interface Bomb {
  ball: THREE.Mesh; ring: THREE.Mesh; sparks: THREE.Points; scorch: THREE.Mesh; dust: THREE.Mesh;
  fire: THREE.Sprite[]; fireOff: THREE.Vector3[]; smoke: THREE.Sprite[]; smokeOff: THREE.Vector3[]; bits: THREE.Points; bitV: Float32Array;
  from: THREE.Vector3; to: THREE.Vector3; flight: number;
  /** 'air' flying, 'fuse' on the road, 'burst', 'idle' */
  state: 'air' | 'fuse' | 'burst' | 'idle'; t: number; scorchT: number;
  /** what it lies on: the road's top, or a kerb's or footpath's under it */
  top: number;
}

export class Bombs {
  readonly group = new THREE.Group();
  onBurst: ((x: number, z: number, r: number) => void) | null = null;
  /** what sets a bomb off the moment it is inside its ring (the scooter): where it is now, or null (nothing does) */
  trips: (() => [number, number] | null) | null = null;
  /** the ground's height (the collision world's floor: footpaths, kerbs) */
  floor: ((x: number, z: number) => number) | null = null;
  private slots: Bomb[] = [];
  private next = 0;
  private light = new THREE.PointLight('#ffb060', 0, 28, 2);
  private lightT = 0;

  constructor() {
    const jute = new THREE.MeshStandardMaterial({ color: '#8a6a3e', roughness: 1 });
    const ballGeo = new THREE.IcosahedronGeometry(0.075, 1);
    const ringGeo = new THREE.RingGeometry(RING - 0.13, RING, 48).rotateX(-Math.PI / 2);
    const scorchTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(10,8,6,0.95)'); g.addColorStop(0.55, 'rgba(25,20,15,0.6)'); g.addColorStop(1, 'rgba(30,25,20,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const puffTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const sparkTex = puffTex;
    for (let i = 0; i < SLOTS; i++) {
      const ball = new THREE.Mesh(ballGeo, jute);
      ball.castShadow = true;
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, depthWrite: false }));
      ring.renderOrder = 4;
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12 * 3), 3));
      const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: sparkTex, color: '#ffd27a', size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sparks.frustumCulled = false;
      const fire = Array.from({ length: FLAMES }, () => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#ffc46b', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        sp.visible = false;
        return sp;
      });
      const dust = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9a8a74', transparent: true, depthWrite: false }));
      dust.visible = false;
      const scorch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false }));
      scorch.renderOrder = 2;
      const smoke = Array.from({ length: PUFFS }, () => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#3e3832', transparent: true, depthWrite: false }));
        sp.visible = false;
        return sp;
      });
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BITS * 3), 3));
      const bits = new THREE.Points(bg, new THREE.PointsMaterial({ color: '#2a2420', size: 0.07 }));
      bits.frustumCulled = false;
      for (const o of [ball, ring, sparks, scorch, bits]) o.visible = false;
      this.group.add(ball, ring, sparks, scorch, dust, bits, ...fire, ...smoke);
      const offs = (n: number) => Array.from({ length: n }, () => new THREE.Vector3());
      this.slots.push({ ball, ring, sparks, fire, fireOff: offs(FLAMES), scorch, dust, smoke, smokeOff: offs(PUFFS), bits, bitV: new Float32Array(BITS * 3), from: new THREE.Vector3(), to: new THREE.Vector3(), flight: 1, state: 'idle', t: 0, scorchT: 0, top: TOP });
    }
    this.group.add(this.light);
  }

  /** a bomb thrown from `from` to land at `to` (on the ground) after `flight` s */
  throw(from: THREE.Vector3, to: THREE.Vector3, flight = 0.9): void {
    const b = this.slots[this.next++ % SLOTS];
    b.from.copy(from); b.to.copy(to); b.flight = flight;
    // on the road (its surface a little up), or up on a kerb or footpath somewhere under the scorch's spread
    let hi = 0;
    if (this.floor) for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) hi = Math.max(hi, this.floor(to.x + dx, to.z + dz));
    b.to.y = 0;
    b.top = hi > 0.05 ? hi + 0.02 : TOP;
    b.state = 'air'; b.t = 0;
    b.ball.visible = true; b.sparks.visible = true;
    // (the ring is small: it shows, faint, where the bomb is coming down while it flies)
    b.ring.visible = true;
    b.ring.position.set(b.to.x, b.top + 0.03, b.to.z);
    b.ring.scale.setScalar(1);
    (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.3;
    b.bits.visible = false; b.dust.visible = false;
    for (const p of [...b.smoke, ...b.fire]) p.visible = false;
  }

  /** a burst at (x, z) now, nothing thrown (a vehicle going up): bigger by `size`; nobody told (no onBurst) */
  blast(x: number, z: number, size = 1.6): void {
    const b = this.slots[this.next++ % SLOTS];
    b.to.set(x, 0, z);
    b.top = TOP;
    this.burst(b, false);
    b.fireOff.forEach((o) => o.multiplyScalar(size));
    b.smokeOff.forEach((o) => o.multiplyScalar(size));
    b.scorch.scale.multiplyScalar(size);
  }

  /** the bombs on the road now, fizzing: where, and how long until each bursts */
  live(): { x: number; z: number; left: number }[] {
    return this.slots.filter((b) => b.state === 'fuse').map((b) => ({ x: b.to.x, z: b.to.z, left: FUSE - b.t }));
  }

  /** every bomb gone (a retry) */
  clear(): void {
    for (const b of this.slots) {
      b.state = 'idle'; b.scorchT = 0;
      for (const o of [b.ball, b.ring, b.sparks, b.scorch, b.dust, b.bits, ...b.smoke, ...b.fire]) o.visible = false;
    }
    this.light.intensity = 0;
  }

  update(dt: number): void {
    if (this.lightT > 0) { this.lightT -= dt; this.light.intensity = Math.max(0, this.lightT / 0.25) * 900; }
    for (const b of this.slots) {
      if (b.scorchT > 0) {
        b.scorchT -= dt;
        (b.scorch.material as THREE.MeshBasicMaterial).opacity = Math.min(1, b.scorchT / 6);
        if (b.scorchT <= 0) b.scorch.visible = false;
      }
      if (b.state === 'idle') continue;
      b.t += dt;
      if (b.state === 'air') {
        const k = Math.min(1, b.t / b.flight);
        b.ball.position.lerpVectors(b.from, b.to, k);
        b.ball.position.y = b.from.y + (b.top + 0.075 - b.from.y) * k + Math.sin(k * Math.PI) * 2.2;
        b.ball.rotation.x += dt * 9; b.ball.rotation.z += dt * 6;
        this.spark(b, dt);
        if (k >= 1) {
          b.state = 'fuse'; b.t = 0;
          b.ring.visible = true;
          b.ring.position.set(b.to.x, b.top + 0.03, b.to.z);
          void playSfx('fuse', 0.6, FUSE);
        }
      } else if (b.state === 'fuse') {
        // the ring pulses faster as it burns down
        const k = b.t / FUSE;
        (b.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.45 * Math.abs(Math.sin(b.t * (6 + k * 18)));
        b.ring.scale.setScalar(1 + 0.04 * Math.sin(b.t * 20));
        this.spark(b, dt);
        const tr = this.trips?.();
        if (b.t >= FUSE || (tr && Math.hypot(tr[0] - b.to.x, tr[1] - b.to.z) < RING)) this.burst(b);
      } else if (b.state === 'burst') {
        const k = b.t / LINGER;
        // the fire: puffs thrown out from the middle, white-yellow going to orange and dark red as they swell and go
        const f = Math.min(1, b.t / 0.5);
        b.fire.forEach((p, i) => {
          const o = b.fireOff[i], g = Math.sqrt(f);
          p.position.set(b.to.x + o.x * g, b.to.y + 0.5 + o.y * g, b.to.z + o.z * g);
          p.scale.setScalar((0.9 + (i % 3) * 0.35) * (0.6 + 1.6 * g));
          p.material.color.setHSL(0.13 - 0.1 * f, 1, 0.75 - 0.4 * f);
          p.material.opacity = Math.max(0, 1 - f * f);
          if (f >= 1) p.visible = false;
        });
        // a ring of dust out along the ground
        const dk = Math.min(1, b.t / 0.7);
        b.dust.scale.setScalar(0.8 + 4.5 * Math.sqrt(dk));
        (b.dust.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - dk);
        if (dk >= 1) b.dust.visible = false;
        // thick smoke rolling up and out, thinning as it goes
        b.smoke.forEach((p, i) => {
          const o = b.smokeOff[i], up = b.t * (1.1 + (i % 4) * 0.35);
          p.position.set(b.to.x + o.x * (0.5 + b.t * 0.6), b.to.y + 0.6 + o.y + up, b.to.z + o.z * (0.5 + b.t * 0.6));
          p.scale.setScalar((1.4 + (i % 3) * 0.5) * (1 + b.t * 0.9));
          p.material.opacity = Math.max(0, 0.85 * Math.min(1, b.t / 0.15) * (1 - k));
        });
        const pos = b.bits.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < BITS; i++) {
          b.bitV[i * 3 + 1] -= 9.8 * dt;
          let y = pos.getY(i) + b.bitV[i * 3 + 1] * dt;
          if (y < b.top) { y = b.top; b.bitV[i * 3] *= 0.5; b.bitV[i * 3 + 2] *= 0.5; b.bitV[i * 3 + 1] = 0; }
          pos.setXYZ(i, pos.getX(i) + b.bitV[i * 3] * dt, y, pos.getZ(i) + b.bitV[i * 3 + 2] * dt);
        }
        pos.needsUpdate = true;
        if (k >= 1) { b.state = 'idle'; for (const p of b.smoke) p.visible = false; b.bits.visible = false; }
      }
    }
  }

  /** the fuse's sparks, spitting off the ball */
  private spark(b: Bomb, dt: number): void {
    const pos = b.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    const at = b.state === 'air' ? b.ball.position : b.ball.position.set(b.to.x, b.top + 0.075, b.to.z);
    for (let i = 0; i < pos.count; i++) {
      if (Math.random() < dt * 14) pos.setXYZ(i, at.x + (Math.random() - 0.5) * 0.25, at.y + 0.05 + Math.random() * 0.2, at.z + (Math.random() - 0.5) * 0.25);
    }
    pos.needsUpdate = true;
  }

  private burst(b: Bomb, tell = true): void {
    b.state = 'burst'; b.t = 0;
    b.ball.visible = false; b.sparks.visible = false; b.ring.visible = false;
    b.fire.forEach((p, i) => { p.visible = true; b.fireOff[i].set((Math.random() - 0.5) * 2.4, Math.random() * 1.6, (Math.random() - 0.5) * 2.4); });
    b.smokeOff.forEach((o) => o.set((Math.random() - 0.5) * 2.2, Math.random() * 0.8, (Math.random() - 0.5) * 2.2));
    b.dust.visible = true;
    b.dust.position.set(b.to.x, b.top + 0.04, b.to.z);
    b.scorch.visible = true;
    b.scorch.position.set(b.to.x, b.top + 0.015, b.to.z);
    b.scorch.scale.setScalar((2.6 + Math.random() * 0.8) * RING / 2.6);
    b.scorch.rotation.y = Math.random() * Math.PI * 2;
    b.scorchT = 25;
    for (const p of b.smoke) p.visible = true;
    b.bits.visible = true;
    const pos = b.bits.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < BITS; i++) {
      const a = Math.random() * Math.PI * 2, out = 3 + Math.random() * 7;
      pos.setXYZ(i, b.to.x, b.to.y + 0.2, b.to.z);
      b.bitV[i * 3] = Math.cos(a) * out; b.bitV[i * 3 + 1] = 3 + Math.random() * 6; b.bitV[i * 3 + 2] = Math.sin(a) * out;
    }
    pos.needsUpdate = true;
    this.light.position.set(b.to.x, b.to.y + 1.5, b.to.z);
    this.lightT = 0.25;
    void playSfx('blast', 1);
    if (tell) this.onBurst?.(b.to.x, b.to.z, RING);
  }
}
