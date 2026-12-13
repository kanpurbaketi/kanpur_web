import type { Ramu } from '../player/ramu';
import { PUNCH_LANDS } from '../world/actors';
import type { Person } from '../world/person';

/*
 A story's fist fight (stage 2, mission 5: the two daakus at the generator; plans/12-stage2-part2.md, 7): a man who
 comes at Lallan, squares up (fight_idle) and throws punches now and then; Lallan's punches that land on him (in front of
 him, within reach, when the fist gets there) knock him about, and after `hp` of them he goes down and stays down.
 Laid out at the start (the stone), he lies `downFor` seconds and gets up to fight.
*/

type State = 'wait' | 'lie' | 'up' | 'close' | 'stance' | 'swing' | 'reel' | 'out';

const REACH = 1.15;           // m: he stops this far from Lallan and swings
const HIT_RANGE = 1.5;        // m: a swing of his lands on Lallan within this, in front of him
const RAMU_REACH = 1.55;      // m: a punch of Lallan's lands on him within this, in front of Lallan

export class Brawler {
  state: State = 'wait';
  private t = 0;
  private swingT = 0;
  private landed = false;
  constructor(readonly p: Person, public hp: number, private ramu: Ramu, private hurt: (n: number) => void, readonly power = 8) {}

  get out(): boolean { return this.state === 'out'; }
  get fighting(): boolean { return this.state !== 'wait' && this.state !== 'out'; }

  /** at him now */
  go(): void { this.state = 'close'; this.p.idle(); }

  /** laid out for `secs`, then up and at him */
  knockDown(secs: number): void {
    this.p.place(this.p.position.x, this.p.position.z);
    this.p.gesture('fall', `bf${Math.random()}`, 99);
    this.state = 'lie'; this.t = secs;
  }

  /** a punch of Lallan's landed on him */
  struck(): void {
    if (this.state === 'out' || this.state === 'lie' || this.state === 'up') return;
    this.hp--;
    this.p.faceTowards(this.ramu.position.x, this.ramu.position.z);
    if (this.hp <= 0) { this.p.gesture('fall', `bo${Math.random()}`, 99); this.state = 'out'; return; }
    this.p.gesture(Math.random() < 0.5 ? 'hit2' : 'hit', `bh${Math.random()}`, 0.75);
    this.state = 'reel'; this.t = 0.75;
  }

  update(dt: number): void {
    const p = this.p, r = this.ramu.position;
    const dx = r.x - p.position.x, dz = r.z - p.position.z, d = Math.hypot(dx, dz);
    this.t -= dt;
    switch (this.state) {
      case 'lie':
        if (this.t <= 0) { p.gesture('get_up', `bu${Math.random()}`, 2.4); this.state = 'up'; this.t = 2.4; }
        break;
      case 'up':
        if (this.t <= 0) this.go();
        break;
      case 'close':
        if (d > REACH + 0.1) p.walkTo(r.x - (dx / d) * REACH, r.z - (dz / d) * REACH, d > 3 ? 3.0 : 1.6);
        else { p.place(p.position.x, p.position.z); p.hold('fight_idle'); this.state = 'stance'; this.swingT = 0.6 + Math.random() * 0.9; }
        break;
      case 'stance':
        p.turn(p.towards(r.x, r.z));
        if (d > REACH + 0.6) { p.idle(); this.state = 'close'; break; }
        if ((this.swingT -= dt) <= 0) {
          p.faceTowards(r.x, r.z);
          p.gesture('punch', `bp${Math.random()}`, 1.5);
          this.state = 'swing'; this.t = 1.5; this.landed = false;
        }
        break;
      case 'swing':
        // the blow lands when his fist gets there, if Lallan is still in front of him
        if (!this.landed && this.t <= 1.5 - PUNCH_LANDS) {
          this.landed = true;
          const fx = -Math.sin(p.facing), fz = -Math.cos(p.facing);
          if (d < HIT_RANGE && dx * fx + dz * fz > d * 0.5) this.hurt(this.power);
        }
        if (this.t <= 0) { p.hold('fight_idle'); this.state = 'stance'; this.swingT = 1.2 + Math.random() * 1.4; }
        break;
      case 'reel':
        if (this.t <= 0) { p.hold('fight_idle'); this.state = 'stance'; this.swingT = 0.8 + Math.random(); }
        break;
    }
    p.update(dt);
  }
}

/**
 Lallan's punches on a set of brawlers: when a punch of his lands (`ramu.punches` counts them; the fist gets there after
 `punchDelay`), the nearest of them in front of him within reach takes it. Call every frame.
*/
export class Fists {
  private seen = -1;
  private landIn = -1;
  constructor(private ramu: Ramu, readonly men: Brawler[], private onHit: () => void) {}

  update(dt: number): void {
    const ramu = this.ramu;
    if (this.seen < 0) this.seen = ramu.punches;
    if (ramu.punches !== this.seen) {
      this.seen = ramu.punches;
      if (ramu.punchClip !== 'punch') return;
      // he squares up to the nearest of them
      let near: Brawler | null = null, nd = 2.4;
      for (const b of this.men) {
        if (!b.fighting) continue;
        const d = Math.hypot(b.p.position.x - ramu.position.x, b.p.position.z - ramu.position.z);
        if (d < nd) { nd = d; near = b; }
      }
      if (near) ramu.faceTowards(near.p.position.x, near.p.position.z);
      this.landIn = ramu.punchDelay;
    }
    if (this.landIn >= 0 && (this.landIn -= dt) < 0) {
      this.landIn = -1;
      if (!ramu.isPunching) return;
      const fx = -Math.sin(ramu.facing), fz = -Math.cos(ramu.facing);
      let best: Brawler | null = null, bd = RAMU_REACH;
      for (const b of this.men) {
        if (!b.fighting) continue;
        const dx = b.p.position.x - ramu.position.x, dz = b.p.position.z - ramu.position.z, d = Math.hypot(dx, dz);
        if (d < bd && dx * fx + dz * fz > d * 0.3) { best = b; bd = d; }
      }
      if (best) { best.struck(); this.onHit(); }
    }
  }
}
