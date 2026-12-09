import * as THREE from 'three';
import { findBone } from './handProp';

/*
 The thana's bandage (stage 3): a wrap of white gauze round Srinivas's left forearm, just above the wrist, a little
 blood come through on its outside. Kept in the world (not in the rig, whose bones may be scaled) and put where the
 forearm is each frame, after the clip has posed him: from the elbow to the wrist, the last third of it.
*/
export class Bandage {
  readonly mesh: THREE.Group;
  private fore: THREE.Object3D | null;
  private hand: THREE.Object3D | null;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(root: THREE.Object3D) {
    this.fore = findBone(root, 'LeftForeArm');
    this.hand = findBone(root, 'LeftHand');
    const tex = (() => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 64;
      const x = c.getContext('2d')!;
      x.fillStyle = '#f1efe9'; x.fillRect(0, 0, 128, 64);
      // the gauze's turns, overlapping on the slant
      x.strokeStyle = 'rgba(150,145,135,0.45)'; x.lineWidth = 2;
      for (let i = -4; i < 14; i++) { x.beginPath(); x.moveTo(i * 12, 0); x.lineTo(i * 12 + 22, 64); x.stroke(); }
      // blood come through on one side
      const g = x.createRadialGradient(40, 34, 2, 40, 34, 18);
      g.addColorStop(0, 'rgba(140,20,18,0.85)'); g.addColorStop(0.6, 'rgba(160,40,30,0.45)'); g.addColorStop(1, 'rgba(160,40,30,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 64);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
    this.mesh = new THREE.Group();
    // a little fatter in the middle than at its ends (the turns piled up), open at both
    const pts = [0, 0.25, 0.5, 0.75, 1].map((k) => new THREE.Vector2(0.041 + Math.sin(k * Math.PI) * 0.006, (k - 0.5) * 0.095));
    const wrap = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), mat);
    wrap.castShadow = true;
    // a loose end tucked in, hanging a little
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.05), new THREE.MeshStandardMaterial({ color: '#efece5', roughness: 1, side: THREE.DoubleSide }));
    tail.position.set(0.043, -0.03, 0);
    tail.rotation.y = Math.PI / 2;
    this.mesh.add(wrap, tail);
  }

  /** onto the forearm as it is posed now (`parent`: what the mesh is in) */
  update(parent: THREE.Object3D): void {
    if (!this.fore || !this.hand) return;
    this.fore.getWorldPosition(this.a);
    this.hand.getWorldPosition(this.b);
    const len = this.a.distanceTo(this.b);
    if (len < 1e-4) return;
    const dir = this.b.clone().sub(this.a).divideScalar(len);
    const at = this.a.clone().addScaledVector(dir, len * 0.8);
    parent.updateMatrixWorld();
    this.mesh.position.copy(parent.worldToLocal(at));
    this.q.setFromUnitVectors(this.up, dir);
    this.mesh.quaternion.copy(parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.q));
  }
}
