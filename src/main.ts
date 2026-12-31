import { CityLandmarks, clearFor } from './world/cityLandmarks';
import { MotiJheelLake, clearMotiJheelLake } from './world/motiJheelLake';
import { JapaniGarden, prepareJapaniGarden } from './world/japaniGarden';
import { TulsiUpvan, prepareTulsiUpvan } from './world/tulsiUpvan';
import { LAL_IMLI, LalImli, clearLalImli } from './world/lalImli';
import { KEM_HALL, PhoolBagh, preparePhoolBagh } from './world/phoolBagh';
import { KANPUR_CENTRAL, KanpurCentral, clearKanpurCentral } from './world/kanpurCentral';
import { JK_TEMPLE, JkTemple, prepareJkTemple } from './world/jkTemple';
import { GREEN_PARK, GreenPark, prepareGreenPark } from './world/greenPark';
import { CHRIST_CHURCH, ChristChurch, prepareChristChurch } from './world/christChurch';
import { ANANDESHWAR, Anandeshwar, prepareAnandeshwar } from './world/anandeshwar';
import { SarsaiyaGhat, prepareSarsaiyaGhat } from './world/sarsaiyaGhat';
import { MassacreGhat, prepareMassacreGhat } from './world/massacreGhat';
import { ISKCON, Iskcon, prepareIskcon } from './world/iskcon';
import { PANKI, PankiTemple, preparePankiTemple } from './world/pankiTemple';
import { IIT_LIBRARY, IitLibrary, prepareIitLibrary } from './world/iitLibrary';
import { IIT_GATE_CLEAR, IitGate, prepareIitGate } from './world/iitGate';
import { CSJM_CLEAR, CsjmGate, prepareCsjmGate } from './world/csjmGate';
import { JAJMAU, JajmauDargah, prepareJajmauDargah } from './world/jajmauDargah';
import { LLR, LlrHospital, prepareLlrHospital } from './world/llrHospital';
import { SANJAY_VAN, SanjayVan, prepareSanjayVan } from './world/sanjayVan';
import { GUMTI, GumtiMarket, prepareGumtiMarket } from './world/gumtiMarket';
import { KamalaNehruPark, prepareKamalaNehruPark } from './world/kamalaNehruPark';
import { GandhiPark, prepareGandhiPark } from './world/gandhiPark';
import { MEMORIAL_CHURCH, MemorialChurch, prepareMemorialChurch } from './world/memorialChurch';
import { RAVE_MOTI, RaveMoti, prepareRaveMoti } from './world/raveMoti';
import { PANKI_THERMAL, PankiThermal, preparePankiThermal } from './world/pankiThermal';
import { BRAHMAVART, BrahmavartGhat, prepareBrahmavartGhat } from './world/brahmavartGhat';
import { NANA_SMARAK, NanaRaoSmarak, prepareNanaRaoSmarak } from './world/nanaRaoSmarak';
import { VALMIKI, ValmikiAshram, prepareValmikiAshram } from './world/valmikiAshram';
import { PATTHAR, PattharGhat, preparePattharGhat } from './world/pattharGhat';
import { KANPUR_AIRPORT, KanpurAirport, prepareKanpurAirport } from './world/kanpurAirport';
import { BLUE_WORLD, BlueWorld, prepareBlueWorld } from './world/blueWorld';
import { NAVEEN, NaveenMarket, prepareNaveenMarket } from './world/naveenMarket';
import { JainGlassTemple, prepareJainGlassTemple } from './world/jainGlassTemple';
import { PLACE_CLEAR } from './world/placeClear';
import { TapeshwariTemple, prepareTapeshwari } from './world/tapeshwariTemple';
import { DwarkadhishTemple, prepareDwarkadhish } from './world/dwarkadhishTemple';
import { DHRUV_TEELA, DhruvTeela, prepareDhruvTeela } from './world/dhruvTeela';
import { ANWARGANJ, AnwarganjStation, prepareAnwarganj } from './world/anwarganjStation';
import { BuddhaPark, prepareBuddhaPark } from './world/buddhaPark';
import { KANPUR_JAIL, KanpurJail, prepareKanpurJail } from './world/kanpurJail';
import { KANPUR_COURT, KanpurCourt, prepareKanpurCourt } from './world/kanpurCourt';
import { KOTWALI, Kotwali, prepareKotwali } from './world/kotwali';
import { GGS_STADIUM, GgsStadium, prepareGgsStadium } from './world/ggsStadium';
import { AzadPark, prepareAzadPark } from './world/azadPark';
import { CC_COLLEGE, ChristChurchCollege, prepareChristChurchCollege } from './world/christChurchCollege';
import { BARA_DEVI, BaraDevi, prepareBaraDevi } from './world/baraDevi';
import { SIDDHNATH, Siddhnath, prepareSiddhnath } from './world/siddhnath';
import { CentralPark, prepareCentralPark } from './world/centralPark';
import { METHODIST, MethodistSchool, prepareMethodistSchool } from './world/methodistSchool';
import { URSULA, UrsulaHospital, prepareUrsulaHospital } from './world/ursulaHospital';
import { TEXTILE, TextileInstitute, prepareTextileInstitute } from './world/textileInstitute';
import { CARDIOLOGY, Cardiology, prepareCardiology } from './world/cardiology';
import { JK_CANCER, JkCancer, prepareJkCancer } from './world/jkCancer';
import { CHEST, ChestHospital, prepareChestHospital } from './world/chestHospital';
import { EYE_HOSPITAL, EyeHospital, prepareEyeHospital } from './world/eyeHospital';
import { PULSES, PulsesInstitute, preparePulsesInstitute } from './world/pulsesInstitute';
import { IIT_ACADEMIC, IitAcademic, prepareIitAcademic } from './world/iitAcademic';
import { IIT_HALLS, IitHalls, prepareIitHalls } from './world/iitHalls';
import { builtPlace } from './world/builtPlaces';
import { KAMLA_TOWER, KamlaTower, prepareKamlaTower } from './world/kamlaTower';
import { ST_PATRICKS, StPatricks, prepareStPatricks } from './world/stPatricks';
import { CAWNPORE_CLUB, CawnporeClub, prepareCawnporeClub } from './world/cawnporeClub';
import { Z_SQUARE, ZSquare, prepareZSquare } from './world/zSquare';
import { NanaRaoPark, prepareNanaRaoPark } from './world/nanaRaoPark';
import { GhantaGhar, prepareGhantaGhar } from './world/ghantaGhar';
import { ZooGate, prepareZooGate } from './world/zooGate';
import { Jhakarkati, prepareJhakarkati } from './world/jhakarkati';
import { GSVM, Gsvm, prepareGsvm } from './world/gsvm';
import { CSA, CsaUniversity, prepareCsaUniversity } from './world/csaUniversity';
import { RAVE3, Rave3, prepareRave3 } from './world/rave3';
import { HBTU, Hbtu, prepareHbtu } from './world/hbtu';
import { loadStudio } from './studio/apply';
import { Actor } from './world/actors';
import { updateCull } from './world/chunks';
import { AdaptiveRes } from './game/adaptiveRes';
import { FOOTPATHS } from './world/footpaths';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { addSolids } from './world/solid';
import { AutoSolid } from './world/autoSolid';
import { Ponds, POND_LEVEL } from './world/ponds';
import { CollisionWorld } from './player/collide';
import { ADULT, Ramu, SRINIVAS, TEEN } from './player/ramu';
import { Gun } from './player/gun';
import { Daakus } from './game/daakus';
import { melaPeople, population } from './world/figures';
import { MissionBox } from './game/story/director';
import { KUAN, MELA, STAGE_ENTRY } from './world/melaSite';
import { Blood } from './world/blood';
import { CROWD_MAX, loadSettings, onSettingsChange } from './game/settings';
import { Stats, repairRs } from './game/stats';
import { Hud } from './ui/hud';
import { Health } from './game/health';
import { Menu } from './ui/menu';
import { isTouch, setupMobile } from './ui/mobile';
import { City } from './world/city';
import { Landmarks } from './world/landmarks';
import { prepareMetroStations } from './world/landmarks/metroStation';
import { Pedestrians } from './world/pedestrians';
import { makeStalls, Traffic } from './world/props';
import { makeOccupancy, StreetDetail } from './world/streetDetail';
import { Litter } from './world/litter';
import { treeUniforms } from './world/trees';
import { MapData, pointInPoly, project } from './world/types';
import { loadSurfaces } from './world/surface';
import { waterTime } from './world/water';
import { weatherScene } from './world/weather';
import { Weeds, weedWind } from './world/weeds';
import { DAWN, DUSK, LightPool, NIGHT, onNightLevel, setNightLevel, updateGlow } from './world/night';
import { LampPools, lampColor } from './world/lampPools';
import { Controls, label } from './game/controls';
import { Driving } from './player/drive';
import { Mela } from './world/mela';
import { Vendors } from './world/vendors';
import { HOME, loadManifest, playable } from './game/parts';
import { clipRoadsToMela, TEAR } from './world/melaSite';
import { CORRIDOR, corridorWalks, NAGAR_NIGAM, prepareRoute, SHIVAJI_START, Stage1Route } from './world/stage1Route';
import { startChoice } from './game/start';
import { account } from './game/account';
import { stage as stageOf, partArea, partOf, partFrom, MULTI_PART, type Stage } from './game/stages';
import { stage3Home } from './game/story/stage3c';
import { clearHomeGround, HOME_DOOR, HOME_RING, HOME_START } from './world/srinivasHome';
import { clearEidgahRow } from './world/eidgahRow';
import { StageEdge } from './world/stageEdge';
import { Falling } from './world/falling';
import { ageCheck, goFree, guardBack, introCard, loadingFailed, loadingScreen, passedCard, toast, UserChip } from './ui/shell';
import { Director } from './game/story/director';
import { stage1 } from './game/story/stage1';
import { stage2 } from './game/story/stage2';
import { stage3 } from './game/story/stage3';
import { stage4 } from './game/story/stage4';
import { stage5 } from './game/story/stage5';
import { stage5Ghat, stage5Night } from './game/story/stage5c';
import { stage6 } from './game/story/stage6';
import { stage7 } from './game/story/stage7';
import { stage8 } from './game/story/stage8';
import { stage9 } from './game/story/stage9';
import { stage10 } from './game/story/stage10';
import { dressSchools, schoolGround } from './world/schoolSites';
import { dressMinister, ministerGround } from './world/ministerSites';
import { dressPub, pubGround, PUB_SPAWN } from './world/pub';
import { atmGround } from './world/atmBooth';
import { HOSPITAL_PLACE, setAtmStage } from './world/aryaNagarRoad';
import { rideClear } from './world/lallanRide';
import { sisamauKeepOff } from './world/sisamauBazar';
import { Hospital } from './world/hospital';
import { CutCam } from './game/story/cutcam';
import { Wallet } from './game/money';
import { Food } from './game/food';
import { cinemaGround, clearCinemaGround } from './world/khandarCinema';
import { siteOf } from './world/sites';
import { LEVEL as GANGA_LEVEL } from './world/ganga';
import { stage1Part2 } from './game/story/stage1b';
import { BulletCam, exploreAmbush, wellSpot } from './game/story/explore';
import { type Part3From, stage1Part3 } from './game/story/stage1c';
import { CartKeepers } from './world/cartKeepers';
import { GateQueue } from './world/gateQueue';
import { CityAmbience } from './game/ambience';
import { playSfx, preloadSfx } from './game/story/sfx';
import { onLang, t, tk, type Key } from './i18n';

/*
 Debug URL params:
   ?cam=x,y,z,yaw,pitch   fixed camera (meters, radians), player hidden
   ?at=lat,lon,heading    camera at eye height at a real spot, heading in compass degrees (Mapillary photo spots)
   ?spawn=lat,lon         start Ramu at a real spot (?spawn=shivaji: by the statue, stage 1's start; inside: in the mela;
                          mela: in the alley outside the torn place; metro: by the station, outside stage 1's walls)
   ?time=day              afternoon instead of the default night
   ?debug                 FPS / draw-call overlay
   ?traffic=0             no vehicles
   ?peds=90               number of pedestrians kept around the player, overriding the admin setting (0 = none)
   ?fov=20                camera field of view in degrees (small = zoomed in, for character close-ups)
   ?ao=0 / ?ao=1          force ambient occlusion off / on (default: on for mouse devices, off for touch)
 window.__ready is set once the first frame has rendered (for screenshot scripts).

 The game opens with Ramu at Chhatrapati Shivaji chowk (the Shivaji Putla gate), free to go where he likes: no stage,
 no login. Choosing a stage (menu → Stages, or ⓘ) needs a signed-in player with that stage unlocked; the page reloads
 with ?stage=N, the loading page (5 s, with the ad) covers the world while it loads, and the stage's introduction
 and then its instructions (src/game/objectives.ts) begin. In development, ?debug skips the loading page (test scripts).
*/
interface Play { stage: Stage; run: number | null }
const params = new URLSearchParams(location.search);
/** a test start (menu → Testing, development only): the mission to begin the stage at */
/** Explore world (menu → Explore world): free roam as grown-up Ramu, with weapons (src/player/gun.ts) */
const EXPLORE = params.has('explore');
/** whose world is explored: 1 Moti Jheel as Ramu (the daakus), 2 Harsh Nagar as Lallan (?explore=2: on the road, by day) */
const EXPLORE_N = EXPLORE ? Number(params.get('explore')) || 1 : 0;
/** a visit to a built place from the map (menu → Map or Places, builtPlaces.ts): free roam there as Lallan */
const VISIT = !params.has('stage') && params.get('as') === 'lallan';
/** m from the mela's edge at which its people start loading (they take a few seconds to come in) */
const MELA_NEAR = 150;
const TEST_FROM = import.meta.env.DEV && params.has('debug') ? Number(params.get('from')) || 0 : 0;
/** the stage's part (?part=N, as the part before it sends the page; or a test start in it): stage 3's second is home, in
 Harsh Nagar; stage 5's second is Atal Ghat, its third the pub by night */
const STAGE_N = Number(params.get('stage'));
const PART = MULTI_PART.has(STAGE_N) ? Math.max(Number(params.get('part')) || 1, partOf(STAGE_N, TEST_FROM)) : 1;

