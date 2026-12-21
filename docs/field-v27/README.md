# Lifeline · Dead Tide v2.7

Archived map. For the original game and benchmarks, see the [v2.8 source](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6).

[Art credits](../field-credits.md) · [Source files and checksums](../../assets/field/manifest.json)

![Relief supplies at the foot of the Millbrook skybridge](clinic27.jpg)

## Where to start

Press **M** and select **Lifeline** or a blue diamond. Press **E** beside the marked item, then follow the updated marker. The squad shares cargo, so a teammate can finish your delivery. Split up for faster progress or stay together to defend a position. If someone leaves, the rest of the team keeps the cargo.

| District | Job | Reward for this match |
| --- | --- | --- |
| Millbrook | Take the trauma kit to the upstairs ward. Turn through the door at the first landing. | Heal standing teammates and increase medkit healing from 42 to 70. |
| Hollis Farm | Deliver fuel to the pump and hold it for 16 seconds. | Vehicle repairs cost one supply. |
| Pine Ridge | Carry the radio up the lookout tower. | Reset support kits and reduce their cooldown to 30 seconds. |
| Kestrel Airfield | Recover tools for the generator and guard it for 18 seconds. | Repair and refuel vehicles that survived. |
| Ferry Market | After all four jobs, collect the manifest, call the ferry from the pier and stay for 30 seconds. | Repair claimed shelters and gain 20 supplies. |

Each district pays six supplies. Timers pause if nobody is standing on foot within 12 m on the objective floor. The ferry completes the route and leaves the county open to explore. Exiting ends the session. The county layout stays fixed.

![Blackpine County navigation and Lifeline selector](navigation.jpg)

## Changes in the field

The 32 restock stations and 48 smaller caches have assigned locations. Check the relief wagons, freight containers, market stalls, workshops and upper floors. Stock disappears when collected. The station stays in place until its inventory refills.

![Farm workshop beside the fields](fields.jpg)
![The ground power generator at Kestrel](gen.jpg)

The road surface and paint now share the terrain mesh. The same elevation samples guide movement and scenery. Pine roots, rock outcrops, riverbank stones and flowers follow the land around the travel lanes.

![Road through Millbrook](road.jpg)
![Valley below the ridge](cliff.jpg)
![Pine Ridge supply camp](kit.jpg)

Infected ease around corners and step in proportion to the distance they travel. Nearby infected retain their animated pose when they fall. A normal hit flashes amber and a finish flashes red. On Survival difficulty, runners take two ordinary hits, most walkers take three, and the toughest walkers take four.

![Infected approaching on the Millbrook road](horde.jpg)
![The rescue launch at the end of the route](launch.jpg)

These are Chromium captures of the game renderer. Camera positions, the crowd arrangement and the ferry countdown were staged for inspection. The screenshots do not measure play speed.

## Performance checks

The county runs its simulation at 20 Hz, with 50 ms available for each update. The local Node benchmark keeps one survivor and four bots alive in Lantern Row. It includes bot decisions and a 10 Hz network feed for one client. It measures 300 ticks after warmup, with a finite pool of 5,000 infected. The active count is the measured peak. Bots build and operate their own sentries.

| Map | Active peak | Sentries at end | Mean per tick | 95th percentile |
| --- | ---: | ---: | ---: | ---: |
| Blackpine County | 500 | 4 | 3.7 ms | 7.0 ms |
| Blackpine County | 1,000 | 3 | 8.9 ms | 13.4 ms |
| Last Train | 500 | 1 | 3.2 ms | 5.6 ms |
| Last Train | 1,000 | 1 | 2.6 ms | 4.2 ms |
| Highwater | 500 | 3 | 1.3 ms | 2.1 ms |
| Highwater | 1,000 | 4 | 4.2 ms | 5.2 ms |

Run `npm run build` and `node tools/field/bench-squad.mjs` to repeat this check. These numbers exclude browser rendering and internet transit. Cloudflare CPU times may differ.

### Browser cost

The browser check follows a moving camera in Lantern Row with four bots and 25 active infected. It measures 40 frames after warmup in headless Chromium using SwiftShader at 636 × 358 on the low preset. A pixel read after each frame waits for the rendering work to finish. Use `CHROME=/usr/bin/chromium PORT=8803 LOCATION=market SOFTWARE=1 QUALITY=0 node tools/field/bench.mjs` with the hosted build served locally on port 8803.

| Build | Mean frame | 95th percentile | Mean simulation |
| --- | ---: | ---: | ---: |
| v2.6 | 335.86 ms | 400.3 ms | 1.70 ms |
| v2.7 | 334.47 ms | 396.9 ms | 0.97 ms |

Software rendering remains slow. The small difference in mean frame time is within ordinary run-to-run variation. Hardware-accelerated browser performance, including the 60 FPS target on a Mac, remains unverified. The renderer uses WebGL 2 and can use WebGPU for the atmosphere lookup. The CPU fallback was also exercised.
