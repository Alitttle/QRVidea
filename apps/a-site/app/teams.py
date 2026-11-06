"""Workspace membership is checked on every request; content outlives its creator."""

import hashlib
import re
import secrets
import time
import quotas

from media_library import LibraryError

ROLES = {
    'owner': ['read', 'edit', 'publish', 'manage_content', 'manage_team'],
    'admin': ['read', 'edit', 'publish', 'manage_content', 'manage_team'],
    'editor': ['read', 'edit'],
    'viewer': ['read'],
}


def personal(db, user_id):
    db.execute("INSERT OR IGNORE INTO workspaces(id,owner_user_id,name) VALUES(?,?,'Mi empresa')", (user_id, user_id))
    db.execute("INSERT OR IGNORE INTO memberships(workspace_id,user_id,role) VALUES(?,?,'owner')", (user_id, user_id))


def initialize(db):
    schema = '''
        CREATE TABLE IF NOT EXISTS workspaces (
            id TEXT PRIMARY KEY, owner_user_id TEXT NOT NULL REFERENCES users(id),
            name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS memberships (
            workspace_id TEXT NOT NULL REFERENCES workspaces(id), user_id TEXT NOT NULL REFERENCES users(id),
            role TEXT NOT NULL CHECK(role IN ('owner','admin','editor','viewer')),
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(workspace_id,user_id)
        );
        CREATE TABLE IF NOT EXISTS invitations (
            id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
            email TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','editor','viewer')),
            token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
            created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS team_events (
            id INTEGER PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
            actor_id TEXT NOT NULL REFERENCES users(id), action TEXT NOT NULL, target TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS membership_user ON memberships(user_id);
    '''
    for statement in schema.split(';'):
        if statement.strip():
            db.execute(statement)
    for row in db.execute('SELECT id FROM users').fetchall():
        personal(db, row['id'])
    for table in ('pages', 'assets', 'uploads'):
        columns = {r['name'] for r in db.execute('PRAGMA table_info(' + table + ')')}
        if 'workspace_id' not in columns:
            db.execute('ALTER TABLE ' + table + ' ADD COLUMN workspace_id TEXT REFERENCES workspaces(id)')
        db.execute('UPDATE ' + table + ' SET workspace_id=owner_id WHERE workspace_id IS NULL AND owner_id IN (SELECT id FROM workspaces)')
        db.execute('CREATE INDEX IF NOT EXISTS ' + table + '_workspace ON ' + table + '(workspace_id)')
    if 'workspace_id' not in {r['name'] for r in db.execute('PRAGMA table_info(sessions)')}:
        db.execute('ALTER TABLE sessions ADD COLUMN workspace_id TEXT REFERENCES workspaces(id)')
    db.execute('UPDATE sessions SET workspace_id=user_id WHERE workspace_id IS NULL')


def context(db, user, requested=None):
    workspace_id = requested or user['selected_workspace'] or user['id']
    if not isinstance(workspace_id, str):
        raise LibraryError(400, 'errorBadRequest')
    row = db.execute('''SELECT w.*,m.role FROM workspaces w JOIN memberships m ON m.workspace_id=w.id
        WHERE w.id=? AND m.user_id=?''', (workspace_id, user['id'])).fetchone()
    if not row:
        raise LibraryError(403, 'errorWorkspaceAccess')
    result = dict(user)
    result.update(workspace_id=row['id'], role=row['role'], workspace_name=row['name'])
    result['permissions'] = [p for p in ROLES[row['role']] if user['kind'] != 'guest' or p != 'manage_team']
    return result


def require(user, permission):
    if permission not in user['permissions']:
        raise LibraryError(403, 'errorRolePermission')


def mine(db, user):
    return [dict(r) for r in db.execute('''SELECT w.id,w.name,m.role FROM workspaces w
        JOIN memberships m ON m.workspace_id=w.id WHERE m.user_id=? ORDER BY w.created_at,w.id''', (user['id'],))]


def identity(db, user):
    return {k: user[k] for k in ('id', 'email', 'kind', 'expires_at', 'permissions')} | {
        'workspace': {'id': user['workspace_id'], 'name': user['workspace_name'], 'role': user['role']},
        'workspaces': mine(db, user),
    }


