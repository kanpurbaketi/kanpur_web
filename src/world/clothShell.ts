import * as THREE from 'three';

/*
 Cloth put on a rigged body as a shell of its own skin (the user's notes, 2026-12-21): the chosen part of the body's mesh,
 pushed out along its normals, in the cloth's material, on the same bones, so it moves as the body does.
   kurtaOn   Srinivas's kurta for the market (stage 5): the trunk from the neck to the middle of the thighs, loose at the
             hem, and the arms to above the wrists
   maskOn    a cloth tied over the mouth and nose (stage 5's two men): a band right round the head, from under the chin
             to the bridge of the nose
   bouncerOn his clothes for the pub's door (stage 5, part 3): a black shirt with full sleeves, black trousers to the
             ankles, black shoes
*/

/** `pick`: how far out (in the mesh's own units) a vertex of the shell stands, or < 0 if it is not of it */
function shell(mesh: THREE.SkinnedMesh, pick: (p: THREE.Vector3, bone: string, n: THREE.Vector3) => number, mat: THREE.Material, smooth = 0): THREE.SkinnedMesh | null {
  const g = mesh.geometry, pos = g.getAttribute('position'), nor = g.getAttribute('normal'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), uv = g.getAttribute('uv');
  if (!pos || !nor || !si || !sw || !g.index) return null;
  const names = mesh.skeleton.bones.map((b) => b.name.replace(/[^A-Za-z0-9_]/g, '').replace(/^mixamorig\d*/, ''));
  const n = pos.count, out = new Float32Array(n), p = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (sw.getComponent(i, c) > sw.getComponent(i, k)) k = c;
    out[i] = pick(p.fromBufferAttribute(pos, i), names[si.getComponent(i, k)] ?? '', nn.fromBufferAttribute(nor, i));
  }
  // the kept vertices that share a place (split along the unwrapping's seams) as one: one normal, one way out, no cracks
  const idOf = new Int32Array(n).fill(-1), ids = new Map<string, number>();
  const p0: THREE.Vector3[] = [], nb: THREE.Vector3[] = [], off: number[] = [];
  for (let i = 0; i < n; i++) {
    if (out[i] < 0) continue;
    p.fromBufferAttribute(pos, i); nn.fromBufferAttribute(nor, i);
    const key = `${Math.round(p.x * 5000)},${Math.round(p.y * 5000)},${Math.round(p.z * 5000)}`;
    let id = ids.get(key);
    if (id === undefined) { id = p0.length; ids.set(key, id); p0.push(p.clone()); nb.push(new THREE.Vector3()); off.push(out[i]); }
    nb[id].add(nn); off[id] = Math.max(off[id], out[i]);
    idOf[i] = id;
  }
  for (const v of nb) v.normalize();
  const idx = g.index;
  const tris: number[] = [];
  const near: Set<number>[] = p0.map(() => new Set<number>());
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (out[a] < 0 || out[b] < 0 || out[c] < 0) continue;
    tris.push(a, b, c);
    const A = idOf[a], B = idOf[b], C = idOf[c];
    near[A].add(B).add(C); near[B].add(A).add(C); near[C].add(A).add(B);
  }
  // out along the normals, then smoothed (cloth does not show the muscle under it), then out again wherever the
  // smoothing brought it nearer the skin than it may be
  let q = p0.map((v, i) => v.clone().addScaledVector(nb[i], off[i]));
  for (let it = 0; it < smooth; it++) {
    q = q.map((v, i) => {
      if (!near[i].size) return v;
      const m = new THREE.Vector3();
      for (const j of near[i]) m.add(q[j]);
      return m.multiplyScalar(1 / near[i].size).lerp(v, 0.45);
    });
    q.forEach((v, i) => { const dd = v.clone().sub(p0[i]).dot(nb[i]); if (dd < off[i]) v.addScaledVector(nb[i], off[i] - dd); });
  }
  // its own normals, from the smoothed shape
  const qn = p0.map(() => new THREE.Vector3());
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let t = 0; t < tris.length; t += 3) {
    const A = idOf[tris[t]], B = idOf[tris[t + 1]], C = idOf[tris[t + 2]];
    e1.copy(q[B]).sub(q[A]); e2.copy(q[C]).sub(q[A]); e1.cross(e2);
    qn[A].add(e1); qn[B].add(e1); qn[C].add(e1);
  }
  qn.forEach((v, i) => { if (v.lengthSq() > 0) v.normalize(); else v.copy(nb[i]); });
  const map = new Int32Array(n).fill(-1);
  const P: number[] = [], N: number[] = [], U: number[] = [], SI: number[] = [], SW: number[] = [], I: number[] = [];
  const use = (i: number): number => {
    if (map[i] >= 0) return map[i];
    const v = q[idOf[i]], w = qn[idOf[i]];
    P.push(v.x, v.y, v.z);
    N.push(w.x, w.y, w.z);
    if (uv) U.push(uv.getX(i), uv.getY(i));
    for (let c = 0; c < 4; c++) { SI.push(si.getComponent(i, c)); SW.push(sw.getComponent(i, c)); }
    return (map[i] = P.length / 3 - 1);
  };
  for (const i of tris) I.push(use(i));
  if (!I.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  geo.setIndex(I);
  const m = new THREE.SkinnedMesh(geo, mat);
  m.bind(mesh.skeleton, mesh.bindMatrix);
  m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale);
  m.frustumCulled = false;
  m.castShadow = mesh.castShadow;
  m.name = 'cloth';
  mesh.parent?.add(m);
  return m;
}

