#!/usr/bin/env python3
"""QRVidea 2026-12-01 hot update: retired trial/plan routes + sidebar logo.

  site   /site/app/i18n.js, welcome.html, auth.html, solutions.html,
         solutions.js, faq/index.html       retired route fallback + cache bust
  admin  /usr/share/nginx/html              b-admin dist (logo bundled, not /images)
  nginx  (optional, --nginx)                302 /trial|/plans|/pricing to the home page

    sudo python3 apply.py status
    sudo python3 apply.py apply
    sudo python3 apply.py apply --nginx      # also install the redirect, then reload
    sudo python3 apply.py rollback

Compatible with the server's older python3.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RELEASE = "hotfix-20261201"
PROJECT = "qrvidea_monorepo"
BASE = Path("/home/videaadmin/apps/qrvidea")
TARGET = BASE / "releases" / RELEASE
BACKUP = TARGET / "backup"
SOURCE = Path(__file__).resolve().parent

# service -> container dir, needs restart, chown owner
SERVICES = {
    # The site payload carries only the six files this release touches.
    "site": ("/site/app", True, "10001:10001"),
    # admin restarts so the nginx entrypoint injects __VOD_PRIVATE__ runtime config again
    "admin": ("/usr/share/nginx/html", True, None),
}

# Public checks run after the update. (name, url, expected status, must contain)
CHECKS = [
    ("site_home", "https://videa.qrveo.com/", 200, b"i18n.js?v=20261201-retired-routes"),
    ("admin_app", "https://videa.qrveo.com/app/", 200, b"/app/assets/js/"),
    ("admin_logo", "https://videa.qrveo.com/app/images/qrvidea.svg", 200, None),
]


def run(args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def output(args):
    return subprocess.check_output(args, stderr=subprocess.DEVNULL).decode().strip()


def discover():
    """Map compose service name -> running container name.

    Primary lookup uses the known compose project; if some services are missing
    (historical releases used more than one project name) a global scan fills them in.
    """
    fmt = '{{.Names}}\t{{.Label "com.docker.compose.service"}}\t{{.Label "com.docker.compose.project"}}'

    def scan(filters):
        args = ["docker", "ps", "--format", fmt] + filters
        mapping = {}
        for line in output(args).splitlines():
            parts = line.split("\t")
            if len(parts) < 3:
                continue
            name, service, project = parts[0].strip(), parts[1].strip(), parts[2].strip()
            if service in SERVICES and service not in mapping:
                mapping[service] = name
        return mapping

    mapping = scan(["--filter", "label=com.docker.compose.project=" + PROJECT])
    if len(mapping) < len(SERVICES):
        for service, name in scan([]).items():
            mapping.setdefault(service, name)
    return mapping


def http_check(url, expect, needle, timeout=20):
    request = urllib.request.Request(url)
    # Cloudflare in front of the site challenges default script user agents.
    request.add_header(
        "User-Agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/125.0 Safari/537.36",
    )
    request.add_header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read()
            status = response.status
    except urllib.error.HTTPError as error:
        body = error.read() if hasattr(error, "read") else b""
        status = error.code
    except Exception as error:  # noqa: BLE001 - network variance
        return False, "unreachable: %s" % error
    if status != expect:
        return False, "status=%s expected=%s" % (status, expect)
    if needle is not None and needle not in body:
        return False, "missing marker %r" % needle.decode()
    return True, "status=%s" % status


def env_report(mapping):
    """Print the storage endpoint each tier uses; the phone can only upload to a public host."""
    for service, key in (("api", "RUSTFS_PUBLIC_ENDPOINT"), ("admin", "VOD_RUSTFS_PUBLIC_ENDPOINT")):
        container = mapping.get(service)
        if not container:
            continue
        try:
            value = output(["docker", "exec", container, "printenv", key])
        except subprocess.CalledProcessError:
            value = ""
        print("ENV       %-7s %-28s %s" % (service, key, value or "(unset)"), flush=True)


def do_backup(mapping):
    BACKUP.mkdir(parents=True, exist_ok=True)
    for service, (directory, _restart, _owner) in SERVICES.items():
        container = mapping[service]
        archive = BACKUP / (service + ".tar.gz")
        with archive.open("wb") as stream:
            proc = subprocess.run(
                ["docker", "exec", "-u", "0", container, "tar", "czf", "-", "-C", directory, "."],
                stdout=stream, stderr=subprocess.PIPE,
            )
        if proc.returncode != 0:
            raise RuntimeError("backup failed for %s: %s" % (service, proc.stderr.decode()[:400]))
        if archive.stat().st_size < 1024:
            raise RuntimeError("backup suspiciously small for %s" % service)
        print("BACKED_UP %-7s %8.1f MiB" % (service, archive.stat().st_size / 1048576), flush=True)


def copy_service(service, mapping):
    directory, _restart, owner = SERVICES[service]
    archive = SOURCE / (service + ".tar.gz")
    if not archive.is_file():
        raise RuntimeError("missing payload archive: %s" % archive)
    container = mapping[service]
    # site runs as USER videa with root-owned files, so every write needs uid 0
    run(["docker", "exec", "-u", "0", container, "mkdir", "-p", directory])
    with archive.open("rb") as stream:
        proc = subprocess.run(
            ["docker", "exec", "-i", "-u", "0", container, "tar", "xzf", "-", "-C", directory],
            stdin=stream, stderr=subprocess.PIPE,
        )
    if proc.returncode != 0:
        raise RuntimeError("copy failed for %s: %s" % (service, proc.stderr.decode()[:400]))
    if owner:
        run(["docker", "exec", "-u", "0", container, "chown", "-R", owner, directory])
        run(["docker", "exec", "-u", "0", container, "chmod", "-R", "u+rwX,go+rX", directory])
    print("COPIED    %-7s -> %s:%s" % (service, container, directory), flush=True)


def restart_service(service, mapping):
    _directory, need_restart, _owner = SERVICES[service]
    if not need_restart:
        print("RELOADED  %-7s static files, no restart needed" % service, flush=True)
        return
    container = mapping[service]
    run(["docker", "restart", container], stdout=subprocess.DEVNULL)
    print("RESTARTED %-7s %s" % (service, container), flush=True)


def wait_running(mapping, seconds=90):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        states = {}
        for service, container in mapping.items():
            try:
                states[service] = output(["docker", "inspect", "-f", "{{.State.Running}}", container])
            except subprocess.CalledProcessError:
                states[service] = "false"
        if all(value == "true" for value in states.values()):
            return True
        time.sleep(3)
    return False


def verify(attempts=10, delay=6):
    """Retry each check: restarted containers plus the CDN edge need up to a minute."""
    time.sleep(8)
    results = {}
    for name, url, expect, needle in CHECKS:
        ok, detail = False, "not attempted"
        for _ in range(attempts):
            ok, detail = http_check(url, expect, needle)
            if ok:
                break
            time.sleep(delay)
        results[name] = detail
        print("CHECK     %-12s %s %s" % (name, "OK" if ok else "FAIL", detail), flush=True)
        if not ok:
            return False, results
    return True, results


def write_state(data):
    TARGET.mkdir(parents=True, exist_ok=True)
    path = TARGET / "state.json"
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    path.chmod(0o600)


def restore(mapping):
    failed = []
    for service, (directory, _restart, _owner) in SERVICES.items():
        archive = BACKUP / (service + ".tar.gz")
        if not archive.exists():
            failed.append(service)
            print("RESTORE_SKIPPED %s (no backup)" % service, flush=True)
            continue
        container = mapping[service]
        with archive.open("rb") as stream:
            proc = subprocess.run(
                ["docker", "exec", "-i", "-u", "0", container, "tar", "xzf", "-", "-C", directory],
                stdin=stream, stderr=subprocess.PIPE,
            )
        if proc.returncode != 0:
            failed.append(service)
            print("RESTORE_FAILED %s %s" % (service, proc.stderr.decode()[:300]), flush=True)
            continue
        print("RESTORED  %s" % service, flush=True)
    for service, (_d, need_restart, _o) in SERVICES.items():
        if need_restart:
            subprocess.run(["docker", "restart", mapping[service]], stdout=subprocess.DEVNULL)
    return failed


def status(mapping):
    print("project=%s services=%d" % (PROJECT, len(mapping)), flush=True)
    for service in SERVICES:
        container = mapping.get(service)
        if not container:
            print("  MISSING  %s" % service, flush=True)
            continue
        image = output(["docker", "inspect", "-f", "{{.Config.Image}}", container])
        running = output(["docker", "inspect", "-f", "{{.State.Running}}", container])
        print("  %-7s %-34s running=%-5s image=%s" % (service, container, running, image), flush=True)
    for flag in SERVICES:
        archive = SOURCE / (flag + ".tar.gz")
        size = archive.stat().st_size / 1048576 if archive.is_file() else 0.0
        print("  payload %-7s %.1f MiB %s" % (flag, size, "ok" if archive.is_file() else "MISSING"), flush=True)
    env_report(mapping)
    print("--- public baseline ---", flush=True)
    for name, url, expect, needle in CHECKS:
        ok, detail = http_check(url, expect, needle, timeout=15)
        print("  %-12s %s %s" % (name, "OK" if ok else "FAIL", detail), flush=True)


def apply(mapping):
    if TARGET.exists():
        # Earlier failed attempt: keep its backup for reference instead of blocking a retry.
        archive = TARGET.with_name(TARGET.name + ".prev." + time.strftime("%Y%m%d-%H%M%S"))
        TARGET.rename(archive)
        print("ARCHIVED  previous release dir -> %s" % archive, flush=True)
    missing = [s for s in SERVICES if s not in mapping]
    if missing:
        raise SystemExit("Required containers not running: %s" % ", ".join(missing))
    os.umask(0o077)
    TARGET.mkdir(parents=True, exist_ok=True)
    print("STEP backup", flush=True)
    do_backup(mapping)
    write_state({"release": RELEASE, "status": "BACKED_UP", "services": list(SERVICES)})
    try:
        print("STEP copy", flush=True)
        # Static services first so a bad Node build cannot take the site down first.
        for service in ("site", "admin"):
            copy_service(service, mapping)
        print("STEP restart", flush=True)
        for service in ("site", "admin"):
            restart_service(service, mapping)
        if not wait_running(mapping):
            raise RuntimeError("containers did not return to running state")
        print("STEP verify", flush=True)
        env_report(mapping)
        ok, results = verify()
        state = {"release": RELEASE, "status": "DEPLOYED" if ok else "VERIFY_FAILED",
                 "checks": results}
        write_state(state)
        if not ok:
            raise RuntimeError("public verification failed")
        print("DEPLOYED_OK", flush=True)
    except BaseException as error:
        print("FAILED: %s" % error, flush=True)
        print("ROLLING_BACK", flush=True)
        failed = restore(mapping)
        wait_running(mapping)
        write_state({"release": RELEASE, "status": "ROLLED_BACK",
                     "reason": str(error), "restore_failed": failed})
        if failed:
            print("ROLLBACK_INCOMPLETE: %s" % ", ".join(failed), flush=True)
        else:
            print("ROLLED_BACK: previous files restored", flush=True)
        raise


def rollback(mapping):
    if not (BACKUP / "site.tar.gz").exists():
        raise SystemExit("No backup found under %s" % BACKUP)
    failed = restore(mapping)
    wait_running(mapping)
    ok, results = verify()
    write_state({"release": RELEASE, "status": "ROLLED_BACK",
                 "restore_failed": failed, "checks": results})
    print("ROLLBACK_DONE restore_failed=%s checks_ok=%s" % (failed or "none", ok), flush=True)
    if failed:
        raise SystemExit("Restore incomplete for: %s" % ", ".join(failed))


# ---------------------------------------------------------------- nginx routes

NGINX_CONF_DIR = Path("/etc/nginx/conf.d")
NGINX_MAIN = Path("/etc/nginx/nginx.conf")
FRAGMENT = NGINX_CONF_DIR / "qrvidea-retired-routes.conf"
INCLUDE_LINE = "    include " + str(FRAGMENT) + ";"
NGINX_BACKUP = BACKUP / "nginx"


def nginx_binary():
    for candidate in ("/usr/sbin/nginx", "/usr/bin/nginx"):
        if Path(candidate).is_file():
            return candidate
    return shutil.which("nginx")


def candidate_confs():
    files = []
    if NGINX_CONF_DIR.is_dir():
        files.extend(sorted(NGINX_CONF_DIR.glob("*.conf")))
    if NGINX_MAIN.is_file():
        files.append(NGINX_MAIN)
    return [path for path in files if path.is_file()]


BLOCK_START = re.compile(r"(?m)^[ \t]*server[ \t]*\{")


def locate_insert(text):
    """Return (position, line_no) right after the https server block of the domain."""
    marker = text.find("videa.qrveo.com")
    if marker < 0:
        return None
    starts = [match for match in BLOCK_START.finditer(text) if match.end() <= marker]
    if not starts:
        return None
    start = starts[-1]
    following = BLOCK_START.search(text, start.end())
    end = following.start() if following else len(text)
    segment = text[start.end():end]
    if "videa.qrveo.com" not in segment:
        return None
    listens = [line.strip() for line in segment.splitlines() if re.match(r"listen\b", line.strip())]
    if listens and not any("443" in line for line in listens):
        return None
    position = start.end()
    return position, text.count("\n", 0, position) + 1


def nginx_preview():
    binary = nginx_binary()
    print("nginx binary: %s" % (binary or "NOT FOUND"), flush=True)
    if not binary:
        print("  nginx runs inside a container here; edit the gateway config manually.", flush=True)
        return None
    for path in candidate_confs():
        text = path.read_text(encoding="utf-8", errors="replace")
        if "videa.qrveo.com" not in text:
            continue
        hit = locate_insert(text)
        if INCLUDE_LINE.strip() in text:
            print("%s: redirect already included" % path, flush=True)
            return None
        if hit is None:
            print("%s: mentions the domain but no 443 server block found" % path, flush=True)
            continue
        position, line_no = hit
        print("%s: insert at line %d" % (path, line_no), flush=True)
        context = text[position:position + 220].splitlines()[:4]
        for row in context:
            print("    | " + row, flush=True)
        return path, position
    print("no suitable server block found; nothing changed", flush=True)
    return None


def nginx_apply():
    preview = nginx_preview()
    if not preview:
        return 1
    path, position = preview
    binary = nginx_binary()
    NGINX_BACKUP.mkdir(parents=True, exist_ok=True)
    shutil.copy2(str(path), str(NGINX_BACKUP / path.name))
    text = path.read_text(encoding="utf-8")
    updated = text[:position] + "\n" + INCLUDE_LINE + text[position:]
    FRAGMENT.write_text((SOURCE / "retired-commercial-routes.conf").read_text(encoding="utf-8"))
    path.write_text(updated, encoding="utf-8")
    test = subprocess.run([binary, "-t"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    print(test.stdout.decode("utf-8", "replace").strip(), flush=True)
    if test.returncode != 0:
        shutil.copy2(str(NGINX_BACKUP / path.name), str(path))
        print("NGINX_TEST_FAILED: restored %s, reload skipped" % path, flush=True)
        return 1
    reload_result = subprocess.run([binary, "-s", "reload"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    print(reload_result.stdout.decode("utf-8", "replace").strip(), flush=True)
    if reload_result.returncode != 0:
        print("NGINX_RELOAD_FAILED: config kept, reload manually", flush=True)
        return 1
    print("NGINX_ROUTES_APPLIED", flush=True)
    return 0


def nginx_rollback():
    if not NGINX_BACKUP.is_dir():
        print("no nginx backup under %s" % NGINX_BACKUP, flush=True)
        return 1
    binary = nginx_binary()
    for saved in NGINX_BACKUP.glob("*.conf"):
        target = NGINX_CONF_DIR / saved.name
        if target.is_file():
            shutil.copy2(str(target), str(saved.with_suffix(".conf.current")))
        shutil.copy2(str(saved), str(target))
        print("RESTORED %s" % target, flush=True)
    if FRAGMENT.is_file():
        FRAGMENT.unlink()
    if binary:
        test = subprocess.run([binary, "-t"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        print(test.stdout.decode("utf-8", "replace").strip(), flush=True)
        if test.returncode == 0:
            subprocess.run([binary, "-s", "reload"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("NGINX_ROUTES_ROLLED_BACK", flush=True)
    return 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["status", "apply", "rollback", "routes"])
    parser.add_argument("--apply", action="store_true", help="routes: write the redirect")
    parser.add_argument("--rollback", action="store_true", help="routes: undo the redirect")
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit("Run with sudo in your own terminal; never paste a password into chat.")
    if args.action == "routes":
        if args.rollback:
            raise SystemExit(nginx_rollback())
        if args.apply:
            raise SystemExit(nginx_apply())
        raise SystemExit(nginx_preview() or 0)
    mapping = discover()
    if not mapping:
        raise SystemExit("No containers found for project %s" % PROJECT)
    if args.action == "status":
        status(mapping)
    elif args.action == "apply":
        apply(mapping)
    else:
        rollback(mapping)


if __name__ == "__main__":
    main()
