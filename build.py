"""Build the single-file game and its matching Cloudflare simulation."""
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
ASSETS = ROOT / "assets"
VENDOR = ROOT / "vendor"


def read(path):
    return path.read_text(encoding="utf-8")


def asset(match):
    path = (ROOT / match.group(1)).resolve()
    if ASSETS not in path.parents:
        raise ValueError(f"Asset outside assets directory: {path}")
    return base64.b64encode(path.read_bytes()).decode("ascii")


def modules():
    data = {name: read(VENDOR / f"{name}.js") for name in ("three", "three-core")}
    for path in sorted((VENDOR / "three").rglob("*.js")):
        data[path.relative_to(VENDOR).as_posix()] = read(path)
    for name in ("link", "relay", "match"):
        data[name] = read(SRC / f"{name}.js")
    for path in sorted((SRC / "tide").glob("*.js")):
        data[path.relative_to(SRC).as_posix()] = read(path)
    bundles = []
    for scene in ("survivors", "infected", "bosses", "architecture", "botany", "streets", "holdouts"):
        mesh = ROOT / "blender" / (scene + ".dtm")
        b = mesh.read_bytes()
        if b[:4] != b"DTM1" or b[4:36] != hashlib.sha256(mesh.with_suffix(".blend").read_bytes()).digest():
            raise ValueError(f"Stale {mesh.name}. Re-run blender/export.py for {scene}")
        bundles.append(base64.b64encode(b[36:]).decode("ascii"))
    key, marker = "tide/sculpt.js", "/*@DTM@*/[]"
    if data[key].count(marker) != 1:
        raise ValueError("Check model library placeholder")
    data[key] = data[key].replace(marker, json.dumps(bundles))
    for module, code in data.items():
        for dep in re.findall(r"""^import .*? from ['"]([^'"]+)['"]""", code, re.M):
            if dep not in data:
                raise ValueError(f"{module} imports missing {dep}")
    return data


def build():
    data = modules()
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", r"<\/")
    base = read(ROOT / "source.html")
    if base.count("__MODULES__") != 1:
        raise ValueError("Check the asset and module placeholders in source.html")
    css = "\n".join(read(ROOT / name) for name in ("theme.css", "mission.css", "keep.css", "launch.css", "squad-room.css", "county.css"))
    credits = read(ROOT / "CREDITS.md").replace("</", r"<\/")
    base = base.replace("</body>", f'<script type="text/plain" id="district-credits">\n{credits}\n</script>\n</body>')
    base = base.replace("</style>", css + "\n</style>", 1)
    # The portable copy runs from disk. On Cloudflare serve the JPEGs separately
    # to keep the HTML under the per-file limit and let browsers reuse textures.
    for folder in ("public", "hosted"):
        output = ROOT / folder / "index.html"
        output.parent.mkdir(exist_ok=True)
        # Keep the portable game self-contained. The hosted version streams
        # the same immutable, content-versioned material files on demand.
        field = {}
        field_dir = ASSETS / "field"
        for file in sorted(field_dir.iterdir()):
            if file.suffix not in (".webp", ".bin"):
                continue
            blob = file.read_bytes()
            if folder == "public" or file.name in {"models.bin", "cascades.bin", "stem.bin"}:
                mime = "image/webp" if file.suffix == ".webp" else "application/octet-stream"
                field[file.name] = "data:" + mime + ";base64," + base64.b64encode(blob).decode("ascii")
            else:
                dest = "field/" + file.stem + "-" + hashlib.sha256(blob).hexdigest()[:12] + file.suffix
                (output.parent / "field").mkdir(exist_ok=True)
                (output.parent / dest).write_bytes(blob)
                field[file.name] = "./" + dest
        if folder == "hosted":
            for old in (output.parent / "field").iterdir():
                if old.is_file() and re.fullmatch(r".+-[a-f0-9]{12}\.(webp|bin)", old.name) and "./field/" + old.name not in field.values():
                    old.unlink()
            (output.parent / "field/manifest.json").write_bytes((field_dir / "manifest.json").read_bytes())
        html = base.replace("__FIELD_ASSETS__", json.dumps(field, separators=(",", ":")))
        if folder == "hosted":
            # Standalone comparisons are fetched only on an explicit gallery visit.
            gallery = output.parent / "field-v28"
            gallery.mkdir(exist_ok=True)
            for item in (ROOT / "docs/field-v28").iterdir():
                if item.suffix in (".html", ".jpg"):
                    (gallery / item.name).write_bytes(item.read_bytes())
            (output.parent / "textures").mkdir(exist_ok=True)
            (output.parent / "county.png").write_bytes((ASSETS / "menu/county.png").read_bytes())
            html = html.replace("data:image/png;base64,{{assets/menu/county.png}}", "./county.png")
            def texture(match):
                name = match.group(1)
                blob = (ASSETS / "textures" / name).read_bytes()
                dest = "textures/" + name
                (output.parent / dest).write_bytes(blob)
                return "./" + dest
            html = re.sub(r"data:image/jpeg;base64,\{\{assets/textures/([\w.-]+\.jpg)\}\}", texture, html)
        html = re.sub(r"\{\{(assets/[^{}\n]+)\}\}", asset, html)
        if "{{assets/" in html:
            raise ValueError("Unresolved game asset")
        payload = html.replace("__MODULES__", raw, 1).encode("utf-8")
        if folder == "hosted" and len(payload) >= 25 * 1024 * 1024:
            raise ValueError("Game exceeds the 25 MiB static asset budget")
        output.write_bytes(payload)
        print(f"{folder}: {len(data)} modules, {len(payload)} bytes", flush=True)
    subprocess.run(["node", "server/build-simulation.mjs"], check=True, cwd=ROOT)


if __name__ == "__main__":
    build()
