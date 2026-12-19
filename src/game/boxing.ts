import * as THREE from 'three';
import { onLang, tk } from '../i18n';
import type { Ramu } from '../player/ramu';
import { isTouch } from '../ui/mobile';
import { KICK_LANDS, ONCE, PUNCH_LANDS } from '../world/actors';
import type { Person } from '../world/person';
import type { Director } from './story/director';
import { playSfx } from './story/sfx';

/*
 Srinivas's fist fight (stage 5, the user's script 2026-12-19): he stands his ground, the men come at him one at a time.
   a blow     comes at his head from the left or the right, at his waist from the left or the right, or at his legs:
              each has its own button to block it (Q E / A D / S; on a phone, the pad's buttons). Blocked, the man is
              open for a moment: a left punch, a right punch, a straight kick or a spit (← → ↑ Space).
   a gun      a man who takes aim can be spat at: the pointer on to his face, then spit (Space or a click; on a phone, a
              tap on his face). Gutka in the eyes: he reels, and is open for two blows. Too slow: he shoots.
   the lesson the first time each thing comes, the fight stops on it and says which button; after that no more is said.
   the end    nobody goes down until both are at their last blow; then each one's last blow is the story's (`finish`:
              through the ATM's glass door).
 The men are Persons the story made; this moves them between their waiting places and the place in front of him, plays
 their clips, and bends them at the waist for a low blow (the rigs have one punch: the other hand is its mirror, clips
 made here). The camera is the story's (a held shot).
*/

export type Blow = 'hl' | 'hr' | 'wl' | 'wr' | 'leg';
export type Strike = 'lp' | 'rp' | 'kick' | 'spit';
type Phase = 'gap' | 'swap' | 'tell' | 'aim' | 'open' | 'strike' | 'recover' | 'busy';

const BLOCK_KEYS: Record<string, Blow> = { KeyQ: 'hl', KeyE: 'hr', KeyA: 'wl', KeyD: 'wr', KeyS: 'leg' };
const STRIKE_KEYS: Record<string, Strike> = { ArrowLeft: 'lp', KeyJ: 'lp', ArrowRight: 'rp', KeyL: 'rp', ArrowUp: 'kick', KeyK: 'kick', Space: 'spit', KeyF: 'spit' };
const KEYCAP: Record<Blow | Strike, string> = { hl: 'Q', hr: 'E', wl: 'A', wr: 'D', leg: 'S', lp: '←', rp: '→', kick: '↑', spit: 'Space' };
/** the rigs' punch is thrown with the right hand: it comes at the other man's left */
const PUNCH_AT_LEFT = true;
/** how far a body bends at the waist for a low blow (rad, over two bones) */
const LOW_BEND = 0.62;
/** what a blow takes off his life (of 100) */
const DMG: Record<Blow | 'shot', number> = { hl: 9, hr: 9, wl: 7, wr: 7, leg: 8, shot: 26 };
/** each man's life, in blows */
const FOE_HP = 5;
/** the spit: how near his face the pointer must be (m at his head), how long he is blind (s), how long between spits in an opening */
const SPIT_R = 0.2, BLIND_S = 3.2, SPIT_EVERY = 6;

/** a clip for the other hand: left and right bones changed over, every turn mirrored across the body's middle */
export function mirrorClip(clip: THREE.AnimationClip, name: string): THREE.AnimationClip {
  const tracks = clip.tracks.map((tr) => {
    const dot = tr.name.lastIndexOf('.'), node = tr.name.slice(0, dot), prop = tr.name.slice(dot + 1);
    const other = node.includes('Left') ? node.replace('Left', 'Right') : node.includes('Right') ? node.replace('Right', 'Left') : node;
    const v = Float32Array.from(tr.values);
    if (prop === 'quaternion') for (let i = 0; i < v.length; i += 4) { v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; }
    else if (prop === 'position') for (let i = 0; i < v.length; i += 3) v[i] = -v[i];
    const Track = tr.constructor as new (name: string, times: ArrayLike<number>, values: ArrayLike<number>) => THREE.KeyframeTrack;
    return new Track(`${other}.${prop}`, tr.times, v);
  });
  return new THREE.AnimationClip(name, clip.duration, tracks);
}
for (const n of ['punch_m', 'block_m', 'kick_m']) ONCE.add(n);

