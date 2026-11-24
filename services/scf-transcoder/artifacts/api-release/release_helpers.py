#!/usr/bin/env python3
"""Versioned partial release; run on the target host with sudo after upload."""
import argparse
import gzip
import hashlib
import http.client
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import secrets
import shutil
import subprocess
import tarfile
import tempfile
import time
import urllib.error
import urllib.request

RELEASE = "prelaunch-20261112-r2"
BASE = Path("/home/videaadmin/apps/qrvidea")
OLD = BASE / "releases/github-d2cfaa5-r1"
INCOMING = BASE / "incoming" / RELEASE
TARGET = BASE / "releases" / RELEASE
SERVICES = ("api", "admin", "front", "player", "site", "nginx-vod", "worker", "encoder-worker")
IMAGE_SERVICES = {"api": "api", "admin": "admin", "watch": "front", "player": "player",
                  "site": "site", "hls": "nginx-vod", "encoder": "encoder-worker"}
NGINX_FILES = [Path("/etc/nginx/conf.d/videa-https.conf"),
               Path("/etc/nginx/conf.d/videa-loopback.conf")]


def run(args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def output(args):
    return subprocess.check_output(args, stderr=subprocess.DEVNULL).decode()


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2) + "\n")
    path.chmod(0o600)


def inspect_project():
    ids = output(["docker", "ps", "-aq", "--filter", "label=com.docker.compose.project=qrvidea_monorepo"]).split()
    items = json.loads(output(["docker", "inspect", *ids])) if ids else []
    return {x["Config"]["Labels"]["com.docker.compose.service"]: x for x in items}


def resolve_paths(config):
    """Keep existing named volumes and resolve original relative bind/secret paths."""
    config["name"] = "qrvidea_monorepo"
    for service in config["services"].values():
        service["env_file"] = [str(PurePosixPath(OLD.as_posix()) / p) if not PurePosixPath(p).is_absolute() else p
                               for p in service.get("env_file", [])]
        mounts = []
        for mount in service.get("volumes", []):
            source, rest = mount.split(":", 1)
            if source.startswith("."):
                source = posixpath.normpath(str(PurePosixPath(OLD.as_posix()) / source))
            mounts.append(source + ":" + rest)
        if mounts:
            service["volumes"] = mounts
    return config


def patch_nginx(text, upload_block):
    pattern = r"    location ~ \^/\(vod-upload\|vod-mp4\|vod-material\)\(/\|\$\) \{\s*return 403;\s*\}"
    result, count = re.subn(pattern, lambda _: upload_block.rstrip(), text)
    if count != 1:
        raise ValueError("Unexpected storage location; refusing a blind gateway edit")
    hls = "    location ^~ /hls/ {\n"
    if result.count(hls) != 1:
        raise ValueError("Unexpected HLS location")
    return result.replace(hls, hls + '        proxy_set_header X-QRVeo-Media-Internal "";\n')


def compose(path, *args):
    run(["docker", "compose", "--project-name", "qrvidea_monorepo", "--env-file", str(OLD / "images.next.env"),
         "--env-file", str(OLD / ".app.env"), "-f", str(path), "--profile", "maintenance", "--profile", "encode", *args],
        stdout=subprocess.DEVNULL)


def http_status(url, method="GET"):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method=method), timeout=10) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code
    except (OSError, http.client.HTTPException):
        return 0


def wait_http(url, expected=200, seconds=120):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if http_status(url) == expected:
            return
        time.sleep(3)
    raise RuntimeError("Health check failed: " + url)


def mc(script, backup):
    run(["docker", "run", "--rm", "--network", "qrvidea_exp2gb_experiment",
         "--env-file", str(OLD / ".app.env"), "-v", str(backup) + ":/backup:Z",
         "--entrypoint", "/bin/sh", "vod-private/s3mc:0.0.60", "-ec",
         'mc alias set live http://rustfs:9000 "$RUSTFS_ACCESS_KEY" "$RUSTFS_SECRET_KEY" >/dev/null; ' + script],
        stdout=subprocess.DEVNULL)


def policy_restore_command(directory):
    commands = []
    for bucket in ("vod-upload", "vod-mp4", "vod-material"):
        policy = json.loads((directory / (bucket + ".json")).read_text())
        if policy == {}:
            # mc get-json emits {} for an absent policy; set-json rejects this.
            commands.append("mc anonymous set none live/" + bucket + " >/dev/null")
        elif policy.get("Version") == "2012-10-17" and "Statement" in policy:
            commands.append("mc anonymous set-json /backup/" + bucket + ".json live/" + bucket + " >/dev/null")
        else:
            raise ValueError("Unsupported saved bucket policy: " + bucket)
    return "; ".join(commands)


