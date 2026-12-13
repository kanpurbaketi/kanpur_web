# Stage 2, part 2: the programme at Brijendra Swaroop Park

## Context
Part 1 is built. Lallan wakes on the water tank, gets his paan and baksa, and walks to Brijendra Swaroop Park. The park is
already dressed (`src/world/bsPark.ts`): the marigold arch, the shamiana over red chairs, the VIP sofas, the stage with its
truss and speakers, and the generator. Part 1 ends at the gate with "Chalo, kaam shuru" (`hooks.step(2)`).

The user has written the rest of the stage (their points 12–42). It has four more missions (3–6):
- fixing the power;
- crowd control for the dancer Bips and the minister;
- the blackout and the two daakus at the generator;
- the daakus' attack on the programme, ending with a slow-motion shot through an Omni's glass.

**This plan is the first deliverable.** Building it comes after the user answers the open questions.

## Open questions
**Decided (2026-12-06): the defaults in brackets.** The venue follows the user's map (below, in 1).

1. **Is "the minister" Sharma ji,** the local neta whose PA called Lallan? [Yes: one man. The PA, his Bahubali and his
   guards are all Sharma ji's.]
2. **Bips' look.** [Her own model, from the user: `assets/bips-dancer` → `bips_rig` (1.64 m, rigged in an A-pose). It
   was `anaya_rig` until then. The paanwala likewise wears the user's `assets/panwadi` → `panwadi_rig` (1.66 m), not the
   uncle's body.] Her dance is a stage item number, energetic, never lewd.
3. **Clips I'll ask for from Mixamo** (FBX, without skin; fallbacks key-posed in Katpootli):
   - a female stage dance, 2–3 of them (e.g. "Bollywood Dance" / "Samba Dancing" / "Wave Hip Hop Dance");
   - "Surrender" / "Hands Up" (the VIPs at gunpoint);
   - a happy dance for Lallan ("Victory" / "Happy Idle" / "Joyful Jump");
   - "Headlock" or a hostage hold, for the leader with the minister;
   - "Climbing" over a barrier, for the fans jumping it ("Climbing" is already in `assets/anims`, possibly enough).
4. **The music** for Bips' dance. [A beat track made in WebAudio (dhol, tabla, a synth bass) until the user drops a
   royalty-free track in `public/audio/music/`. No film songs.]
5. **Losing.** [Each mission restarts from its own start: Lallan dying, Bips dying, the minister dying, the crowd getting
   through, or the Omni getting away.]
6. **Point 42 says "Ramu".** [Read as Lallan.]

## The script, beat by beat
Numbers in brackets are the user's points.

