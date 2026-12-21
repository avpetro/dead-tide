# Lantern Row asset build

These assets belong to the [archived v2.8 build](https://github.com/avpetro/dead-tide/tree/6bf0a4a87fe639f64d42944a272b93f7d89a89b6). There are no CDN requests, remote models or new runtime packages. Run the following commands from the repository root to rebuild the art from the 151 original input files. Use Python 3.12, curl and Node 24.

```sh
npm ci --prefix tools/field
python3 -m venv /tmp/tide-venv
/tmp/tide-venv/bin/python -m pip install numpy==2.3.5 scipy==1.17.0 DracoPy==2.2.0 pycollada==0.9.3 Pillow==13.0.0
python3 tools/lantern/fetch.py /tmp/tide-art
/tmp/tide-venv/bin/python tools/lantern/convert.py /tmp/tide-art
npm run build
```

The `district` records in [the manifest](../../assets/field/manifest.json) pin the original commits. The fetch script checks SHA-256 for every input before using it. The Bistro web release stores its binary and textures in Git LFS. Keep the permissions and attribution in [the archived credits](../../docs/field-credits.md) with the derived art.

* The converter reads exterior mesh groups 0, 2, 4 and 7. It clips the south wall and cornice before rasterizing the street collision mask. Adjacent obstacle cells are merged into boxes for the same spatial index used on the server. The mesh and collision mask share a pivot.
* The AWS collada models are transformed to Y up and normalized to a ground pivot and a height of one metre. Placements set the final scale. Base colors and cutout alpha share a 320 × 320 pixel layer size. Each layer gets its own mip chain.
* Meshoptimizer simplifies per surface with UV weights. Nine-metre tiles bound the draw list horizontally. A second, boundary-locked set of indices references the same vertex stream from afar. The packed record uses 16 bytes per vertex with position, UV, normal, layer, overhead occlusion and lighting type. Gzip wraps a little-endian JSON length, a UTF-8 header, then each model's vertex and index data.
* The client uploads only new visible index lists. It draws opaque surfaces first and alpha cutouts second. A light map stores lantern and shop contributions. The glow around fixtures is one instanced draw. High and Ultra retain the longer detail radius.
