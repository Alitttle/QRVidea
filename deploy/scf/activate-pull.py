#!/usr/bin/env python3
"""Enable the staged pull encoder after function preflight; API-only, with rollback."""
import importlib.util
import json
import os
from pathlib import Path
import sys

BASE = Path('/home/videaadmin/apps/qrvidea')
INCOMING = BASE / 'incoming/scf-pull-20261112-r1'
TARGET = BASE / 'releases/scf-pull-20261112-r1'


def enabled_environment(current, expected_secret):
    if current.get('VOD_ENCODER_BACKEND', 'legacy') != 'legacy':
        raise RuntimeError('Encoder selection changed; inspect before switching')
    if len(expected_secret) != 64 or current.get('SCF_CALLBACK_SECRET') != expected_secret:
        raise RuntimeError('Callback secret changed; inspect without printing it')
    return dict(current, VOD_ENCODER_BACKEND='scf', SCF_DISPATCH_MODE='pull',
        SCF_MAX_CONCURRENT='1', ENCODER_ENABLED='true')


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, str(INCOMING / file))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def restore(helpers):
    helpers.compose(TARGET / 'activation.rollback.json', 'up', '-d', '--no-deps', '--pull', 'never', 'api')
    helpers.wait_http('http://127.0.0.1:43115/health/check-status')
    helpers.write_json(TARGET / 'activation-state.json', {'status': 'LEGACY_RESTORED', 'scf_enabled': False})
    print('LEGACY_RESTORED: API configuration restored; databases retained', flush=True)


def enable(helpers, stage, pull):
    state = json.loads((TARGET / 'state.json').read_text())
    if state.get('status') != 'API_STAGED' or state.get('scf_enabled') is not False:
        raise RuntimeError('API is not in the expected staged state')
    if (TARGET / 'activation-state.json').exists():
        raise RuntimeError('Activation already attempted; inspect before retrying')
    current = helpers.inspect_project()
    api = current['api']
    if api['Image'] != state['image_id'] or not api['State']['Running']:
        raise RuntimeError('API image or running state changed')
    if any(current.get(name, {}).get('State', {}).get('Running') for name in ('worker', 'encoder-worker')):
        raise RuntimeError('Local worker state changed')
    old_env = dict(value.split('=', 1) for value in api['Config']['Env'])
    saved = json.loads((TARGET / 'api-environment.private.json').read_text())
    env = enabled_environment(old_env, saved.get('SCF_CALLBACK_SECRET', ''))
    config = json.loads((TARGET / 'compose.release.json').read_text())
    helpers.write_json(TARGET / 'activation.rollback.json', stage.api_config(config, api['Image'], old_env))
    path = TARGET / 'compose.pull.json'
    helpers.write_json(path, stage.api_config(config, api['Image'], env))
    helpers.compose(path, 'config', '--quiet')
    helpers.write_json(TARGET / 'activation-state.json', {'status': 'PREPARED', 'scf_enabled': False})
    try:
        helpers.compose(path, 'up', '-d', '--no-deps', '--pull', 'never', 'api')
        helpers.wait_http('http://127.0.0.1:43115/health/check-status')
        if stage.callback_status() != 401 or pull.pull_status() != 401:
            raise RuntimeError('Public endpoints did not reject anonymous requests')
        after = helpers.inspect_project()
        if after['api']['Image'] != api['Image']:
            raise RuntimeError('API image unexpectedly changed')
        for name, before in current.items():
            if name != 'api' and after.get(name, {}).get('Id') != before['Id']:
                raise RuntimeError('Unexpected non-API container replacement')
        helpers.write_json(TARGET / 'activation-state.json', {'status': 'SCF_PULL_ENABLED',
            'scf_enabled': True, 'real_video_verified': False, 'max_concurrent': 1})
        print('SCF_PULL_ENABLED: API healthy; no CAM credentials or local encoding worker', flush=True)
        print('NEXT: manual function pull and real-video validation; keep timer disabled', flush=True)
    except Exception:
        restore(helpers)
        raise


if __name__ == '__main__':
    if os.geteuid() != 0:
        raise SystemExit('Run with sudo in your terminal')
    os.umask(0o077)
    try:
        stage = load('stage_api', 'stage-api.py')
        stage.INCOMING = INCOMING
        helpers = stage.load_helpers()
        action = sys.argv[1] if len(sys.argv) == 2 else ''
        if action == 'enable':
            enable(helpers, stage, load('stage_pull', 'stage-pull.py'))
        elif action == 'rollback':
            restore(helpers)
        else:
            raise RuntimeError('Expected enable or rollback')
    except Exception as error:
        print('PULL_ACTIVATION_FAILED: ' + type(error).__name__, flush=True)
        sys.exit(1)
