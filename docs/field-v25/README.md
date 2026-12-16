# Blackpine field guide · v2.5 alpha

[Explore Blackpine](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/?county=1) · [Last Train](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/?county=1&field=rail) · [Highwater](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/?county=1&field=spans)

![County street plan, switch locations, platform and rooftop circuit](blueprint.svg)

## Three ways to play

**Blackpine County** covers 640 × 640 m, down from 960 × 960 m. Lantern Row is the default starting point. Follow the streetlights to restore service, gather supplies for shelters and respond to distress calls. Drive the loop through Millbrook and Ironworks, cross the river at Ferry Market or take off from Kestrel. Press **M** to plot a route. Infected enter from nearby streets and approaches, including when the squad splits up.

**Last Train** confines the action to the Ironworks rail yard. Split up to throw both switches in either order. Regroup on the platform, press **E** and keep someone in the marked zone for a total of 25 seconds. Everyone gets 30 seconds to board. The train leaves early if all human players board. If the whole squad misses it, use the signal again.

**Highwater** takes place in Millbrook. Take the exterior stairs to the roofs, eight metres above the street. Use **E** by each of three families. Cross the suspended walks back to the southwest corner, start the rescue beacon and hold the roof for 25 seconds. Infected can use the same stairs.

The missions are separate map selections with their own bounds, objectives and endings. Both use districts of the county. Their routes were designed from the train and connected-neighborhood concepts. Each run starts fresh. Leaving solo ends the run, and a public session ends when the last human leaves. Old county save slots are ignored. Preferences and arena records remain available.

## Playing with bots

Squadmates hunt, patrol and guard objectives. They can board reachable windows, build field walls, repair arena barricades and deploy sentries. Field defenses last up to 55 seconds and use each bot's own allowance. A bot checks the distance and time remaining before leaving its post for a rescue. Players still activate objectives and decide when to leave.

## In-game views

| Ironworks platform | Millbrook stairs |
| --- | --- |
| ![Evacuation train](v25-boarding.jpg) | ![Approach from the street](v25-lane.jpg) |
| **Suspended walk** | **Highwater from the intersection** |
| ![Deck and railing](v25-crossing.jpg) | ![Multiple spans](v25-high.jpg) |
| **Kestrel Airfield** | **Lantern Row** |
| ![Hangar and tower](v25-kestrel.jpg) | ![Rescue point](v25-row.jpg) |

The original district layout combines the Amazon Lumberyard Bistro, AWS RoboMaker environments, scanned scenery and five models from Kenney’s Train Kit. See [credits](../../CREDITS.md) and the [field asset manifest](../../assets/field/manifest.json) for authors, source links, licenses and changes.

## Performance checks

Run `npm run build` and then `node tools/field/bench-squad.mjs` from the project root. The test keeps one stationary survivor and four bots alive, with 5,000 total infected. It warms up for 31 ticks and samples 300 ticks including one client's packet every other tick. Bots make their own building decisions, so the number of active sentries varies. The simulation runs at 20 Hz. Rendering, network latency and other clients are excluded.

| Map | 500 active, mean / p95 | 1,000 active, mean / p95 |
| --- | --- | --- |
| Blackpine County | 3.0 / 6.5 ms | 3.7 / 6.2 ms |
| Last Train | 1.1 / 1.7 ms | 1.4 / 1.9 ms |
| Highwater | 1.0 / 1.7 ms | 2.0 / 2.9 ms |

A separate Chromium run at Lantern Row with SwiftShader software rendering, CPU fog, the lowest preset, 636 × 358 pixels, four bots and 25 active infected measured 344.31 ms per frame on average and 407.9 ms at p95 across 40 frames. That misses the 16.7 ms target for 60 FPS by a large margin. This environment cannot establish the frame rate on a Mac with hardware acceleration.

To repeat the graphics test, install the dependencies in `tools/field`, run the local Worker on port 8787 and use `CHROME=/path/to/chrome LOCATION=market QUALITY=0 node tools/field/bench.mjs`. Set `SOFTWARE=1` to reproduce the software path.
