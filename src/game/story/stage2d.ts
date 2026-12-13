import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { pressure } from '../../ui/pressure';
import { makeActors } from '../../world/actors';
import type { BsPark } from '../../world/bsPark';
import { STAGE_F0, STAGE_H, STEPS_F } from '../../world/bsPark';
import { gltfLoader } from '../../world/gltf';
import { HandProp } from '../../world/handProp';
import { Person } from '../../world/person';
import { Jumpers, type JumpPoint } from '../crowdControl';
import type { Director } from './director';
import { ShowMusic } from './music';
import { playSfx } from './sfx';
import type { Audience } from './stage2c';
import type { StoryHooks } from './stage1';
import { stage2e } from './stage2e';

/*
 Stage 2, part 2, beats 21-22 (plans/12-stage2-part2.md): the show.
   the swagat  the anchor up the side steps to the front of the stage, the mic in his hand: Sharma ji welcomed, applause;
               then Bips called on
   the dance   Bips dances across the stage to the music from the speakers (src/game/story/music.ts, louder near the
               stacks), the two follow spots on their tripods tracking her (beams and a real spot), the audience up on
               their feet and bobbing to the beat
   mission 4   people climb the steel barrier and run for the foot of the stage: Lallan's shove throws one back over it
               (src/game/crowdControl.ts, Jumpers). Five who reach the stage = failed, and it starts again. 60 s
 Test start 6: the show (everyone in place, the arrivals skipped). Test start 7: the blackout (stage2e.ts).
*/

type L = (x: number, f: number, y?: number) => THREE.Vector3;

export interface Cast {
  bips: Person; sharma: Person; bahubali: Person; bipsGuards: Person[]; sharmaGuards: Person[];
  /** the fans' people: the barrier's jumpers */
  fans: Person[];
  audience: Audience;
  pa: Person;
}

/** the speaker stacks, left of the stage (bsVenue.ts: SX, SF) */
const SPEAKERS: [number, number] = [11.3, STAGE_F0 + 0.2];
const FOLLOW = [-12.5, 13.5];                 // the follow spots' tripods (x; f 14.5, the lamp 3.35 up)
const REACHED_MAX = 5;
const BARRIER_SECS = 60;

