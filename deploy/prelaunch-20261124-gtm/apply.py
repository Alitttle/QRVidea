#!/usr/bin/env python3
"""Install the Google Tag Manager snippet (GTM-NTL9H4KJ) on the running a-site container.

The site is baked into the image at /site/app, so this is a controlled hot patch: the
pages and the CSP line are edited *in place* inside the container (see gtm_patch.py),
the container is restarted, verified, and the previous files are kept for `rollback`.

Deliberately no file is copied from the repository: the deployed image is older than
HEAD, so a whole-file copy would push unreleased front-end work to production.

Usage on the production host (sudo for the docker socket):

    sudo python3 apply.py status
    sudo python3 apply.py apply
    sudo python3 apply.py rollback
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
HERE = Path(__file__).resolve().parent
PATCHER = HERE / "gtm_patch.py"
RELEASE_DIR = Path("/home/videaadmin/apps/qrvidea/releases/gtm-20261124")
CONTAINER_PATCHER = "/tmp/gtm_patch.py"

PAGES = (
    "welcome.html",
    "index.html",
    "auth.html",
    "recover.html",
    "solutions.html",
    "viewer.html",
    "privacy.html",
    "terms.html",
    "faq/index.html",
)
TARGETS = PAGES + ("server.py",)
CHECK_PATHS = ("/", "/login", "/faq")


def run(*args: str, check: bool = True) -> str:
    result = subprocess.run(args, capture_output=True, text=True)
    if check and result.returncode != 0:
        raise SystemExit(f"command failed: {' '.join(args)}\n{result.stderr.strip()}")
    return (result.stdout or "").strip()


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
    matches = [row for row in docker_ps() if container_has_app(row["name"])]
    if len(matches) == 1:
        return matches[0]["name"]
    listing = "\n".join(f"  {r['name']}  ({r['image']})" for r in docker_ps())
    if not matches:
        raise SystemExit(f"no container carries {CONTAINER_APP_DIR}/server.py; running:\n{listing}")
    names = ", ".join(r["name"] for r in matches)
    raise SystemExit(f"several candidates ({names}); pass --container. Running:\n{listing}")


def container_port(container: str) -> int:
    value = run("docker", "exec", container, "printenv", "QRVEO_PORT", check=False)
    return int(value) if value.isdigit() else 8765


def container_http(container: str, path: str, port: int) -> tuple[int, str, bool]:
    code = (
        "import urllib.request\n"
        "try:\n"
        "    r = urllib.request.urlopen('http://127.0.0.1:%d%s', timeout=10)\n"
        "    body = r.read().decode('utf-8', 'replace')\n"
        "    print('STATUS', r.status)\n"
        "    print('CSP', r.headers.get('Content-Security-Policy') or '')\n"
        "    print('GTM', 'GTM-NTL9H4KJ' in body)\n"
        "except Exception as error:\n"
        "    print('STATUS 0')\n"
        "    print('CSP ')\n"
        "    print('GTM False')\n"
        "    print('ERR', error)\n" % (port, path)
    )
    raw = run("docker", "exec", container, "python3", "-c", code, check=False)
    status, csp, gtm = 0, "", False
    for line in raw.splitlines():
        if line.startswith("STATUS "):
            value = line[7:].strip()
            status = int(value) if value.isdigit() else 0
        elif line.startswith("CSP "):
            csp = line[4:].strip()
        elif line.startswith("GTM "):
            gtm = line[4:].strip() == "True"
    return status, csp, gtm


def check(container: str, port: int, expect_gtm: bool) -> tuple[bool, list[str]]:
    lines: list[str] = []
    ok = True
    for path in CHECK_PATHS:
        status, csp, gtm = container_http(container, path, port)
        good = status == 200 and gtm == expect_gtm and ("googletagmanager.com" in csp) == expect_gtm
        ok = ok and good
        lines.append(
            f"{path}: status={status} gtm={gtm} csp_google={'googletagmanager.com' in csp} "
            f"{'OK' if good else 'MISMATCH'}"
        )
        if path == CHECK_PATHS[0]:
            lines.append(f"  CSP: {csp[:300]}")
    return ok, lines


def wait_until(container: str, port: int, expect_gtm: bool, attempts: int = 20) -> tuple[bool, list[str]]:
    lines: list[str] = []
    for _ in range(attempts):
        time.sleep(3)
        ok, lines = check(container, port, expect_gtm)
        if ok:
            return True, lines
    return False, lines


def write_state(action: str, container: str, ok: bool, detail: str) -> None:
    RELEASE_DIR.mkdir(parents=True, exist_ok=True)
    path = RELEASE_DIR / "state.json"
    state = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    state[action] = {
        "container": container,
        "at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "ok": ok,
        "detail": detail,
    }
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    path.chmod(0o600)


def existing_targets(container: str) -> list[str]:
    present = []
    for name in TARGETS:
        probe = subprocess.run(
            ["docker", "exec", container, "/bin/sh", "-c", f"test -f {CONTAINER_APP_DIR}/{name}"],
            capture_output=True,
            text=True,
        )
        if probe.returncode == 0:
            present.append(name)
    return present


def backup(container: str) -> Path:
    target = RELEASE_DIR / "backup"
    if (target / "server.py").is_file():
        print(f"backup already present, keeping the original: {target}")
        return target
    target.mkdir(parents=True, exist_ok=True)
    names = existing_targets(container)
    for name in names:
        dest = target / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        run("docker", "cp", f"{container}:{CONTAINER_APP_DIR}/{name}", str(dest))
    (target / "files.json").write_text(json.dumps(names, indent=2), encoding="utf-8")
    print(f"backed up {len(names)} files to {target}")
    return target


def run_patcher(container: str, dry_run: bool) -> dict:
    run("docker", "cp", str(PATCHER), f"{container}:{CONTAINER_PATCHER}")
    args = ["docker", "exec", "-u", "0", container, "python3", CONTAINER_PATCHER, CONTAINER_APP_DIR]
    if dry_run:
        args.append("--dry-run")
    raw = run(*args, check=False)
    line = next((row for row in raw.splitlines() if row.startswith("{")), "")
    if not line:
        raise SystemExit(f"patcher produced no report:\n{raw}")
    return json.loads(line)


def restore(container: str) -> None:
    target = RELEASE_DIR / "backup"
    if not (target / "server.py").is_file():
        raise SystemExit(f"no backup at {target}")
    for name in json.loads((target / "files.json").read_text(encoding="utf-8")):
        run("docker", "cp", str(target / name), f"{container}:{CONTAINER_APP_DIR}/{name}")


def command_apply(container: str, port: int) -> int:
    print("== 1/4 backup current files")
    backup(container)

    print("== 2/4 dry run (validate only, nothing written)")
    dry = run_patcher(container, dry_run=True)
    print(json.dumps(dry, ensure_ascii=False, indent=2))
    if not dry.get("ok"):
        print("dry run refused to patch; container untouched")
        write_state("dry-run", container, False, str(dry.get("error", "")))
        return 1
    if not dry.get("pages") and dry.get("server") == "already patched":
        print("container already carries the snippet; nothing to do")
        write_state("apply", container, True, "already patched")
        print("GTM_ALREADY_INSTALLED")
        return 0

    print("== 3/4 write patch and restart the container")
    result = run_patcher(container, dry_run=False)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not result.get("ok"):
        print("patch failed; container untouched")
        write_state("apply", container, False, str(result.get("error", "")))
        return 1
    run("docker", "restart", container)

    print("== 4/4 health check inside the container")
    ok, lines = wait_until(container, port, expect_gtm=True)
    print("\n".join(lines))
    if not ok:
        print("verification failed; restoring the backup and restarting")
        restore(container)
        run("docker", "restart", container)
        recovered, recovery_lines = wait_until(container, port, expect_gtm=False)
        print("\n".join(recovery_lines))
        write_state("apply", container, False, "verification failed, backup restored")
        print("GTM_APPLY_VERIFY_FAILED")
        return 0 if recovered else 1

    write_state("apply", container, True, "pages patched, container restarted")
    print("GTM_APPLIED")
    return 0


def command_rollback(container: str, port: int) -> int:
    print("== restoring backups and restarting")
    restore(container)
    run("docker", "restart", container)
    ok, lines = wait_until(container, port, expect_gtm=False)
    print("\n".join(lines))
    write_state("rollback", container, ok, "previous files restored")
    print("GTM_ROLLED_BACK" if ok else "GTM_ROLLBACK_VERIFY_FAILED")
    return 0 if ok else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("apply", "rollback", "status"))
    parser.add_argument("--container", default="", help="container name or id")
    args = parser.parse_args()

    if shutil.which("docker") is None:
        raise SystemExit("docker is not available on this host")
    if not PATCHER.is_file():
        raise SystemExit(f"missing patcher next to this script: {PATCHER}")

    container = pick_container(args.container)
    port = container_port(container)
    print(f"container: {container}  port: {port}")
    if not container_has_app(container):
        raise SystemExit(f"{container} does not contain {CONTAINER_APP_DIR}/server.py")

    if args.action == "status":
        ok, lines = check(container, port, expect_gtm=True)
        print("\n".join(lines))
        print("GTM_PRESENT" if ok else "GTM_NOT_PRESENT")
        return 0 if ok else 1
    if args.action == "rollback":
        return command_rollback(container, port)
    return command_apply(container, port)


if __name__ == "__main__":
    sys.exit(main())
