import * as THREE from 'three';
import { t } from '../../i18n';
import type { Ramu } from '../../player/ramu';
import { progress } from '../../ui/progress';
import { makeActors } from '../../world/actors';
import type { BsPark } from '../../world/bsPark';
import { SPOT } from '../../world/bsVenue';
import type { HandProp } from '../../world/handProp';
import { nightLevel, setNightLevel } from '../../world/night';
import { Person } from '../../world/person';
import { Smoke } from '../../world/smoke';
import type { Director } from './director';
import { Engine } from './sfx';
import { seatAudience, stage2c } from './stage2c';
import type { StoryHooks } from './stage1';

/*
 Stage 2, part 2 (plans/12-stage2-part2.md): the programme at Brijendra Swaroop Park. Built so far:
   the PA      (beats 13-14) inside the arch as Lallan comes in: where the generator room is, Bips at seven, Sharma ji after
   mission 3   the power: in at the gate, the staff gap, between the two kanats to the generator room (src/world/
               bsVenue.ts); three jobs, each on E with a ring filling: the fuses on the panel board, the cable joint
               outside the door, the generator's start (it coughs, catches and runs: its throb, its exhaust's smoke). The
               baksa goes down at the door and stays there
   the evening (beat 16) a time-lapse over the venue: the light goes from afternoon to dusk to night, the floods and the
               bulb strings come on (night.ts setNightLevel)
   mission 3   then, back to the venue's outer gate for the guests (beat 17)
 Test starts: from 3, the PA (part 1's arrival skipped); from 4, the night, at the generator room's door; from 5, the
 guests (src/game/story/stage2c.ts).
*/

/** the baksa, as part 1 leaves it: in his left hand */
export interface Baksa { mesh: THREE.Object3D; held: HandProp }

type Job = 'fuse' | 'cable' | 'genset';
const JOBS: Job[] = ['fuse', 'cable', 'genset'];
/** each job: where he stands and what he faces, his clip, how long; its shot (venue frame: x, f, height) */
const JOB: Record<Job, { spot: { stand: readonly [number, number]; face: readonly [number, number] }; clip: string; secs: number; cam: [number, number, number]; look: [number, number, number] }> = {
  fuse: { spot: SPOT.panel, clip: 'pick_lock', secs: 4.5, cam: [-25.0, 45.2, 1.75], look: [-23.7, 46.7, 1.35] },
  cable: { spot: SPOT.cable, clip: 'pick_low', secs: 4, cam: [-21.85, 43.5, 1.5], look: [-22.45, 45.6, 0.35] },
  genset: { spot: SPOT.genset, clip: 'pick_start', secs: 2.5, cam: [-23.95, 47.45, 1.85], look: [-25.7, 45.4, 1.0] },
};

