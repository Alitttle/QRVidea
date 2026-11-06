"""Sequential, resumable uploads with owned sessions and idempotent completion."""

import hashlib
import json
import re
import secrets
import shutil
import time

from media_library import LibraryError, owned, store_upload, folder_target, page_target, MAX_FILE_BYTES

CHUNK_SIZE = 1024 * 1024
MAX_SIZE = MAX_FILE_BYTES


def initialize(db):
    db.execute('''CREATE TABLE IF NOT EXISTS uploads (
        id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id),
        name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL,
        sha256 TEXT NOT NULL, received INTEGER NOT NULL DEFAULT 0,
        page_id TEXT, replace_id TEXT, state TEXT NOT NULL DEFAULT 'pending',
        result_json TEXT, expires_at INTEGER NOT NULL
    )''')
    db.execute('CREATE INDEX IF NOT EXISTS uploads_owner ON uploads(owner_id,expires_at)')


def directory(root, session):
    # Only server-generated IDs read from owned database rows reach the filesystem.
    if not re.fullmatch(r'[A-Za-z0-9_-]{24}', session['id']):
        raise LibraryError(400, 'errorUploadSession')
    return root / 'uploads' / session['id']


def clean_expired(db, root):
    for session in db.execute('SELECT * FROM uploads WHERE expires_at<=?', (int(time.time()),)).fetchall():
        discard_chunks(root, session)
        db.execute('DELETE FROM uploads WHERE id=?', (session['id'],))


def discard_chunks(root, session):
    folder = directory(root, session)
    if folder.exists():
        shutil.rmtree(folder)


def get(db, user, session_id):
    session = db.execute('SELECT * FROM uploads WHERE id=? AND owner_id=? AND workspace_id=?', (session_id, user['id'], user['workspace_id'])).fetchone()
    if not session:
        raise LibraryError(404, 'errorUploadSession')
    if session['expires_at'] <= int(time.time()):
        raise LibraryError(410, 'errorUploadExpired')
    return session


def data(session):
    result = dict(session)
    result.pop('owner_id', None)
    result['asset'] = json.loads(result.pop('result_json')) if session['result_json'] else None
    result['chunk_size'] = CHUNK_SIZE
    return result


def pending(db, user):
    return [data(row) for row in db.execute("SELECT * FROM uploads WHERE owner_id=? AND workspace_id=? AND state='pending' AND expires_at>? ORDER BY rowid", (user['id'], user['workspace_id'], int(time.time())))]


def target(db, user, page_id, replace_id):
    if page_id is not None and (not isinstance(page_id, str) or not db.execute('SELECT 1 FROM pages WHERE id=? AND workspace_id=?', (page_id, user['workspace_id'])).fetchone()):
        raise LibraryError(404, 'errorPageNotFound')
    if replace_id is not None:
        if not isinstance(replace_id, str):
            raise LibraryError(400, 'errorUploadSession')
        return owned(db, user['workspace_id'], replace_id)


def create(db, root, user, body, types):
    clean_expired(db, root)
    name, mime, size, digest = (body.get(key) for key in ('name', 'mime', 'size', 'sha256'))
    if not isinstance(name, str) or not name.strip() or len(name) > 160 or any(ord(c) < 32 for c in name):
        raise LibraryError(400, 'errorAssetMetadata')
    if not isinstance(mime, str) or mime not in types:
        raise LibraryError(415, 'errorFileInvalid')
    if type(size) is not int or not 0 < size <= MAX_SIZE:
        raise LibraryError(400, 'errorTooLarge')
    if not isinstance(digest, str) or not re.fullmatch('[a-f0-9]{64}', digest):
        raise LibraryError(400, 'errorUploadSession')
    page_id, replace_id = body.get('page_id'), body.get('replace_id')
    folder_id = folder_target(db, user['workspace_id'], body.get('folder_id'))
    if page_id and replace_id:
        raise LibraryError(400, 'errorUploadSession')
    previous = target(db, user, page_id, replace_id)
    if page_id:
        page_target(db, user['workspace_id'], page_id, types[mime][0])
    if previous and previous['kind'] != types[mime][0]:
        raise LibraryError(400, 'errorReplacementType')
    for existing in pending(db, user):
        if all(existing[key] == value for key, value in {'sha256': digest, 'name': name, 'size': size, 'mime': mime, 'page_id': page_id, 'replace_id': replace_id, 'folder_id': folder_id}.items()):
            return existing
    if len(pending(db, user)) >= 3:
        raise LibraryError(409, 'errorUploadLimit')
    import quotas
    quotas.check(db, user['workspace_id'], 'original_bytes', size)
    session_id = secrets.token_urlsafe(18)
    expiry = min(int(time.time()) + 24 * 60 * 60, user['expires_at'] or 2**62)
    db.execute('INSERT INTO uploads(id,owner_id,name,mime,size,sha256,page_id,replace_id,expires_at,workspace_id,folder_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
               (session_id, user['id'], name, mime, size, digest, page_id, replace_id, expiry, user['workspace_id'], folder_id))
    return data(get(db, user, session_id))


def chunk(db, root, user, session_id, offset, raw):
    session = get(db, user, session_id)
    if session['state'] != 'pending':
        raise LibraryError(409, 'errorUploadSession')
    try:
        offset = int(offset)
    except (ValueError, TypeError):
        raise LibraryError(400, 'errorUploadOffset')
    if offset < 0 or offset > session['received'] or offset % CHUNK_SIZE or not raw or len(raw) != min(CHUNK_SIZE, session['size'] - offset):
        raise LibraryError(409, 'errorUploadOffset')
    folder = directory(root, session)
    folder.mkdir(parents=True, exist_ok=True)
    part = folder / str(offset)
    if offset < session['received']:
        if not part.is_file() or part.read_bytes() != raw:
            raise LibraryError(409, 'errorUploadOffset')
        return data(session)
    temporary = folder / 'writing'
    temporary.write_bytes(raw)
    temporary.replace(part)
    db.execute('UPDATE uploads SET received=? WHERE id=?', (offset + len(raw), session_id))
    return data(get(db, user, session_id))


def complete(db, root, user, session_id, valid_file, types):
    session = get(db, user, session_id)
    if session['state'] == 'complete':
        return data(session)['asset']
    if session['received'] != session['size']:
        raise LibraryError(409, 'errorUploadIncomplete')
    folder = directory(root, session)
    try:
        raw = b''.join((folder / str(offset)).read_bytes() for offset in range(0, session['size'], CHUNK_SIZE))
    except FileNotFoundError:
        raise LibraryError(409, 'errorUploadIncomplete')
    if len(raw) != session['size'] or hashlib.sha256(raw).hexdigest() != session['sha256']:
        raise LibraryError(400, 'errorUploadChecksum')
    target(db, user, session['page_id'], session['replace_id'])
    asset = store_upload(db, root, user, raw, session['mime'], session['name'], valid_file, types,
                         page_id=session['page_id'], replace_id=session['replace_id'], folder_id=session['folder_id'], upload_id=session_id)
    db.execute("UPDATE uploads SET state='complete',result_json=? WHERE id=?", (json.dumps(asset, ensure_ascii=False), session_id))
    # The handler removes chunks only after committing this result.
    return asset


def cancel(db, root, user, session_id):
    session = get(db, user, session_id)
    discard_chunks(root, session)
    db.execute('DELETE FROM uploads WHERE id=?', (session_id,))
    return {'ok': True}
