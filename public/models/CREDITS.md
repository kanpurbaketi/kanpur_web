# Model credits

These models were built from single photographs with TripoSR (tools/triposr). The photographs are credited below;
models made from CC BY-SA photographs are shared under the same licence.

| Model | Photograph | Author | Licence |
|---|---|---|---|
| bus.glb | [A blue tata bus, India (2009).jpg](https://commons.wikimedia.org/wiki/File:A_blue_tata_bus,_India_(2009).jpg) | Dushan7k | CC BY-SA 4.0 |
| bus_green.glb | [DTC Bus Green Non AC.jpg](https://commons.wikimedia.org/wiki/File:DTC_Bus_Green_Non_AC.jpg) | Ramesh NG | CC BY-SA 2.0 |
| auto.glb | [Bajaj RE 4S CNG - Three-wheeler - New Delhi 2014-05-06 0889.JPG](https://commons.wikimedia.org/wiki/File:Bajaj_RE_4S_CNG_-_Three-wheeler_-_New_Delhi_2014-05-06_0889.JPG) | Biswarup Ganguly | CC BY 3.0 |
| tirri.glb | assets/tirri.webp (supplied by the project owner) | project owner |  |
| maruti.glb | [Maruti 800 (22354249525).jpg](https://commons.wikimedia.org/wiki/File:Maruti_800_(22354249525).jpg) | TuRbO_J from Adelaide, Australia | CC BY 2.0 |
| maruti_red.glb | [Suzuki Maruti 800 1997 (14076415653).jpg](https://commons.wikimedia.org/wiki/File:Suzuki_Maruti_800_1997_(14076415653).jpg) | order_242 from Chile | CC BY-SA 2.0 |
| maruti_green.glb | [Maruti 800, Malta, April 1992.jpg](https://commons.wikimedia.org/wiki/File:Maruti_800,_Malta,_April_1992.jpg) | hugh llewelyn | CC BY-SA 2.0 |
| bike.glb | [Hero Honda Splendor Plus 2007.jpg](https://commons.wikimedia.org/wiki/File:Hero_Honda_Splendor_Plus_2007.jpg) | Sonachalam 2k Ramalingame | CC BY-SA 4.0 |

ramu_rig.glb and stall.glb are the project's own models.

## Downloaded models

These were downloaded by the project owner (assets/common_assets/*.zip) and cut down for the game with
tools/blender/import_vehicle.py. Source page, author and licence still to be filled in for each.

| Model | Archive | Source / author / licence |
|---|---|---|
| autorickshaw.glb | auto-rickshaw.zip | |
| swift.glb | 2024-suzuki-swift-hybrid-plus.zip | |
| ambassador.glb | hindustan-ambassador.zip | |
| bolero.glb | bolero-car-modified-with-alloy-wheel.zip | |
| scorpio.glb | 2022-mahindra-scorpio-n.zip (tools/blender/import_vehicle.py scorpio) | |
| police_lights.glb | police_lights.glb, as it came | |
| truck.glb | tata-truck.zip | |
| pulsar.glb | pulsar-135-ls-2.zip | |
| enfield.glb | bike-royal-enfield.zip | |
| cycle.glb | cycle-bike-lowpoly.zip | |
| rickshaw.glb | rickshaw.zip | |

Stage and ride props, downloaded the same way and cut down with tools/blender/build_props.py (source, author and
licence still to be filled in):

| Model | Archive | Source / author / licence |
|---|---|---|
| sofas.glb | sofa_set.glb | |
| mic.glb | boom-mic.zip | |
| carousel.glb | wip-cgma-merry-go-round-carousel.zip | |

## Licensed models

| Model | Source | Author | Licence |
|---|---|---|---|
| mug.glb | [Soviet Enamel Mug](https://sketchfab.com/3d-models/soviet-enamel-mug-15418a900807467495ea46f574effd20) (assets/common_assets/soviet_enamel_mug.zip; tools/blender/build_props.py --only mug) | [Rusty-exe](https://sketchfab.com/dustyrusty) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |
| scooter.glb (its wheels) | [Worn Out Old School Vespa](https://sketchfab.com/3d-models/worn-out-old-school-vespa-358a77040c53419b9bb50c462a160e6f) (assets/common_assets/vespa.zip; tools/blender/vespa_wheels.py) | [Jakob_Forseth](https://sketchfab.com/Jakob_Forseth) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |

## Surface textures

public/textures (asphalt, dirt, grass, concrete, plaster, brick, bark: colour and normal maps) are from [Poly Haven](https://polyhaven.com)
(asphalt_02, grass_path_2, sparse_grass, dirty_concrete, peeling_painted_wall, red_brick_03, bark_brown_02), CC0. tools/textures/fetch.mjs
downloads and converts them.
