"""Create the four release assets from a clean checkout using Python 3."""
import hashlib
import json
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
dist.mkdir(exist_ok=True)
version = json.loads((root / "package.json").read_text())["version"]
archive = dist / f"opencode-live-plan-v{version}.zip"
with zipfile.ZipFile(archive, "w") as z:
    for path in ("src/index.ts", "src/plan.ts", "src/tui.tsx", "LICENSE"):
        z.writestr(zipfile.ZipInfo("live-plan/" + Path(path).name), (root / path).read_bytes())
assets = [archive]
for name in ("install.sh", "install.ps1"):
    script = (root / "scripts" / name).read_bytes()
    if version.encode() not in script:
        raise ValueError(f"Check the version in {name}")
    (dist / name).write_bytes(script)
    assets.append(dist / name)
(dist / "SHA256SUMS").write_bytes("".join(
    f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n" for p in assets
).encode())
