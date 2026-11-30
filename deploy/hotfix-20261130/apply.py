#!/usr/bin/env python3
"""QRVidea 2026-11-30 hot update: server-side share for images + language fallback.

  site   /site/app/i18n.js                  browser-language fallback
  admin  /usr/share/nginx/html              b-admin dist (/app/ prefixed)
  api    /data/cuplayer-mexico-server/dist  Nest dist (overview-video-share)

Backs up every replaced directory first, verifies public endpoints afterwards,
and restores the backup automatically if verification fails.

    sudo python3 apply.py status
    sudo python3 apply.py apply
    sudo python3 apply.py rollback

Compatible with the server's older python3 (no PEP 563 / 3.7+ syntax).
"""
import argparse
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

RELEASE = "hotfix-20261130"
PROJECT = "qrvidea_monorepo"
BASE = Path("/home/videaadmin/apps/qrvidea")
TARGET = BASE / "releases" / RELEASE
BACKUP = TARGET / "backup"
SOURCE = Path(__file__).resolve().parent

# service -> container dir, needs restart, chown owner
SERVICES = {
    # The site payload only carries i18n.js, so the rest of /site/app is untouched.
    "site": ("/site/app", True, "10001:10001"),
    # admin restarts so the nginx entrypoint injects __VOD_PRIVATE__ runtime config again
    "admin": ("/usr/share/nginx/html", True, None),
    "api": ("/data/cuplayer-mexico-server/dist", True, None),
}

# Public checks run after the update. (name, url, expected status, must contain)
CHECKS = [
    ("site_home", "https://videa.qrveo.com/", 200, b"GTM-NTL9H4KJ"),
    ("admin_app", "https://videa.qrveo.com/app/", 200, b"/app/assets/js/"),
    ("api_captcha", "https://videa.qrveo.com/backend-api/auth/login-captcha", 200, None),
]

SHARE_ENDPOINT = "https://videa.qrveo.com/backend-api/media/overview-video-share"
LOOPBACK = ("127.0.0.1", "localhost", "0.0.0.0", "::1")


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


def share_smoke():
    """Ask for an image upload grant; a loopback storage URL would break phone uploads."""
    payload = json.dumps({"name": "probe.png", "mime": "image/png", "size": 1024}).encode()
    request = urllib.request.Request(SHARE_ENDPOINT, data=payload, method="POST")
    request.add_header("Content-Type", "application/json")
    request.add_header(
        "User-Agent",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/125.0 Safari/537.36",
    )
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            body = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read()[:200].decode("utf-8", "replace")
        return {"ok": False, "detail": "status=%s %s" % (error.code, detail), "public": False}
    except Exception as error:  # noqa: BLE001 - network variance
        return {"ok": False, "detail": "unreachable: %s" % error, "public": False}
    upload = body.get("upload") or {}
    url = str(upload.get("url") or "")
    if not body.get("id") or not url:
        return {"ok": False, "detail": "unexpected payload", "public": False}
    public = not any(token in url for token in LOOPBACK)
    return {"ok": True, "detail": url, "public": public}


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
        for service in ("site", "admin", "api"):
            copy_service(service, mapping)
        print("STEP restart", flush=True)
        for service in ("site", "api", "admin"):
            restart_service(service, mapping)
        if not wait_running(mapping):
            raise RuntimeError("containers did not return to running state")
        print("STEP verify", flush=True)
        env_report(mapping)
        # The api container was just restarted; retry so a cold upstream is not reported as a defect.
        smoke = share_smoke()
        for _ in range(4):
            if smoke["ok"]:
                break
            time.sleep(6)
            smoke = share_smoke()
        print("CHECK     %-12s %s %s" % ("share_grant", "OK" if smoke["ok"] else "FAIL", smoke["detail"]), flush=True)
        if smoke["ok"] and not smoke["public"]:
            print("STORAGE_LOCAL_WARNING: the upload URL points at a loopback host;", flush=True)
            print("  set RUSTFS_PUBLIC_ENDPOINT=https://videa.qrveo.com in the api service", flush=True)
            print("  and VOD_RUSTFS_PUBLIC_ENDPOINT=https://videa.qrveo.com for admin, then restart.", flush=True)
        ok, results = verify()
        state = {"release": RELEASE, "status": "DEPLOYED" if ok else "VERIFY_FAILED",
                 "checks": results, "share_grant": smoke}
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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["status", "apply", "rollback"])
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit("Run with sudo in your own terminal; never paste a password into chat.")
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