export interface Ring {
  /** where he stands, the way he faces; the place before him a man fights from; where each man waits his turn */
  me: [number, number]; face: number; spot: [number, number]; waits: [number, number][];
}
export interface BoxingHooks {
  /** a blow landed on him */
  hurt(n: number): void;
  /** he is down (the life bar ran out) */
  down(): boolean;
  /** man `i` fires at him (the flash, the bang) */
  shot(i: number): void;
  /** man `i`'s last blow has landed: the story throws him out (done when the fight may go on) */
  finish(i: number, first: boolean): Promise<void>;
  /** a blow of his landed on man `i` (the camera's jolt) */
  jolt?(): void;
}

interface Foe { p: Person; hp: number; out: boolean; blind: number; bend: number; bendTo: number; spine: THREE.Object3D[]; splat: THREE.Sprite; bar: HTMLElement }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0);

export class Boxing {
  /** the mission box's line just now */
  hint = '';
  over: 'won' | 'lost' | null = null;
  private foes: Foe[] = [];
  private cur: number;
  private phase: Phase = 'gap';
  private t = 0;
  private len = 0.9;
  /** the lesson's things still to come, in order; then the fight is his own */
  private lessons: (Blow | 'shoot' | 'hit')[];
  private frozen = false;
  /** the blow on its way: which, when it lands (s into the tell), the button he pressed for it */
  private blow: Blow = 'hl';
  private landT = 0;
  private pressed: Blow | null = null;
  private resolved = false;
  /** his own blow: when it lands, whether it has */
  private strikeT = 0;
  private struck = true;
  private striking: Strike = 'rp';
  private hitsLeft = 0;
  private spitCd = 0;
  private lastShoot = true;
  private sinceSwap = 0;
  private landed = 0;
  private n = 0;
  /** his own waist bend (a low block), and its bones */
  private myBend = 0;
  private myBendTo = 0;
  private mySpine: THREE.Object3D[] = [];
  /** the pointer (px) */
  private cx = innerWidth / 2;
  private cy = innerHeight * 0.4;
  private root: HTMLElement;
  private cross: HTMLElement;
  private ringEl: HTMLElement;
  private buttons = new Map<string, HTMLElement>();
  private spits: { m: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; t: number; hit: (() => void) | null }[] = [];
  private group = new THREE.Group();
  private offs: (() => void)[] = [];