def backup_mysql(directory):
    ids = output(["docker", "ps", "-q", "--filter", "label=com.docker.compose.project=qrvidea_exp2gb",
                  "--filter", "label=com.docker.compose.service=mysql"]).split()
    if len(ids) != 1:
        raise RuntimeError("Expected exactly one foundation MySQL container")
    command = 'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysqldump -uroot --single-transaction --routines --triggers --events --hex-blob --no-tablespaces --set-gtid-purged=OFF --databases cuplayer polyv polyv_analytics'
    with (directory / "mysql.sql.gz").open("wb") as raw:
        with gzip.GzipFile(fileobj=raw, mode="wb", compresslevel=3) as zipped:
            with subprocess.Popen(["docker", "exec", ids[0], "sh", "-ec", command], stdout=subprocess.PIPE) as process:
                shutil.copyfileobj(process.stdout, zipped)
                if process.wait() != 0:
                    raise RuntimeError("Database backup failed")
    with gzip.open(directory / "mysql.sql.gz", "rb") as stream:
        if b"CREATE TABLE" not in stream.read():
            raise RuntimeError("Database backup is empty")


def check_schema():
    query = "SELECT CONCAT(TABLE_NAME, '.', COLUMN_NAME) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='cuplayer' AND ((TABLE_NAME='video_column' AND COLUMN_NAME IN ('appearance_style','anti_record_config')) OR (TABLE_NAME='notification_log' AND COLUMN_NAME='status'))"
    text = output(["docker", "exec", "qrvidea_exp2gb-mysql-1", "sh", "-ec",
                   'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql -uroot -N -B -e "$1"', "preflight", query])
    if set(text.split()) != {"video_column.appearance_style", "video_column.anti_record_config", "notification_log.status"}:
        raise RuntimeError("Required schema differs; no automatic DDL is permitted")
    query = "SELECT CONCAT(TABLE_SCHEMA,'.',TABLE_NAME) FROM information_schema.TABLES WHERE ENGINE='InnoDB' AND ((TABLE_SCHEMA='cuplayer' AND TABLE_NAME IN ('user','billing_payment_order')) OR (TABLE_SCHEMA='polyv' AND TABLE_NAME IN ('user_config_item','available_traffic','space_stat')))"
    text = output(["docker", "exec", "qrvidea_exp2gb-mysql-1", "sh", "-ec",
                   'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql -uroot -N -B -e "$1"', "preflight", query])
    if set(text.split()) != {"cuplayer.user", "cuplayer.billing_payment_order", "polyv.user_config_item", "polyv.available_traffic", "polyv.space_stat"}:
        raise RuntimeError("Trial/billing/stat tables differ; no automatic DDL is permitted")


def runtime_config_differences(actual, expected):
    """Compare runtime semantics across Docker's null/empty serialization variants."""
    def canonical(key, value):
        if key == "Env":
            return dict(item.split("=", 1) for item in (value or []))
        if key in ("Cmd", "Entrypoint"):
            return value or []
        if key in ("User", "WorkingDir"):
            return value or ""
        if key in ("Volumes", "ExposedPorts", "Healthcheck"):
            return value or {}
        return value

    return [key for key, value in expected.items()
            if canonical(key, actual.get(key)) != canonical(key, value)]


def assemble_runtime_artifacts():
    """Only unpack compiled outputs onto verified existing runtime images. No installs."""
    images = json.loads((INCOMING / "patch-images.json").read_text())
    bases = {}
    for image in images:
        info = json.loads(output(["docker", "image", "inspect", image["base_ref"]]))[0]
        if info["RootFS"]["Layers"] != image["base_layers"]:
            raise RuntimeError("Production base filesystem differs: " + image["base_ref"])
        differences = runtime_config_differences(info["Config"], image["config_fields"])
        if differences:
            raise RuntimeError("Production runtime configuration differs: " + image["base_ref"] + " fields=" + ",".join(differences))
        bases[image["service"]] = info["Id"]
    directory = Path(tempfile.mkdtemp(prefix="assemble-", dir=INCOMING))
    extract_artifacts(INCOMING / "runtime-patches.tar.gz", directory)
    for image in images:
        name = image["service"]
        # These Dockerfiles contain only FROM, USER, rm of replaced paths, ADD and LABEL.
        # Source compilation, package installation, network access and infra restarts are absent.
        run(["docker", "build", "--network", "none", "--pull=false",
             "--build-arg", "BASE_IMAGE=" + bases[name], "-t", image["ref"],
             str(directory / "patches" / name)], stdout=subprocess.DEVNULL,
            env=dict(os.environ, DOCKER_BUILDKIT="0"))
        built = json.loads(output(["docker", "image", "inspect", image["ref"]]))[0]
        differences = runtime_config_differences(built["Config"], image["config_fields"])
        if differences:
            raise RuntimeError("Assembled runtime configuration differs: " + name + " fields=" + ",".join(differences))
        image["assembled_id"] = built["Id"]
        print("ASSEMBLED " + name, flush=True)
    return images


