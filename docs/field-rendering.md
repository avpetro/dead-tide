# Blackpine County rendering in v2.3

Archived map. For the original game and benchmarks, see the [v2.8 source](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6).

The largest changes are in the county. The six arena scenes also receive a low-intensity HDR probe. They retain their authored models, lighting and fog. The county remains an alpha.

[Inspect 12 in-game screenshots](field-v23/)

## Viewing the scene

From the county menu or the pause screen, choose **Settings → Graphics**. Start with **Adaptive**. Set **High** to inspect the full materials at a fixed resolution. **Ultra** increases the resolution and shadow budgets further. **Performance** keeps the scan colors but uses lighter meshes and diffuse shading, shorter automatic visibility and contact shadows. Adaptive can also select the lighter meshes and diffuse shading on a software renderer. Explicit resolution and county visibility selections still take precedence.

Turn on **Show FPS and ping** to read frame time and internal canvas size. A sustained 60 FPS requires about 16.7 ms per frame. The ping value is a network round trip and only appears online. The renderer does not send hardware identifiers to the server.

## How it works

- Three.js r180 still draws geometry with WebGL 2. The county uses a WebGPU compute pass to integrate a 64 × 32 × 16 table of extinction and single-scattered light over 24 samples per ray. One 128 KiB transfer at startup feeds a 3D texture. Missing adapters, denied devices and compute errors fall back to the CPU integrator. No GPU readback is required during play. Sunlight, view direction, camera altitude and distance affect the sampled haze. The sky uses moving photographic cloud cover, solar scattering and the county weather clock.
- The HDR farm panorama is stored as half-float radiance. Three prefilters it for indirect diffuse light and rough reflections. A separate warm directional light casts filtered shadows within the local 98 m square. The shadow map is cached until lighting, motion or the camera region changes. Contact decals, ground occlusion and weather staining help anchor objects. Water reflects the sky with two moving normal samples. Tone mapping uses ACES Filmic. This is approximate image-based lighting and height fog. There is no real-time global illumination or local scene ray tracing.
- Material files pack occlusion, roughness and metalness in RGB, and OpenGL normal XY plus height in a second texture. Height drives near-surface parallax and soil transitions while the game keeps the existing collision surface. Concrete and bark use triplanar projection. Selected grass, asphalt and soil samples use randomized texture offsets and explicit mip gradients. The terrain mask follows roads, foundations, tree roots and worn paths.
- Map assets stream from the game's own origin. WebP compresses downloads. The browser still allocates decoded GPU textures. Image content hashes allow immutable URLs. Meshes use indexed triangles, 16-bit packed attributes, per-cell frustum and wall culling, instancing, reduced meshes and baked distant trees. Small meadow patches follow the camera. The portable game embeds the same files.
- The room and solo client use the same drum simulation in metres, seconds and kilograms. It models upright cylinders, fixed substeps, gravity, horizontal impulses, friction, bounce and a vehicle capsule. The player and vehicle controllers retain movement authority. Drums do not topple. Static decorative pieces do not all have physical colliders. Old saves populate the drums on their next simulation tick.

## Rebuilding and testing

The checked-in [manifest](../assets/field/manifest.json) records each Poly Haven source, artist, license, original file checksum and conversion choices. [Credits](field-credits.md) are also embedded in the game. No research repository code or runtime package was imported into the game.

The normal build uses the checked-in converted files with `npm run build`. To reproduce the field assets, use Node 24, run `npm ci --prefix tools/field` and then `node tools/field/compile.mjs /path/to/asset-cache` from the repository root. The compiler downloads missing originals, checks their published MD5 values and runs glTF Transform, meshoptimizer, Three's HDR loader and sharp offline. Keep the cache outside the repository. The conversion packages and Playwright benchmark are isolated from game dependencies. Rebuild after conversion.

Run `npm run dev -- --port 8787` and run `npm test` in another shell. The suite verifies mesh pivots, triangle indices, source metadata, atmospheric attenuation, the CPU fallback, drum interactions, old saves, co-op replication and reconstruction of the portable game from the hosted assets.

## Repeatable performance check

Install the field tools and start the local Worker as above. Run `node tools/field/bench.mjs` with Chrome installed. Set `CHROME` to a Chromium-compatible executable for other installations. The benchmark uses a fresh browser profile. It instruments only the local response and makes no changes to online games or player saves. The environment variables `SCALE`, `QUALITY` and `LOCATION` select resolution, preset (0–3) and route (farm or town). Setting `SOFTWARE=1` forces a headless SwiftShader test.