export async function stage2d(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, hooks: StoryHooks, c: Cast, from: number): Promise<void> {
  const L: L = (x, f, y = 0) => park.at(f, x, y);
  const stageY = STAGE_H + 0.03;
  const { bips, sharma, bahubali } = c;

  // ---- the anchor, his mic
  const [anchorA] = await makeActors('anchor', 1);
  const anchor = new Person(anchorA, 0, 0, 0, 0);
  anchor.walkClip = 'mic_walk';
  anchor.talkClip = null;
  world.add(anchorA.root);
  const micObj = await gltfLoader().loadAsync('models/handmic.glb').then((g) => g.scene, () => new THREE.Group());
  world.add(micObj);
  const mic = new HandProp(micObj, 'mic', 0.07);
  mic.holder(anchorA.root);
  d.frame.add((dt) => { if (anchor.visible) { anchor.update(dt); mic.update(); } });

  // ---- the music, from the stacks: as loud as Lallan is near them
  const music = new ShowMusic();
  const spk = L(SPEAKERS[0], SPEAKERS[1]);
  d.frame.add(() => {
    if (!music.running) return;
    const dist = Math.hypot(ramu.position.x - spk.x, ramu.position.z - spk.z);
    music.level = Math.max(0.25, Math.min(1, 1.25 - dist / 45));
    c.audience.dance(music.beat);
  });
  // the crowd while she dances: whistles here and there, bursts of clapping and cheering
  let whistleT = 2, clapT = 1;
  d.frame.add((dt) => {
    if (!dancing || !music.running) return;
    const near = Math.max(0.3, Math.min(1, 1.2 - Math.hypot(ramu.position.x - L(0, 24).x, ramu.position.z - L(0, 24).z) / 40));
    if ((whistleT -= dt) <= 0) { whistleT = 1.4 + Math.random() * 3.2; void playSfx('whistle', near * (0.5 + Math.random() * 0.5)); }
    if ((clapT -= dt) <= 0) { clapT = 5 + Math.random() * 4; void playSfx('applause', near * 0.45, 3.5); }
  });

  // ---- the follow spots: a beam from each tripod's lamp to Bips, and a real spot from one of them
  const beams = FOLLOW.map((x) => {
    const m = new THREE.Mesh(beamGeometry(), beamMat(x < 0 ? '#fff4dc' : '#ffe6f2'));
    m.position.copy(L(x, 14.5, 3.35));
    m.visible = false;
    m.frustumCulled = false;
    world.add(m);
    return m;
  });
  const spot = new THREE.SpotLight('#fff1d8', 0, 48, 0.06, 0.5, 2);
  spot.position.copy(L(FOLLOW[0], 14.5, 3.4));
  world.add(spot, spot.target);
  let spotsOn = false;
  const chest = new THREE.Vector3();
  d.frame.add(() => {
    if (!spotsOn) return;
    chest.copy(bips.position).setY(bips.position.y + 1.0);
    for (const b of beams) aimBeam(b, chest);
    spot.target.position.copy(chest);                 // (aimed at her chest: the cone clears the sofas below)
  });
  const lightsUp = (on: boolean) => {
    spotsOn = on;
    for (const b of beams) b.visible = on;
    spot.intensity = on ? 9000 : 0;
  };

  // ---- Bips, dancing across the stage
  let dancing = false, dT = 0;
  d.frame.add((dt) => {
    if (!dancing) return;
    dT += dt;
    const x = Math.sin(dT * 0.22) * 3.6, f = 38.4 + Math.sin(dT * 0.37) * 0.6;
    const p = L(x, f, stageY);
    bips.position.set(p.x, stageY, p.z);
    bips.faceTowards(L(x * 0.4, 20).x, L(x * 0.4, 20).z);
    if (Math.floor(dT / 9) % 3 === 2 ? bips.pose !== 'dance_silly' : bips.pose !== 'dance_hiphop') {
      bips.hold(Math.floor(dT / 9) % 3 === 2 ? 'dance_silly' : 'dance_hiphop', 1, 0.4);
    }
  });

  // the show, as the blackout finds it and the fix brings it back
  const show: Show = {
    blackout: () => {
      music.stop(2.4, true);
      lightsUp(false);
      dancing = false;
      bips.idle();
      park.venue.setLights(false);
    },
    restore: () => {
      park.venue.setLights(true);
      lightsUp(true);
      music.start();
      dancing = true;
    },
    stop: () => {
      music.stop(0.6);
      lightsUp(false);
      dancing = false;
      bips.idle();
    },
    anchor,
  };
  const restAside = () => { const aside = L(5.8, STAGE_F0 + 1.0, stageY); anchor.place(aside.x, aside.z); anchor.position.y = stageY; anchor.visible = true; anchor.floor = () => stageY; anchor.faceTowards(L(0, 38).x, L(0, 38).z); anchor.idle(); };
  if (from >= 7) {
    // the blackout's test start: the show on, Lallan by the sofas
    restAside();
    lightsUp(true);
    music.start();
    c.audience.stand(true);
    dancing = true;
    return stage2e(d, ramu, park, world, hooks, c, show, from);
  }

  // ---- the swagat
  const atMic = L(0.6, STAGE_F0 + 1.3, stageY);
  await d.scene(async () => {
    // the anchor up the side steps to the front of the stage
    const foot = L(-9.0, STEPS_F), top = L(-6.9, STEPS_F, stageY);
    anchor.place(foot.x, foot.z);
    anchor.position.y = 0;
    anchor.visible = true;
    anchor.hold('mic_walk');
    d.shot({ pos: L(-3.5, 27.5, 2.4), look: L(-3, 38, 1.6), fov: 50 }, 0);
    anchor.walkTo(top.x, top.z, 1.0);
    anchor.floor = (x, z) => Math.min(1, Math.hypot(x - foot.x, z - foot.z) / Math.hypot(top.x - foot.x, top.z - foot.z)) * stageY;
    await d.until(() => !anchor.walking);
    anchor.floor = () => stageY;
    anchor.walkTo(atMic.x, atMic.z, 1.2);
    await d.until(() => !anchor.walking);
    anchor.faceTowards(L(0.6, 20).x, L(0.6, 20).z);
    anchor.hold('mic_talk', 0.9);
    d.shot({ pos: L(1.6, 31.2, 2.0), look: L(0.6, STAGE_F0 + 1.3, 2.6), fov: 38 }, 0);
    await d.say('anchor', anchor.face, 'swagat');
    // Sharma ji takes it, the crowd clapping
    void playSfx('applause', 0.9, 4);
    d.shot({ pos: L(3.4, 35.0, 1.5), look: L(1.9, 32.4, 1.05), fov: 40 }, 0);
    sharma.face.talking = false;
    await d.wait(2.4);
    d.shot({ pos: L(1.6, 31.2, 2.0), look: L(0.6, STAGE_F0 + 1.3, 2.6), fov: 38 }, 0);
    await d.say('anchor', anchor.face, 'bips_intro');
    void playSfx('applause', 1, 5);
    // the anchor steps aside to the stage's left end; Bips comes down to the front, the spots find her, the music
    const aside = L(5.8, STAGE_F0 + 1.0, stageY);
    anchor.walkTo(aside.x, aside.z, 1.2);
    lightsUp(true);
    music.start();
    c.audience.stand(true);
    bips.lookAt(null);
    dancing = true;
    d.shot({ pos: L(-1.5, 22, 3.0), look: L(0, 38.5, 2.2), fov: 44 }, 0, park.inward.clone().multiplyScalar(0.6));
    await d.wait(4.5);
    d.shot(d.front(bips, { dist: 3.2, side: 0.6, drop: 0.5, fov: 40 }), 0);
    await d.wait(2.5);
    // the crowd on its feet; Lallan watching
    d.shot({ pos: L(-6, 19, 2.6), look: L(4, 27, 1.2), fov: 54 }, 0);
    await d.wait(2.5);
  });
  // (skipped: everything as the scene leaves it)
  restAside();
  lightsUp(true);
  if (!music.running) music.start();
  c.audience.stand(true);
  dancing = true;

  // ---- mission 4: the barrier
  await d.scene(async () => {
    const me = L(4.0, 34.9);                      // (in the clear between the sofas and the stage)
    ramu.standUp(me.x, me.z, 0);
    ramu.faceTowards(bahubali.position.x, bahubali.position.z);
    const v = bahubali;
    v.faceTowards(ramu.position.x, ramu.position.z);
    v.lookAt(ramu);
    d.shot(d.front(v, { dist: 2.2, side: 0.6, drop: 0.25, fov: 40 }), 0);
    await d.say('bahubali', v.face, 'bb_barrier');
    v.lookAt(null);
    v.faceTowards(L(3.3, 20).x, L(3.3, 20).z);
    d.shot(d.front(ramu, { dist: 2.0, side: 0.6, drop: 0.2, fov: 40 }), 0);
    await d.say('lallan', ramu.face, 'ji_bhaiya_b');
  });
  const jumpers = new Jumpers(c.fans, ramu);
  jumpers.points = jumpPoints(L);
  if (import.meta.env.DEV) (window as unknown as { __jj: unknown }).__jj = jumpers;
  jumpers.onThrow = () => void playSfx('thud', 0.8);
  jumpers.onReach = () => void playSfx('boo', 0.35, 1.2);
  let on = false;
  d.frame.add((dt) => { if (on) jumpers.update(dt); });
  ramu.punchClip = 'shove';
  for (;;) {
    jumpers.reset();
    on = true;
    let left = BARRIER_SECS, failed = false;
    const tick = (dt: number) => {
      left -= dt;
      const k = 1 - left / BARRIER_SECS;               // they come faster as it goes on
      jumpers.most = k < 0.3 ? 2 : k < 0.65 ? 3 : 4;
      jumpers.every = 4.2 - k * 2;
      pressure(t('cc.barrier', { n: jumpers.reached, max: REACHED_MAX, s: Math.max(0, Math.ceil(left)) }), jumpers.reached / REACHED_MAX);
      if (jumpers.reached >= REACHED_MAX) failed = true;
    };
    d.frame.add(tick);
    const at = L(0, 26);
    await d.mission(4, 'm.s2.barrier', [{ at: [at.x, at.z], hint: 'm.s2.barrier.h1', done: () => left <= 0 || failed }]);
    d.frame.delete(tick);
    pressure(null);
    if (!failed) break;
    hooks.note('fail.s2.barrier');
    jumpers.clear();
    await d.wait(1.5);
  }
  jumpers.clear();
  on = false;
  ramu.punchClip = 'punch';
  hooks.step(5);
  void playSfx('applause', 0.6, 3);
  hooks.note('story.s2.part2c');
  void sharma;
  await stage2e(d, ramu, park, world, hooks, c, show);
}

