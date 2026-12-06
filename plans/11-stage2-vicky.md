# Stage 2, part 1: Vicky ("Bicky"), the water tank, the paan shop, on to Brijendra Swaroop Park

## Context
Stage 2 has a new lead character and a new part of Kanpur.

**The lead:**
- Vicky, whom everyone calls "Bicky", is a grown man who does lighting and electrics for events.
- He wakes up on top of Harsh Nagar's water tank after a night of drinking.
- A call from the PA of a local politician (Sharma ji) gets him moving. Tonight's programme at Brijendra Swaroop Park needs its lights and power, and he can't mess it up.

**The setting:** Stage 1 plays in `moti_jheel`. Stage 2 plays in a new OSM part around Harsh Nagar, built with the existing pipeline in `tools/osm/`, so the streets between the tank, the paan shop and the park are the real ones.

This part covers the story up to Vicky reaching the park, which is decorated for the political event (a local politician coming, a dance performance). What happens at the park is a later plan.

## Open questions (needed before building)
1. ~~Exact places.~~ **Given by the user:**
   - water tank 26.473120, 80.320916;
   - paan shop on Chandra Gupta Road 26.473754, 80.322526;
   - Brijendra Swaroop Park (gate) 26.477626, 80.323775.

   OSM has none of them, and Chandra Gupta Road is unnamed there (way 34814310). The park's outline is my reading of the map: the open corner north of the gate, between the main road and the road to the north-east, up to just past the metro line. It's in `areas.json` (`extra_parks`) and easy to change if the real park is bigger or elsewhere.
2. ~~Vicky's look.~~ **Decided:** Vicky is the grown-up Ramu model (`ramu_adult_rig`) as it is.
3. ~~The baksa.~~ **Decided:** his electrician's tin box (dented, with a handle), carried in one hand.
4. ~~Rating.~~ **Decided:** stage 2 is marked 18+. The stage card and the intro show an "18+" tag (`Stage.rating` in `stages.ts`, i18n `stage.rating18`). The stage starts only after a one-time "I am 18 or older" confirmation, kept with the account and in the browser.

## The script, beat by beat
| # | Beat | In the game |
|---|------|-------------|
| 0 | **Loading → intro card** | "Stage 2: Bijli ka theka" (working title) in Harsh Nagar, with the 18+ tag (and the confirmation, the first time). Start. |
| 1 | **Dawn on the tank** (cutscene) | **Opening shot:** a slow push-in across Harsh Nagar's rooftops to the top of the water tank, at early light with a low sun and haze. **On the flat top:**<ul><li>a thin mattress (gadda) and a blanket;</li><li>Vicky asleep on his back, the blanket over his legs only, in his vest (the model's shirtless texture, see 4);</li><li>beside him, a woman asleep on her side, facing away, her bare back to the camera and the blanket up to her waist; her face is never seen;</li><li>3–5 empty and half-empty bottles (a desi tharra bottle, a beer bottle on its side), a steel glass and a namkeen packet;</li><li>his phone next to his head.</li></ul>**Framing rule:** the woman is only ever seen from behind, at a distance or soft-focused. Nothing more is shown. |
| 2 | **The call** | The phone buzzes and rings: a ringtone plus a vibration rattle on the tank's steel. The screen lights up "Unknown". Lying down, eyes shut, he gropes for it and answers. *Vicky: "Kaun hai bhai, subah subah call pel raha hai?"* · *Caller (voice only, phone filter): "PA bol rahe hain."* · *Vicky: "Kiska PA, dada?"* · *Caller: "Sharma ji ka PA."* |
| 3 | **He sits up** | He sits up straight, wide awake, the blanket sliding off his legs: *"Namaste sir! Kaise yaad kiya?"* · *Caller: "Aaj program hai. Lighting aur bijli tumhe dekhni hai. Yaad rahe, gadbad nahi honi chahiye."* · *Vicky: "Are maalik, ek mauka diya hai, niraash nahi karenge."* The call cuts (a beep). He looks at the phone. |
| 4 | **Getting dressed** | He gets up, picks his shirt off the railing, puts it on (one arm, then the other) and buttons two buttons. Phone into his pocket. |
| 5 | **The girl** | Without turning round, the woman says: *"Jaate jaate bus ka kiraya dekar jaao."* · Vicky, already walking: *"Are hato."* A dismissive wave. |
| 6 | **Stage starts** | Control goes to Vicky on the tank top. **Mission 1:** "Get to the paan shop". |
| 7 | **Down the ladder** | At the tank's rim, a steel ladder on one side goes down to the gallery ring under the bowl. "E — climb down" plays the climb (a ladder clip, locked to the rungs, camera behind). |
| 8 | **The spiral stair** | From the gallery, a circular stair winds round the tank's central shaft to the ground. He walks it freely, a ramp for collision as on the maut ka kuan, with the rail stopping falls. Waypoint at the stair's foot. |
| 9 | **To the paan shop** | Out of the tank compound's gate onto the road, then along real Harsh Nagar streets (OSM) to the paan gumti. Morning street life: milk cycles, a sweeper, autos. |
| 10 | **At the paan shop** (within about 2.5 m of the counter) | **Cutscene:** *Vicky: "Paan lagao ek, aur humara baksa de do."* The paanwala folds a paan (leaf, katha, chuna, supari: the fold-and-hand clip) and hands it over. Vicky puts it in his mouth and chews (`chew` loop, a cheek bulge if the face rig allows). The paanwala reaches under the counter and thumps the baksa onto it. Vicky picks it up in his left hand. |
| 11 | **Mission 2** | "Go to Brijendra Swaroop Park". The baksa stays in his hand from here on: an upper-body carry layer, so he still walks and runs, and the box swings. Waypoint at the park gate. |
| 12 | **Arrival** | At the gate: a short cutscene of the decorated park. Banners with the (fictional) neta's face, flags and bunting, a shamiana, rows of plastic chairs, a stage with a dance floor and speaker stacks, a generator, and loose cables everywhere. *"Chalo, kaam shuru."* Part 1 ends here (`hooks.step(2)`); part 2 continues inside the park. |