async function main(play: Play | null): Promise<{ begin: () => Promise<void> }> {
  const status = document.getElementById('status')!;
  // which part of Kanpur: ?area=<id>, if the admin has opened it and its data is built; otherwise home (Moti Jheel)
  const studioAsked = loadStudio();            // the studio's animations (studio.html), before any body loads
  const manifest = await loadManifest();
  await studioAsked;
  const open = new Set(playable(manifest).map((p) => p.id));
  // a stage plays in its own area (stage 2: harsh_nagar, which is not a part of the city grid); in development
  // ?debug&area=harsh_nagar opens it without the stage, for testing
  const exploreArea = !play && EXPLORE_N > 1 ? stageOf(EXPLORE_N)?.area ?? null : null;
  let AREA = (play ? partArea(play.stage, PART) : undefined) ?? exploreArea ?? params.get('area') ?? HOME;
  const home2 = play?.stage.n === 3 && PART === 2;     // stage 3's ride home
  const s5 = play?.stage.n === 5;                      // stage 5: his house, and the ATM in Arya Nagar (part 2: Atal Ghat; part 3: the pub)
  const s5h = s5 && PART !== 2;                        // (its parts in Harsh Nagar)
  const s6 = play?.stage.n === 6;                      // stage 6: Lallan, the minister's bungalow, the rally in Sisamau Bazar (ministerSites.ts)
  const s10 = play?.stage.n === 10;                    // stage 10: the court: from the same door
  const s7 = play?.stage.n === 7 || s10;                      // stage 7: Ramu's school day: the house, the two schools, the society (schoolSites.ts)
  const s4 = play?.stage.n === 4;                      // stage 4: the family's house again, and the ruined cinema past the stadium
  const stageArea = !!play?.stage.area || !!exploreArea || (import.meta.env.DEV && params.has('debug') && (AREA === 'harsh_nagar' || AREA === 'atal_ghat'));
  if (AREA !== HOME && !open.has(AREA) && !stageArea) AREA = HOME;
  const map: MapData = await (await fetch(`data/${AREA}/map.json`)).json();
  clearKanpurCentral(map);                         // (Kanpur Central's own building kept on its footprint, before the metro's stations take the other station footprints: kanpurCentral.ts)
  prepareMetroStations(map);                       // (the metro's stations as they are built: landmarks/metroStation.ts)
  PLACE_CLEAR.length = 0;                          // (the open courts the street vendors keep off: placeClear.ts)
  prepareJainGlassTemple(map);                     // (the Jain Glass Temple, Maheshwari Mohal: jainGlassTemple.ts)
  prepareTapeshwari(map);                          // (Tapeshwari Devi Mandir, the old city: tapeshwariTemple.ts)
  prepareDwarkadhish(map);                         // (Shri Dwarkadhish Mandir, the old city: dwarkadhishTemple.ts)
  prepareDhruvTeela(map);                          // (Dhruv Teela, Bithoor: dhruvTeela.ts)
  prepareAnwarganj(map);                           // (Kanpur Anwarganj station: anwarganjStation.ts)
  prepareBuddhaPark(map);                          // (Gautam Buddha Park, Indira Nagar: buddhaPark.ts)
  prepareKanpurJail(map);                          // (Kanpur's district jail: kanpurJail.ts)
  prepareKanpurCourt(map);                         // (Kanpur's district court, the Kachehri: kanpurCourt.ts)
  prepareTextileInstitute(map);
  prepareCardiology(map);
  prepareJkCancer(map);
  prepareChestHospital(map); prepareEyeHospital(map); preparePulsesInstitute(map); prepareIitAcademic(map); prepareIitHalls(map);
  prepareUrsulaHospital(map);                     // (Ursula Horsman Memorial Hospital, Mall Road: ursulaHospital.ts)
  prepareMethodistSchool(map);                    // (Methodist High School, cantonment: methodistSchool.ts)
  prepareCentralPark(map);                        // (Central Park, Shastri Nagar: centralPark.ts)
  prepareSiddhnath(map);                          // (Baba Siddhnath Mandir, Jajmau: siddhnath.ts)
  prepareBaraDevi(map);                           // (Bara Devi Mandir, Baradevi: baraDevi.ts)
  prepareChristChurchCollege(map);                // (Christ Church College, off the Mall Road: christChurchCollege.ts)
  prepareAzadPark(map);                           // (Chandra Shekhar Azad Park, Azad Nagar: azadPark.ts)
  prepareGgsStadium(map);                         // (Guru Govind Singh Cricket Stadium, Rawatpur: ggsStadium.ts)
  prepareKotwali(map);                             // (the Cawnpore Kotwali, Bada Chauraha: kotwali.ts)
  prepareKamlaTower(map);                          // (Kamla Tower, the old city: kamlaTower.ts)
  prepareNaveenMarket(map);                        // (Naveen Market, the Mall Road: naveenMarket.ts)
  prepareBlueWorld(map);                           // (Blue World, Bithoor road: blueWorld.ts)
  prepareKanpurAirport(map);                       // (Kanpur Airport's new terminal, Chakeri: kanpurAirport.ts)
  preparePattharGhat(map);                         // (Patthar Ghat, Bithoor: pattharGhat.ts)
  prepareValmikiAshram(map);                       // (Valmiki Ashram, Bithoor: valmikiAshram.ts)
  prepareNanaRaoSmarak(map);                       // (Nana Rao Peshwa Smarak Park, Bithoor: nanaRaoSmarak.ts)
  prepareBrahmavartGhat(map);                      // (Brahmavart Ghat, in the new Bithoor Town part: brahmavartGhat.ts)
  preparePankiThermal(map);                        // (Panki Thermal Power Station: pankiThermal.ts)
  prepareRaveMoti(map);                            // (Rave@Moti, across Swaroop Nagar and Armapur: raveMoti.ts)
  prepareMemorialChurch(map);                      // (Kanpur Memorial Church, in its own new map part: memorialChurch.ts)
  prepareCawnporeClub(map);                        // (The Cawnpore Club, the cantonment: cawnporeClub.ts)
  prepareStPatricks(map);                          // (St. Patrick's Church, the cantonment: stPatricks.ts)
  prepareGandhiPark(map);                          // (Mahatma Gandhi Park, the cantonment: gandhiPark.ts)
  prepareKamalaNehruPark(map);                     // (Kamala Nehru Park, beside the Gumti market: kamalaNehruPark.ts)
  prepareGumtiMarket(map);                         // (Gumti No. 5 market: gumtiMarket.ts)
  prepareSanjayVan(map);                           // (Sanjay Van: sanjayVan.ts)
  prepareLlrHospital(map);                         // (LLR Hospital: llrHospital.ts)
  prepareJajmauDargah(map);                        // (the Jajmau dargah: jajmauDargah.ts)
  prepareCsjmGate(map);                            // (CSJM University's gate: csjmGate.ts)
  prepareIitGate(map);                             // (IIT Kanpur's main gate: iitGate.ts)
  prepareIitLibrary(map);                          // (IIT Kanpur's library: iitLibrary.ts)
  preparePankiTemple(map);                         // (Panki Hanuman temple: pankiTemple.ts)
  prepareIskcon(map);                              // (ISKCON off the Bithoor road: iskcon.ts)
  prepareMassacreGhat(map);                        // (Massacre Ghat on the river, in the cantonment's east: massacreGhat.ts)
  prepareHbtu(map);                                // (HBTU's main building, oval and avenue: hbtu.ts)
  prepareRave3(map);                               // (the Rave 3 mall: rave3.ts)
  prepareCsaUniversity(map);                       // (CSA university's old main building: csaUniversity.ts)
  prepareGsvm(map);                                // (G.S.V.M. Medical College: gsvm.ts)
  prepareJhakarkati(map);                          // (Jhakarkati bus station: jhakarkati.ts)
  prepareZooGate(map);                             // (the zoo's entrance by its lake: zooGate.ts)
  prepareGhantaGhar(map);                          // (Ghanta Ghar, the clock tower by Kanpur Central: ghantaGhar.ts)
  prepareNanaRaoPark(map);                         // (Nana Rao Park, beside Phool Bagh: nanaRaoPark.ts)
  prepareZSquare(map);                             // (Z Square Mall, across Chowk and Civil Lines: zSquare.ts)
  prepareSarsaiyaGhat(map);                        // (Sarsaiya Ghat on the river, in the Civil Lines part: sarsaiyaGhat.ts)
  prepareAnandeshwar(map);                         // (Baba Anandeshwar Temple on the river, in the Parmat North part: anandeshwar.ts)
  prepareChristChurch(map);                        // (Christ Church, in the Chowk part: christChurch.ts)
  prepareGreenPark(map);                           // (Green Park Stadium likewise, across Parmat and Civil Lines: greenPark.ts)
  prepareJkTemple(map);                            // (JK Temple likewise, in either of the two parts it stands across: jkTemple.ts)
  preparePhoolBagh(map);                           // (Phool Bagh and the museum hall likewise: phoolBagh.ts)
  clearLalImli(map);                               // (the mill's blocks are drawn from references: lalImli.ts)
  clearMotiJheelLake(map);                         // (the lake's park is drawn from references: motiJheelLake.ts)
  clearFor(map);                                   // (Kanpur's known places are drawn in the place of the map's boxes: cityLandmarks.ts)
  const site = siteOf(map.area);
  if (site.mela) {
    map.roads = clipRoadsToMela(map.roads);   // no park path across the mela ground
    prepareRoute(map);                        // stage 1: the way from the Shivaji Putla gate to the mela (plans/05)
    prepareTulsiUpvan(map);                   // the park on the other side of it: its channel, its own trees (tulsiUpvan.ts)
    prepareJapaniGarden(map);                 // the garden beside that way: its pond, its own trees (japaniGarden.ts)
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: params.has('cam') || params.has('at') });
  // at most 1.5 pixels to the CSS pixel: a retina screen at 2 drew nearly twice the pixels (with 4x MSAA and the AO on each)
  // for a sharpness hard to see at speed; ?pr= tries another
  renderer.setPixelRatio(Number(params.get('pr')) || Math.min(1.5, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;            // drawn every other frame (the loop asks): what casts them seldom moves fast
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.info.autoReset = false; // count every pass of the frame (post-processing renders the scene twice)
  document.body.prepend(renderer.domElement);
  if (params.has('debug')) Object.assign(window, { __renderer: renderer, __THREE: THREE });   // for test scripts (performance)

  const desktop = matchMedia('(pointer: fine)').matches;
  const useAO = params.has('ao') ? params.get('ao') !== '0' : desktop;

  const scene = new THREE.Scene();
  // ?time=day for the afternoon; the default is a clear night with a high moon
  const SUN_DIR = (NIGHT ? new THREE.Vector3(0.35, 0.75, -0.45) : DAWN ? new THREE.Vector3(0.86, 0.4, 0.32) : new THREE.Vector3(-0.45, 0.62, 0.5)).normalize();   // dawn: low in the east-south-east
  const haze = new THREE.Color(NIGHT ? '#1a2036' : DAWN ? '#dfccb2' : '#cfc8b6');   // night: dusty blue-grey sky glow; day: warm haze
  if (NIGHT) renderer.toneMappingExposure = 1.35;
  scene.background = haze;
  scene.fog = new THREE.FogExp2(haze, NIGHT ? 0.0024 : DAWN ? 0.0022 : 0.0021);
  const sky = skyDome(SUN_DIR, haze);
  scene.add(sky);

  // Image-based ambient light from the same sky, so shade picks up the blue sky and warm haze.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  skyScene.add(skyDome(SUN_DIR, haze));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1500, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#7d6f58' }));
  ground.position.y = -2;
  skyScene.add(ground);
  scene.environment = pmrem.fromScene(skyScene, 0, 1, 3000).texture;
  scene.environmentIntensity = NIGHT ? 0.5 : 0.75;

  const camera = new THREE.PerspectiveCamera(Number(params.get('fov')) || 70, innerWidth / innerHeight, 0.1, 2500);
  const hemi = NIGHT ? new THREE.HemisphereLight('#5a6fa8', '#2a2430', 0.55) : DAWN ? new THREE.HemisphereLight('#c9d6e8', '#806a54', 0.42) : new THREE.HemisphereLight('#cfdcea', '#7a6a52', 0.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(NIGHT ? '#9fb4ff' : DAWN ? '#ffd3a2' : '#ffe9c7', NIGHT ? 0.9 : DAWN ? 2.9 : 3.2);   // the moon, at night
  sun.castShadow = true;
  sun.shadow.mapSize.set(desktop ? 4096 : 2048, desktop ? 4096 : 2048);
  Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 1, far: 450 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.3;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  const t0 = performance.now();
  setAtmStage(!!s5h);                         // (the booth on its lot in Sabzi Mandi Road, else a shop there)
  site.dress?.(map);
  if (home2 || s4 || s5h || s6 || s7) { clearHomeGround(map); clearEidgahRow(map); }
  if (s7) dressSchools(map);
  if (s6) dressMinister(map);
  if (s5h) dressPub(map);   // (Srinivas's house and his lane stand there)
  if (s4) clearCinemaGround(map);
  const surfaces = loadSurfaces();          // the photographed surfaces (ground, walls): in before the first frame
  const siteClear = site.clear?.(map) ?? null;
  const city = new City(map, s4 ? (x, z) => cinemaGround(x, z) || !!siteClear?.(x, z) : s5h ? (x, z) => atmGround(x, z) || pubGround(x, z) || !!siteClear?.(x, z) : s7 ? (x, z) => schoolGround(x, z) || !!siteClear?.(x, z) : s6 ? (x, z) => ministerGround(x, z) || !!siteClear?.(x, z) : siteClear, site.ground?.(map) ?? null, site.city);
  if (params.has('debug')) Object.assign(window, { __city: city, __map: map });   // for test scripts
  scene.add(city.group);
  const mill = LalImli.make(map);                   // Lal Imli's brick blocks and clock tower
  if (mill) { scene.add(mill.group); map.buildings.push(...LAL_IMLI); }
  const jk = JkTemple.make(map);                    // JK Temple: the marble block, five spires, the pool on its axis
  if (jk) { scene.add(jk.group); map.buildings.push(...JK_TEMPLE); }
  const greenPark = GreenPark.make(map);            // Green Park Stadium: the field, the stands in coloured blocks, the roofed gallery, the masts
  if (greenPark) { scene.add(greenPark.group); map.buildings.push(...GREEN_PARK); }
  const christ = ChristChurch.make(map);            // Christ Church: the blue-grey nave and tower, the hall, the compound
  if (christ) { scene.add(christ.group); map.buildings.push(...CHRIST_CHURCH); }
  const anand = Anandeshwar.make(map);              // Baba Anandeshwar Temple: the spires, the gate and stalls, the ghat
  if (anand) { scene.add(anand.group); map.buildings.push(...ANANDESHWAR); }
  const sarsaiya = SarsaiyaGhat.make(map);          // Sarsaiya Ghat: the long building, the steps, the pavilions, the sand and boats
  if (sarsaiya) scene.add(sarsaiya.group);
  const zsq = ZSquare.make(map);                    // Z Square Mall: the stone block, the round window, the front and forecourt
  if (zsq) { scene.add(zsq.group); map.buildings.push(...Z_SQUARE); }
  const nana = NanaRaoPark.make(map);               // Nana Rao Park: the fountain plaza, the pillar, the walks, the statues
  if (nana) scene.add(nana.group);
  const ghanta = GhantaGhar.make(map);              // Ghanta Ghar: the white and red clock tower on its island
  if (ghanta) scene.add(ghanta.group);
  const zoo = ZooGate.make(map);                    // the zoo's entrance: the gate, the ticket shed, the walks, four enclosures
  if (zoo) scene.add(zoo.group);
  const jhak = Jhakarkati.make(map);                // Jhakarkati bus station: the yard, the buses, the platforms, the terminal hall
  if (jhak) scene.add(jhak.group);
  const gsvm = Gsvm.make(map);                      // G.S.V.M. Medical College: the finned building, the porch, the name wall, the lawns
  if (gsvm) { scene.add(gsvm.group); map.buildings.push(...GSVM); }
  const csa = CsaUniversity.make(map);              // CSA university: the domed stone building, the court, the red pillar, the gate
  if (csa) { scene.add(csa.group); map.buildings.push(...CSA); }
  const rave3 = Rave3.make(map);                    // Rave 3: the finned glass box, the round corner tower, the steps
  if (rave3) { scene.add(rave3.group); map.buildings.push(...RAVE3); }
  const hbtu = Hbtu.make(map);                      // HBTU: the cream building with its porch, the oval and pillar, the palm avenue, the arched gate
  if (hbtu) { scene.add(hbtu.group); map.buildings.push(...HBTU); }
  const massacre = MassacreGhat.make(map);          // Massacre Ghat: the terrace and steps, the pink temple on arches, the old shrine, the gate, sand and boats
  if (massacre) scene.add(massacre.group);
  const iskcon = Iskcon.make(map);                  // ISKCON: the marble temple and its spires, the gatehouse, the Garuda shrine, gardens, the guest house
  if (iskcon) { scene.add(iskcon.group); map.buildings.push(...ISKCON); }
  const panki = PankiTemple.make(map);              // Panki Hanuman temple: the gate, the stalls' lane, the red court, the two white spires
  if (panki) { scene.add(panki.group); map.buildings.push(...PANKI); }
  const iitLib = IitLibrary.make(map);              // IIT Kanpur's library: the concrete frame on stilts, the brick top floor, the fountains
  if (iitLib) { scene.add(iitLib.group); map.buildings.push(...IIT_LIBRARY); }
  const iitGate = IitGate.make(map);                // IIT Kanpur's main gate: the level crossing, the blue board, the name wall, the security check
  if (iitGate) scene.add(iitGate.group);
  const csjm = CsjmGate.make(map);                  // CSJM University: the yellow gate of two arches, the avenue, Shahu Ji Maharaj's statue in the garden
  if (csjm) scene.add(csjm.group);
  const jajmau = JajmauDargah.make(map);            // the Jajmau dargah: the white tomb and its dome, the green mosque, the gate, the court's tamarind
  if (jajmau) { scene.add(jajmau.group); map.buildings.push(...JAJMAU); }
  const llr = LlrHospital.make(map);                // LLR Hospital: the white and red main block, the blue emergency block, the gate, the court
  if (llr) { scene.add(llr.group); map.buildings.push(...LLR); }
  const sanjayVan = SanjayVan.make(map);            // Sanjay Van: the pink gate, the wood's pale trees and sandy paths, the clearing
  if (sanjayVan) { scene.add(sanjayVan.group); map.buildings.push(...SANJAY_VAN); }
  const gumti = GumtiMarket.make(map);              // Gumti No. 5 market: two rows of shop houses, the middle kerb, parked motorcycles, carts
  if (gumti) { scene.add(gumti.group); map.buildings.push(...GUMTI); }
  const kamala = KamalaNehruPark.make(map);         // Kamala Nehru Park: the gate slab, walks and hedges, the roofed gym, the children's ground
  if (kamala) scene.add(kamala.group);
  const gandhi = GandhiPark.make(map);              // Mahatma Gandhi Park: the basin's concrete tree, the Buddha, the chhatri, the pond and bridge
  if (gandhi) scene.add(gandhi.group);
  const stPat = StPatricks.make(map);               // St. Patrick's Church: red brick and white trim, the gabled front, the verandah, the grotto and court
  if (stPat) { scene.add(stPat.group); map.buildings.push(...ST_PATRICKS); }
  const club = CawnporeClub.make(map);              // The Cawnpore Club: the white house and newer wing, the forecourt, the pool, the cricket ground
  if (club) { scene.add(club.group); map.buildings.push(...CAWNPORE_CLUB); }
  const memorial = MemorialChurch.make(map);        // Kanpur Memorial Church: banded red brick, the rose window, the apse, the bell tower, the memorial garden
  if (memorial) { scene.add(memorial.group); map.buildings.push(...MEMORIAL_CHURCH); }
  const raveMoti = RaveMoti.make(map);              // Rave@Moti: the swelling wall of blue glass, the red portal, the gold ring, the wing of signs
  if (raveMoti) { scene.add(raveMoti.group); map.buildings.push(...RAVE_MOTI); }
  const pankiPower = PankiThermal.make(map);        // Panki power station: the cooling tower, the boiler house, the chimneys, the switchyard, the gate
  if (pankiPower) { scene.add(pankiPower.group); map.buildings.push(...PANKI_THERMAL); }
  const brahmavart = BrahmavartGhat.make(map);      // Brahmavart Ghat: the stalls' lane, the red arch and hall, Brahma's shrine, the steps, sand and boats
  if (brahmavart) { scene.add(brahmavart.group); map.buildings.push(...BRAHMAVART); }
  const smarak = NanaRaoSmarak.make(map);           // Nana Rao Peshwa Smarak Park: the fort gate, the statue, the museum, cannons, gazebo and fountain
  if (smarak) { scene.add(smarak.group); map.buildings.push(...NANA_SMARAK); }
  const valmiki = ValmikiAshram.make(map);          // Valmiki Ashram: the Luv Kush temple, the sage's temple on its mound, Sita Kund, the pond of statues
  if (valmiki) { scene.add(valmiki.group); map.buildings.push(...VALMIKI); }
  const patthar = PattharGhat.make(map);            // Patthar Ghat: the red sandstone terrace, the Shiva temple, the baradari, the steps to the sand
  if (patthar) { scene.add(patthar.group); map.buildings.push(...PATTHAR); }
  const airport = KanpurAirport.make(map);          // Kanpur Airport: the glass hall, the swept roof on its arcade, the green with fountains, the apron
  if (airport) { scene.add(airport.group); map.buildings.push(...KANPUR_AIRPORT); }
  const blueWorld = BlueWorld.make(map);            // Blue World: the gate of fins, the giant wheel, the swinging boat, the rocket, the water park
  if (blueWorld) { scene.add(blueWorld.group); map.buildings.push(...BLUE_WORLD); }
  const naveen = NaveenMarket.make(map);            // Naveen Market: three blocks of shop houses on the map's lanes, stalls along the Mall Road
  if (naveen) { scene.add(naveen.group); map.buildings.push(...NAVEEN); }
  const glassTemple = JainGlassTemple.make(map);    // the Jain Glass Temple: the mosaic street wall, the garden court, the open hall of glass with its shrine
  if (glassTemple) scene.add(glassTemple.group);
  const kamla = KamlaTower.make(map);               // Kamla Tower: the brown clock tower, the pink wing, the porch and silver gates
  if (kamla) { scene.add(kamla.group); map.buildings.push(...KAMLA_TOWER); }
  const tapeshwari = TapeshwariTemple.make(map);    // Tapeshwari Devi Mandir: the stalls' lane, the red lattice gateway, the court and the shrine of bells
  if (tapeshwari) scene.add(tapeshwari.group);
  const dwarka = DwarkadhishTemple.make(map);       // Shri Dwarkadhish Mandir: the marble street front, the chequered court of carved arches, the shrine
  if (dwarka) scene.add(dwarka.group);
  const dhruv = DhruvTeela.make(map);               // Dhruv Teela: the old white temple, the ashram hall, the open shrine, the well and the yard
  if (dhruv) { scene.add(dhruv.group); map.buildings.push(...DHRUV_TEELA); }
  const anwarganj = AnwarganjStation.make(map);     // Kanpur Anwarganj: the ochre station building, two platforms, three tracks, the footbridge
  if (anwarganj) { scene.add(anwarganj.group); map.buildings.push(...ANWARGANJ); }
  const buddhaPark = BuddhaPark.make(map);          // Gautam Buddha Park: the red gateway, the railing wall, the oval's fountain, the Buddha under his dome
  if (buddhaPark) scene.add(buddhaPark.group);
  const jail = KanpurJail.make(map);                // Kanpur's district jail: the high grey wall and mural, the red and blue gate, the barracks and tower
  if (jail) { scene.add(jail.group); map.buildings.push(...KANPUR_JAIL); }
  const court = KanpurCourt.make(map);              // the Kachehri: the arched gate, the two-floor court with verandahs, the lawyers' sheds
  if (court) { scene.add(court.group); map.buildings.push(...KANPUR_COURT); }
  const kotwali = Kotwali.make(map);                // the Cawnpore Kotwali: white and red, the lettered middle block, the clock tower
  if (kotwali) { scene.add(kotwali.group); map.buildings.push(...KOTWALI); }
  const ggs = GgsStadium.make(map);                 // Guru Govind Singh Cricket Stadium: the brick wall and blue gates, field, nets, pavilion, masts
  if (ggs) { scene.add(ggs.group); map.buildings.push(...GGS_STADIUM); }
  const azadPark = AzadPark.make(map);              // Chandra Shekhar Azad Park: the bust under its canopy, the walks, pergola, children's ground
  if (azadPark) scene.add(azadPark.group);
  const ccCollege = ChristChurchCollege.make(map);  // Christ Church College: red and cream blocks round a quadrangle, the gate under its arched board
  if (ccCollege) { scene.add(ccCollege.group); map.buildings.push(...CC_COLLEGE); }
  const baraDevi = BaraDevi.make(map);              // Bara Devi Mandir: the cream temple with orange domes and its tiered tower, the bell, the scarf stalls
  if (baraDevi) { scene.add(baraDevi.group); map.buildings.push(...BARA_DEVI); }
  const siddhnath = Siddhnath.make(map);            // Baba Siddhnath Mandir: the white ribbed dome, the vaulted canopy and Nandi, the river terrace, the lane of stalls
  if (siddhnath) { scene.add(siddhnath.group); map.buildings.push(...SIDDHNATH); }
  const centralPark = CentralPark.make(map);        // Central Park, Shastri Nagar: the Ramlila ground with Ravan's effigy, the stage and the fair
  if (centralPark) scene.add(centralPark.group);
  const methodist = MethodistSchool.make(map);      // Methodist High School: the terracotta arcaded blocks, the lawn, the gates, the yards
  if (methodist) { scene.add(methodist.group); map.buildings.push(...METHODIST); }
  const ursula = UrsulaHospital.make(map);          // Ursula Horsman Memorial Hospital: the pink and yellow building, its tall middle front, the forecourt with ambulances
  if (ursula) { scene.add(ursula.group); map.buildings.push(...URSULA); }
  const textile = TextileInstitute.make(map);             // the textile institute at Souterganj: its blocks, gate, drives and field
  if (textile) { scene.add(textile.group); map.buildings.push(...TEXTILE); }
  const cardio = Cardiology.make(map);                                 // the LPS Institute of Cardiology: the blue blocks, the fascia, counters, kiosk, forecourt
  if (cardio) { scene.add(cardio.group); map.buildings.push(...CARDIOLOGY); }
  const jkCancer = JkCancer.make(map);                                 // the J.K. Cancer Institute: the stone blocks, the porch, the hall, court, garden, gate
  if (jkCancer) { scene.add(jkCancer.group); map.buildings.push(...JK_CANCER); }
  const chest = ChestHospital.make(map);                               // Dr. Murari Lal Chest Hospital: the white and red wings, the porch, bust, oxygen tank, shed, gate
  if (chest) { scene.add(chest.group); map.buildings.push(...CHEST); }
  const eyeHosp = EyeHospital.make(map);                   // Dr. Jawahar Lal Rohatgi eye hospital: the cream building, roof hoarding, forecourt, garden
  if (eyeHosp) { scene.add(eyeHosp.group); map.buildings.push(...EYE_HOSPITAL); }
  const pulses = PulsesInstitute.make(map);                // Indian Institute of Pulses Research: the pink blocks, gate, lawn, trial plots, silo
  if (pulses) { scene.add(pulses.group); map.buildings.push(...PULSES); }
  const iitAcad = IitAcademic.make(map);                   // IIT Kanpur's academic area: the labs, lecture halls, faculty building, auditorium, open-air theatre
  if (iitAcad) { scene.add(iitAcad.group); map.buildings.push(...IIT_ACADEMIC); }
  const iitHalls = IitHalls.make(map); // IIT Kanpur's halls of residence: the blocks and messes, gates, cycle sheds, lawns
  if (iitHalls) { scene.add(iitHalls.group); map.buildings.push(...IIT_HALLS); }
  const central = KanpurCentral.make(map);          // Kanpur Central: the domed building, platform roofs, footbridge
  if (central) { scene.add(central.group); map.buildings.push(...KANPUR_CENTRAL); }
  const phool = PhoolBagh.make(map);                // Phool Bagh's walks, pavilions and flag, the museum hall
  if (phool) { scene.add(phool.group); map.buildings.push(...KEM_HALL); }
  if (site.mela) map.buildings.push(...NAGAR_NIGAM);   // built by Stage1Route; back in the map for the minimap and collision
  const occupied0 = makeOccupancy(map);
  const occupied1 = s4 ? (x: number, z: number) => occupied0(x, z) || cinemaGround(x, z) || pointInPoly(x, z, HOME_RING) : s5h ? (x: number, z: number) => occupied0(x, z) || atmGround(x, z) || pubGround(x, z) : s7 ? (x: number, z: number) => occupied0(x, z) || schoolGround(x, z) || pointInPoly(x, z, HOME_RING) : s6 ? (x: number, z: number) => occupied0(x, z) || ministerGround(x, z) || pointInPoly(x, z, HOME_RING) : occupied0;
  // (stage 4's ride with Bips: no stall nor cart before the parking's gate, her gate, the tapri)
  const occupied = map.area === 'harsh_nagar' ? (x: number, z: number) => occupied1(x, z) || rideClear(x, z) || sisamauKeepOff(x, z) : occupied1;   // (nothing of the street's on the cinema's plot, no weeds in Lallan's room)
  const detail = new StreetDetail(map, occupied, site.keepOff?.());
  scene.add(detail.group);
  const litter = new Litter(map, occupied, desktop);
  scene.add(litter.group);
  if (params.has('debug')) (window as unknown as { __litter: Litter }).__litter = litter;
  const lightPool = new LightPool(scene, desktop ? 10 : 8);
  if (NIGHT || DUSK) for (const [x, z] of detail.lamps) lightPool.add(x, 8.2, z, lampColor(x, z), 170, 32);
  if (params.has('debug')) (window as unknown as { __lamps: [number, number][] }).__lamps = detail.lamps;
  const world = new CollisionWorld(map);
  if (params.has('debug')) (window as unknown as { __world: CollisionWorld }).__world = world;   // for test scripts
  for (const [x, z] of city.pillars) world.addPost(x, z, 1.1);          // (the piers are 2.1 m round)
  world.addFloor((x, z) => FOOTPATHS.at(x, z) || null);           // up on the raised footpaths, not in them
  for (const [x, z, r] of detail.obstacles) world.addPost(x, z, r);
  for (const [x, z, r] of litter.heaps) world.addPost(x, z, r * 0.75, 0.8);   // (a heap: knee-high)
  // Explore world: nobody about but the daakus (the mela, the well, the rides, the street vendors leave their people out)
  // (stage 2's world, Harsh Nagar, keeps its people and traffic: there are no daakus there)
  population.on = !(EXPLORE_N === 1 && !play);
  // the mela is part of the Moti Jheel map only (its coordinates are fixed to Tulsi Upvan)
  const mela = site.mela ? new Mela(map, NIGHT ? lightPool : null, desktop) : null;
  if (mela) {
    scene.add(mela.group);
    if (params.has('debug')) (window as unknown as { __mela: Mela }).__mela = mela;   // for test scripts
    for (const [x, z, r, h, base] of mela.posts) world.addPost(x, z, r, h, base);
    for (const w of mela.rails) world.addWall(w.ring, w.h, w.camH > 0, w.camH, w.thin);
    for (const f of mela.floors) world.addFloor(f);
    for (const ring of mela.walls) world.addWall(ring, 3.4);
    world.keepOpen(STAGE_ENTRY);   // the way in through the back of the stage's curtain (stage 1, part 2)
  }
  // the site's own structures (stage 2: Harsh Nagar's water tank, src/world/waterTank.ts)
  const built = site.build?.(map, { pillars: city.pillars }) ?? null;
  if (NIGHT || DUSK) for (const [x, z] of built?.lamps ?? []) lightPool.add(x, 8.5, z, lampColor(x, z), 170, 32);
  const lampPools = NIGHT || DUSK ? new LampPools([...detail.lamps, ...(built?.lamps ?? [])]) : null;
  if (lampPools) scene.add(lampPools.group);
  if (built?.stadium && (NIGHT || DUSK)) lightPool.sources.push(...built.stadium.lightSources);   // Palika Stadium's floodlights
  if (built?.park) {                                                 // the venue's floods, in the pool with the street lamps (off until the story turns them on)
    lightPool.sources.push(...built.park.venue.lightSources);
    built.park.venue.onLights = () => { lightPool.update(camera.position.x, camera.position.z, true); lightPool.refresh(); };
  }
  if (params.has('debug')) Object.assign(window, { __built: built });   // (test scripts: the site's things, e.g. the venue's lights)
  if (params.has('debug')) (window as unknown as { __built: unknown }).__built = built;   // for test scripts
  if (built) {
    scene.add(built.group);
    for (const w of built.walls) world.addWall(w.ring, w.h, w.camH > 0 || !!w.bullet, w.camH, w.thin, w.base);
    for (const f of built.floors) world.addFloor(f);
    if (built.ganga) { const g = built.ganga, gh = built.ghat; world.ground = (x, z) => (gh?.land(x, z) ? 0 : g.heightAt(x, z)); }
  }
  // the lakes and ponds: water he wades and swims in (ponds.ts), a bed under each, the ground cut away over it
  const ponds = map.water.length ? new Ponds(map.water.map((w) => w.pts), map.bounds) : null;
  if (ponds) {
    scene.add(ponds.group);
    const prev = world.ground;
    world.ground = (x, z) => ponds.bedAt(x, z) ?? (prev ? prev(x, z) : 0);
  }
  // years in the open for everything built of plain painted materials: the sites, the mela, the street's furniture (weather.ts)
  for (const g of [city.group, detail.group, mela?.group, built?.group]) if (g) weatherScene(g);
  // grass and weeds standing along the verges, the walls' feet and the open ground (not on a site's floors, nor in the river)
  {
    const off = site.keepOff?.(), own = site.clear?.(map);       // (a site's own grounds: its paving, its lawns)
    const weeds = new Weeds(map, { occupied, desktop, keepOff: (x, z) => Math.abs(world.floorAt(x, z, 0.6)) > 0.06 || !!off?.(x, z, 'tree') || !!own?.(x, z)
      || (!!mela && x > MELA.x0 - 1 && x < MELA.x1 + 1 && z > MELA.z0 - 1 && z < MELA.z1 + 3) });   // (the mela's ground has its own grass, where its stalls and rides leave room)
    weeds.group.userData.passable = true;   // (grass: through it)
    scene.add(weeds.group);
    if (params.has('debug')) Object.assign(window, { __weeds: weeds });
  }
  // he swims in the Ganga (stage 3) and in the lakes and ponds; under the surface the world goes murky green-brown, close
  let underwater: (() => void) | null = null;
  const inRiver = built?.ganga ? ((g, gh) => (x: number, z: number) => g.onRiver(x, z) && !gh?.land(x, z))(built.ganga, built.ghat) : null;
  if (inRiver || ponds) {
    const fog = scene.fog as THREE.FogExp2 | THREE.Fog;
    const air = { c: fog.color.clone(), d: (fog as THREE.FogExp2).density ?? 0, near: (fog as THREE.Fog).near ?? 0, far: (fog as THREE.Fog).far ?? 0, bg: (scene.background as THREE.Color).clone() };
    const murk = new THREE.Color('#3b4633');
    let was = false;
    underwater = () => {
      const p = camera.position;
      const now = (!!inRiver && p.y < GANGA_LEVEL - 0.02 && inRiver(p.x, p.z)) || (!!ponds && p.y < POND_LEVEL - 0.02 && ponds.on(p.x, p.z));
      if (now === was) return;
      was = now;
      const f = scene.fog as THREE.FogExp2 | THREE.Fog;
      const ex = (f as THREE.FogExp2).isFogExp2 ? (f as THREE.FogExp2) : null, li = ex ? null : (f as THREE.Fog);
      if (now) { air.c.copy(f.color); air.d = ex?.density ?? 0; air.near = li?.near ?? 0; air.far = li?.far ?? 0; air.bg.copy(scene.background as THREE.Color); }   // (the air as it is now: the evening's)
      f.color.copy(now ? murk : air.c);
      if (ex) ex.density = now ? 0.16 : air.d;
      if (li) { li.near = now ? 0.5 : air.near; li.far = now ? 9 : air.far; }
      (scene.background as THREE.Color).copy(now ? murk : air.bg);
    };
  }
  const landmarks = new Landmarks(map);
  scene.add(landmarks.group);
  scene.add(landmarks.fresh);
  weatherScene(landmarks.group);
  for (const [x, z, r] of landmarks.posts) world.addPost(x, z, r);
  for (const ring of landmarks.walls) world.addWall(ring, 6);
  const jheel = MotiJheelLake.make(map);            // Moti Jheel's banks, the statue's platform, Kargil Park's gate, boats and geese
  if (jheel) { scene.add(jheel.group); weatherScene(jheel.group); }
  const japani = JapaniGarden.make(map);            // the Japani Garden's pond, rides and children's ground
  if (japani) { scene.add(japani.group); weatherScene(japani.group); }
  const tulsi = TulsiUpvan.make(map);               // Tulsi Upvan's channel, bridges, shelter and musical fountain
  if (tulsi) { scene.add(tulsi.group); weatherScene(tulsi.group); }
  // (development: where every built place of this part stands, for the list in builtPlaces.ts)
  if (import.meta.env.DEV && params.has('debug')) (window as unknown as { __built: unknown }).__built = () => Object.entries({ mill, jk, greenPark, christ, anand, sarsaiya, zsq, nana, ghanta, zoo, jhak, gsvm, csa, rave3, hbtu, massacre, iskcon, panki, iitLib, iitGate, csjm, jajmau, llr, sanjayVan, gumti, kamala, gandhi, stPat, club, memorial, raveMoti, pankiPower, brahmavart, smarak, valmiki, patthar, airport, blueWorld, naveen, glassTemple, kamla, tapeshwari, dwarka, dhruv, anwarganj, buddhaPark, jail, court, kotwali, ggs, azadPark, ccCollege, baraDevi, siddhnath, centralPark, methodist, ursula, textile, cardio, jkCancer, chest, eyeHosp, pulses, iitAcad, iitHalls, central, phool, jheel, japani, tulsi } as Record<string, { group: THREE.Object3D } | null>).filter(([, v]) => v).map(([k, v]) => { const b = new THREE.Box3().setFromObject(v!.group); return [k, b.min.x, b.min.z, b.max.x, b.max.z]; });
  const known = new CityLandmarks(map);
  scene.add(known.group);
  weatherScene(known.group);
  for (const w of known.walls) world.addWall(w.ring, w.h);
  if (params.has('debug')) Object.assign(window, { __known: known });
  // stage 1: Ramu can only reach the way from the Shivaji Putla gate to the mela (walls, barricades, an invisible edge behind them)
  const route = site.mela ? new Stage1Route(map, NIGHT ? lightPool : null) : null;
  if (route) {
    scene.add(route.group);
    weatherScene(route.group);
    for (const [x, z, r, h] of route.posts) world.addPost(x, z, r, h);
    for (const [ring, h] of route.walls) world.addWall(ring, h, true, 2.6);
    world.addWall(CORRIDOR, 80, false);
    if (params.has('debug')) (window as unknown as { __corridor: typeof CORRIDOR }).__corridor = CORRIDOR;   // scripts/corridorcheck.mjs
  }
  const controls = new Controls();
  const hintEl = document.getElementById('hint')!;
  hintEl.textContent = controls.hint();
  controls.onChange(() => (hintEl.textContent = controls.hint()));
  onLang(() => (hintEl.textContent = controls.hint()));
  const ramu = new Ramu(camera, world, renderer.domElement, controls, play?.stage.n === 8 && PART === 2 ? ADULT : play?.stage.n === 9 && PART % 2 === 0 ? SRINIVAS : play?.stage.player === 'srinivas' ? SRINIVAS : ((EXPLORE || VISIT) && !play) || play?.stage.player === 'adult' ? ADULT : TEEN);   // (stage 8's second part: Lallan)
  scene.add(ramu.root);
  if (params.has('debug')) (window as unknown as { __ramu: Ramu }).__ramu = ramu;   // for test scripts
  if (inRiver || ponds) {
    const atPond = () => !!ponds && ponds.on(ramu.position.x, ramu.position.z);
    ramu.water = { get level() { return atPond() || !inRiver ? POND_LEVEL : GANGA_LEVEL; }, on: (x, z) => (!!inRiver && inRiver(x, z)) || (!!ponds && ponds.on(x, z)) };
  }
  // Crowd size comes from the admin portal (admin.html); ?peds=N overrides it for testing.
  const forced = params.has('peds') ? Number(params.get('peds')) || 0 : null;
  // half on touch devices; stage 1's corridor is busier than a street (it is the way to the mela)
  const crowdFor = (n: number) => Math.round(n * (desktop ? 1 : 0.5) * site.crowd);
  // stage 1: the crowd is the corridor's own (footpaths, road edges, round the carts), not the city's around Ramu
  const peds = route ? new Pedestrians(corridorWalks(map, route.stalls), true) : new Pedestrians(map);
  if (!route) peds.addWalks(site.walks?.() ?? []);
  if (params.has('debug')) (window as unknown as { __walks: unknown }).__walks = site.walks?.() ?? [];
  peds.setCount(!population.on ? 0 : forced ?? crowdFor(loadSettings().crowd));
  if (forced === null && population.on) onSettingsChange((s) => peds.setCount(crowdFor(s.crowd)));
  scene.add(peds.group);
  const stageEdge = new StageEdge(map.bounds);
  scene.add(stageEdge.group);
  let edgeTold = -1e9;
  let edgePush = 0, leaving = false;
  const herePart = manifest.parts.find((q) => q.id === AREA) ?? null;
  const clearAt: [number, number, number] = [NaN, NaN, 0];
  // ---- falling: what comes down from a height lands on whatever and whoever is there (falling.ts; the player himself too)
  const falling = new Falling(world);
  scene.add(falling.group);
  /** a blow from above at (x, z), feet height y: people thrown down, a vehicle's roof in, the player hurt (unless it is him) */
  const impact = (i: { x: number; y: number; z: number; r: number; speed: number; mass: number; vx: number; vz: number }, self = false): { people: number; car: boolean } => {
    const reach = i.r + 0.35;
    let people = peds.strike(i.x, i.z, reach, i.y, i.vx, i.vz);
    if (mela) people += mela.crowd.strike(i.x, i.z, reach, i.y, i.vx, i.vz);
    const hard = Math.min(14, i.speed * Math.min(1.2, 0.25 + i.mass / 90));
    const car = !!traffic?.struck(i.x, i.z, hard);
    if (!self && !health.knockedOut && !director?.cutting) {
      const p = ramu.position, d = Math.hypot(p.x - i.x, p.z - i.z);
      if (d < reach + 0.3 && Math.abs(p.y - i.y) < 1.9) {
        health.hurt(Math.min(70, Math.round(i.speed * (1 + i.mass / 25))));
        const ax = d > 0.05 ? (p.x - i.x) / d : 1, az = d > 0.05 ? (p.z - i.z) / d : 0;
        ramu.knock(ax * 2.5, az * 2.5, 2.4);
      }
    }
    if (!car && i.speed > 2.5) {
      const d = Math.hypot(i.x - camera.position.x, i.z - camera.position.z);
      const vol = Math.min(1, (i.speed / 10) * Math.min(1, 0.3 + i.mass / 60)) / (1 + (d / 20) ** 2);
      if (vol > 0.04) void playSfx('thud', Math.min(1, 0.3 + vol));
    }
    if (people) { camera.getWorldDirection(lookDir); ambience.shout(Math.hypot(i.x - camera.position.x, i.z - camera.position.z)); }
    return { people, car };
  };
  falling.onImpact = (i) => { impact(i); };
  // (a person's head, a vehicle's roof: what a falling thing meets before the ground)
  falling.topAt = (x, z, y) => (traffic && traffic.pushOut(x, z, 0)[0] !== x ? 1.2 : peds.pushOut(x, z, 0.05, y)[0] !== x ? 1.5 : 0);
  // the player down from a height: nothing from a metre or two; from a first floor it hurts; from a roof it may be the end
  // of him. What he lands on takes it too, and breaks his fall a little
  ramu.onLand = (speed, x, y, z) => {
    if (director?.cutting || ramu.cinematic || health.knockedOut) return;
    const hit = impact({ x, y, z, r: 0.4, speed, mass: 70, vx: 0, vz: 0 }, true);
    if (speed < 7.5) return;                                  // (under three metres: on his feet)
    const soft = hit.people || hit.car ? 0.55 : 1;
    health.hurt(Math.round((speed - 7.5) * 9.5 * soft));
    ramu.stun = Math.max(ramu.stun, Math.min(1.4, 0.35 + (speed - 7.5) * 0.12));
  };
  if (params.has('debug')) (window as unknown as { __falling: unknown }).__falling = { falling, impact, drop: (x: number, y: number, z: number, mass = 30, r = 0.3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, r * 1.6, r * 1.6), new THREE.MeshStandardMaterial({ color: '#8a6a3c', roughness: 0.9 }));
    m.castShadow = true;
    falling.drop(m, new THREE.Vector3(x, y, z), new THREE.Vector3(), { r, mass });
  } };
  if (population.on) peds.populate(Math.max(crowdFor(CROWD_MAX), forced ?? 0));      // uncles, aunties, women in burqas, college girls and boys, in all their looks (no guards or goons in the street)
  const lookDir = new THREE.Vector3();
  const hud = new Hud(map);
  const stats = new Stats(city.roadPoints);
  let paused = false;
  const menu = new Menu({
    map, hud, stats, controls, area: AREA, parts: playable(manifest), allParts: manifest.parts, stage: play?.stage.n,
    player: () => ({ x: ramu.position.x, z: ramu.position.z, yaw: ramu.yaw }),
    play: () => (play ? { played: run.played, done: run.done, finishS: run.finishS } : null),     // this play of the stage, for its scorecard
    onPause: (p) => {
      paused = p;
      ramu.enabled = !p;
      ramu.releaseKeys();
      if (p) document.exitPointerLock?.();
    },
  });
  console.log(`city built in ${(performance.now() - t0).toFixed(0)} ms`, city.stats);

  // Spawn: near the Moti Jheel metro on the nearest road point.
  // (Harsh Nagar, stage 2: by the paan shop on Chandra Gupta Road, until the stage starts Lallan on the water tank)
  // (another area: where its site says, stage 2's at the foot of the water tank)
  const m = map.landmarks.moti_jheel_metro ?? [0, 0];
  const siteSpawn = site.spawn(map, built);
  let spawn: [number, number] = siteSpawn ? [siteSpawn[0], siteSpawn[1]] : [m[0] + 6, m[1] + 45]; // just south of the station, facing it
  if (params.get('spawn') && !['mela', 'inside', 'metro', 'shivaji'].includes(params.get('spawn')!)) {
    const [lat, lon] = params.get('spawn')!.split(',').map(Number);
    spawn = project(map, lat, lon);
  }
  // a stage starts where it starts (stage 1: the chowk); roaming free, where menu → Places says (the chowk unless changed)
  const part2 = (import.meta.env.DEV && params.has('debug') && ['2', '3'].includes(params.get('part') ?? '')) || TEST_FROM >= 4;   // test starts inside the mela: stage 1's parts 2, 3
  const road = !play && EXPLORE_N === 2 && built?.paan ? built.paan.front : null;   // Explore world 2: Lallan on the road, by the paan shop
  const spawnMode = play ? (!site.mela ? 'site' : part2 ? 'inside' : 'shivaji') : params.get('spawn') ?? (site.mela ? startChoice() : road ? 'road' : siteSpawn ? 'site' : null);
  if (spawnMode === 'road' && road) {   // a few steps up the road from the counter (clear of the pole beside it)
    const f = built!.paan!.frontFace;
    spawn = [road.x + Math.cos(f) * 3, road.z - Math.sin(f) * 3];
  }
  if (home2) spawn = HOME_START;                        // on BS Park Lane, on his scooter (stage3c.ts)
  if (s4 || s6 || s7 || (s5 && PART === 1)) spawn = [HOME_DOOR[0], HOME_DOOR[1] - 1.9];   // in the lane outside the family's red door (stage4.ts)
  if (s5 && PART === 3) spawn = PUB_SPAWN;               // (stage 5, part 3: by the pub, on the road)
  if (spawnMode === 'shivaji') spawn = SHIVAJI_START;   // by the statue, the Shivaji Putla gate ahead (the real start of stage 1)
  if (spawnMode === 'mela') spawn = [TEAR.x - 3.5, TEAR.z]; // in the alley outside the torn place in the cloth wall
  if (spawnMode === 'inside') spawn = [TEAR.x + 2.2, TEAR.z]; // the game starts in the mela, just past the tear (beside the stage entry)
  let best = spawn, bd = Infinity;
  for (const p of city.roadPoints) {
    const d = Math.hypot(p[0] - spawn[0], p[1] - spawn[1]);
    if (d < bd) [bd, best] = [d, p];
  }
  if (spawnMode === 'mela' || spawnMode === 'inside' || spawnMode === 'shivaji' || (spawnMode === 'site' && !home2) || spawnMode === 'road') best = spawn;
  const spawnY = spawnMode === 'site' && !home2 && !s4 && !s5h && !s6 && !s7 ? siteSpawn?.[2] ?? 0 : 0;     // (up on the water tank's roof: stage 2)
  ramu.position.set(best[0], spawnY, best[1]);
  if (spawnMode === 'road' && built?.paan) {     // along the road, not into the gumti (its counter faces the road)
    const f = built.paan.frontFace;
    ramu.faceTowards(best[0] + Math.cos(f) * 5, best[1] - Math.sin(f) * 5);
    ramu.yaw = ramu.facing;
  }
  const spawnAt: [number, number] = [best[0], best[1]];
  // the play of this stage: time played (not paused), sent every minute and on leaving; reaching the mela ends stage 1
  const run = { played: PART > 1 ? Number(params.get('played')) || 0 : 0, beat: 60, done: false, finishS: 0 };   // (part 2: the time played carried on)
  const runStats = () => {
    const d = stats.data;
    return { walked: d.walked, ran: d.ran, jumps: d.jumps, topSpeed: d.topSpeed, explored: d.explored, step, ...d.run, finishS: run.finishS };
  };
  const chip = new UserChip(() => menu.openStages());
  document.body.append(chip.root);
  // the stage's story (src/game/story/): its cutscenes, lines and missions
  // (Explore world has one too: its mission's ambush and the bullet cam, src/game/story/explore.ts)
  const director = play && play.stage.n <= 10 ? new Director(camera, ramu, play.stage.n) : EXPLORE && !play ? new Director(camera, ramu, 0) : null;
  director?.cam.attach(scene);                           // its key light for faces at night (dark until a shot)
  hud.onOpen = () => menu.openMap();                     // a click on the minimap: the big map, with the mission's way marked
  if (director && params.has('debug')) (window as unknown as { __director: Director }).__director = director;
  let step = 0;
  const finish = (toastKey?: string, big = false): void | Promise<void> => {
    if (!run.done) run.finishS = run.played;             // the time to finish (play goes on after it)
    run.done = true;
    if (play?.run != null) account.runBeat(play.run, run.played, runStats(), true);
    if (!play) return;
    wallet.stage(play.stage.n, true);                   // (what the stage pays him: the mantri's 500, the reward for the child)
    const line = toastKey ? tk(toastKey) : t('stage.complete', { n: play.stage.n, goal: tk(`stage.${play.stage.n}.goal`) });
    if (big) return passedCard(t('stage.passed'), line, 5);
    toast(line, 6);
  };
  if (play) {
    chip.setStage(play.stage, { played: () => run.played, done: () => run.done });
    if (play.run !== null) addEventListener('pagehide', () => account.runBeacon(play.run!, run.played, runStats()));
  }
  const trackRun = (dt: number) => {
    if (!play) return;
    run.played += dt;
    if (play.run !== null && (run.beat -= dt) <= 0) { run.beat = 60; account.runBeat(play.run, run.played, runStats()); }
  };
  // life bar: vehicles hurt; it fills only with food (food.ts). A knockout: he wakes in a bed of the hospital in Arya Nagar
  // (hospital.ts) and walks out of its door; in the other parts of the city the ward is a set of its own, out of sight
  // high over the place the stage began, and he is back there after it
  let daakus: Daakus | null = null;
  const lead = play?.stage.n === 8 && PART === 2 ? 'lallan' : play?.stage.n === 9 && PART % 2 === 0 ? 'srinivas' : play?.stage.lead ?? (EXPLORE_N > 1 ? stageOf(EXPLORE_N)?.lead : undefined) ?? (VISIT && !play ? 'lallan' : 'ramu');
  const inArya = AREA === 'harsh_nagar';
  const hospital = new Hospital(inArya ? HOSPITAL_PLACE.c : [spawnAt[0], spawnAt[1]], inArya ? HOSPITAL_PLACE.u : [1, 0]);
  hospital.group.position.y = inArya ? 0.03 : 420;
  scene.add(hospital.group);
  const hospCam = new CutCam(camera, ramu);
  const health: Health = new Health(() => {
    ramu.releaseKeys(); stats.count('knockouts'); daakus?.calm();
    hospital.wake(ramu, hospCam, () => {
      if (inArya) ramu.standUp(HOSPITAL_PLACE.door[0], HOSPITAL_PLACE.door[1], 0.3); else ramu.standUp(spawnAt[0], spawnAt[1], spawnY);
      health.revive();
      toast(t('hospital.wake'), 8);
    });
    return true;
  }, lead);
  const wallet = new Wallet(lead);
  wallet.onGiven = (n) => toast(t('money.got', { n }), 6);
  if (play) wallet.stage(play.stage.n, false);
  if (params.has('debug')) (window as unknown as { __health: Health }).__health = health;
  // goons (dark-clothed men in the crowd) run at Ramu and punch / kick; his own punch staggers them
  const mugged = (d: number) => { const was = health.value; health.hurt(d); if (health.value < was) { ramu.flinch(); void playSfx('punch', 0.9); } };
  // the sound effects load once sound may play (the first key or click)
  const sfxGo = () => { preloadSfx(); removeEventListener('keydown', sfxGo); removeEventListener('pointerdown', sfxGo); };
  addEventListener('keydown', sfxGo);
  addEventListener('pointerdown', sfxGo);
  const away = (x: number, z: number, y = 0): [number, number] => world.resolve(x, z, 0.3, y);
  peds.onHurt = mugged;
  peds.resolve = away;
  // nobody inside a solid thing, nor through a wall in one step, nor sunk in a low floor
  for (const c of [peds, mela?.crowd]) if (c) {
    c.inSolid = (x, z, y) => world.enclosed(x, z, y);
    c.crosses = (x0, z0, x1, z1, y) => world.crosses(x0, z0, x1, z1, y);
    c.floor = (x, z, y) => world.floorAt(x, z, y);
  }
  peds.vehicleAt = null;   // set once the traffic exists
  if (mela) { mela.crowd.onHurt = mugged; mela.crowd.resolve = away; }
  if (params.has('debug')) (window as unknown as { __peds: Pedestrians }).__peds = peds;
  if (params.has('debug')) (window as unknown as { __footpaths: typeof FOOTPATHS }).__footpaths = FOOTPATHS;
  if (params.has('debug') && mela) (window as unknown as { __melaCrowd: Pedestrians }).__melaCrowd = mela.crowd;
  // Explore world: the revolver, and blood where it hits
  let gun: Gun | null = null, blood: Blood | null = null, exploreBox: MissionBox | null = null;
  let bulletCam: BulletCam | null = null, ambushed = false;
  if (EXPLORE && !play) {
    document.body.classList.add('explore');
    // street level: the road and the paving are drawn a little over the floor's 0 (up to 5 cm, the plazas): marks on the top
    blood = new Blood((x, z, y) => { const f = world.floorAt(x, z, y); return f > -0.01 && f < 0.05 ? 0.05 : f; });
    scene.add(blood.group);
    gun = new Gun(scene, ramu, controls, world, mela ? [peds, mela.crowd] : [peds], blood);
    if (params.has('debug')) (window as unknown as { __gun: Gun }).__gun = gun;
    // the mission: the daakus about Moti Jheel, and their leader hiding down in the maut ka kuan
    if (mela) {
      const box = new MissionBox();
      box.set(1, 'explore.m1', 'explore.m1.h1', wellSpot());
      exploreBox = box;
      void Daakus.create(world, ramu, peds.spots(), mela.crowd.spots(), spawnAt).then((g) => {
        daakus = g;
        scene.add(g.group);
        gun!.addTargets(g);
        g.onShot = (muzzle, end, loud, flesh, streak) => gun!.shotFx(muzzle, end, loud, flesh, streak);
        g.onHurt = (dmg) => {
          const was = health.value;
          health.hurt(dmg);
          if (health.value >= was) return;
          ramu.flinch();
          void playSfx('flesh', 0.8);
          const at = new THREE.Vector3(ramu.position.x, ramu.position.y + 1.3, ramu.position.z);
          blood!.spray(at, new THREE.Vector3(-Math.sin(ramu.facing), 0, -Math.cos(ramu.facing)).negate(), false);
        };
        // an endless game: each leader down, the next wave comes (daakus.ts spawnWave), a new leader in his own colours
        g.onLeaderDown = () => { void passedCard(t('explore.passed'), t('explore.passed.sub'), 4); };
        g.onWave = (n, colour) => toast(t('explore.wave', { n, colour: t(`colour.${colour}` as Key) }), 7);
        // the ambush at the top of the well; then every shot of his that will hit the leader is followed in slow motion
        if (director) {
          const cam = bulletCam = new BulletCam(scene, director);
          gun!.onHitting = (crowd, i, muzzle, end, land) => crowd === g && g.isLeader(i) && cam.start(muzzle, end, land);
          void exploreAmbush(director, ramu, g, cam).then(() => { ambushed = true; });
          if (params.has('debug')) (window as unknown as { __bulletCam: BulletCam }).__bulletCam = cam;
        }
        if (params.has('debug')) (window as unknown as { __daakus: Daakus }).__daakus = g;
      }).catch((e) => console.error('the daakus failed to load', e));
    }
  }
  let punchesSeen = 0;
  let punchLand = -1;      // seconds until the punch now in the air lands (-1: none)
  /** whoever a punch of Ramu's would land on now, in the street crowd or the mela's: the nearer of the two */
  const punchTarget = () => {
    const fx = -Math.sin(ramu.facing), fz = -Math.cos(ramu.facing);
    const a = peds.aim(ramu.position.x, ramu.position.z, fx, fz), b = mela?.crowd.aim(ramu.position.x, ramu.position.z, fx, fz) ?? null;
    const crowd = a && (!b || a.d <= b.d) ? peds : b ? mela!.crowd : null;
    return crowd ? { crowd, fx, fz, at: (crowd === peds ? a : b)! } : null;
  };

  // Blender-built props: traffic (buses, autos, e-rickshaws) and panipuri stalls. ?traffic=0 turns traffic off.
  await surfaces;
  const traffic = params.get('traffic') === '0' ? null : await Traffic.create(map, desktop, route?.parking ?? []);
  if (traffic) {
    scene.add(traffic.group);
    if (route) traffic.pin(route.parking);
    if (built?.parking) traffic.pin(built.parking);   // stage 2: along Benajhabar Road's kerbs      // stage 1: parked along the kerbs, locked (Ramu can pick a lock)
    peds.vehicleAt = (x, z, r) => traffic.hit(x, z, r);
    peds.vehiclePush = (x, z, r) => traffic.pushOut(x, z, r);
    peds.roadClear = (x0, z0, x1, z1, secs) => traffic.roadClear(x0, z0, x1, z1, secs);
    const walkers: number[] = [];
    traffic.people = () => peds.walkers(walkers);
    // the scorecard: what his driving breaks
    // a crash heard: the blow, and glass if a lamp went (louder the harder, fainter with distance)
    traffic.onCrash = (x, z, hard, glass) => {
      const d = Math.hypot(x - camera.position.x, z - camera.position.z), vol = Math.min(1, hard / 9) / (1 + (d / 18) ** 2);
      if (vol < 0.03) return;
      void playSfx('thud', Math.min(1, 0.35 + vol));
      if (glass || hard > 6) void playSfx('glass', Math.min(1, vol * 0.8));
    };
    traffic.onDamage = (kind, points, lamp, crash) => {
      stats.count('damageRs', repairRs(kind, points, lamp));
      if (lamp) stats.count('lamps');
      if (crash) stats.count('crashes');
    };
  }
  if (traffic && params.has('debug')) (window as unknown as { __traffic: Traffic }).__traffic = traffic;
  if (params.has('debug')) (window as unknown as { __camera: THREE.Camera }).__camera = camera;   // test scripts aim it at things
  const solid: [number, number, number][] = [...detail.obstacles, ...landmarks.posts,
    ...city.pillars.map(([x, z]) => [x, z, 0.9] as [number, number, number]), ...IIT_GATE_CLEAR, ...CSJM_CLEAR, ...PLACE_CLEAR];
  const stalls = await makeStalls(map, occupied, solid, best);
  scene.add(stalls.mesh);
  for (const [x, z, r] of stalls.posts) world.addPost(x, z, r, 1.15);   // low enough to jump up on
  if (route && play?.stage.n === 1) for (const c of route.stalls) c.live = true;   // the story's keepers stand at these (cartKeepers.ts)
  const vendors = new Vendors(map, occupied, [...solid, ...stalls.posts], NIGHT ? lightPool : null, desktop, route?.stalls ?? []);
  scene.add(vendors.group);
  if (params.has('debug')) Object.assign(window, { __vendors: vendors });   // for test scripts
  for (const [x, z, r] of vendors.posts) world.addPost(x, z, r, 1.15);
  console.log('street life', vendors.stats);
  // stage 1: the food carts' keepers, rigged, for the story to talk to
  const keepers = route && play?.stage.n === 1 ? await CartKeepers.create(route.stalls) : null;
  if (keepers) {
    scene.add(keepers.group);
    for (const [x, z, r] of keepers.posts) world.addPost(x, z, r, 1.8);
    if (params.has('debug')) (window as unknown as { __keepers: CartKeepers }).__keepers = keepers;
  }
  // ... and the line for tickets at the mela's gate, roped off, a guard at the gap
  const queue = keepers ? await GateQueue.create() : null;
  // the street's sounds: a shout when somebody is run over, crickets at night
  const ambience = new CityAmbience(NIGHT, DAWN);
  if (params.has('debug')) (window as unknown as { __ambience: CityAmbience }).__ambience = ambience;
  // somebody run over: a shout, as loud as it is near the camera, from its side
  peds.onRunOver = (x, z, speed, byPlayer) => {
    if (byPlayer) stats.count('runOver');
    // what he drives takes it too: a dent where they met (a cycle or a scooter the more)
    if (byPlayer && traffic && driving?.car) traffic.bump(driving.car, Math.min(7, 1.2 + speed * 0.3), x, z);
    const dx = x - camera.position.x, dz = z - camera.position.z, d = Math.hypot(dx, dz) || 1;
    camera.getWorldDirection(lookDir);
    ambience.shout(d, (-lookDir.z * dx + lookDir.x * dz) / d);
  };
  if (queue) {
    scene.add(queue.group);
    for (const [ring, h] of queue.walls) world.addWall(ring, h, false);
    for (const [x, z, r, h] of queue.posts) world.addPost(x, z, r, h);
    if (params.has('debug')) (window as unknown as { __queue: GateQueue }).__queue = queue;
  }
  // everything solid that the world's pieces tagged (trunks, the sites' things: solid.ts), wherever it stands; again now
  // and then, for what a story puts down later
  addSolids(scene, world);
  let solidsAt = 0;
  // ... and the rule for all the rest: whatever solid thing stands in a walker's way with no wall of its own gets an
  // outline fitted round it (autoSolid.ts), worked out a few milliseconds a frame from the first frame on
  const autoSolid = new AutoSolid(scene, world, [traffic?.group, peds.group, mela?.crowd.group, ramu.root, litter.group, keepers?.group, queue?.group, lampPools?.group]);
  if (params.has('debug')) Object.assign(window, { __autoSolid: autoSolid });
  if (params.has('debug')) (window as unknown as { __vendors: Vendors }).__vendors = vendors;   // for test scripts
  console.log('props', { stalls: stalls.posts.length, traffic: !!traffic });
  ramu.yaw = spawnMode === 'shivaji' ? Math.PI                                    // facing south, through the gate
    : spawnMode === 'mela' || spawnMode === 'inside' ? -Math.PI / 2 : Math.atan2(best[0] - m[0], best[1] - m[1]); // camera looks toward the metro (or into the mela)

  // Fixed debug cameras.
  let fixed = false;
  if (params.get('cam')) {
    const [x, y, z, yaw, pitch] = params.get('cam')!.split(',').map(Number);
    camera.position.set(x, y, z);
    camera.rotation.set(pitch ?? 0, yaw ?? 0, 0, 'YXZ');
    fixed = true;
  } else if (params.get('at')) {
    const [lat, lon, heading] = params.get('at')!.split(',').map(Number);
    const [x, z] = project(map, lat, lon);
    camera.position.set(x, 1.6, z);
    camera.rotation.set(0, -THREE.MathUtils.degToRad(heading || 0), 0, 'YXZ');
    camera.fov = 75; // closer to Mapillary's phone / action-cam field of view
    camera.updateProjectionMatrix();
    fixed = true;
  }
  if (fixed) {
    if (camera.position.y > 50) scene.fog = new THREE.Fog(haze, 600, 2400); // overview shots
    ramu.root.visible = false;
    ramu.enabled = false;
  }

  // E: Ramu takes the nearest vehicle (and throws off whoever is on it), drives it, gets off
  if (traffic) { traffic.resolve = (x, z, r) => world.resolve(x, z, r, 0); traffic.crosses = (x0, z0, x1, z1) => world.crosses(x0, z0, x1, z1); }
  const driving = traffic && !fixed ? new Driving(scene, traffic, ramu, peds, () => label(controls.get('use')[0] || controls.get('use')[1])) : null;
  if (driving && params.has('debug')) (window as unknown as { __drive: Driving }).__drive = driving;   // for test scripts
  if (driving) driving.onTake = (thrown) => { stats.count('taken'); stats.count('thrown', thrown); };
  if (driving && params.has('debug')) (window as unknown as { __driving: Driving }).__driving = driving;
  // the street's walkers step round the story's people, and keep out of a cutscene (from between the camera and the faces)
  if (director) {
    const solids: [number, number, number][] = [];
    peds.obstacles = () => {
      solids.length = 0;
      if (keepers) for (const k of keepers.keepers) solids.push([k.position.x, k.position.z, 0.3]);
      queue?.solids(solids);
      if (director.locked) solids.push([ramu.position.x, ramu.position.z, 3.2]);
      return solids;
    };
  }
  // the story's offers on the use key (E — stand in line) come before the vehicles'
  // (then a stall's: what it sells, for his money: food.ts)
  let storyTip: (() => string | null) | null = null;
  {
    const food = new Food(vendors.stalls, wallet, health, () => (driving?.driving || ramu.posed || ramu.cinematic ? null : ramu.position), (line) => toast(line, 3));
    const useKey = () => label(controls.get('use')[0] || controls.get('use')[1]);
    const prev = ramu.onUse;
    ramu.onUse = () => { if (!director?.use() && !food.use()) prev?.(); };
    storyTip = () => director?.promptText(useKey()) ?? food.tip(useKey());
    if (driving) { driving.storyTip = storyTip; storyTip = null; }
  }
  const tipEl = document.getElementById('use-tip');
  let tipShown = '';

  const debugEl = document.getElementById('debug')!;
  const showDebug = params.has('debug');
  debugEl.style.display = showDebug ? 'block' : 'none';
  status.style.display = 'none';
  document.getElementById('hint')!.style.display = fixed ? 'none' : '';
  menu.visible = !fixed;
  chip.root.style.display = fixed ? 'none' : '';

  // Post: MSAA render -> ground-truth AO -> bloom -> grade -> tone map / sRGB output.
  // The AO works from the main render's own depth (its normals worked out from it): no second drawing of the whole scene
  // for it, which had cost half of every frame. The composer swaps its two targets as it goes, so each frame the AO is
  // given the depth of the one the scene was just drawn into (aoDepth, before composer.render).
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null, grade: ShaderPass | null = null;
  let tripPass: ShaderPass | null = null, trails: AfterimagePass | null = null;
  let aoDepth: (() => void) | null = null;
  if (useAO) {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(innerWidth, innerHeight) });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    ao.setGBuffer(rt.depthTexture ?? undefined);     // (after it is made: given to the constructor, three's GTAOPass trips over its own unmade normal target)
    ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.5, thickness: 2.5, scale: 1.0, samples: 12 });
    ao.blendIntensity = 0.85;
    // the AO at half the resolution (it is soft anyway): a quarter of its pixels
    const aoSize = ao.setSize.bind(ao);
    ao.setSize = (w: number, h: number) => aoSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    ao.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
    const c = composer, mats = ao as unknown as { gtaoMaterial: THREE.ShaderMaterial; pdMaterial: THREE.ShaderMaterial };
    aoDepth = () => {
      const d = c.readBuffer.depthTexture;
      mats.gtaoMaterial.uniforms.tDepth.value = d;
      mats.pdMaterial.uniforms.tDepth.value = d;
    };
    composer.addPass(ao);
    if (params.has('debug')) Object.assign(window, { __composer: composer, __scene: scene, __sun: sun });
    // lights bloom (only things brighter than the scene's whites: bulbs, lamps, signs, lenses)
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), NIGHT ? 0.22 : 0.08, 0.4, NIGHT ? 1.05 : 1.3);
    composer.addPass(bloom);
    // grade: cool shadows, warm highlights, a little vignette, so a night street reads as a night street
    composer.addPass(grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, night: { value: NIGHT ? 1 : 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float night; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, c * vec3(0.86, 0.98, 1.16), (1.0 - smoothstep(0.0, 0.3, l)) * 0.55 * night);
  c = mix(c, c * vec3(1.1, 1.0, 0.86), smoothstep(0.5, 2.0, l) * 0.45 * night);
  vec2 d = vUv - 0.5;
  c *= 1.0 - dot(d, d) * (0.55 + 0.5 * night);
  gl_FragColor = vec4(c, 1.0);
}`,
    }));
    // stage 4's chai (the trip): the picture swims, its colours part and drift, everything leaves a trail; off until then
    trails = new AfterimagePass(0);
    trails.enabled = false;
    composer.addPass(trails);
    composer.addPass(tripPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, amt: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float amt; uniform float time; varying vec2 vUv;
vec3 hue(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
void main() {
  vec2 uv = (vUv - 0.5) * (1.0 - amt * 0.045 * (0.5 + 0.5 * sin(time * 0.9))) + 0.5;
  uv += amt * vec2(sin(uv.y * 11.0 + time * 1.3), cos(uv.x * 9.0 + time * 1.1)) * 0.009;
  vec2 dir = (uv - 0.5) * amt * 0.018;
  vec3 c = vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b);
  vec3 twin = texture2D(tDiffuse, uv + amt * vec2(sin(time * 0.7), cos(time * 0.53)) * 0.022).rgb;
  c = mix(c, twin, 0.33 * amt);
  c = hue(c, amt * 0.9 * sin(time * 0.37));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.0 + amt * 0.65);
  vec2 d = vUv - 0.5;
  c *= 1.0 - dot(d, d) * amt * (1.1 + 0.4 * sin(time * 1.7));
  gl_FragColor = vec4(c, 1.0);
}`,
    }));
    tripPass.enabled = false;
    composer.addPass(new OutputPass());
  }
  /** the trip, 0..1 (where the picture has no post: the canvas filtered instead) */
  const setTrip = (k: number): void => {
    const on = k > 0.001, s = performance.now() / 1000;
    if (tripPass && trails) {
      tripPass.enabled = on; trails.enabled = on;
      tripPass.uniforms.amt.value = k;
      tripPass.uniforms.time.value = s;
      (trails.uniforms as { damp: { value: number } }).damp.value = 0.82 * k;
    } else {
      renderer.domElement.style.filter = on ? `hue-rotate(${Math.round(Math.sin(s * 0.37) * 70 * k)}deg) saturate(${1 + 0.7 * k}) blur(${(0.9 * k).toFixed(2)}px)` : '';
    }
  };

  // stage 2's evening (and stage 3's sunset, held at 0.5): the light goes from what it was built with (day) through dusk to night as the story's level
  // rises (night.ts setNightLevel): the sun sinks red in the west and becomes the moon, the sky and haze darken, the
  // street lamps, their pools and the lit windows come on, the crickets take over from the birds
  if (DUSK) {
    const skyU = (sky.material as THREE.ShaderMaterial).uniforms;
    type Look = { dir: THREE.Vector3; sun: THREE.Color; sunI: number; sky: THREE.Color; ground: THREE.Color; hemiI: number; haze: THREE.Color;
      fog: number; exp: number; env: number; zenith: THREE.Color; glow: THREE.Color; bloom: number; thresh: number; grade: number };
    const C = (h: string) => new THREE.Color(h);
    const day: Look = {
      dir: SUN_DIR.clone(), sun: sun.color.clone(), sunI: sun.intensity, sky: hemi.color.clone(), ground: hemi.groundColor.clone(), hemiI: hemi.intensity,
      haze: haze.clone(), fog: (scene.fog as THREE.FogExp2).density, exp: renderer.toneMappingExposure, env: scene.environmentIntensity,
      zenith: (skyU.zenith.value as THREE.Color).clone(), glow: (skyU.glow.value as THREE.Color).clone(), bloom: bloom?.strength ?? 0, thresh: bloom?.threshold ?? 1, grade: 0,
    };
    const dusk: Look = {
      dir: new THREE.Vector3(-0.86, 0.1, 0.3).normalize(), sun: C('#ff8a4a'), sunI: 1.5, sky: C('#8a8db8'), ground: C('#5a4436'), hemiI: 0.42,
      haze: C('#b98270'), fog: 0.0024, exp: 1.12, env: 0.45, zenith: C('#33456e'), glow: C('#ffab6a'), bloom: 0.14, thresh: 1.15, grade: 0.45,
    };
    const night: Look = {
      dir: new THREE.Vector3(0.35, 0.75, -0.45).normalize(), sun: C('#9fb4ff'), sunI: 0.9, sky: C('#5a6fa8'), ground: C('#2a2430'), hemiI: 0.55,
      haze: C('#1a2036'), fog: 0.0024, exp: 1.35, env: 0.16, zenith: C('#04070f'), glow: C('#cdd8ff'), bloom: 0.22, thresh: 1.05, grade: 1,
    };
    const L = THREE.MathUtils.lerp;
    onNightLevel((k) => {
      const [a, b, t] = k < 0.5 ? [day, dusk, k / 0.5] : [dusk, night, (k - 0.5) / 0.5];
      // the sun goes down below the horizon and the moon comes up: a dip through the ground, not a sweep over the top
      SUN_DIR.lerpVectors(a.dir, b.dir, t);
      if (a === dusk) SUN_DIR.y = L(dusk.dir.y, night.dir.y, t * t);
      SUN_DIR.normalize();
      sun.color.lerpColors(a.sun, b.sun, t);
      sun.intensity = a === dusk ? L(dusk.sunI, night.sunI, t) * (0.35 + 0.65 * Math.abs(t - 0.45) / 0.55) : L(a.sunI, b.sunI, t);
      hemi.color.lerpColors(a.sky, b.sky, t); hemi.groundColor.lerpColors(a.ground, b.ground, t); hemi.intensity = L(a.hemiI, b.hemiI, t);
      haze.lerpColors(a.haze, b.haze, t);
      (scene.background as THREE.Color).copy(haze);
      (scene.fog as THREE.FogExp2).color.copy(haze);
      (scene.fog as THREE.FogExp2).density = L(a.fog, b.fog, t);
      renderer.toneMappingExposure = L(a.exp, b.exp, t);
      scene.environmentIntensity = L(a.env, b.env, t);
      (skyU.sun.value as THREE.Vector3).copy(SUN_DIR);
      (skyU.zenith.value as THREE.Color).lerpColors(a.zenith, b.zenith, t);
      (skyU.horizon.value as THREE.Color).copy(haze);
      (skyU.glow.value as THREE.Color).lerpColors(a.glow, b.glow, t);
      skyU.night.value = k;
      if (bloom) { bloom.strength = L(a.bloom, b.bloom, t); bloom.threshold = L(a.thresh, b.thresh, t); }
      if (grade) grade.uniforms.night.value = L(a.grade, b.grade, t);
      // the street lamps: on at dusk, full by dark
      const lamps = THREE.MathUtils.smoothstep(k, 0.4, 0.8);
      lightPool.setScale(lamps);
      lampPools?.setLevel(lamps);
      ambience.night = k > 0.6;
      ambience.morning = k < 0.3;
    });
    if (params.has('debug')) Object.assign(window, { __night: setNightLevel });
    if (params.has('night')) setNightLevel(Number(params.get('night')));      // (?debug&night=0.5: a test start's light)
  }

  // fewer pixels when the frame rate falls (not with ?pr=, which asks for a ratio, nor in the still shots)
  const adaptive = params.has('pr') || fixed ? null : new AdaptiveRes(renderer.getPixelRatio(), (pr) => {
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight);
    composer?.setPixelRatio(pr);
  });
  if (params.has('debug')) Object.assign(window, { __adaptive: adaptive });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    composer?.setSize(innerWidth, innerHeight);
  });

  const clock = new THREE.Clock();
  let frames = 0, acc = 0;
  renderer.setAnimationLoop(() => {
    const real = Math.min(0.05, clock.getDelta());
    const dt = real * (director?.timeScale ?? 1);   // (a scene's slow motion)
    built?.update?.(dt);
    if ((solidsAt += real) > 2) { solidsAt = 0; addSolids(scene, world); }
    autoSolid.step(4, clock.elapsedTime);
    if (!fixed && ramu.punches !== punchesSeen) {
      punchesSeen = ramu.punches;
      const t = punchTarget();
      if (t) ramu.faceTowards(t.at.x, t.at.z);       // he squares up to whoever is in front of him
      punchLand = ramu.punchDelay;                   // and the blow lands when the fist gets there, not when it starts
    }
    if (punchLand >= 0 && (punchLand -= dt) < 0) {
      punchLand = -1;
      const t = ramu.isPunching && ramu.punchClip === 'punch' ? punchTarget() : null;   // (a shove, in crowd control, is the story's)
      const r = t ? t.crowd.hit(ramu.position.x, ramu.position.z, t.fx, t.fz) : null;
      if (r) void playSfx('punch', r === 'block' ? 0.35 : r === 'out' ? 1.2 : 1);   // a blocked one only glances
      if (r === 'hit' || r === 'out') stats.count('punches');
      if (r === 'out') stats.count('beaten');
    }
    ramu.knockedOut = health.knockedOut;
    if (!fixed) {
      health.update(dt);
      ramu.enabled = !paused && !health.knockedOut && !director?.locked;
      if (driving && health.knockedOut) driving.drop();
      if (driving && !paused) driving.update(dt);
      if (storyTip && tipEl) {                            // no vehicles (?traffic=0): the story's tip on its own
        const text = storyTip() ?? '';
        if (text !== tipShown) {
          tipShown = text; tipEl.textContent = text; tipEl.style.display = text ? 'block' : 'none';
          document.body.classList.toggle('can-use', !!text);
          const b = document.getElementById('btn-use');
          if (b) b.textContent = t('touch.use');
        }
      }
      ramu.update(dt);
      // the mela's people load once he is within MELA_NEAR of it (not at the start: a stage begins far off, at the chowk)
      if (mela && !melaPeople.woke) {
        const p = ramu.position, dx = Math.max(MELA.x0 - p.x, 0, p.x - MELA.x1), dz = Math.max(MELA.z0 - p.z, 0, p.z - MELA.z1);
        if (Math.hypot(dx, dz) < MELA_NEAR) melaPeople.wake();
      }
      if (gun && !paused) gun.update(dt);                 // (after his clip: the arm up at the aim, the gun in his fist)
      if (daakus && !paused) daakus.update(dt);
      if (bulletCam && !paused) bulletCam.update(dt, real);   // (before the director: its camera shot this frame)
      if (director && !paused) director.update(dt);
      if (!paused) hospital.update(dt);
      if (hospital.busy || hospCam.active) hospCam.update(dt);
      if (keepers && !paused) keepers.update(dt, ramu.position.x, ramu.position.z);
      if (queue && !paused) queue.update(dt, ramu.position.x, ramu.position.z);     // the story: after Ramu, so a cutscene's camera has the last word
      if (!driving?.driving && !health.knockedOut && !ramu.posed) {   // (posed: a scene has put him exactly where he is, a chair at a table)
        // he cannot walk through people: the street crowd and the mela's
        const p = ramu.position;
        [p.x, p.z] = peds.pushOut(p.x, p.z, 0.33, p.y);
        if (queue) [p.x, p.z] = queue.pushOut(p.x, p.z, 0.33);
        if (mela) [p.x, p.z] = mela.crowd.pushOut(p.x, p.z, 0.33, p.y);
        [p.x, p.z] = world.resolve(p.x, p.z, 0.33, p.y, true);   // ... nor be pushed by them into a wall (a lake's edge is no wall to him)
      }
      // nor through a wall in one long step (a slow frame at a run): back to where he last stood clear of it
      {
        const p = ramu.position, far = Math.hypot(p.x - clearAt[0], p.z - clearAt[1]);
        const free = driving?.driving || health.knockedOut || ramu.posed || ramu.cinematic || director?.cutting || ramu.swimming;
        if (!free && far > 0.02 && far < 2 && Math.abs(p.y - clearAt[2]) < 0.6 && world.crosses(clearAt[0], clearAt[1], p.x, p.z, Math.min(p.y, clearAt[2]), true)) { p.x = clearAt[0]; p.z = clearAt[1]; }
        else { clearAt[0] = p.x; clearAt[1] = p.z; clearAt[2] = p.y; }
      }
    }
    // the stage's edge: he is kept inside its area (on foot, swimming, or whatever he drives); the story's own places and
    // wherever a scene has put him are always inside it
    if (!fixed && !paused) {
      const p = ramu.position, tg = director?.box.target;
      if (tg) stageEdge.include(tg[0], tg[1]);
      if (director?.cutting || ramu.cinematic || ramu.posed) stageEdge.include(p.x, p.z, 45);
      else {
        const b = driving?.driving ? driving.car?.sim : null;
        const [x, z, out, nx, nz] = stageEdge.clamp(b ? b.x : p.x, b ? b.z : p.z);
        if (out) {
          if (b) {
            // stopped by it: what speed he had into it is gone
            b.x = x; b.z = z;
            const fx = Math.sin(b.heading), fz = Math.cos(b.heading);
            if (b.vx * (fx * nx + fz * nz) < 0) b.vx *= 0.3;
            b.vy *= 0.3;
          } else { p.x = x; p.z = z; }
          // free roam: past this edge is the next part of Kanpur. Kept walking (or driving) into it, he goes on there
          const ox = -nx, oz = -nz, east = Math.abs(ox) > Math.abs(oz);
          const next = !play && herePart ? manifest.parts.find((q) => q.built && open.has(q.id) && q.row === herePart.row + (east ? 0 : -Math.sign(oz)) && q.col === herePart.col + (east ? Math.sign(ox) : 0)) : null;
          if (next) {
            edgePush += dt * 2;                     // (it drains at half this below)
            if (edgePush > 1.3 && !leaving) {
              leaving = true;
              const u = new URL(location.href), gx = x + ox * 40, gz = z + oz * 40;
              u.searchParams.set('area', next.id);
              u.searchParams.set('spawn', `${(map.origin_latlon[0] - gz / map.meters_per_deg[1]).toFixed(6)},${(map.origin_latlon[1] + gx / map.meters_per_deg[0]).toFixed(6)}`);
              for (const k of ['cam', 'at']) u.searchParams.delete(k);
              toast(t('edge.going', { place: next.title }), 6);
              setTimeout(() => { location.href = u.toString(); }, 350);
            } else if (performance.now() - edgeTold > 5000) { edgeTold = performance.now(); toast(t('edge.next', { place: next.title }), 3); }
          } else if (performance.now() - edgeTold > 8000) { edgeTold = performance.now(); toast(t('edge.back'), 4); }
        }
      }
      edgePush = Math.max(0, edgePush - dt);
      stageEdge.update(dt, p.x, p.y, p.z);
    }
    if (!paused) falling.update(dt);
    if (blood && !paused) blood.update(dt);
    if (!fixed && !paused) { stats.update(dt, ramu.position.x, ramu.position.z, ramu.speed, ramu.jumps); trackRun(dt); }
    const focus = fixed ? camera.position : ramu.position;
    sun.target.position.set(focus.x, 0, focus.z);
    if (!paused) {
      camera.getWorldDirection(lookDir);
      const l = Math.hypot(lookDir.x, lookDir.z) || 1;
      const who: [number, number] = fixed ? [Infinity, Infinity] : [focus.x, focus.z];
      // goons leave a knocked-out Ramu alone, and one driving off
      const prey: [number, number] = health.knockedOut || driving?.driving ? [Infinity, Infinity] : who;
      peds.update(dt, focus.x, focus.z, lookDir.x / l, lookDir.z / l, prey[0], prey[1], ramu.position.y);
      mela?.update(dt, focus.x, focus.z, lookDir.x / l, lookDir.z / l, prey[0], prey[1], ramu.position.y);
      traffic?.update(dt, focus.x, focus.z, lookDir.x / l, lookDir.z / l, who[0], who[1]);
      ambience.update(dt);
      if (traffic && !fixed && !driving?.driving) {
        const bx = ramu.position.x, bz = ramu.position.z;
        // hit by a moving vehicle: hurt (more the faster it goes) and thrown clear
        const h = ramu.stun <= 0 && !health.knockedOut ? traffic.hit(bx, bz, 0.4) : null;
        if (h && h.speed > 1.2) {
          health.hurt(Math.min(45, Math.round(8 + h.speed * 3.5)));
          ramu.knock(h.vx * 0.85, h.vz * 0.85, 3.2);
          ambience.shout(0);
        }
        [ramu.position.x, ramu.position.z] = traffic.pushOut(bx, bz, 0.35);
      }
    }
    sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 200);
    hud.guide = director?.guide() ?? null;
    if (exploreBox) {
      exploreBox.update(dt, ramu.position.x, ramu.position.z);
      // to the well (where he is said to hide; near it, the way up), and once the ambush is sprung, to him on the stage
      // mission 1: up the well to its side facing the stage; 2 (after the ambush): the leader
      // 3 on (the endless waves): the newest leader, by his colours; between waves, the gate they come in at
      const [lx, lz] = ambushed && daakus ? daakus.leaderAt : wellSpot();
      const w = daakus?.wave ?? 1, wave = ambushed && daakus && (w > 1 || daakus.coming);
      const colour = daakus?.colour ? t(`colour.${daakus.colour}` as Key) : '';
      const title = wave ? t('explore.m3', { n: daakus!.coming ? w + 1 : w }) : ambushed ? 'explore.m2' : 'explore.m1';
      const hint = wave ? (daakus!.coming ? t('explore.m3.wait') : t('explore.m3.h1', { colour }))
        : ambushed ? 'explore.m2.h1' : Math.hypot(ramu.position.x - KUAN.x, ramu.position.z - KUAN.z) < 30 ? 'explore.m1.h2' : 'explore.m1.h1';
      if (hint !== exploreBox.hintNow || title !== exploreBox.textNow) exploreBox.set(wave ? 1 + (daakus!.coming ? w + 1 : w) : ambushed ? 2 : 1, title, hint, [lx, lz]);
      else exploreBox.target = [lx, lz];
      hud.guide = { x: lx, z: lz, title: tk(title), hint: tk(hint), path: [] };
    }
    if (!fixed) hud.update(ramu.position.x, ramu.position.z, ramu.yaw);
    renderer.info.reset();
    treeUniforms.time.value += dt;
    sky.position.copy(camera.position);
    Actor.eye.copy(camera.position);                 // (people near it wear their full bodies)
    Actor.zoom = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((70 * Math.PI) / 360);
    updateCull(camera.position, Actor.zoom);
    adaptive?.update();
    // the far plane where the haze has hidden everything (1.1 km; from up high, the overview shots, further)
    const far = camera.position.y > 50 ? 2500 : 1100;
    if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); }         // (the far trees, grass, figures and street things left out)
    updateGlow(dt, camera, innerHeight * renderer.getPixelRatio());
    waterTime(performance.now() / 1000);
    jheel?.update(performance.now() / 1000);
    japani?.update(performance.now() / 1000);
    tulsi?.update(performance.now() / 1000);
    iitLib?.update(performance.now() / 1000);
    phool?.update(performance.now() / 1000);
    anand?.update(performance.now() / 1000);
    weedWind(performance.now() / 1000);
    if (NIGHT || DUSK) lightPool.update(focus.x, focus.z);
    lampPools?.update(camera.position.x, camera.position.z);
    aoDepth?.();
    if (frames % 2 === 0) renderer.shadowMap.needsUpdate = true;
    underwater?.();
    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
    (window as unknown as { __ready: boolean }).__ready = true;
    frames++;
    acc += dt;
    if (showDebug && acc > 0.5) {
      const i = renderer.info.render;
      debugEl.textContent = `${(frames / acc).toFixed(0)} fps · ${i.calls} calls · ${(i.triangles / 1000).toFixed(0)}k tris · ` +
        `${city.stats.buildings} buildings · ${peds.count} people · x ${focus.x.toFixed(0)} z ${focus.z.toFixed(0)}`;
      frames = 0;
      acc = 0;
    }
  });

  return {
    /** once the loading page has gone: the stage's introduction (Ramu waits), then its instructions */
    begin: async () => {
      if (!play || !director || (play.stage.n === 1 && !keepers)) return;
      paused = true;
      if (!TEST_FROM && PART === 1) await introCard(play.stage.n, play.stage.steps ?? 1);     // (a test start from the Testing menu: straight in)
      paused = false;
      const hooks = {
        step: (n: number) => { step = n; if (play.run !== null) account.runBeat(play.run, run.played, runStats()); },
        done: finish,
        note: (key: string) => toast(tk(key), 5),
        impact: (x: number, z: number, r: number, speed: number, mass = 70) => { impact({ x, y: world.floorAt(x, z, 0.5), z, r, speed, mass, vx: 0, vz: 0 }); },
        drop: (o: THREE.Object3D, at: THREE.Vector3, v?: THREE.Vector3, opts?: { r?: number; mass?: number; keep?: number; done?: () => void }) => falling.drop(o, at, v, opts),
        hurt: (n: number) => mugged(n),
        passed: (subKey: string) => passedCard(t('stage.passed'), tk(subKey), 5),
        heal: () => health.heal(1000),
        spend: (frac: number) => health.spend(Math.round(health.max * frac)),
        knockedOut: () => health.knockedOut,
        solid: () => world,
        stadium: () => built?.stadium ?? null,
        nextPart: () => {
          const q = new URLSearchParams(location.search);
          q.set('part', String(PART + 1));
          if (q.has('from')) q.set('from', String(partFrom(play.stage.n, PART + 1)));
          if (play.run !== null) { account.runBeat(play.run, run.played, runStats()); q.set('run', String(play.run)); }
          q.set('played', String(Math.round(run.played)));
          location.href = `${location.pathname}?${q}`;
        },
        vehicles: (x: number, z: number, r: number) => traffic?.near(x, z, r) ?? [],
        picking: () => driving?.picking ?? null,
        stopPicking: () => driving?.stopPicking(),
        roadHalf: (x: number, z: number) => traffic?.halfWidthAt(x, z) ?? 4,
        trip: (k: number) => setTrip(k),
        keepTrafficOff: (x: number, z: number, r: number) => { traffic?.keepOff.push([x, z, r]); },
        bike: (x: number, z: number, heading: number, kind = 'pulsar') => {
          if (!traffic || !driving) return null;
          const spot = { kind, x, z, heading };
          const v = traffic.standFor(spot);
          if (!v) return null;
          return {
            get on() { return driving.car === v; },
            get x() { return v.x; },
            get z() { return v.z; },
            get speed() { return v.v; },
            reset() { if (driving.car === v) driving.drop(); traffic.standFor(spot, v); },
            off(px?: number, pz?: number, ph?: number) {
              let out: [number, number] | null = null;
              if (driving.car === v) { out = traffic.leave(v); driving.drop(); }
              traffic.standFor({ kind, x: px ?? v.x, z: pz ?? v.z, heading: ph ?? v.heading }, v);
              return out;
            },
            get heading() { return v.heading; },
            put(px: number, pz: number, ph: number) {
              v.x = px; v.z = pz; v.heading = ph; v.v = 0; v.steer = 0;
              const b = v.sim;                            // (its physics too, or it rolls on from where it was at the speed it had)
              if (b) { b.x = px; b.z = pz; b.heading = ph; b.vx = b.vy = b.yaw = b.steer = 0; }
            },
            frame: (out: THREE.Matrix4) => traffic.bodyMatrix(v, out),
            knock(side: number, keep: number) { const b = v.sim; if (!b) return; b.vy += side; b.yaw += side * 0.35; b.vx *= keep; },
            mend(max: number) { if (v.damage > max) v.damage = max; v.pull = 0; },
            air(lift: number, tilt: number) { v.lift = lift; v.tilt = tilt; },
            mount() { if (driving.car !== v) driving.board(v); },
            lock(on: boolean) { v.locked = on; },
            kind,
            ...(params.has('debug') ? { v } : {}),
          };
        },
        // stage 2's gunfight: the revolver (made the first time asked), blood where bullets hit, the daakus' bullets in him
        combat: () => {
          if (!blood) {
            blood = new Blood((x, z, y) => { const f = world.floorAt(x, z, y); return f > -0.01 && f < 0.05 ? 0.05 : f; });
            scene.add(blood.group);
          }
          if (!gun) {
            gun = new Gun(scene, ramu, controls, world, [peds], blood);
            if (params.has('debug')) (window as unknown as { __gun: Gun }).__gun = gun;
          }
          document.body.classList.add('armed');
          if (!bulletCam && director) bulletCam = new BulletCam(scene, director);
          const b = blood;
          return {
            world, gun, bulletCam: bulletCam!,
            shotBy: (dmg: number) => {
              const was = health.value;
              health.hurt(dmg);
              if (health.value >= was) return;
              ramu.flinch();
              void playSfx('flesh', 0.8);
              const at = new THREE.Vector3(ramu.position.x, ramu.position.y + 1.3, ramu.position.z);
              b.spray(at, new THREE.Vector3(-Math.sin(ramu.facing), 0, -Math.cos(ramu.facing)).negate(), false);
            },
            heal: () => health.heal(1000),
        spend: (frac: number) => health.spend(Math.round(health.max * frac)),
          };
        },
      };
      // test scripts: ?debug&stage=1&part=2 starts at part 2, just inside the tear (&from=5: past the scene at the door); &part=3 at part 3 (&leg=wheel: at the
      // main aisle, for the giant wheel; &leg=kuan: out of the bouncy castle, for the well)
      if (home2) { void stage3Home(director, ramu, map, hooks, scene); return; }
      if (s4) { void stage4(director, ramu, map, hooks, scene, TEST_FROM); return; }
      if (s6) { void stage6(director, ramu, map, hooks, scene, TEST_FROM); return; }
      if (s10) { stage10(director, ramu, hooks, scene, TEST_FROM).catch((e) => console.error('stage 10 stopped', e)); return; }
      if (s7) { void stage7(director, ramu, map, hooks, scene, TEST_FROM); return; }
      if (play.stage.n === 9) { if (mela) stage9(director, ramu, mela, hooks, scene, TEST_FROM, PART).catch((e) => console.error('stage 9 stopped', e)); return; }
      if (play.stage.n === 8) { if (mela) stage8(director, ramu, mela, hooks, scene, TEST_FROM, PART).catch((e) => console.error('stage 8 stopped', e)); return; }
      if (s5 && PART === 2) { if (built?.ghat) void stage5Ghat(director, ramu, built.ghat, map, hooks, scene, TEST_FROM); return; }
      if (s5 && PART === 3) { void stage5Night(director, ramu, map, hooks, scene, TEST_FROM); return; }
      if (s5) { void stage5(director, ramu, map, hooks, scene, TEST_FROM); return; }
      if (play.stage.n === 3 && built?.ghat && built.barrage && built.ganga) { void stage3(director, ramu, built.ghat, built.barrage, built.ganga, map, hooks, TEST_FROM, built.thana ?? null); return; }
      if (play.stage.n === 2) { void stage2(director, ramu, map, built?.tank ?? null, built?.paan ?? null, built?.park ?? null, hooks, TEST_FROM); return; }
      const part = import.meta.env.DEV && params.has('debug') && mela ? params.get('part') : null;
      if (part === '2') void stage1Part2(director, ramu, mela!, hooks, Number(params.get('from')) || 4);   // (&from=5: at the seat's mission)
      else if (part === '3') void stage1Part3(director, ramu, mela!, hooks, (params.get('leg') as Part3From | null) ?? 'start');
      else void stage1(director, ramu, keepers!, queue!, mela, hooks, TEST_FROM || 1);
    },
  };
}

