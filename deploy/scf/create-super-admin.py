#!/usr/bin/env python3
"""Create one QRVidea platform super admin. Run with sudo on the server.

The password is typed in the user's own terminal (no echo) and only a
PBKDF2-SHA256 hash is written. Existing usernames are never modified.
"""
import getpass
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request
import uuid

USERNAME_RE = re.compile(r'^[A-Za-z0-9_.-]{3,64}$')
DB_RE = re.compile(r'^[A-Za-z0-9_]+$')
DEFAULT_USERNAME = 'videaadmin'
LOCAL_LOGIN = 'http://127.0.0.1:43115/super-manager/auth/login'


def fail(message):
    print('SUPER_ADMIN_CREATE_FAILED: ' + message, flush=True)
    sys.exit(1)


def docker(*args, input_text=None):
    return subprocess.run(
        ['docker', *args],
        input=input_text,
        universal_newlines=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )


def container(name_part):
    names = docker('ps', '--format', '{{.Names}}').stdout.split()
    matches = [name for name in names if name_part in name]
    if len(matches) != 1:
        fail('无法唯一定位 %s 容器（找到 %d 个）' % (name_part, len(matches)))
    return matches[0]


def container_env(name, key):
    return docker('exec', name, 'sh', '-c', 'printf %s "$' + key + '"').stdout


def mysql_exec(mysql, database, sql):
    return docker(
        'exec', '-i', mysql, 'sh', '-c',
        'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -N -uroot '
        '--default-character-set=utf8mb4 %s' % database,
        input_text=sql,
    )


def main():
    dry_run = '--dry-run' in sys.argv[1:]
    if os.geteuid() != 0:
        fail('请在服务器上用 sudo 运行')

    mysql = container('mysql')
    api = container('api')

    database = container_env(api, 'MYSQL_DB_CUPLAYER').strip() or 'cuplayer'
    if not DB_RE.match(database):
        fail('数据库名格式异常')

    username = DEFAULT_USERNAME
    if not USERNAME_RE.match(username):
        fail('用户名格式异常')

    try:
        exists = mysql_exec(
            mysql, database,
            "SELECT COUNT(*) FROM information_schema.tables "
            "WHERE table_schema=%s AND table_name='super_admin';"
            % ("'" + database + "'"),
        ).stdout.split()
    except subprocess.CalledProcessError:
        fail('无法连接 MySQL 或读取表信息，请检查容器状态')

    # mysql batch output is "count" on its own line(s); a zero means table missing.
    if not exists or exists[-1] != '1':
        fail('super_admin 表不存在，请先完成数据库初始化')

    try:
        current = mysql_exec(
            mysql, database,
            "SELECT admin_id FROM super_admin WHERE username='%s';" % username,
        ).stdout.strip()
    except subprocess.CalledProcessError:
        fail('查询用户名失败，请检查数据库状态')
    if current:
        fail('用户名 videaadmin 已存在；脚本不会修改已有账号')

    if dry_run:
        print('DRY_RUN_OK: 容器、数据库和用户名校验通过；未写入任何数据', flush=True)
        return

    print('即将创建平台超管账号：%s' % username, flush=True)
    password = getpass.getpass('设置管理员密码（输入不显示）: ')
    if len(password) < 12 or len(password) > 128:
        fail('密码长度需为 12-128 位')
    if password != getpass.getpass('再次输入密码: '):
        fail('两次输入的密码不一致')

    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 310000, 32)
    admin_id = str(uuid.uuid4())
    sql = (
        "INSERT INTO super_admin "
        "(admin_id, username, password, salt, nickname, is_active) VALUES "
        "('%s', '%s', '%s', '%s', '%s', 1);\n"
        % (admin_id, username, digest.hex(), salt.hex(), username)
    )
    try:
        mysql_exec(mysql, database, sql)
    except subprocess.CalledProcessError:
        fail('写入失败（可能是用户名冲突或表结构不符），未输出任何密码信息')

    print('ACCOUNT_CREATED: %s' % username, flush=True)

    body = json.dumps({'username': username, 'password': password}).encode('utf-8')
    request = urllib.request.Request(
        LOCAL_LOGIN, data=body, headers={'Content-Type': 'application/json'}
    )
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(request, timeout=15) as response:
            result = json.loads(response.read().decode('utf-8'))
        if result.get('status') == 'success':
            print('LOGIN_VERIFIED: 可用该账号登录平台后台', flush=True)
        else:
            fail('账号已创建，但本地登录校验未通过：' + str(result.get('message', '')))
    except Exception as error:
        fail('账号已创建，但登录校验请求失败：' + type(error).__name__)

    print('NEXT: 打开 https://videa.qrveo.com/app/#/platform-admin/login 登录', flush=True)


if __name__ == '__main__':
    main()
