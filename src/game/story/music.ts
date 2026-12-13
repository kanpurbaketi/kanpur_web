import { audio } from './sfx';

/*
 The programme's music (stage 2, Bips' dance; plans/12-stage2-part2.md, open question 4): a dance beat made here in
 WebAudio until a royalty-free track is dropped in public/audio/music/show.mp3 (then that plays, looped). No film songs.
   the beat  kaharwa on a dhol (the low "dha" and the slap), tabla strokes over it, a shaker in sixteenths, a synth bass
             walking a minor riff, and a reedy lead (a shehnai-like square wave through a filter) on a pentatonic hook
 start() / stop(fade); `level` (0..1) is set every frame by the story from how far Lallan is from the speaker stacks;
 `beat` is the time in beats since it started (the crowd bobs to it).
*/

const BPM = 118;
const STEP = 60 / BPM / 4;                 // a sixteenth
const AHEAD = 0.25;                        // seconds scheduled ahead

// one bar each, 16 steps: x a stroke, . nothing
const DHA = 'x.....x...x.....';           // the dhol's low side
const TA = '....x.......x.x.';            // its slap
const NA = '..x...x.x.x...x.';            // tabla "na"
const GE = 'x.......x..x....';            // tabla "ge" (the bass bend)
const SHAKE = 'xxxxxxxxxxxxxxxx';
// the bass, two bars: semitones from D (0) or null
const BASS: (number | null)[] = [0, null, null, 0, null, null, 3, null, 5, null, null, 5, null, 3, null, null,
  0, null, null, 0, null, null, 3, null, 7, null, 5, null, 3, null, 2, null];
// the hook, four bars of eighths over D minor pentatonic (semitones from D an octave up), null rests
const LEAD: (number | null)[] = [12, null, 10, 12, 15, null, 12, 10, 7, null, 10, 7, 5, null, 3, null,
  12, null, 10, 12, 15, 17, 15, 12, 10, null, 7, 10, 12, null, null, null];
const D2 = 73.42;                          // D2, Hz

export class ShowMusic {
  private out: GainNode | null = null;
  private timer: number | null = null;
  private next = 0;
  private step = 0;
  private started = 0;
  private noise: AudioBuffer | null = null;
  private track: HTMLAudioElement | null = null;
  private lvl = 0.8;
  get running(): boolean { return this.out !== null; }

  /** time since it started, in beats */
  get beat(): number { return this.out ? (audio().currentTime - this.started) * BPM / 60 : 0; }

  set level(k: number) {
    this.lvl = k;
    const c = audio();
    if (this.out) this.out.gain.setTargetAtTime(k * 0.55, c.currentTime, 0.1);
    if (this.track) this.track.volume = Math.min(1, k);
  }

  start(): void {
    if (this.out) return;
    const c = audio();
    void c.resume();
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.out.gain.setTargetAtTime(this.lvl * 0.55, c.currentTime, 0.4);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.out.connect(comp).connect(c.destination);
    this.started = this.next = c.currentTime + 0.1;
    this.step = 0;
    // a recording, if there is one: it plays instead of the beat
    const a = new Audio('audio/music/show.mp3');
    a.loop = true;
    a.volume = 0;
    a.addEventListener('canplaythrough', () => {
      if (!this.out) return;
      this.track = a; a.volume = Math.min(1, this.lvl);
      void a.play().catch(() => { this.track = null; });
    }, { once: true });
    a.addEventListener('error', () => {}, { once: true });
    this.timer = window.setInterval(() => this.schedule(), 50);
    this.schedule();
  }

