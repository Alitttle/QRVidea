#!/usr/bin/env python3
"""Read-only production inventory. Never print container environment values."""
import json
import os
import subprocess


def run(*args):
    return subprocess.check_output(args, stderr=subprocess.DEVNULL).decode()


if os.geteuid() != 0:
    raise SystemExit("Run with sudo; this script only reads Docker and schema metadata")

ids = run("docker", "ps", "-aq").split()
containers = json.loads(run("docker", "inspect", *ids)) if ids else []
for item in containers:
    labels = item["Config"].get("Labels") or {}
    project = labels.get("com.docker.compose.project", "")
    if project not in ("qrvidea_monorepo", "qrvidea_exp2gb"):
        continue
    print(json.dumps({
        "name": item["Name"], "project": project,
        "service": labels.get("com.docker.compose.service"),
        "image": item["Config"]["Image"], "image_id": item["Image"],
        "state": item["State"]["Status"],
        "health": item["State"].get("Health", {}).get("Status"),
        "compose_files": labels.get("com.docker.compose.project.config_files"),
        "working_dir": labels.get("com.docker.compose.project.working_dir"),
        "mounts": [{k: m.get(k) for k in ("Type", "Name", "Source", "Destination", "RW")}
                   for m in item.get("Mounts", [])],
        "environment_keys": sorted(e.split("=", 1)[0] for e in item["Config"].get("Env", [])),
    }), flush=True)
    if project == "qrvidea_exp2gb" and labels.get("com.docker.compose.service") == "mysql":
        query = """SELECT TABLE_SCHEMA,TABLE_NAME,ENGINE FROM information_schema.TABLES
        WHERE TABLE_SCHEMA IN ('cuplayer','polyv','polyv_analytics')
        AND TABLE_NAME IN ('billing_payment_order','user','available_traffic','space_stat','notification_log','video_column');
        SELECT TABLE_SCHEMA,TABLE_NAME,COLUMN_NAME,COLUMN_TYPE FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA='cuplayer' AND TABLE_NAME IN ('notification_log','video_column')
        ORDER BY TABLE_NAME,ORDINAL_POSITION;"""
        text = run("docker", "exec", item["Id"], "sh", "-ec",
                   'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql -uroot -N -B -e "$1"',
                   "schema-preflight", query)
        print("SCHEMA_METADATA\n" + text, flush=True)
