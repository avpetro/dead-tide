# Dead Tide v2.4 · Last Light

Archived map. For the original game and benchmarks, see the [v2.8 source](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6).

[Art and permissions](../field-credits.md#lantern-row-and-county-interiors)

Start at **Lantern Row**. The market is the default for solo and public expeditions. The five shelter starts remain in the solo menu. The county is now 960 × 960 m, down from 2 × 2 km. Players, vehicles, roofs and stairs retain their original scale.

![The market at the start of the expedition](drop.jpg)

## Split up or stay together

Use **E** at the amber power station and the red clinic, in either order. Electricity brightens the shopfronts. The medical kits restore the squad's health. Press **M** to track the mission again after setting a custom waypoint.

| Tram power | Clinic |
| --- | --- |
| ![Tram power station](power.jpg) | ![Clinic](clinic.jpg) |

The infected arrive from multiple streets near the team. A squad in the fields draws nearby groups from several directions. Splitting up shares the active population budget across the separated groups.

![Infected converging at the market](rush.jpg)

## Regroup under the arch

Follow the lanterns to the green rescue sign in Linden Square. Call for help and keep a human teammate on foot within 14 m for 30 seconds. Leaving the circle pauses the timer. The team earns 16 supplies and recovers health and ammunition. June joins if there is a free seat.

| Café passage | Linden Square |
| --- | --- |
| ![Market archway](arcade.jpg) | ![The rescue station beside the tree](square.jpg) |
| ![The timed hold after dark](siege.jpg) | ![The exit through the south gate](gate.jpg) |

The rescue bus is parked beyond the south gate on the road to Hollis Farm. Take the free shelter, then spend your supplies on the remaining four radios or fortify a smaller foothold.

![Lantern Row after dark](night.jpg)

These are in-engine Chromium captures. The review harness set the camera, clock and mission phase to make the views repeatable. The street ambush used the running simulation. The gallery shows the market section of the alpha.

## Build notes

The [district converter](../../tools/lantern/) uses a licensed street exterior plus 19 reusable models from four AWS environments. The hospital furniture, bookcases, packing equipment and home furnishings also appear in other parts of the county. The legacy solo save remains in its original browser slot. Continuing a v1 save keeps the existing team, supplies, kills, claimed shelters, upgrades and vehicle condition. Players regroup at shelters and vehicles return to the new home positions.

After building, run the moving-camera benchmark against a local server with `CHROME=/path/to/chrome PORT=8787 LOCATION=market node tools/field/bench.mjs`. Set `SOFTWARE=1` to exercise Chromium's software renderer in a headless environment. The test measures 40 warmed frames with four bots, 25 infected and a readback to include drawing time.