  /** off: faded over `fade` seconds (0: cut dead, as a blackout does: it winds down instead) */
  stop(fade = 1.5, windDown = false): void {
    const c = audio(), out = this.out;
    if (!out) return;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const t = c.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + Math.max(0.05, fade));
    if (windDown) {   // the generator dying: everything slurring down in pitch
      for (const n of this.live) try { (n as OscillatorNode).frequency?.exponentialRampToValueAtTime(20, t + fade); } catch { /* gone */ }
    }
    this.track?.pause();
    this.track = null;
    this.out = null;
    setTimeout(() => out.disconnect(), (fade + 0.3) * 1000);
  }

  private live: AudioScheduledSourceNode[] = [];

  private schedule(): void {
    const c = audio();
    if (!this.out) return;
    if (this.track) { this.next = c.currentTime + AHEAD; return; }      // the recording plays instead
    while (this.next < c.currentTime + AHEAD) {
      const s = this.step % 16, t = this.next;
      if (DHA[s] === 'x') this.dhol(t, 62, 0.9);
      if (TA[s] === 'x') this.slap(t, 0.35);
      if (NA[s] === 'x') this.tabla(t, 520, 0.18);
      if (GE[s] === 'x') this.ge(t, 0.35);
      if (SHAKE[s] === 'x') this.shake(t, s % 4 === 2 ? 0.07 : 0.035);
      const b = BASS[this.step % 32];
      if (b !== null) this.bass(t, D2 * 2 ** (b / 12), STEP * 2.2);
      if (this.step % 2 === 0) {
        const l = LEAD[(this.step / 2) % 32];
        // the hook comes in after four bars of the beat on its own
        if (l !== null && this.step >= 64) this.lead(t, D2 * 4 * 2 ** (l / 12), STEP * 1.8);
      }
      this.next += STEP;
      this.step++;
    }
    this.live = this.live.filter((n) => (n as unknown as { _end: number })._end > c.currentTime);
  }

  private keep<T extends AudioScheduledSourceNode>(n: T, end: number): T {
    (n as unknown as { _end: number })._end = end;
    this.live.push(n);
    return n;
  }

  private env(t: number, peak: number, decay: number): GainNode {
    const g = audio().createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    g.connect(this.out!);
    return g;
  }

  private dhol(t: number, f: number, v: number): void {
    const c = audio(), o = this.keep(c.createOscillator(), t + 0.5);
    o.frequency.setValueAtTime(f * 1.9, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    o.connect(this.env(t, v, 0.45));
    o.start(t); o.stop(t + 0.5);
  }

  private noiseBuf(): AudioBuffer {
    if (this.noise) return this.noise;
    const c = audio(), n = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this.noise = n);
  }

  private hit(t: number, type: BiquadFilterType, f: number, q: number, v: number, decay: number): void {
    const c = audio(), s = this.keep(c.createBufferSource(), t + decay), bp = c.createBiquadFilter();
    s.buffer = this.noiseBuf();
    bp.type = type; bp.frequency.value = f; bp.Q.value = q;
    s.connect(bp).connect(this.env(t, v, decay));
    s.start(t); s.stop(t + decay + 0.02);
  }

  private slap(t: number, v: number): void {
    this.hit(t, 'bandpass', 1800, 1.2, v, 0.12);
    this.dhol(t, 180, v * 0.5);
  }

  private tabla(t: number, f: number, v: number): void {
    const c = audio(), o = this.keep(c.createOscillator(), t + 0.3);
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * 1.04, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    o.connect(this.env(t, v, 0.22));
    o.start(t); o.stop(t + 0.3);
    this.hit(t, 'highpass', 3500, 0.7, v * 0.5, 0.03);
  }

  private ge(t: number, v: number): void {
    const c = audio(), o = this.keep(c.createOscillator(), t + 0.6);
    o.frequency.setValueAtTime(85, t);
    o.frequency.linearRampToValueAtTime(120, t + 0.18);           // the heel pressing in: the pitch bends up
    o.frequency.exponentialRampToValueAtTime(95, t + 0.5);
    o.connect(this.env(t, v, 0.55));
    o.start(t); o.stop(t + 0.6);
  }

  private shake(t: number, v: number): void { this.hit(t, 'highpass', 7000, 0.5, v, 0.05); }

  private bass(t: number, f: number, len: number): void {
    const c = audio(), o = this.keep(c.createOscillator(), t + len + 0.05), lp = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(220, t + len);
    const g = audio().createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
    g.gain.setValueAtTime(0.32, t + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(this.out!);
    o.start(t); o.stop(t + len + 0.05);
  }

  private lead(t: number, f: number, len: number): void {
    const c = audio(), o = this.keep(c.createOscillator(), t + len + 0.05), bp = c.createBiquadFilter();
    const vib = this.keep(c.createOscillator(), t + len + 0.05), vg = c.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(f * 0.97, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.04);          // a reed's slide up into the note
    vib.frequency.value = 5.5; vg.gain.value = f * 0.012;
    vib.connect(vg).connect(o.frequency);
    bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.4;
    const g = audio().createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
    g.gain.setValueAtTime(0.16, t + len * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(bp).connect(g).connect(this.out!);
    for (const x of [o, vib]) { x.start(t); x.stop(t + len + 0.05); }
  }
}
