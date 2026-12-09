import * as THREE from 'three';
import type { CollisionWorld } from '../player/collide';
import { pointInPoly, type MapData } from './types';

/*
 Srinivas's home (stage 3, mission 3; the user's map and Street View, 2026-12-09): on the south side of the lane that
 leaves BS Park Lane eastward just past the metro's viaduct (Palika Stadium Lane, near Ravi Jan Seva), facing north
 across the lane to the open ground. Two floors: the ground floor painted brick red, a black gate with gold scrolls on
 its left; the upper floor mint and sky blue, a red stair parapet slanting up across the front; before it, a low
 lilac-white wall with a red door in it and an electricity meter beside the door; saffron flags.
 The mission starts on BS Park Lane, north-west of the stadium (START), Srinivas on his scooter.
*/

/** where the mission starts (on BS Park Lane, heading south-east toward the stadium's gates) */
export const HOME_START: [number, number] = [242, -582];
/** the door in the front wall (world x, z), and the way the house faces (out to the lane: north, -z) */
export const HOME_DOOR: [number, number] = [422.5, -407.2];
/** the house's footprint (the map's buildings on it are taken away) */
export const HOME_RING: [number, number][] = [[416.5, -407.6], [427.5, -407.6], [427.5, -399], [416.5, -399]];

/** the map's buildings that stand on the house's ground: gone (stage 3's mission 3) */
export function clearHomeGround(map: MapData): void {
  map.buildings = map.buildings.filter((b) => {
    const pts = (b as { pts: [number, number][] }).pts;
    return !pts.some(([x, z]) => pointInPoly(x, z, HOME_RING)) && !HOME_RING.some(([x, z]) => pointInPoly(x, z, pts));
  });
}

const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** painted brick: courses showing through the paint, the paint worn and stained low down */
const brick = (base: string): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 32; r++) {
    x.fillStyle = 'rgba(40,10,5,0.22)'; x.fillRect(0, r * 8 + 7, 256, 1);
    for (let i = 0; i < 9; i++) x.fillRect(((i * 32 + (r % 2) * 16) % 256), r * 8, 1, 8);
    for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; x.fillRect(i * 32 + (r % 2) * 16, r * 8, 31, 7); }
  }
  const g = x.createLinearGradient(0, 180, 0, 256);
  g.addColorStop(0, 'rgba(60,40,30,0)'); g.addColorStop(1, 'rgba(60,40,30,0.35)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
});

/** plain plaster in a colour, blotched, a little dirt run down from the top */
const plaster = (base: string, seed = 1): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,40,40'},${rnd() * 0.07})`;
    x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 6 + rnd() * 30, 4 + rnd() * 18, rnd() * 3, 0, 7); x.fill();
  }
  for (let i = 0; i < 10; i++) { x.fillStyle = 'rgba(60,50,40,0.08)'; x.fillRect(rnd() * 256, 0, 2 + rnd() * 5, 40 + rnd() * 120); }
});

/** the black gate: two leaves of sheet iron, gold scrolls on each, an arched grille over them */
const gateTex = (): THREE.CanvasTexture => canvasTex(256, 256, (x) => {
  x.fillStyle = '#121212'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#c9a24a'; x.lineWidth = 5;
  for (const cx of [64, 192]) {
    for (const cy of [150, 205]) {
      x.beginPath(); x.arc(cx - 14, cy - 14, 14, Math.PI * 0.2, Math.PI * 1.6); x.stroke();
      x.beginPath(); x.arc(cx + 14, cy - 14, 14, Math.PI * 1.4, Math.PI * 0.8); x.stroke();
      x.beginPath(); x.moveTo(cx - 26, cy - 8); x.lineTo(cx, cy + 22); x.lineTo(cx + 26, cy - 8); x.stroke();
    }
    x.beginPath(); x.arc(cx, 70, 40, Math.PI, 0); x.stroke();
    for (let a = 0; a < 7; a++) { const t = Math.PI + (a / 6) * Math.PI; x.beginPath(); x.moveTo(cx, 70); x.lineTo(cx + Math.cos(t) * 40, 70 + Math.sin(t) * 40); x.stroke(); }
  }
  x.fillStyle = '#2a2a2a'; x.fillRect(126, 0, 4, 256);
});

