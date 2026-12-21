# Dead Tide v2.8 · Field views

Archived map. For the original game and benchmarks, see the [v2.8 source](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6).

[Compare six viewpoints in the browser](index.html) · [Credits](../field-credits.md) · [Asset manifest](../../assets/field/manifest.json)

Drag the divider across a scene or choose an individual version. These are game captures in Chromium at 1200 × 675 using High graphics. The camera positions and angles were set in a local test harness. Daylight and the mission state can vary between builds. The night views use the game's own time cycle.

| View | v2.7 | v2.8 |
| --- | --- | --- |
| Blackpine County · ferry landing | ![Original dock](water-before.jpg) | ![The boathouse reflected across the river](water-after.jpg) |
| Blackpine County · Pine Ridge | ![Original lookout](view-before.jpg) | ![The mountain relief across the valley](view-after.jpg) |
| Blackpine County · forest road | ![Earlier trees](woods-before.jpg) | ![Fir and understory along the road](woods-after.jpg) |
| Last Train · Ironworks | ![Earlier train platform](station-before.jpg) | ![Detailed carriages, platform furniture and steel trusses](station-after.jpg) |
| Highwater · skybridge | ![Original roof crossing](links-before.jpg) | ![Suspension cables, deck boards and signal lights](links-after.jpg) |
| Highwater · Millbrook | ![Earlier Millbrook street](brick-before.jpg) | ![Brickwork, sidewalks and access stairs](brick-after.jpg) |

![Millbrook skybridge at night](nightspan.jpg)

## How the scenery works

- The skyline uses a rescaled height field from 16 North Cascades elevation tiles. A separate slope and ambient occlusion texture keeps the small gullies visible as the sun moves. The basin is recessed beneath the entire playable map to keep it clear of the ground.
- A scanned trunk and eight layers of branch cutouts replace the close fir canopy. A distant stand uses an atlas rendered from the same tree. New shrubs, wildflowers and fallen timber follow the forest edge, riverbanks and farm margins.
- High and Ultra refresh a reflection camera near visible water at up to roughly 10 and 18 updates per game second. Waves and boat wakes animate between updates. Performance and Adaptive use a sky reflection and skip that camera. An HDR environment and moving sunlight illuminate the surfaces.
- The street and rooftop lighting masks are baked at scene creation. The sunset controls their intensity. The bridge bulbs and station pendants share the same two-channel texture across the county.
- Three.js draws the scene through WebGL2. The volume lighting path uses WebGPU compute when available and falls back to the CPU. The new geometry is local, and each streamed texture has a versioned URL. The separate comparison page adds no requests to the game.

## Rebuilding scenery from source

The game builds from the checked-in assets. Only repeat the offline steps to regenerate the processed scans or terrain. Use Node.js, Python with NumPy, Pillow and SciPy, and a writable cache directory. The full-resolution fir source alone spans several hundred megabytes.

```sh
npm ci --prefix tools/field
node tools/field/compile.mjs .cache/scans
python3 tools/field/fir.py .cache/fir
node tools/field/stem.mjs .cache/fir
python3 tools/field/cascades.py .cache/terrain
npm run build
```

## Rendering cost

The moving-camera benchmark runs through Lantern Row with four bots and 25 active infected. It records 40 frames after warmup at 636 × 358 on Performance. Chromium uses the SwiftShader software rasterizer and a pixel readback to include graphics work in every frame. These are individual runs. The v2.7 numbers are from the [previous release](../field-v27/).

| Build | Mean frame | 95th percentile | Mean simulation |
| --- | ---: | ---: | ---: |
| v2.7 | 334.47 ms | 396.9 ms | 0.97 ms |
| v2.8 before lower-detail skyline and finer culling | 353.00 ms | 439.7 ms | 1.48 ms |
| v2.8 | 347.80 ms | 428.4 ms | 0.74 ms |

The Performance preset uses 18,432 triangles for the complete skyline, down from 73,728 on High. Both use the same slope map. Static objects are grouped in smaller cells so offscreen props can be skipped independently. The final run averaged about 4% more time per frame than v2.7. The scene remains expensive on software rendering. The 16.7 ms target for 60 FPS has yet to be verified on a hardware GPU.

To repeat the software check, serve `hosted` locally on port 8803 and run the following from the repository root.

```sh
CHROME=/usr/bin/chromium PORT=8803 LOCATION=market SOFTWARE=1 QUALITY=0 node tools/field/bench.mjs
```
