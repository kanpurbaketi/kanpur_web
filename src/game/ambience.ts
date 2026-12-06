/*
 The sounds of the street round Ramu (WebAudio):
   shouts     somebody run over (or Ramu knocked down by a vehicle): a shout, one of public/audio/shout1.mp3,
              shout2.mp3, shout3.mp3 (whichever are there), as loud as it is near; until one is there, nothing
   crickets   at night, faint chirping (made here, no file)
   birds      in the morning (stage 2), sparrow-like whistles (made here, no file)
 (No background chatter of a crowd: a looped recording sounded put on, not of the place.)
 It starts with the first key or click (browsers will not play before one). update() every frame; shout() where somebody
 was hit.
*/

const SHOUTS = ['audio/shout1.mp3', 'audio/shout2.mp3', 'audio/shout3.mp3'];
/** a shout further off than this (m) is not heard */
const SHOUT_RANGE = 70;

export class CityAmbience {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private shouts: AudioBuffer[] = [];
  private lastShout = 0;
  private chirpT = 1;

  private birdT = 0.5;

  /** crickets (night) and birds (morning); stage 2's evening changes them as it gets dark */
  constructor(public night: boolean, public morning = false) {
    const start = () => {
      this.start();
      removeEventListener('keydown', start);
      removeEventListener('pointerdown', start);
    };
    addEventListener('keydown', start);
    addEventListener('pointerdown', start);
  }

  private start(): void {
    if (this.ctx) return;
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain();
    this.out.connect(c.destination);
    for (const u of SHOUTS) void this.load(u).then((buf) => { if (buf) this.shouts.push(buf); });
  }

  /** a sound file, or null if it is not there (yet) */
  private async load(url: string): Promise<AudioBuffer | null> {
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      return await this.ctx!.decodeAudioData(await r.arrayBuffer());
    } catch {
      return null;
    }
  }

  /** every frame */
  update(dt: number): void {
    const c = this.ctx;
    if (!c) return;
    if (c.state === 'suspended') void c.resume();
    if (this.night && (this.chirpT -= dt) <= 0) { this.chirp(); this.chirpT = 0.5 + Math.random() * 1.2; }
    if (this.morning && (this.birdT -= dt) <= 0) { this.bird(); this.birdT = 0.6 + Math.random() * 2.2; }
  }

  /** somebody hit by a vehicle `d` m from the listener (`pan` -1..1: to the left / right): a shout */
  shout(d: number, pan = 0): void {
    const c = this.ctx;
    if (!c || !this.out || !this.shouts.length || d > SHOUT_RANGE) return;
    if (c.currentTime - this.lastShout < 0.6) return;                 // one at a time
    this.lastShout = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.shouts[Math.floor(Math.random() * this.shouts.length)];
    s.playbackRate.value = 0.94 + Math.random() * 0.12;              // not the same voice every time
    const g = c.createGain();
    g.gain.value = Math.min(1, 6 / Math.max(6, d));
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    s.connect(g).connect(p).connect(this.out);
    s.start();
  }

  /** a cricket: a few quick pulses of a high tone */
  private chirp(): void {
    const c = this.ctx!, now = c.currentTime;
    const p = c.createStereoPanner();
    p.pan.value = Math.random() * 1.6 - 0.8;
    const out = c.createGain();
    out.gain.value = 0.006 + Math.random() * 0.008;
    out.connect(p).connect(this.out!);
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = 4300 + Math.random() * 500;
    const g = c.createGain();
    g.gain.value = 0;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = now + i * 0.045;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.008);
      g.gain.linearRampToValueAtTime(0, t + 0.03);
    }
    o.connect(g).connect(out);
    o.start(now);
    o.stop(now + n * 0.045 + 0.05);
  }

  /** a morning bird: a few quick falling or rising whistles (sparrows, a bulbul), from somewhere around */
  private bird(): void {
    const c = this.ctx!, now = c.currentTime;
    const p = c.createStereoPanner();
    p.pan.value = Math.random() * 1.8 - 0.9;
    const out = c.createGain();
    out.gain.value = 0.012 + Math.random() * 0.018;
    out.connect(p).connect(this.out!);
    const base = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4), fall = Math.random() < 0.6;
    for (let i = 0; i < n; i++) {
      const t = now + i * (0.09 + Math.random() * 0.06), len = 0.05 + Math.random() * 0.05;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      const f0 = base * (0.92 + Math.random() * 0.16);
      o.frequency.setValueAtTime(fall ? f0 * 1.25 : f0 * 0.8, t);
      o.frequency.exponentialRampToValueAtTime(fall ? f0 * 0.8 : f0 * 1.25, t + len);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.01);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + len + 0.02);
    }
  }
}