Every cutscene can be skipped (Skip / Enter), landing in the same end state, as in stage 1.

## Building blocks

### 1. Map data from OSM (the new part)
**The area.** A new area, `harsh_nagar`, in `tools/osm/areas.json`:
- a bbox covering the tank, the paan shop and the park, plus about 250 m of margin;
- `landmarks`: `water_tank`, `paan_shop`, `bs_park_gate`, all from the pins in open question 1;
- `water_names` and park names as needed. OSM's park polygon gets the name "Brijendra Swaroop Park" in convert.py's name table (`names.cache.json`), and if OSM has no polygon, a hand-drawn one.

**Data steps,** the same as for moti_jheel:
1. `fetch_osm.py`, `fetch_overture.py`, `fetch_msbuildings.py`;
2. `fetch_mapillary.py` if Harsh Nagar has coverage;
3. `convert.py --area harsh_nagar` → `public/data/harsh_nagar/map.json`.

**Street styles.** `street_styles.json` gets entries for Harsh Nagar's lanes: residential, 2–3 floor houses, narrow lanes, open drains, many wires.

**The tank isn't in OSM,** so it's added as a landmark (see 3). Its footprint is removed from the buildings, and its compound wall and gate are placed.

### 2. Stages that aren't Moti Jheel
`main.ts` and `world/*` check `map.area === 'moti_jheel'` in many places: the mela, the route, the crowd factor, the trees in the mela, the vendors.
- Gather these checks into a **site module per area**: `src/world/sites/motiJheel.ts`, `src/world/sites/harshNagar.ts`.
  - Each site has `build(map, scene, lights)`, `spawn`, `crowd`, `update` and `clearings`.
  - `main.ts` picks the site by `map.area`. Stage 1 must behave exactly as before.
- **`stages.ts`:** `{ n: 2, built: true, area: 'harsh_nagar', rating: 18 }`. The menu's card and the ⓘ show the tag; the 18+ confirmation is stored in `account.ts` / localStorage.
- **`TEST_STARTS[2]`:**
  - `from=1`: the tank top, after the call;
  - `from=2`: the stair's foot;
  - `from=3`: at the paan shop;
  - `from=4`: mission 2 with the baksa.
- **i18n:**
  - `stage.2.title/desc/goal`;
  - `place.harsh_nagar` (हर्ष नगर);
  - `m.s2.paan`, `m.s2.park`.

