import * as THREE from 'three';
import type { Beat, Cast, SceneDef } from '../scenes';
import { CATS, type Cat, type Moment } from './types';

/*
 The catalogue as the studio's scenes: one per stage ("Every motion in stage 4") and one for what every stage shares,
 each motion a moment with its own people, stood facing each other on a bare floor. The lists themselves are the files
 beside this one (stage1.ts .. stage10.ts, common.ts); a new file named so is picked up by itself.
*/

const files = import.meta.glob<Record<string, unknown>>('./{stage*,common}.ts', { eager: true });
const listOf = (m: Record<string, unknown>): Moment[] => (Object.values(m).find((v) => Array.isArray(v)) as Moment[] | undefined) ?? [];

/** every stage's moments: 0 is what all of them share */
export const MOMENTS = new Map<number, Moment[]>();
for (const [path, mod] of Object.entries(files)) {
  const n = /stage(\d+)\.ts$/.exec(path);
  MOMENTS.set(n ? +n[1] : 0, listOf(mod));
}

const TITLES: Record<number, string> = { 0: 'Every stage: the player, the street, vehicles, fights', 1: 'Stage 1: To the mela (Ramu)', 2: 'Stage 2: Bijli ka theka (Lallan)', 3: 'Stage 3: Har Har Mahadev (Srinivas)', 4: 'Stage 4: Khandar Wala Cinema (Lallan)', 5: 'Stage 5: ATM (Srinivas)', 6: 'Stage 6: Mantri ji ka Kaam (Lallan)', 7: 'Stage 7: School Bunk (Ramu)', 8: 'Stage 8: Mele ki Raat (Srinivas, then Lallan)', 9: 'Stage 9: Maut ka Kuan (Lallan and Srinivas)', 10: 'Stage 10: Kachehri (Srinivas)' };

/** the people of a moment on the bare floor: one faces the eye, two face each other, more stand in a row */
function castOf(m: Moment): Cast[] {
  const n = m.who.length, gap = n === 2 ? 1.1 : 0.95;
  return m.who.map((w, i) => {
    const x = (i - (n - 1) / 2) * gap;
    return { id: `p${i}`, name: w.name, file: `models/${w.rig}.glb`, at: [x, 0] as [number, number], face: n === 2 ? (i === 0 ? -Math.PI / 2 : Math.PI / 2) : 0 };
  });
}
const beatOf = (m: Moment): Beat => ({
  id: m.id, name: m.name, cat: m.cat, when: m.when, code: m.code, src: m.src, cast: castOf(m),
  parts: m.who.map((w, i) => ({ who: `p${i}`, clip: w.clip, mirror: w.mirror, start: w.start, loop: w.loop })),
});

/** the eye for so many people side by side */
export function eyeFor(people: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const back = 3.3 + Math.max(0, people - 2) * 0.7;
  return { pos: new THREE.Vector3(people === 1 ? 1.9 : 0.6, 1.45, -back), look: new THREE.Vector3(0, 0.95, 0) };
}

export const CATALOGUE: SceneDef[] = [...MOMENTS.keys()].sort((a, b) => (a || 99) - (b || 99)).map((n) => ({
  id: `all.s${n}`, name: TITLES[n] ?? `Stage ${n}`, wired: false, catalogue: true,
  note: n ? 'Every motion of this stage, in the order it is played. Pick one to see who does it and with which animation; change a joint and submit, and the game plays it that way everywhere that animation is used.' : 'What every stage shares: the player\'s own moves, how people stand, walk and talk, vehicles, and the fights\' machinery.',
  build: () => ({ cast: [], cam: eyeFor(1) }),
  beats: MOMENTS.get(n)!.map(beatOf),
}));

export const catName = (c: Cat): string => CATS[c];
export { CATS, type Cat };