  constructor(private d: Director, private ramu: Ramu, people: Person[], private ring: Ring, private o: BoxingHooks, scene: THREE.Object3D, o2: { lessons: boolean; first: number }) {
    this.cur = o2.first;
    this.lessons = o2.lessons ? ['shoot', 'hit', 'hl', 'hr', 'wl', 'wr', 'leg'] : [];
    this.lastShoot = !o2.lessons;
    scene.add(this.group);
    // ---- the other hand's clips
    for (const [from, to] of [['punch', 'punch_m'], ['block', 'block_m'], ['kick', 'kick_m']] as const) {
      const mine = ramu.clip(from);
      if (mine) ramu.addClip(mirrorClip(mine, to));
      for (const p of people) { const c = p.actor.clip(from); if (c) p.actor.borrow(to, mirrorClip(c, to)); }
    }
    const spineOf = (root: THREE.Object3D | null): THREE.Object3D[] => {
      const out: THREE.Object3D[] = [];
      root?.traverse((b) => { if (/Spine1?$/.test(b.name)) out.push(b); });
      return out;
    };
    this.mySpine = spineOf(ramu.skeleton);

    // ---- the pad, the men's life bars, the pointer
    style();
    this.root = el('div', 'fight');
    const bars = el('div', 'f-foes');
    this.root.append(bars);
    people.forEach((p, i) => {
      const row = el('div', 'f-foe'), name = el('span', ''), track = el('div', 'f-bar'), fill = el('i', '');
      track.append(fill);
      row.append(name, track);
      bars.append(row);
      const tex = splatTex();
      const splat = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      splat.scale.setScalar(0.27);
      splat.visible = false;
      this.group.add(splat);
      this.foes.push({ p, hp: FOE_HP, out: false, blind: 0, bend: 0, bendTo: 0, spine: spineOf(p.actor.root), splat, bar: fill });
      const words = () => { name.textContent = tk(`who.chor${i + 1}`); };
      words();
      this.offs.push(words);
    });
    const pad = (cls: string, title: string, keys: (Blow | Strike)[]): void => {
      const box = el('div', `f-pad ${cls}`), head = el('div', 'f-title');
      box.append(head);
      const labels: [HTMLElement, string][] = [[head, title]];
      for (const k of keys) {
        const b = el('button', `f-btn f-${k}`), cap = el('kbd', ''), lab = el('span', '');
        cap.textContent = KEYCAP[k];
        b.append(cap, lab);
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.input(k); });
        box.append(b);
        this.buttons.set(k, b);
        labels.push([lab, `fight.${k}`]);
      }
      const words = () => { for (const [e, key] of labels) e.textContent = tk(key); };
      words();
      this.offs.push(words);
      this.root.append(box);
    };
    pad('f-block', 'fight.block', ['hl', 'hr', 'wl', 'wr', 'leg']);
    pad('f-hit', 'fight.hit', ['lp', 'rp', 'kick', 'spit']);
    this.cross = el('div', 'f-cross');
    this.ringEl = el('div', 'f-ring');
    this.root.append(this.ringEl, this.cross);
    onLang(() => { for (const f of this.offs) f(); });
  }

  /** the fight on: he and the men put in their places, the pad up */
  start(): void {
    const r = this.ring;
    document.body.append(this.root);
    document.body.classList.add('fighting');
    this.ramu.sitAt(r.me[0], 0, r.me[1], r.face, 'fight_idle');
    this.foes.forEach((f, i) => {
      const at = i === this.cur ? r.spot : r.waits[i];
      f.p.place(at[0], at[1]);
      f.p.position.y = 0;
      f.p.faceTowards(r.me[0], r.me[1]);
      f.p.lookAt(null);
      f.p.hold('fight_idle');
    });
    this.d.locked = true;
    addEventListener('keydown', this.key, true);
    addEventListener('mousemove', this.mouse);
    addEventListener('pointerdown', this.tap, true);
    this.d.frame.add(this.frame);
    this.go('gap', this.lessons.length ? 0.5 : 1.0);
    this.words();
    this.bars();
  }

  /** the fight over: the pad down, the men left as they are */
  stop(): void {
    this.root.remove();
    document.body.classList.remove('fighting');
    removeEventListener('keydown', this.key, true);
    removeEventListener('mousemove', this.mouse);
    removeEventListener('pointerdown', this.tap, true);
    this.d.frame.delete(this.frame);
    this.d.locked = false;
    for (const f of this.foes) { f.splat.visible = false; f.p.actor.rate(1); }
    for (const s of this.spits) this.group.remove(s.m);
    this.group.removeFromParent();
  }

  // ---- for the test scripts: what he must do now, and doing it
  get need(): string | null {
    return this.phase === 'tell' && !this.pressed ? this.blow : this.phase === 'aim' ? 'spit' : this.phase === 'open' ? 'hit' : null;
  }
  get state(): object { return { phase: this.phase, cur: this.cur, hp: this.foes.map((f) => f.hp), out: this.foes.map((f) => f.out), lessons: this.lessons.length, frozen: this.frozen, over: this.over }; }
  /** the pointer on to the man's face (a test's steady hand) */
  aimAtFoe(): void { const p = this.faceOnScreen(this.foes[this.cur]); if (p) { this.cx = p[0]; this.cy = p[1]; } }

  private go(p: Phase, len = 0): void { this.phase = p; this.t = 0; this.len = len; }

  private key = (e: KeyboardEvent): void => {
    if (e.repeat || this.over) return;
    const k = BLOCK_KEYS[e.code] ?? STRIKE_KEYS[e.code];
    if (!k) return;
    e.preventDefault();
    e.stopPropagation();
    this.input(k);
  };

  private mouse = (e: MouseEvent): void => {
    if (document.pointerLockElement) { this.cx += e.movementX; this.cy += e.movementY; }
    else { this.cx = e.clientX; this.cy = e.clientY; }
    this.cx = Math.max(8, Math.min(innerWidth - 8, this.cx));
    this.cy = Math.max(8, Math.min(innerHeight - 8, this.cy));
  };

  /** a click (or a tap on the picture) while a man takes aim: the spit, where it was put */
  private tap = (e: PointerEvent): void => {
    if (this.phase !== 'aim' || (e.target as HTMLElement).closest?.('.f-pad, #menu-btn, button')) return;
    if (e.pointerType !== 'mouse' || !document.pointerLockElement) { this.cx = e.clientX; this.cy = e.clientY; }
    this.input('spit');
  };

  /** a button of the pad (a key, a tap) */
  input(k: Blow | Strike): void {
    if (this.over) return;
    const block = k === 'hl' || k === 'hr' || k === 'wl' || k === 'wr' || k === 'leg';
    if (block) {
      if (this.phase !== 'tell' || this.pressed || this.resolved) return;
      if (this.lessons.length && k !== this.blow) return;         // (a lesson: only the right one does anything)
      this.pressed = k;
      this.block(k);
      if (this.frozen) this.thaw();
      return;
    }
    if (this.phase === 'aim') { if (k === 'spit') this.spitAim(); return; }
    if (this.phase !== 'open' || this.hitsLeft <= 0) return;
    if (this.frozen) this.thaw();
    const f = this.foes[this.cur];
    if (k === 'spit') {
      if (this.spitCd > 0) return;
      this.spitCd = SPIT_EVERY;
      this.spit(f, true, () => { this.blinded(f); this.hitsLeft = Math.max(this.hitsLeft, 2); this.len = Math.max(this.len, this.t + 1.9); });
      return;
    }
    this.striking = k;
    const kick = k === 'kick', rate = kick ? 1.25 : 1.8;
    this.ramu.gesture(kick ? 'kick' : (k === 'rp') === PUNCH_AT_LEFT ? 'punch' : 'punch_m', rate);
    this.strikeT = (kick ? KICK_LANDS : PUNCH_LANDS) / rate;
    this.struck = false;
    this.go('strike');
  }

  /** his guard up against blow `k` */
  private block(k: Blow): void {
    const left = k === 'hl' || k === 'wl';
    if (k === 'leg') { this.ramu.gesture('crouch', 1.6, 0.25); this.myBendTo = 0.25; return; }
    this.ramu.gesture(left ? 'block' : 'block_m', 1.5);
    this.myBendTo = k === 'wl' || k === 'wr' ? 0.45 : 0;
  }

  private thaw(): void {
    this.frozen = false;
    this.foes[this.cur].p.actor.rate(this.rate());
    this.words();
  }

  /** how fast the men's blows come: slow while he learns, quicker as the fight goes on */
  private rate(): number { return this.lessons.length ? 0.8 : Math.min(1.45, 1.05 + this.landed * 0.05); }

  // ---- the spit
  private faceOnScreen(f: Foe): [number, number, number] | null {
    if (!f.p.headPosition(_v)) return null;
    const cam = this.d.camera;
    _w.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(SPIT_R).add(_v).project(cam);
    _v.project(cam);
    const x = (_v.x + 1) / 2 * innerWidth, y = (1 - _v.y) / 2 * innerHeight;
    return [x, y, Math.abs((_w.x + 1) / 2 * innerWidth - x)];
  }

  private spitAim(): void {
    if (this.spitCd > 0) return;
    const f = this.foes[this.cur], p = this.faceOnScreen(f);
    const on = !!p && Math.hypot(this.cx - p[0], this.cy - p[1]) < Math.max(26, p[2] * 1.15);
    if (!on) { this.spitCd = 0.5; this.spit(f, false, null); return; }
    this.resolved = true;
    if (this.frozen) this.frozen = false;
    this.spit(f, true, () => {
      this.blinded(f);
      f.p.hold('fight_idle');
      f.p.gesture('hit', `spat${++this.n}`, 1.3);
      f.p.actor.rate(1.2);
      if (this.lessons[0] === 'shoot') this.lessons.shift();
      this.hitsLeft = 2;
      this.go('open', 2.4);
      this.opening();
    });
  }

  /** a gob of gutka from his mouth: at the man's face (`on`), or wide of it where the pointer is */
  private spit(f: Foe, on: boolean, hit: (() => void) | null): void {
    const a = new THREE.Vector3();
    if (!this.ramu.headPosition(a)) a.set(this.ramu.position.x, 1.5, this.ramu.position.z);
    const fx = -Math.sin(this.ring.face), fz = -Math.cos(this.ring.face);
    a.x += fx * 0.14; a.z += fz * 0.14; a.y -= 0.05;
    const b = new THREE.Vector3();
    if (on && f.p.headPosition(b)) { b.x -= fx * 0.1; b.z -= fz * 0.1; }
    else {
      // wide: out along the camera's line through the pointer, as far off as the man is
      const cam = this.d.camera;
      b.set(this.cx / innerWidth * 2 - 1, 1 - this.cy / innerHeight * 2, 0.5).unproject(cam).sub(cam.position).normalize();
      b.multiplyScalar(cam.position.distanceTo(f.p.position) + 1.2).add(cam.position);
    }
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshStandardMaterial({ color: '#6e1d10', roughness: 0.35 }));
    m.scale.set(1, 1, 2.2);
    this.group.add(m);
    this.spits.push({ m, a, b, t: 0, hit });
    void playSfx('flesh', 0.25);
  }

  private blinded(f: Foe): void {
    f.blind = BLIND_S;
    f.splat.visible = true;
    (f.splat.material as THREE.SpriteMaterial).opacity = 1;
    void playSfx('flesh', 0.7);
  }

  // ---- the men
  private other(): Foe | null { const f = this.foes[1 - this.cur]; return f && !f.out ? f : null; }

  private attack(): void {
    const f = this.foes[this.cur];
    let kind: Blow | 'shoot';
    const l = this.lessons[0];
    if (l && l !== 'hit') kind = l;
    else {
      const blows: Blow[] = ['hl', 'hr', 'wl', 'wr', 'leg'];
      kind = !this.lastShoot && Math.random() < 0.24 ? 'shoot' : blows[Math.floor(Math.random() * blows.length)];
    }
    this.lastShoot = kind === 'shoot';
    this.pressed = null;
    this.resolved = false;
    this.n++;
    if (kind === 'shoot') {
      f.p.hold('gun_aim', 1, 0.18);
      this.go('aim', this.lessons.length ? 1e9 : Math.max(1.45, 2.1 - this.landed * 0.06));
      this.frozen = this.lessons.length > 0;
      this.words();
      return;
    }
    this.blow = kind;
    const kick = kind === 'leg', left = kind === 'hl' || kind === 'wl';
    const rate = this.rate() * (kick ? 0.8 : 1);
    f.p.gesture(kick ? 'kick' : left === PUNCH_AT_LEFT ? 'punch' : 'punch_m', `blow${this.n}`, 30);
    f.p.actor.rate(rate);
    f.bendTo = kind === 'wl' || kind === 'wr' ? LOW_BEND : 0;
    this.landT = (kick ? KICK_LANDS : PUNCH_LANDS) / rate;
    this.go('tell');
  }

  private opening(): void {
    if (this.lessons[0] === 'hit') { this.frozen = true; this.len = 1e9; }
    this.words();
  }

  /** his blow lands on the man before him */
  private land(): void {
    const f = this.foes[this.cur], o = this.other();
    this.struck = true;
    this.hitsLeft--;
    this.landed++;
    void playSfx('punch', 1);
    this.o.jolt?.();
    if (this.lessons[0] === 'hit') this.lessons.shift();
    const last = f.hp <= 1;
    if (last && (!o || o.hp <= 1)) {
      // the last blow: the story's
      f.hp = 0;
      this.bars();
      this.go('busy');
      this.hint = '';
      const first = this.foes.every((x) => !x.out);
      void this.o.finish(this.cur, first).then(() => {
        f.out = true;
        f.splat.visible = false;
        const rest = this.other();
        if (!rest) { this.over = 'won'; return; }
        this.cur = 1 - this.cur;
        this.ramu.sitAt(this.ring.me[0], 0, this.ring.me[1], this.ring.face, 'fight_idle');
        rest.p.walkTo(this.ring.spot[0], this.ring.spot[1], 1.6);
        this.sinceSwap = 0;
        this.go('swap');
        this.words();
      });
      return;
    }
    if (!last) f.hp--;
    f.p.gesture(this.striking === 'kick' ? 'stomach_hit' : 'hit', `took${++this.n}`, 1.2);
    f.p.actor.rate(1.25);
    this.bars();
  }

  private swap(): void {
    const f = this.foes[this.cur], o = this.other();
    if (!o) return;
    const r = this.ring;
    f.p.walkTo(r.waits[this.cur][0], r.waits[this.cur][1], 2.0);
    o.p.walkTo(r.spot[0], r.spot[1], 2.0);
    this.cur = 1 - this.cur;
    this.sinceSwap = 0;
    this.go('swap');
  }

  private frame = (dt: number): void => {
    if (this.over) return;
    if (this.o.down()) { this.over = 'lost'; return; }
    const r = this.ring, f = this.foes[this.cur];
    if (!this.frozen) this.t += dt;
    this.spitCd = Math.max(0, this.spitCd - dt);

    switch (this.phase) {
      case 'gap':
        if (this.t >= this.len) {
          const o = this.other();
          const tired = f.hp <= 1 && !!o && o.hp > 1;
          if (o && !this.lessons.length && (tired || (this.sinceSwap >= 2 && Math.random() < 0.4 && !(o.hp <= 1 && f.hp > 1)))) this.swap();
          else this.attack();
        }
        break;
      case 'swap':
        if (this.foes.every((x) => x.out || !x.p.walking)) {
          for (const x of this.foes) if (!x.out) { x.p.turn(x.p.towards(r.me[0], r.me[1])); x.p.hold('fight_idle'); }
          this.go('gap', 0.45);
        }
        break;
      case 'tell':
        // the lesson: the blow stops part way, until he has the right button
        if (this.lessons.length && !this.pressed && !this.frozen && this.t >= this.landT * 0.55) { this.frozen = true; f.p.actor.rate(0); this.words(); }
        if (!this.resolved && this.t >= this.landT) {
          this.resolved = true;
          this.sinceSwap++;
          if (this.pressed === this.blow) {
            void playSfx('thud', 0.55);
            if (this.lessons[0] === this.blow) this.lessons.shift();
            f.p.gesture('hit2', `stopped${++this.n}`, 1.0);
            f.p.actor.rate(1.3);
            f.bendTo = 0;
            this.hitsLeft = 1;
            this.go('open', 1.4);
            this.opening();
          } else {
            this.o.hurt(DMG[this.blow]);
            this.ramu.gesture('hit', 1.5);
            this.myBendTo = 0;
            this.go('recover', 0.85);
          }
        }
        break;
      case 'aim':
        if (this.t >= this.len && !this.resolved) {
          this.resolved = true;
          this.o.shot(this.cur);
          this.o.hurt(DMG.shot);
          this.ramu.gesture('hit', 1.3);
          this.go('recover', 1.0);
        }
        break;
      case 'open':
        if (this.t >= this.len || this.hitsLeft <= 0) this.go('recover', 0.15);
        break;
      case 'strike':
        if (!this.struck && this.t >= this.strikeT) this.land();
        else if (this.struck && this.phase === 'strike' && this.t >= this.strikeT + 0.42) {
          if (this.hitsLeft > 0) { this.go('open', 1.0); this.words(); }
          else this.go('recover', 0.15);
        }
        break;
      case 'recover':
        if (this.t >= this.len) {
          f.bendTo = 0; this.myBendTo = 0;
          if (!f.p.busy || this.t > this.len + 0.5) {
            f.p.hold('fight_idle');
            // quicker as it goes on
            this.go('gap', this.lessons.length ? 0.7 : Math.max(0.35, 0.95 - this.landed * 0.04) + Math.random() * 0.4);
            this.words();
          }
        }
        break;
      case 'busy': break;
    }

    // ---- the bodies: bent at the waist for a low blow; the gutka on a blinded man's face
    this.myBend += (this.myBendTo - this.myBend) * Math.min(1, dt * 12);
    bend(this.mySpine, this.myBend);
    for (const x of this.foes) {
      x.bend += (x.bendTo - x.bend) * Math.min(1, dt * 10);
      bend(x.spine, x.bend);
      if (x.splat.visible) {
        x.blind -= dt;
        if (x.p.headPosition(_v)) x.splat.position.set(_v.x - Math.sin(x.p.facing) * 0.125, _v.y + 0.03, _v.z - Math.cos(x.p.facing) * 0.125);
        (x.splat.material as THREE.SpriteMaterial).opacity = Math.min(1, Math.max(0, x.blind + 2) / 1.5);
        if (x.blind < -2 || x.out) x.splat.visible = false;
      }
    }
    for (let i = this.spits.length - 1; i >= 0; i--) {
      const s = this.spits[i];
      s.t += dt / 0.16;
      const k = Math.min(1, s.t);
      s.m.position.lerpVectors(s.a, s.b, k);
      s.m.position.y += Math.sin(k * Math.PI) * 0.06;
      s.m.lookAt(s.b);
      if (k >= 1) { this.group.remove(s.m); this.spits.splice(i, 1); s.hit?.(); }
    }

    // ---- the pointer, and (the lesson) a ring round the face to spit at
    const aiming = this.phase === 'aim' && !this.resolved;
    this.cross.style.display = aiming && !isTouch ? 'block' : 'none';
    this.cross.style.transform = `translate(${this.cx}px, ${this.cy}px)`;
    const p = aiming && this.lessons.length ? this.faceOnScreen(f) : null;
    this.ringEl.style.display = p ? 'block' : 'none';
    if (p) { const s = Math.max(30, p[2] * 2.3); this.ringEl.style.transform = `translate(${p[0]}px, ${p[1]}px)`; this.ringEl.style.width = this.ringEl.style.height = `${s}px`; }
  };

  private bars(): void { for (const f of this.foes) f.bar.style.width = `${Math.max(0, f.hp) / FOE_HP * 100}%`; }

  /** the box's line and the lit button for where the fight is */
  private words(): void {
    let lit: string | null = null, key = 'm.s5.fight.h';
    const vars: Record<string, string> = {};
    const tch = isTouch ? '.touch' : '';
    if (this.lessons.length) {
      const l = this.lessons[0];
      if (this.phase === 'aim') { key = `m.s5.fight.spit${tch}`; lit = 'spit'; }
      else if (this.phase === 'tell' && this.frozen) { key = `m.s5.fight.block${tch}`; lit = this.blow; vars.what = tk(`fight.at.${this.blow}`); vars.key = KEYCAP[this.blow]; vars.btn = tk(`fight.${this.blow}`); }
      else if (this.phase === 'open' && l === 'hit') { key = `m.s5.fight.hit${tch}`; lit = 'hits'; }
      else key = 'm.s5.fight.learn';
    } else if (this.foes.every((f) => f.out || f.hp <= 1)) key = 'm.s5.fight.last';
    this.hint = tk(key, vars);
    for (const [k, b] of this.buttons) {
      const on = lit === k || (lit === 'hits' && (k === 'lp' || k === 'rp' || k === 'kick'));
      b.classList.toggle('lit', on);
      b.classList.toggle('dim', lit !== null && !on);
    }
  }
}

