import * as THREE from 'three';
import type { BsPark } from '../world/bsPark';

/*
 The way round the venue's seating (stage 2): the rows of chairs and the sofas are solid (src/world/bsPark.ts), so
 somebody going from one place to another inside the barrier keeps to the gaps between the rows, the aisle down the
 middle and the lanes outside the chairs. `seatingRoute(park)` gives, for a walker at `p` going to `to`, the next place
 to make for (world), or null: straight there.
   band    the rows and the sofas: f 14.95 to 32.85, |x| 0.92 to 9.45 (the chairs' ends; the sofas lie within it)
   lanes   the aisle (x ±0.5: the shamiana's middle poles stand on its line, at its two ends) and outside the chairs (x ±10.4)
   gaps    between two rows, along x: walked straight
 The barrier's gap (outside to inside) is the story's own (stage2c.ts), tried before this.
*/

const F0 = 14.95, F1 = 32.85;            // the band's front (the first row's front) and back (the sofas' backs)
const X0 = 0.92, X1 = 9.45;
const LANES = [-10.4, -0.5, 0.5, 10.4];
const SAME_F = 0.35;                     // m: on the same gap

/** `alt`: the other way round (the next best lane: the best one is blocked) */
export type Route = (p: THREE.Vector3, to: THREE.Vector3, alt?: boolean) => THREE.Vector3 | null;

export function seatingRoute(park: BsPark): Route {
  const O = park.at(0, 0), F = park.at(1, 0).sub(O), X = park.at(0, 1).sub(O);
  const frame = (p: THREE.Vector3): [number, number] => [(p.x - O.x) * X.x + (p.z - O.z) * X.z, (p.x - O.x) * F.x + (p.z - O.z) * F.z];
  const W = (x: number, f: number) => park.at(f, x);
  const inBand = (f: number) => f > F0 && f < F1;
  const inBlock = (x: number, f: number) => inBand(f) && Math.abs(x) > X0 && Math.abs(x) < X1;
  /** the lane that makes the way from x to tx shortest */
  let alt = false;
  const lane = (x: number, tx: number) => {
    const by = [...LANES].sort((a, b) => Math.abs(x - a) + Math.abs(a - tx) - (Math.abs(x - b) + Math.abs(b - tx)));
    return by[alt ? 1 : 0];
  };
  const laneOf = (x: number) => (Math.abs(x) <= X0 - 0.1 ? Math.sign(x || 1) * 0.5 : Math.abs(x) >= X1 + 0.1 ? Math.sign(x) * 10.4 : null);

  return (p, to, other = false) => {
    alt = other;
    const [px, pf] = frame(p), [tx, tf] = frame(to);
    const crosses = Math.min(pf, tf) < F1 && Math.max(pf, tf) > F0;
    if (!crosses && !inBlock(px, pf) && !inBlock(tx, tf)) return null;          // all in front of the chairs, or all past them
    // in a gap between two rows: along it to the target, or out to a lane
    if (inBlock(px, pf)) {
      if (Math.abs(tf - pf) < SAME_F) return null;
      return W(lane(px, tx), pf);
    }
    // in a lane among the rows (or in front of them, or past them)
    let here = laneOf(px);
    if (alt && here !== null && Math.abs(here) < 1) here = -here;            // (the aisle's other side)
    if (inBlock(tx, tf)) {
      if (Math.abs(tf - pf) < SAME_F && (here !== null || !inBand(pf))) return null;   // in line with its gap: straight in
      const l = lane(px, tx);
      if (Math.abs(px - l) > 0.3) {
        // over to the lane: across the front or the back (or straight along the gap we are in, when in a lane among them)
        if (inBand(pf) && here !== null) return W(here, tf);
        return W(l, pf < F0 ? Math.min(pf, F0 - 0.3) : Math.max(pf, F1 + 0.3));
      }
      return W(l, tf);
    }
    // the target is in a lane, or in front of the chairs, or past them
    if (here !== null && inBand(pf)) {
      const th = laneOf(tx);
      if (th !== null && Math.abs(th - here) < 0.01) return null;               // down the same lane
      if (Math.abs(tf - pf) < SAME_F) return null;                               // across, along the gap we are in
      if (inBand(tf)) return W(here, tf);                                         // (another lane: along the gap there, then across)
      return Math.abs(px - here) > 0.3 ? W(here, pf) : W(here, tf < pf ? F0 - 0.3 : F1 + 0.3);
    }
    // in front of the chairs or past them, going across them: to the best lane first
    const l = lane(px, tx);
    if (Math.abs(px - l) > 0.3) return W(l, pf);
    return W(l, tf > pf ? F1 + 0.3 : F0 - 0.3);
  };
}
