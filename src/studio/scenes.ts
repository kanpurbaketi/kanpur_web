import * as THREE from 'three';
import { AtmBooth } from '../world/atmBooth';
import type { Cat } from './moments/types';

/*
 The scenes the studio opens: who is in them, where each stands, and the moments ("beats") in which their animations
 meet: a blow and its block, a punch and the man taking it. A beat names the game's own clips, so changing a bone here
 changes the animation everywhere the game plays it. Where the people stand can be moved too; the game reads that for
 the scenes marked `wired`.
 A new scene is one more entry in SCENES.
*/

export interface Cast { id: string; name: string; file: string; at: [number, number]; face: number }
export interface Part { who: string; clip: string; mirror?: boolean; bend?: number; start?: number; loop?: boolean }
export interface Beat {
  id: string; name: string; note?: string; parts: Part[];
  /** a moment of the catalogue (moments/): its own people, its kind, when it is played, what the code adds, where in the code */
  cast?: Cast[]; cat?: Cat; when?: string; code?: string; src?: string;
}
export interface Built { cast: Cast[]; set?: THREE.Object3D; cam: { pos: THREE.Vector3; look: THREE.Vector3 } }
export interface SceneDef {
  id: string; name: string; note: string;
  /** the game uses where the people were moved to */
  wired: boolean;
  /** made from the catalogue of every motion (moments/): each moment brings its own people */
  catalogue?: boolean;
  build(): Built;
  beats: Beat[];
}
/** what the studio keeps about a scene: how far each person was moved from where the game puts him, and each part's start */
export interface SceneData { cast?: Record<string, { dx: number; dz: number; turn: number }>; parts?: Record<string, { start: number }> }

const facing = (from: THREE.Vector3, to: THREE.Vector3): number => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const SRINIVAS = 'models/shreeniwas_rig.glb', THIEF = 'models/daaku_member_rig.glb';
const two = (id: string, name: string, thief: Omit<Part, 'who'>, me: Omit<Part, 'who'>, note?: string): Beat => ({ id, name, note, parts: [{ who: 'thief', ...thief }, { who: 'me', ...me }] });

export const SCENES: SceneDef[] = [
  {
    id: 's5.fight', name: 'Stage 5: the fight in the ATM', wired: true,
    note: 'Srinivas with his back to the machines, a thief before him, the other waiting his turn. Each beat is one move of the fight as the game plays it. The second thief only waits here.',
    build() {
      const booth = new AtmBooth(null);
      booth.cut(true);                        // (seen from behind the back wall, as the fight is)
      const me = booth.at(0, 11.6), spot = booth.at(0.3, 10.45), wait = booth.at(1.9, 9.3);
      return {
        set: booth.group,
        cam: { pos: booth.at(0.95, 14.5, 2.1), look: booth.at(0.15, 10.6, 1.14) },
        cast: [
          { id: 'me', name: 'Srinivas', file: SRINIVAS, at: [me.x, me.z], face: booth.out },
          { id: 'thief', name: 'Thief (fighting)', file: THIEF, at: [spot.x, spot.z], face: facing(spot, me) },
          { id: 'thief2', name: 'Thief (waiting)', file: THIEF, at: [wait.x, wait.z], face: facing(wait, me) },
        ],
      };
    },
    beats: [
      { id: 'guard', name: 'On guard', parts: [{ who: 'thief', clip: 'fight_idle', loop: true }, { who: 'me', clip: 'fight_idle', loop: true }, { who: 'thief2', clip: 'fight_idle', loop: true }] },
      two('head_l', 'Blow at his head, from his left (Q)', { clip: 'punch' }, { clip: 'block', start: 0.1 }),
      two('head_r', 'Blow at his head, from his right (E)', { clip: 'punch', mirror: true }, { clip: 'block', mirror: true, start: 0.1 }, 'The mirrored punch and block: change them in the beat from his left.'),
      two('waist_l', 'Blow at his waist, from his left (A)', { clip: 'punch', bend: 0.62 }, { clip: 'block', start: 0.1 }, 'The same punch, the thief bent forward at the waist.'),
      two('waist_r', 'Blow at his waist, from his right (D)', { clip: 'punch', mirror: true, bend: 0.62 }, { clip: 'block', mirror: true, start: 0.1 }),
      two('legs', 'Kick at his legs (S)', { clip: 'kick' }, { clip: 'crouch', start: 0.1 }),
      two('not_blocked', 'A blow he does not block', { clip: 'punch' }, { clip: 'hit', start: 0.35 }),
      two('punch_r', 'His right punch (→)', { clip: 'hit', start: 0.3 }, { clip: 'punch' }),
      two('punch_l', 'His left punch (←)', { clip: 'hit', start: 0.3 }, { clip: 'punch', mirror: true }),
      two('kick', 'His straight kick (↑)', { clip: 'stomach_hit', start: 0.35 }, { clip: 'kick' }),
      two('spit', 'He spits in the thief\'s face (Space)', { clip: 'hit', start: 0.2 }, { clip: 'fight_idle', loop: true }, 'There is no spitting animation yet: the game shows the spit itself and the thief taking it.'),
      two('gun', 'The thief aims his gun', { clip: 'gun_aim', loop: true }, { clip: 'fight_idle', loop: true }),
      two('stopped', 'The thief\'s blow is stopped', { clip: 'hit2', start: 0.3 }, { clip: 'block' }),
      two('last', 'The last blow', { clip: 'fall', start: 0.3 }, { clip: 'punch' }, 'In the game the thief is then thrown through the glass door by code, not by an animation.'),
    ],
  },
];