/** the show's power: off all at once (the cut cable), back on (it's joined) */
export interface Show {
  blackout(): void;
  restore(): void;
  /** the show over (the daakus): the music off, the follow spots off, Bips stops dancing; the venue's lights stay */
  stop(): void;
  anchor: Person;
}

/** where the people outside the barrier climb it: along its sides by the seating, and at the front by the gap */
function jumpPoints(L: L): JumpPoint[] {
  const out: JumpPoint[] = [];
  for (const f of [18, 24, 30]) {
    // the stage's left (+x), the barrier at 16.5; the stage's right (-x), at -15 (bsVenue.ts BARRIER)
    out.push({ out: L(17.2, f), in: L(15.8, f), from: L(19.8, f + 1), run: [L(12.2, f), L(7.6, 35.3)] });
    out.push({ out: L(-15.7, f), in: L(-14.3, f), from: L(-18.4, f + 1), run: [L(-12.0, f), L(-7.8, 35.3)] });
  }
  for (const x of [-8, 8]) {
    const s = Math.sign(x);
    out.push({ out: L(x, 11.8), in: L(x, 13.2), from: L(x, 9.6), run: [L(s * 0.5, 13.8), L(s * 0.5, 31.0), L(s * 0.4, 35.3)] });
  }
  return out;
}

/** a beam's cone: its tip at the origin, opening along -y to 1 m (scaled to its length) */
export function beamGeometry(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.1, 0.75, 1, 28, 1, true).translate(0, -0.5, 0);
}

/** additive light in the air: bright along its axis as seen, soft at its edges, fading away from the lamp */
export function beamMat(color: string, strength = 0.32): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, strength: { value: strength } },
    vertexShader: `
      varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main() {
        vAlong = -position.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float strength;
      varying float vAlong; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
        float a = edge * (1.0 - 0.6 * clamp(vAlong, 0.0, 1.0)) * strength;
        gl_FragColor = vec4(color * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

const _dir = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);
/** a beam from where it hangs to `at` (a little past, onto the floor behind her) */
export function aimBeam(b: THREE.Mesh, at: THREE.Vector3): void {
  _dir.subVectors(at, b.position);
  const len = _dir.length() * 1.08;
  b.quaternion.setFromUnitVectors(_down, _dir.normalize());
  b.scale.set(1, len, 1);
}