/** a body bent forward at the waist by `a` rad (over the clip's pose; the bones' own x is the body's side to side) */
function bend(spine: THREE.Object3D[], a: number): void {
  if (a < 0.005 || !spine.length) return;
  _q.setFromAxisAngle(_x, a / spine.length);
  for (const b of spine) b.quaternion.premultiply(_q);
}

const el = (tag: string, cls: string): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

function splatTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * 7, r = i < 5 ? Math.random() * 6 : 8 + Math.random() * 17;
    x.fillStyle = `rgba(${96 + Math.random() * 40},${20 + Math.random() * 16},10,${0.75 + Math.random() * 0.25})`;
    x.beginPath(); x.ellipse(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, i < 5 ? 9 + Math.random() * 6 : 1.5 + Math.random() * 4, i < 5 ? 8 + Math.random() * 5 : 1.5 + Math.random() * 4, a, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let styled = false;
function style(): void {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
  .fight { position: fixed; inset: 0; pointer-events: none; z-index: 30; font-family: system-ui, sans-serif; color: #fff; }
  .fight .f-foes { position: absolute; top: 96px; left: 50%; transform: translateX(-50%); display: flex; gap: 18px; }
  .fight .f-foe { display: flex; align-items: center; gap: 8px; padding: 5px 10px; border-radius: 9px; background: rgba(20,16,12,.66); font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
  .fight .f-bar { width: 110px; height: 8px; border-radius: 4px; background: rgba(255,255,255,.2); overflow: hidden; }
  .fight .f-bar i { display: block; height: 100%; width: 100%; background: #d9402b; transition: width .25s; }
  .fight .f-pad { position: absolute; bottom: 26px; display: grid; gap: 7px; pointer-events: auto; padding: 9px; border-radius: 14px; background: rgba(20,16,12,.5); }
  .fight .f-block { left: 26px; grid-template-columns: 1fr 1fr; }
  .fight .f-hit { right: 26px; grid-template-columns: 1fr 1fr; }
  .fight .f-title { grid-column: 1 / -1; font-size: 11px; font-weight: 800; letter-spacing: .14em; opacity: .75; text-align: center; }
  .fight .f-btn { display: flex; align-items: center; gap: 8px; min-width: 128px; padding: 9px 11px; border-radius: 10px; border: 1.5px solid rgba(255,255,255,.4); background: rgba(0,0,0,.42); color: #fff; font: 600 13px system-ui, sans-serif; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; }
  .fight .f-btn:active { background: rgba(255,255,255,.3); }
  .fight .f-btn kbd { min-width: 22px; padding: 2px 6px; border-radius: 5px; background: #fff; color: #1a1612; font: 800 12px system-ui, sans-serif; text-align: center; }
  .fight .f-leg { grid-column: 1 / -1; justify-content: center; }
  .fight .f-btn.lit { border-color: #ffd9a0; background: rgba(242,153,42,.9); animation: f-pulse .7s ease-in-out infinite alternate; }
  .fight .f-btn.dim { opacity: .35; }
  @keyframes f-pulse { from { transform: scale(1); } to { transform: scale(1.07); } }
  .fight .f-cross, .fight .f-ring { position: absolute; left: 0; top: 0; display: none; }
  .fight .f-cross::before { content: ''; position: absolute; left: -11px; top: -11px; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1.5px rgba(0,0,0,.55), inset 0 0 0 1.5px rgba(0,0,0,.4); }
  .fight .f-cross::after { content: ''; position: absolute; left: -2.5px; top: -2.5px; width: 5px; height: 5px; border-radius: 50%; background: #c2371f; box-shadow: 0 0 0 1px #fff; }
  .fight .f-ring { margin: 0; border-radius: 50%; border: 3px dashed #ffd9a0; translate: -50% -50%; animation: f-pulse .6s ease-in-out infinite alternate; }
  body.touch .fight .f-btn kbd { display: none; }
  body.touch .fight .f-btn { min-width: 0; padding: 13px 14px; font-size: 14px; }
  body.touch .fight .f-pad { bottom: calc(18px + env(safe-area-inset-bottom)); }
  body.fighting .tbtn, body.fighting #stick, body.fighting #use-tip { display: none !important; }
  @media (max-height: 460px) { .fight .f-foes { top: 62px; } .fight .f-btn { padding: 8px 10px; } }
  `;
  document.head.append(s);
}
