# Blackpine County v2.6

Archived map. For the original game and benchmarks, see the [v2.8 source](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6).

[Vehicle credits](../field-credits.md#blackpine-vehicles) · [Controls and missions](https://github.com/avpetro/dead-tide/blob/6bf0a4a87fe639f64d42944a272b93f7d89a89b6/README.md#blackpine-county-last-train-and-highwater)

These Chromium captures use the in-game renderer. The camera positions, crowd lineup and burning pickup were staged for inspection. The game chooses infected positions and vehicle damage during an ordinary match.

## A stand at Millbrook

Enter any of the six row houses from the street. You can also climb to the first landing and enter upstairs. During automatic travel on the yellow stairs, tap **E** again to stop at that landing.

![The first landing and its doorway](v26-landing.jpg)

Each refuge has an upstairs supply case and a window post overlooking the opposite approach from the one downstairs. Press **E** at a post to take control. Move to leave it. Keep an eye on the landing behind you.

![A second-floor refuge in Millbrook](v26-room.jpg)

![View from an occupied upstairs window](v26-post.jpg)

The roof walkways connect the whole block. Infected can reach both the upstairs rooms and the roofs.

![A roof crossing between the refuges](v26-walk.jpg)

![A group of infected in front of the skybridges](v26-horde.jpg)

## Back on the road

Green crosses on the full map show stocked roadside stations. Smaller cases also appear on the minimap. Press **E** to refill ammo, recover health and add four supplies for the squad.

![A stocked roadside station](v26-station.jpg)

![The pickup parked at Hollis Farm](v26-truck.jpg)

The body indicator tracks vehicle damage. Smoke begins at 55%. At 25% the vehicle catches fire and keeps losing health. **B** repairs the vehicle for two supplies. Once the vehicle explodes, use **B** near a claimed radio to recover it.

![A burning pickup at the barn](v26-burn.jpg)

## Pine Ridge

![The forest road](v26-forest.jpg)

![Looking out over the river from Pine Ridge](v26-view.jpg)

## Test results

The [squad benchmark](https://github.com/avpetro/dead-tide/blob/6bf0a4a87fe639f64d42944a272b93f7d89a89b6/tools/field/bench-squad.mjs) uses four bots, one stationary player and a reserve of 5,000 infected. The squad is shielded for the test. It includes a single client's packet every other tick. The table shows time per simulation tick over 300 ticks after 31 warmup ticks. The county simulation runs at 20 Hz with 50 ms available per tick. The bots built four sentries in both county runs.

| Map | Peak infected | Mean | 95th percentile |
| --- | ---: | ---: | ---: |
| Blackpine County | 500 | 3.5 ms | 7.6 ms |
| Blackpine County | 1,000 | 4.2 ms | 5.9 ms |
| Last Train | 500 | 1.0 ms | 1.5 ms |
| Last Train | 1,000 | 1.7 ms | 2.3 ms |
| Highwater | 500 | 0.9 ms | 1.3 ms |
| Highwater | 1,000 | 1.8 ms | 2.5 ms |

The [separate Chromium graphics test](https://github.com/avpetro/dead-tide/blob/6bf0a4a87fe639f64d42944a272b93f7d89a89b6/tools/field/bench.mjs) used SwiftShader software rendering, CPU fog, the lowest preset, 636 × 358 pixels, 25 active infected and four bots at Lantern Row. Across 40 frames, mean frame time was 373.21 ms and the 95th percentile was 454.3 ms. The [previous recorded run](../field-v25/#performance-checks) averaged 344.31 ms. Both are well over the 16.7 ms target. A hardware-accelerated Mac still needs to be measured directly.

To repeat the checks after building the game, install the dependencies in `tools/field` and serve the local hosted build on port 8787. Run the following commands from the repository root.

```sh
node tools/field/bench-squad.mjs
CHROME=/path/to/chrome LOCATION=market QUALITY=0 SOFTWARE=1 node tools/field/bench.mjs
```
