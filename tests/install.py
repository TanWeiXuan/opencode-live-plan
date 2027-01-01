"""Exercise the release scripts with local assets instead of network requests."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import sys

root = Path(__file__).resolve().parents[1]
powershell = sys.argv[1] in ("pwsh", "powershell")
name = "install.ps1" if powershell else "install.sh"
with tempfile.TemporaryDirectory(prefix="plan test ") as tmp:
    home = Path(tmp).resolve()
    env = dict(os.environ, HOME=str(home), USERPROFILE=str(home),
               XDG_CONFIG_HOME=str(home / ".config"), XDG_STATE_HOME=str(home / ".state"),
               XDG_DATA_HOME=str(home / ".data"), XDG_CACHE_HOME=str(home / ".cache"),
               OPENCODE_DISABLE_AUTOUPDATE="1", OPENCODE_DISABLE_MODELS_FETCH="1")
    for k in ["OPENCODE_CONFIG", "OPENCODE_CONFIG_DIR", "OPENCODE_CONFIG_CONTENT"]:
        env.pop(k, None)
    paths = subprocess.check_output(["opencode", "debug", "paths"], cwd=home, env=env, text=True)
    config = Path(next(s.split(None, 1)[1] for s in paths.splitlines() if s.startswith("config ")))
    assert home in config.resolve().parents, config
    config.mkdir(parents=True, exist_ok=True)
    folder = config / "plugins" / "live-plan"
    settings = config / "opencode.jsonc"
    original = b'{"update":"disable"}\n'
    settings.write_bytes(original)
    shutil.copytree(root / "dist", home / "release")
    script = (home / "release" / name).read_text()
    if powershell:
        script = script.replace('Invoke-WebRequest -UseBasicParsing -Uri "$base/$name" -OutFile',
                                'Copy-Item -LiteralPath (Join-Path "release" $name) -Destination')
        command = [sys.argv[1], "-NoProfile", "-NonInteractive", "-File", str(home / name)]
    else:
        script = script.replace('curl --proto \'=https\' --proto-redir \'=https\' --retry 2 -fsSL "$base/$name" -o',
                                'cp "release/$name"')
        command = ["bash", str(home / name)]
    assert script != (home / "release" / name).read_text()
    (home / name).write_text(script)

    def run(action, ok=True):
        result = subprocess.run(command + [action], env=env, cwd=home, capture_output=True, text=True)
        assert (result.returncode == 0) == ok, (result.stdout, result.stderr)

    run("install")
    for src in (root / "src").iterdir():
        assert (folder / src.name).read_bytes() == src.read_bytes()
    (folder / "custom").write_text("keep")
    sums = home / "release" / "SHA256SUMS"
    sums.write_text("0" * 64 + "  opencode-live-plan-v1.0.0.zip\n")
    run("update", False)
    assert (folder / "custom").exists()
    shutil.copyfile(root / "dist" / "SHA256SUMS", sums)
    run("update")
    assert any(p.read_text() == "keep" for p in (config / "backups").rglob("custom"))
    run("install")
    run("uninstall")
    run("uninstall")
    assert not folder.exists() and settings.read_bytes() == original
    settings.write_text('{"plugins":["github:TanWeiXuan/opencode-live-plan#v1.0.0"]}')
    run("install", False)
    assert not folder.exists()
    settings.write_bytes(original)
    folder.mkdir()
    (folder / "unrelated").touch()
    run("install", False)
    run("uninstall", False)
    assert (folder / "unrelated").exists()
    print(name, "passed")
