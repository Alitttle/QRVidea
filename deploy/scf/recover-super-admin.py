#!/usr/bin/env python3
"""List or reset an existing active platform admin; password stays in the terminal."""
import argparse
import datetime
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import urllib.request

SAFE = re.compile(r'^[A-Za-z0-9_.-]{1,64}$')
DATABASE = re.compile(r'^[A-Za-z0-9_]+$')
BACKUPS = Path('/home/videaadmin/apps/qrvidea/admin-recovery-backups')


def docker(*args, **kwargs):
    return subprocess.check_output(['docker'] + list(args), stderr=subprocess.PIPE, **kwargs).decode('utf-8')


def find_container(part):
    matches = [n for n in docker('ps', '--format', '{{.Names}}').split() if part in n]
    if len(matches) != 1:
        raise RuntimeError('Cannot uniquely locate ' + part + ' container')
    return matches[0]


def sql(mysql, db, query):
    if not DATABASE.fullmatch(db):
        raise ValueError('Invalid database name')
    return docker('exec', '-i', mysql, 'sh', '-c',
                  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -N -B -uroot --default-character-set=utf8mb4 ' + db,
                  input=query.encode('utf-8'))


def password_hash(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(salt), 310000, 32).hex()


def reset_query(admin_id, old_hash, old_salt, new_hash, new_salt):
    if not SAFE.fullmatch(admin_id):
        raise ValueError('Invalid account identifier')
    for value, size in ((old_hash, 64), (new_hash, 64), (old_salt, 32), (new_salt, 32)):
        if not re.fullmatch('[0-9a-f]{%d}' % size, value):
            raise ValueError('Unexpected credential format')
    return ("UPDATE super_admin SET password='%s',salt='%s' WHERE admin_id='%s' "
            "AND password='%s' AND salt='%s' AND is_active=1; SELECT ROW_COUNT();\n"
            % (new_hash, new_salt, admin_id, old_hash, old_salt))


def login_request(path, body, token=None):
    headers = {'Content-Type': 'application/json', 'User-Agent': 'QRVidea-Admin-Recovery/1.0'}
    if token:
        headers['x-auth-token'] = token
    req = urllib.request.Request('http://127.0.0.1:43115/super-manager/auth/' + path,
                                 data=json.dumps(body).encode('utf-8'), headers=headers)
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=15) as response:
        return json.loads(response.read().decode('utf-8'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reset', action='store_true', help='Interactively reset one existing active account')
    options = parser.parse_args()
    if os.geteuid() != 0:
        raise RuntimeError('Run this script with sudo on the server')
    mysql, api = find_container('mysql'), find_container('-api-')
    db = docker('exec', api, 'sh', '-c', 'printf %s "$MYSQL_DB_CUPLAYER"').strip() or 'cuplayer'
    accounts = sql(mysql, db, 'SELECT username,is_active FROM super_admin ORDER BY username;\n').strip()
    print('现有平台管理员（第二列 1=启用，0=禁用）：', flush=True)
    print(accounts or '没有管理员账号；本工具不会新建账号', flush=True)
    if not options.reset or not accounts:
        return
    if not sys.stdin.isatty():
        raise RuntimeError('Use an interactive SSH terminal: ssh -t')
    username = input('输入需要重置的现有管理员账号：').strip()
    if not SAFE.fullmatch(username):
        raise ValueError('Invalid username format')
    rows = sql(mysql, db, "SELECT admin_id,password,salt,is_active FROM super_admin WHERE username='%s';\n" % username).strip().splitlines()
    if len(rows) != 1:
        raise RuntimeError('Expected exactly one existing account')
    admin_id, old_hash, old_salt, active = rows[0].split('\t')
    if active != '1':
        raise RuntimeError('Account is disabled; this tool will not enable it')
    print('只修改该账号密码，保留账号和权限。新密码不显示，也不会写入日志。', flush=True)
    password = getpass.getpass('设置新密码（12-20位，含大小写字母和数字）：')
    if not (12 <= len(password) <= 20 and re.search('[A-Z]', password)
            and re.search('[a-z]', password) and re.search('[0-9]', password)):
        raise ValueError('Password must be 12-20 characters with upper/lowercase and a digit')
    if password != getpass.getpass('再次输入新密码：'):
        raise ValueError('Passwords differ; nothing changed')
    new_salt = os.urandom(16).hex()
    new_hash = password_hash(password, new_salt)
    query = reset_query(admin_id, old_hash, old_salt, new_hash, new_salt)
    BACKUPS.mkdir(parents=True, exist_ok=True, mode=0o700)
    BACKUPS.chmod(0o700)
    stamp = datetime.datetime.utcnow().strftime('%Y%m%dT%H%M%S%fZ')
    backup = BACKUPS / (stamp + '.json')
    fd = os.open(str(backup), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as stream:
        json.dump({'admin_id': admin_id, 'username': username, 'password': old_hash, 'salt': old_salt}, stream)
    if sql(mysql, db, query).strip().splitlines()[-1] != '1':
        raise RuntimeError('Concurrent change detected; no credential overwritten')
    try:
        result = login_request('login', {'username': username, 'password': password})
        if result.get('status') != 'success':
            raise RuntimeError('New password login check failed')
    except Exception:
        restore = reset_query(admin_id, new_hash, new_salt, old_hash, old_salt)
        restored = sql(mysql, db, restore).strip().splitlines()[-1] == '1'
        raise RuntimeError('Login check failed; original credentials restored=' + str(restored))
    # A successful login invalidates that administrator's old single-session token.
    token = (result.get('data') or {}).get('accessToken')
    if token:
        try:
            login_request('logout', {}, token)
        except Exception:
            print('登录校验成功；临时校验会话将在你下次登录时替换。', flush=True)
    print('ADMIN_RESET_OK: ' + username, flush=True)
    print('使用你刚设置的新密码登录 https://videa.qrveo.com/app/#/platform-admin/login', flush=True)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, ValueError) as error:
        print('RECOVERY_STOPPED: ' + str(error), flush=True)
        sys.exit(1)
    except Exception as error:
        print('RECOVERY_STOPPED: ' + type(error).__name__ + '; no passwords printed', flush=True)
        sys.exit(1)
