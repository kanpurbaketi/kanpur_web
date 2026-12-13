# Stage 2, part 3: the chase to Palika Stadium

## Context
Part 2 is built (`plans/12-stage2-part2.md`). It ends at the gate:
- Lallan kills the three daakus covering the arch, and the leader drives off with Sharma ji in the Eeco.
- In slow motion, Lallan has three rounds to put a head shot through the rear glass.
- Behind the stopped Eeco, Sharma ji gives Lallan his Beretta, and Bips kisses him and walks off.

The user has rewritten the end (2026-12-07, their points 1–9). This plan replaces the slow-motion shot and the old end:
1. After the venue gunfight, Bips kisses Lallan and goes to hide behind the stage.
2. Lallan goes out to save Sharma ji. The daakus start the Eeco. A bike is parked nearby: Lallan rides it after the Eeco,
   up the lane toward Palika Stadium.
3. The Eeco breaks Palika Stadium's gate and drives in.
4. Lallan follows it inside.
5. **Mission:** the daakus there open fire. Lallan kills them all; then their leader comes, and Lallan kills him.
6. On the stadium's stand, Sharma ji's PA holds a gun on Sharma ji. Lallan has to shoot the PA.
7. Sharma ji gives Lallan his gun and leaves in his car. Mission passed.
8. Palika Stadium is to the left of the venue when you come out of its gate.
9. The stadium is built from the web and from the user's ten street photos.

## Where it is
The Harsh Nagar map (`public/data/harsh_nagar/map.json`) has no stadium. OpenStreetMap has nothing tagged for it
either: an Overpass query for `leisure=stadium|pitch|sports_centre` and the name "Palika" found nothing near the park.
From the user's photos, the map's footprints and the web, the layout is:
- **BS Park Lane** (OSM way 44135093) runs from the park's gate north-east, beside the metro's viaduct (the Orange Line
  rails). Coming out of the gate, left is up this lane. The user's photos 1–5 are taken along it: the viaduct on the
  right, and on the left a big open sand ground behind a low wall painted with murals and topped with black railings.
- **Gate 1** is about 290 m up the lane, at the junction under the viaduct (photos 6–7, 9). It has two steel bar
  gates with yellow V struts, a "GATE 1" board and curved stone-clad planters. The round civic logo sign is replaced with
  a made-up sunburst.
- **The indoor hall** is the map's 3,100 m² footprint at about (356, −503), 12.8 m high (photos 6, 7, 10):
  - a grey concrete ground floor with the gold "कानपुर नगर निगम" board;
  - an upper floor clad in steel, with yellow V struts across its face;
  - a white arc rising over the entrance;
  - a railed balcony walk.
  Web sources name "Palika Stadium and Brijendra Swaroop Park" together, and say the indoor sports complex is on the
  Palika Stadium campus.
- **The outdoor ground** is the open triangle north-west of the lane, between the lane and the road to the north (OSM way
  44135092). A news report on the renovation describes "a 120-metre radius with a three pitch center square" and "four
  level-1 floodlights". The space fits an outfield of about 60 m radius, not 120 m. On it:
  - a dusty grass oval, a boundary rope and a centre square of three pitches;
  - a concrete stand (pavilion) on its east side: terraces, a steel roof on columns, a railing along the front;
  - four floodlight masts, lit (it is night);
  - a sight screen.
- **Inside Gate 1**: a row of parked motorcycles under the viaduct, a green diesel generator and the guard's chair and
  table.

The map's small buildings inside the compound are taken out of the city build (as `isNagarNigam` does in stage 1).

