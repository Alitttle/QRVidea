#!/usr/bin/env python3
"""Read-only SCF deployment inventory; never print environment values."""
import json
import os
import subprocess


def read(*args):
    return subprocess.check_output(args, stderr=subprocess.DEVNULL).decode()


if os.geteuid() != 0:
    raise SystemExit('Run with sudo; Docker metadata access is required')
ids = read('docker', 'ps', '-aq').split()
items = json.loads(read('docker', 'inspect', *ids)) if ids else []
for item in items:
    labels = item['Config'].get('Labels') or {}
    project = labels.get('com.docker.compose.project')
    if project not in ('qrvidea_monorepo', 'qrvidea_exp2gb'):
        continue
    env = dict(entry.split('=', 1) for entry in item['Config'].get('Env', []))
    service = labels.get('com.docker.compose.service')
    result = {
        'service': service, 'project': project, 'name': item['Name'],
        'image': item['Config']['Image'], 'image_id': item['Image'],
        'state': item['State']['Status'],
        'health': item['State'].get('Health', {}).get('Status'),
        'compose_files': labels.get('com.docker.compose.project.config_files'),
        'working_dir': labels.get('com.docker.compose.project.working_dir'),
        'environment_keys': sorted(env),
        'scf_credentials_present': {key: bool(env.get(key)) for key in (
            'SCF_SECRET_ID', 'SCF_SECRET_KEY', 'SCF_CALLBACK_SECRET',
            'TENCENTCLOUD_SECRET_ID', 'TENCENTCLOUD_SECRET_KEY')},
        'encoder_backend': env.get('VOD_ENCODER_BACKEND', 'legacy'),
        'mounts': [{key: mount.get(key) for key in (
            'Type', 'Name', 'Source', 'Destination', 'RW')}
            for mount in item.get('Mounts', [])],
    }
    print(json.dumps(result), flush=True)
print('SCF_PREFLIGHT_COMPLETE', flush=True)
