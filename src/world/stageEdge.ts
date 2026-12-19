import * as THREE from 'three';

/*
 The edge of a stage's area: the player is kept inside it, on foot, swimming or driving. The area is the map's own
 bounds, a little in from them (past them there is nothing built), grown to take in anywhere the story sends him. Near
 it a wall of light shows: red-orange bars, fading out a few tens of metres from him, so it is seen only where he is
 about to meet it.
*/

const INSET = 6;             // m in from the map's bounds
const SHOW = 55;             // m from him within which the wall shows
const Y0 = -14, Y1 = 16;     // the wall's foot (under the river's bed) and top

export class StageEdge {
  readonly group = new THREE.Group();
  /** x0, z0, x1, z1 */
  readonly box: [number, number, number, number];
  private mat: THREE.ShaderMaterial;
  private mesh: THREE.Mesh | null = null;

  constructor(bounds: [number, number, number, number]) {
    this.box = [bounds[0] + INSET, bounds[1] + INSET, bounds[2] - INSET, bounds[3] - INSET];
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uAt: { value: new THREE.Vector3() }, uT: { value: 0 }, uShow: { value: SHOW } },
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        uniform vec3 uAt; uniform float uT; uniform float uShow; varying vec3 vW;
        void main() {
          float d = distance(vW.xz, uAt.xz);
          float near = 1.0 - smoothstep(uShow * 0.35, uShow, d);
          if (near <= 0.0) discard;
          // slanting bars, drifting up; fainter with height above him
          float along = vW.x + vW.z;
          float bars = smoothstep(0.42, 0.5, abs(fract((along + vW.y - uT * 0.6) / 2.4) - 0.5));
          float high = 1.0 - smoothstep(1.0, 9.0, vW.y - uAt.y);
          gl_FragColor = vec4(1.0, 0.33, 0.12, near * (0.10 + 0.34 * bars) * (0.25 + 0.75 * high));
        }`,
    });
    this.group.userData.passable = true;         // (a thing of light: nobody's wall but the player's, kept by clamp)
    this.rebuild();
  }

  private rebuild(): void {
    const [x0, z0, x1, z1] = this.box;
    const c: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const pos: number[] = [];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4];
      pos.push(ax, Y0, az, bx, Y0, bz, bx, Y1, bz, ax, Y0, az, bx, Y1, bz, ax, Y1, az);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = geo; }
    else { this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.group.add(this.mesh); }
  }

  /** the area grown to take in (x, z) and `m` metres round it (a place the story sends him is never outside it) */
  include(x: number, z: number, m = 60): void {
    const b = this.box;
    if (x - m >= b[0] && x + m <= b[2] && z - m >= b[1] && z + m <= b[3]) return;
    b[0] = Math.min(b[0], x - m); b[1] = Math.min(b[1], z - m); b[2] = Math.max(b[2], x + m); b[3] = Math.max(b[3], z + m);
    this.rebuild();
  }

  /** (x, z) kept inside: [x, z, whether it was outside, the way back in (x, z; unit)] */
  clamp(x: number, z: number): [number, number, boolean, number, number] {
    const b = this.box;
    const cx = Math.max(b[0], Math.min(b[2], x)), cz = Math.max(b[1], Math.min(b[3], z));
    const out = cx !== x || cz !== z;
    const nx = cx - x, nz = cz - z, n = Math.hypot(nx, nz) || 1;
    return [cx, cz, out, nx / n, nz / n];
  }

  /** every frame: where the player is (the wall shows near him) */
  update(dt: number, x: number, y: number, z: number): void {
    const b = this.box;
    this.mat.uniforms.uT.value += dt;
    (this.mat.uniforms.uAt.value as THREE.Vector3).set(x, y, z);
    // (not drawn at all while he is nowhere near it)
    this.group.visible = x - b[0] < SHOW || b[2] - x < SHOW || z - b[1] < SHOW || b[3] - z < SHOW;
  }
}
