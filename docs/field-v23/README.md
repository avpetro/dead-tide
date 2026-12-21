# Blackpine County in v2.3

Archived map. For the original game and benchmarks, see the [v2.8 source](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6).

These are in-game captures at 1152 × 648 in Chromium with High graphics, the WebGPU atmosphere pass and the HUD hidden. A local test harness placed the camera and vehicles. The views show the actual game renderer with no external retouching. Select an image for the full capture.

[Rendering notes and benchmark](../field-rendering.md) · [Source assets](../../assets/field/manifest.json)

| View | Detail |
| --- | --- |
| [![Hollis Farm courtyard](farm.jpg)](farm.jpg)<br>Hollis Farm courtyard | [![Pickup and silo](side.jpg)](side.jpg)<br>Pickup and silo |
| [![Millbrook stairway](city.jpg)](city.jpg)<br>Millbrook stairway | [![Skybridge and movable drums](town.jpg)](town.jpg)<br>Skybridge and movable drums |
| [![County from the air](flight.jpg)](flight.jpg)<br>County from the air | [![South gate from the pickup](truck.jpg)](truck.jpg)<br>South gate from the pickup |
| [![Weathered siding and trim](barn.jpg)](barn.jpg)<br>Weathered siding and trim | [![Farm workshop](tree.jpg)](tree.jpg)<br>Farm workshop |
| [![Meadow and fir trees](forest.jpg)](forest.jpg)<br>Meadow and fir trees | [![Corrugated steel and silo stairs](steps.jpg)](steps.jpg)<br>Corrugated steel and silo stairs |
| [![Reservoir and spillway](water.jpg)](water.jpg)<br>Reservoir and spillway | [![Ploughed field and bales](hay.jpg)](hay.jpg)<br>Ploughed field and bales |

## Visual review

The first captures exposed stale textures, opaque leaf cutouts and weak ground contact. The final pass restores the uploaded materials, uses the source foliage masks, adds near shrub detail, darkens covered floors and anchors wheels and drums. The mountain bases fade toward the tree line and the field rows taper into the soil.

The county still has visible limits. Vehicle bodies and distant trees have simplified silhouettes, tall facades reuse modular bays and atmospheric layers are visible in the aerial view. The reservoir reflects the sky but does not mirror individual structures. The material and lighting changes bring more detail to the existing game. They do not establish photorealism or guarantee that every possible object placement is free of clipping.
