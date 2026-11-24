#!/usr/bin/env python3
"""Add the approved GSC tag to the live homepage and its Compose image."""
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import urllib.request


TOKEN = "eK7wlxO9OOrfnPindRIpTkiMYEsj1ALqgqG95FGDkxQ"
TAG = ('  <meta name="google-site-verification" content="' + TOKEN + '" />').encode()
BASE = Path('/home/videaadmin/apps/qrvidea')
PAGE = '/site/app/welcome.html'


def run(*args, **kwargs):
    try:
        return subprocess.check_output(args, stderr=subprocess.PIPE, **kwargs)
    except subprocess.CalledProcessError as error:
        print('COMMAND_FAILED: ' + ' '.join(args[:2]), flush=True)
        if error.stderr:
            print(error.stderr.decode('utf-8', errors='replace')[-4000:], flush=True)
        if args[:2] == ('docker', 'build') and error.output:
            print(error.output.decode('utf-8', errors='replace')[-4000:], flush=True)
        raise


def add_tag(original):
    heads = list(re.finditer(br'<head\b[^>]*>', original, re.I))
    ends = list(re.finditer(br'</head\s*>', original, re.I))
    if len(heads) != 1 or len(ends) != 1 or heads[0].end() > ends[0].start():
        raise ValueError('Unexpected homepage head structure')
    head = original[heads[0].end():ends[0].start()]
    if re.search(br'google-site-verification', original, re.I):
        if head.count(TOKEN.encode()) != 1 or original.count(TOKEN.encode()) != 1:
            raise ValueError('Existing verification tag differs; refusing replacement')
        return original
    newline = b'\r\n' if b'\r\n' in original else b'\n'
    # Keep the encoding declaration in its original leading position.
    charset = re.search(br'<meta\b[^>]*charset[^>]*>', head, re.I)
    offset = heads[0].end() + (charset.end() if charset else 0)
    result = original[:offset] + newline + TAG + original[offset:]
    if result.replace(newline + TAG, b'', 1) != original:
        raise ValueError('Unexpected change outside the verification tag')
    return result


def fetch_page(url):
    request = urllib.request.Request(url, headers={
        'Cache-Control': 'no-cache',
        'User-Agent': 'Mozilla/5.0 (compatible; QRVidea-Deployment-Check/1.0)',
    })
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(request, timeout=20) as response:
        if response.status != 200:
            raise RuntimeError('Homepage HTTP check failed: ' + url)
        return response.read()


def main():
    if os.geteuid() != 0:
        raise SystemExit('Run using sudo python3 -u add-verification.py')
    ids = run('docker', 'ps', '-q', '--filter',
              'label=com.docker.compose.project=qrvidea_monorepo', '--filter',
              'label=com.docker.compose.service=site').decode().split()
    if len(ids) != 1:
        raise RuntimeError('Expected exactly one running QRVidea site container')
    cid = ids[0]
    info = json.loads(run('docker', 'inspect', cid))[0]
    if any(m['Destination'] == '/site' or m['Destination'] == '/site/app'
           or PAGE.startswith(m['Destination'].rstrip('/') + '/') or m['Destination'] == PAGE
           for m in info['Mounts']):
        raise RuntimeError('Homepage is mounted; refusing image-only persistence')
    labels = info['Config']['Labels']
    configs = labels.get('com.docker.compose.project.config_files', '').split(',')
    changes = []
    for name in configs:
        path = Path(name).resolve()
        if (BASE / 'releases').resolve() not in path.parents or path.suffix != '.json':
            raise RuntimeError('Unexpected Compose configuration: ' + str(path))
        raw = path.read_bytes()
        config = json.loads(raw)
        if 'site' in config.get('services', {}):
            if config['services']['site'].get('image') != info['Config']['Image']:
                raise RuntimeError('Site image differs from running container; review required')
            changes.append((path, raw, config))
    if len(changes) != 1:
        raise RuntimeError('Expected one authoritative site Compose configuration')
    urls = ('http://127.0.0.1:43165/', 'https://videa.qrveo.com/')
    for url in urls:
        fetch_page(url)
    print('PREFLIGHT_OK: local and public homepage accessible', flush=True)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup = BASE / 'incoming/google-search-console-20261119-r1/backups' / stamp
    backup.mkdir(parents=True, mode=0o700)
    run('docker', 'cp', cid + ':' + PAGE, str(backup / 'welcome.original.html'))
    original = (backup / 'welcome.original.html').read_bytes()
    updated = add_tag(original)
    (backup / 'welcome.updated.html').write_bytes(updated)
    (backup / 'welcome.updated.html').chmod(0o644)
    for path, raw, _ in changes:
        (backup / path.name).write_bytes(raw)
    image = 'qrvidea/site:gsc-' + hashlib.sha256(updated).hexdigest()[:16]
    with tempfile.TemporaryDirectory(prefix='gsc-', dir=backup) as folder:
        context = Path(folder)
        (context / 'welcome.html').write_bytes(updated)
        (context / 'welcome.html').chmod(0o644)
        (context / 'Dockerfile').write_text(
            'FROM ' + info['Image'] + '\nCOPY welcome.html ' + PAGE + '\n')
        run('docker', 'build', '--network', 'none', '--pull=false', '-t', image, str(context),
            env=dict(os.environ, DOCKER_BUILDKIT='0'))
    probe = run('docker', 'run', '--rm', '--network', 'none', '--entrypoint', 'python',
                image, '-c', 'from pathlib import Path; import hashlib; '
                'print(hashlib.sha256(Path("' + PAGE + '").read_bytes()).hexdigest())')
    if probe.decode().strip() != hashlib.sha256(updated).hexdigest():
        raise RuntimeError('New image homepage check failed')
    changed = []
    live_attempted = False
    try:
        for path, _, config in changes:
            config['services']['site']['image'] = image
            temp = path.with_name(path.name + '.gsc-tmp')
            temp.write_text(json.dumps(config, ensure_ascii=False, indent=2) + '\n')
            shutil.copystat(path, temp)
            os.chown(temp, path.stat().st_uid, path.stat().st_gid)
            os.replace(temp, path)
            changed.append(path)
        live_attempted = True
        run('docker', 'cp', str(backup / 'welcome.updated.html'), cid + ':' + PAGE)
        for url in urls:
            body = fetch_page(url)
            if add_tag(body) != body:
                raise RuntimeError('Homepage verification failed: ' + url)
        receipt = {'container': cid, 'previous_image': info['Config']['Image'],
                   'new_image': image, 'compose': [str(x) for x in changed],
                   'sha256': hashlib.sha256(updated).hexdigest(), 'backup': str(backup)}
        (backup / 'result.json').write_text(json.dumps(receipt, indent=2) + '\n')
        print('GSC_DEPLOYED: live homepage verified; Compose image persisted; no restart', flush=True)
        print('BACKUP: ' + str(backup), flush=True)
    except Exception:
        for path, raw, _ in changes:
            if path in changed:
                path.write_bytes(raw)
        if live_attempted:
            run('docker', 'cp', str(backup / 'welcome.original.html'), cid + ':' + PAGE)
        print('GSC_ROLLED_BACK: original homepage and Compose image restored', flush=True)
        raise


if __name__ == '__main__':
    main()