def event(db, user, action, target):
    db.execute('INSERT INTO team_events(workspace_id,actor_id,action,target) VALUES(?,?,?,?)',
               (user['workspace_id'], user['id'], action, target))


def registered(user):
    if user['kind'] != 'registered':
        raise LibraryError(403, 'errorTeamGuest')


def role_allowed(user, role):
    if role not in ('admin', 'editor', 'viewer') or (role == 'admin' and user['role'] != 'owner'):
        raise LibraryError(403, 'errorRolePermission')


def name(body):
    value = body.get('name')
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= 80 or any(ord(c) < 32 for c in value):
        raise LibraryError(400, 'errorWorkspaceName')
    return value.strip()


def invitation(db, token, user):
    if not isinstance(token, str) or not re.fullmatch(r'[A-Za-z0-9_-]{43}', token):
        raise LibraryError(404, 'errorInvitation')
    row = db.execute('''SELECT i.*,w.name AS workspace_name FROM invitations i
        JOIN workspaces w ON w.id=i.workspace_id WHERE i.token_hash=?''', (hashlib.sha256(token.encode()).hexdigest(),)).fetchone()
    if not row or row['state'] != 'pending' or row['expires_at'] <= int(time.time()):
        raise LibraryError(404, 'errorInvitation')
    if row['email'] != user['email']:
        raise LibraryError(403, 'errorInvitationEmail')
    return row


