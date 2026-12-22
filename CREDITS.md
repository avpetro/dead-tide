# Dead Tide · Art and audio credits

Thanks to the artists and field recordists who made their work available under the [Creative Commons CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/). This file covers the shared district assets. Earlier art, sound recordings and third-party software retain the individual credits and licenses included in the game.

The Evergreen Ski Resort and Eden Botanical Gardens menu images were rendered from the game. The ski lift, mountains, glasshouse, palm crowns and building reliefs use original geometry built in the game. Both districts use the shared plant and surface library, with wind, cable noise, bird calls and shattering glass synthesized in the browser.

Blue Hour Aquarium, Red Mesa Array and Saint Orison Abbey use original layouts and landmark geometry alongside the existing Dead Tide district kit. Their menu images are in-game renders. The water, electric wires and fire use procedural effects, and the objective sounds are synthesized in the browser.

## 3D scenery

[Kenney](https://kenney.nl/) created the packs below. Each archive includes a CC0 license. The public download pages are linked for each version used.

The original arena layouts were built specifically for Dead Tide. The scenery library uses geometry from the original GLB and OBJ files. Static transforms are baked, palettes are adapted for the game's lighting, and recesses receive a subtle baked shadow. Each mesh uses a bottom-centered pivot and unit height. The renderer instances free-standing objects across a district. Door and window fittings and interior props are baked into their own building so they fall with it.

| Source | Models in the scenery library |
| --- | --- |
| [Nature Kit 2.1](https://opengameart.org/content/nature-kit) | Oaks, autumn oak, tall pine, bare tree, palm, bush, fern, water lily, grass, boulder, tent |
| [City Kit Suburban 2.0](https://opengameart.org/content/city-kit-suburban) | Houses C, K and U |
| [City Kit Commercial 2.1](https://opengameart.org/content/city-kit-commercial) | Skyscraper C, buildings C and K, parasol and awning |
| [City Kit Industrial 2.0](https://opengameart.org/content/city-kit-industrial) | Water tower, wind turbine, industrial building M, chimney, tank and container |
| [City Kit Roads 2.2](https://opengameart.org/content/city-kit-roads) | Utility pole, dumpster, traffic light, streetlamp and barrier |
| [Car Kit 3.1](https://opengameart.org/content/car-kit) | Sedan, van, ambulance, delivery truck and cone |
| [Watercraft Pack 2.0](https://opengameart.org/content/watercraft-pack) | Rowboat, cargo ship, sailboat, tugboat, ocean liner and buoy |
| [Pirate Kit 2.1](https://opengameart.org/content/pirate-kit) | Barrel and crate |
| [Graveyard Kit 5.0](https://opengameart.org/content/graveyard-kit) | Rocks, gravestone, stone cross, crypt, damaged bench and lamp |
| [Furniture Pack 1.0](https://opengameart.org/content/furniture-kit) | Potted plant, sofa, lounge chair, floor lamp, round table, radio, bed, bookcase, ceiling fan, chair, ceiling fixture, books, coffee machine, microwave, coat rack, upper cabinets, monitor and small plant |
| [Modular Buildings 2.1](https://kenney.nl/assets/modular-buildings) | Wood sash, curved wood and white transoms, tall window, air conditioning unit |
| [Building Kit 1.0](https://kenney.nl/assets/building-kit) | Metal plating, pipe, downspout, column |
| [Castle Kit 2.0](https://opengameart.org/content/castle-kit) | Long banner |

## Architectural references

Historic plans informed original layouts and trim. No scans or drawing files are embedded.

- [Tuller Hotel plan and ballroom, Historic American Buildings Survey, Library of Congress](https://tile.loc.gov/storage-services/master/pnp/habshaer/mi/mi0200/mi0247/data/mi0247data.pdf#page=26) inspired the Vesper's cloakroom, ballroom and adjoining service rooms.
- [Ferry Terminal Building, Park Practice Design, summer 1983](https://www.npshistory.com/newsletters/park_practice/design/summer-1983rev.pdf#page=11) informed Pier 13's ticket bays, baggage areas and exposed roof trusses.

- [Ambassador Hotel plan, 1921](https://commons.wikimedia.org/wiki/File:Ambassador_Hotel_floor_plan_1.jpg) informed the hotel circulation and gallery spaces.

The [Level Design Book](https://book.leveldesignbook.com/process/layout/flow/circulation) and [MWZ's official squad guide](https://www.callofduty.com/guides/zombies/call-of-duty-guide-modern-warfare-zombies-tactics) informed circulation, squad objectives and routes between landmarks. Dead Tide uses original playable layouts.

## Surface materials

[Poly Haven](https://polyhaven.com/license) distributes the following materials under CC0. The game uses the 1K color and OpenGL normal maps encoded as WebP or JPEG. Runtime tint and repeat scales adapt them to each location.

| Material | Creator | Surface key |
| --- | --- | --- |
| [Cobblestone Floor 05](https://polyhaven.com/a/cobblestone_floor_05) | Rob Tuytel | `cobble` |
| [Weathered Planks](https://polyhaven.com/a/weathered_planks) | Dimitrios Savva, photography, and Dario Barresi, processing | `planks` |
| [Concrete Floor Worn 02](https://polyhaven.com/a/concrete_floor_worn_02) | Dimitrios Savva | `warehouse` |
| [Floor Tiles 04](https://polyhaven.com/a/floor_tiles_04) | Rob Tuytel | `limestone` |
| [Castle Brick 07](https://polyhaven.com/a/castle_brick_07) | Rob Tuytel | `castle_brick_07` |
| [Mud Forest](https://polyhaven.com/a/mud_forest) | eye-candy.xyz | `mud_forest` |
| [River Small Rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel and Rico Cilliers | `river_small_rocks` |

## Environmental audio

Each source is released under CC0. The game uses brief mono excerpts, filtered and level-matched for the existing ambient mix. Each room decodes its own clips on demand. All assets ship with the game.

| District | Source | Artist | Recordings |
| --- | --- | --- | --- |
| Ashfield | [Park ambiences](https://opengameart.org/content/park-ambiences) | Thimras | Birds in an Adelaide park |
| Blackwater | [Park ambiences](https://opengameart.org/content/park-ambiences) | Thimras | River and wildlife by a low waterfall |
| Old Town | [Bell dings/chimes](https://opengameart.org/content/bell-dingschimes) | PWL | Two bell recordings, played at a lower pitch |
| Pier 13 | [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves) | jasinski, submitted by qubodup | Two recordings of waves at Alki Beach |
| The Vesper | [rain and thunders](https://opengameart.org/content/rain-and-thunders) | kindland | Excerpt of Dark Rainy Night |


## Infected voices

The creature calls in v19 use these [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) Freesound recordings. The edited vocal layers are embedded in both editions of the game. [mix_voices.py](mix_voices.py) lists the source IDs, trims, pitches, levels and filters. It takes a local directory of Freesound high-quality MP3 previews. You only need the originals to remix the voices.

- [Girl Crying](https://freesound.org/people/mvVoiceActing/sounds/218184/) by mvVoiceActing
- [Witch Death](https://freesound.org/people/mvVoiceActing/sounds/218193/) by mvVoiceActing
- [zombie roar](https://freesound.org/people/Thanra/sounds/245223/) by Thanra
- [zombie growl](https://freesound.org/people/adharca/sounds/323819/) by adharca
- [Zombies.wav](https://freesound.org/people/FunkyFilms/sounds/338059/) by FunkyFilms
- [rpg - zombie girl battle sounds.wav](https://freesound.org/people/mvVoiceActing/sounds/347349/) by mvVoiceActing
- [Creepy Breath NEW.wav](https://freesound.org/people/Tommi3426/sounds/427944/) by Tommi3426
- [Dragon Roar.wav](https://freesound.org/people/icyjim/sounds/435207/) by icyjim
- [Woman Crying.wav](https://freesound.org/people/purplereptar/sounds/449439/) by purplereptar
- [Gurgling.wav](https://freesound.org/people/Zeemilo/sounds/452377/) by Zeemilo
- [Monster roar](https://freesound.org/people/colorsCrimsonTears/sounds/537883/) by colorsCrimsonTears
- [Zombie Groan](https://freesound.org/people/ChuckChuckGoof/sounds/559558/) by ChuckChuckGoof
- [Zombie Monster growl and scream](https://freesound.org/people/NachtmahrTV/sounds/618115/) by NachtmahrTV
- [Monster Hiss](https://freesound.org/people/courtneyeck/sounds/673425/) by courtneyeck
- [Loud Witch Scream](https://freesound.org/people/kanaizo/sounds/724988/) by kanaizo
- [Growl](https://freesound.org/people/whirlproductions/sounds/752374/) by whirlproductions
- [Zombie Growl](https://freesound.org/people/finnskog/sounds/787943/) by finnskog
- [Sea Creature Roar](https://freesound.org/people/Bikkit99/sounds/837799/) by Bikkit99
- [Female Scream](https://freesound.org/people/IENBA/sounds/850699/) by IENBA

## Arena lighting

[Farm Field](https://polyhaven.com/a/farm_field) by Dimitrios Savva and Jarod Guest, [CC0 1.0](https://polyhaven.com/license). All six maps use a resized 512 × 256 HDR environment texture.
