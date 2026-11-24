#!/usr/bin/env python3
"""Save an existing invoke-only CAM identity without echoing it or activating SCF."""
import getpass
import json
import os
from pathlib import Path
import sys
import tempfile

TARGET = Path('/home/videaadmin/apps/qrvidea/releases/scf-20261112-r1')


def save_credentials(secret_id, secret_key, directory=TARGET):
    if not secret_id.startswith('AKID') or len(secret_id) < 16 or len(secret_key) < 16:
        raise ValueError('Invalid credential format')
    if any(character.isspace() for character in secret_id + secret_key):
        raise ValueError('Credentials must contain no whitespace')
    target = directory / 'invoke-credentials.private.json'
    if target.exists():
        raise RuntimeError('Credentials already saved; inspect before replacing')
    fd, temporary = tempfile.mkstemp(prefix='.invoke-', dir=str(directory))
    try:
        with os.fdopen(fd, 'w') as stream:
            json.dump({'SCF_SECRET_ID': secret_id, 'SCF_SECRET_KEY': secret_key,
                       'SCF_FUNCTION_NAME': 'videa-hls-transcode-v2',
                       'SCF_REGION': 'na-siliconvalley', 'SCF_NAMESPACE': 'default',
                       'SCF_QUALIFIER': '$LATEST', 'SCF_MAX_CONCURRENT': '1'}, stream)
            stream.write('\n')
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(temporary, 0o600)
        os.link(temporary, str(target))
    finally:
        os.unlink(temporary)


if __name__ == '__main__':
    try:
        if os.geteuid() != 0 or not sys.stdin.isatty():
            raise RuntimeError('Run using sudo in your interactive SSH terminal')
        if not (TARGET / 'state.json').is_file():
            raise RuntimeError('Stage the API first')
        print('Use a dedicated CAM identity with InvokeFunction permission on this function only.')
        secret_id = getpass.getpass('SCF SecretId (hidden): ').strip()
        secret_key = getpass.getpass('SCF SecretKey (hidden): ').strip()
        if secret_key != getpass.getpass('Repeat SecretKey (hidden): ').strip():
            raise ValueError('SecretKey confirmation differs')
        save_credentials(secret_id, secret_key)
        print('CREDENTIALS_SAVED: root-only file; running API unchanged; SCF NOT enabled')
    except Exception as error:
        print('CREDENTIAL_SAVE_FAILED: ' + type(error).__name__)
        sys.exit(1)