def extract_artifacts(path, directory):
    with tarfile.open(path) as archive:
        for member in archive.getmembers():
            valid_root = member.name == "patches" and member.isdir()
            if not (member.isdir() or member.isfile()) or not (valid_root or member.name.startswith("patches/")) or ".." in Path(member.name).parts:
                raise RuntimeError("Unexpected artifact archive entry")
        archive.extractall(directory)


def rollback():
    state = json.loads((TARGET / "state.json").read_text())
    for file in NGINX_FILES:
        shutil.copyfile(TARGET / "backup" / file.name, file)
    run(["nginx", "-t"])
    run(["systemctl", "reload", "nginx"])
    active = state["previous_active"]
    newly_started = [s for s in SERVICES if s not in active]
    if newly_started:
        compose(TARGET / "compose.release.json", "stop", "--timeout", "30", *newly_started)
    for service in ["nginx-vod", "api", "player", "front", "admin", "site", "worker", "encoder-worker"]:
        if service in active:
            compose(TARGET / "compose.rollback.json", "up", "-d", "--no-deps", "--pull", "never", service)
    if (TARGET / "backup/policies-complete").exists():
        mc(policy_restore_command(TARGET / "backup/policies"), TARGET / "backup/policies")
    wait_http("http://127.0.0.1:43115/health/check-status")
    state["status"] = "ROLLED_BACK"
    write_json(TARGET / "state.json", state)
    print("ROLLED_BACK: old images/configuration restored; databases were not overwritten", flush=True)


def capture_failure_diagnostics():
    directory = TARGET / "diagnostics"
    directory.mkdir(mode=0o700, exist_ok=True)
    for service in ("api", "nginx-vod", "site"):
        with (directory / (service + ".log")).open("wb") as stream:
            subprocess.run(["docker", "logs", "--tail", "100", "qrvidea_monorepo-" + service + "-1"],
                           stdout=stream, stderr=subprocess.STDOUT)
    print("DIAGNOSTICS_SAVED: restricted server-side logs retained before rollback", flush=True)


