#!/usr/bin/env python3
"""Create a dedicated RustFS identity; never switch the website's encoder."""
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile

BASE = Path('/home/videaadmin/apps/qrvidea')
TARGET = BASE / 'releases/scf-20261112-r1'
INCOMING = BASE / 'incoming/scf-20261112-r1'
PUBLIC_ENDPOINT = 'https://videa.qrveo.com'
MC_IMAGE = 'vod-private/s3mc:0.0.60'


def private_write(path, content):
    if path.is_symlink():
        raise RuntimeError('Refusing a symlink at the private output path')
    temporary = path.with_name(path.name + '.tmp')
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
    with os.fdopen(os.open(str(temporary), flags, 0o600), 'w') as file:
        file.write(content)
        file.flush()
        os.fsync(file.fileno())
    os.replace(str(temporary), str(path))


def identity(root):
    path = root / 'storage-identity.private.json'
    if path.is_symlink():
        raise RuntimeError('Invalid identity path')
    if path.exists():
        if os.name != 'nt' and (path.stat().st_mode & 0o077 or path.stat().st_uid != os.geteuid()):
            raise RuntimeError('Identity must be root-owned and private')
        result = json.loads(path.read_text())
    else:
        result = {'accessKey': 'QRSCF' + secrets.token_hex(10), 'secretKey': secrets.token_hex(24)}
        private_write(path, json.dumps(result))
    if not re.fullmatch(r'QRSCF[a-f0-9]{20}', result.get('accessKey', '')) or not re.fullmatch(r'[a-f0-9]{48}', result.get('secretKey', '')):
        raise RuntimeError('Invalid stored storage identity; refusing to rotate it')
    return result


def policy():
    return {'Version': '2012-10-17', 'Statement': [
        {'Effect': 'Allow', 'Action': ['s3:GetObject'], 'Resource': ['arn:aws:s3:::vod-upload/*']},
        {'Effect': 'Allow', 'Action': ['s3:PutObject'], 'Resource': ['arn:aws:s3:::vod-mp4/*']},
    ]}


def function_environment(api, account):
    secret = api.get('SCF_CALLBACK_SECRET', '')
    if not re.fullmatch(r'[A-Za-z0-9_+/=-]{32,256}', secret):
        raise RuntimeError('The staged API has no valid callback secret')
    for key, expected in [('RUSTFS_BUCKET_VIDEO', 'vod-upload'), ('RUSTFS_BUCKET_MP4', 'vod-mp4')]:
        if api.get(key, expected) != expected:
            raise RuntimeError('Active storage buckets differ from the reviewed deployment')
    # Tencent SCF reserves the SCF_ prefix for platform environment variables.
    return {
        'QRVIDEA_S3_ENDPOINT': PUBLIC_ENDPOINT, 'QRVIDEA_S3_REGION': api.get('RUSTFS_REGION') or 'us-east-1',
        'QRVIDEA_S3_INPUT_BUCKET': 'vod-upload', 'QRVIDEA_S3_OUTPUT_BUCKET': 'vod-mp4',
        'QRVIDEA_S3_ACCESS_KEY': account['accessKey'], 'QRVIDEA_S3_SECRET_KEY': account['secretKey'],
        'QRVIDEA_CALLBACK_BASE_URL': PUBLIC_ENDPOINT,
        'QRVIDEA_CALLBACK_SECRET': secret, 'QRVIDEA_TEMP_DIR': '/tmp',
        'QRVIDEA_MAX_INPUT_BYTES': '104857600', 'QRVIDEA_MAX_DURATION_SECONDS': '3600',
        'QRVIDEA_MAX_EXECUTION_SECONDS': '6900', 'QRVIDEA_FFMPEG_THREADS': '2',
    }


def env_text(values):
    if any(not isinstance(value, str) or any(char in value for char in '\r\n\x00') for value in values.values()):
        raise RuntimeError('Invalid environment value')
    if any(len(value.encode('utf-8')) > 64 for value in values.values()):
        raise RuntimeError('Environment value exceeds 64 bytes')
    return ''.join('{}={}\n'.format(key, value) for key, value in sorted(values.items()))


def read_api_environment():
    ids = subprocess.check_output(['docker', 'ps', '-q', '--filter', 'label=com.docker.compose.project=qrvidea_monorepo',
                                  '--filter', 'label=com.docker.compose.service=api'], stderr=subprocess.DEVNULL).decode().split()
    if len(ids) != 1:
        raise RuntimeError('Expected exactly one running production API')
    item = json.loads(subprocess.check_output(['docker', 'inspect', ids[0]], stderr=subprocess.DEVNULL))[0]
    env = dict(value.split('=', 1) for value in item['Config'].get('Env', []))
    if env.get('VOD_ENCODER_BACKEND', 'legacy') != 'legacy':
        raise RuntimeError('Encoder selection changed; inspect before preparing storage')
    return env