### 3. The water tank (Blender, `tools/blender/build_tank.py`)
**The model:**
- An Intze-type overhead tank, about 22 m tall: a concrete shaft (about 4 m across) and a bowl with a flat roof and a low railing.
- A steel ladder from the gallery ring up to the roof.
- A spiral stair of concrete treads round the shaft with a pipe rail, a ground-level door, and a little fenced compound with a gate.
- Weathered paint and water stains (realistic style). LOD for distance, since it's a skyline object visible from far.

**In the game:**
- A collision ramp for the spiral, like the maut ka kuan.
- A `ladder` zone (top and bottom points) for the climb.
- The roof's railing has a gap at the ladder.

**The roof's dressing** (`storyProps.ts`): gadda, blanket, bottles, glass, namkeen packet, phone, and the shirt on the railing.

### 4. Characters
- **Vicky (player):**
  - the grown-up Ramu model, `ramu_adult_rig`, unchanged (user's decision). He keeps all 82 clips, the gun layer and his face;
  - the model is one mesh with one material (`ramu_adult`). For the bed scene he gets a second texture, `ramu_adult_vest`: the shirt painted as a white vest and bare arms, the trousers kept. The texture swaps back to the normal one partway through `shirt_on`, at the moment the shirt goes over the shoulders;
  - `src/player/ramu.ts` is generalised with a `character` option (`ramu` | `vicky`). No new player class.
- **The woman:** a static posed mesh (lying on her side, back to camera) under a cloth-simulated blanket, baked in Blender. She isn't a rig (she doesn't move except a slow breathing scale), and nothing below the blanket is modelled.
- **The paanwala:** an `uncle_rig` variant (vest, gamchha on the shoulder, a red-stained mouth) behind a paan gumti (a new prop: a wooden box shop, betel leaves in a wet cloth, brass and steel tins, a mirror, hanging gutka strips).
- **The PA:** voice only (phone-filtered audio).

### 5. Animations (Mixamo / katpootli, baked by `build_ramu_rig.py` for Vicky's rig)
- **Lying and phone:**
  - `lie_sleep` (on his back, breathing);
  - `lie_phone` (reaching for the phone, holding it to his ear);
  - `sit_up_phone` (sitting up fast, phone at the ear);
  - `stand_from_floor`.
- **Dressing:** `shirt_on` (key-posed in katpootli: one arm, the other, two buttons).
- **Climbing:** `ladder_down` (a loop locked to rung spacing, 0.3 m), `ladder_off_bottom`.
- **Paan:** `take_item` (one hand), `eat_pan` (hand to mouth), `chew` (head and jaw loop, layered).
  - The paanwala gets `fold_pan` and `put_on_counter` (keyed).
- **Carrying:** `carry_box_L`, an upper-body layer for the baksa (arm down, slight lean the other way).
- **The woman:** `breathe` only (a scale on the chest).

### 6. Props in the hand
- **`HandProp`** (already used for the mic and lota): the phone (beats 2–4), the paan (beat 10), and the baksa (from beat 10 to the end).
- **The baksa:** a tin electrician's box with a handle, dents, chipped blue paint and a padlock (`build_props.py`).

### 7. Sound
- **Ringtone:** an old film-song style melody (CC0 or made by us), with a vibration rattle on steel.
- **Phone filter for the PA's voice:** band-pass 300–3400 Hz plus light distortion (WebAudio). The same filter works for future calls.
- **Morning ambience:** birds, distant pressure horns, a temple bell. No crowd loop (as decided earlier).
- **Paan sounds:** leaf rustle, the tin's lid, the box's thump on the counter.
- **Voice slots:** `public/audio/voice/stage2/<id>.mp3` per line; until recorded, subtitles set the timing.

### 8. The park, decorated (`src/world/sites/bsPark.ts`)
The real park polygon from OSM, dressed for a political rally with a dance programme:
- **Entrance:** a gate arch of marigold and cloth, and banners and hoardings with a fictional neta, "Sharma ji", and a fictional party (no real party symbols or real politicians).
- **Seating:** a shamiana over rows of red plastic chairs, and a VIP sofa row.
- **The stage:** a raised stage with a backdrop, a dance floor, truss lights and speaker towers.
- **Power:** a diesel generator on a trolley, with cables snaking to the stage. These are Vicky's job in part 2.
- **People:** a few workers setting chairs, a tent-house man, and early arrivals. More come in part 2.
- **This part ends at the gate.** The interior is built here because the arrival shot sees it.