## The script, beat by beat
| # | Beat | In the game |
|---|------|-------------|
| 31b | **The kiss** | After the venue gunfight (mission 6's first half), Bips runs to Lallan, kisses his cheek (the old end's lean-in) and says she will hide. She runs behind the stage and is gone. Lallan: *"Ab netaji."* |
| 32 | **The gate** | As now: the leader walks Sharma ji out in a headlock, and three men cover the arch. Lallan kills the three. Bips no longer follows him. |
| 33 | **The Eeco goes** | The leader shoves Sharma ji in and drives off up the lane. No slow motion. Lallan: *"Bike!"* A bike (a pulsar) stands at the kerb by the arch, unlocked. **Mission 7: "Follow the Eeco"**; E gets on the bike. |
| 34 | **The chase** | The Eeco drives a fixed line up BS Park Lane to Gate 1, about 290 m. Its speed eases off when Lallan falls behind and picks up when he is close, so the chase stays tight without being a race. A distance bar shows the gap. **Failed** if he is more than 70 m behind for 4 s, or if he leaves the lane's corridor; restart at the bike. |
| 35 | **Gate 1** | **Cutscene:** the Eeco rams the gate. Both leaves burst off their posts (a tween, then they lie on the ground), sparks, a crash. It drives in across the ground and stops by the stand. The leader drags Sharma ji out and up into the stand. |
| 36 | **Inside** | Lallan rides in through the broken gate (the cutscene ends with him at it, on the bike). **Mission 8: "Clear Palika Stadium"**. Seven daakus open fire from cover: behind the parked bikes, the generator, the sight screen, the stand's walls and the Eeco. This is the venue gunfight's AI (`Daakus.placed` with cover spots), with a count. Lallan shot down: failed, again from the gate on foot. |
| 37 | **The leader** | When the seven are down, the leader comes down from the stand, shooting. He takes 4 body hits or one head shot. Down: *"Khel khatam."* |
| 38 | **The PA** | **Cutscene:** up on the stand, Sharma ji's PA holds him in a headlock with a pistol at his temple (`headlock` from `hostages.ts`, the PA's own rig `pa`). PA: *"Sharma ji ki kursi ab meri hai, Lallan. Bandook neeche."* Sharma ji: *"Tum?! Itne saal..."* Then control comes back: **"Shoot the PA. Not Sharma ji!"** A 20 s timer. A bullet in Sharma ji, or the timer running out (the PA fires): failed, again from the start of this beat. A head shot or two body hits on the PA wins. |
| 39 | **The end** | Sharma ji comes down the stand's steps to Lallan. He gives Lallan his Beretta (the old end's give and take scene, moved here): *"Aaj se tum hamare aadmi ho."* His white SUV (the escort's car) drives in through the broken gate. He gets in, and it leaves. **Mission passed:** "Sharma ji is safe, and Lallan is his man now". |

Every cutscene can be skipped and lands in the same end state, as before.

### Lines (English and Hindi, in `src/i18n.ts`)
Drafts, for the user to edit:
- **Bips:** "Thank you, Lallan. I'll hide behind the stage. Go, save Sharma ji!" / "थैंक यू लल्लन। मैं स्टेज के पीछे छुप जाती हूँ। जाओ, शर्मा जी को बचाओ!"
- **Lallan:** "Now for netaji." / "अब नेताजी।"
- **Lallan:** "A bike!" / "बाइक!"
- **Lallan** (at the broken gate): "Palika Stadium..." / "पालिका स्टेडियम..."
- **The leader:** "Finish him!" / "ख़त्म करो इसे!"
- **Lallan** (the leader down): "Game over." / "खेल ख़त्म।"
- **The PA:** "Sharma ji's chair is mine now, Lallan. Gun down." / "शर्मा जी की कुर्सी अब मेरी है, लल्लन। बंदूक नीचे।"
- **Sharma ji:** "You?! All these years..." / "तुम?! इतने साल..."
- **Sharma ji:** the old end's gift line.
- **Sharma ji** (getting in): "Come and see me tomorrow." / "कल मिलने आना।"

## Building blocks
1. **`src/world/palikaStadium.ts`** (new), built by the harsh_nagar site (`sites.ts`), procedural like
   `nagarNigam.ts` and `bsPark.ts`:
   - the compound wall with its murals and railings;
   - Gate 1, with its two leaves as separate meshes for the story to knock down, and an open gap once they are down;
   - the hall;
   - the ground, the stand (walkable terraces as floors, its walls as cover), the floodlights (lights at night), the
     sight screen;
   - the bikes and generator inside, with their walls (cover that stops bullets).
   It exposes, for the story: the gate (the leaves and the line through it), points in the ground, the stand's top
   step, the cover spots, and the way in.
2. **The map:** the site's `dress` takes the small map buildings inside the compound out of the city build.
3. **The Eeco's line:** a polyline from the arch's kerb up the lane to Gate 1, then across the ground to the stand.
   The Eeco moves along it with a speed set from Lallan's gap (rubber band), turning to its tangent, and its wheels turn.
4. **The bike:** a `pulsar` pinned at the kerb by the arch (`Traffic.pin`), unlocked for the story. Riding uses the
   existing `Driving` code. While the chase is on, the street traffic is held back from the lane so the chase can't be
   blocked.
5. **The stadium fight:** `Daakus.placed` with the stadium's cover spots (stage2f's code moved into a helper both use),
   then the leader as a second wave (`leader: true`, 4 hits).
