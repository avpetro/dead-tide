"""Build the single-file game and its matching Cloudflare simulation."""
import base64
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
    for module, code in data.items():
        for dep in re.findall(r"""^import .*? from ['"]([^'"]+)['"]""", code, re.M):
            if dep not in data:
                raise ValueError(f"{module} imports missing {dep}")
    return data


def build():
    data = modules()
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", r"<\/")
    base = re.sub(r"\{\{(assets/[^{}\n]+)\}\}", asset, read(ROOT / "source.html"))
    if "{{assets/" in base or base.count("__MODULES__") != 1:
        raise ValueError("Check the asset and module placeholders in source.html")
    css = "\n".join(read(ROOT / name) for name in ("theme.css", "mission.css"))
    credits = read(ROOT / "CREDITS.md").replace("</", r"<\/")
    base = base.replace("</body>", f'<script type="text/plain" id="district-credits">\n{credits}\n</script>\n</body>')
    html = base.replace("</style>", css + "\n</style>", 1).replace("__MODULES__", raw, 1)
    payload = html.encode("utf-8")
    if len(payload) >= 25 * 1024 * 1024:
        raise ValueError("Game exceeds the 25 MiB static asset budget")
    output = ROOT / "public" / "index.html"
    output.parent.mkdir(exist_ok=True)
    output.write_bytes(payload)
    print(f"Client: {len(data)} modules, {len(payload)} bytes", flush=True)
    subprocess.run(["node", "server/build-simulation.mjs"], check=True, cwd=ROOT)


if __name__ == "__main__":
    build()
