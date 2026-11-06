"""Workspace limits. Call capacity checks inside the caller's IMMEDIATE transaction.

Original bytes count retained versions once, including trash; references cost zero.
Derivatives and upload chunks are reported separately, not a total disk quota.
"""
import json
import re
import time

from media_library import LibraryError, MAX_FILE_BYTES

KEYS = ('original_bytes', 'pages', 'albums', 'columns', 'members')
ERRORS = dict(zip(KEYS, ('errorQuotaStorage', 'errorQuotaPages', 'errorQuotaAlbums', 'errorQuotaColumns', 'errorQuotaMembers')))


def initialize(db):
    db.execute('''CREATE TABLE IF NOT EXISTS workspace_quotas (
        workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),
        limits_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
        updated_at INTEGER NOT NULL, updated_by TEXT NOT NULL REFERENCES users(id))''')


def policy(db, workspace_id):
    row = db.execute('SELECT * FROM workspace_quotas WHERE workspace_id=?', (workspace_id,)).fetchone()
    return (json.loads(row['limits_json']), row['revision']) if row else (dict.fromkeys(KEYS), 0)


def amounts(db, workspace_id, exclude_upload='', exclude_invite=''):
    used = dict.fromkeys(KEYS, 0)
    for row in db.execute('SELECT content_type,COUNT(*) n FROM pages WHERE workspace_id=? GROUP BY content_type', (workspace_id,)):
        used[{'page': 'pages', 'album': 'albums', 'column': 'columns'}[row['content_type']]] = row['n']
    used['original_bytes'] = db.execute('''SELECT COALESCE(SUM(v.size),0) FROM asset_versions v
        JOIN assets a ON a.id=v.asset_id WHERE a.workspace_id=?''', (workspace_id,)).fetchone()[0]
    used['members'] = db.execute('SELECT COUNT(*) FROM memberships WHERE workspace_id=?', (workspace_id,)).fetchone()[0]
    reserved = dict.fromkeys(KEYS, 0)
    reserved['original_bytes'] = db.execute('''SELECT COALESCE(SUM(size),0) FROM uploads
        WHERE workspace_id=? AND state='pending' AND expires_at>? AND id<>?''', (workspace_id, int(time.time()), exclude_upload)).fetchone()[0]
    reserved['members'] = db.execute('''SELECT COUNT(*) FROM invitations i WHERE i.workspace_id=?
        AND i.state='pending' AND i.expires_at>? AND i.id<>? AND NOT EXISTS (
          SELECT 1 FROM memberships m JOIN users u ON u.id=m.user_id
          WHERE m.workspace_id=i.workspace_id AND u.email=i.email)''', (workspace_id, int(time.time()), exclude_invite)).fetchone()[0]
    return used, reserved


def check(db, workspace_id, key, increase=1, *, exclude_upload='', exclude_invite=''):
    limits, _ = policy(db, workspace_id)
    if limits[key] is None:
        return
    used, reserved = amounts(db, workspace_id, exclude_upload, exclude_invite)
    if used[key] + reserved[key] + increase > limits[key]:
        raise LibraryError(409, ERRORS[key])


def report(db, root, user):
    workspace_id = user['workspace_id']
    # Keep counts and policy on the same SQLite snapshot, including concurrent edits.
    if not db.in_transaction:
        db.execute('BEGIN')
    limits, revision = policy(db, workspace_id)
    if user['kind'] == 'guest':
        limits = dict(original_bytes=None, pages=1, albums=0, columns=0, members=1)
    used, reserved = amounts(db, workspace_id)
    resources = {key: dict(used=used[key], reserved=reserved[key], limit=limits[key],
        remaining=None if limits[key] is None else max(0, limits[key] - used[key] - reserved[key])) for key in KEYS}
    storage = dict(current_bytes=0, history_bytes=0, trash_bytes=0, derived_bytes=0)
    storage['staged_bytes'] = db.execute("SELECT COALESCE(SUM(received),0) FROM uploads WHERE workspace_id=? AND state='pending' AND expires_at>?", (workspace_id, int(time.time()))).fetchone()[0]
    for row in db.execute('''SELECT v.id,v.size,a.deleted_at,a.current_version FROM asset_versions v
        JOIN assets a ON a.id=v.asset_id WHERE a.workspace_id=?''', (workspace_id,)):
        key = 'trash_bytes' if row['deleted_at'] else 'current_bytes' if row['id'] == row['current_version'] else 'history_bytes'
        storage[key] += row['size']
        if re.fullmatch(r'[A-Za-z0-9_-]{1,80}', row['id']):
            folder = root / 'derived' / row['id']
            for name in ('playback.mp4', 'playback.mp3', 'poster.jpg'):
                try:
                    storage['derived_bytes'] += (folder / name).stat().st_size
                except FileNotFoundError:
                    pass  # A worker can replace its outputs while this snapshot is read.
    uploads = [dict(row) for row in db.execute('''SELECT id,name,size,received,expires_at FROM uploads
        WHERE workspace_id=? AND owner_id=? AND state='pending' AND expires_at>? ORDER BY expires_at,id''', (workspace_id, user['id'], int(time.time())))]
    return dict(workspace_id=workspace_id, revision=revision, resources=resources, storage=storage,
                editable=user['kind'] != 'guest' and user['role'] == 'owner',
                file_limit_bytes=MAX_FILE_BYTES,
                uploads=uploads, as_of=int(time.time()))


def save(db, root, user, body):
    if user['kind'] == 'guest' or user['role'] != 'owner':
        raise LibraryError(403, 'errorQuotaOwner')
    limits = body.get('limits')
    if not isinstance(limits, dict) or set(limits) != set(KEYS) or set(body) != {'limits', 'revision'}:
        raise LibraryError(400, 'errorQuotaSettings')
    for key, value in limits.items():
        maximum = 2**53 - 1 if key == 'original_bytes' else 1000000
        if value is not None and (type(value) is not int or not (1 if key == 'members' else 0) <= value <= maximum):
            raise LibraryError(400, 'errorQuotaSettings')
    _, revision = policy(db, user['workspace_id'])
    if type(body['revision']) is not int or body['revision'] != revision:
        raise LibraryError(409, 'errorQuotaConflict')
    db.execute('''INSERT INTO workspace_quotas VALUES(?,?,?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET
        limits_json=excluded.limits_json,revision=excluded.revision,updated_at=excluded.updated_at,updated_by=excluded.updated_by''',
        (user['workspace_id'], json.dumps(limits), revision + 1, int(time.time()), user['id']))
    db.execute("INSERT INTO team_events(workspace_id,actor_id,action,target) VALUES(?,?,'quotas_updated','')", (user['workspace_id'], user['id']))
    return report(db, root, user)
