"""Personal account security; independent of company roles and email delivery."""

import hashlib
import re
import secrets
import time

from media_library import LibraryError

IDLE_SECONDS = 12 * 60 * 60
PASSWORD_MIN = 8
PASSWORD_MAX = 20
# Existing accounts may still use the previous password length.
LOGIN_PASSWORD_MAX = 128


class SecurityError(LibraryError):
    pass


def initialize(db):
    columns = {row['name'] for row in db.execute('PRAGMA table_info(sessions)')}
    for name, kind in (('id', 'TEXT'), ('created_at', 'INTEGER'), ('last_seen', 'INTEGER'), ('user_agent', "TEXT NOT NULL DEFAULT ''")):
        if name not in columns:
            db.execute(f'ALTER TABLE sessions ADD COLUMN {name} {kind}')
    now = int(time.time())
    for row in db.execute('SELECT token_hash FROM sessions WHERE id IS NULL').fetchall():
        db.execute('UPDATE sessions SET id=?,created_at=?,last_seen=? WHERE token_hash=?',
                   (secrets.token_urlsafe(12), now, now, row['token_hash']))
    db.execute('CREATE UNIQUE INDEX IF NOT EXISTS session_public_id ON sessions(id)')
    db.executescript('''
        CREATE TABLE IF NOT EXISTS recovery_codes (
            user_id TEXT NOT NULL REFERENCES users(id), code_hash TEXT NOT NULL,
            created_at INTEGER NOT NULL, PRIMARY KEY(user_id,code_hash)
        );
        CREATE TABLE IF NOT EXISTS security_limits (
            key TEXT PRIMARY KEY, failures INTEGER NOT NULL, reset_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS security_events (
            id INTEGER PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
            action TEXT NOT NULL, created_at INTEGER NOT NULL
        );
    ''')


def valid_password(value):
    return (isinstance(value, str) and PASSWORD_MIN <= len(value) <= PASSWORD_MAX
            and re.search(r'[a-z]', value) is not None
            and re.search(r'[A-Z]', value) is not None
            and re.search(r'[0-9]', value) is not None)


def event(db, user_id, action):
    db.execute('INSERT INTO security_events(user_id,action,created_at) VALUES(?,?,?)',
               (user_id, action, int(time.time())))
    db.execute('DELETE FROM security_events WHERE user_id=? AND id NOT IN '
               '(SELECT id FROM security_events WHERE user_id=? ORDER BY id DESC LIMIT 100)', (user_id, user_id))


def keys(scope, identity, ip):
    return [(scope + ':account:' + hashlib.sha256(identity.encode()).hexdigest(), 5),
            (scope + ':address:' + hashlib.sha256(ip.encode()).hexdigest(), 30)]


def check_limit(db, buckets):
    now = int(time.time())
    db.execute('DELETE FROM security_limits WHERE reset_at<=?', (now,))
    for key, maximum in buckets:
        row = db.execute('SELECT * FROM security_limits WHERE key=?', (key,)).fetchone()
        if row and row['failures'] >= maximum:
            raise SecurityError(429, 'errorLoginLimited')


def failure(db, buckets):
    for key, _ in buckets:
        db.execute('INSERT INTO security_limits(key,failures,reset_at) VALUES(?,1,?) '
                   'ON CONFLICT(key) DO UPDATE SET failures=failures+1', (key, int(time.time()) + 15 * 60))


def clear_account_limit(db, buckets):
    db.execute('DELETE FROM security_limits WHERE key=?', (buckets[0][0],))


def credentials(body):
    email, password = body.get('email'), body.get('password')
    if not isinstance(email, str) or not isinstance(password, str) or len(email) > 254 or len(password) > LOGIN_PASSWORD_MAX:
        raise SecurityError(400, 'errorBadRequest')
    return email.strip().lower(), password


def login(db, body, ip, matches, dummy_hash):
    email, password = credentials(body)
    buckets = keys('login', email, ip)
    check_limit(db, buckets)
    user = db.execute("SELECT * FROM users WHERE email=? AND kind='registered'", (email,)).fetchone()
    correct = matches(password, user['password_hash'] if user else dummy_hash)
    if not user or not correct:
        failure(db, buckets)
        raise SecurityError(401, 'errorLogin')
    clear_account_limit(db, buckets)
    event(db, user['id'], 'login')
    return user


