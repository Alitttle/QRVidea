#!/usr/bin/env python3
"""Stage the SCF-capable API, keeping legacy encoding selected until cloud setup is ready."""
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import urllib.error
import urllib.request

BASE = Path('/home/videaadmin/apps/qrvidea')
INCOMING = BASE / 'incoming/scf-20261112-r1'
TARGET = BASE / 'releases/scf-20261112-r1'
ACTIVE = BASE / 'releases/prelaunch-20261112-r2/compose.release.json'
EXPECTED_API = 'sha256:5899e5f8d0181ea6941f4bc1b7a8587f9849a28635fcd398b937289a6ac1ddaa'


def load_helpers():
    spec = importlib.util.spec_from_file_location('release_helpers', str(INCOMING / 'release_helpers.py'))
    helpers = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helpers)
    helpers.INCOMING = INCOMING
    return helpers


def api_config(config, image, env):
    result = copy.deepcopy(config)
    api = result['services']['api']
    api['image'] = image
    api.pop('env_file', None)
    api['environment'] = {key: value.replace('$', '$$') for key, value in env.items()}
    return result


def verify_upload():
    for line in (INCOMING / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        path = INCOMING / name
        if path.parent != INCOMING or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise RuntimeError('Artifact checksum failed')


def callback_status():
    request = urllib.request.Request('https://videa.qrveo.com/backend-api/vod/encoder/scf-callback',
        data=b'{}', headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code


def rollback(helpers):
    helpers.compose(TARGET / 'compose.rollback.json', 'up', '-d', '--no-deps', '--pull', 'never', 'api')
    helpers.wait_http('http://127.0.0.1:43115/health/check-status')
    helpers.write_json(TARGET / 'state.json', {'status': 'ROLLED_BACK', 'encoder_backend': 'legacy'})
    print('ROLLED_BACK: previous API restored; data retained', flush=True)


def stage(helpers, preserve_callback_secret=False):
    verify_upload()
    if TARGET.exists():
        raise RuntimeError('Release already exists; inspect state instead of redeploying blindly')
    current = helpers.inspect_project()
    api = current['api']
    if api['Image'] != EXPECTED_API or not api['State']['Running']:
        raise RuntimeError('Current API differs from the inspected baseline')
    if any(current.get(name, {}).get('State', {}).get('Running') for name in ('worker', 'encoder-worker')):
        raise RuntimeError('Worker state changed; inspect before staging')
    old_env = dict(value.split('=', 1) for value in api['Config'].get('Env', []))
    callback_secret = old_env.get('SCF_CALLBACK_SECRET', '') if preserve_callback_secret else secrets.token_hex(32)
    if len(callback_secret) < 32:
        raise RuntimeError('Existing callback secret missing; refusing to rotate during pull migration')
    config = json.loads(ACTIVE.read_text())
    images = helpers.assemble_runtime_artifacts()
    if len(images) != 1 or images[0]['service'] != 'api':
        raise RuntimeError('Expected API-only artifact')
    TARGET.mkdir(mode=0o700)
    old_config = api_config(config, api['Image'], old_env)
    helpers.write_json(TARGET / 'compose.rollback.json', old_config)
    env = dict(old_env, VOD_ENCODER_BACKEND='legacy', SCF_CALLBACK_SECRET=callback_secret)
    helpers.write_json(TARGET / 'api-environment.private.json', env)
    new_config = api_config(config, images[0]['assembled_id'], env)
    path = TARGET / 'compose.release.json'
    helpers.write_json(path, new_config)
    helpers.compose(path, 'config', '--quiet')
    helpers.write_json(TARGET / 'state.json', {'status': 'PREPARED', 'encoder_backend': 'legacy'})
    try:
        helpers.compose(path, 'up', '-d', '--no-deps', '--pull', 'never', 'api')
        helpers.wait_http('http://127.0.0.1:43115/health/check-status')
        if callback_status() != 401:
            raise RuntimeError('New callback route did not reject anonymous requests with 401')
        after = helpers.inspect_project()
        if after['api']['Image'] != images[0]['assembled_id']:
            raise RuntimeError('Unexpected API image after release')
        for name, before in current.items():
            if name != 'api' and after.get(name, {}).get('Id') != before['Id']:
                raise RuntimeError('Unexpected non-API container replacement')
        helpers.write_json(TARGET / 'state.json', {'status': 'API_STAGED', 'encoder_backend': 'legacy',
            'callback_anonymous_status': 401, 'image_id': images[0]['assembled_id'],
            'scf_enabled': False, 'real_video_verified': False})
        print('API_STAGED: new callback available; SCF NOT enabled; other services unchanged', flush=True)
    except Exception:
        rollback(helpers)
        raise


if __name__ == '__main__':
    if os.geteuid() != 0:
        raise SystemExit('Run with sudo')
    try:
        helper = load_helpers()
        action = sys.argv[1] if len(sys.argv) == 2 else ''
        if action == 'stage':
            stage(helper)
        elif action == 'rollback':
            rollback(helper)
        elif action == 'status':
            print((TARGET / 'state.json').read_text())
        else:
            raise RuntimeError('Expected stage, rollback or status')
    except Exception as error:
        # Subprocess arguments/configuration may contain secrets; report only safe failure types.
        print('SCF_STAGE_FAILED: ' + type(error).__name__, flush=True)
        sys.exit(1)