export async function stage2b(d: Director, ramu: Ramu, park: BsPark, world: THREE.Object3D, baksa: Baksa, hooks: StoryHooks, from: number, crew: Person[] = []): Promise<void> {
  const v = park.venue;
  /** the venue's frame: x across (the park's +x, to the left going in), f in from the gate */
  const L = (x: number, f: number, y = 0) => park.at(f, x, y);
  const near = (p: THREE.Vector3, r: number) => () => Math.hypot(ramu.position.x - p.x, ramu.position.z - p.z) < r;

  // the generator: its sound (louder as he nears it) and its exhaust's smoke while it runs
  const engine = new Engine(), smoke = new Smoke();
  world.add(smoke.points);
  const exhaust = L(SPOT.exhaust[0], SPOT.exhaust[2], SPOT.exhaust[1]);
  let puff = 0;
  d.frame.add((dt) => {
    if (engine.running) {
      const dist = Math.hypot(ramu.position.x - exhaust.x, ramu.position.z - exhaust.z);
      engine.level = 0.5 * Math.max(0, 1 - dist / 55) ** 2;
      if ((puff -= dt) <= 0) { smoke.emit(exhaust.x, exhaust.y, exhaust.z, 0.22, 0.15, 0.05); puff = 0.14; }
    }
    smoke.update(dt);
  });

  // the tent house's men go home as it gets dark
  d.frame.add(() => { if (nightLevel.value > 0.7) for (const w of crew) w.visible = false; });

  // the PA: inside the arch, at the metal detectors, all evening
  const [pa] = await makeActors('pa', 1);
  const paHome = L(1.3, 7.4);
  const paPerson = new Person(pa, paHome.x, 0, paHome.z, 0);
  paPerson.faceTowards(L(0, 0).x, L(0, 0).z);
  world.add(pa.root);
  d.frame.add((dt) => paPerson.update(dt));

  if (from <= 3) {
    await paScene(d, ramu, park, paPerson);
    // mission 3: the power
    let done = 0, busy = false;
    const next = () => JOBS[done] as Job | undefined;
    const spotOf = (j: Job) => L(JOB[j].spot.stand[0], JOB[j].spot.stand[1]);
    d.prompt = {
      key: () => `act.s2.${next() ?? 'genset'}`,
      when: () => { const j = next(); return !busy && !!j && near(spotOf(j), 0.9)(); },
      act: () => {
        const j = next();
        if (!j || busy) return;
        busy = true;
        void job(d, ramu, j, park, done === 0 ? () => putDown(baksa, world, ramu, L(SPOT.baksa[0], SPOT.baksa[1])) : null, j === 'genset' ? engine : null)
          .then(() => { done++; busy = false; });
      },
    };
    await d.mission(3, 'm.s2.power', [
      { at: [v.staffGap.x, v.staffGap.z], hint: 'm.s2.power.h1', done: near(v.genDoor, 3) },
      { at: [v.genDoor.x, v.genDoor.z], hint: 'm.s2.power.h2', done: () => done >= JOBS.length && !busy },
    ]);
    d.prompt = null;
    await d.scene(async () => {
      d.shot(d.front(ramu, { dist: 2.2, side: 0.8, drop: 0.2, fov: 42 }), 0);
      await d.say('lallan', ramu.face, 'chalu');
    });
    await evening(d, ramu, park);
  } else {
    // the night test starts (4: at the generator room's door; 5: at the gate, the guests coming): the work done, the generator running, the box at the door, Lallan outside it
    putDown(baksa, world, ramu, L(SPOT.baksa[0], SPOT.baksa[1]));
    void engine.start();
    setNightLevel(1);
    v.setLights(true);
  }
  // the audience in their seats, the poor crowd standing round them
  const audience = seatAudience(park, world);
  if (from <= 4) {
    ramu.standUp(v.genDoor.x, v.genDoor.z, 0);
    ramu.faceTowards(v.staffGap.x, v.staffGap.z);
    ramu.yaw = ramu.facing;
    // mission 3 goes on: to the outer gate, for the guests
    await d.mission(3, 'm.s2.gate', [{ at: [v.outerGate.x, v.outerGate.z], hint: 'm.s2.gate.h1', done: near(v.outerGate, 2.5) }]);
    hooks.step(3);
  }
  await stage2c(d, ramu, park, world, hooks, paPerson, audience, from);
}

