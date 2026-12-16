# Dead Tide v2.8

A first-person survival game for up to five players. Explore Blackpine County, defend Blackpine Station, survive five districts, or hunt a boss.

[Play online](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/) · [Check the server version](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/health)

## Blackpine County, Last Train and Highwater

**Alpha · Under construction**. Select **Solo + bots** or **Play co-op** to see all nine maps. The Blackpine County shortcut opens the same map picker. Use the regular settings, support kits, locker and pause screen.

**New in v2.8** · [Compare the three maps](docs/field-v28/). Look across the water from the launch, take the Millbrook skybridges at dusk, or meet the evacuation train under the Ironworks canopy. The scenery uses North Cascades elevation data, fir branches baked from a full Poly Haven tree and scanned street and station furnishings. **High** and **Ultra** add local water reflections. **Performance** and **Adaptive** keep the moving water, sky reflections and boat wake without rendering the scene twice. The routes, playable terrain and missions are unchanged.

**Introduced in v2.7** · [Lifeline and the field gallery](docs/field-v27/). Press **M** to track a blue diamond, then **E** at the marked equipment. Run fuel to the farm pump, stock the upstairs ward, repair the airfield generator and restore the lookout radio in any order. Finish all four to call the last ferry. The squad shares deliveries and rewards. Hold your ground on foot within 12 m when a timer appears. You can keep playing after the evacuation. Nothing carries into a new match.

Ordinary hits now stagger infected. On normal difficulty runners take two hits, most walkers three and tougher walkers four. Watch for an amber hit marker and a red finish. Roads follow the terrain, and the relief sites, equipment cases and ranger camps use new [Poly Haven assets](CREDITS.md).

**Introduced in v2.6** · [See the county in game](docs/field-v26/). Millbrook has six two-storey refuges, each with two usable window posts. Enter at street level or turn into the upstairs doorway at the first landing. Use **E** at a post, then move or press **E** to leave it. The infected can follow you inside. Nine smaller houses elsewhere in the county also have accessible interiors.

Supply cases refill ammo, restore up to 20 health and give four supplies. The 32 marked supply stations restock every minute. The other 48 caches take three minutes. Use **M** to find a station.

