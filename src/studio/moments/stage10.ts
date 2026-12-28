import type { Moment } from './types';

/*
 stage 10, "Kachehri": every motion in the order the stage plays it (src/game/story/stage10.ts).
*/

const SRI = 'shreeniwas_rig', L = 'ramu_adult_rig', AUN = 'aunty_rig', RAMU = 'ramu_rig', UNC = 'uncle_rig', SEC = 'security_rig';

export const STAGE10: Moment[] = [
  { id: 's10.door.talk', cat: 'talk', name: "The family at the door", when: "The opening",
    who: [{ name: "Wife", rig: AUN, clip: "idle", loop: true }, { name: "Srinivas", rig: SRI, clip: "idle", loop: true }, { name: "Ramu", rig: RAMU, clip: "idle", loop: true }],
    src: 'src/game/story/stage10.ts:168' },
  { id: 's10.lane.follow', cat: 'stand', name: "His wife and Ramu walk behind him", when: "Mission 1 and mission 2",
    who: [{ name: "Wife", rig: AUN, clip: "walk", loop: true }, { name: "Ramu", rig: RAMU, clip: "walk", loop: true }],
    code: "Every half second each is sent to a spot behind his shoulder.",
    src: 'src/game/story/stage10.ts:91' },
  { id: 's10.tirri.driver', cat: 'ride', name: "The tirri wala sits at the handlebars", when: "Mission 1",
    who: [{ name: "Tirri wala", rig: UNC, clip: "idle", loop: true }],
    code: "The rider code sets him on the seat by IK.",
    src: 'src/game/story/stage10.ts:69' },
  { id: 's10.tirri.haggle', cat: 'talk', name: "His wife beats the fare down", when: "Mission 1, at the tirri",
    who: [{ name: "Wife", rig: AUN, clip: "idle", loop: true }, { name: "Tirri wala", rig: UNC, clip: "idle", loop: true }],
    code: "No haggling gestures: mouths only.",
    src: 'src/game/story/stage10.ts:188' },
  { id: 's10.tirri.ride', cat: 'ride', name: "The three ride on the tirri's bench", when: "Mission 1",
    who: [{ name: "Srinivas", rig: SRI, clip: "sitting_talking", loop: true }, { name: "Wife", rig: AUN, clip: "sitting_talking", loop: true }, { name: "Ramu", rig: RAMU, clip: "sitting_talking", loop: true }],
    code: "Nobody climbs on: a fade, then all three are seated on the bench as it drives off.",
    src: 'src/game/story/stage10.ts:84' },
  { id: 's10.court.sit', cat: 'sit', name: "The family and the public sit in the court room", when: "Mission 1, the court",
    who: [{ name: "Srinivas", rig: SRI, clip: "sitting_talking", loop: true }, { name: "Wife", rig: AUN, clip: "sitting_talking", loop: true }, { name: "Ramu", rig: RAMU, clip: "sitting_talking", loop: true }, { name: "Public", rig: UNC, clip: "sitting_talking", loop: true }],
    src: 'src/game/story/stage10.ts:127' },
  { id: 's10.court.dock', cat: 'stand', name: "Lallan stands in the dock, a policeman beside him", when: "Mission 1, the court",
    who: [{ name: "Lallan", rig: L, clip: "idle", loop: true }, { name: "Policeman", rig: SEC, clip: "guard_stand", loop: true }],
    src: 'src/game/story/stage10.ts:132' },
  { id: 's10.court.rise', cat: 'stand', name: "All rise as the judge walks in and sits", when: "Mission 1, the court",
    who: [{ name: "Judge", rig: UNC, clip: "walk", loop: true }, { name: "Judge", rig: UNC, clip: "sitting_talking", loop: true }, { name: "Wife", rig: AUN, clip: "idle", loop: true }],
    code: "The sitters snap to standing and back; the judge wears the black shell.",
    src: 'src/game/story/stage10.ts:223' },
  { id: 's10.court.verdict', cat: 'talk', name: "The judge reads the sentence", when: "Mission 1, the court",
    who: [{ name: "Judge", rig: UNC, clip: "sitting_talking", loop: true }],
    code: "No gavel: a thud is heard.",
    src: 'src/game/story/stage10.ts:234' },
  { id: 's10.hug', cat: 'talk', name: "Lallan cries in his mother's arms", when: "Mission 2, the court",
    who: [{ name: "Lallan", rig: L, clip: "idle", loop: true }, { name: "Wife", rig: AUN, clip: "idle", loop: true }],
    code: "No hugging clip: the code puts each one's hands on the other's back by IK; neither bows the head or shakes.",
    src: 'src/game/story/stage10.ts:138' },
  { id: 's10.taken', cat: 'stand', name: "The police walk Lallan away", when: "Mission 2, the court",
    who: [{ name: "Lallan", rig: L, clip: "walk", loop: true }, { name: "Policeman", rig: SEC, clip: "walk", loop: true }],
    code: "Nobody holds his arm.",
    src: 'src/game/story/stage10.ts:278' },
  { id: 's10.home', cat: 'stand', name: "The family walks to the door", when: "Mission 2",
    who: [{ name: "Srinivas", rig: SRI, clip: "walk", loop: true }, { name: "Wife", rig: AUN, clip: "walk", loop: true }, { name: "Ramu", rig: RAMU, clip: "walk", loop: true }],
    src: 'src/game/story/stage10.ts:296' },
];
