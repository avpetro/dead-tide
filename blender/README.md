# Dead Tide in Blender

Open a scene in Blender 4.3.2 or a compatible release. Use Material Preview for the painted models. The game adds weathering, wet highlights, team colors and lighting in Three.js. The rigs use metres, with Blender Z up and the characters facing –Y.

| Editable scene | Contents | Parts used at runtime |
| --- | --- | --- |
| [infected.blend](infected.blend) | Walker, Runner, Sprinter, Brute, Wretch, Blister, Skitter and Reel | Eight weighted bodies with articulated jaws. Clothing dyes and face proportions vary in the horde. |
| [bosses.blend](bosses.blend) | Breaker, Broodmother and Maw | Three separate skeletons with their own secondary movement |
| [survivors.blend](survivors.blend) | Coastguard, firefighter, dockworker, medic and salvage crew | Five 21-joint rigs use the same motion controls and seven cosmetic finishes |
| [architecture.blend](architecture.blend) | All 23 two-story buildings and 68 reusable modules | Shared geometry for façades, openings, towers, rooftop plant and other details |
| [botany.blend](botany.blend) | Trees, hedges and shoreline plants | 18 meshes, including lighter distant silhouettes |
| [streets.blend](streets.blend) | Streetlights, pedestrian surfaces and distant houses | 22 shared modules |
| [holdouts.blend](holdouts.blend) | Arc relay and Storm bell | Two models used by 20 playable defense posts |

![Bell Court in Old Town, rendered with the game camera and demolition layer](../docs/bell-court.jpg)

## Edit a mesh

1. Change the mesh in Blender. Keep its custom property **dt_model**, the **dt_origin** offset if present, named vertex groups and the armature hierarchy. The exporter uses the rest pose, so a display pose can stay on the rig.
2. Save the scene under its original name. From the repository root, run the commands below, replacing `infected` with the scene you edited. Omit `-- infected` to export every scene.
3. Check the result in **Infected**, **Skins → Survivor**, or the relevant map. Commit the edited `.blend` and the matching `.dtm` together. The build compares the source digest against the export and stops if they disagree.

```sh
blender -b --factory-startup --python-exit-code 1 -P blender/export.py -- infected
npm run build
node --test test/sculpts.test.mjs test/district-kit.test.mjs test/mutations.test.mjs test/botany.test.mjs test/street-kit.test.mjs test/holdouts.test.mjs
```

The browser reads the checked-in mesh packs. Regular game builds need only Node.js and Python. Blender is required when changing the models.

## How the models work

[export.py](export.py) writes indexed triangles, corner normals, vertex pigment, up to four bone influences per point, rest joint origins and surface masks. Static meshes carry UV coordinates. [sculpt.js](../src/tide/sculpt.js) restores the data and constructs a cheaper mesh for distant infected. Actors share geometry and have independent skeletons. The game animates them through [actors.js](../src/tide/actors.js), [mutations.js](../src/tide/mutations.js) and [warden.js](../src/tide/warden.js). The rig files contain no baked gameplay clips.

For characters, paint the **Color** attribute. **wet** controls surface sheen and **glow** controls luminous tissue. **panel** selects garment finish slots and team markings. The human face base comes from the project's cropped CC0 MakeHuman mesh. [heads.py](heads.py) reshapes it for the infected. Crew carry props and emote accessories are attached at runtime.

For architecture, edit the master module mesh in Edit Mode. The building collections show linked instances. [district-kit.js](../src/tide/district-kit.js) controls their live positions. The game builds structural walls, stairs, doors and collision from the map survey so windows, climbing and breaches stay aligned. Moving a preview building in Blender alone does not move a playable lot.

## Recreate a scene from code

The seven generator scripts overwrite the corresponding Blender scenes. Save any hand edits first. To recreate the building library, first run `npm run build` so the generator can read the current simulation. Then run the appropriate generator, export the changed scene and rebuild.

```sh
blender -b --factory-startup --python-exit-code 1 -P blender/architecture.py
blender -b --factory-startup --python-exit-code 1 -P blender/export.py -- architecture
npm run build
```
