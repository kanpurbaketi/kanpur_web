import { type P2 } from './types';

/** ground the street vendors keep off: circles [x, z, r] laid over a built place's open courts (filled by each place's prepare step) */
export const PLACE_CLEAR: [number, number, number][] = [];

/** covers the quadrilateral a, b, c, d (a→b and a→d its two sides) with circles of radius r */
export function clearQuad(a: P2, b: P2, d: P2, r = 5): void {
  const lu = Math.hypot(b[0] - a[0], b[1] - a[1]), lv = Math.hypot(d[0] - a[0], d[1] - a[1]), nu = Math.max(1, Math.ceil(lu / (r * 1.3))), nv = Math.max(1, Math.ceil(lv / (r * 1.3)));
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) PLACE_CLEAR.push([a[0] + ((b[0] - a[0]) * i) / nu + ((d[0] - a[0]) * j) / nv, a[1] + ((b[1] - a[1]) * i) / nu + ((d[1] - a[1]) * j) / nv, r]);
}
