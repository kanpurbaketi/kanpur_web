/*
 The game's stages. Stages 1-10 are open to every player (api/_lib/users.ts OPEN_STAGES); the admin opens others for a player (admin.html → Players).
 Only the built ones can be played: an unlocked stage that isn't built yet says so.
 Titles, descriptions and goals are i18n keys (stage.<n>.title / .desc / .goal).
*/

export interface Stage {
  n: number;
  built: boolean;
  /** the part of Kanpur it plays in */
  area?: string;
  /** who is played: Ramu as a teenager (stage 1) or grown up (stage 2's Lallan is the grown-up Ramu model) */
  player?: 'teen' | 'adult' | 'srinivas';
  /** the name on the life bar and in the knockout line */
  lead?: 'ramu' | 'lallan' | 'srinivas';
  /** 18: an "18+" tag on its card, and a one-time "I am 18 or older" before it starts (src/ui/shell.ts ageCheck) */
  rating?: 18;
  /** its parts' areas, when it moves on to another (part 1 the first; ?part=2 the second) */
  parts?: string[];
  /** how many missions its introduction lists (stage.<n>.step1..) */
  steps?: number;
}

export const STAGE_COUNT = 10;

/** stage 2: plans/11-stage2-lallan.md (part 1 still being built: it ends at the park's gate) */
const BUILT: Record<number, Omit<Stage, 'n'>> = {
  1: { built: true, area: 'moti_jheel', player: 'teen', lead: 'ramu', steps: 11 },
  2: { built: true, area: 'harsh_nagar', player: 'adult', lead: 'lallan', rating: 18, steps: 12 },
  // stage 3: plans/14-stage3-srinivas.md (being built: Atal Ghat and the Ganga barrage, Srinivas the player)
  3: { built: true, area: 'atal_ghat', parts: ['atal_ghat', 'harsh_nagar'], player: 'srinivas', lead: 'srinivas', steps: 3 },
  // stage 4: Lallan and Pappu at the ruined cinema (src/game/story/stage4.ts): Harsh Nagar by day, the pistol, the bullets he can curve;
  // then Bips (stage4b.ts): a stolen Bullet, the police, the chai, the ride home
  4: { built: true, area: 'harsh_nagar', player: 'adult', lead: 'lallan', steps: 10 },
  // stage 5: Srinivas and the ATM (src/game/story/stage5.ts): Harsh Nagar and Arya Nagar by day, the two thieves, his fist fight;
  // then his day's work (stage5c.ts): lifeguard at Atal Ghat into the evening (part 2), bouncer at a pub by night (part 3), home
  5: { built: true, area: 'harsh_nagar', parts: ['harsh_nagar', 'atal_ghat', 'harsh_nagar'], player: 'srinivas', lead: 'srinivas', steps: 6 },
  // stage 6: Lallan and the minister (src/game/story/stage6.ts): the bungalow, the dark room, the errand; the opposition's rally in
  // Sisamau Bazar, the cake, the fight from behind it, the chase through the gullies, the lock-up (src/world/ministerSites.ts)
  6: { built: true, area: 'harsh_nagar', player: 'adult', lead: 'lallan', steps: 5 },
  // stage 7: Ramu's school day (src/game/story/stage7.ts): Srinivas drops him at the sarkari school; with his friend to Sunita's
  // convent, Rahul chased down on a cycle, the love letter, the pipe up to her balcony, back to school (src/world/schoolSites.ts)
  7: { built: true, area: 'harsh_nagar', player: 'teen', lead: 'ramu', steps: 7 },
  // stage 8: the mela by Moti Jheel at night (src/game/story/stage8.ts): Srinivas's dinner, the two calls, the ride to the mela,
  // Ramu tied at the well of death, the minister on the stage (part 1, Srinivas); the bullet Lallan stops in the air (part 2, Lallan)
  8: { built: true, area: 'moti_jheel', parts: ['moti_jheel', 'moti_jheel'], player: 'srinivas', lead: 'srinivas', steps: 4 },
  // stage 9: the same night at the mela (src/game/story/stage9.ts), in five parts, Lallan and Srinivas turn about: to the well under
  // fire; the gundas with their hands; the bike round the wall of death; the boxer; the eight shot off his father, the minister's shield
  9: { built: true, area: 'moti_jheel', parts: ['moti_jheel', 'moti_jheel', 'moti_jheel', 'moti_jheel', 'moti_jheel'], player: 'adult', lead: 'lallan', steps: 6 },
  // stage 10: the court (src/game/story/stage10.ts): a tirri from the lane, the judge, two years; home
  10: { built: true, area: 'harsh_nagar', player: 'srinivas', lead: 'srinivas', steps: 2 },
};