| # | Beat | In the game |
|---|------|-------------|
| 13 | **The venue** [12–16] | The park's programme area is enclosed by a kanat (cloth sheet wall, 2.4 m, striped panels on bamboo), with its own gate and security (2 guards with a metal-detector frame). Inside: **two tents** left of the stage, a **partition** (kanat) right of it, a **woofer and big speaker stacks** left of the stage, the audience's plastic chairs, the VIP **sofas** in front, and a crowd **barrier** (steel crowd-control fencing) between the sofas and the stage. |
| 14 | **The PA** [17] | Part 1's arrival now goes on. The PA (in person: kurta, Nehru jacket, phone always at his ear) waits inside the gate. Cutscene: *"Aa gaye Lallan? Generator room stage ke daayein taraf hai, ahaate ke bahar. Jaao, sab theek karo."* **Mission 3a:** "Go to the generator room". |
| 15 | **Fixing** [18] | The generator room: a tin-roofed brick shed **right of the stage, outside the kanat**, the diesel set inside, the panel board, and cables through a gap in the kanat. Three jobs, each "hold E" with a ring filling while Lallan plays a work clip (`kp_pick_low` / `pick_lock`, the baksa open at his feet): the panel board's fuses, the cable joint, the generator's choke and pull start. It coughs, catches and runs (sound and exhaust smoke from `smoke.ts`). |
| 16 | **Night falls** [19] | A short time-lapse cutscene: the light goes from afternoon gold to dusk to night over the shamiana (see 2), the truss lights and bulb strings come on, people start arriving. |
| 17 | **To the gate** [20] | **Mission 3:** "Go to the venue gate". Within about 4 m of it, the next scene starts. |
| 18 | **Bips arrives** [21] | The crowd streams in and sits. A white car (a modelled SUV) stops at the gate; Bips gets out with two bodyguards. Fans surge at her. **Crowd control:** Lallan walks ahead/beside her to the stage (the escort, see 5) and **pushes** fans away (Push clip, F / PUNCH near a fan). The escort walks at its own pace and stops while fans are on her. At the stage's steps she goes up. |
| 19 | **The minister arrives** [22] | Sharma ji's convoy: his car, Bahubali (big, gold chain, safari suit) and 3 guards. Same again: Lallan escorts him to the sofas through the fans; he sits. |
| 20 | **Keep them clear** [23] | Fans keep coming at both of them (at the stage's front and the sofas). Lallan pushes them back. A pressure bar shows how close they get (see 5). Lasts about 45 s. |
| 21 | **The show** [24–25] | Cutscene: the anchor's swagat (*"Mananeey Sharma ji ka hardik swagat!"*), applause. Bips comes on; the music starts from the speakers (positional audio, the woofer thumping); the audience stands and dances; spotlights follow her across the stage and par cans wash it in colour. |
| 22 | **The barrier** [26] | **Mission 4:** "Stop people jumping the barrier". Fans climb the crowd barrier toward the stage (Climbing clip). Lallan grabs one who is on it or over it and throws him back (a push with a big knockback: `Shove Reaction`/`Falling`). Five who reach the stage = failed. Lasts about 60 s, the jumpers coming faster. |
| 23 | **Blackout** [27] | Everything goes off at once: the truss, the spotlights, the bulb strings, the music (a dying wind-down). The crowd boos (`sfx.boo`). |
| 24 | **Bahubali** [28–29] | Cutscene: Bahubali's torch finds Lallan (a spotlight from his hand, the only light): *"Aee electrician, ka bawaal macha rakkhe ho? Arey khade-khade mooh ka taak rahe ho be?! Bhaag ke jaao generator pe, dekho ka mar gaya hai usme!"* Lallan: *"Ji bhaiya."* **Mission 5:** "Fix the generator". |
| 25 | **The two daakus** [30–32] | At the generator room (in the dark, the torch from his phone): two daakus have cut the cables. One has a toz (a country-made gun), the other a big pair of cable scissors. A short cutscene from behind a stack of drums: the toz man puts his gun down on the drum and rubs khaini (tobacco) in his palm. |
| 26 | **The stone** [33–34] | A stone at Lallan's feet. **Aim and throw** (see 6): hold aim, an arc shows, release. **Head hit:** the toz man drops; the scissors man comes at Lallan; a fist fight; the toz man gets up and joins in, with his fists (his gun stays on the drum, out of the fight). **Miss:** the toz man grabs his gun and shoots Lallan dead: mission failed, retry from the throw. |
| 27 | **Fixed** [35–36] | Both daakus down. "Hold E" to join the cut cables. The lights come back, the music picks up again, the crowd cheers. Lallan does a happy dance. |
| 28 | **The shot** [37] | A gunshot from the venue. A man (one of the minister's guards) comes flying backwards out through the kanat beside Lallan, tearing it, and lands dead at his feet, his gun beside him. |
| 29 | **Through the hole** [38] | Cutscene: Lallan looks through the tear. On the stage and at the sofas, Bips, Sharma ji, the anchor and the guests stand with their hands up; daakus point guns at them. The crowd scrambles for the exits. |
| 30 | **Mission 6, the Bips daaku** [39–41.1] | **Mission 6:** "Save Bips and Sharma ji". Lallan picks up the guard's gun (the revolver). First the daaku holding Bips at gunpoint: he shoots back at Lallan too. When he dies, Bips runs to Lallan and keeps behind him (follows, crouches by cover). **No pause:** the game runs on. |
| 31 | **The rest** [41.2] | The other daakus (the existing `daakus.ts` AI) shoot back from the stage and the chairs; Lallan kills them in any order. Bips must live. The crowd runs out. |
| 32 | **The gate** [41.3] | When the last of them dies, the daaku leader is at the gate with Sharma ji in a headlock, walking him to a parked **Maruti Omni**, with 3 more daakus covering. Lallan kills them. Then the leader pushes Sharma ji into the Omni, gets in, and it pulls away. |
| 33 | **Three bullets** [41.3–41.4] | Slow motion (`Director.timeScale` 0.15). The Omni moves off slowly; Lallan has **3 bullets**. A head shot on the leader through the rear glass: the bullet cam (`Gun.onHitting`) follows it in slow motion, the glass shatters, the leader slumps. Three misses = the Omni gets away: failed, retry from the gate. |
| 34 | **Sharma ji** [41.5] | The Omni rolls to a stop. Sharma ji climbs out, shaken. |
| 35 | **The end** [42] | Cutscene: Sharma ji gives Lallan his own revolver (*"Aaj se tum hamare aadmi ho."*). Bips kisses him on the cheek and walks away. **Mission passed.** Stage 2 done. |

Every cutscene can be skipped (Skip / Enter), landing in the same end state, as in part 1.

## Building blocks

### 1. The venue (`src/world/bsVenue.ts`), after the user's map
**The user's map:**
- three rings, one inside the other:
  - an **outer sheet** wall;
  - an **inner sheet** wall;
  - a steel **barrier** round the stage, the sofas, the chairs and the speakers.
- The **poor crowd** stands between the barrier and the inner sheet.
- The **gate** runs in through all three rings to the chairs.
- The **generator room** is between the two sheets, on the stage's right.
- The **speakers** are left of the stage.

**Built (step 2):**
- The programme moved 3 m deeper, so the metro pier stands between the sofas and the stage.
- The outer sheet's front corners are cut where the roads come close.

The earlier notes follow.
- **The kanat enclosure** round the shamiana and the stage, with its gate on the arch's line. Panels are instanced and each
  is a wall for collision. One panel beside the generator room has a **torn** version (as stage 1's torn sheet), swapped in
  at beat 28, and passable.
- **Two tents** left of the stage (green room and tent-house store, with a canvas door) and a **kanat partition** right of it.
- **The sound:** a woofer and two speaker stacks left of the stage, plus a mixing desk on a table.
- **The crowd barrier:** a row of steel crowd-control fence panels between the sofas and the stage, climbable at set points.
- **The generator room:** a brick shed with a tin roof right of the stage, outside the kanat, holding the existing generator.
  Part 1 moved the generator left because the metro's viaduct crosses the stage's right. The room goes on the right as
  the script says, placed between the viaduct's piers, and part 1's arrival shot is re-framed.
- **Lights for the night:**
  - the truss par cans (coloured, flashing to the beat);
  - 2 follow spots on stands at the back, tracking Bips (cone beams with `beamMaterial`, plus a real `SpotLight` for one);
  - bulb strings (`halos`) along the shamiana and the arch.

  They're all switchable together for the blackout.
- **The gate:** a metal-detector frame, two guards, and a space for the cars to stop.

### 2. Night inside the stage
Stage 2 is by day (`NIGHT` is a constant in `src/world/night.ts`). The time-lapse needs night to be a **level** instead of
a switch:
- `setNightLevel(k)` tweens `nightUniform`, the sun and sky, the fog and the exposure from `DAWN`'s look through dusk to
  `NIGHT`'s.
- The street lamps' light pools (`LightPool`), the windows' glow and the crickets fade in.
- Everything that today reads `NIGHT` once at build time is checked: what can't blend is built for night and hidden by
  day.
- Stage 1 and Explore keep their current behaviour.

### 3. The cast
| Who | Body | Notes |
|---|---|---|
| **The PA** | `pa_rig` (the user's model: white shirt, glasses) | phone held (`HandProp`), voice already in part 1 |
| **Sharma ji (minister)** | `politician_rig` (the user's model: white kurta-pyjama, maroon Nehru jacket) | fictional, no party symbols |
| **Bahubali** | `bahubali_rig` (the user's model: black shirt, orange gamchha, chains), torch in hand | |
| **Minister's guards** (3) and **Bips' bodyguards** (2) | `security_rig` / `security_thin_rig`, black safari suits | the guards are killed in beats 28–29 |
| **Bips** | stand-in `anaya_rig` in a stage costume look; her own model later (open question 2) | dances, hands up, runs and follows |
| **The anchor** | `anchor_rig` (stage 1's) | |
| **Daakus** | `daaku_member_rig`, `daaku_leader_rig` (Explore's) | the leader in his red pagdi |
| **Fans and audience** | the existing crowd rigs (`pedestrians.ts`, `figures.ts`) | seated, standing and dancing; fans are crowd actors with a target |

### 4. Clips (Lallan's rig, and the others through `build_ramu_rig.py` / Katpootli)
- **Already there:** `Push`, `Shove Reaction`, `Climbing`, `Throw Object`, `Hip Hop Dancing`, `Silly Dancing`, `Sitting
  Clap`, `Yelling`, `Angry Point`, the punches and hits, the gun clips, `kp_car_in/out/sit`, `kp_pick_*`, `Falling*`,
  `Knocked Out`, `Getting Up`.
- **Asked from the user** (open question 3): Bips' dances, Hands Up, a happy dance, a headlock.
- **Key-posed in Katpootli** where nothing comes:
  - `hands_up`;
  - `hostage_hold` / `hostage_held` (the leader's arm round the neck, the minister stumbling);
  - `khaini_rub` (palm and thumb);
  - `torch_point`;
  - `phone_ear` (the PA);
  - `kiss_cheek` (Bips leaning in);
  - `give_gun`.
- **Into `ONCE`:** `throw`, `push`, `hands_up` entry, `give_gun`.

### 5. Crowd control (new `src/game/crowdControl.ts`)
- **Fans:** crowd actors given a target (Bips or Sharma ji). They run at it and, once within 1.2 m, stand and press
  (`Yelling` and reaching). Each fan touching a VIP fills a **pressure bar** on the HUD. Full bar = mission failed.
- **The push:** F / PUNCH near a fan in these missions is a **push**, never a punch (no damage, nobody hurt). The fan
  staggers 2–3 m back (`Shove Reaction`), falls now and then, and gets up and comes again after a while.
- **The escort:** the VIP and the guards walk a fixed path (gate → stage steps; gate → sofa). The VIP stops while a fan is
  on him or her and goes on when clear. The guards push too, but slowly; Lallan does most of it.
- **Mission 4's barrier:** jumpers come to the barrier's climbing points, climb (2 s), drop over, then run for the stage
  steps. Lallan can throw them while they are on it or over it. A count on the HUD, "3/5 on the stage", and fail at 5.
- The spawn rates rise over each phase. Fans come from the seated audience, which refills from the gate.

### 6. The stone throw (`src/player/gun.ts`: a third weapon, `stone`)
- Picking the stone up gives `stone` as the weapon. Aim (right mouse / AIM) shows a dotted ballistic arc and its landing
  ring. Fire throws (the `Throw Object` clip, the release on its frame).
- The stone flies the arc (gravity, no drag). A hit on a head sphere = knocked down. Anything else = a miss.
- **One stone.** A miss triggers the daaku's scripted response: gun up, shot, death, failed.
- Built so stones can be used again later (more than one, picked up from the ground).

### 7. The fist fight at the generator
- The two daakus use the crowd's fist fighting (the same as hostile pedestrians), with their own health:
  - the scissors man is a little tougher;
  - the toz man gets up after about 6 s, never picks his gun up again, and fights with fists.
- Both down (knocked out) = the fight ends.

### 8. The gunfight (mission 6)
- **The guard's revolver:** picked up with E from the flying man's body. Ammo: 30 rounds, plus more from fallen daakus (E).
- **The daakus:** `src/game/daakus.ts` as in Explore (seeing, cover, shooting, head shot kills).
  - Placed as the script asks: one holding Bips at gunpoint on the stage, 5–6 among the chairs and the sofas, 3 at the gate
    with the leader.
  - The one on Bips doesn't move until shot at or Lallan shows himself.
- **Bips:** once freed, a follower (stays 2 m behind Lallan, crouches when he stops, runs when he runs, never in his line of
  fire). She has health. Bips dead = failed.
- **The crowd:** panics and runs for the gates and the kanat's tears (pedestrians' flee), and is cleared from the venue.
- **The hostage:** the leader walks Sharma ji along a path to the Omni, the minister in front of him (a shot that would hit
  the minister hits him instead, and the minister dead = failed).
- **The Omni** (see 9) moves off on a short scripted path. Slow motion at 0.15 while it's in range. The mission box shows
  "Bullets: 3". `Gun.onHitting` hands a leader head shot to the bullet cam: it passes the rear glass, the glass **shatters**
  (the pane swapped for a broken one, shards thrown out), and the leader slumps over the wheel. The Omni rolls to a stop.

### 9. Vehicles
- **Maruti Omni**: built in Blender like the Maruti (`tools/blender/build_vehicles.py`): the boxy van, the sliding door,
  separate rear glass (to shatter), a rusty white livery. The pipeline is `split_wheels` → `make_lod`; its own wheels.
- **Cars for the arrivals:** existing models (a white SUV-like car for Bips: the `bolero`; an `ambassador` with a red
  light for Sharma ji, made-up number plates), driven on a short path to the gate (no traffic sim).

### 10. Sound
`sfx.ts` / `phone.ts` style (a recording if dropped in `public/audio/`, otherwise WebAudio):
- the generator starting (cough, catch, idle loop), with the room's hum;
- **music** for the dance (open question 4), from the speakers (positional), with the woofer's thump;
- the crowd: cheering, chanting "Bips! Bips!", booing (already), screaming and running;
- a power-down whine at the blackout;
- the stone's whoosh and the head thud;
- glass shattering;
- the slow-motion audio (everything pitched down while `timeScale` < 1).

### 11. Missions on the maps and the HUD
- **Mission 3:**
  - 3a: the generator room;
  - 3b: the gate;
  - then "Escort Bips", "Escort Sharma ji", "Keep the fans off" (the pressure bar).
- **Mission 4:** the barrier (the count).
- **Mission 5:** the generator room, then the throw, then the fight.
- **Mission 6:** the Bips daaku, then "Kill the daakus (n left)", then the gate, then "Bullets: 3".
- **Fail and retry:** the existing Mission failed card, with Retry from the mission's start (a checkpoint saves the
  stage state: night, crowd seated, who is where).
- **Test starts** (the Testing menu): `from=3` the PA, `from=4` the barrier, `from=5` the blackout, `from=6` the hole in
  the kanat, plus `&beat=` for the Omni.

## Critical files
- **New:**
  - `plans/12-stage2-part2.md`
  - `src/game/story/stage2b.ts` (beats 13–35)
  - `src/game/crowdControl.ts`
  - `src/world/bsVenue.ts` (the kanat, the tents, the barrier, the generator room, the night lights), if `bsPark.ts` gets
    too big
  - `tools/blender/build_omni.py` (or in `build_vehicles.py`)
- **Changed:**
  - `src/game/story/stage2.ts` (on into part 2, the new test starts)
  - `src/world/bsPark.ts`
  - `src/world/night.ts` (a night level)
  - `src/player/gun.ts` (the stone, ammo pickup, the 3-bullet limit)
  - `src/player/ramu.ts` (push and throw-back, happy dance)
  - `src/game/daakus.ts` (placement by script, the hostage walk)
  - `src/world/pedestrians.ts` (fans with a target, the push, panic)
  - `src/world/storyProps.ts` (the stone, the torch, cable scissors, khaini, the broken glass)
  - `src/game/story/sfx.ts`
  - `src/i18n.ts` (lines, missions, hints; Hindi and English)
  - `src/game/stages.ts` (missions 3–6, test starts)
  - `src/ui/hud.ts` (pressure bar, counts, bullets)
  - `tools/katpootli/clips.mjs`, `tools/blender/build_ramu_rig.py`
  - the rigs in `public/models`

## Build order (a commit after each)
1. This plan.
2. **The venue:** the kanat, the tents, the partition, the speakers, the barrier, the generator room, the gate's security;
   the night lights (switchable).
3. **Night as a level** (`night.ts`), and the time-lapse.
4. **The PA, mission 3a and the fixing** (beats 13–17): the "hold E" jobs, the generator running.
5. **Crowd control:** fans, the push, the pressure bar; Bips' and Sharma ji's arrivals and escorts (beats 18–20). New
   looks and cars.
   *Built (2026-12-06):* `src/game/crowdControl.ts` (fans, the shove on the punch key, the guards' shoves, the escort),
   `src/game/story/stage2c.ts` (the seated audience and the standing crowd as figures, the white Bolero and the black
   Ambassador with its red light at the kerb, the two escorts, 45 s of keeping them clear, a full bar restarting the
   part), `src/ui/pressure.ts`; the stage's side steps rebuilt to climb toward the stage. Test start 5. Still to come:
   Bips' costume and the guards in black safari, the crowd's chanting. The PA, Bahubali and Sharma ji now wear the user's own models (pa_rig, bahubali_rig, politician_rig).
   *Changed (2026-12-07), from the user's map:* the gate's corridor is fenced with barriers from the outer sheet to the
   main barrier's gap (`CORRIDOR` in `bsVenue.ts`; the left one broken at the staff gap, f 5.9–7.3), the poor crowd stands
   either side of it in both bands, and the fans come from there: they walk to a point on the corridor's barrier or the
   main barrier's front near the gate, climb it (grab, then over) and run for the VIP. Lallan's shove on a climber throws
   him back over (he lies, gets up and goes home); one already over is shoved as before. Thrown and shoved are counted.
   Keep-clear uses the same climbers, running through the gap to the stage and the sofas. The fans in the chairs are gone.
6. **The show and mission 4** (beats 21–22): the swagat, the dance, spotlights, music, the barrier jumpers.
   *Built (2026-12-07):* `src/game/story/stage2d.ts` (the anchor up the side steps with the hand mic, the swagat and
   Bips called on, applause; Bips dancing across the stage, the follow spots' beams and a real spot on her, the audience
   on its feet and bobbing on the beat; Bahubali's call, mission 4), `src/game/story/music.ts` (the WebAudio dance beat,
   or public/audio/music/show.mp3 if dropped in; louder near the stacks), `Jumpers` in `src/game/crowdControl.ts`
   (over the barrier at eight points, thrown back with the shove; five at the stage restarts it). The tent house's men
   go home at dusk. Test start 6. The washes don't change colour yet.
7. **The blackout, Bahubali, mission 5** (beats 23–27): the torch, the two daakus, the stone, the fight, the fix, the happy
   dance.
   *Built (2026-12-07):* `src/game/story/stage2e.ts` (the blackout: lights, spots and music wind down, boos;
   Bahubali's torch on Lallan and his line; Lallan's phone torch; mission 5 out through the staff gap to a stack of drums
   by the generator room; the two daakus by a lantern, one with cutters at the joint, the other with his toz laid on the
   drum, rubbing khaini; the stone, E to take it, an arc to aim with the camera, the punch key throws), `src/game/stone.ts`
   (the throw, the arc, a head hit), `src/game/brawl.ts` (the fist fight; the toz man up after 6.5 s to join in),
   Ramu's `throw` punch clip. A miss: he takes up the toz and shoots, failed, again from the stone; knocked out in the
   fight, the same. Then E at the joint, the ring, the lights and music back, applause, Lallan's dance. Test start 7.
8. **The shot, the tear, mission 6 first half** (beats 28–31): the flying guard, the hostages, the gun, Bips following,
   the daakus.
   *Built (2026-12-07):* `src/game/story/stage2f.ts` (a shot, Sharma ji's guard flying backwards out through the inner
   kanat, tearing it (its wall taken out of the collision world), the revolver by him: E, `hooks.combat()` makes the Gun
   in the story; through the tear, the crowd running, Bips and the anchor with their hands up on the stage, a daaku at her
   back; Sharma ji and Bahubali at the sofas with the leader's toz on them; the leader takes Sharma ji off, Bahubali
   runs, the audience is gone), `src/game/hostages.ts` (hands up by the arms' IK, as no clip came; a toz aimed from a
   fist; hostages Lallan's bullets can hit), `Daakus.placed` in `src/game/daakus.ts` (six men placed in the venue, two on
   the stage keeping their places). Bips, freed, keeps behind him and to his left. A bullet in Bips or Lallan shot down:
   failed, again from the tear. Test start 8. Ammo is not counted yet (step 9's three bullets).
9. **The Omni** and the gate (beats 32–34): its model, the hostage walk, slow motion, three bullets, the glass.
   *Built (2026-12-07):* `src/game/story/stage2g.ts`. The Omni is `models/omni.glb` (`build_vehicles.py omni`: a lofted
   shell with the windows cut out, the rear glass its own mesh, painted off-white in the game). At the arch the leader
   holds Sharma ji in a headlock (`headlock` in `src/game/hostages.ts`: arm IK round the throat, the toz at his temple;
   Sharma ji's hands up by IK) and walks him to the Omni's sliding door. Three daakus cover them (`Daakus.placed`);
   mission 6 goes on, "Stop the leader at the gate", with a count. A bullet in Sharma ji, or Lallan shot down: failed,
   again from the gate. Then the leader pushes Sharma ji in, takes the wheel (parented to the Omni, `sitting_talking`)
   and drives off along the kerb; slow motion at 0.15, the revolver loaded with three rounds (`Gun.ammo`, shown on the
   HUD; empty, the trigger clicks). A shot within 0.15 m of his head through the back: the bullet cam (looking in through
   the rear window once it lands: `BulletCam.start(..., landUp)`), the glass shatters (70 shards, falling to the road),
   he slumps (`slump`), the Omni rolls to a stop. Three misses or 42 m away: "The Omni got away", again from the Omni
   pulling away (not from the gate). Sharma ji climbs out: "Hey Bhagwan... I am alive." Test start 9. No engine sound yet.
   Also fixed: after aiming, a clip that holds the arm still (his idle) left it raised, because the mixer only writes a
   bone whose value changed; the gun now puts back the clip's pose on bones the mixer skipped.
10. **The end** (beat 35), Mission passed; fail and retry checkpoints for every mission.
   *Built (2026-12-07):* the end of `src/game/story/stage2g.ts`. Behind the stopped Omni Sharma ji tells Lallan "Aaj se
   tum hamare aadmi ho" and holds out his own revolver (his arm's IK: the rigs' `give`/`take` squat to the floor), held in
   his fist (`gunInFist`); Lallan reaches for it (`offer`) and it is his (the guard's put away first). Sharma ji steps
   back, Bips comes to Lallan's side and leans in to his cheek (her spine and neck bent: no clip), then walks off back
   through the arch while he watches. Mission passed: "Sharma ji is safe, and Lallan is his man now". Stage 2 has 9 steps;
   test start 10 (the end, the Omni 14 m up the kerb). The scenes after the Omni stops are played behind it and from
   the road side: a few metres up the kerb a wall runs 2.4 m off its kerb side. The Omni is gone 9 m before the lane's
   end (about 13 m, not 42), and rolls to a stop short of it. `ClipGuard` (`hostages.ts`): the clip's pose put back on
   bones a story poses, where the mixer left them alone. Every mission already restarts on failure within the run
   (crowd control, the barrier, the stone and the fight, the gunfight, the gate, the Omni); there are no saved
   checkpoints across a reload, in any stage.
11. **Tuning:** shots, timings, both languages, phone layout, frame rate with the full venue crowd.
   *Changes from the user's list (2026-12-07):*
   - **The guards' sheet:** the daakus cannot see through tall cam-less walls (`sightLine` in `collide.ts`, walls of 1.9 m
     and up). The flying guard tears the inner kanat; Lallan sees in through the tear.
   - **Bips' man first:** the gang is blind (`Daakus.blind`) till Lallan's first shot. If that shot hits any other daaku
     while the man on Bips is up, he shoots her: she falls and, 1.8 s later, mission 6 fails ("Get him first!").
   - **Guns:** the guard's gun is the user's 1911 (`models/pistol_1911.glb`), and Sharma ji's gift is the user's Beretta
     (`models/beretta.glb`). Both are built by `build_props.py` (`build_pistol`). The gun slot's model is swapped
     (`Gun.useModel`, the HUD says "Pistol"). The tear step needs the pistol taken first: it is 0.6 m from the pistol,
     and reaching a later step used to skip the pickup.
   - **The daakus move:** cover spots between the chair rows and behind the sofas. They go, duck (a crouch clip, a lower
     hit height), peek, and move on, routed round the chair blocks (`seatingRoute`, `src/game/seating.ts`). Chair rows,
     sofas and poles are bullet-stopping walls.
   - **The Eeco:** the user's Eeco (`models/eeco.glb`, `build_vehicles.py eeco`; the tailgate glass is its own mesh)
     replaces the Omni.
   - **Guards:** they walk at a walking pace, with hysteresis, so they don't stop and start.
   - **The dance:** the crowd claps, dances, cheers and whistles: new baked poses in `build_figures.py`, a whistle
     stand-in sound, and applause.
   - **One punch:** it shoves every fan in a cone in front of Lallan. The ones hit go home.
   - **Solid people:** fans keep apart from each other, from the seated crowd, from Lallan and from walls (chair rows,
     poles). They are routed through the aisles, and a stuck fan tries the other lane.

## Verification
- `npx tsc --noEmit` and `npm run build` pass.
- **Part 1 still plays through unchanged**, up to the gate. **Stage 1 unchanged.**
- **`scripts/stage2part2.mjs`** (Playwright, test starts 3–6):
  - screenshots of every cutscene shot;
  - the escort with fans pushed away, and with them let through (the bar fills; fail and retry);
  - the barrier: throws, and 5 on the stage (fail);
  - the stone: a hit (the fight follows) and a miss (death, retry);
  - mission 6: Bips following, the daakus' count going down, the hostage walk, the slow-motion shot through the glass,
    and three misses (fail).
- **Night:** the time-lapse from afternoon to night with no pops; frame rate at night in the full venue (target: the
  mela's).
- **Both languages;** phone width (390 px) and sideways.
- **Taste:** Bips' dance and the kiss stay PG-13 in framing; no real parties, politicians, symbols or songs.
