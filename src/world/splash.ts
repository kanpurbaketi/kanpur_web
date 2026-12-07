import * as THREE from 'three';

/*
 Splashes on the river (stage 3): something hits the water (a bullet, the boy, Srinivas diving). Each is a burst of white
 drops thrown up and out that fall back (a few dozen points, their own little gravity) and a ring that spreads on the
 surface and fades. Pooled: one Points and one ring mesh per splash slot, reused.
*/
const SLOTS = 14, DROPS = 40;

interface Slot { pts: THREE.Points; vel: Float32Array; ring: THREE.Mesh; t: number; life: number; size: number; y: number }

export class Splashes {
  readonly group = new THREE.Group();
  private slots: Slot[] = [];
  private next = 0;

  constructor() {
    const dot = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(240,244,240,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })();
    const ringTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(64, 64, 30, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(235,240,235,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    for (let i = 0; i < SLOTS; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DROPS * 3), 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, size: 0.25, transparent: true, depthWrite: false, color: '#f2f4ef' }));
      pts.frustumCulled = false;
      pts.visible = false;
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false }));
      ring.visible = false;
      ring.renderOrder = 3;
      this.group.add(pts, ring);
      this.slots.push({ pts, vel: new Float32Array(DROPS * 3), ring, t: 0, life: 0, size: 1, y: 0 });
    }
  }

  /** a splash at (x, y, z): `size` 0.3 (a bullet) .. 2 (a man diving) */
  at(x: number, y: number, z: number, size = 1): void {
    const s = this.slots[this.next++ % SLOTS];
    s.t = 0; s.life = 0.9 + size * 0.5; s.size = size; s.y = y;
    const pos = s.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < DROPS; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.25 * size;
      pos.setXYZ(i, x + Math.cos(a) * r, y, z + Math.sin(a) * r);
      const out = (0.6 + Math.random() * 1.6) * Math.sqrt(size), up = (2 + Math.random() * 3.5) * Math.sqrt(size);
      s.vel[i * 3] = Math.cos(a) * out; s.vel[i * 3 + 1] = up; s.vel[i * 3 + 2] = Math.sin(a) * out;
    }
    pos.needsUpdate = true;
    (s.pts.material as THREE.PointsMaterial).size = 0.12 + 0.12 * size;
    (s.pts.material as THREE.PointsMaterial).opacity = 1;
    s.pts.visible = true;
    s.ring.position.set(x, y + 0.03, z);
    s.ring.scale.setScalar(0.3 * size);
    s.ring.visible = true;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.pts.visible) continue;
      s.t += dt;
      const pos = s.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < DROPS; i++) {
        s.vel[i * 3 + 1] -= 9.8 * dt;
        const y = pos.getY(i) + s.vel[i * 3 + 1] * dt;
        if (y < s.y) { s.vel[i * 3] = s.vel[i * 3 + 1] = s.vel[i * 3 + 2] = 0; pos.setY(i, s.y - 1); continue; }
        pos.setXYZ(i, pos.getX(i) + s.vel[i * 3] * dt, y, pos.getZ(i) + s.vel[i * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      const k = s.t / s.life;
      (s.pts.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - k * k);
      s.ring.scale.setScalar((0.3 + k * 2.2) * s.size);
      (s.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - k);
      if (k >= 1) { s.pts.visible = false; s.ring.visible = false; }
    }
  }
}
