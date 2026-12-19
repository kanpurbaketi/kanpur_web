/*
 The game's sound effects: recordings in public/audio/sfx (tools/audio/make_sounds.sh; CC0, public/audio/CREDITS.md),
 loaded once and played through WebAudio as loud and as long as asked; until a recording has loaded (or if it is
 missing), the stand-in made here plays instead (the audio context starts on the first click, and the stage's Start is one).
   stomach   a hungry growl              (stand-in: a low buzzing tone that bends up and down, gurgling)
   applause  a crowd clapping            (stand-in: hundreds of short noise bursts, thick at first, thinning out)
   boo       a crowd booing              (stand-in: a dozen low voices on an "ooo", sliding down)
   thud      something soft hitting somebody (stand-in: a short low knock)
   punch     a fist landing, one of four at random (stand-in: the thud)
   whistle   somebody in a crowd whistling (stand-in: a two-note wolf whistle, a sine swept up, then up and down)
   shot      the revolver firing; flesh: a bullet into somebody; ricochet: one off a wall; cock: the hammer drawn back
             (Explore world: src/player/gun.ts; stand-in: the thud)
   blast     a country bomb going off    (stand-in: a low boom falling away under a crack of noise)
   fuse      a fuse fizzing              (stand-in: hissing noise, high and thin, flickering)
*/

let ctx: AudioContext | null = null;
export const audio = (): AudioContext => (ctx ??= new AudioContext());

export type Sfx = 'stomach' | 'applause' | 'boo' | 'thud' | 'punch' | 'shot' | 'flesh' | 'ricochet' | 'cock' | 'screams' | 'whistle' | 'blast' | 'fuse' | 'glass';

/** the recordings of each (a random one plays) */
const FILES: Record<Sfx, string[]> = {
  stomach: ['stomach'], applause: ['applause'], boo: ['boo'], thud: ['thud'],
  punch: ['punch1', 'punch2', 'punch3', 'punch4'],
  shot: ['shot1', 'shot2'], flesh: ['flesh1', 'flesh2', 'flesh3'], ricochet: ['ricochet'], cock: ['cock'], screams: ['screams'],
  whistle: ['whistle'], blast: ['blast'], fuse: ['fuse'], glass: ['glass'],
};
/** how loud each recording plays at volume 1 (they are loudness-matched; the crowds sit a little under the hits) */
const GAIN: Record<Sfx, number> = { stomach: 0.9, applause: 0.8, boo: 0.8, thud: 0.8, punch: 0.7, shot: 0.9, flesh: 0.8, ricochet: 0.5, cock: 0.6, screams: 0.8, whistle: 0.5, blast: 1, fuse: 0.5, glass: 0.8 };