/** Inverted sphere: hazy blue zenith, warm dusty horizon, soft glow around the sun. Matches the fog colour at the horizon. */
function skyDome(sunDir: THREE.Vector3, haze: THREE.Color): THREE.Mesh {
  const night = NIGHT;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      sun: { value: sunDir.clone() },
      zenith: { value: new THREE.Color(night ? '#04070f' : DAWN ? '#8aa9c8' : '#7f9fc0') },
      horizon: { value: haze.clone() },
      glow: { value: new THREE.Color(night ? '#cdd8ff' : DAWN ? '#ffd49a' : '#fff0d0') },
      night: { value: night ? 1 : 0 },
    },
    vertexShader: `varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w; // always at the far plane
}`,
    fragmentShader: `uniform vec3 sun, zenith, horizon, glow;
uniform float night;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 col = mix(horizon, zenith, pow(up, 0.45));
  float s = max(dot(d, sun), 0.0);
  col += glow * (pow(s, 8.0) * 0.25 + pow(s, 300.0) * 1.5);
  if (night > 0.0 && d.y > 0.0) {
    float n = smoothstep(0.5, 1.0, night);                                                              // (stage 2's evening: they come out)
    vec3 g = floor(d * 420.0);
    float h = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    col += vec3(1.0, 0.95, 0.9) * step(0.9975, h) * (0.35 + 0.65 * h) * smoothstep(0.02, 0.35, d.y) * n;   // stars
    col += vec3(1.0, 0.8, 0.6) * 0.12 * pow(1.0 - up, 6.0) * n;                                             // city glow at the horizon
    col += glow * smoothstep(0.9993, 0.9997, s) * n;                                                         // moon
  }
  if (d.y < 0.0) col = horizon;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), mat);
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

async function boot(): Promise<void> {
  setupMobile();
  if (import.meta.env.DEV && params.has('debug')) {                // test scripts: straight into the world (a stage too, unrecorded)
    const st = stageOf(Number(params.get('stage')));
    const game = await main(st ? { stage: st, run: null } : null);
    guardBack();
    await game.begin();
    return;
  }
  const me = await account.load();
  const ready = () => (window as unknown as { __ready?: boolean }).__ready === true;
  const n = Number(params.get('stage'));
  const st = n ? stageOf(n) : undefined;
  if (st) {
    if (!me) return goFree('stage.loginFirst');
    if (!me.unlocked.includes(st.n)) return goFree('stage.lockedMsg', st.n);
    if (!st.built) return goFree('stage.notReady', st.n);
    if (st.rating && !(await ageCheck(st.n))) return goFree('stage.adults', st.n);
    const carried = PART > 1 ? Number(params.get('run')) || null : null;     // (stage 3's part 2: the run the first part began)
    const runId = carried ?? await account.runStart(st.n).catch(() => null);         // not recorded if this fails; the game still runs
    const shown = loadingScreen({ stage: st, place: tk(siteOf(partArea(st, PART) ?? HOME).place), minS: PART > 1 ? 2 : 5, ads: PART === 1 }, ready);
    const game = await main({ stage: st, run: runId });
    await shown;
    guardBack();
    await game.begin();
    return;
  }
  // roaming free: Ramu at the chowk, a message if a stage could not start, else a word on what to do
  const visit = VISIT ? builtPlace(params.get('to')) : null, visitName = visit ? (document.documentElement.lang === 'hi' ? visit.hi : visit.name) : '';   // (from the map: the built place Lallan goes to)
  const shown = loadingScreen({ place: visitName || tk(EXPLORE_N === 2 ? 'place.harsh_nagar' : 'place.moti_jheel'), minS: 0, ads: false }, ready);
  await main(null);
  await shown;
  guardBack();
  const msg = params.get('msg');
  if (msg) history.replaceState(null, '', location.pathname);
  toast(msg?.startsWith('stage.') ? tk(msg, { n: params.get('n') ?? '' }) : visitName ? t('places.arrive', { name: visitName }) : t(EXPLORE ? (isTouch ? (EXPLORE_N === 2 ? 'explore.welcome2.touch' : 'explore.welcome.touch') : EXPLORE_N === 2 ? 'explore.welcome2' : 'explore.welcome') : 'free.welcome'), EXPLORE ? 10 : 7);
}

boot().catch((e) => {
  const s = document.getElementById('status');
  if (s) s.textContent = t('load.failed', { e: String(e) });
  loadingFailed(e);
  console.error(e);
});