6. **The PA on the stand:** his rig `pa`, `headlock(pa, sharma, pistol)`, `Hostages` for the bullet in Sharma ji,
   and the PA as a target (`Targets` like the Eeco's driver).
7. **Sharma ji's car:** the escort's SUV in `stage2c.ts`, driven along a short line through the gate and out.
8. **Test starts:** 9 the gate (as now), 10 the chase (on the bike at the kerb), 11 inside the stadium, 12 the PA,
   13 the end. Stage 2's step count goes from 9 to 12.

## Build order (a commit after each)
1. This plan.
2. The stadium: the wall, Gate 1, the hall, the ground, the stand, the floodlights. Screenshots against the user's
   photos.
3. The kiss after the venue fight, and Bips hiding behind the stage. The gate scene without the slow motion.
4. The bike and the chase up the lane; Gate 1 broken; the Eeco in.
5. The stadium gunfight and the leader.
6. The PA on the stand, and the end with Sharma ji's car. The old end (the slow-motion shot) removed.
7. Tuning: both languages, frame rate inside the stadium with the floodlights, phone layout.

## Verification
- `npx tsc --noEmit` and `npm run build` pass.
- Playwright runs from each test start (9–13):
  - screenshots of every shot;
  - the chase won and lost (too far behind);
  - the stadium fight's count, the leader, the PA won and lost (Sharma ji hit, time out);
  - skipping each cutscene lands in the same state.
- The stadium against the photos: the lane with the wall and its murals, Gate 1 under the viaduct, the hall's arc.
- Frame rate on the ground at night, with four floodlights, close to the venue's.

## As built (2026-12-07)
Steps 4–6 were built together in `src/game/story/stage2h.ts`; `stage2g.ts` now ends at the Eeco pulling away and hands
over. The old slow-motion shot, the glass shards and the stop on the lane are gone, along with their texts.
- **The chase:** the bike is a traffic pulsar pinned at the kerb (`Traffic.standFor`, the `bike` story hook). The Eeco
  waits until Lallan is on the bike (or 6 s), then follows a Catmull-Rom line up the lane, in through Gate 1 and across to
  the stand. Its speed comes from the gap: 12.5 m/s at 14 m, down to 3 m/s. The bar shows the gap. More than 70 m behind
  for 4 s: failed, back at the bike. The street traffic is not held back from the lane (not needed so far).
- **Gate 1:** the leaves swing in, then fall flat (the direction is found from the geometry). Their walls are removed.
  Lallan is then on foot inside the gate, and the bike is parked outside it.
- **The fight:** seven daakus at the stadium's cover, picked spread out 14–80 m from the gate, then the leader in front
  of the stand. He takes 3 body hits, the gang's leader rule; the plan said 4. The count shows 8.
- **The PA:** `headlock` gained a `side` step, so the PA stands 0.3 m to Sharma ji's right with his head out past Sharma
  ji's. The PA is his own target: a head sphere and a body cylinder. Sharma ji's hands stay down.
- **The end:** Sharma ji's own Ambassador from the venue (its own dark paint, with the beacon) comes in through the
  broken gate and leaves the same way.
- **Test starts:** 10 chase, 11 stadium, 12 PA, 13 end. Stage 2 has 12 steps.

## The stadium redone from the user's video and map (2026-12-07)
The user sent a video of the ground and a satellite map. The stadium moved to where it really is and was rebuilt to
match:
- **Where:** the whole walled block between Palika Stadium Lane (under the metro), BS Park Lane and Parasuram Vatika
  Lane, not the triangle along the lane. The indoor hall stays on its map footprint in the block's west corner.
  Gate 1 is on Palika Stadium Lane under the viaduct, 92 m past the junction. The chase follows the lane on past the
  junction to it.
- **The ground:** a worn grass oval (50 m radius, all the block allows) on bare dirt, with paths, a pitch strip and
  two football goals. Trees stand along the inside of the walls (cover; their trunks stop bullets).
- **The pavilion** replaces the stand, on the map's footprint on the ground's west side: a single storey with rooms and
  a pillared verandah, the "NAGAR NIGAM KANPUR" banner, and five concrete seating steps on the roof behind a railing,
  reached by an outside stair at its left end. A yellow roller stands in front.
- **The side gate** on Parasuram Vatika Lane: mosaic-tiled pillars with football and hockey figures, green sheet
  leaves, spikes.
- **The hall** is cream with grey bands, yellow V struts on its two faces, AC units and a walkway with a railing on the
  ground side, and solar panels on the roof.
- **Walls:** railings on the BS Park and Parasuram sides, murals on the Palika Lane side, plain plaster on the fourth.
- **Kept but not seen in the video:** the four floodlights (from the news report). No courts were added.
- **The story:** the Eeco stops in front of the pavilion; the leader drags Sharma ji up the outside stair; the PA holds
  him on the seating steps; Sharma ji comes down the stair at the end. Daakus are placed 14–95 m from the gate and start
  facing Lallan.

## BS Park Lane's side from the user's map and street photos

The user marked the two gates on a map and sent street photos of BS Park Lane along the stadium:
- **The gates:** both are on BS Park Lane. Gate 1 is at the junction under the metro, straight ahead coming up the lane
  from the park; Gate 2 is about 60 m on up BS Park Lane. Each stands set back between curved stone planters, with
  blue-grey spear bars, yellow V struts and a brown "GATE n" board on a post. Gate 1 is the one the Eeco rams; Gate 2
  stands open. The old Gate 1 on Palika Stadium Lane is gone (that wall is all murals now).
- **The fence:** a plinth faced in thin strips of stone, blue-grey spear railings, a yellow zigzag along them. Shrubs
  inside it; a red fire main past Gate 2.
- **By Gate 1:** a made-up municipal emblem on a post in the planter, and the grey gate office just inside the fence
  with the gold "कानपुर नगर निगम" board, a blue notice board and a water tank on the roof.
- **The forecourt:** paved, between the fence and the hall, with cars parked nose in along the hall, a row of
  motorcycles, the generator and the guard's table.
- **The hall's side to the lane:** glass below, two walkways with red bands and grey zigzag sunshades, yellow struts in
  big V's up to the eaves, two white hoops over the roof, and a red name board at the far end. The name is made up
  ("PSH, Palika Sports Hall"), as are the feather flags along the fence.
- **Outside:** poles with wires and a transformer on the strip by the fence. Across the lane, a cream wall with black
  railings, then a plain white wall with a school's admission poster and an astrologer's painted ad (made-up names), and
  big trees with whitewashed trunks along the dirt footpath. City street trees keep off both.
- **The story:** the Eeco comes straight up the lane into Gate 1, then along the forecourt past the hall and across the
  ground to the pavilion. The cut to the pavilion skips it on past the hall. Sharma ji's Ambassador takes the same way in
  and out. Daakus start only at cover that can be seen from the gate (not behind the hall).

## Rework 3: cover, a dark ground, the bullet duel and the hang
The user asked for these changes after playing it:
- **Cover:** the daakus hide behind the roller, the football goals, the hall's corners, the washroom in the ground's
  far corner, the pavilion's ends and the parked Eeco (its sides and back; it is a wall now, for bullets too).
- **The ground is shut at night:** the floodlights are off. A few dim bulbs are left: over the washroom's doors, at the
  verandah's ends and on the gate office.
- **Vehicles and walls:** the viaduct's piers on a narrow lane stand aside, clear of the carriageway, and are posts
  in the collision world. The Eeco's and the Ambassador's scripted ways keep off walls (and the gate's walls).
- **The leader:** Lallan's killing bullet is followed in slow motion (the bullet cam).
- **The PA**, in place of the 20 s headlock:
  1. **The shove and the shot:** the PA shoves Sharma ji along the front walkway to the parapet ("Enough of your
     speeches. Go!"), raises his revolver and fires at his back. The game slows to a fifth. The bullet is drawn
     bigger than life and glows.
  2. **Bullet on bullet:** Lallan has to hit the PA's bullet before it reaches Sharma ji (mission 9, "Stop the
     bullet"). If it reaches him or Lallan shoots Sharma ji, the attempt fails and the shove plays again (without
     the talk).
  3. **The hang:** Sharma ji goes over the parapet and hangs by his hands from its edge ("Lallan! I can't hold
     on!"). The PA: "Now you, Lallan!"
  4. **The fight:** the PA shoots at Lallan from the walkway, two or three shots at a time, then ducks behind the
     parapet and moves along. Lallan has 30 s to kill him. If the time runs out, Sharma ji falls. If Lallan shoots
     Sharma ji or is knocked out, the attempt fails. Either way the hang plays again.
  5. **The pull-up:** the PA goes down. Lallan goes up ("Give me your hand, Sharma ji!") and pulls Sharma ji up over the
     parapet.
- **The end** as before, except that Sharma ji walks round Lallan to the car instead of through him.


## Rework 4: the daakus hunt him, and he arrives on the bike
- **Twelve daakus:** eleven men and then their leader. They hunt Lallan (`Daakus.hunt`): they always know where he
  is, see him from 110 m and shoot from 75 m (hits are rarer far off). They move from cover to cover, each place
  nearer him; every third man runs straight at him and shoots from 26 m. Their way round the hall is the shortest
  path over points off its corners and the forecourt's drive. A man held up steps aside and goes on.
- **On the bike:** Lallan rides in at the broken gate and stays on the bike ("E — get off"). He is taken off it only
  for the PA's scene or a retry. Taken off a bike, he always stands upright again (he used to stay leaning).

## Rework 5: up the stand, the bullets' clash, an agile PA
- **Up the stand:** after the leader falls, mission 9 is "Go up the stand". The PA holds Sharma ji in a headlock up
  on the roof, where he can be seen from the ground. Once Lallan is on the roof, the scene starts with him on the top
  step, beside the way the PA's bullet will go.
- **The shot:** the PA shoves Sharma ji off the first step down to the parapet and fires. The game slows to a fifth;
  Lallan has 5 s (real time) and 3 shots to hit the bullet. If he misses three times, or the time runs out, or he hits
  Sharma ji, it is failed and the shove plays again.
- **The clash:** close up and side-on, the two rounds come together slowly and burst: a flash, sparks and bits of
  brass flying out. The blast throws Sharma ji over the parapet and he hangs from its edge.
- **The PA:** the quickest gun in the game. He fires bursts of 3 to 5 shots about 0.3–0.5 s apart, then runs to
  another place on the first three steps (sometimes the moment Lallan fires) or ducks for a moment. One head shot or
  five to the body kills him, and he goes over the parapet to the ground. The 30 s for Sharma ji's grip stays.
- **The camera** keeps to real time in slow motion, so control comes back to the player at once.