export const STAGES: Stage[] = Array.from({ length: STAGE_COUNT }, (_, i) => ({ n: i + 1, ...(BUILT[i + 1] ?? { built: false }) }));

export const stage = (n: number): Stage | undefined => STAGES.find((s) => s.n === n);

/** the area a stage's part plays in (part 1: its own) */
export const partArea = (s: Stage, part: number): string | undefined => s.parts?.[part - 1] ?? s.area;
/** the part a test start (from) begins in (stage 3: from 8, home, is part 2; stage 5: from 6 the ghat, part 2, from 7 the pub, part 3) */
export const partOf = (n: number, from: number): number => (n === 3 && from >= 8 ? 2 : n === 5 && from >= 7 ? 3 : n === 5 && from === 6 ? 2 : n === 8 && from >= 6 ? 2 : n === 9 ? Math.min(5, Math.max(1, from)) : 1);
/** the test start a part begins at (the page sent on to it in a test keeps being a test) */
export const partFrom = (n: number, part: number): number => (n === 3 ? 8 : n === 5 ? (part === 2 ? 6 : 7) : n === 8 && part === 2 ? 6 : n === 9 ? part : 1);
/** the stages played in more than one part (?part=N) */
export const MULTI_PART = new Set([3, 5, 8, 9]);

