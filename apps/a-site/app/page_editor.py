"""Draft attachment settings and immutable publication history."""

import json
import secrets

import media_library
import media_processing


def initialize(db):
    columns = {row['name'] for row in db.execute('PRAGMA table_info(page_assets)')}
    for column, target in (('cover_asset_id', 'assets'), ('cover_version_id', 'asset_versions')):
        if column not in columns:
            db.execute(f'ALTER TABLE page_assets ADD COLUMN {column} TEXT REFERENCES {target}(id)')
    db.execute('''CREATE TABLE IF NOT EXISTS page_revisions (
        id TEXT PRIMARY KEY, page_id TEXT NOT NULL REFERENCES pages(id),
        sequence INTEGER NOT NULL, snapshot_json TEXT NOT NULL,
        actor_id TEXT, action TEXT NOT NULL, source_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(page_id,sequence))''')
    for page in db.execute('''SELECT * FROM pages WHERE published_json IS NOT NULL
            AND NOT EXISTS(SELECT 1 FROM page_revisions r WHERE r.page_id=pages.id)''').fetchall():
        record(db, page['id'], json.loads(page['published_json']), page['owner_id'], 'migration')


def owned(db, workspace_id, page_id):
    page = db.execute('SELECT * FROM pages WHERE id=? AND workspace_id=?', (page_id, workspace_id)).fetchone()
    if not page:
        raise media_library.LibraryError(404, 'errorPageNotFound')
    return page


def reorder(db, page, body):
    draft = media_library.draft_assets(db, page['id'])
    is_album = page['content_type'] == 'album'
    use_entries = is_album and 'entry_ids' in body
    ids = body.get('entry_ids' if use_entries else 'asset_ids')
    key = 'entry_id' if use_entries else 'id'
    current = [row[key] for row in draft]
    if not isinstance(ids, list) or len(ids) > 1000 or any(not isinstance(i, str) for i in ids):
        raise media_library.LibraryError(400, 'errorBadRequest')
    if len(ids) != len(current) or len(ids) != len(set(ids)) or set(ids) != set(current):
        raise media_library.LibraryError(409, 'errorPageOrderChanged')
    if is_album:
        groups = {row[key]: row['group_id'] for row in draft}
        if [groups[asset_id] for asset_id in ids] != [groups[asset_id] for asset_id in current]:
            raise media_library.LibraryError(409, 'errorAlbumVideoOrder')
    for position, asset_id in enumerate(ids):
        table = 'album_entries' if is_album else 'page_assets'
        column = 'id' if use_entries else 'asset_id'
        db.execute(f'UPDATE {table} SET position=? WHERE page_id=? AND {column}=?', (position, page['id'], asset_id))


def cover(db, page, body):
    asset_id = body.get('asset_id')
    cover_id = body.get('cover_asset_id')
    if 'cover_asset_id' not in body or not isinstance(asset_id, str) or cover_id is not None and (not isinstance(cover_id, str) or not cover_id):
        raise media_library.LibraryError(400, 'errorBadRequest')
    asset = media_library.owned(db, page['workspace_id'], asset_id)
    if asset['kind'] != 'video' or not db.execute('SELECT 1 FROM page_assets WHERE page_id=? AND asset_id=?', (page['id'], asset_id)).fetchone():
        raise media_library.LibraryError(400, 'errorCoverVideo')
    image = media_library.owned(db, page['workspace_id'], cover_id) if cover_id else None
    if image and image['kind'] != 'image':
        raise media_library.LibraryError(400, 'errorCoverImage')
    db.execute('UPDATE page_assets SET cover_asset_id=?,cover_version_id=? WHERE page_id=? AND asset_id=?',
               (image['id'] if image else None, image['current_version'] if image else None, page['id'], asset_id))


def record(db, page_id, snapshot, actor_id, action='publish', source_id=None):
    sequence = db.execute('SELECT COALESCE(MAX(sequence),0)+1 FROM page_revisions WHERE page_id=?', (page_id,)).fetchone()[0]
    revision_id = secrets.token_urlsafe(16)
    db.execute('INSERT INTO page_revisions(id,page_id,sequence,snapshot_json,actor_id,action,source_id) VALUES(?,?,?,?,?,?,?)',
               (revision_id, page_id, sequence, json.dumps(snapshot, ensure_ascii=False), actor_id, action, source_id))
    return revision_id


def current_id(db, page_id):
    row = db.execute('SELECT id FROM page_revisions WHERE page_id=? ORDER BY sequence DESC LIMIT 1', (page_id,)).fetchone()
    return row['id'] if row else None


def validate_snapshot(db, workspace_id, snapshot):
    for reference in media_library.snapshot_references(snapshot):
        asset = db.execute('SELECT * FROM assets WHERE id=? AND workspace_id=? AND deleted_at IS NULL', (reference['id'], workspace_id)).fetchone()
        version = db.execute('SELECT * FROM asset_versions WHERE id=? AND asset_id=?', (reference['version_id'], reference['id'])).fetchone()
        if not asset or not version:
            raise media_library.LibraryError(409, 'errorRevisionFiles')
        if reference.get('delivery') == 'playback':
            media_processing.assert_ready(db, [{'kind': version['kind'], 'current_version': version['id']}])


def history(db, page, before=None):
    try:
        before = int(before) if before is not None else 2**63 - 1
        if not 0 < before < 2**63:
            raise ValueError()
    except (TypeError, ValueError):
        raise media_library.LibraryError(400, 'errorBadRequest')
    rows = db.execute('SELECT * FROM page_revisions WHERE page_id=? AND sequence<? ORDER BY sequence DESC LIMIT 21', (page['id'], before)).fetchall()
    active = current_id(db, page['id'])
    items = []
    for row in rows[:20]:
        snapshot = json.loads(row['snapshot_json'])
        try:
            validate_snapshot(db, page['workspace_id'], snapshot)
            available = True
        except media_library.LibraryError:
            available = False
        items.append({'id': row['id'], 'sequence': row['sequence'], 'created_at': row['created_at'],
                      'action': row['action'], 'source_id': row['source_id'], 'snapshot': snapshot,
                      'current': row['id'] == active, 'available': available})
    return {'items': items, 'current_revision_id': active, 'next_before': rows[19]['sequence'] if len(rows) > 20 else None}


def rollback(db, page, body, actor_id):
    revision_id = body.get('revision_id')
    if not isinstance(revision_id, str):
        raise media_library.LibraryError(400, 'errorBadRequest')
    if body.get('expected_revision') != current_id(db, page['id']):
        raise media_library.LibraryError(409, 'errorRevisionChanged')
    row = db.execute('SELECT * FROM page_revisions WHERE id=? AND page_id=?', (revision_id, page['id'])).fetchone()
    if not row:
        raise media_library.LibraryError(404, 'errorRevisionNotFound')
    snapshot = json.loads(row['snapshot_json'])
    validate_snapshot(db, page['workspace_id'], snapshot)
    record(db, page['id'], snapshot, actor_id, 'rollback', revision_id)
    db.execute('UPDATE pages SET published_json=? WHERE id=?', (row['snapshot_json'], page['id']))
