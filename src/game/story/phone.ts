import { audio } from './sfx';

/*
 A mobile phone's sounds (stage 2: the call from Sharma ji's PA), made here with WebAudio until recordings come
 (public/audio/sfx/ringtone.mp3 would take the ring's place):
   ring()        an old-style polyphonic ringtone, a little film tune over and over, with the buzz of the vibration under
                 it; returns stop()
   hangUp()      the call cut: three short beeps
   phoneVoice()  a voice's recording through a phone: the band of a phone line (300-3400 Hz), a little crunch
*/

/** the tune: [semitones above A4, beats] (a made-up phrase, 0 = rest) */
const TUNE: [number | null, number][] = [
  [3, 1], [7, 1], [10, 1], [12, 2], [10, 1], [7, 1], [8, 2], [null, 1],
  [5, 1], [8, 1], [12, 1], [15, 2], [12, 1], [10, 1], [7, 3], [null, 2],
];
const BEAT = 0.17;

export function ring(volume = 0.5): () => void {
  const c = audio();
  if (c.state === 'suspended') void c.resume();
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(c.destination);
  let stopped = false, timer = 0;
  const nodes: AudioScheduledSourceNode[] = [];
  const phrase = (t0: number): number => {
    let t = t0;
    for (const [n, beats] of TUNE) {
      const len = beats * BEAT;
      if (n !== null) {
        // a cheap phone's speaker: a square wave, filtered, short attack and decay
        const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
        o.type = 'square';
        o.frequency.value = 440 * Math.pow(2, n / 12);
        f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.01);
        g.gain.setValueAtTime(0.18, t + len * 0.7);
        g.gain.linearRampToValueAtTime(0, t + len * 0.95);
        o.connect(f).connect(g).connect(out);
        o.start(t); o.stop(t + len);
        nodes.push(o);
      }
      t += len;
    }
    return t;
  };
  // the vibration: a low rattle, on for a second, off for half of one
  const buzz = (t0: number, secs: number): void => {
    for (let t = t0; t < t0 + secs; t += 1.5) {
      const o = c.createOscillator(), am = c.createOscillator(), amg = c.createGain(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 150;
      am.frequency.value = 33; amg.gain.value = 0.08;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.04);
      g.gain.setValueAtTime(0.1, t + 0.95);
      g.gain.linearRampToValueAtTime(0, t + 1);
      am.connect(amg).connect(g.gain);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + 1.02); am.start(t); am.stop(t + 1.02);
      nodes.push(o, am);
    }
  };
  const loop = (t0: number): void => {
    if (stopped) return;
    const end = phrase(t0);
    buzz(t0, end - t0);
    timer = window.setTimeout(() => loop(end), Math.max(0, (end - c.currentTime - 0.3) * 1000));
  };
  loop(c.currentTime + 0.05);
  return () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    const t = c.currentTime;
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + 0.05);
    for (const n of nodes) { try { n.stop(t + 0.06); } catch { /* already over */ } }
  };
}

export function hangUp(volume = 0.35): void {
  const c = audio();
  if (c.state === 'suspended') void c.resume();
  for (let i = 0; i < 3; i++) {
    const t = c.currentTime + 0.05 + i * 0.32;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = 425;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume * 0.3, t + 0.01);
    g.gain.setValueAtTime(volume * 0.3, t + 0.18);
    g.gain.linearRampToValueAtTime(0, t + 0.2);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + 0.22);
  }
}

const routed = new WeakSet<HTMLAudioElement>();
/** this recording heard through a phone from now on (once per element) */
export function phoneVoice(a: HTMLAudioElement): void {
  if (routed.has(a)) return;
  routed.add(a);
  const c = audio();
  const src = c.createMediaElementSource(a);
  const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), crunch = c.createWaveShaper();
  hp.type = 'highpass'; hp.frequency.value = 300;
  lp.type = 'lowpass'; lp.frequency.value = 3400;
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = (i / 255) * 2 - 1; curve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
  crunch.curve = curve;
  src.connect(hp).connect(lp).connect(crunch).connect(c.destination);
}