Infected can wreck a vehicle. Smoke starts at 55% body health and fire at 25%. Repair with **B** for two supplies or get out before it explodes. At a claimed radio, **B** recovers wrecks and recalls parked vehicles. Five [vehicle models](CREDITS.md#blackpine-vehicles) now use optimized meshes from Scenario.

**Introduced in v2.5** · [Field plans and in-game views](docs/field-v25/). The rebuilt county covers 640 × 640 m. Two standalone missions use smaller playable areas of the same world. [Last Train](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/?county=1&field=rail) requires two switches, a 25-second platform defense and boarding the evacuation train. In [Highwater](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/?county=1&field=spans), reach three families across six connected rooftops and guard the rooftop beacon for 25 seconds. Press **E** at each objective. Infected can follow you up the stairs.

The street reuses the Amazon Lumberyard Bistro exterior. The county interiors now include furniture from four AWS RoboMaker environments. See [asset permissions](CREDITS.md#lantern-row-and-county-interiors) and [the offline converter](tools/lantern/).

Version 2.3 added [scanned scenery and HDR lighting](docs/field-rendering.md). [View 12 in-game screenshots](docs/field-v23/). In **Settings → Graphics**, High and Ultra show the full material detail. Performance keeps the scans with simpler lighting. Adaptive uses the lighter materials on software renderers. Turn on the FPS display to check the frame time and resolution. A 60 FPS frame takes about 16.7 ms.

**County view distance** controls the range at ground level. Automatic follows the graphics preset. Choose a shorter distance to reduce the number of objects drawn on slower devices. Haze blends the horizon into the mountains, visibility increases at altitude and storms shorten the view.

Look for yellow stripes at the bottom of exterior stairs. Walk up with the movement keys and turn at each flat landing. Press **E** near either end to ride the full route automatically. At a Skybridge, press **E** again before the first landing to stop beside the upstairs entrance.

[Enter Blackpine County](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/?county=1) and choose your starting location. Lantern Row is the default. All three field maps are session-only. Leaving a solo run ends it. Public rooms close when the last human leaves. Settings and arena records remain separate. The client ignores retired local county slots.

Look for the shelter radio on a red tool chest beneath a lamp. Press **E** to claim a shelter, then return with supplies to add a sentry and fortify it. The farm is free. Each other shelter costs four supplies. A green crate gives four. Take all five and keep them standing as the herds move between them. Nights make the infected faster and storms cut visibility. Look for distress calls on the map to rescue survivors.

| Location | Things to try |
|---|---|
| Lantern Row | Split up to collect the kits and restore power. Regroup at the arch and follow the lanterns to Linden Square. |
| Hollis Farm | Claim the courtyard, climb the silo and drive the yellow pickup through the south gate. A tractor and a harvester are nearby. |
| Millbrook | Hold the upstairs windows or follow the yellow stairs to the rooftops. Six skybridges form a loop around the neighborhood. |
| Kestrel Airfield | Walk east from the radio to the plane on the runway. Find a helicopter, a heavy truck, a hangar and a climbable control tower. |
| Pine Ridge Lookout | Climb the fire tower for a view across the river. Ride the quad back down the ridge. |
| Ferry Market | Search the bunkhouse and board the launch at the dock east of the radio. Return to shore to disembark. |

| Default input | County action |
|---|---|
| Mouse, WASD or arrows | Look and move. In a vehicle, steer with left and right. |
| E | Use the closest prompt, board, disembark, collect supplies or follow the stairs |
| M | Open the map, select a location, mark terrain or track a distress call |
| Y at a claimed radio | Switch between healing nearby allies, servicing vehicles and extending sentry range |
| K at a claimed radio | Recruit an ally for four supplies if a seat is free |
| H | Heal with one supply |
| B | Repair and refuel for two supplies, or recall parked vehicles to their starting points from a claimed radio |
| W, Space, C | Accelerate to take off in a plane, climb and descend. The helicopter can lift from rest. Land before getting out. |
| Left click, right click, R | Fire, aim and reload. Empty magazines reload automatically. Aircraft have a cooldown-based arcade air burst. |
| T | Activate your support kit. The kit recharges after 45 seconds. |
| Esc | Pause, change settings or leave. Public games continue while menus are open. |

County controls follow the key bindings in the main menu. **Total infected** sets the county population. **Swarm density** limits active individuals across the session to 25–1,500. Distant groups travel as counts. The minimap shows nearby movement and the large map shows herd positions. Solo supports up to four bots. Public hosts can add three and keep a seat free for a friend.

## Arena modes

Choose **Solo + bots**, pick a map, then set **Bot teammates** below the map cards. Choose **Off** to play alone. You can bring three bots to Blackpine Station or four to any other district.

Bots patrol, hunt, repair defenses, board reachable windows and attempt rescues. Arena bots spend their own points on sentries. County bots carry field supplies and leave shared shelter stock for players. Nearby teammates can ride with you. Distant teammates travel on foot.

Public hosts can add bots on the map screen before opening a lobby. Bots take squad slots and leave at least one open for a friend. Four-player lobbies allow two bots and five-player lobbies allow three. Only human players need to vote to skip a break or request early pickup.

Quills can appear from wave two. Their violet spines glow for 1.15 seconds before they shoot at your last position. Sidestep, take cover or interrupt the charge. Find the Quill in the infected guide.

## Blackpine Station

Choose **Solo + bots → Blackpine Station**, set the three wave sliders and choose **Start solo**. To defend with friends, choose **Play co-op → Open public lobby → Blackpine Station → Open public lobby**. One to four survivors start with $2,000 each and 30 seconds to prepare. Hold **M** to check drawbridges, stairways, the roof hatch and defense sites.

![Blackpine Station and its forest approaches](assets/menu/fortress.jpg)

Choose **Protect the generator** under **Mode** before starting solo or creating a lobby. The switch starts on and remembers your choice on this device. With protection on, the run ends when the generator breaks or the whole squad dies without a recovery available. Switch it off to play until the last survivor falls. Zombies still chase players and attack defenses. The generator needs no repairs and its alarm stays silent. The host sets the rule for the whole squad, including rematches. The two modes keep separate records.

The foghorn starts 2.4 seconds before each wave and winds down over the opening seconds. Skipping the countdown plays the same full 9.8-second warning. Generator damage sounds a separate building evacuation horn. It repeats only on further damage after five seconds. Use **E** beside it to restore up to 18% for $100.

Enemies approach from 24 directions. With protection on, some head for the generator, others climb after your equipment, and the rest pursue players. Nearby survivors can draw attackers away. Losing rooftop equipment, a drawbridge or the perimeter never ends a run.

| Location | Interaction |
| --- | --- |
| Radio desk | Press **B** to follow the green marker to the radio on the south side of the main stairs on 1F. From the roof the marker guides you via the hatch and stairs. Press **E** beside it to order gear or call the free squad crate once per wave. Press **E**, **B** or **Esc** to sign off. During solo preparation, time resumes when you close the menu. |
| Four drawbridges | Clear the deck, stand beside a handwheel and hold **E** for 2.5 seconds. The $150 charge applies when the bridge closes. Release early to cancel. Each bridge blocks its entire doorway until infected pull it down. |
| Bridge repairs | Hold **E** for 1.5 seconds at a damaged bridge. Pay $15 per damaged quarter. During sustained attacks, one $15 patch restores up to 25%. Normal repairs resume after four seconds without a hit. Press **K** to reinforce a raised bridge, even when damaged. |
| East roof, **D** | Listen for the helicopter. It takes 12 seconds to fly in and lower its cargo. Place multiple orders before touchdown to share the flight. A new request during the five-second departure waits for the helicopter to clear the roof. Press **E** to collect your order and any team crate together. Teammates collect their own purchases at the same spot. |
| Emergency ammo | Either the ground-floor stores or the upstairs case gives one free reserve magazine per slot. Both cases share a limit of one use per survivor per wave. Order a full refill at the radio. |
| Upstairs gallery | Face the stairwell and press **Space** at a railing to vault down to 1F. Walk into a ladder to climb. Use **Space** at the northeast hatch to descend. |
| Twelve windows | Press **K** to cover an opening with four boards for $100 or one kit. Replace damaged planks for $15 each or brace an intact window for $250. Braces double durability until the last board falls. |
| Rooftop helipad | Press **E** at the central **H** to launch a drone for $4,500. Choose **1** for the high-damage Strike drone or **2** for the Patrol drone. Patrol deals half damage and slows up to six infected per hit. Mix or match two patrols for the whole squad. They circle the tree line in opposite directions every wave for the rest of the run. |
| Eight rooftop circles | Press **E**, then click a choice or press **1** for a sentry ($1,450), **2** for a minigun ($425), or **3** for a Comet ($675). Use **P** to mount or leave a manual post. The mounted display shows condition and warns when the post takes damage. Automatic sentries have unlimited ammo. Manual posts refill between waves. |
| Sixteen field circles | Press **E** and click or choose **1** for barbed wire ($125) or **2** for a fence ($225). Anyone can pay for repairs. The builder can remove a defense without a refund. |

Hits leave a brief blood splash on the side that took the hit. The edges pulse when your health falls below 35. Reduced motion disables the pulse.

### Earning cash

Going down puts 75% of the cash you were holding at risk, rounded to the nearest dollar. Revive before the wave ends to recover it. An automatic respawn forfeits it. You keep later squad earnings and the full wave bonus. A disconnect alone costs nothing.

Blackpine starts each survivor with enough for a $1,450 sentry and a $550 first weapon upgrade. A wave clear pays everyone $550 on wave one, then $50 more each wave up to $1,000. District survivors start with $750 and earn $350 at each resupply in addition to any hold reward. Boss Hunt starts with $1,800.

| Kill | Finishing player | Each other teammate |
| --- | --- | --- |
| Regular infected | $30 or $45 for a headshot | $10 |
| Blister, Wretch, Skitter, Reel or either Canker | $80 or $100 for a headshot | $20 |
| Boss | $750 | $350 |

Teammates earn their share immediately, even when a sentry or drone finishes the kill. Those shares pay up to $1,000 per player each wave. Boss rewards, personal kills and the extra $15 for assisting within eight seconds are separate and uncapped. The end-of-wave message recaps the shares already paid.

### Radio orders

The supply radio plays a police dispatch squawk when you open the menu and a short sign-off when you close it. The manifest lists your queued items and the helicopter ETA. Armor, speed, new gear, attachments, paid kits, support and weapon upgrades arrive at the roof. The new level or part applies to the weapon you selected when you ordered, even if you switch slots before pickup. You can still equip owned equipment, switch field kits and recall a teammate immediately.

A free squad crate supplies all standing teammates with ammo, a medkit and a board kit. The collector also receives the rotating weapon or a Comet charge if they own it. When a free crate or pickup has already filled your inventory, the game refunds redundant purchases at collection.

### Perimeter upgrades

Use **E** at a field circle or **K** at a handwheel. Each purchase restores full durability. The table shows the price of each step and how long a full defense holds against a group of ordinary infected. Brutes and bosses can break through faster. Wire slows grounded infected by 80%, 83%, 86%, 88% or 90% across tiers I–V. The effect lingers for 2, 2.5, 3, 3.5 or 4 seconds after contact. A pack cannot push snared runners through at full speed. Each crossing costs one durability point and deals no damage.

| Tier | Drawbridge | Fence | Wire |
| --- | --- | --- | --- |
| I | $150 · 20 seconds | $225 · 16 seconds | $125 · 45 crossings |
| II | $600 · 40 seconds | $425 · 32 seconds | $250 · 100 crossings |
| III | $1,200 · 75 seconds | $850 · 60 seconds | $500 · 180 crossings |
| IV | $2,300 · 125 seconds | $1,650 · 100 seconds | $1,000 · 300 crossings |
| V | $4,000 · 180 seconds | $3,000 · 150 seconds | $1,900 · 500 crossings |

Each wave clear restores a quarter of maximum durability to surviving perimeter defenses for free. Listen for heavier cracks when a drawbridge falls to 45% or below. If it falls, raise it for $150 at its previous tier. Rebuilding the same destroyed fence or wire at the same site also keeps its tier for the base price. Switching types or deliberately dismantling a defense forfeits its upgrades. At the end of a wave the final two stragglers can vault a fence after three seconds.

Rooftop sentries keep firing until destroyed or dismantled. Press **E** at any rooftop post to upgrade its durability and damage through three tiers. Manual posts also gain capacity. The separate $510 portable sentry has unlimited ammo for its 20-second deployment (30 seconds with Engineer), ending at wave clear. The menu highlights the first affordable build or repair. Use **Enter** to choose it. Only the builder can dismantle an active defense until they leave the match. Order personal upgrades at the radio.

### The moat and late waves

The four lit approaches lead across an eight-meter moat. Survivors wade across. Infected can enter anywhere, swim through the deep channel at 76% of their normal pursuit speed, then stand up on the opposite bank. Watch for wakes and listen for splashes on either side of you. Aim at the head and shoulders above the water. The four wooden crossings are still faster. Place equipment on dry ground. Raised drawbridges block boss shockwaves, but swimmers can still reach the upper windows. The tactical map shows each bridge, the helipad and both patrols. Press **B** for directions to the supply radio.

The map also tracks an optional mystery, **The Fifth Voice**. Search the woods for three ranger tapes. Look for blue lights and listen for the playback deck. The squad earns $450 each for completing the set once per run.

The skull counter previews the next wave during resupply, then shows how many infected remain. New games use [swarms](#set-the-horde-size). Switch on **Classic** in the map picker for the original squad scaling and pacing. The following table shows Classic counts at 1×. District queues in Classic start at 34 solo. Boss Hunt keeps its shorter escort waves.

| Blackpine wave | Solo | Two | Three | Four |
| --- | --- | --- | --- | --- |
| 1 | 38 | 59 | 80 | 101 |
| 3 | 82 | 128 | 173 | 218 |
| 8 | 266 | 413 | 559 | 705 |
| 24 | 842 | 1,306 | 1,769 | 2,232 |
| 52 | 1,178 | 1,826 | 2,474 | 3,122 |

The queue keeps growing after wave 52. Enemy health keeps rising. Late Classic waves allow up to 48, 54, 60 or 64 simultaneous infected with one, two, three or four standing players. Reinforcements wait for an open slot. The director reduces pressure when the team is in trouble.

Run `node test/profile-station.mjs --fortified` after a build to time wave 24 with four simulated players and a fully equipped perimeter. Run `node test/profile-station.mjs --endurance` for wave 52 with alternating tier V wire and fences. Add `--impossible` for the highest difficulty. It simulates kills to keep enemies coming and protects the generator and players for the test. This measures simulation and shared packet assembly. Measure frame rate separately on the device running the game.

## Hits, kills and melee

Use **X** or **mouse button 4** for a quick close-range strike. It interrupts a reload, costs no ammo and has a short recovery. A white mark confirms a hit. A red or gold burst, a skull and a cash payout confirm a kill. Fast kills share a running total. A sentry award appears separately from the hit marker. Adjust **Hit and kill sounds** in Settings.

## Hear the Wretch

Open **Infected → Wretch** and select **Sobs** or **Shriek**. She walks a circuit of the district, including routes from the tunnels, until someone damages or startles her. She can hear a sprint or vault within 7 m, a walking survivor within 4.8 m and a crouched one within 2.4 m. Solid walls and separate floors block a proximity trigger.

At Blackpine Station, a solo wave-one Wretch starts with 333 HP and gives a 0.89-second warning before rushing at 8.86 m/s. By wave five she has 1,003 HP, gives a 0.57-second warning and runs at 11.7 m/s. Other districts keep their normal 595 HP solo opener. Each additional survivor adds 26% of base health. Everyone hears the same wake event wherever they are on the map and sees the survivor’s name. She ignores lures, the evacuation bell and other players. She stays on a downed target and resumes pursuit after a revive. If the player disconnects, she haunts their last position. A lethal first hit produces a final gasp without a chase.

In **Infected**, select a special infected to compare their roaming and attack cues. The game has 29 edited calls from 19 [CC0 recordings](CREDITS.md#infected-voices). The marked survivor gets a clear warning even at the end of a long street. A shared stereo reverb changes with the environment.

The [voice scheduler](src/tide/chorus.js) spaces local calls according to nearby activity. The [Wretch calls](src/tide/wretch-voices.js) and [horde calls](src/tide/horde-voices.js) are embedded in both builds. Other sounds dip briefly for the shriek. Master volume and mute still apply.

## Set the horde size

On the map screen, or with **Esc** while playing, use the three sliders in solo or as the co-op host.

- **Difficulty** selects Easy through Impossible. It leaves your chosen counts alone.
- **Zombies per wave** sets an exact total for the entire squad, from 50 to 2,000. Auto starts at 50, then 100, 200, 300, 400, 500, 600 and another 100 each wave.
- **Swarm density** releases 25 to 1,500 infected together from multiple directions. The default is 600. The opening group is limited to the size of the wave.

For two groups of 500, choose 1,000 per wave and 500 at once. To release the entire thousand together, set both to 1,000. The radar shows the entrances before each group arrives. The next group can enter when at most 15% of the prior group remains. A final partial group completes the total. Changes during a wave preserve live enemies, earned kills and any pending boss.

**Classic** retains the original 0.5×, 1×, 1.5×, 2× and 3× multipliers and small groups. A live Classic change rescales only the unreleased portion. Saved rooms from v1.6 continue under these rules. Swarm and Classic scores are separate. Records use the easiest difficulty played and, in Classic, the lowest multiplier. Weekly and Boss Hunt keep fixed counts.

Run `node test/profile-swarms.mjs` after a build to time Blackpine with four players, four rooftop sentries and simultaneous groups of 500, 1,000 and 1,500. The test measures simulation and packet preparation during seconds 2–9, while all four posts have targets. It excludes graphics and network latency.

## Between waves

Use **Esc → Difficulty** while playing solo or hosting a squad. Easy reduces incoming damage by 30% and slows pursuit by 15%. Impossible doubles zombie health and damage to players, accelerates pursuit by 30% and sends reinforcements sooner. Switching into or out of Impossible preserves each infected’s remaining health percentage, even during a boss fight. Changes apply during combat and preserve the current wave, existing enemies and purchases. The next resupply uses the new timer. Records use the easiest difficulty played from wave one onward. Weekly runs have fixed rules.

| Difficulty | Blackpine Station | Other maps |
| --- | --- | --- |
| Easy | 1 min 45 sec | 1 min 30 sec |
| Survival | 1 min 30 sec | 1 min 15 sec |
| Siege | 1 min 15 sec | 1 min |
| Nightmare | 1 min | 45 sec |
| Impossible | 1 min | 45 sec |

Press **N** to skip in solo. In co-op, **N** marks you ready. Press it again to undo your vote while others finish their repairs or shopping. Once everyone is ready, a three-second countdown starts. Otherwise the next wave starts when the clock runs out. Opening countdowns are unchanged.

## Damage and pickups

Each upgrade keeps the earlier benefits on that weapon. Levels I through V deal **1.4×, 1.8×, 2.3×, 3× and 4×** base damage. The shop compares your current hit with the next level. At Blackpine, collect your radio order on the roof to apply the upgrade.

For example, a Courier body hit at full health goes from 38 to 152 at level V, then 182 with an Ion magazine and 364 during Overdrive. The number near your reticle totals confirmed hits from that shot, including critical hits and pellet impacts. Finishing hits show the full hit even if the target had less health left.

Each **Overdrive** pickup adds 20 seconds of double damage for the squad, up to a minute. **Deep Freeze** adds nine seconds of slowing, up to 27 seconds. Both clocks pause between waves.

## District routes

- **Old Town** has a clear loop around Fountain Square and a long market road back toward Mara.
- **Blackwater** offers two approaches to Intake Works and a southern route back to Dani.
- **Pier 13** has a continuous cargo road and two open dock turnoffs. The cargo gates still open shortcuts.

## Defend a district building

In **8 waves** and **Endless**, check the map during each break for the next building. Keep a survivor on any floor, wing or roof for at least two thirds of the wave and through the final kill. Hand off to a teammate to leave for supplies. An empty or overrun building loses integrity. If it falls or the squad misses the hold, the wave continues without the $200–$500 team bonus. The ground-floor supply case gives each player one free refill per wave, then refills cost $85.

## Fortify a building

Hold **M** for the map. Find **M2** for an upstairs window minigun, **MR** for a rooftop minigun and **S** for a rooftop Storm bell. Use the stairs or climb a marked ladder. Press **P** near the post. Move or press **P** again to leave.

* **Minigun** — Hold the primary button or F to fire. Each station has 160 charges per wave. Boards block the mount at that window. Across the five maps there are 23 upstairs miniguns and 13 rooftop miniguns.
* **Storm bell** — Aim the gold ring at a nearby surface. Click to call down a delayed burst inside it. Each bell has five charges per wave.
* **Boarding** — Press **K** near an upstairs window to spend $100 or use a prepaid kit from the radio or district trader. Infected break the four boards one at a time. While at least one board remains, press **K** again to replace missing boards for $15 each. Everyone sees the same damage.

The squad shares each manual post's charge. Only one survivor can occupy it at a time. Manual posts recharge during the next break. The final straggler gets a direction, elevation and distance hint when out of easy reach.

![The infected lineup from the game](docs/infected.jpg)

## Inspect and edit the 3D models

Open **Infected** for all 13 enemies. In **Locker → Survivor**, cycle through the five teammate previews and select **Close-up**. The selected finish applies to every squad slot. The teammate selector previews appearances only.

[Open the Blender collection](blender/README.md) for the seven editable scenes, export instructions and a view of the new Bell Court building. The game places 68 reusable architectural modules across 23 buildings in all five districts.

Post locations and balance live in [holdouts.js](src/tide/holdouts.js), window damage and costs in [climbers.js](src/tide/climbers.js). The network field `wire` now represents boards. [Street layout](src/tide/street-kit.js) and [tree placement](src/tide/botany.js) reuse Blender meshes across all maps. Distant houses are scenery.

## Edit the game on GitHub

Open a file below, choose the pencil, make your change and select **Commit changes**. Use a branch to try out new balance settings before merging them into `main`.

| To change | Start here |
| --- | --- |
| Fortress layout, scenery and forest | [Floor plan](src/tide/keep-plan.js), [masonry](src/tide/keep-art.js) and [woods](src/tide/keep-forest.js) |
| Radio orders and helicopter | [Order rules](src/tide/radio-orders.js), [flight path](src/tide/airlift-path.js) and [aircraft](src/tide/airlift.js) |
| Build pads, defense prices and supply drops | [Catalog](src/tide/keep-sites.js), [defense simulation](src/tide/keep.js) and [generator](src/tide/stronghold.js) |
| District hold times and rewards | [Defense objectives](src/tide/defense.js) |
| Hit confirmations and close attacks | [Feedback](src/tide/impact.js) and [melee](src/tide/melee.js) |
| Zombie speed by wave and boss health | [Match simulation](src/match.js) |
| Special attacks, grabs, escape timing and boss attacks | [Strains](src/tide/strains.js) |
| Wave composition, difficulty and boss rotation | [Campaign](src/tide/campaign.js) |
| Climbing, vaults, roof routes and windows | [Traversal](src/tide/traversal.js) and [climbers](src/tide/climbers.js) |
| Characters and buildings | [Blender scenes](blender), [mesh loader](src/tide/sculpt.js) and [district placements](src/tide/district-kit.js) |
| Infected animation | [Specials](src/tide/mutations.js), [bosses](src/tide/warden.js) and [actors](src/tide/actors.js) |
| Infected preview and warning calls | [Field guide](src/tide/bestiary.js), [audio](src/tide/audio.js) and [recordings](assets/sounds) |
| Menus and HUD | [Template](source.html), [theme](theme.css), [mission styles](mission.css) and [HUD](src/tide/hud.js) |
| Multiplayer rooms and networking | [Worker](server/worker.mjs), [link](src/link.js) and [relay](src/relay.js) |

**Build a playable copy on GitHub.** Under **Actions → Build Dead Tide → Run workflow**, select your branch and start the build. Open the completed run, download the **Dead-Tide** artifact, extract it and open `index.html`. The workflow only builds a downloadable game. Cloudflare deployment is a separate step.

**Build locally.** With Node.js 24 and Python 3 installed, run `npm run build` and open `public/index.html`. No package installation is needed for solo play. See [Development](#development) for multiplayer testing.

## Start a run

Use a desktop browser with WebGL 2, a mouse and a keyboard. **Solo + bots** works offline. For a quick look, open **Infected** to inspect all 13 models, drag to rotate, zoom in and use **Listen** to learn the warning calls. Choose **Solo + bots → The Vesper → Hunt → Start solo** for a boss fight in the dark.

## Read the horde

Walkers start at about 1.5 m/s at close range and reach about 3.4 m/s by wave 8 on Survival. Runners cut across your path, sprinters alternate bursts and recovery, and brutes tear down boards. Infected can clamber up exterior walls and through upper windows, cross cars, vault low cover and drop from roof edges. Watch more than the ladder. Boards slow climbers until they tear the opening clear.

| First appearance | Infected | What to do |
| --- | --- | --- |
| Wave 1 | Blister | Get behind cover or leave the 9 m blast radius. The burst briefly blurs your view and can set off nearby Blisters. |
| Wave 1 | Wretch | Listen for sobs, crouch to pass quietly and protect the survivor named when she shrieks. |
| Wave 2 | Skitter | It crawls low and can pounce from 28 m. Dodge sideways as it leaps. If pinned, click rapidly or tap Space six times. To free an ally, kill the Skitter or hold E for 0.75 seconds within 2.5 m. |
| Wave 2 | Reel | A Reel can haul you onto a roof from up to 38 m. Sidestep the hiss or get behind cover. Tap Space five times to escape or have a teammate kill it. |
| Wave 3 | Canker · Blackpine | Listen for bubbling. A green ring marks a 1.8 m splash. Interrupt the windup with a critical hit or step out of the ring. |
| Wave 7 | Bloom Canker · Blackpine | An orange ring marks a 3.4 m splash. Watch exposed rooftop posts, fences and the generator. The pool lands even if the creature dies after release. |

These are the earliest possible waves. The game delays special arrivals if several threats are active or the squad is struggling. A companion can kill the attacker to free you. There is a brief window after release in which another grab cannot land.

## Boss fights

| Wave | Boss | What to watch for |
| --- | --- | --- |
| 3 | The Breaker | The slam can knock you off a roof. Jump as the arms fall or leave the circle. During recovery the Breaker takes 42% extra damage. |
| 5 | Broodmother | Up to three clutches emerge around her. Watch the ground for a new Skitter. |
| 8 | The Maw | Its pull starts at 11 m. Use solid cover, then jump or get beyond the 7 m slam radius. |

Bosses enter halfway through the wave. Below one third health, expect a second shockwave. In **Endless**, the rotation continues on waves 11, 14, 17 and every three waves after that. In **Hunt**, choose **Run it back** for the next boss.

## Bring a squad

Select **Play co-op**, set a name and choose **Open public lobby**. Pick the map and options. Friends choose **Search for a game** and find the squad by name or map. The list refreshes every four seconds and includes matches in progress with an open seat. Select **Lobby only** to hide those matches. Blackpine holds four survivors. Districts support four or five.

In the lobby, preview your squad and choose one of five survivors, a kit and a finish. Changes update everyone’s lineup and reset your ready status. Characters and finishes are cosmetic. Guests can signal **Ready** and the leader can select **Start match** at any time. Select **Run it back** after the match to replay with the same group. Opening the download from disk supports offline solo play and takes you to the hosted game for co-op.

Cloudflare runs online matches at 40 Hz. The client receives compressed motion updates at the original precision. **Settings → Low bandwidth for co-op** groups server updates at 10 Hz while keeping the simulation and input at 40 Hz. This cuts data use on congested connections but can add up to 75 ms to confirmation of an action. Toggle it any time during a match.

### When the connection drops

Keep the same game tab open. During an active online match, the game retries for up to 75 seconds. The server reserves your survivor for 100 seconds after it detects a broken connection. Your equipment, cash and orders stay with that survivor. Your squad keeps playing, so your survivor can still take damage. If everyone loses connection, the simulation waits for a player to return during that short window.

During an active match the server keeps a private recovery checkpoint about every five seconds and at wave changes. If the room restarts, the same tab can reconnect to that checkpoint. The last few seconds of progress may roll back. Ordinary reconnects use the live match. Expired seats cannot reclaim a run.

Leaving deliberately releases your place. A reload or a new tab can end recovery. Search for the squad to join again if the match is still running and space is available. **Records** shows the last interruption on this device and whether you reconnected. It saves no invite codes or player names with that entry.

## Graphics and responsiveness

Blackpine uses [Poly Haven surfaces](CREDITS.md), a moonlit sky, local lamps and low mist. Its [water shader](src/tide/keep-river.js) estimates reflections of the moon, building and lamps in one pass to avoid rendering every enemy a second time. [Swimming](src/tide/moat.js) uses a shared shoreline model so clients need no extra position messages. All wakes, ripples and spray share one bounded draw call. During a crowd the renderer simplifies distant models and updates their poses less often, with detail restored as you aim in.

Under **Settings → Graphics**, choose **Ultra · cinematic** for fine surface relief, higher resolution shadows, depth-aware contact shading and highlight bloom. The extra detail runs on each player's graphics hardware. The game caps the render buffer at about 8.3 million pixels. Enable **Adjust resolution to keep gameplay smooth** on High or Ultra for a steadier frame rate during a rush. Adaptive remains the default.

Enable **Show FPS and ping** to check a match. FPS and resolution describe your own screen. Ping measures a round trip to your room. Confirmed measures the interval from sending a control to receiving the server's updated state. Pending shows how long an outstanding control has waited. A sustained queue in the simulation adds a separate time labeled “in room.” Try Adaptive if FPS drops while ping stays stable. If one person's ping spikes while FPS stays steady, check that person's network and try a fresh room.

Online controls use a 25 ms timer shared with the render loop. A click, reload or jump can claim the next available input slot immediately. Movement still covers the same distance, and the regular timer skips that slot. The server can catch up a missed input during sustained fire or reloading and independently validates the action clock. Nearby players and infected move smoothly between updates, with collision checks and a limit on how far the client can predict. A compact update format reduces traffic. Clients with the prior protocol can still use named messages.

## Win the run

In **8 waves** and **Weekly**, clear eight waves, then follow the green pickup marker. Stay inside the extraction ring for five seconds together, or ten seconds with part of the squad. If the clock runs out you miss the ride. A unanimous **J** vote after wave six calls an early pickup that counts separately from a full win. Endless skips extraction. Hunt goes straight to the boss. Weekly uses a fixed map, difficulty and encounter seed with unlimited retries. The previous three weeks are also selectable.

In **Weekly**, the three optional contracts on waves 2, 4 and 6 pay each player $180, $240 and $320. Move into a highlighted circle and stay until the ring fills. Time runs out when that wave ends or the contract timer expires.

| District | What to do |
| --- | --- |
| Ashfield | Pick a porch on a different branch each time. Boards near a saved house resist more damage. Unprotected streets take a hit. |
| The Vesper | Start in the boiler gallery. At a panel use 4 for lift access, 5 for lights and a short damage boost or 6 for stronger shutters. J rides a powered lift at the marked landings. |
| Old Town | Take medicine from the fish market through Bell Court and the hotel to the depot. Any teammate can recover a dropped case. |
| Blackwater | Ignite beacons along the marsh crossing. Each beacon thins the fog and temporarily freezes infected. |
| Pier 13 | Hold cargo switches to open three shortcuts and claim supplies. Finish at the fish auction. |

## Buildings, movement and recovery

Use **Floor plans** in the menu to study both levels. All 23 primary buildings and 30 side rooms have their own physical boundaries. Ashfield and Pier 13 stay above ground. The Vesper has a two-exit service level, Old Town has three routes into the crypt, and Blackwater has four access points around its industrial loop.

Jump from an edge or hold forward and press **Space** to climb reachable ledges. Roof sections, service housings, low annexes, vehicles and other marked surfaces are usable. Aiming steadies the body camera. In Settings adjust the field of view, camera movement, lens and toggle or hold crouch.

In the five districts, hits leave temporary marks and chips. Sustained damage to one wall section opens a passage. A Comet impact on a destructible wall opens one immediately. The third breach starts a **3.6 second evacuation warning**. Survivors still in that building, its wings or on the roof go down even with armor. Infected inside die. Rubble is climbable. Scenery outside the primary buildings, underground routes and mission infrastructure remain intact.

When down, watch a teammate and call for help. Get back into play with a revive, a self-revive if purchased, a rescue, a recall or a cleared wave. If everyone is down with no recovery available the run ends.

## Locker and trader

Open **Locker** to inspect your survivor or equipment. The default **Field Issue** uses the original materials. Saved finishes carry over to a palette of subdued field colors. Choose **Gear** to rotate the model and preview its in-game sound. A finish changes the appearance only. The map and roster still use your squad slot for identification.

The trader has Core and Specialist racks with 12 primary choices, six sight configurations and six magazine configurations including standard. Look for Scout, Bison, Kestrel and Watchman on the Specialist rack. The Comet is a separate third slot in Supplies. Each purchase adds one charge and you can carry two.

## Field controls

Open **Controls** from the main or pause menu. Choose an action and press a key. Assigning an occupied key swaps the bindings. Escape cancels an edit. Changes persist on this device. **Restore defaults** brings back the keys below.

WASD and the arrow keys both move your survivor. Move the mouse to look without holding a button. Left click or F fires and right click or O aims.

**Settings → Mouse look** lets you choose **Free cursor** or the default **Pointer lock**. With Free cursor, move toward the edge of the window and stay there to continue turning. Move back to stop the turn. Pointer lock keeps the cursor centered for continuous mouse movement.

| Keys | Action |
| --- | --- |
| WASD or arrows, Shift, Space | Move, sprint, jump, climb or vault. Tap Space repeatedly when snared or pinned. Rapid left clicks also break a pin |
| C | Crouch or stand |
| 1, 2, 3 | Select a primary slot or equip the Comet with 3 |
| X or mouse 4 | Quick melee strike |
| Hold U | Pick a gesture with the mouse or 1–8. Right-click to cancel. Friendly mode hides the two rude gestures |
| G, H, K, Z | Grenade, medkit, board a window or reinforce an intact window or a raised drawbridge, lure |
| P | Mount or leave a defense post. Moving also disengages |
| Mouse, R, wheel or Q | Aim and fire, reload, swap slots |
| M, B, E | Hold to see the map, locate the radio or district trader, interact. Hold E to crank a drawbridge, free a pinned teammate, repair or revive |
| Y or middle click | Mark an enemy, supplies, a downed survivor or a regroup point |
| T, V | Use the chosen kit during a wave, deploy purchased support |
| 7 or 8 | Pick one temporary perk during eligible breaks |
| ← / →, A / D, J or mouse buttons while down | Switch the teammate you follow. Use Y to call for help |
| Tab, Esc | Scoreboard, match menu and difficulty |
| N | Skip a solo break or toggle your ready vote in co-op |

The trader offers free kit swaps during breaks and a paid teammate recall during combat. Choose one of the rotating offers. Check the map before spending the last of your cash.

## Results and privacy

Personal badges, run history and input timing summaries are stored in this browser. Online team records group by the same set of display names, game mode, district, difficulty and weekly challenge. Matching display names can share a record. Cloudflare stores aggregate scores under a hash of that combination. The game has no account system.

## Development

The portable client and the Cloudflare simulation share one set of game rules. `npm run build` generates a single-file game at `public/index.html`, Cloudflare assets under `hosted/` and the simulation in `server/simulation.mjs`. The hosted build serves JPEG textures separately. All three outputs are ignored by Git. Edit the original files and rebuild after changing them.

The template uses `{{assets/...}}` placeholders for binary assets. The build embeds the files from [assets](assets) and the Three.js modules from [vendor](vendor) so that solo play works offline. Keep the original file format when replacing an asset.

### Run the multiplayer server

Use Node.js 24 and Python 3. In a terminal at the repository root, run

```sh
npm ci
npm run dev
```

This rebuilds the game and starts local Wrangler. Open [the local game](http://127.0.0.1:8787/) and run `npm test` in a second terminal. Stop and restart the dev server after editing the shared game rules. For a four-player Nightmare simulation across the five districts, run `node test/profile-horde.mjs`. The benchmark excludes network and rendering time.

### Deploy a tested revision

Only the deployment owner needs Cloudflare access. Check the Worker name in [wrangler.jsonc](wrangler.jsonc) and use `npm run deploy` from an authenticated environment. This rebuilds and publishes the client and multiplayer server together. Keep credentials and local room state out of Git.

The internal boss identifier `warden` is retained for scoring, bonuses, movement and network compatibility. The strain selects the actual appearance, cues and attacks.

See [credits](CREDITS.md) for district models, materials and recordings. Original asset credits and software licenses are embedded in the playable HTML.
