import * as THREE from 'three';
import { isHips, toThree, unpack, type PackedClip } from './clip';

/*
 The studio's animations in the game. What was submitted in the studio (studio.html, "Submit to the game") is read once
 as the game starts (/api/studio, no login; kept in the browser for when there is no network) and put in the place of
 a rig's own clip of that name as the rig loads, or added to it if it is a new one. Scoped to one body's file
 ("shreeniwas_rig:punch") or to every body ("*:punch"); the one for the body wins.
*/

interface Sent { v: number; clips: Record<string, PackedClip>; scenes: Record<string, unknown> }
const KEEP = 'studio.sent.v1';
let sent: Sent | null = null;
let asked: Promise<void> | null = null;

/** asked once, at the start; never holds the game up for long (2.5 s, then what the browser kept, or nothing) */
export function loadStudio(): Promise<void> {
  if (asked) return asked;
  const kept = (): void => { try { const s = localStorage.getItem(KEEP); if (s) sent = JSON.parse(s) as Sent; } catch { /* nothing kept */ } };
  asked = (async () => {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('api/studio', { signal: ctl.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error(String(r.status));
      sent = (await r.json()) as Sent;
      try { localStorage.setItem(KEEP, JSON.stringify(sent)); } catch { /* too big to keep: asked again next time */ }
    } catch { kept(); }
  })();
  return asked;
}

const base = (file: string): string => file.replace(/^.*\//, '').replace(/(_lite|_far)?\.glb$/, '');

/**
 * A rig's clips with the studio's in their places: `file` the rig's file (models/uncle_rig.glb), `root` its model (for
 * its bones and its size). Clips not touched in the studio are returned as they are.
 */
export function studioClips(file: string, clips: THREE.AnimationClip[], root: THREE.Object3D): THREE.AnimationClip[] {
  if (!sent || !Object.keys(sent.clips).length) return clips;
  const rig = base(file), names = new Set<string>();
  let hipH = 1;
  root.traverse((o) => { if ((o as THREE.Bone).isBone) { names.add(o.name); if (isHips(o.name)) hipH = o.position.y; } });
  const mine = new Map<string, PackedClip>();
  for (const [key, p] of Object.entries(sent.clips)) {
    const [scope, name] = key.split(':');
    if (scope === rig || (scope === '*' && !mine.has(name))) mine.set(name, p);
  }
  if (!mine.size) return clips;
  const out = clips.map((c) => {
    const p = mine.get(c.name);
    if (!p) return c;
    mine.delete(c.name);
    try {
      const u = unpack(p), made = toThree(u, hipH, (b) => names.has(b)), has = new Set(u.bones);
      // bones the studio's does not have (it was made on a body without fingers) keep the game's own movement
      for (const tr of c.tracks) if (tr.name.endsWith('.quaternion') && !has.has(tr.name.slice(0, -11))) made.tracks.push(tr);
      return made;
    } catch { return c; }
  });
  // new ones (made in the studio): every body gets those sent to it
  for (const [name, p] of mine) { try { const c = toThree(unpack(p), hipH, (b) => names.has(b)); c.name = name; out.push(c); } catch { /* damaged: left out */ } }
  return out;
}

/** what the studio fixed about a scene (where its people stand): null if nothing */
export function studioScene<T>(id: string): T | null {
  return (sent?.scenes?.[id] as T | undefined) ?? null;
}
