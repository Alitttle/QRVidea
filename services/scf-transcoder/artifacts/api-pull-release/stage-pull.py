#!/usr/bin/env python3
"""Stage pull/presigned API; retain legacy selection and the existing callback secret."""
import importlib.util
import json
import os
from pathlib import Path
import sys
import urllib.error
import urllib.request

BASE = Path('/home/videaadmin/apps/qrvidea')
INCOMING = BASE / 'incoming/scf-pull-20261112-r1'
TARGET = BASE / 'releases/scf-pull-20261112-r1'
PREVIOUS = BASE / 'releases/scf-20261112-r1'


def function_environment(env):
    secret = env.get('SCF_CALLBACK_SECRET', '')
    if len(secret) != 64 or any(c not in '0123456789abcdef' for c in secret):
        raise RuntimeError('Unexpected callback secret; inspect without printing it')
    return dict(QRVIDEA_STORAGE_MODE='presigned', QRVIDEA_CALLBACK_BASE_URL='https://videa.qrveo.com',
        QRVIDEA_CALLBACK_SECRET=secret, QRVIDEA_TEMP_DIR='/tmp', QRVIDEA_MAX_INPUT_BYTES='104857600',
        QRVIDEA_MAX_DURATION_SECONDS='3600', QRVIDEA_MAX_EXECUTION_SECONDS='6900', QRVIDEA_FFMPEG_THREADS='2')


def pull_status():
    body = b'{"type":"pull","requestId":"00000000-0000-0000-0000-000000000000"}'
    req = urllib.request.Request('https://videa.qrveo.com/backend-api/vod/encoder/scf-pull',
        data=body, headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            return res.status
    except urllib.error.HTTPError as error:
        return error.code


def write_function_environment(path, exported, uid, gid):
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    with os.fdopen(os.open(str(path), flags, 0o600), 'w') as file:
        file.write(''.join('{}={}\n'.format(k, v) for k, v in sorted(exported.items())))
    os.chown(str(path), uid, gid)


def main(action):
    spec = importlib.util.spec_from_file_location('stage_api', str(INCOMING / 'stage-api.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    state = json.loads((PREVIOUS / 'state.json').read_text())
    if state.get('status') != 'API_STAGED' or state.get('scf_enabled') is not False:
        raise RuntimeError('Previous release changed; inspect before staging')
    module.INCOMING, module.TARGET = INCOMING, TARGET
    module.ACTIVE = PREVIOUS / 'compose.release.json'
    module.EXPECTED_API = state['image_id']
    helpers = module.load_helpers()
    if action == 'stage':
        import pwd
        module.stage(helpers, preserve_callback_secret=True)
        if pull_status() != 401:
            module.rollback(helpers)
            raise RuntimeError('Pull endpoint did not reject anonymous access')
        env = json.loads((TARGET / 'api-environment.private.json').read_text())
        exported = function_environment(env)
        user = pwd.getpwnam('videaadmin')
        private = INCOMING / 'private'
        if private.is_symlink():
            raise RuntimeError('Invalid private output path')
        private.mkdir(mode=0o700, exist_ok=True)
        os.chmod(str(private), 0o700)
        os.chown(str(private), user.pw_uid, user.pw_gid)
        path = private / 'function.env'
        helpers.write_json(TARGET / 'function-environment.private.json', exported)
        write_function_environment(path, exported, user.pw_uid, user.pw_gid)
        print('PULL_API_STAGED: encoder remains legacy; timer must stay disabled')
        print('FUNCTION_CONFIG_READY: 8 variables, no RustFS or CAM secret keys')
    elif action == 'rollback':
        module.rollback(helpers)
    else:
        raise RuntimeError('Expected stage or rollback')


if __name__ == '__main__':
    if os.geteuid() != 0:
        raise SystemExit('Run with sudo')
    os.umask(0o077)
    try:
        main(sys.argv[1] if len(sys.argv) == 2 else '')
    except Exception as error:
        print('PULL_STAGE_FAILED: ' + type(error).__name__, flush=True)
        sys.exit(1)
