"""Package compiled API output against the already verified production base image."""
import hashlib
import argparse
import json
from pathlib import Path
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path, default=ROOT / 'services/scf-transcoder/artifacts/api-release')
parser.add_argument('--metadata', type=Path, help='Previously inspected base image metadata; no Docker required')
parser.add_argument('--release', default='scf-20261112-r1')
args = parser.parse_args()
if not args.release or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in args.release):
    parser.error('Invalid release identifier')
OUT = args.output.resolve()
DOCKER = [r'C:\Program Files\Docker\Docker\resources\bin\docker.exe', '--context', 'desktop-linux']
BASE = 'qrvidea/api:c6d267f'
fields = ('Env', 'WorkingDir', 'Entrypoint', 'Cmd', 'User', 'ExposedPorts', 'Volumes', 'Healthcheck')
if args.metadata:
    records = json.loads(args.metadata.read_text())
    if len(records) != 1 or records[0]['service'] != 'api' or records[0]['base_ref'] != BASE:
        raise RuntimeError('Unexpected base image metadata')
    base_layers, config_fields = records[0]['base_layers'], records[0]['config_fields']
else:
    info = json.loads(subprocess.check_output(DOCKER + ['image', 'inspect', BASE]))[0]
    base_layers = info['RootFS']['Layers']
    config_fields = {key: info['Config'].get(key) for key in fields}
OUT.mkdir(parents=True, exist_ok=True)
patch = OUT / 'patches/api'
patch.mkdir(parents=True, exist_ok=True)
dist = ROOT / 'services/api/dist'
assert (dist / 'encoder/scf.controller.js').is_file()
assert (dist / 'main.js').is_file() and (dist / 'worker.js').is_file()
with tarfile.open(patch / 'payload-0.tar.gz', 'w:gz') as archive:
    archive.add(str(dist), arcname='dist')
(patch / 'Dockerfile').write_text('ARG BASE_IMAGE\nFROM ${BASE_IMAGE}\n'
    'RUN rm -rf -- /data/cuplayer-mexico-server/dist\n'
    'ADD ["payload-0.tar.gz", "/data/cuplayer-mexico-server/"]\n'
    'LABEL org.qrvidea.release="' + args.release + '"\n')
(OUT / 'patch-images.json').write_text(json.dumps([{
    'service': 'api', 'ref': 'qrvidea/api:' + args.release, 'base_ref': BASE,
    'base_layers': base_layers,
    'config_fields': config_fields,
}], indent=2))
with tarfile.open(OUT / 'runtime-patches.tar.gz', 'w:gz') as archive:
    archive.add(str(OUT / 'patches'), arcname='patches')
manifest = {file.relative_to(dist).as_posix(): hashlib.sha256(file.read_bytes()).hexdigest()
            for file in sorted(dist.rglob('*')) if file.is_file()}
(OUT / 'compiled-manifest.json').write_text(json.dumps(manifest, indent=2))
print('PACKAGED_API', len(manifest), 'files;', (OUT / 'runtime-patches.tar.gz').stat().st_size, 'bytes')
