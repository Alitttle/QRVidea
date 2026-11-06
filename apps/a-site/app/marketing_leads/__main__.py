"""Local setup and trusted owner bootstrap; no SaaS account can self-promote."""
import argparse
import getpass
import json
import secrets
import subprocess
import sys
import time
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP / 'vendor'))
from . import Service, LeadError


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['setup', 'owner'])
    parser.add_argument('--data', type=Path, default=APP / 'data')
    args = parser.parse_args()
    args.data.mkdir(parents=True, exist_ok=True)
    target = args.data / 'marketing-leads.json'
    if args.action == 'setup':
        if not target.exists():
            config = {'enabled': True, 'rateSecret': secrets.token_hex(32),
                      'mysql': {'host': '127.0.0.1', 'port': 13308, 'user': 'qrveo_marketing',
                                'password': secrets.token_hex(24), 'database': 'qrveo_marketing'},
                      'mailpitPort': 1026, 'notifyTo': 'marketing@qrveo.local'}
            # Secrets are server-side files, never served by the static route whitelist.
            target.write_text(json.dumps(config, indent=2), encoding='utf-8')
            (args.data / 'marketing-compose.env').write_text(
                f'MYSQL_ROOT_PASSWORD={secrets.token_hex(24)}\nMYSQL_PASSWORD={config["mysql"]["password"]}\n', encoding='utf-8')
        envfile = args.data / 'marketing-compose.env'
        if not envfile.exists():
            raise SystemExit('Missing server-only compose environment file. Restore it; do not overwrite an existing database.')
        docker = r'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
        subprocess.run([docker, 'compose', '--env-file', str(envfile), '-f', str(APP / 'marketing-leads/compose.yaml'),
                        'up', '-d', '--pull', 'never'], check=True)
        instance = Service(json.loads(target.read_text(encoding='utf-8')))
        for attempt in range(60):
            try:
                instance.initialize()
                print('MySQL marketing schema ready. Mailpit: http://127.0.0.1:8026 . No platform account created automatically.')
                return
            except Exception:
                time.sleep(2)
        raise SystemExit('MySQL is not ready. Check the dedicated marketing containers and server-only config.')
    if not target.exists():
        raise SystemExit('Run setup first.')
    instance = Service(json.loads(target.read_text(encoding='utf-8')))
    instance.initialize()
    email = input('Platform owner email: ').strip()
    password = getpass.getpass('Platform password (8-128 characters): ')
    if password != getpass.getpass('Confirm password: '):
        raise SystemExit('Passwords do not match.')
    try:
        instance.add_operator(email, password, 'owner')
    except LeadError as error:
        raise SystemExit(f'Owner not created: {error.code}') from None
    print('Platform owner created. Sign in at /platform-ops . This is independent of your SaaS login.')


if __name__ == '__main__':
    main()
