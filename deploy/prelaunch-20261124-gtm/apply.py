#!/usr/bin/env python3
"""Install the Google Tag Manager snippet (GTM-NTL9H4KJ) on the running a-site container.

The site files are baked into the image at /site/app, so this is a controlled hot patch:
copy the changed files into the container, restart it, verify, and keep a backup that
`rollback` can restore. The next image-based release replaces these files again.

Usage (on the production host, sudo required for the docker socket):

    sudo python3 apply.py --source /path/to/apps/a-site/app apply
    sudo python3 apply.py rollback
    sudo python3 apply.py status
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

CONTAINER_APP_DIR = "/site/app"
RELEASE_DIR = Path("/home/videaadmin/apps/qrvidea/releases/gtm-20261124")
# Container id / file mtime must allow the unprivileged app user (uid 10001 in the image).
CONTAINER_UID = "10001:10001"

FILES = (
    "server.py",
    "index.html",
    "welcome.html",
    "auth.html",
    "recover.html",
    "solutions.html",
    "viewer.html",
    "privacy.html",
    "terms.html",
    "faq/index.html",
)

TAG_MARKERS = (
    'gtm.js?id=GTM-NTL9H4KJ',
    "SITE_HTML_POLICY",
)


def run(*args: str, check: bool = True, quiet: bool = False) -> str:
    result = subprocess.run(args, capture_output=True, text=True)
    if check and result.returncode != 0:
        raise SystemExit(f"command failed: {' '.join(args)}\n{result.stderr.strip()}")
    return "" if quiet else (result.stdout or "").strip()


def docker_ps() -> list[dict[str, str]]:
    rows = run("docker", "ps", "--format", "{{.ID}}\t{{.Names}}\t{{.Image}}")
    out = []
    for line in rows.splitlines():
        parts = line.split("\t")
        if len(parts) == 3:
            out.append({"id": parts[0], "name": parts[1], "image": parts[2]})
    return out


def container_has_app(container: str) -> bool:
    probe = subprocess.run(
        ["docker", "exec", container, "/bin/sh", "-c", f"test -f {CONTAINER_APP_DIR}/server.py"],
        capture_output=True,
        text=True,
    )
    return probe.returncode == 0


def pick_container(explicit: str) -> str:
    if explicit:
        return explicit
    # Match by content: only the a-site image carries /site/app/server.py.
    matches = [row for row in docker_ps() if container_has_app(row["name"])]
    if len(matches) == 1:
        return matches[0]["name"]
    listing = "\n".join(f"  {r['name']}  ({r['image']})" for r in docker_ps())
    if not matches:
        raise SystemExit(f"no container carries {CONTAINER_APP_DIR}/server.py; running:\n{listing}")
    names = ", ".join(r["name"] for r in matches)
    raise SystemExit(f"several candidates ({names}); pass --container. Running:\n{listing}")


def container_http(container: str, path: str) -> tuple[int, str]:
    code = (
        "import urllib.request,sys\n"
        "try:\n"
        "    r=urllib.request.urlopen('http://127.0.0.1:8765%s',timeout=10)\n"
        "    body=r.read().decode('utf-8','replace')\n"
        "    print(r.status); print('CSP:'+str(r.headers.get('Content-Security-Policy'))[:400]); print('GTM:'+str('GTM-NTL9H4KJ' in body))\n"
        "except Exception as e:\n"
        "    print('ERR', e); sys.exit(1)\n" % path
    )
    out = run("docker", "exec", container, "python3", "-c", code, check=False)
    numbers = [line for line in out.splitlines() if line.isdigit()]
    return (int(numbers[0]) if numbers else 0), out


def wait_healthy(container: str, attempts: int = 20) -> bool:
    for _ in range(attempts):
        time.sleep(3)
        status, out = container_http(container, "/")
        if status == 200 and "GTM:True" in out:
            return True
    return False


def backup(container: str) -> Path:
    target = RELEASE_DIR / "backup"
    if target.exists():
        print(f"backup already present, keeping it: {target}")
        return target
    target.mkdir(parents=True)
    for name in FILES:
        dest = target / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        run("docker", "cp", f"{container}:{CONTAINER_APP_DIR}/{name}", str(dest))
    print(f"backed up {len(FILES)} files to {target}")
    return target


def copy_into_container(container: str, source: Path) -> None:
    missing = [name for name in FILES if not (source / name).is_file()]
    if missing:
        raise SystemExit(f"source is missing: {', '.join(missing)}")
    for name in FILES:
        run("docker", "cp", str(source / name), f"{container}:{CONTAINER_APP_DIR}/{name}")
    # The image runs as the unprivileged videa user, so ownership fixes need uid 0.
    run("docker", "exec", "-u", "0", container, "chown", CONTAINER_UID, *[f"{CONTAINER_APP_DIR}/{n}" for n in FILES])
    run("docker", "exec", "-u", "0", container, "chmod", "0644", *[f"{CONTAINER_APP_DIR}/{n}" for n in FILES])


def verify_source(source: Path) -> None:
    for name in FILES:
        text = (source / name).read_text(encoding="utf-8")
        if name == "server.py":
            if TAG_MARKERS[1] not in text:
                raise SystemExit("server.py in source does not contain SITE_HTML_POLICY")
            continue
        if TAG_MARKERS[0] not in text:
            raise SystemExit(f"{name} in source does not contain the GTM container id")


def write_state(container: str, action: str, ok: bool, detail: str) -> None:
    RELEASE_DIR.mkdir(parents=True, exist_ok=True)
    path = RELEASE_DIR / "state.json"
    state = {}
    if path.is_file():
        state = json.loads(path.read_text(encoding="utf-8"))
    state[action] = {
        "container": container,
        "at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "ok": ok,
        "detail": detail,
    }
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    path.chmod(0o600)


def report(container: str) -> bool:
    ok = True
    for path in ("/", "/login", "/faq"):
        status, out = container_http(container, path)
        print(f"--- {path} ---\n{out}")
        ok = ok and status == 200 and "GTM:True" in out and "googletagmanager.com" in out
    return ok


def command_apply(container: str, source: Path) -> int:
    verify_source(source)
    backup(container)
    copy_into_container(container, source)
    run("docker", "restart", container)
    ok = wait_healthy(container)
    report(container)
    write_state(container, "apply", ok, "container restarted with GTM files")
    print("GTM_APPLIED" if ok else "GTM_APPLY_VERIFY_FAILED")
    return 0 if ok else 1


def command_rollback(container: str) -> int:
    target = RELEASE_DIR / "backup"
    if not target.is_dir():
        raise SystemExit(f"no backup at {target}")
    copy_into_container(container, target)
    run("docker", "restart", container)
    ok = False
    for _ in range(20):
        time.sleep(3)
        status, _out = container_http(container, "/")
        if status == 200:
            ok = True
            break
    report(container)
    write_state(container, "rollback", ok, "previous files restored")
    print("GTM_ROLLED_BACK" if ok else "GTM_ROLLBACK_VERIFY_FAILED")
    return 0 if ok else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("apply", "rollback", "status"))
    parser.add_argument("--container", default="", help="container name or id")
    parser.add_argument("--source", default="", help="directory containing the updated site/app files")
    args = parser.parse_args()

    if shutil.which("docker") is None:
        raise SystemExit("docker is not available on this host")

    container = pick_container(args.container)
    print(f"container: {container}")
    if not container_has_app(container):
        raise SystemExit(f"{container} does not contain {CONTAINER_APP_DIR}/server.py")

    if args.action == "status":
        return 0 if report(container) else 1
    if args.action == "rollback":
        return command_rollback(container)
    if not args.source:
        raise SystemExit("apply needs --source pointing at the updated apps/a-site/app directory")
    return command_apply(container, Path(args.source).resolve())


if __name__ == "__main__":
    sys.exit(main())
