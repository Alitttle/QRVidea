#!/usr/bin/env python3
"""Publish review preview with content detection disabled; no database or cloud activation."""
import copy
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.request

RELEASE = 'review-moderation-20261120-r2'
BASE = Path('/home/videaadmin/apps/qrvidea')
INCOMING = BASE / 'incoming' / RELEASE
TARGET = BASE / 'releases' / RELEASE
PROJECT = 'qrvidea_monorepo'
ORIGINAL = BASE / 'releases/github-d2cfaa5-r1'
EXPECTED_WORKDIR = '/data/cuplayer-mexico-server'
GSC = 'eK7wlxO9OOrfnPindRIpTkiMYEsj1ALqgqG95FGDkxQ'


def run(*args, **kwargs):
    return subprocess.check_output(list(args), stderr=subprocess.PIPE, **kwargs)


def command(step, *args, **kwargs):
    try:
        return run(*args, **kwargs)
    except subprocess.CalledProcessError as error:
        stderr = (error.stderr or b'').lower()
        reason = next((code for marker, code in [
            (b'no space left', 'DISK_FULL'),
            (b'permission denied', 'PERMISSION_DENIED'),
            (b'no such file or directory', 'FILE_MISSING'),
            (b'host not found in upstream', 'UPSTREAM_NOT_RESOLVED'),
            (b'address already in use', 'PORT_IN_USE'),
            (b'unknown flag', 'UNSUPPORTED_FLAG'),
        ] if marker in stderr), 'SEE_PRIVATE_LOG')
        fd = os.open('/var/log/qrvidea-review-deploy.log', os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'ab') as private_log:
            private_log.write(('\n' + RELEASE + ' ' + step + '\n').encode() + (error.stderr or b'')[-12000:] + b'\n')
        raise RuntimeError('{} {} exit={}'.format(step, reason, error.returncode)) from None


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2))
    os.chmod(str(path), 0o600)


def inventory():
    ids = command('LIST_CONTAINERS', 'docker', 'ps', '-aq', '--filter', 'label=com.docker.compose.project=' + PROJECT).decode().split()
    if not ids:
        raise RuntimeError('PROJECT_NOT_FOUND')
    rows = json.loads(command('INSPECT_CONTAINERS', 'docker', 'inspect', *ids).decode())
    result = {}
    for row in rows:
        service = row['Config']['Labels'].get('com.docker.compose.service')
        if service in result:
            raise RuntimeError('MULTIPLE_SERVICE_CONTAINERS')
        result[service] = row
    return result


def live_environment(item):
    return dict(value.split('=', 1) for value in item['Config'].get('Env', []))


def pinned_config(config, current, new_images=None):
    result = copy.deepcopy(config)
    result['name'] = PROJECT
    for service, item in current.items():
        if service not in result['services']:
            continue
        entry = result['services'][service]
        entry['image'] = (new_images or {}).get(service, item['Image'])
        entry.pop('env_file', None)
        env = live_environment(item)
        if new_images and service == 'api':
            env['QRVIDEA_MODERATION_ENABLED'] = 'false'
        entry['environment'] = {key: value.replace('$', '$$') for key, value in env.items()}
    return result


def compose_args(configs):
    args = ['docker', 'compose', '--project-name', PROJECT,
            '--env-file', str(ORIGINAL / 'images.next.env'), '--env-file', str(ORIGINAL / '.app.env')]
    for config in configs:
        args.extend(['-f', str(config)])
    return args + ['--profile', 'maintenance', '--profile', 'encode']


def safe_configs(item):
    names = item['Config']['Labels'].get('com.docker.compose.project.config_files', '').split(',')
    paths = [Path(name).resolve() for name in names if name]
    if not paths or any((BASE / 'releases').resolve() not in p.parents or not p.is_file() for p in paths):
        raise RuntimeError('UNEXPECTED_COMPOSE_PATH')
    return paths


def current_config(item):
    paths = safe_configs(item)
    # Earlier QRVidea releases already write a Compose JSON with absolute mount paths.
    if len(paths) == 1 and paths[0].suffix == '.json':
        return json.loads(paths[0].read_text())
    return json.loads(command('READ_COMPOSE', *(compose_args(paths) + ['config', '--format', 'json'])).decode())


def not_mounted(item, path):
    for mount in item.get('Mounts', []):
        destination = mount['Destination'].rstrip('/') or '/'
        if destination == '/' or path == destination or path.startswith(destination + '/') or destination.startswith(path.rstrip('/') + '/'):
            raise RuntimeError('RUNTIME_FILES_ARE_MOUNTED')


def validate_archive(path, prefix):
    with tarfile.open(str(path), 'r:gz') as archive:
        members = archive.getmembers()
        if not members:
            raise RuntimeError('EMPTY_ARCHIVE')
        for member in members:
            parts = member.name.split('/')
            if not member.isfile() or not member.name.startswith(prefix + '/') or '..' in parts or '' in parts or member.name.startswith('/'):
                raise RuntimeError('UNSAFE_ARCHIVE_MEMBER')


