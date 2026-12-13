# Stage 3: Srinivas at Atal Ghat

## Context
Stage 2 (Lallan, Harsh Nagar) is built. Stage 3 is the user's (2026-12-07), with two maps:
- **Map 1** numbers the story's places: 1, the kid thrown off the barrage; 2, Srinivas dives at Atal Ghat; 3, he takes the
  scooter; 4 and 7, bombs to dodge on Sitapur–Kanpur Road; 5, cars parked as a barrier by the Chacha Bhatija Chokha
  Baati restaurant; 6, the U-turn.
- **Map 2** is the ride home, from Prakhar Hospital in Arya Nagar to home, a lane off Palika Stadium Lane / Eidgah Road
  near Ravi Jan Seva.

Srinivas is Ramu's and Lallan's father. The player plays him all stage.

User decisions:
- **The police station** is the real Kohna thana (Kohna Avenue, Purana Kanpur; the user's pin 26.493858, 80.319809). The chase rides back into the city to it.
- **Srinivas's model** is the user's `assets/shreeniwas/shreeniwas_rigged.fbx` (with its textures in `shreeniwas.zip`).
- **Swim clips:** the user downloads them from Mixamo (list below).
- **Mission 3:** he rides home on his scooter.
- **Time of day** (the user's): evening, just at sunset (night.ts: stage 3 held at the dusk level, 0.5). Evening tea at the ghat; the boy still in his school uniform.

## Where it is
| Place | Where | Source |
|---|---|---|
| Atal Ghat (tea stall, the steps, the dive) | 26.50212, 80.31891 | OSM way 1074443637 |
| The barrage (the Eeco stops; the kid is thrown) | the Ganga barrage road, 26.510, 80.3187 | OSM ways 313316069, 949601111 |
| Sitapur–Kanpur Road, the bombs (4, 7) | the road north over the barrage | user's map 1 |
| The car barrier and the U-turn (5, 6) | by the restaurant, about 26.522, 80.328 (scaled off the user's map) | user's map 1 |
| Kohna thana | 26.493858, 80.319809 (the user's pin), on Kohna Avenue: map (80.6, 1563.3), the road 10 m off. A yellow-walled compound, a red-white-blue arch sign (थाना कोहना, पुलिस कमिश्नरेट कानपुर नगर), police Bolero and Gypsy and bikes along the wall (the user's Street View shots) | confirmed |
| Prakhar Hospital, Arya Nagar | **not in OSM.** In the Harsh Nagar map's north part, near Chandni Hospital (−2, −485) and Vedanta (43, −393). | user's map 2 |
| Home | a lane off Eidgah Road near Palika Stadium, in the Harsh Nagar map | user's map 2 |

**Areas.** Missions 1–2 need a new area, `atal_ghat`. It is a corridor, not the usual 1.1 km square: the ghat and the river
front, the barrage, Sitapur Road north of it to the restaurant, and the road south to Nawabganj. Its bbox is about
26.490–26.526 × 80.308–80.332 (about 4 km by 2.4 km). It is built with `tools/osm` (`fetch_osm.py`, `build_part.py`, a new
entry in `areas.json` with the Ganga named in `water_names`). Only a band about 150 m wide either side of the route is
dressed with buildings and street life; beyond it the map's footprints stay plain, and the river and the sandbanks
across it are open.

Mission 3 is in Harsh Nagar (`harsh_nagar`). If Prakhar Hospital falls outside its bounds (z −586), the map is grown
north by one strip.

## The script, beat by beat
| # | Beat | In the game |
|---|------|-------------|
| 1 | **Tea at the ghat** | **Cutscene.** Morning on Atal Ghat's steps. Srinivas and three friends on benches at a tea stall, with kulhads, talking about life (four or five lines, subtitles, voice slots). The barrage is up the river behind them. |
| 2 | **The Eeco** | A white Eeco stops on the barrage. Two men in masks get out and drag a kid in school uniform (white shirt, blue shorts, a bag) out of the back. |
| 3 | **"Dada, wo dekho"** | A friend points (`angry_point`): *"Dada, wo dekho!"* The camera cuts to the barrage. |
| 4 | **The kid is thrown** | The men drag the kid to the corner of the barrage's railing, lift him and throw him in. Slow fall; a splash. |
| 5 | **Har Har Mahadev** | Srinivas stands up, walks to the bank's edge, raises a leg and both arms, and shouts *"Har Har Mahadev!"*. He dives into the Ganga (the dive clip, a splash). |
| 6 | **Mission 1: "Save the kid"** | **Swimming.** He swims toward the kid, who is struggling about 60 m out, drifting slowly downstream. The masked men shoot from the barrage (two men, `Daakus` AI, held in place, missing more often at range; bullet splashes). Near the kid (within 4 m) a prompt: **Space: dive**. Under water (a blue tint, muffled sound, a breath bar) he swims down to the kid, who is now sinking. **E: grab**. The kid rides on his back (held to his back bone, arms round his neck). He swims back to the ghat steps. Failed if his breath runs out, if the kid sinks too deep before he gets there (a 25 s timer from the dive), or if he is shot down. |
| 7 | **Mission 2: "Get the kid to the police"** | On the steps the masked men run back to the Eeco. Srinivas's scooter is parked at the top of the ghat. **E: get on**; the kid gets on behind. |
| 7.1 | **Away from the ghat** | He rides right, out of the ghat. The Eeco comes after him, a man leaning out of the window and shooting. |
| 7.2 | **Bombs** | Right onto Sitapur–Kanpur Road. The man throws country bombs ahead of the scooter: each lands with a fizzing fuse and a red ring on the road; it bursts after 1.2 s. Inside the ring, damage and a wobble. He steers left and right to dodge. |
| 7.3 | **The barrier** | Cars parked across the road by the restaurant (point 5). A cutscene beat: he brakes, and a prompt says to turn. He turns round (point 6), past the Eeco, which turns after him. |
| 7.4 | **Bombs again** | Bombing and dodging on the way back south (point 7). |
| 7.5 | **The sickle man** | **Cutscene.** A man stands in the road ahead and swings a sickle at Srinivas. Srinivas catches his wrist with one hand and grabs his neck with the other. |
| 7.6 | **The shield** | They carry him along on the scooter. Slow motion: a bullet comes straight at Srinivas from the Eeco; he swings the man in front. The bullet hits the man, who flies off the scooter. |
| 7.7 | **The sickle** | Srinivas has the sickle. He throws it back where the bullet came from: it spins through the air in slow motion, followed by the camera, and sticks in the shooter's chest. He falls back in the Eeco's window, and the Eeco swerves off the road and stops. |
| 7.8 | **The ramp** | A second barrier of cars across the road, with a slanted kerb beside it. **Mission:** "Hit the ramp". If he rides up it fast enough (over 40 km/h), the scooter flies over the cars in slow motion and lands. Too slow: he stops at the cars, and it plays again from just before. |
| 7.9 | **Kohna thana** | He rides into the thana's yard. A marker. |
| 7.10 | **The kid is left** | **Cutscene.** A constable takes the kid. The kid looks back at Srinivas. |
| 7.11 | **Mission passed** | |
| 7.12 | **₹5,000 and a bandage** | The money goes to his wallet (+₹5,000 toast). From here a white bandage is round his head (a cut on his forehead from the bombs). |
| 8 | **Mission 3: "Go home"** | **Cut** (area load) to Prakhar Hospital, Arya Nagar, in Harsh Nagar's map. Srinivas comes out with his bandage, and his scooter is outside. He rides home through the streets with traffic, to the lane off Eidgah Road. At his door: stage passed. |

Every cutscene can be skipped, landing in the same end state.

### Lines (English and Hindi, in `src/i18n.ts`, `line.s3.<id>`)
- The friends' talk at the stall (5 lines), *"Dada, wo dekho!"*, Srinivas's *"Har Har Mahadev!"*
- Hints: dive, grab, breath, "Hold on, beta" when the kid is on his back, the bombs, the ramp.
- The constable: *"Aap ne bachche ki jaan bacha li, dada."* Srinivas: *"Ghar chhod dena isko."*
- Missions `m.s3.1`–`m.s3.3` and their fails (`fail.s3.breath`, `fail.s3.kid`, `fail.s3.shot`, `fail.s3.ramp`).

## Building blocks

### 1. Srinivas's rig
- `tools/blender/build_ramu_rig.py` gains `'shreeniwas': ('shreeniwas/shreeniwas_rigged.fbx', 'shreeniwas_rig.glb', 1.72, 2048)`,
  built as a player (all the player's clips, the face texture spots).
- The textures in `shreeniwas.zip` are unpacked into `assets/shreeniwas/` for the script.
- Checked as earlier rigs were: the hands (a held kulhad and the handlebar on the palm), the face, the clip poses.
- `stages.ts`: stage 3 = `atal_ghat`, adult, the player `shreeniwas`, its steps and test starts.

### 2. Swimming and diving (new `src/player/swim.ts`)
- **The water:** the area's river polygon is the Ganga. At the ghat the bank drops in steps. A water level (y about
  −1.5 below the steps' top), a water surface shader (brown-green, moving), and a depth of 4 m where the kid sinks.
- **On the surface:** in water past the bank, Ramu's controller hands over to swim: a speed of 1.6 m/s, turning, the
  swim clip, the head and shoulders above the surface, a wake.
- **Under:** Space dives. The camera goes under, with fog and a blue-green tint; W moves him on, the mouse aims him
  down or up. A breath bar (12 s). Space comes back up.
- **Grab:** within 1.5 m of the kid, under water, E. The kid is attached to Srinivas's spine bone (his arms round his
  neck, a pose held from a clip), and swimming slows to 1.2 m/s.
- **Out:** at the ghat steps he climbs out (the `Climbing` clip, short).
- **Clips from Mixamo** (FBX, without skin, into `assets/anims/`): **"Swimming"** (breaststroke or front crawl), **"Treading
  Water"**, **"Swimming To Edge"** (or any climb out of a pool), and a **dive** (e.g. "Diving"). The kid on the back uses
  **"Hanging Idle"** (already there) with the arms changed in the script.

### 3. The scooter
- A new model, a fictional scooter in the style of a 1990s Indian geared scooter (a pressed-steel body, a round headlight on the
  handlebar, a spare wheel at the back, a pillion seat), procedural in `tools/blender/build_vehicles.py` like the other
  bikes. Pale blue, scuffed.
- It drives as the pulsar does (the bike controller in `src/player/drive.ts`), slower, with a softer lean.
- Pillion: the kid sits behind with his arms round Srinivas (a sitting pose).

### 4. The chase (new `src/game/story/stage3.ts`)
- **The Eeco** follows a fixed line behind him, as stage 2's chase did, keeping a gap of 15–35 m. A gunman leans out of the
  window and fires bursts. A hit costs health.
- **Bombs:** thrown on an arc ahead of the scooter, at his line on the road. The red ring and fuse warn; the burst is a
  flash, smoke, a scorch mark and a shake. Damage inside 3 m.
- **Barriers:** five or six parked cars across the road (the existing models), as walls.
- **Failed** if he dies, or if he gets more than 120 m off the route. Again from the last check (the ghat's top, the
  U-turn, the sickle man).

### 5. The sickle man and the shield
- A man (a daaku rig, a lungi, a sickle in his right hand) stands in the road.
- **Scripted:** the scooter slows; Srinivas's hands go to the man's wrist and neck (IK on a held pose). The man is carried
  along beside the scooter for about 3 s.
- **Slow motion** (`d.timeScale`): a bullet from the Eeco, the man swung in front, the hit; the man thrown off, ragdoll-like.
- **The sickle:** a new prop (a curved blade, a wooden handle). Thrown, it spins (12 rad/s at slow speed), the camera follows
  it as the bullet cam did, and it sticks in the shooter's chest. The Eeco crashes.

### 6. The ramp jump (built)
- The first barrier stands 70 m past the barrage's north end (just off the bridge). On the way back the sickle man is
  250 m past its south end, and the second barrier 650 m short of the thana.
- The second barrier: an Ambassador, a Swift and a Bolero across the road, two masked men behind them with pistols, and
  in the left lane three planks against a pile of bricks (3.4 m long, 0.95 m up). A cutscene shows it ("Phir se!",
  "Dada, wo takhte!", "Kas ke pakad, beta. Udna padega!").
- Mission: up the planks, fast (over 7.5 m/s, about 27 km/h), straight at the cars. Too slow on them: a toast, and he
  backs up and goes again (the cars and the verges are walled).
- The jump (slow motion, 0.28): side-on, then from under the cars with the men looking up; 17 m, 2.6 m over the road at
  its top; the landing bump and braking ("Dada... hum udd gaye!", "Bas beta, thana saamne hai.").
- StoryBike.air(lift, tilt): a story's vehicle lifted and pitched (Vehicle.lift, tilt in the traffic's body matrix).

### 7. Kohna thana (built: src/world/kohnaThana.ts)
- From the user's Street View: the cream-yellow compound wall on Kohna Avenue with posters, the gate with the board on
  two black posts (red, cream and blue: थाना कोहना, पुलिस कमिश्नरेट कानपुर नगर, two made-up phone numbers), the
  tin-roofed shed, the single-storey thana with its verandah and duty desk, neem trees, the white police Bolero (stripe,
  light bar), a navy one with a soft top, bikes along the wall. The city's houses are kept off its ground.
- The scene: he pulls up at the gate; he and the boy walk in to the desk; the constable (the guard's body in khaki:
  the police_khaki look, make_variants.py) hears it, keeps the boy, gives the reward (Rs 5,000) and a bandage (the life
  bar full). "Mission passed" card (StoryHooks.passed). Test starts: from=6 (the jump), from=7 (the thana).

### 8. Mission 3: the ride home
- **Prakhar Hospital** gets a front in Harsh Nagar (a fictional board, as the map's hospitals have), with the scooter
  outside.
- **Home:** a house in the lane off Eidgah Road with a door marker.
- The route on the map and the minimap, with Harsh Nagar's traffic.

### 9. The bandage and the money
- The bandage: a white wrap round his head, attached to the head bone. It stays on for mission 3.
- The ₹5,000 goes to the player's wallet as the existing money does.

## Assets I need from the user
- **Mixamo clips** (without skin): Swimming, Treading Water, Swimming To Edge (or a pool climb-out), Diving.
- ~~The thana's place~~: Kohna thana, from the user's pin.
- **Prakhar Hospital's place:** a pin, if it isn't by Chandni Hospital.
- Optional: photos of Atal Ghat's steps and the barrage, as for Palika Stadium.

## Build order (a commit after each)
1. This plan.
2. Srinivas's rig built and checked. Stage 3 in the registry, with a test start at the ghat.
3. The `atal_ghat` area: OSM data, the corridor, the Ganga, the ghat's steps, the barrage and its railing.
4. The tea stall cutscene, the Eeco on the barrage and the kid thrown (beats 1–5).
5. Swimming, diving, grabbing the kid, the men shooting (mission 1). Needs the swim clips.
6. The scooter model and driving, the kid on the pillion.
7. The chase: the Eeco, the bombs, the first barrier and the U-turn (7.1–7.4).
8. The sickle man, the shield and the sickle throw (7.5–7.7).
9. The ramp jump, the thana, the kid left, the reward and the bandage (7.8–7.12).
10. Mission 3 in Harsh Nagar: the hospital, the ride, home.
11. Tuning, both languages.

## Verification
- `npx tsc --noEmit` and `npm run build` pass.
- Playwright scripts per beat (`?debug&stage=3&start=N`), with screenshots:
  - the tea stall, the throw, the dive;
  - swimming, under water, the grab, the kid on his back, the swim back;
  - the bombs landing, a dodge, a hit;
  - the U-turn, the sickle catch, the shield, the sickle in the chest, the ramp flight;
  - the thana and the bandage;
  - the ride home.
- The fails: breath out, the kid lost, shot down, the ramp too slow. Each restarts at its check.
- Both languages. Frame rate on the corridor within the stage 2 range.
