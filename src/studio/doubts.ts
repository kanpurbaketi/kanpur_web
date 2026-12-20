/*
 What Claude was not sure of while building the game, and what it assumed: shown in the studio's Notes tab, where each
 can be answered and marked. The answers are kept in the database by the id here; a new doubt is one more entry.
*/
export interface Doubt { id: string; topic: string; text: string }

export const DOUBTS: Doubt[] = [
  { id: 's3.cuts', topic: 'Stage 3', text: 'The ghat is about 600 m from the barrage, so the swim is cut twice: it starts 105 m from the boy, and after 80 m of the swim back it cuts to the ghat steps. Is that right, or should the whole distance be swum?' },
  { id: 's3.vans', topic: 'Stage 3', text: 'The three vans come up the road behind the ghat after the scene of the men getting in, not from the barrage itself. After the sickle throw the other two vans are gone for the rest of the stage. Should they come back?' },
  { id: 's3.fence', topic: 'Stage 3', text: 'When the van goes through the barrage railing, pieces fly but the railing stays whole. Should it leave a gap?' },
  { id: 's3.stub', topic: 'Stage 3', text: 'A small stub still hangs under the scooter behind the front wheel while it is ridden (the two stand legs are gone). Does it show enough to need removing?' },
  { id: 's3.boy', topic: 'Stage 3', text: 'If the boy is stuck for 2.5 s on his way to the scooter he is put at the scooter. Is that acceptable, or should he always walk it?' },
  { id: 's3.hard', topic: 'Stage 3', text: 'How hard should the chase be? My test player reached the first blockade at about half life, dodging bombs. Three bombs wreck the scooter.' },
  { id: 's4.cinema', topic: 'Stage 4', text: 'The ruined cinema is in the fork where the lane left of the stadium splits, and I named it "Jhankar Talkies" (made up). Is there a real place and name you had in mind?' },
  { id: 's4.arm', topic: 'Stage 4', text: 'During the phone call Lallan\'s free arm sticks straight up while he lies on the bed. It can now be fixed in the studio (the lying clip), or tell me the pose you want.' },
  { id: 's4.curve', topic: 'Stage 4', text: 'The curving bullet: press, swing, release; the bullet bends from where you pressed to where you let go, time slowed while held. Does it feel like what you meant? Only tested by script.' },
  { id: 's5.both', topic: 'Stage 5', text: 'Your script says the last hit makes "the burglar" fly through the glass. I made both fly, one after the other. Should only one?' },
  { id: 's5.read', topic: 'Stage 5', text: 'There is one punch and one kick animation. The other hand is a mirror, and a waist blow is the same punch with the body bent. Head and waist may be hard to tell apart at speed with no hints. Should I make separate animations (or will you, in the studio)?' },
  { id: 's5.gutka', topic: 'Stage 5', text: 'The gutka is not really clapped between the hands: he reaches in his pocket, three slaps are heard, he puts it in his mouth. A clapping animation is needed. Shall I add one from Mixamo, or will you pose it in the studio?' },
  { id: 's5.spit', topic: 'Stage 5', text: 'There is no spitting animation for Srinivas: the spit is drawn and the thief reacts. Wanted?' },
  { id: 'lines', topic: 'Words', text: 'I added lines of my own to stages 3, 4 and 5 (listed in my reports; all in src/i18n.ts). Tell me which to change or drop. None of the new lines has a voice recording.' },
  { id: 'edge', topic: 'All stages', text: 'The stage boundary is the edge of each area\'s map (for stage 3 about 2.6 by 4 km), not a tighter fence round each stage\'s own route. Do you want it tighter per stage?' },
  { id: 'open', topic: 'All stages', text: 'Stages 1 to 5 are open to every player, with no unlocking. Is that right for now?' },
  { id: 'cars', topic: 'Cars', text: 'Cars are damaged only in crashes the player\'s vehicle is part of; traffic never crashes by itself. Bumpers, doors and windscreens do not come off: damage is dents, lamps, flying bits and smoke. Is more wanted?' },
  { id: 'fall', topic: 'Falling', text: 'A fall under about 3 m does not hurt; 6 m takes about a quarter of his life; 12 m most of it. Right numbers?' },
  { id: 'studio.remove', topic: 'Studio', text: 'An animation the game was built with cannot be removed, only changed or put back: the game\'s code plays it by name. Animations made in the studio can be removed. Is that what you meant by "remove"?' },
  { id: 'studio.new', topic: 'Studio', text: 'A new animation made in the studio is given to every body, but nothing plays it until a story or a scene names it. Tell me where each new one should be used and I will wire it.' },
  { id: 'studio.scope', topic: 'Studio', text: 'By default a changed animation goes to every character (they share one skeleton). It can be kept to one character instead. Is "everyone" the right default?' },
  { id: 'studio.scenes', topic: 'Studio', text: 'Only the ATM fight is a scene so far. Which scenes do you want next (the gun scene with Pappu, the sickle catch on the scooter, the poets\' stage, the river rescue)?' },
  { id: 'branch', topic: 'Project', text: 'The branch is still called stage2-vicky. Rename it to stage2-lallan, here and on GitHub?' },
  { id: 'kanpur.parts', topic: 'Kanpur', text: 'All 249 parts of the city are now built and open in Places, each about 1.2 km square, and in free roam walking into a part\'s edge goes on to the next. The whole city is not one seamless map: the page reloads at each edge. Is that acceptable for now?' },
  { id: 'kanpur.landmarks', topic: 'Kanpur', text: 'The known places (JK Temple, Green Park, Lal Imli, Kanpur Central, the churches, malls, parks...) are built from simple shapes of the right kind, size and colour, standing where the real ones stand. They are outsides only (nobody goes in) and are not exact copies. Tell me which ones matter most and I will model those closely from photographs.' },
  { id: 'kanpur.roads', topic: 'Kanpur', text: 'About 34 parts on the fringes (mostly across the Ganga: Shuklaganj, Magarwara, the villages) have buildings on the map but almost no roads, because OpenStreetMap has none there. They can be walked but have no traffic. Should I lay village lanes between the houses myself?' },
  { id: 'kanpur.missing', topic: 'Kanpur', text: 'The Cantonment has too few mapped buildings to be a part, so the Kanpur Memorial Church and the Cawnpore Club have no part to stand in. Should I add those parts anyway?' },
  { id: 'kanpur.sources', topic: 'Kanpur', text: 'I used OpenStreetMap, Overture building outlines, Wikipedia and photographs on Wikimedia Commons. I did not use Google Street View or Google 3D tiles (their terms forbid it), and I cannot watch YouTube videos, only read their titles and descriptions. If you have your own photographs or videos of a place, put them in a folder and I will model from them.' },
  { id: 'kanpur.real', topic: 'Kanpur', text: 'Real places are named as they are; shop names, brands and phone numbers are made up, and no real person\'s face or political banner is shown. Is there any real shop or landmark you do want by name?' },
];