def verify():
    verified = set()
    for line in (INCOMING / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        path = INCOMING / name
        if path.parent != INCOMING or path.is_symlink() or not re.fullmatch('[0-9a-f]{64}', digest):
            raise RuntimeError('UNSAFE_MANIFEST')
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise RuntimeError('CHECKSUM_MISMATCH')
        verified.add(name)
    if not {'api-runtime.tar.gz', 'admin-static.tar.gz', 'stage-review.py'}.issubset(verified):
        raise RuntimeError('INCOMPLETE_MANIFEST')
    validate_archive(INCOMING / 'api-runtime.tar.gz', 'dist')
    validate_archive(INCOMING / 'admin-static.tar.gz', 'html')


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Cache-Control': 'no-cache'})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, b''


def wait_health():
    for attempt in range(45):
        try:
            if fetch('http://127.0.0.1:43115/health/check-status')[0] == 200:
                return
        except Exception:
            pass
        time.sleep(2)
    raise RuntimeError('API_HEALTH_FAILED')


def build_image(service, previous, digest):
    if not re.fullmatch(r'sha256:[0-9a-f]{64}', previous['Image']):
        raise RuntimeError('INVALID_BASE_IMAGE')
    context = TARGET / ('build-' + service)
    context.mkdir(mode=0o700)
    archive = 'api-runtime.tar.gz' if service == 'api' else 'admin-static.tar.gz'
    shutil.copyfile(str(INCOMING / archive), str(context / archive))
    if service == 'api':
        patch = 'RUN rm -rf -- ' + EXPECTED_WORKDIR + '/dist\nADD api-runtime.tar.gz ' + EXPECTED_WORKDIR + '/\n'
    else:
        # Retain old hashed chunks for browser sessions already open during deployment.
        patch = 'ADD admin-static.tar.gz /usr/share/nginx/\n'
    (context / 'Dockerfile').write_text('FROM ' + previous['Image'] + '\n' + patch)
    tag = 'qrvidea/' + service + ':' + RELEASE + '-' + digest[:12]
    command('BUILD_' + service.upper(), 'docker', 'build', '--network', 'none', '--pull=false', '-t', tag, str(context),
        env=dict(os.environ, DOCKER_BUILDKIT='0'))
    if service == 'api':
        command('CHECK_API_IMAGE', 'docker', 'run', '--rm', '--network', 'none', '--entrypoint', 'node', tag,
            '--check', EXPECTED_WORKDIR + '/dist/moderation/video-moderation.service.js')
    else:
        command('CHECK_ADMIN_IMAGE', 'docker', 'run', '--rm', '--network', 'none', '--entrypoint', 'sh', tag, '-c',
            'test -f /usr/share/nginx/html/index.html && test -x /docker-entrypoint.d/40-vod-private-runtime.sh')
    return tag


def rollback():
    path = TARGET / 'compose.rollback.json'
    if not path.is_file():
        raise RuntimeError('ROLLBACK_NOT_PREPARED')
    command('ROLLBACK_CONTAINERS', *(compose_args([path]) + ['up', '-d', '--no-deps', '--pull', 'never', 'api', 'admin']))
    wait_health()
    write_json(TARGET / 'state.json', {'status': 'ROLLED_BACK', 'moderation_enabled': False})
    print('REVIEW_ROLLED_BACK: previous API and admin restored', flush=True)


def deploy():
    verify()
    if TARGET.exists():
        raise RuntimeError('RELEASE_ALREADY_EXISTS_INSPECT_STATE')
    before = inventory()
    for service in ['api', 'admin', 'nginx-vod', 'site']:
        if not before.get(service, {}).get('State', {}).get('Running'):
            raise RuntimeError('REQUIRED_SERVICE_NOT_RUNNING')
    if before['api']['Config'].get('WorkingDir') != EXPECTED_WORKDIR:
        raise RuntimeError('UNEXPECTED_API_WORKDIR')
    env = live_environment(before['api'])
    if env.get('VOD_ENCODER_BACKEND') != 'scf' or env.get('SCF_DISPATCH_MODE') != 'pull':
        raise RuntimeError('ENCODER_CONFIGURATION_CHANGED')
    if env.get('QRVIDEA_MODERATION_ENABLED', 'false') != 'false':
        raise RuntimeError('MODERATION_ALREADY_CONFIGURED')
    if any(before.get(service, {}).get('State', {}).get('Running') for service in ['worker', 'encoder-worker']):
        raise RuntimeError('LOCAL_ENCODING_WORKER_STATE_CHANGED')
    not_mounted(before['api'], EXPECTED_WORKDIR + '/dist')
    not_mounted(before['admin'], '/usr/share/nginx/html')
    if fetch('http://127.0.0.1:43190/healthz')[0] != 200:
        raise RuntimeError('MEDIA_HEALTH_FAILED')
    homepage_status, homepage = fetch('https://videa.qrveo.com/')
    if homepage_status != 200 or GSC.encode() not in homepage:
        raise RuntimeError('PUBLIC_HOMEPAGE_BASELINE_FAILED')
    wait_health()
    normalized = current_config(before['api'])
    if not all(s in normalized.get('services', {}) for s in before if s):
        raise RuntimeError('COMPOSE_SERVICE_SET_MISMATCH')
    TARGET.mkdir(mode=0o700)
    write_json(TARGET / 'compose.rollback.json', pinned_config(normalized, before))
    write_json(TARGET / 'before.private.json', before)
    digest = hashlib.sha256((INCOMING / 'SHA256SUMS').read_bytes()).hexdigest()
    images = {service: build_image(service, before[service], digest) for service in ['api', 'admin']}
    path = TARGET / 'compose.release.json'
    write_json(path, pinned_config(normalized, before, images))
    command('VALIDATE_COMPOSE', *(compose_args([path]) + ['config', '--quiet']))
    command('VALIDATE_ROLLBACK', *(compose_args([TARGET / 'compose.rollback.json']) + ['config', '--quiet']))
    write_json(TARGET / 'state.json', {'status': 'PREPARED', 'moderation_enabled': False})
    try:
        command('SWITCH_CONTAINERS', *(compose_args([path]) + ['up', '-d', '--no-deps', '--pull', 'never', 'api', 'admin']))
        wait_health()
        after = inventory()
        if fetch('http://127.0.0.1:43190/healthz')[0] != 200:
            raise RuntimeError('MEDIA_HEALTH_FAILED')
        for service, old in before.items():
            if service not in ('api', 'admin') and after.get(service, {}).get('Id') != old['Id']:
                raise RuntimeError('UNEXPECTED_SERVICE_REPLACED')
        after_env = live_environment(after['api'])
        if after_env != dict(env, QRVIDEA_MODERATION_ENABLED='false'):
            raise RuntimeError('API_ENVIRONMENT_CHANGED')
        if live_environment(after['admin']) != live_environment(before['admin']):
            raise RuntimeError('ADMIN_ENVIRONMENT_CHANGED')
        for service in ['api', 'admin']:
            expected = json.loads(command('VERIFY_LIVE_IMAGE', 'docker', 'image', 'inspect', images[service]).decode())[0]['Id']
            if after[service]['Image'] != expected:
                raise RuntimeError('UNEXPECTED_LIVE_IMAGE')
        status, body = fetch('https://videa.qrveo.com/app/?review-release=' + RELEASE)
        if status != 200 or b'/app/assets/' not in body:
            raise RuntimeError('PUBLIC_ADMIN_FAILED')
        with tarfile.open(str(INCOMING / 'admin-static.tar.gz'), 'r:gz') as archive:
            new_html = archive.extractfile('html/index.html').read().decode()
        bundles = re.findall(r'<script[^>]+src="(/app/assets/[^\"]+\.js)"', new_html)
        if not bundles or not all(bundle.encode() in body and fetch('https://videa.qrveo.com' + bundle)[0] == 200 for bundle in bundles):
            raise RuntimeError('PUBLIC_ADMIN_ASSETS_FAILED')
        if fetch('https://videa.qrveo.com/backend-api/super-manager/video-review/list')[0] != 401:
            raise RuntimeError('ADMIN_AUTH_CHECK_FAILED')
        status, homepage = fetch('https://videa.qrveo.com/')
        if status != 200 or GSC.encode() not in homepage:
            raise RuntimeError('HOMEPAGE_VERIFICATION_LOST')
        write_json(TARGET / 'state.json', {'status': 'REVIEW_DEPLOYED', 'moderation_enabled': False,
          'encoder_backend': 'scf', 'dispatch_mode': 'pull', 'images': images,
          'deployed_at': datetime.datetime.utcnow().isoformat() + 'Z'})
        print('REVIEW_DEPLOYED: API and admin healthy; SCF/pull preserved; content detection remains disabled', flush=True)
    except Exception:
        rollback()
        raise


def main():
    import fcntl
    if os.geteuid() != 0:
        raise RuntimeError('RUN_WITH_SUDO')
    os.umask(0o077)
    with open('/run/qrvidea-review-deploy.lock', 'a') as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        action = sys.argv[1] if len(sys.argv) == 2 else ''
        if action == 'deploy':
            deploy()
        elif action == 'rollback':
            rollback()
        else:
            raise RuntimeError('EXPECTED_DEPLOY_OR_ROLLBACK')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Transport and Compose errors may contain secrets; only print a safe error code.
        code = str(error) if isinstance(error, RuntimeError) else type(error).__name__
        print('REVIEW_DEPLOY_FAILED: ' + code, flush=True)
        sys.exit(1)
