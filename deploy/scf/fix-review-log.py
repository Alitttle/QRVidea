#!/usr/bin/env python3
"""Restore the missing review history table on the existing QRVidea deployment."""
import os
from pathlib import Path
import re
import subprocess
import sys


def docker(*args, **kwargs):
    return subprocess.check_output(['docker'] + list(args), stderr=subprocess.PIPE, **kwargs)


def service(project, name):
    ids = docker('ps', '-q', '--filter', 'label=com.docker.compose.project=' + project,
                 '--filter', 'label=com.docker.compose.service=' + name).decode().split()
    if len(ids) != 1:
        raise RuntimeError('EXPECTED_ONE_' + name.upper())
    return ids[0]


def prepare_table(query, migration):
    result = query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'video_review_log';")
    if result not in ('0', '1'):
        raise RuntimeError('UNEXPECTED_TABLE_COUNT')
    created = result == '0'
    if created:
        query(migration)
    query('''SELECT id, video_pool_id, userid, action, status_before, status_after, reason,
                    reviewer_type, reviewer_id, reviewer_name, created_at
               FROM video_review_log ORDER BY created_at DESC, id DESC LIMIT 0;''')
    return created


def main():
    if os.geteuid() != 0:
        raise RuntimeError('RUN_WITH_SUDO')
    api = service('qrvidea_monorepo', 'api')
    mysql = service('qrvidea_exp2gb', 'mysql')
    database = docker('exec', api, 'sh', '-c', 'printf %s "${MYSQL_DB_PRIMARY:-polyv}"').decode().strip()
    if not re.fullmatch(r'[A-Za-z0-9_]+', database):
        raise RuntimeError('UNEXPECTED_DATABASE_NAME')

    def query(statement):
        return docker('exec', '-i', mysql, 'sh', '-c',
                      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -N -B -uroot --default-character-set=utf8mb4 "$1"',
                      'review-log', database, input=statement.encode()).decode().strip()

    resolved = query('SELECT DATABASE();')
    if resolved != database:
        raise RuntimeError('PRIMARY_DATABASE_MISMATCH')
    logs = docker('logs', '--tail', '1500', api).decode('utf-8', errors='replace')
    if re.search(r"(?:Table '[^']*\.video_review_log' doesn't exist|ER_NO_SUCH_TABLE[^\n]*video_review_log)", logs, re.I):
        print('REVIEW_DETAIL_MISSING_TABLE_ERROR_SEEN', flush=True)
    migration = Path(__file__).with_name('video-review-log.sql').read_text(encoding='utf-8')
    created = prepare_table(query, migration)
    print('REVIEW_LOG_CREATED' if created else 'REVIEW_LOG_ALREADY_PRESENT', flush=True)
    print('REVIEW_LOG_READY', flush=True)


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as error:
        # Print only MySQL error codes, never statements, credentials or application log content.
        number = re.search(r'ERROR (\d+)', (error.stderr or b'').decode('utf-8', errors='replace'))
        print('REVIEW_LOG_FIX_FAILED ' + (number.group(1) if number else 'DOCKER_COMMAND'), flush=True)
        sys.exit(1)
    except Exception as error:
        print('REVIEW_LOG_FIX_FAILED ' + (str(error) if isinstance(error, RuntimeError) else type(error).__name__), flush=True)
        sys.exit(1)