### 9. Missions on the maps
- **Mission 1** targets: the ladder top → the stair's foot → the compound gate → the paan shop. The dotted path on the big map uses the real roads.
- **Mission 2** targets the park gate.
- The minimap and the big map use the `harsh_nagar` part.

## Critical files
- **New:**
  - `plans/11-stage2-vicky.md`
  - `src/game/story/stage2.ts`
  - `src/world/sites/{motiJheel,harshNagar,bsPark}.ts`
  - `tools/blender/build_tank.py`
  - `public/data/harsh_nagar/map.json`
  - `ramu_adult_vest` texture (the bed-scene variant)
  - `public/models/tank.glb`, `paan_gumti.glb`, `baksa.glb`, `bed_scene.glb`
- **Changed:**
  - `tools/osm/areas.json` and `street_styles.json`
  - `src/main.ts` (site selection)
  - `src/game/stages.ts`
  - `src/i18n.ts`
  - `src/player/ramu.ts` (character option)
  - `src/world/storyProps.ts`
  - `src/world/handProp.ts`
  - `src/game/story/director.ts` (`Who`: `vicky`, `pa`, `girl`, `paanwala`)
  - `src/game/story/sfx.ts`
  - `tools/blender/build_props.py`, `build_ramu_rig.py`

## Build order (a commit after each)
1. This plan.
2. **OSM** (done): the `harsh_nagar` area from the pins.
   - The raw data is merged from the four parts already fetched (`tools/osm/merge_raw.py`), with no new queries.
   - `convert.py` gained `road_names`, `extra_parks` and `clear`.
   - `public/data/harsh_nagar/map.json`: 3350 buildings, 254 roads.
   - Opens with `?debug&area=harsh_nagar` (development only), with Ramu by the paan shop until stage 2 exists. 60 fps there.