def reauthenticate(db, user, body, ip, matches):
    buckets = keys('reauth', user['id'], ip)
    check_limit(db, buckets)
    password = body.get('current_password')
    if not isinstance(password, str) or len(password) > LOGIN_PASSWORD_MAX or not matches(password, user['password_hash']):
        failure(db, buckets)
        raise SecurityError(403, 'errorCurrentPassword')
    clear_account_limit(db, buckets)


def overview(db, user):
    now = int(time.time())
    sessions = db.execute('SELECT id,created_at,last_seen,expires_at,user_agent,token_hash FROM sessions '
                          'WHERE user_id=? AND expires_at>? AND last_seen>? ORDER BY last_seen DESC,id',
                          (user['id'], now, now - IDLE_SECONDS)).fetchall()
    return {
        'sessions': [{**{key: row[key] for key in ('id', 'created_at', 'last_seen', 'expires_at', 'user_agent')},
                      'current': row['token_hash'] == user['session_hash']} for row in sessions],
        'recovery_remaining': db.execute('SELECT COUNT(*) FROM recovery_codes WHERE user_id=?', (user['id'],)).fetchone()[0],
        'events': [dict(row) for row in db.execute('SELECT action,created_at FROM security_events WHERE user_id=? ORDER BY id DESC LIMIT 20', (user['id'],))],
    }


def change_password(db, user, body, ip, matches, hash_password):
    reauthenticate(db, user, body, ip, matches)
    password = body.get('new_password')
    if not valid_password(password):
        raise SecurityError(400, 'errorPasswordPolicy')
    if matches(password, user['password_hash']):
        raise SecurityError(400, 'errorPasswordUnchanged')
    db.execute('UPDATE users SET password_hash=? WHERE id=?', (hash_password(password), user['id']))
    db.execute('DELETE FROM sessions WHERE user_id=?', (user['id'],))
    event(db, user['id'], 'password_changed')


def create_recovery_codes(db, user, body, ip, matches):
    reauthenticate(db, user, body, ip, matches)
    codes = ['-'.join([value[i:i + 8] for i in range(0, 32, 8)]) for value in [secrets.token_hex(16).upper() for _ in range(8)]]
    db.execute('DELETE FROM recovery_codes WHERE user_id=?', (user['id'],))
    db.executemany('INSERT INTO recovery_codes(user_id,code_hash,created_at) VALUES(?,?,?)',
                   [(user['id'], recovery_hash(code), int(time.time())) for code in codes])
    event(db, user['id'], 'recovery_created')
    return codes


def recovery_hash(value):
    return hashlib.sha256(value.replace('-', '').replace(' ', '').upper().encode()).hexdigest()


def recover(db, body, ip, hash_password):
    email, code, password = body.get('email'), body.get('code'), body.get('new_password')
    if not isinstance(email, str) or len(email) > 254 or not isinstance(code, str) or len(code) > 100:
        raise SecurityError(400, 'errorBadRequest')
    email = email.strip().lower()
    buckets = keys('recovery', email, ip)
    check_limit(db, buckets)
    if not valid_password(password):
        raise SecurityError(400, 'errorPasswordPolicy')
    user = db.execute("SELECT id FROM users WHERE email=? AND kind='registered'", (email,)).fetchone()
    stored = db.execute('SELECT code_hash FROM recovery_codes WHERE user_id=? AND code_hash=?',
                        (user['id'] if user else '', recovery_hash(code))).fetchone()
    if not user or not stored:
        failure(db, buckets)
        raise SecurityError(400, 'errorRecoveryCode')
    db.execute('DELETE FROM recovery_codes WHERE user_id=? AND code_hash=?', (user['id'], stored['code_hash']))
    db.execute('UPDATE users SET password_hash=? WHERE id=?', (hash_password(password), user['id']))
    db.execute('DELETE FROM sessions WHERE user_id=?', (user['id'],))
    clear_account_limit(db, buckets)
    db.execute('DELETE FROM security_limits WHERE key=?', (keys('login', email, ip)[0][0],))
    event(db, user['id'], 'password_recovered')


def revoke(db, user, body):
    session_id = body.get('session_id')
    if session_id == 'others':
        db.execute('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', (user['id'], user['session_hash']))
    elif isinstance(session_id, str):
        row = db.execute('SELECT token_hash FROM sessions WHERE id=? AND user_id=?', (session_id, user['id'])).fetchone()
        if not row or row['token_hash'] == user['session_hash']:
            raise SecurityError(404, 'errorSessionNotFound')
        db.execute('DELETE FROM sessions WHERE id=? AND user_id=?', (session_id, user['id']))
    else:
        raise SecurityError(400, 'errorBadRequest')
    event(db, user['id'], 'sessions_revoked')