const buffers = new Map<string, Promise<AudioBuffer | null>>();
function load(name: string): Promise<AudioBuffer | null> {
  let p = buffers.get(name);
  if (!p) {
    p = fetch(`audio/sfx/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => audio().decodeAudioData(b))
      .catch(() => null);
    buffers.set(name, p);
  }
  return p;
}

/** start loading every recording (once the audio context may exist: after the first click) */
export function preloadSfx(): void {
  for (const list of Object.values(FILES)) for (const f of list) void load(f);
}

/** a recording, if loaded: as loud as `volume`, cut off (faded) after `secs` */
function recording(buf: AudioBuffer, volume: number, secs: number): void {
  const c = audio();
  const t0 = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = 0.95 + Math.random() * 0.1;         // never quite the same twice
  const g = c.createGain();
  g.gain.value = volume;
  const len = Math.min(secs, buf.duration / src.playbackRate.value);
  if (len < buf.duration / src.playbackRate.value - 0.05) {    // cut short: faded out over the last part
    g.gain.setValueAtTime(volume, t0 + Math.max(0, len - 0.8));
    g.gain.linearRampToValueAtTime(0, t0 + len);
  }
  src.connect(g).connect(c.destination);
  src.start(t0);
  src.stop(t0 + len + 0.05);
}

export async function playSfx(name: Sfx, volume = 1, secs = 3.5): Promise<void> {
  const c = audio();
  if (c.state === 'suspended') void c.resume();
  const list = FILES[name];
  const buf = await Promise.race([load(list[Math.floor(Math.random() * list.length)]), new Promise<null>((r) => setTimeout(() => r(null), 120))]);
  if (buf) return recording(buf, volume * GAIN[name], name === 'applause' || name === 'boo' || name === 'screams' ? secs : buf.duration);
  if (name === 'stomach') growl(volume);
  else if (name === 'applause') applause(volume, secs);
  else if (name === 'boo') boo(volume, secs);
  else if (name === 'screams') screams(volume, secs);
  else if (name === 'whistle') whistle(volume);
  else if (name === 'blast') blast(volume);
  else if (name === 'fuse') fuse(volume, secs);
  else if (name === 'glass') glass(volume);
  else thud(volume);
}

/** a bottle shot to bits (stage 4): a crack of bright noise, then a few high pings as the pieces land */
function glass(volume: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.01;
  const n = c.createBufferSource(), buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.35), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2);
  n.buffer = buf;
  const hp = c.createBiquadFilter(), g = c.createGain();
  hp.type = 'highpass'; hp.frequency.value = 3200;
  g.gain.value = 0.5 * volume;
  n.connect(hp).connect(g).connect(c.destination);
  n.start(t0);
  for (let i = 0; i < 6; i++) {
    const o = c.createOscillator(), og = c.createGain(), t = t0 + 0.02 + Math.random() * 0.28;
    o.type = 'sine';
    o.frequency.value = 2400 + Math.random() * 5200;
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(0.09 * volume, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0005, t + 0.09 + Math.random() * 0.12);
    o.connect(og).connect(c.destination);
    o.start(t); o.stop(t + 0.25);
  }
}

function boo(volume: number, dur: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.02;
  const out = c.createGain();
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(0.22 * volume, t0 + 0.35);
  out.gain.setValueAtTime(0.22 * volume, t0 + dur - 0.8);
  out.gain.linearRampToValueAtTime(0, t0 + dur);
  // the "ooo": two formants
  const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), mix = c.createGain();
  f1.type = f2.type = 'bandpass';
  f1.frequency.value = 330; f1.Q.value = 5;
  f2.frequency.value = 820; f2.Q.value = 7;
  mix.gain.value = 1;
  f1.connect(mix); f2.connect(mix);
  mix.connect(out).connect(c.destination);
  for (let i = 0; i < 12; i++) {
    const o = c.createOscillator(), g = c.createGain(), start = t0 + Math.random() * 0.5, f = 95 + Math.random() * 90;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, start);
    o.frequency.linearRampToValueAtTime(f * 0.82, t0 + dur);
    const vib = c.createOscillator(), vg = c.createGain();
    vib.frequency.value = 4 + Math.random() * 3;
    vg.gain.value = 3;
    vib.connect(vg).connect(o.frequency);
    g.gain.value = 0.5 + Math.random() * 0.5;
    o.connect(g);
    g.connect(f1); g.connect(f2);
    for (const x of [o, vib]) { x.start(start); x.stop(t0 + dur + 0.05); }
  }
}

/** a crowd panicking (no recording): voices high and wild, each a cry gliding up and down through a vowel, overlapping */
function screams(volume: number, dur: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.02;
  const out = c.createGain();
  out.gain.setValueAtTime(0.16 * volume, t0);
  out.gain.setValueAtTime(0.16 * volume, t0 + Math.max(0.1, dur - 1));
  out.gain.linearRampToValueAtTime(0, t0 + dur);
  out.connect(c.destination);
  const n = Math.round(dur * 5);
  for (let i = 0; i < n; i++) {
    const start = t0 + Math.random() * Math.max(0.2, dur - 0.9), len = 0.5 + Math.random() * 0.7, f = 380 + Math.random() * 520;
    const o = c.createOscillator(), g = c.createGain(), vf = c.createBiquadFilter(), vib = c.createOscillator(), vg = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.8, start);
    o.frequency.linearRampToValueAtTime(f * 1.25, start + len * 0.3);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, start + len);
    vib.frequency.value = 6 + Math.random() * 4; vg.gain.value = f * 0.03;
    vib.connect(vg).connect(o.frequency);
    vf.type = 'bandpass'; vf.frequency.value = 900 + Math.random() * 1400; vf.Q.value = 3;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.5 + Math.random() * 0.5, start + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, start + len);
    o.connect(vf).connect(g).connect(out);
    for (const x of [o, vib]) { x.start(start); x.stop(start + len + 0.05); }
  }
}

function whistle(volume: number): void {
  // a wolf whistle: a quick sweep up, a breath, then up and over and down; a little breath noise on it
  const c = audio();
  const t0 = c.currentTime + 0.02, base = 1500 + Math.random() * 600;
  const o = c.createOscillator();
  o.type = 'sine';
  const f = o.frequency;
  f.setValueAtTime(base * 0.55, t0);
  f.exponentialRampToValueAtTime(base * 1.35, t0 + 0.22);
  f.setValueAtTime(base * 0.6, t0 + 0.36);
  f.exponentialRampToValueAtTime(base * 1.45, t0 + 0.6);
  f.exponentialRampToValueAtTime(base * 0.5, t0 + 0.95);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.16 * volume, t0 + 0.04);
  g.gain.linearRampToValueAtTime(0.0, t0 + 0.27);
  g.gain.linearRampToValueAtTime(0.16 * volume, t0 + 0.4);
  g.gain.linearRampToValueAtTime(0.12 * volume, t0 + 0.8);
  g.gain.linearRampToValueAtTime(0, t0 + 1.0);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + 1.05);
}

function thud(volume: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.01;
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(140, t0);
  o.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
  g.gain.setValueAtTime(0.6 * volume, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + 0.2);
}

/** a bomb going off: a deep thump sliding down, a crack of noise on top, a long rumble of filtered noise after */
function blast(volume: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.01;
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(95, t0);
  o.frequency.exponentialRampToValueAtTime(28, t0 + 0.6);
  g.gain.setValueAtTime(0.9 * volume, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.9);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + 1);
  const n = noise(c, 1.6), lp = c.createBiquadFilter(), ng = c.createGain();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(4000, t0);
  lp.frequency.exponentialRampToValueAtTime(180, t0 + 1.4);
  ng.gain.setValueAtTime(0.8 * volume, t0);
  ng.gain.exponentialRampToValueAtTime(0.001, t0 + 1.5);
  n.connect(lp).connect(ng).connect(c.destination);
  n.start(t0); n.stop(t0 + 1.6);
}

/** a fuse burning down for `dur` seconds: thin hissing that flickers */
function fuse(volume: number, dur: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.01;
  const n = noise(c, dur), hp = c.createBiquadFilter(), g = c.createGain();
  hp.type = 'highpass';
  hp.frequency.value = 3500;
  for (let t = 0; t < dur; t += 0.05) g.gain.setValueAtTime((0.12 + Math.random() * 0.12) * volume, t0 + t);
  g.gain.setValueAtTime(0, t0 + dur);
  n.connect(hp).connect(g).connect(c.destination);
  n.start(t0); n.stop(t0 + dur);
}

/** a crowd clapping for `dur` seconds */
function applause(volume: number, dur: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.02;
  // one clap: 40 ms of noise falling away fast
  const len = Math.ceil(c.sampleRate * 0.04), clap = c.createBuffer(1, len, c.sampleRate), d = clap.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.18));
  const out = c.createGain();
  out.gain.value = 0.5 * volume;
  out.connect(c.destination);
  // ~30 people clapping ~3 times a second each at the start, fewer toward the end
  const n = Math.round(90 * dur);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), t = t0 + dur * (1 - Math.sqrt(1 - u)) ;   // more early on
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = clap;
    bp.type = 'bandpass';
    bp.frequency.value = 900 + Math.random() * 1800;
    bp.Q.value = 1.2;
    g.gain.value = 0.25 + Math.random() * 0.5;
    s.connect(bp).connect(g).connect(out);
    s.start(t);
  }
}

function growl(volume: number): void {
  const c = audio();
  void c.resume();
  const t0 = c.currentTime + 0.02, dur = 1.9;
  const out = c.createGain();
  out.gain.value = 0;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  lp.Q.value = 4;
  lp.connect(out).connect(c.destination);
  // the tone: a buzzing sawtooth whose pitch wanders (two slow bends and a quick gurgle on top)
  const osc = c.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(70, t0);
  osc.frequency.linearRampToValueAtTime(105, t0 + 0.5);
  osc.frequency.linearRampToValueAtTime(62, t0 + 1.1);
  osc.frequency.linearRampToValueAtTime(95, t0 + 1.6);
  osc.frequency.linearRampToValueAtTime(55, t0 + dur);
  const gurgle = c.createOscillator(), gg = c.createGain();
  gurgle.frequency.value = 9;
  gg.gain.value = 14;
  gurgle.connect(gg).connect(osc.frequency);
  osc.connect(lp);
  // a bubbling loudness: on and off a few times, fading in and out
  const g = out.gain, v = 0.55 * volume;
  g.setValueAtTime(0, t0);
  g.linearRampToValueAtTime(v * 0.6, t0 + 0.15);
  for (let i = 0, t = t0 + 0.15; t < t0 + dur - 0.3; i++, t += 0.12 + ((i * 37) % 7) * 0.02) {
    g.linearRampToValueAtTime(v * (0.45 + ((i * 53) % 10) / 18), t);
  }
  g.linearRampToValueAtTime(0, t0 + dur);
  // muffled noise under it
  const n = c.createBufferSource(), buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
  n.buffer = buf;
  const nlp = c.createBiquadFilter();
  nlp.type = 'lowpass';
  nlp.frequency.value = 180;
  n.connect(nlp).connect(out);
  for (const s of [osc, gurgle, n]) { s.start(t0); s.stop(t0 + dur + 0.05); }
}

/**
 A diesel generator (stage 2's, in its room): `start()` plays the pull-cord's whirr, a cough or two and the catch, then it
 runs: a low throbbing sawtooth with a knock and some rattle, its loudness set by `level` (the story: by distance, 0
 stopped). `stop()` runs it down. Made here (no file).
*/
export class Engine {
  private out: GainNode | null = null;
  private nodes: AudioScheduledSourceNode[] = [];
  private loud = 0;

  /** the pull and the catch; resolves once it is running */
  async start(): Promise<void> {
    const c = audio();
    void c.resume();
    const t0 = c.currentTime + 0.05;
    // the cord: a whirr of noise rising and falling, twice, the second catching
    for (const [t, len] of [[0, 0.5], [0.9, 0.6]] as const) {
      const n = noise(c, len + 0.1), bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.Q.value = 2;
      bp.frequency.setValueAtTime(300, t0 + t); bp.frequency.linearRampToValueAtTime(1100, t0 + t + len * 0.4); bp.frequency.linearRampToValueAtTime(200, t0 + t + len);
      g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(0.35, t0 + t + 0.08); g.gain.linearRampToValueAtTime(0, t0 + t + len);
      n.connect(bp).connect(g).connect(c.destination);
      n.start(t0 + t); n.stop(t0 + t + len + 0.1);
    }
    // a cough after the first pull: two dull knocks
    for (const t of [0.55, 0.7]) knock(c, t0 + t, 0.7, 55);
    this.run(t0 + 1.4);
    await new Promise((r) => setTimeout(r, 1700));
  }

  /** running from time `at`: the throb, rising to its idle over a second */
  private run(at: number): void {
    const c = audio();
    const out = (this.out = c.createGain());
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(this.loud, at + 0.8);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 1.2;
    lp.connect(out).connect(c.destination);
    // the firing: a sawtooth at the engine's beat, its loudness knocked by a faster one
    const osc = c.createOscillator(), trem = c.createOscillator(), tg = c.createGain(), og = c.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(18, at); osc.frequency.linearRampToValueAtTime(25, at + 1);
    trem.type = 'square'; trem.frequency.value = 12.5;
    og.gain.value = 0.5; tg.gain.value = 0.35;
    trem.connect(tg).connect(og.gain);
    osc.connect(og).connect(lp);
    const sub = c.createOscillator(), sg = c.createGain();
    sub.type = 'triangle'; sub.frequency.value = 50; sg.gain.value = 0.25;
    sub.connect(sg).connect(lp);
    // the rattle of the panels: noise, band-passed, gated by the same beat
    const n = noise(c, 2), bp = c.createBiquadFilter(), ng = c.createGain();
    (n as AudioBufferSourceNode).loop = true;
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
    ng.gain.value = 0.05;
    trem.connect(ng.gain);
    n.connect(bp).connect(ng).connect(out);
    for (const s of [osc, trem, sub, n]) { s.start(at); this.nodes.push(s); }
  }

  /** how loud (0..1): the story sets it from the listener's distance */
  set level(v: number) {
    this.loud = v;
    if (this.out) this.out.gain.setTargetAtTime(v, audio().currentTime, 0.1);
  }

  get running(): boolean { return this.out !== null; }

  /** run down: the throb slowing and fading over a second and a half */
  stop(): void {
    const c = audio(), t = c.currentTime;
    if (!this.out) return;
    this.out.gain.setTargetAtTime(0, t, 0.4);
    for (const s of this.nodes) { if ((s as OscillatorNode).frequency) (s as OscillatorNode).frequency.linearRampToValueAtTime(6, t + 1.5); s.stop(t + 1.8); }
    this.nodes = [];
    this.out = null;
  }
}

/** white noise, `secs` long */
function noise(c: AudioContext, secs: number): AudioBufferSourceNode {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * secs), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}

/** a dull knock at time t (a low thump falling in pitch) */
function knock(c: AudioContext, t: number, v: number, f: number): void {
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(f * 2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + 0.3);
}
