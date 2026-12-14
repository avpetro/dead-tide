# Dead Tide v19.0

A first-person survival game for one to four players. Fight through five districts, escape the horde or hunt a boss.

[Play online](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/) · [Check the server version](https://dead-tide-squad-1257.dead-tide-squad-server.workers.dev/health)

## Hear the Wretch

Open **Infected → Wretch** and select **Sobs** or **Shriek**. She walks a circuit of the district, including routes from the tunnels, until someone damages or startles her. She can hear a sprint or vault within 7 m, a walking survivor within 4.8 m and a crouched one within 2.4 m. Solid walls and separate floors block a proximity trigger.

Her first provoker gets a 0.57-second warning. She then outruns even a fully upgraded sprint. On wave one she has 595 HP in solo play and gets 26% more base health per additional survivor. Everyone hears the same wake event wherever they are on the map and sees the survivor’s name. She ignores lures, the evacuation bell and other players. She stays on a downed target and resumes pursuit after a revive. If the player disconnects, she haunts their last position. A lethal first hit produces a final gasp without a chase.

In **Infected**, select any of the four special infected to compare their roaming and attack cues. The game has 29 edited calls from 19 [CC0 recordings](CREDITS.md#infected-voices). The marked survivor gets a clear warning even at the end of a long street. A shared stereo reverb changes with the environment.

The [voice scheduler](src/tide/chorus.js) spaces local calls according to nearby activity. The [Wretch calls](src/tide/wretch-voices.js) and [horde calls](src/tide/horde-voices.js) are embedded in both builds. Other sounds dip briefly for the shriek. Master volume and mute still apply.

## Fortify a building

Hold **M** for the map. Find **M2** for an upstairs window minigun, **MR** for a rooftop minigun and **S** for a rooftop Storm bell. Use the stairs or climb a marked ladder. Press **P** near the post. Move or press **P** again to leave.

* **Minigun** — Hold the primary button or F to fire. Each station has 160 charges per wave. Boards block the mount at that window. Across the five maps there are 23 upstairs miniguns and 13 rooftop miniguns.
* **Storm bell** — Aim the gold ring at a nearby surface. Click to call down a delayed burst inside it. Each bell has five charges per wave.
* **Boarding** — Press **K** near an upstairs window to spend 100 credits or use a prepaid kit from the trader. Infected break the four boards one at a time. While at least one board remains, press **K** again to replace missing boards for 15 credits each. Everyone sees the same damage.

The squad shares each post's charge. Only one survivor can occupy it at a time. All posts recharge during the next break. The final straggler gets a direction, elevation and distance hint when out of easy reach.

![The infected lineup from the game](docs/infected.jpg)

## Inspect and edit the 3D models

Open **Infected** for all 11 enemies. In **Skins → Survivor**, cycle through the five teammate previews and select **Close-up**. The selected finish applies to every squad slot. The teammate selector previews appearances only.

[Open the Blender collection](blender/README.md) for the seven editable scenes, export instructions and a view of the new Bell Court building. The game places 68 reusable architectural modules across 23 buildings in all five districts.

Post locations and balance live in [holdouts.js](src/tide/holdouts.js), window damage and costs in [climbers.js](src/tide/climbers.js). The network field `wire` now represents boards. [Street layout](src/tide/street-kit.js) and [tree placement](src/tide/botany.js) reuse Blender meshes across all maps. Distant houses are scenery.

## Edit the game on GitHub

Open a file below, choose the pencil, make your change and select **Commit changes**. Use a branch to try out new balance settings before merging them into `main`.

| To change | Start here |
| --- | --- |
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

Use a desktop browser with WebGL 2, a mouse and a keyboard. **Play solo** works offline. For a quick look, open **Infected** to inspect all 11 models, drag to rotate, zoom in and use **Listen** to learn the warning calls. Choose **The Vesper → Hunt → Play solo** for a boss fight in the dark.

## Read the horde

Walkers start at about 1.5 m/s at close range and reach about 3.4 m/s by wave 8 on Survival. Runners cut across your path, sprinters alternate bursts and recovery, and brutes tear down boards. Infected can clamber up exterior walls and through upper windows, cross cars, vault low cover and drop from roof edges. Watch more than the ladder. Window wire still repels a climber.

| First appearance | Infected | What to do |
| --- | --- | --- |
| Wave 1 | Blister | Move beyond the 6.4 m burst or get behind cover. A burst can set off another Blister and kill the infected around it. |
| Wave 1 | Wretch | Listen for sobs, crouch to pass quietly and protect the survivor named when she shrieks. |
| Wave 2 | Skitter | It can pounce from 24 m. Dodge sideways as it leaps. Kill it or hold E for 0.75 seconds within 2.5 m of your pinned ally. A lone survivor can tap Space six times. |
| Wave 2 | Reel | A Reel can haul you onto a roof from up to 38 m. Sidestep the hiss or get behind cover. Tap Space five times to escape or have a teammate kill it. |

These are the earliest possible waves. The game delays special arrivals if several threats are active or the squad is struggling. A companion can kill the attacker to free you. There is a brief window after release in which another grab cannot land.

## Boss fights

| Wave | Boss | What to watch for |
| --- | --- | --- |
| 3 | The Breaker | The slam can knock you off a roof. Jump as the arms fall or leave the circle. During recovery the Breaker takes 42% extra damage. |
| 5 | Broodmother | Up to three clutches emerge around her. Watch the ground for a new Skitter. |
| 8 | The Maw | Its pull starts at 11 m. Use solid cover, then jump or get beyond the 7 m slam radius. |

Bosses enter halfway through the wave. Below one third health, expect a second shockwave. In **Endless**, the rotation continues on waves 11, 14, 17 and every three waves after that. In **Hunt**, choose **Run it back** for the next boss.

## Bring a squad

For a direct game, everyone opens the v19 HTML file locally. One player chooses **Host private**, then shares the room code. Friends choose **Join with code**. This needs internet access for peer discovery, and some networks block direct connections. Keep the host in the match.

For the online lobby directory, the site owner must deploy the included server and client together. The directory uses Cloudflare and runs independently of local files. Check the hosted **/health** endpoint for version **19.0** before joining.

Pick a display name, district, run, difficulty and kit. One person clicks **Open lobby**. Friends on the same site click **Search for game**, look for that name or map, then click **Join**. No code is required. Open squads hold four survivors. The list refreshes every four seconds and includes ongoing games with a free seat. The **Lobby only** filter hides games in progress. When the list is empty **Quick play** creates or joins a shared squad. Names in an open squad are public.

For an unlisted match choose **Private play**, create a room and copy its link. Anyone with that link can enter. In a lobby, guests can signal **Ready** and the leader can select **Start match** at any time. Select **Run it back** after the match to replay with the same group. Copies opened directly from disk support offline solo and the separate peer-invite flow. They do not contact the Cloudflare lobby directory.

Cloudflare runs the online simulation at 40 Hz. The room leader can leave without ending a match. When the last person leaves the room closes. A person who rejoins takes a new seat. Deployment or service restarts can interrupt active matches. Turn on **Show FPS, connection and co-op delay** in Settings to see the time from input to server confirmation.

## Graphics and responsiveness

Under **Settings → Graphics**, choose **Ultra · cinematic** for fine surface relief, higher resolution shadows, depth-aware contact shading and highlight bloom. The extra detail runs on each player's graphics hardware. The game caps the render buffer at about 8.3 million pixels. Enable **Adjust resolution to keep gameplay smooth** on High or Ultra for a steadier frame rate during a rush. Adaptive remains the default.

Enable **Show FPS, resolution and connection timing** to check a match. FPS and resolution describe your own screen. Ping measures a round trip to your room. Confirmed measures the interval from sending a control to receiving the server's updated state. Pending shows how long an outstanding control has waited. A sustained queue in the simulation adds a separate time labeled “in room.” Try Adaptive if FPS drops while ping stays stable. If one person's ping spikes while FPS stays steady, check that person's network and try a fresh room.

Online controls use a 25 ms timer shared with the render loop. A click, reload or jump can claim the next available input slot immediately. Movement still covers the same distance, and the regular timer skips that slot. The server can catch up a missed input during sustained fire or reloading and independently validates the action clock. Nearby players and infected move smoothly between updates, with collision checks and a limit on how far the client can predict. A compact update format reduces traffic. Clients with the prior protocol can still use named messages.

## Win the run

Clear eight waves, then follow the green pickup marker. Stay inside the extraction ring for five seconds together, or ten seconds with part of the squad. If the clock runs out you miss the ride. A unanimous **J** vote after wave six calls an early pickup that counts separately from a full win. Endless skips extraction. Hunt goes straight to the boss. Weekly uses a fixed map, difficulty and encounter seed with unlimited retries. The previous three weeks are also selectable.

The three optional contracts on waves 2, 4 and 6 pay each player 180, 240 and 320 credits. Move into a highlighted circle and stay until the ring fills. Time runs out when that wave ends or the contract timer expires.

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

Hits leave temporary marks and chips. Sustained damage to one wall section opens a passage. A Comet impact on a destructible wall opens one immediately. The third breach starts a **3.6 second evacuation warning**. Survivors still in that building, its wings or on the roof go down even with armor. Infected inside die. Rubble is climbable. Scenery outside the primary buildings, underground routes and mission infrastructure remain intact.

When down, watch a teammate and call for help. Get back into play with a revive, a self-revive if purchased, a rescue, a recall or a cleared wave. If everyone is down with no recovery available the run ends.

## Locker and trader

Click **Skins** before entering a match. Drag the model, select a different preview, audition a sound, then equip a finish. The seven looks are free, saved on this browser and shown to your squad. Deep Tide is the default. They coordinate the outfit, gloves, gear, accents and action sounds. They leave damage, timing and stats unchanged. Team ID colors stay visible. Reduce camera movement to zero to cut the animated flourishes.

The trader has Core and Specialist racks with 12 primary choices, six sight configurations and six magazine configurations including standard. Look for Pulse, Echo, Nova and Halo on the Specialist rack. The Comet is a separate third slot in Supplies. Each purchase adds one charge and you can carry two.

## Field controls

| Keys | Action |
| --- | --- |
| WASD, Shift, Space | Move, sprint, jump, climb or vault. Tap Space repeatedly when snared or pinned without a free ally |
| C | Crouch or stand |
| 1, 2, 3 or X | Select a primary slot or equip the Comet with 3 or X |
| Hold U | Pick a gesture with the mouse or 1–8. Right-click to cancel. Friendly mode hides the two rude gestures |
| G, H, K, Z | Grenade, medkit, board or repair an upstairs window, lure |
| P | Mount or leave a defense post. Moving also disengages |
| Mouse, R, wheel or Q | Aim and fire, reload, swap slots |
| M, B, E | Hold to see the map, locate trader, interact. Hold E to free a pinned teammate, repair or revive |
| Y or middle click | Mark an enemy, supplies, a downed survivor or a regroup point |
| T, V | Use the chosen kit during a wave, deploy purchased support |
| 7 or 8 | Pick one temporary perk during eligible breaks |
| ← / →, A / D, J or mouse buttons while down | Switch the teammate you follow. Use Y to call for help |
| Tab, Esc | Scoreboard, match menu |
| N | Skip a solo supply break |

The trader offers free kit swaps during breaks and a paid teammate recall during combat. Choose one of the rotating offers. Check the map before spending the last of your credits.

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