/**
 Beats 13-14: the PA comes out from the metal detectors to meet him under the arch: he's late; the generator room is on the
 stage's right, outside the inner kanat; Bips at seven, Sharma ji after her. "Ho jayega sir." The PA goes back to his
 place; Lallan has the run of it.
*/
async function paScene(d: Director, ramu: Ramu, park: BsPark, pa: Person): Promise<void> {
  const L = (x: number, f: number, y = 0) => park.at(f, x, y);
  const g = L(0.4, -2.2);
  ramu.standUp(g.x, g.z, 0);
  ramu.model.rotation.y = Math.atan2(-park.inward.x, -park.inward.z);
  const meet = L(0.5, 0.2);
  await d.scene(async () => {
    // over Lallan's shoulder, through the arch: the PA coming out to him
    d.shot({ pos: L(-0.6, -4.2, 1.75), look: L(0.8, 4, 1.5), fov: 44 }, 0);
    pa.walkTo(meet.x, meet.z, 1.4);
    await d.wait(2.6);
    pa.faceTowards(g.x, g.z);
    pa.lookAt(ramu);
    d.shot({ pos: L(-1.6, -1.6, 1.6), look: L(0.5, -0.5, 1.55), fov: 40 }, 0);
    await d.say('pa_live', pa.face, 'pa_aa');
    d.shot(d.front(ramu, { dist: 1.8, side: -0.5, drop: 0.2, fov: 38 }), 0);
    await d.say('lallan', ramu.face, 'bas');
    // the PA turns to show him: the stage's right, past the kanats
    d.shot({ pos: L(1.6, -2.6, 1.7), look: L(-0.4, 0.4, 1.5), fov: 44 }, 0);
    pa.gesture('give', 'show', 1.6);
    await d.say('pa_live', pa.face, 'pa_gen');
    await d.say('pa_live', pa.face, 'pa_shaam');
    d.shot(d.front(ramu, { dist: 1.7, side: 0.5, drop: 0.2, fov: 38 }), 0);
    await d.say('lallan', ramu.face, 'ho_jayega');
    pa.lookAt(null);
    pa.walkTo(L(1.3, 7.4).x, L(1.3, 7.4).z, 1.2);
    await d.wait(0.8);
  });
  // (skipped: the PA is back at his place at once)
  const home = L(1.3, 7.4);
  pa.place(home.x, home.z);
  pa.faceTowards(L(0, 0).x, L(0, 0).z);
  pa.lookAt(null);
  ramu.standUp(g.x, g.z, 0);
}

/** the baksa down on the ground at `at` (by the generator room's door): out of his hand, his arm free */
function putDown(b: Baksa, world: THREE.Object3D, ramu: Ramu, at: THREE.Vector3): void {
  b.held.holder(null);
  b.mesh.position.copy(world.worldToLocal(at.clone().setY(0)));
  b.mesh.rotation.set(0, ramu.facing + 0.4, 0);
  b.mesh.visible = true;
  ramu.carry = null;
}

/**
 One job: stood at its place facing it, his work clip held while the ring fills, framed by its own shot (the room is too
 small for the following camera); the generator's start, last, runs it. Skipped, the job is done at once.
*/
async function job(d: Director, ramu: Ramu, j: Job, park: BsPark, first: (() => void) | null, engine: Engine | null): Promise<void> {
  const J = JOB[j], L = (x: number, f: number, y = 0) => park.at(f, x, y);
  const stand = L(J.spot.stand[0], J.spot.stand[1]), face = L(J.spot.face[0], J.spot.face[1]);
  const ry = Math.atan2(-(face.x - stand.x), -(face.z - stand.z));
  first?.();
  ramu.sitAt(stand.x, 0, stand.z, ry, J.clip);
  const label = t(`job.s2.${j}` as Parameters<typeof t>[0]);
  await d.scene(async () => {
    d.shot({ pos: L(J.cam[0], J.cam[1], J.cam[2]), look: L(J.look[0], J.look[1], J.look[2]), fov: 50 }, 0);
    await d.tween(J.secs, (k) => progress(label, k));
    progress(null);
    if (engine) { await engine.start(); await d.wait(1.2); }
  });
  progress(null);
  if (engine && !engine.running) void engine.start();
  ramu.standUp(stand.x, stand.z, 0);
  ramu.faceTowards(face.x, face.z);
}

/**
 Beat 16: the evening. A time-lapse from high over the venue: the light goes from the afternoon's through dusk to night,
 the floods, the washes and the bulb strings coming on as it gets dark. Skipped, it is night with the lights on.
*/
async function evening(d: Director, ramu: Ramu, park: BsPark): Promise<void> {
  const L = (x: number, f: number, y = 0) => park.at(f, x, y);
  await d.scene(async () => {
    d.shot({ pos: L(-18.6, 10, 2.3), look: L(-5, 38, 2.6), fov: 58 }, 0, park.inward.clone().multiplyScalar(0.35));
    await d.tween(9, (k) => {
      setNightLevel(k);
      if (k > 0.62 && !park.venue.lightsOn) park.venue.setLights(true);
    });
    await d.wait(1.2);
  });
  setNightLevel(1);
  park.venue.setLights(true);
  void ramu;
}