def dispatch(db, identity_user, requested, method, parts, body):
    root, tail = parts[1], parts[2:]
    user = identity_user
    if root == 'workspaces':
        if method == 'GET' and not tail:
            return 200, mine(db, user)
        registered(user)
        if method == 'POST' and tail in (['invitation'], ['accept']):
            invite = invitation(db, body.get('token'), user)
            if tail == ['invitation']:
                return 200, {k: invite[k] for k in ('workspace_name', 'role', 'expires_at')}
            if not db.execute('SELECT 1 FROM memberships WHERE workspace_id=? AND user_id=?', (invite['workspace_id'], user['id'])).fetchone():
                quotas.check(db, invite['workspace_id'], 'members', exclude_invite=invite['id'])
            db.execute('INSERT OR IGNORE INTO memberships(workspace_id,user_id,role) VALUES(?,?,?)',
                       (invite['workspace_id'], user['id'], invite['role']))
            db.execute("UPDATE invitations SET state='accepted' WHERE id=?", (invite['id'],))
            db.execute('UPDATE sessions SET workspace_id=? WHERE token_hash=?', (invite['workspace_id'], user['session_hash']))
            event(db, dict(user, workspace_id=invite['workspace_id']), 'invitation_accepted', invite['email'])
            return 200, {'workspace_id': invite['workspace_id']}
        if method == 'POST' and tail == ['switch']:
            context(db, user, body.get('workspace_id') or 'invalid')
            db.execute('UPDATE sessions SET workspace_id=? WHERE token_hash=?', (body['workspace_id'], user['session_hash']))
            return 200, {'workspace_id': body['workspace_id']}
        if method == 'POST' and not tail:
            workspace_id = secrets.token_urlsafe(16)
            db.execute('INSERT INTO workspaces(id,owner_user_id,name) VALUES(?,?,?)', (workspace_id, user['id'], name(body)))
            db.execute("INSERT INTO memberships(workspace_id,user_id,role) VALUES(?,?,'owner')", (workspace_id, user['id']))
            db.execute('UPDATE sessions SET workspace_id=? WHERE token_hash=?', (workspace_id, user['session_hash']))
            event(db, dict(user, workspace_id=workspace_id), 'workspace_created', name(body))
            return 201, {'workspace_id': workspace_id}
        raise LibraryError(404, 'errorBadRequest')
    user = context(db, user, requested)
    if method == 'GET' and not tail:
        members = [dict(r) for r in db.execute('''SELECT u.id,u.email,m.role,m.created_at FROM memberships m
            JOIN users u ON u.id=m.user_id WHERE m.workspace_id=? ORDER BY m.created_at,u.id''', (user['workspace_id'],))]
        result = {'members': members, 'invitations': [], 'events': []}
        if 'manage_team' in user['permissions']:
            result['invitations'] = [dict(r) for r in db.execute('''SELECT id,email,role,expires_at,created_by FROM invitations
                WHERE workspace_id=? AND state='pending' AND expires_at>? ORDER BY created_at,id''', (user['workspace_id'], int(time.time())))]
            result['events'] = [dict(r) for r in db.execute('''SELECT e.action,e.target,e.created_at,u.email AS actor
                FROM team_events e JOIN users u ON u.id=e.actor_id WHERE workspace_id=? ORDER BY e.id DESC LIMIT 50''', (user['workspace_id'],))]
        return 200, result
    registered(user)
    require(user, 'manage_team')
    if method == 'PUT' and tail == ['workspace']:
        value = name(body)
        db.execute('UPDATE workspaces SET name=? WHERE id=?', (value, user['workspace_id']))
        event(db, user, 'workspace_renamed', value)
        return 200, {'name': value}
    if method == 'POST' and tail == ['invitations']:
        email, role = body.get('email'), body.get('role')
        role_allowed(user, role)
        if not isinstance(email, str) or len(email) > 254 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
            raise LibraryError(400, 'errorTeamEmail')
        email = email.strip().lower()
        if db.execute('''SELECT 1 FROM memberships m JOIN users u ON u.id=m.user_id
            WHERE m.workspace_id=? AND u.email=?''', (user['workspace_id'], email)).fetchone():
            raise LibraryError(409, 'errorAlreadyMember')
        existing = db.execute("SELECT role FROM invitations WHERE workspace_id=? AND email=? AND state='pending' AND expires_at>?", (user['workspace_id'], email, int(time.time()))).fetchone()
        if existing:
            raise LibraryError(409, 'errorInvitationExists')
        quotas.check(db, user['workspace_id'], 'members')
        token, invite_id = secrets.token_urlsafe(32), secrets.token_urlsafe(16)
        expiry = int(time.time()) + 48 * 60 * 60
        db.execute('INSERT INTO invitations(id,workspace_id,email,role,token_hash,expires_at,created_by) VALUES(?,?,?,?,?,?,?)',
                   (invite_id, user['workspace_id'], email, role, hashlib.sha256(token.encode()).hexdigest(), expiry, user['id']))
        event(db, user, 'invitation_created', email + ' (' + role + ')')
        return 201, {'id': invite_id, 'token': token, 'expires_at': expiry}
    if method == 'DELETE' and len(tail) == 2 and tail[0] == 'invitations':
        row = db.execute("SELECT * FROM invitations WHERE id=? AND workspace_id=? AND state='pending'", (tail[1], user['workspace_id'])).fetchone()
        if not row:
            raise LibraryError(404, 'errorInvitation')
        role_allowed(user, row['role'])
        db.execute("UPDATE invitations SET state='revoked' WHERE id=?", (row['id'],))
        event(db, user, 'invitation_revoked', row['email'])
        return 200, {'ok': True}
    if method in ('PUT', 'DELETE') and len(tail) == 2 and tail[0] == 'members':
        row = db.execute('''SELECT m.*,u.email FROM memberships m JOIN users u ON u.id=m.user_id
            WHERE m.workspace_id=? AND m.user_id=?''', (user['workspace_id'], tail[1])).fetchone()
        if not row:
            raise LibraryError(404, 'errorMember')
        if row['role'] == 'owner' or row['user_id'] == user['id']:
            raise LibraryError(409, 'errorOwnerProtected')
        role_allowed(user, row['role'])
        if method == 'PUT':
            role_allowed(user, body.get('role'))
            db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (body['role'], user['workspace_id'], row['user_id']))
            event(db, user, 'member_role_changed', row['email'] + ' (' + body['role'] + ')')
            if body['role'] in ('editor', 'viewer'):
                db.execute("UPDATE invitations SET state='revoked' WHERE workspace_id=? AND created_by=? AND state='pending'", (user['workspace_id'], row['user_id']))
        else:
            db.execute('DELETE FROM memberships WHERE workspace_id=? AND user_id=?', (user['workspace_id'], row['user_id']))
            db.execute("UPDATE invitations SET state='revoked' WHERE workspace_id=? AND email=? AND state='pending'", (user['workspace_id'], row['email']))
            db.execute("UPDATE invitations SET state='revoked' WHERE workspace_id=? AND created_by=? AND state='pending'", (user['workspace_id'], row['user_id']))
            event(db, user, 'member_removed', row['email'])
        return 200, {'ok': True}
    raise LibraryError(404, 'errorBadRequest')