/** the body's biggest skinned mesh (the full body, not a light one) */
function bodyOf(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let best: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && m.name !== 'cloth' && (!best || m.geometry.getAttribute('position').count > best.geometry.getAttribute('position').count)) best = m;
  });
  return best;
}

/** a weave so fine it needs no seams: the same on any unwrapping */
function weave(base: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = base; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(0,0,0,${0.03 + (i % 4) * 0.012})`; x.fillRect(i, 0, 1, 64); x.fillStyle = `rgba(255,255,255,${0.03 + (i % 6) * 0.008})`; x.fillRect(0, i, 64, 1); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60, 60);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** a kurta on him: off-white cotton, long sleeves, down to the middle of his thighs */
export function kurtaOn(root: THREE.Object3D, color = '#cdc4aa'): THREE.SkinnedMesh | null {
  const body = bodyOf(root);
  if (!body) return null;
  body.geometry.computeBoundingBox();
  const H = body.geometry.boundingBox!.max.y - body.geometry.boundingBox!.min.y, y0 = body.geometry.boundingBox!.min.y;
  const u = H / 1.72;                                    // (the measures below are his, at 1.72 m)
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: weave(color), roughness: 1, metalness: 0, side: THREE.DoubleSide });
  return shell(body, (p, bone) => {
    const y = (p.y - y0) / u, ax = Math.abs(p.x) / u;
    if (/Head|Neck|Hand|Foot|Toe/.test(bone)) return -1;
    if (/ForeArm|Arm/.test(bone) && ax > 0.2) return ax < 0.63 ? 0.017 * u : -1;         // the sleeves, to above the wrists
    if (/^(Left|Right)Leg/.test(bone)) return -1;
    if (y < 0.6 || y > 1.47) return -1;
    // loose below the waist: more so toward the hem
    const loose = THREE.MathUtils.smoothstep(1.02 - y, 0, 0.4);
    return (0.022 + 0.03 * loose) * u;
  }, mat, 10);
}

/** the bouncer's black: shirt (the trunk to the hips, the arms to the wrists), trousers (the hips to the ankles), shoes.
 Returns the three as one group (show or hide it whole), or null before the body has loaded */
export function bouncerOn(root: THREE.Object3D): THREE.Group | null {
  const body = bodyOf(root);
  if (!body) return null;
  body.geometry.computeBoundingBox();
  const H = body.geometry.boundingBox!.max.y - body.geometry.boundingBox!.min.y, y0 = body.geometry.boundingBox!.min.y;
  const u = H / 1.72;
  const cloth = (c: string, rough: number) => new THREE.MeshStandardMaterial({ color: '#ffffff', map: weave(c), roughness: rough, metalness: 0, side: THREE.DoubleSide });
  const shirt = shell(body, (p, bone) => {
    const y = (p.y - y0) / u, ax = Math.abs(p.x) / u;
    if (/Head|Neck|Hand|Foot|Toe/.test(bone)) return -1;
    if (/ForeArm|Arm/.test(bone) && ax > 0.2) return ax < 0.7 ? 0.024 * u : -1;             // full sleeves, to the wrists
    if (/Leg/.test(bone)) return -1;
    if (y < 0.96 || y > 1.46) return -1;
    return (0.034 + 0.012 * THREE.MathUtils.smoothstep(1.2 - y, 0, 0.2)) * u;            // (loose, blousing over the belt)
  }, cloth('#24262b', 0.92), 16);
  const trousers = shell(body, (p, bone) => {
    const y = (p.y - y0) / u;
    if (!/Hips|Spine$|UpLeg|^(Left|Right)Leg/.test(bone)) return -1;
    if (y < 0.075 || y > 1.0) return -1;
    return (0.022 + 0.012 * THREE.MathUtils.smoothstep(y, 0.75, 0.95)) * u;                 // (fuller over the hips)
  }, cloth('#1e1f23', 0.92), 10);
  const shoes = shell(body, (p, bone) => {
    if (!/Foot|Toe/.test(bone)) return -1;
    const y = (p.y - y0) / u;
    return y < 0.12 ? 0.012 * u : -1;
  }, new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.35, metalness: 0.1 }), 2);
  const g = new THREE.Group();
  g.name = 'bouncer';
  for (const m of [shirt, trousers, shoes]) if (m) g.add(m);
  body.parent?.add(g);
  return g;
}

/** a cloth tied over the mouth and nose */
export function maskOn(root: THREE.Object3D, color = '#2b2f36'): THREE.SkinnedMesh | null {
  const body = bodyOf(root);
  if (!body) return null;
  // the head's own vertices: from where it leaves the neck to its crown
  const g = body.geometry, pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  const names = body.skeleton.bones.map((b) => b.name);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (sw.getComponent(i, c) > sw.getComponent(i, k)) k = c;
    if (!/Head$/.test(names[si.getComponent(i, k)] ?? '')) continue;
    const y = pos.getY(i);
    if (y < lo) lo = y;
    if (y > hi) hi = y;
  }
  if (!(hi > lo)) return null;
  const h = hi - lo;
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: weave(color), roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  return shell(body, (p, bone) => {
    if (!/Head$|Neck$/.test(bone)) return -1;
    const k = (p.y - lo) / h;
    return k > MASK[0] && k < MASK[1] ? h * 0.028 : -1;
  }, mat, 4);
}
/** the band of the head the mask covers, as shares of its height (under the chin .. the bridge of the nose) */
const MASK: [number, number] = [0.02, 0.5];

/** a banyan on him (stage 6: the minister in his dark room): painted onto his own skin, not laid over it as the others
 are, since a vest over a coat tears where his arms go up along the sofa. Every triangle of his trunk is painted white in
 a copy of his texture (two straps over the shoulders, a low neck), and his arms, shoulders and upper chest the colour
 of his skin. Returns false before the body has loaded */
export function banyanOn(root: THREE.Object3D, skin = '#a06a44'): boolean {
  const body = bodyOf(root);
  if (!body) return false;
  const g = body.geometry, pos = g.getAttribute('position'), uv = g.getAttribute('uv'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  const old = (Array.isArray(body.material) ? body.material[0] : body.material) as THREE.MeshStandardMaterial;
  const img = old.map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!pos || !uv || !si || !sw || !g.index || !img) return false;
  g.computeBoundingBox();
  const H = g.boundingBox!.max.y - g.boundingBox!.min.y, y0 = g.boundingBox!.min.y, u = H / 1.72;
  const names = body.skeleton.bones.map((b) => b.name.replace(/[^A-Za-z0-9_]/g, '').replace(/^mixamorig\d*/, ''));
  // 0 left as it is, 1 skin, 2 vest
  const kind = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    let k = 0;
    for (let c = 1; c < 4; c++) if (sw.getComponent(i, c) > sw.getComponent(i, k)) k = c;
    const bone = names[si.getComponent(i, k)] ?? '', y = (pos.getY(i) - y0) / u, ax = Math.abs(pos.getX(i)) / u;
    if (/Neck/.test(bone)) { kind[i] = y < 1.36 ? 2 : y < 1.5 ? 1 : 0; continue; }   // (the collar he has on, and the ends of his scarf down his chest)
    if (/Head|Hand|Foot|Toe|Leg|Hips/.test(bone)) continue;
    if (/ForeArm/.test(bone) || (/Arm/.test(bone) && ax > 0.2)) { kind[i] = ax < 0.7 ? 1 : 0; continue; }
    if (y < 0.9) continue;
    const strap = ax > 0.075 && ax < 0.15;
    kind[i] = y < 1.3 + (strap ? 0.2 : 0) && (ax < 0.2 || y < 1.22) ? 2 : 1;
  }
  const W = img.width, Hh = img.height, c = document.createElement('canvas');
  c.width = W; c.height = Hh;
  const x = c.getContext('2d')!;
  x.drawImage(img, 0, 0);
  x.lineJoin = 'round';
  x.lineWidth = Math.max(2, W / 400);
  const idx = g.index;
  for (const pass of [1, 2]) {
    x.fillStyle = x.strokeStyle = pass === 1 ? skin : '#e9e5da';
    x.beginPath();
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t), b = idx.getX(t + 1), d = idx.getX(t + 2);
      const ka = kind[a], kb = kind[b], kd = kind[d];
      if (!ka || !kb || !kd) continue;
      if ((pass === 2) !== (ka === 2 && kb === 2 && kd === 2)) continue;
      x.moveTo(uv.getX(a) * W, uv.getY(a) * Hh); x.lineTo(uv.getX(b) * W, uv.getY(b) * Hh); x.lineTo(uv.getX(d) * W, uv.getY(d) * Hh); x.closePath();
    }
    x.fill(); x.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.flipY = old.map!.flipY; map.colorSpace = old.map!.colorSpace; map.wrapS = old.map!.wrapS; map.wrapT = old.map!.wrapT;
  const mat = old.clone();
  mat.map = map; mat.normalMap = null; mat.roughness = 0.9; mat.metalness = 0;
  body.material = mat;
  return true;
}

/** a caterer's whites (stage 6: the man with the cake, then Lallan in his clothes): a white coat buttoned to the neck,
 long sleeves, down over the hips; black trousers */
export function catererOn(root: THREE.Object3D): THREE.Group | null {
  const body = bodyOf(root);
  if (!body) return null;
  body.geometry.computeBoundingBox();
  const H = body.geometry.boundingBox!.max.y - body.geometry.boundingBox!.min.y, y0 = body.geometry.boundingBox!.min.y;
  const u = H / 1.72;
  const cloth = (c: string) => new THREE.MeshStandardMaterial({ color: '#ffffff', map: weave(c), roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  const coat = shell(body, (p, bone) => {
    const y = (p.y - y0) / u, ax = Math.abs(p.x) / u;
    if (/Head|Neck|Hand|Foot|Toe/.test(bone)) return -1;
    if (/ForeArm|Arm/.test(bone) && ax > 0.2) return ax < 0.68 ? 0.022 * u : -1;
    if (/^(Left|Right)Leg/.test(bone)) return -1;
    if (y < 0.8 || y > 1.47) return -1;
    return (0.03 + 0.012 * THREE.MathUtils.smoothstep(1.1 - y, 0, 0.3)) * u;
  }, cloth('#f1efe8'), 14);
  const trousers = shell(body, (p, bone) => {
    const y = (p.y - y0) / u;
    if (!/Hips|Spine$|UpLeg|^(Left|Right)Leg/.test(bone)) return -1;
    if (y < 0.075 || y > 1.0) return -1;
    return 0.02 * u;
  }, cloth('#222327'), 10);
  const g = new THREE.Group();
  g.name = 'caterer';
  for (const m of [coat, trousers]) if (m) g.add(m);
  body.parent?.add(g);
  return g;
}
