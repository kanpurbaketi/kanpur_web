/*
 Every motion in the game, listed for the studio (studio.html, Scenes): a person's clip in a scene, a thing he does to
 an object, a move of the player's, and the poses the code sets on the bones itself. One file per stage beside this
 one, and `common.ts` for what every stage has (walking, vehicles, the street's people).
 A moment's parts name the game's own clips, so changing one in the studio changes it wherever the game plays it.
*/

export const CATS = {
  stand: 'Standing and walking',
  talk: 'Talking and gestures',
  sit: 'Sitting and lying',
  fight: 'Fist fights',
  gun: 'Guns and throwing',
  hurt: 'Hits, falls and dying',
  move: 'Climbing, jumping, swimming',
  ride: 'Vehicles',
  object: 'Things in the hand',
  crowd: 'Crowds and bystanders',
} as const;
export type Cat = keyof typeof CATS;

/** one person in a moment */
export interface Who {
  /** who it is, as the studio names him ("Srinivas", "Thief") */
  name: string;
  /** his body's file in public/models, without .glb ("shreeniwas_rig") */
  rig: string;
  /** the clip he plays, as the rig names it */
  clip: string;
  loop?: boolean;
  /** the clip played for the other hand */
  mirror?: boolean;
  /** seconds into the moment that his clip starts */
  start?: number;
}

export interface Moment {
  /** unique: "s4.chai.slap" */
  id: string;
  cat: Cat;
  /** what happens, in a few plain words */
  name: string;
  /** when in the stage ("Mission 9, behind the counter") */
  when: string;
  /** the people, the first the one the moment is about; empty if the code sets the whole pose */
  who: Who[];
  /** what the code does on top of (or in place of) the clips: bones it turns, a thing put in the hand, a body thrown */
  code?: string;
  /** where it is in the code: "src/game/story/stage4b.ts:612" */
  src: string;
}