The farm route starts with 500 infected in the county, 25 active and four teammates. It turns the camera through a short walk, warms one pass and measures 40 frames across two more passes. The reported total includes a synchronous pixel read after each frame. This deliberately includes queued GPU work and limits pipelining. Use the frame counter during a real match for normal gameplay timing.

### Release measurements

The test machine had four virtual CPU cores and no physical GPU. Chromium reported ANGLE Vulkan SwiftShader. Both builds used Adaptive, 65% resolution, a 1152 × 648 viewport and a 748 × 421 drawing buffer. These timings measure the local test machine. They do not predict graphics performance in Chrome on a Mac or in Edge on Windows.

| Farm run | Mean frame | 95th percentile | Mean simulation |
| --- | ---: | ---: | ---: |
| v2.2 baseline | 158.0 ms | 199.0 ms | 0.20 ms |
| v2.3 before the final software shading pass | 195.8 ms | 258.8 ms | 0.24 ms |
| v2.3 software shading trial | 171.5 ms | 222.5 ms | 0.22 ms |
| v2.3 release build | 157.9 ms | 198.9 ms | 0.21 ms |

The release and baseline were close in the final two runs. Variance is too large to claim a speedup. The 16.7 ms target remains unverified on a physical GPU and was missed on SwiftShader. On the same software adapter, a WebGPU-enabled run and a run with the API disabled both rendered the county. The largest absolute difference between the WGSL and CPU volume buffers was one 8-bit step.

## Engineering references reviewed

| Area | Sources | Decision |
| --- | --- | --- |
| Rendering | [Three.js](https://github.com/mrdoob/three.js), [examples](https://threejs.org/examples/), [WebGPURenderer](https://threejs.org/manual/pages/webgpurenderer), [TSL](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language), [compute texture example](https://github.com/mrdoob/three.js/blob/r180/examples/webgpu_compute_texture.html) | The existing custom GLSL, material hooks and cached depth passes depend on WebGL. Use a native WGSL compute pass for atmosphere and preserve the existing raster renderer. A full WebGPU renderer would require a separate shader port. |
| Surface sources | [Poly Haven](https://polyhaven.com/), [inventory](https://api.polyhaven.com/assets), [API terms](https://polyhaven.com/our-api), [ambientCG](https://ambientcg.com/), [API](https://docs.ambientcg.com/api/), [CGBookcase](https://www.cgbookcase.com/textures), [Material Maker](https://github.com/RodZill4/material-maker) | Use Poly Haven's individually credited CC0 scans, glTFs and panoramas. Pack channels ahead of time and keep original URLs and checksums. |
| Terrain and dressing | [Infinigen](https://github.com/princeton-vl/infinigen), [Hesiod](https://github.com/ottolink-dev/Hesiod), [HighMap](https://github.com/ottolink-dev/HighMap), [Heightmapper](https://github.com/tangrams/heightmapper) | Use seeded patch placement, terrain masks and height-dependent erosion at material scale. Preserve the shared height function so surfaces, AI, stairs and saved positions stay aligned. |
| Forest | [EZ Tree](https://github.com/dgreenheck/ez-tree), [TurboTwig](https://github.com/3merillon/turbotwig), [Pine forest collection](https://polyhaven.com/collections/pine_forest) | Reuse tree meshes and instanced crowns. Add a separate mapped bark shader and short-range understory. |
| Air and water | [web-ocean-3d](https://github.com/2600th/web-ocean-3d), [three-geospatial](https://github.com/takram-design-engineering/three-geospatial), [webgpu-ocean](https://github.com/iodiot/webgpu-ocean) | The county has a narrow river and reservoir. Use reflected sky, flow and view-dependent Fresnel response, with a separate integrated air volume. An ocean simulation would add work and change boat contact. |
| Physics | [Rapier.js](https://github.com/dimforge/rapier.js), [Jolt](https://github.com/jrouwe/JoltPhysics) | Apply fixed substeps, mass and contact impulses in the existing shared JavaScript simulation. Limit the new system to upright drums to avoid introducing a second physics world on every room. |
| Mesh processing | [glTF Transform](https://github.com/donmccurdy/glTF-Transform), [meshoptimizer](https://github.com/zeux/meshoptimizer) | Read glTF node transforms, simplify with UV weights, reorder triangles and vertices, quantize, and correct the contact pivot after simplification. |