/** the red door: sheet iron, a star pressed in it, a bolt */
const doorTex = (): THREE.CanvasTexture => canvasTex(128, 256, (x) => {
  x.fillStyle = '#8a1c1c'; x.fillRect(0, 0, 128, 256);
  x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3;
  x.beginPath();
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 6; const b = a + (2 * Math.PI) / 6; x.moveTo(64 + Math.cos(a) * 44, 120 + Math.sin(a) * 44); x.lineTo(64 + Math.cos(a + Math.PI / 6) * 16, 120 + Math.sin(a + Math.PI / 6) * 16); x.lineTo(64 + Math.cos(b) * 44, 120 + Math.sin(b) * 44); }
  x.stroke();
  x.strokeStyle = 'rgba(255,220,200,0.15)'; x.strokeRect(6, 6, 116, 244);
  x.fillStyle = '#3a3a3a'; x.fillRect(96, 118, 22, 6);
  for (const [px, py] of [[12, 12], [116, 12], [12, 244], [116, 244]]) { x.fillStyle = '#5a1010'; x.beginPath(); x.arc(px, py, 3, 0, 7); x.fill(); }
});

/** a saffron flag on a bamboo stick */
const flag = (h: number, lean: number): THREE.Group => {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, h, 5), new THREE.MeshStandardMaterial({ color: '#9b8458', roughness: 1 }));
  stick.position.y = h / 2;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42, 4, 2), new THREE.MeshStandardMaterial({ color: '#f08a24', roughness: 0.9, side: THREE.DoubleSide }));
  const pos = cloth.geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) + 0.275; pos.setZ(i, Math.sin(u * 7) * 0.05 * u); pos.setY(i, pos.getY(i) - u * 0.25); }
  cloth.geometry.computeVertexNormals();
  cloth.position.set(0.28, h - 0.25, 0);
  g.add(stick, cloth);
  g.rotation.z = lean;
  return g;
};

/**
 * The house, on its ground (HOME_RING), its walls in `world`. Its frame: x along the lane (east), z back from it
 * (south); the front wall's face at z 0.
 */