/**
 The Testing menu (development only): where a stage can be started, by mission. `from` goes in the URL (?debug&stage=
 &from=); `n` is the mission shown, `key` its title, `sub` a note (a second start within the same mission).
*/
export interface TestStart { from: number; n: number; key: string; sub?: string }
export const TEST_STARTS: Record<number, TestStart[]> = {
  1: [
    { from: 1, n: 1, key: 'm.s1.food' }, { from: 2, n: 2, key: 'm.s1.gate' }, { from: 3, n: 3, key: 'm.s1.way' },
    { from: 4, n: 4, key: 'm.s1.stage' }, { from: 5, n: 5, key: 'm.s1.seat' }, { from: 6, n: 6, key: 'm.s1.run' },
    { from: 7, n: 7, key: 'm.s1.flee' }, { from: 8, n: 8, key: 'm.s1.wheel' }, { from: 9, n: 9, key: 'm.s1.hold' },
    { from: 10, n: 10, key: 'm.s1.kuan' }, { from: 11, n: 11, key: 'm.s1.girl' },
  ],
  2: [
    { from: 1, n: 1, key: 'm.s2.paan' }, { from: 2, n: 2, key: 'm.s2.park' }, { from: 3, n: 3, key: 'm.s2.power' }, { from: 4, n: 3, key: 'm.s2.gate' }, { from: 5, n: 3, key: 'm.s2.bips' }, { from: 6, n: 4, key: 'm.s2.barrier' }, { from: 7, n: 5, key: 'm.s2.gen2' }, { from: 8, n: 6, key: 'm.s2.save' }, { from: 9, n: 6, key: 'm.s2.arch' }, { from: 10, n: 7, key: 'm.s2.chase' }, { from: 11, n: 8, key: 'm.s2.stadium' }, { from: 12, n: 9, key: 'm.s2.pa' }, { from: 13, n: 9, key: 'm.s2.end' },
  ],
  3: [{ from: 1, n: 1, key: 'm.s3.kid', sub: 'test.s3.opening' }, { from: 2, n: 1, key: 'm.s3.kid' }, { from: 3, n: 2, key: 'm.s3.ride' }, { from: 4, n: 2, key: 'm.s3.ride', sub: 'test.s3.barrier' }, { from: 5, n: 2, key: 'm.s3.ride', sub: 'test.s3.sickle' }, { from: 6, n: 2, key: 'm.s3.ride', sub: 'test.s3.ramp' }, { from: 7, n: 2, key: 'm.s3.ride', sub: 'test.s3.thana' }, { from: 8, n: 3, key: 'm.s3.home' }],
  4: [{ from: 1, n: 1, key: 'm.s4.stadium', sub: 'test.s4.opening' }, { from: 2, n: 1, key: 'm.s4.stadium' }, { from: 3, n: 2, key: 'm.s4.cinema' }, { from: 4, n: 3, key: 'm.s4.practice' }, { from: 5, n: 3, key: 'm.s4.practice', sub: 'test.s4.moving' }, { from: 6, n: 3, key: 'm.s4.practice', sub: 'test.s4.thrown' }, { from: 7, n: 4, key: 'm.s4.curve' }, { from: 8, n: 5, key: 'm.s4.home' }, { from: 9, n: 6, key: 'm.s4.steal' }, { from: 10, n: 7, key: 'm.s4.bips' }, { from: 11, n: 8, key: 'm.s4.chase' }, { from: 12, n: 8, key: 'm.s4.chase', sub: 'test.s4.chai' }, { from: 13, n: 9, key: 'm.s4.gang', sub: 'test.s4.gang' }, { from: 14, n: 10, key: 'm.s4.trip' }],
  5: [{ from: 1, n: 1, key: 'm.s5.atm', sub: 'test.s5.opening' }, { from: 2, n: 1, key: 'm.s5.atm' }, { from: 3, n: 1, key: 'm.s5.atm', sub: 'test.s5.inside' }, { from: 4, n: 2, key: 'm.s5.fight' }, { from: 5, n: 3, key: 'm.s5.ghat' },
    { from: 6, n: 3, key: 'm.s5.ghat', sub: 'test.s5.ghat' }, { from: 7, n: 4, key: 'm.s5.door', sub: 'test.s5.pub' }, { from: 8, n: 4, key: 'm.s5.door' }, { from: 9, n: 5, key: 'm.s5.gang' },
    { from: 10, n: 6, key: 'm.s5.home' }],
  6: [{ from: 1, n: 1, key: 'm.s6.bungalow', sub: 'test.s6.opening' }, { from: 2, n: 1, key: 'm.s6.bungalow', sub: 'test.s6.gate' }, { from: 3, n: 2, key: 'm.s6.rally' },
    { from: 4, n: 2, key: 'm.s6.rally', sub: 'test.s6.arrive' }, { from: 5, n: 3, key: 'm.s6.cake' }, { from: 6, n: 3, key: 'm.s6.cake', sub: 'test.s6.wheel' },
    { from: 7, n: 4, key: 'm.s6.fight', sub: 'test.s6.cut' }, { from: 8, n: 4, key: 'm.s6.fight' }, { from: 9, n: 5, key: 'm.s6.chase' }, { from: 10, n: 5, key: 'm.s6.chase', sub: 'test.s6.end' }],
  7: [{ from: 1, n: 1, key: 'm.s7.school', sub: 'test.s7.opening' }, { from: 2, n: 1, key: 'm.s7.school', sub: 'test.s7.gate' }, { from: 3, n: 2, key: 'm.s7.convent' },
    { from: 4, n: 3, key: 'm.s7.rahul', sub: 'test.s7.bell' }, { from: 5, n: 3, key: 'm.s7.rahul', sub: 'test.s7.chase' }, { from: 6, n: 3, key: 'm.s7.rahul', sub: 'test.s7.caught' },
    { from: 7, n: 4, key: 'm.s7.letter' }, { from: 8, n: 5, key: 'm.s7.society' }, { from: 9, n: 6, key: 'm.s7.pipe' }, { from: 10, n: 6, key: 'm.s7.pipe', sub: 'test.s7.out' },
    { from: 11, n: 7, key: 'm.s7.back' }, { from: 12, n: 7, key: 'm.s7.back', sub: 'test.s7.end' }],
  8: [{ from: 1, n: 1, key: 'm.s8.mela', sub: 'test.s8.dinner' }, { from: 2, n: 1, key: 'm.s8.mela', sub: 'test.s8.gate' }, { from: 3, n: 2, key: 'm.s8.kuan', sub: 'test.s8.lallan' },
    { from: 4, n: 2, key: 'm.s8.kuan' }, { from: 5, n: 3, key: 'm.s8.stage' }, { from: 6, n: 4, key: 'm.s8.bullet' }],
  9: [{ from: 1, n: 1, key: 'm.s9.well' }, { from: 2, n: 2, key: 'm.s9.hands' }, { from: 3, n: 3, key: 'm.s9.wall' }, { from: 4, n: 4, key: 'm.s9.boxer' },
    { from: 5, n: 5, key: 'm.s9.save' }, { from: 6, n: 6, key: 'm.s9.shield' }],
  10: [{ from: 1, n: 1, key: 'm.s10.court' }, { from: 2, n: 1, key: 'm.s10.court', sub: 'test.s10.court' }],
};