3. **Sites refactor** (done):
   - `src/world/sites.ts`: each area's place name, crowd and spawn, and whether it has the mela. `main.ts` uses it instead of the `moti_jheel` checks; the mela's own checks in `src/world` stay, since the mela is only in that map.
   - `stages.ts`: stage 2 (`harsh_nagar`, the adult model, "VICKY" on the life bar, 18+, 2 missions; development only until it's finished); test starts 1–2.
   - Stage 2 plays by day.
   - `src/game/story/stage2.ts`: the two missions (out of the compound → the paan shop; → the park gate), then "Mission passed".
   - The 18+ tag on the card, and a one-time "I am 18 or older" (`shell.ts ageCheck`, kept in the browser; it isn't stored with the account yet).
   - Stage 1 starts as before.
4. **The water tank** (done): `src/world/waterTank.ts`, built in code like the maut ka kuan, not in Blender, so its walkable parts and colliders are worked out from the same numbers.
   - **The structure:**
     - 8 columns with ring beams, the tank 16 m up (its wall painted, with a Jal Sansthan band, rain streaks and damp), and a railed gallery round it.
     - A flat roof at 21 m with vents, a manhole and a lightning rod.
     - A ladder from the roof to the gallery.
     - A steel stair winding almost a full turn outside the columns, from the gate's side up into an opening in the gallery. The opening's low end is railed, so the way down is the long way round from the ladder, level with the stair's top.
     - A walled compound with its gate on the west, and a Jal Sansthan board.
   - **In the stage:**
     - Stage 2 starts on the roof.
     - "E — climb down/up the ladder" (`hang_idle` until step 5 gave it its own clip).
     - Mission 1's hints: ladder → round the gallery to the stair's top → down and out of the gate → the paan shop.
   - **Checked** with the game's own collision: the gallery, the stair and the gate all walkable from roof to road; the short way is railed; the compound wall holds. 60 fps.
5. **Vicky** (done): adult Ramu as the player in stage 2, the vest texture, and the new clips baked into `ramu_adult_rig`.
   - **12 clips** posed in Katpootli (`tools/katpootli/clips.mjs`, `model: 'adult'`, one clip per session with the hips keyed), baked by `build_ramu_rig.py --char ramu_adult`:
     - lie_sleep, lie_phone, lie_talk, sit_up, sit_talk, floor_rise, shirt_on;
     - ladder (one cycle = two rungs, 0.6 m);
     - eat_pan, chew, take_box, carry_l.
   - **Placement:** the lying and floor-sitting clips are placed 0.57 m below the floor's height (`sitAt(x, floorY - 0.57, …)`); the standing ones at the floor.
   - **The vest:** `tools/blender/make_vest.py` paints the shirt out of his texture, face by face, and writes `public/models/looks/ramu_adult_vest.jpg`.
     - Everything between the hem and the collar becomes an off-white banyan; the upper arms, shoulder caps and neck become his skin.
     - The old shading is kept, so the folds still show.
     - The shirt's collar and sleeve edges are part of the mesh, so they still show a little.
   - **`Ramu`:**
     - `setLook(url | null)` swaps his texture (null: back to his own);
     - `clipSpeed(name, k)` sets how fast a clip plays;
     - `sitAt` with the clip he is already held in keeps playing it (moving him along, as on the ladder), instead of starting it over.
   - **The ladder** uses its own clip: 9 s top to bottom, the clip's pace following the climb, played backwards going up.
6. **The opening** (done): the roof's dressing, the woman, the call, getting dressed, the girl's line (beats 1–5), skippable.
   - **`src/world/roofBed.ts`:** the bed sits on the roof, 1.15 rad round from the ladder, clear of the vents and the manhole. It has:
     - a durrie and a ticking-striped gadda;
     - one printed blanket. Its height over the gadda is worked out from the bodies under it (his legs and feet; her side, hip and shoulder). It has two shapes: over them both, and pushed over to her side once he sits up;
     - two desi bottles and a beer, two steel glasses, a torn bhujia packet with crumbs;
     - his phone, with a canvas screen: dark, "Unknown" ringing, or in a call. It buzzes on the gadda while it rings;
     - his shirt thrown over the railing.

     Everything is painted in code.
   - **The woman** is a stand-in: the college girl's body, still, on her side and rolled 70° toward face-down, under the blanket to her shoulders. From any angle only her hair, the back of her head and a shoulder show. Her own model (the user's Gemini image → 3D) replaces it.
   - **`src/game/story/phone.ts`** (WebAudio, until recordings come):
     - a ringtone with the vibration under it;
     - the hang-up beeps;
     - a phone-line filter on the PA's recorded lines (`Director` `ON_PHONE`).
   - **`stage2.ts` `opening()`:**
     - the push-in from over Harsh Nagar;
     - the two of them seen from his side;
     - the phone close-up; he gropes for it (`lie_phone`, the phone into his palm);
     - the four call lines lying down (`lie_talk`);
     - "Sharma ji": `sit_up`, the blanket off his legs, three lines (`sit_talk`), the hang-up;
     - the phone pocketed; `floor_rise` (his height eased up 0.78 m to the gadda); a walk to the railing;
     - `shirt_on`, his own texture back halfway through;
     - her line over her shoulder from behind, "are hato" with a head shake.

     Lying and floor-sitting clips play 0.78 m under the floor (`LIE`). One-shot clips are driven by tweens, so Skip lands at their ends.
   - **Starts:**
     - a normal start plays the opening;
     - Skip lands him dressed at the railing with mission 1;
     - the Testing menu's mission 1 start (`from=1`) runs it fast-forwarded to the same place.
   - **Lines:** `line.s2.*` and `who.vicky/pa/woman`, in English and Hindi.
   - **Director:** `frame` (per-frame hooks for props in hands).
7. **The paan shop** and mission 1 (beats 6–10) (done).
   - **`src/world/paanShop.ts`:** a gumti built in code at the `paan_shop` pin.
     - **Placement:** on the pin's side of the nearest road, at the back of its footpath, its counter facing the road; it has collision walls.
     - **The gumti:** planks in old green paint on a brick plinth, a tin roof, a propped shutter and a painted board ("मुन्ना पान भंडार", a made-up shop).
     - **On the counter:** betel leaves on a wet red cloth, the katha and chuna tins with their spoons, a supari tray and a brass lota.
     - **Inside and outside:** shelves of tins and packets, a mirror and a bulb; strings of sachets (made-up names) down both sides of the opening.
     - **Props:** `paan()` (the folded leaf with a clove) and `baksa()` (a dented blue tin box with a handle, hasp, padlock and a stencilled "VICKY ELECTRICALS").
   - **The paanwala** is the uncle's body (one of his looks), standing behind the counter all through the stage.
   - **The scene** (`stage2.ts` `paanScene`):
     1. "paan lagao ek, aur humara baksa de do"; the paanwala answers.
     2. He folds the paan (`ticket_check`, hands together over the leaves), then holds it out (`give`); it goes from his palm to Vicky's (`take`).
     3. `eat_pan` (the paan gone at the mouth), then `chew`.
     4. The paanwala bends under the counter (`pick_up`), and the baksa thumps onto it (the `thud` sound): "ye lo tumhara baksa".
     5. `take_box`: it goes into Vicky's left hand by its handle, and stays there through mission 2.

     The shots are over Vicky's shoulder into the gumti, down on the paanwala's hands, and from inside the gumti for the eating and the box (a street pole stands at Vicky's left).
   - **Starts:** mission 1 now ends at the counter's front. Skip, and the Testing menu's mission 2 start, land him with the box in hand.
   - **`HandProp`** can now hold things in the left hand (`side`); the mic stays in the right.
   - **Stage 2 is playable** (`built: true`), open to every player (`OPEN_STAGES` in `api/_lib/users.ts`, with stage 1). Part 1 ends at the park's gate.
8. **The baksa carry**, mission 2, and the decorated park and its arrival shot (beats 11–12). **Done:**
   - **The carry:** `Ramu.carry = 'carry_l'` holds his left arm in the box's pose over whatever he's playing (walk, run, idle), blended in and out; the box hangs from the left palm.
   - **`src/world/bsPark.ts`:** the decorated park, built in code at the park's gate, facing into it:
     - a marigold arch, text-only hoardings for "Sharma ji" (fictional, no party symbol), bunting and flags;
     - a striped shamiana (20 × 20 m) over rows of red plastic chairs, white VIP sofas and a red carpet aisle;
     - the stage with its backdrop, truss and par cans, the speakers, and a diesel generator behind it with its cables.
   - **The ground is cleared:** `Site.clear` tells `City` where not to plant trees.
   - **Workers:** three uncles setting up, on the stage, among the chairs and at the generator.
   - **The arrival:** mission 2 ends at the gate. The shots go through the arch, then a crane over the chairs under the shamiana toward the stage, then the generator, then Vicky: "Chalo, kaam shuru." Then Mission passed.
9. **Tuning:** shots, timings, Hindi and English, phone layout. **Done:**
   - **Dawn** (`DAWN` in `src/world/night.ts`, stage 2 unless `?time=day`): a low sun from the east-south-east, warm and a little weaker, a warm haze, a paler sky, a stronger sky light. **Morning birds** take the crickets' place (`CityAmbience`, made in WebAudio).
   - **The generator** moved to the stage's left, because the metro's viaduct crosses its right and a pier hid it in every shot. The park's `at()` side axis matched to the group's own +x (it was mirrored).
   - **Shots:** the crane ends under the shamiana's roof, looking at the stage; the generator is seen with its cables and the man minding it. The ringing phone is turned so "Unknown" reads the right way up from the shot at his feet. After the paan shop he faces up the road toward the park, with the camera behind him, not behind the gumti.
   - **Checked** in English and Hindi, on a desktop, a phone held upright (390 × 844) and sideways (844 × 390). The subtitles, the mission box and Mission passed all fit; the woman's face is never in shot.

## Verification
- `npx tsc --noEmit` and `npm run build` pass.
- **Stage 1 still plays through unchanged** (`scripts/stage1*.mjs`).
- **`scripts/stage2.mjs`** (Playwright, `?debug&stage=2`):
  - screenshots of each cutscene shot (framing of the woman checked: back only, nothing more);
  - climbing down the ladder and the stair;
  - the walk to the paan shop, the paan scene, and the baksa in his hand while running;
  - mission 2 to the park gate and the arrival shot.
- **Map:** Harsh Nagar's streets against OSM (shapes, widths), and the minimap and big map with targets.
- **Both languages;** phone width (390 px).
- **Frame rate:** at the park at least that of the mela; iOS memory within the stage 1 budget (one part loaded).