export function buildHome(world: CollisionWorld | null): THREE.Group {
  const g = new THREE.Group();
  const [x0, z0] = [HOME_RING[0][0], HOME_RING[0][1]];
  g.position.set(x0, 0, z0);
  const W = 11, D = 8.6;
  const mat = (map: THREE.Texture, rough = 0.95) => new THREE.MeshStandardMaterial({ map, roughness: rough });
  const red = mat(brick('#b23a2a')), lilac = mat(plaster('#dcd5e3', 3)), mint = mat(plaster('#a7dcc8', 5)), sky = mat(plaster('#5da9df', 7));
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number): THREE.Mesh => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x + w / 2, y + h / 2, z + d / 2);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
    return b;
  };
  // the house: set back 2.2 m behind the front wall (a little court), the ground floor red, the upper mint and blue
  const back = 2.2;
  box(W, 3.2, D - back, red, 0, 0, back);
  box(4.6, 3.0, D - back - 0.3, mint, 2.2, 3.2, back + 0.3);
  box(4.2, 3.0, D - back - 0.3, sky, 6.8, 3.2, back + 0.3);
  box(2.2, 2.6, D - back - 0.3, red, 0, 3.2, back + 0.3);
  // a slab between the floors and the roof's edge
  const slab = new THREE.MeshStandardMaterial({ color: '#cfc8bd', roughness: 1 });
  box(W + 0.2, 0.18, D - back + 0.3, slab, -0.1, 3.15, back - 0.3);
  box(W - 2, 0.15, D - back, slab, 2.2, 6.2, back + 0.3);
  // the upper floor's windows and door (blue and dark), the little bricked jali vents
  const dark = new THREE.MeshStandardMaterial({ color: '#1d2228', roughness: 0.6 });
  const blueDoor = new THREE.MeshStandardMaterial({ color: '#2c63b8', roughness: 0.7 });
  box(0.9, 1.0, 0.05, dark, 3.0, 5.0, back + 0.26);
  box(0.8, 1.9, 0.05, blueDoor, 4.6, 3.35, back + 0.26);
  box(0.8, 1.9, 0.05, dark, 7.2, 3.35, back + 0.26);
  box(0.9, 0.9, 0.05, dark, 8.7, 5.0, back + 0.26);
  // the stair: a red parapet slanting up across the front, from the court to the upper floor's door
  {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(4.6, 3.2), new THREE.Vector2(4.6, 4.1), new THREE.Vector2(0, 0.9)]);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false });
    const m = new THREE.Mesh(geo, red);
    m.position.set(2.4, 0, back - 1.05);
    m.castShadow = true;
    g.add(m);
    box(1.1, 3.2, 0.9, red, 6.9, 0, back - 0.95);            // the landing it climbs to
  }
  // the front wall: lilac-white, 1.9 m, the red door in it; the black gate to its left in a red wall; meter and flags
  const face = 0.0;
  box(1.6, 2.0, 0.25, red, 0, 0, face);
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.1), new THREE.MeshStandardMaterial({ map: gateTex(), roughness: 0.5, metalness: 0.5 }));
  gate.position.set(1.6 + 0.9, 1.05, face + 0.05);
  gate.rotation.y = Math.PI;
  g.add(gate);
  box(0.9, 2.0, 0.25, red, 3.4, 0, face);
  box(0.25, 2.05, back, lilac, 4.3, 0, face);               // the white wall's return, back to the house
  box(6.4, 1.95, 0.25, lilac, 4.3, 0, face);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.85), new THREE.MeshStandardMaterial({ map: doorTex(), roughness: 0.6, metalness: 0.3 }));
  const dx = HOME_DOOR[0] - x0;
  door.position.set(dx, 0.98, face - 0.01);
  door.rotation.y = Math.PI;
  g.add(door);
  box(0.36, 0.28, 0.1, new THREE.MeshStandardMaterial({ color: '#8f9890', roughness: 0.5 }), dx + 0.8, 1.55, face - 0.08);   // the meter
  box(1.3, 0.35, 0.8, slab, dx + 1.9, 0, face - 0.8);       // the step-seat outside, a sack on it
  box(W - 10.7, 1.95, 0.25, lilac, 10.7, 0, face);
  // saffron flags on the wall
  for (const [fx, h, l] of [[3.6, 2.6, -0.2], [5.4, 2.4, 0.25], [10.4, 2.9, -0.15]] as [number, number, number][]) {
    const f = flag(h, l);
    f.position.set(fx, fx > 10 ? 1.95 : 2.0, face + 0.1);
    f.rotation.y = Math.PI / 2;
    g.add(f);
  }
  // a peepal's trunk beside it (the lane's big tree), whitewashed at its foot on a round platform
  {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 5.5, 9), new THREE.MeshStandardMaterial({ color: '#6d5a48', roughness: 1 }));
    trunk.position.set(W + 0.9, 2.75, -0.4);
    trunk.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 1.2, 9), new THREE.MeshStandardMaterial({ color: '#ece9e2', roughness: 1 }));
    foot.position.set(W + 0.9, 0.6, -0.4);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.35, 0.45, 14), new THREE.MeshStandardMaterial({ color: '#bfb9c9', roughness: 1 }));
    plinth.position.set(W + 0.9, 0.22, -0.4);
    g.add(trunk, foot, plinth);
    const leaves = new THREE.MeshStandardMaterial({ color: '#4f6e32', roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + Math.random() * 0.9, 1), leaves);
      c.position.set(W + 0.9 + (Math.random() - 0.5) * 5, 6 + Math.random() * 2.2, -0.4 + (Math.random() - 0.5) * 5);
      c.castShadow = true;
      g.add(c);
    }
    world?.addPost(x0 + W + 0.9, z0 - 0.4, 1.3, 0.45, 0);
  }
  world?.addWall(HOME_RING, 6.4, false);
  void D;
  return g;
}