def deploy():
    if TARGET.exists():
        raise RuntimeError("Release directory already exists; inspect state or use rollback")
    for file in NGINX_FILES:
        patch_nginx(file.read_text(), (INCOMING / "storage-locations.videa.conf").read_text())
    check_schema()
    run(["sha256sum", "--check", "--quiet", "SHA256SUMS"], cwd=INCOMING)
    print("ASSEMBLING_VERIFIED_OUTPUTS: no compilation or dependency installation on production", flush=True)
    images = assemble_runtime_artifacts()
    previous = inspect_project()
    required = {"api", "admin", "front", "player", "site", "nginx-vod", "rustfs"}
    if any(s not in previous or not previous[s]["State"]["Running"] for s in required):
        raise RuntimeError("Required current services are not running; inspect before release")
    baseline_path = OLD / "compose.single-domain.v2.json"
    config = resolve_paths(json.loads(baseline_path.read_text()))
    previous_active = [s for s, item in previous.items() if item["State"]["Running"] and s in SERVICES]
    TARGET.mkdir(mode=0o700)
    backup = TARGET / "backup"
    backup.mkdir(mode=0o700)
    (backup / "policies").mkdir(mode=0o700)
    for file in NGINX_FILES:
        shutil.copyfile(file, backup / file.name)
    shutil.copyfile(baseline_path, backup / baseline_path.name)
    old_config = json.loads(json.dumps(config))
    for service, item in previous.items():
        if service in old_config["services"]:
            old_config["services"][service]["image"] = item["Image"]
            old_config["services"][service]["environment"] = dict(v.split("=", 1) for v in item["Config"].get("Env", []))
            old_config["services"][service].pop("env_file", None)
    write_json(TARGET / "compose.rollback.json", old_config)
    for image in images:
        service = IMAGE_SERVICES[image["service"]]
        config["services"][service]["image"] = image["ref"]
        if service == "api":
            config["services"]["worker"]["image"] = image["ref"]
    token = secrets.token_urlsafe(48)
    for service in ("api", "worker", "nginx-vod"):
        config["services"][service]["environment"]["MEDIA_INTERNAL_TOKEN"] = token
    hls_path = TARGET / "nginx-vod.conf"
    shutil.copyfile(INCOMING / "nginx-vod.conf", hls_path)
    config["services"]["nginx-vod"]["volumes"] = [str(hls_path) + ":/etc/nginx/nginx.conf:ro,Z"]
    write_json(TARGET / "compose.release.json", config)
    state = {"release": RELEASE, "status": "PREPARED", "previous_active": previous_active,
             "deployed_images": {i["service"]: {"ref": i["ref"], "id": i["assembled_id"]} for i in images},
             "previous_images": {s: i["Image"] for s, i in previous.items()},
             "not_running_before_release": [s for s in ("worker", "encoder-worker") if s not in previous_active]}
    write_json(TARGET / "state.json", state)
    # Validate substitution without printing the interpolated secrets.
    compose(TARGET / "compose.release.json", "config", "--quiet")
    mc('for b in vod-upload vod-mp4 vod-material; do mc anonymous get-json live/"$b" > /backup/"$b".json; done', backup / "policies")
    policy_restore_command(backup / "policies")
    (backup / "policies-complete").touch(mode=0o600)
    print("PREPARED: old images/configs and bucket policies captured", flush=True)
    try:
        # Quiesce app writes while taking database and site-volume backups.
        compose(TARGET / "compose.rollback.json", "stop", "--timeout", "45", *previous_active)
        backup_mysql(backup)
        site_volume = next(m for m in previous["site"]["Mounts"] if m["Destination"] == "/data")
        run(["tar", "-czf", str(backup / "site-data.tar.gz"), "-C", site_volume["Source"], "."])
        run(["gzip", "-t", str(backup / "site-data.tar.gz")])
        print("BACKUP_VERIFIED: fresh MySQL dump and site data saved", flush=True)
        mc('for b in vod-upload vod-mp4 vod-material; do mc anonymous set none live/"$b" >/dev/null; done', backup / "policies")
        for service in ("nginx-vod", "api", "player", "front", "admin", "site"):
            compose(TARGET / "compose.release.json", "up", "-d", "--no-deps", "--pull", "never", service)
            if service == "api":
                wait_http("http://127.0.0.1:43115/health/check-status")
            elif service == "nginx-vod":
                wait_http("http://127.0.0.1:43190/healthz")
            elif service == "site":
                wait_http("http://127.0.0.1:43165/")
            print("STARTED " + service, flush=True)
        # Preserve existing worker/encoder state instead of silently enabling extra services on 2 GB.
        for service in ("worker", "encoder-worker"):
            if service in previous_active:
                compose(TARGET / "compose.release.json", "up", "-d", "--no-deps", "--pull", "never", service)
        for file in NGINX_FILES:
            text = patch_nginx((backup / file.name).read_text(), (INCOMING / "storage-locations.videa.conf").read_text())
            file.write_text(text)
        run(["nginx", "-t"])
        run(["systemctl", "reload", "nginx"])
        checks = {
            "site": ("https://videa.qrveo.com/", {200}),
            "admin": ("https://videa.qrveo.com/app/", {200}),
            "api_internal": ("http://127.0.0.1:43115/health/check-status", {200}),
            "private_health": ("https://videa.qrveo.com/backend-api/health/check-status", {400}),
            "player": ("https://videa.qrveo.com/player/vod-player.min.js", {200}),
            "watch_logo": ("https://videa.qrveo.com/watch/qrvidea.svg", {200}),
            "hls_private": ("https://videa.qrveo.com/hls/vod-mp4/release-probe.mp4/index.m3u8", {403}),
            "storage_private": ("https://videa.qrveo.com/vod-material/release-probe", {403}),
            "manage_guard": ("https://videa.qrveo.com/backend-api/auth/login/login-status", {403}),
        }
        statuses = {name: http_status(url) for name, (url, _) in checks.items()}
        state["checks"] = statuses
        if any(statuses[name] not in expected for name, (_, expected) in checks.items()):
            raise RuntimeError("Post-release checks failed: " + json.dumps(statuses))
        state["status"] = "DEPLOYED_PARTIAL"
        write_json(TARGET / "state.json", state)
        print("DEPLOYED_PARTIAL " + json.dumps(statuses), flush=True)
        print("Guest video/physical-phone acceptance, inactive encoder, payment and remaining failed tests remain pending", flush=True)
    except BaseException:
        print("RELEASE_FAILED: restoring previous runtime; preserving backups and customer databases", flush=True)
        try:
            capture_failure_diagnostics()
        except OSError:
            print("DIAGNOSTICS_UNAVAILABLE: continuing rollback", flush=True)
        rollback()
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["deploy", "rollback"])
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise SystemExit("Use sudo in your terminal; do not send passwords to chat")
    os.umask(0o077)
    if args.action == "rollback":
        rollback()
    else:
        deploy()


if __name__ == "__main__":
    main()