# All mc output is private. No credentials are passed as Docker command arguments.
MC_SCRIPT = r'''
set -eu
umask 077
export MC_CONFIG_DIR=/config/mc
stage=aliases
trap 'printf "FAILED_STAGE=%s\n" "$stage"' EXIT
mc alias set admin http://rustfs:9000 "$ROOT_ACCESS" "$ROOT_SECRET" >/dev/null 2>>/config/mc.log
mc alias set scoped "$QRVIDEA_S3_ENDPOINT" "$QRVIDEA_S3_ACCESS_KEY" "$QRVIDEA_S3_SECRET_KEY" >/dev/null 2>>/config/mc.log
stage=policy
mc admin policy create admin "$POLICY_NAME" /config/policy.json >/dev/null 2>>/config/mc.log
stage=user
mc admin user add admin "$QRVIDEA_S3_ACCESS_KEY" "$QRVIDEA_S3_SECRET_KEY" >/dev/null 2>>/config/mc.log
stage=attach
mc admin policy attach admin "$POLICY_NAME" --user "$QRVIDEA_S3_ACCESS_KEY" >/dev/null 2>>/config/mc.log
stage=seed
mc pipe "admin/vod-upload/$PROBE_KEY" </config/probe.txt >/dev/null 2>>/config/mc.log
stage=public_get
mc cat "scoped/vod-upload/$PROBE_KEY" >/config/readback.txt 2>>/config/mc.log
cmp /config/probe.txt /config/readback.txt
stage=public_put
mc pipe "scoped/vod-mp4/$PROBE_KEY" </config/probe.txt >/dev/null 2>>/config/mc.log
stage=verify_put
mc cat "admin/vod-mp4/$PROBE_KEY" >/config/output.txt 2>>/config/mc.log
cmp /config/probe.txt /config/output.txt
stage=deny_other_bucket
if mc ls scoped/vod-material >/dev/null 2>>/config/mc.log; then exit 13; fi
stage=deny_input_write
if mc pipe "scoped/vod-upload/$PROBE_KEY" </config/probe.txt >/dev/null 2>>/config/mc.log; then exit 14; fi
trap - EXIT
printf 'STORAGE_PROBES_PASSED\n'
'''


def prepare(root=TARGET, incoming=INCOMING, runner=subprocess.run):
    if root.is_symlink() or not root.is_dir():
        raise RuntimeError('The staged API release must exist first')
    api = read_api_environment()
    account = identity(root)
    env = function_environment(api, account)
    probe_key = 'qrvidea-scf-preflight/{}/probe.txt'.format(account['accessKey'])
    docker_env = dict(env, ROOT_ACCESS=api.get('RUSTFS_ACCESS_KEY', ''), ROOT_SECRET=api.get('RUSTFS_SECRET_KEY', ''),
                      POLICY_NAME='qrvidea-scf-' + account['accessKey'].lower(), PROBE_KEY=probe_key)
    if not docker_env['ROOT_ACCESS'] or not docker_env['ROOT_SECRET']:
        raise RuntimeError('The API has no RustFS administrator credentials')
    with tempfile.TemporaryDirectory(prefix='scf-storage-', dir=str(root)) as directory:
        work = Path(directory)
        os.chmod(str(work), 0o700)
        private_write(work / 'policy.json', json.dumps(policy()))
        private_write(work / 'credentials.env', env_text(docker_env))
        private_write(work / 'probe.txt', 'QRVidea SCF private storage probe\n')
        result = runner(['docker', 'run', '--rm', '--pull', 'never', '--network', 'qrvidea_exp2gb_experiment',
                         '--env-file', str(work / 'credentials.env'), '-v', str(work) + ':/config:Z',
                         '--entrypoint', '/bin/sh', MC_IMAGE, '-ec', MC_SCRIPT],
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
        private_write(root / 'storage-prepare.private.log', result.stdout.decode('utf-8', 'replace') +
                      ((work / 'mc.log').read_text() if (work / 'mc.log').exists() else ''))
        if result.returncode or b'STORAGE_PROBES_PASSED' not in result.stdout:
            stage = re.search(rb'FAILED_STAGE=([a-z_]+)', result.stdout)
            raise RuntimeError('Storage setup/probe failed at ' + (stage.group(1).decode() if stage else 'docker'))
    # Export only after all public HTTPS and permission probes have passed.
    import pwd
    owner = pwd.getpwnam('videaadmin')
    handoff = incoming / 'private'
    if handoff.is_symlink():
        raise RuntimeError('Invalid handoff directory')
    handoff.mkdir(mode=0o700, exist_ok=True)
    os.chmod(str(handoff), 0o700)
    os.chown(str(handoff), owner.pw_uid, owner.pw_gid)
    path = handoff / 'function.env'
    private_write(path, env_text(env))
    os.chown(str(path), owner.pw_uid, owner.pw_gid)
    receipt = {'status': 'STORAGE_READY', 'endpoint': PUBLIC_ENDPOINT,
               'checks': ['public_signed_get', 'public_signed_put', 'output_integrity', 'deny_other_bucket', 'deny_input_write'],
               'probe_key': probe_key, 'encoder_backend': 'legacy', 'scf_invocation_verified': False}
    private_write(root / 'storage-receipt.json', json.dumps(receipt, indent=2) + '\n')
    print('STORAGE_READY: dedicated RustFS identity and public HTTPS probes passed; SCF NOT enabled')
    print('Private function environment file: ' + str(path))


if __name__ == '__main__':
    if os.geteuid() != 0:
        raise SystemExit('Run with sudo; credentials must stay in protected files')
    os.umask(0o077)
    try:
        prepare()
    except Exception as error:
        # Do not print subprocess output, inspected environment, or credentials.
        message = str(error) if type(error) is RuntimeError else type(error).__name__
        sys.exit('STORAGE_NOT_READY: ' + message)
