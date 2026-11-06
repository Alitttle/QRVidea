"""Owned media, immutable file versions, and draft/published page references."""

import json
import secrets
import time

import media_processing

MAX_FILE_BYTES = 100 * 1024 * 1024


class LibraryError(Exception):
    def __init__(self, status, code):
        self.status = status
        self.code = code
        super().__init__(code)


def initialize_folders(db):
    db.execute('''CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
        parent_id TEXT REFERENCES folders(id), name TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )''')
    db.execute('CREATE INDEX IF NOT EXISTS folder_workspace ON folders(workspace_id,parent_id)')
    for table in ('assets', 'uploads'):
        if 'folder_id' not in {row['name'] for row in db.execute('PRAGMA table_info(' + table + ')')}:
            db.execute('ALTER TABLE ' + table + ' ADD COLUMN folder_id TEXT REFERENCES folders(id)')


def folder_owned(db, workspace_id, folder_id):
    if not isinstance(folder_id, str):
        raise LibraryError(400, 'errorFolder')
    row = db.execute('SELECT * FROM folders WHERE id=? AND workspace_id=?', (folder_id, workspace_id)).fetchone()
    if not row:
        raise LibraryError(404, 'errorFolder')
    return row


def folder_target(db, workspace_id, folder_id):
    if folder_id is not None:
        folder_owned(db, workspace_id, folder_id)
    return folder_id


def folder_list(db, workspace_id):
    rows = [dict(row) for row in db.execute('SELECT * FROM folders WHERE workspace_id=? ORDER BY name COLLATE NOCASE,id', (workspace_id,))]
    lookup = {row['id']: row for row in rows}
    for row in rows:
        names, parent = [row['name']], row['parent_id']
        while parent:
            names.insert(0, lookup[parent]['name'])
            parent = lookup[parent]['parent_id']
        row['path'] = ' / '.join(names)
        row['depth'] = len(names)
    return sorted(rows, key=lambda row: row['path'].casefold())


def folder_save(db, workspace_id, body, folder_id=None):
    previous = folder_owned(db, workspace_id, folder_id) if folder_id else None
    name = body.get('name')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 80 or any(ord(c) < 32 or c in '/\\' for c in name):
        raise LibraryError(400, 'errorFolderName')
    name = name.strip()
    parent = folder_target(db, workspace_id, body.get('parent_id', previous['parent_id'] if previous else None))
    rows = folder_list(db, workspace_id)
    if not previous and len(rows) >= 250:
        raise LibraryError(409, 'errorFolderLimit')
    if any(row['id'] != folder_id and row['parent_id'] == parent and row['name'].casefold() == name.casefold() for row in rows):
        raise LibraryError(409, 'errorFolderDuplicate')
    lookup = {row['id']: row for row in rows}
    ancestor, depth = parent, 1
    while ancestor:
        if ancestor == folder_id:
            raise LibraryError(400, 'errorFolderCycle')
        ancestor = lookup[ancestor]['parent_id']
        depth += 1
    subtree = {folder_id} if previous else set()
    for _ in range(8):
        subtree.update(row['id'] for row in rows if row['parent_id'] in subtree)
    height = max((row['depth'] - lookup[folder_id]['depth'] for row in rows if row['id'] in subtree), default=0)
    if depth + height > 8:
        raise LibraryError(400, 'errorFolderDepth')
    if previous:
        db.execute('UPDATE folders SET name=?,parent_id=? WHERE id=?', (name, parent, folder_id))
    else:
        folder_id = secrets.token_urlsafe(12)
        db.execute('INSERT INTO folders(id,workspace_id,parent_id,name) VALUES(?,?,?,?)', (folder_id, workspace_id, parent, name))
    return dict(folder_owned(db, workspace_id, folder_id))


def folder_delete(db, workspace_id, folder_id):
    folder_owned(db, workspace_id, folder_id)
    if db.execute('SELECT 1 FROM folders WHERE parent_id=?', (folder_id,)).fetchone():
        raise LibraryError(409, 'errorFolderChildren')
    db.execute('UPDATE assets SET folder_id=NULL WHERE folder_id=? AND workspace_id=?', (folder_id, workspace_id))
    db.execute('UPDATE uploads SET folder_id=NULL WHERE folder_id=? AND workspace_id=?', (folder_id, workspace_id))
    db.execute('DELETE FROM folders WHERE id=? AND workspace_id=?', (folder_id, workspace_id))
    return {'ok': True}


def batch(db, user, body):
    ids, operation = body.get('asset_ids'), body.get('operation')
    if not isinstance(ids, list) or not 1 <= len(ids) <= 100 or any(not isinstance(value, str) for value in ids):
        raise LibraryError(400, 'errorBatchSelection')
    if operation not in ('move', 'tag_add', 'tag_remove', 'trash', 'restore'):
        raise LibraryError(400, 'errorBadRequest')
    if operation in ('trash', 'restore') and 'manage_content' not in user['permissions']:
        raise LibraryError(403, 'errorRolePermission')
    assets = [owned(db, user['workspace_id'], asset_id, include_deleted=operation == 'restore') for asset_id in dict.fromkeys(ids)]
    # Validate the entire selection before making any changes.
    target, changed_tags = None, {}
    if operation == 'move':
        if 'folder_id' not in body:
            raise LibraryError(400, 'errorFolder')
        target = folder_target(db, user['workspace_id'], body['folder_id'])
    elif operation.startswith('tag_'):
        _, _, tags = clean_metadata({'name': 'batch', 'tags': body.get('tags')})
        if not tags:
            raise LibraryError(400, 'errorAssetMetadata')
        for asset in assets:
            current = json.loads(asset['tags_json'])
            if operation == 'tag_add':
                seen = {tag.casefold() for tag in current}
                candidate = current + [tag for tag in tags if tag.casefold() not in seen]
            else:
                remove = {tag.casefold() for tag in tags}
                candidate = [tag for tag in current if tag.casefold() not in remove]
            _, _, changed_tags[asset['id']] = clean_metadata({'name': 'batch', 'tags': candidate})
    elif operation == 'trash':
        if any(references(db, asset) for asset in assets):
            raise LibraryError(409, 'errorBatchReferenced')
    for asset in assets:
        if operation == 'move':
            db.execute('UPDATE assets SET folder_id=? WHERE id=?', (target, asset['id']))
        elif operation.startswith('tag_'):
            db.execute('UPDATE assets SET tags_json=? WHERE id=?', (json.dumps(changed_tags[asset['id']], ensure_ascii=False), asset['id']))
        else:
            db.execute('UPDATE assets SET deleted_at=? WHERE id=?', (int(time.time()) if operation == 'trash' else None, asset['id']))
    return {'count': len(assets), 'operation': operation}


def initialize(db):
    if not db.in_transaction:
        db.execute('BEGIN IMMEDIATE')
    exists = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='assets'").fetchone()
    columns = {row['name']: row for row in db.execute('PRAGMA table_info(assets)')} if exists else {}
    legacy = bool(exists and 'owner_id' not in columns)
    if legacy:
        db.execute('ALTER TABLE assets RENAME TO assets_before_library')
    schema = """
        CREATE TABLE IF NOT EXISTS assets (
            id TEXT PRIMARY KEY, owner_id TEXT, page_id TEXT REFERENCES pages(id),
            name TEXT NOT NULL, mime TEXT NOT NULL, kind TEXT NOT NULL, size INTEGER NOT NULL,
            current_version TEXT NOT NULL, category TEXT NOT NULL DEFAULT '',
            tags_json TEXT NOT NULL DEFAULT '[]', deleted_at INTEGER,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS asset_versions (
            id TEXT PRIMARY KEY, asset_id TEXT NOT NULL REFERENCES assets(id),
            mime TEXT NOT NULL, kind TEXT NOT NULL, size INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS page_assets (
            page_id TEXT NOT NULL REFERENCES pages(id), asset_id TEXT NOT NULL REFERENCES assets(id),
            position INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(page_id,asset_id)
        );
        CREATE INDEX IF NOT EXISTS assets_owner ON assets(owner_id,deleted_at);
        CREATE INDEX IF NOT EXISTS page_assets_asset ON page_assets(asset_id);
    """
    for statement in schema.split(';'):
        if statement.strip():
            db.execute(statement)
    if legacy:
        db.execute("""INSERT INTO assets(id,owner_id,page_id,name,mime,kind,size,current_version,created_at)
            SELECT a.id,p.owner_id,a.page_id,a.name,a.mime,a.kind,a.size,a.id,a.created_at
            FROM assets_before_library a LEFT JOIN pages p ON p.id=a.page_id""")
        db.execute("""INSERT INTO asset_versions(id,asset_id,mime,kind,size)
            SELECT id,id,mime,kind,size FROM assets""")
        db.execute("""INSERT INTO page_assets(page_id,asset_id,position)
            SELECT page_id,id,ROW_NUMBER() OVER(PARTITION BY page_id ORDER BY created_at,id)
            FROM assets_before_library WHERE removed=0""")
        db.execute('DROP TABLE assets_before_library')
    # Freeze legacy published file names/versions before allowing library edits.
    for page in db.execute('SELECT id,published_json FROM pages WHERE published_json IS NOT NULL').fetchall():
        snapshot = json.loads(page['published_json'])
        if 'assets' not in snapshot:
            snapshot['assets'] = []
            for asset_id in snapshot.get('asset_ids', []):
                asset = db.execute('SELECT * FROM assets WHERE id=?', (asset_id,)).fetchone()
                if asset:
                    item = snapshot_item(asset)
                    item.pop('delivery', None)
                    snapshot['assets'].append(item)
            db.execute('UPDATE pages SET published_json=? WHERE id=?', (json.dumps(snapshot, ensure_ascii=False), page['id']))


def owned(db, workspace_id, asset_id, include_deleted=False):
    asset = db.execute('SELECT * FROM assets WHERE id=? AND workspace_id=?', (asset_id, workspace_id)).fetchone()
    if not asset or (asset['deleted_at'] and not include_deleted):
        raise LibraryError(404, 'errorAssetNotFound')
    return asset


def snapshot_item(asset):
    import video_options
    result = {'id': asset['id'], 'version_id': asset['current_version'], 'name': asset['name']}
    if asset['kind'] in ('video', 'audio'):
        result['delivery'] = 'playback'
    if asset['kind']=='video' and 'video_options_json' in asset.keys() and asset['video_options_json']!='{}':
        result['video_options']=video_options.settings(asset)
    if 'cover_asset_id' in asset.keys() and asset['cover_asset_id']:
        result['cover'] = {'id': asset['cover_asset_id'], 'version_id': asset['cover_version_id']}
    if 'group_id' in asset.keys() and asset['group_id']:
        result['group_id'] = asset['group_id']
    return result


def draft_assets(db, page_id):
    if db.execute("SELECT 1 FROM pages WHERE id=? AND content_type='album'", (page_id,)).fetchone():
        return db.execute('''SELECT a.*,r.cover_asset_id,r.cover_version_id,r.video_options_json,e.group_id,e.id AS entry_id
            FROM album_entries e JOIN page_assets r ON r.page_id=e.page_id AND r.asset_id=e.asset_id
            JOIN assets a ON a.id=e.asset_id LEFT JOIN album_groups g ON g.id=e.group_id
            WHERE e.page_id=? AND a.deleted_at IS NULL
            ORDER BY COALESCE(g.position,-1),e.position,a.created_at,e.id''', (page_id,)).fetchall()
    return db.execute("""SELECT a.*,r.cover_asset_id,r.cover_version_id,r.video_options_json,r.group_id FROM page_assets r JOIN assets a ON a.id=r.asset_id
        LEFT JOIN album_groups g ON g.id=r.group_id
        WHERE r.page_id=? AND a.deleted_at IS NULL ORDER BY COALESCE(g.position,-1),r.position,a.created_at,a.id""", (page_id,)).fetchall()


def snapshot_references(snapshot):
    result = []
    for item in snapshot.get('assets', []):
        result.append(item)
        if item.get('cover'):
            result.append(item['cover'])
    intro = snapshot.get('album_settings', {}).get('intro')
    if intro:
        result.append(intro)
    learning = snapshot.get('learning_materials', {})
    if learning.get('enabled'):
        result.extend(learning.get('items', []))
    return result


def references(db, asset):
    rows = db.execute('SELECT * FROM pages WHERE workspace_id IS ? ORDER BY created_at,id', (asset['workspace_id'],)).fetchall()
    draft_ids = {row['page_id'] for row in db.execute('SELECT page_id FROM page_assets WHERE asset_id=? OR cover_asset_id=?', (asset['id'], asset['id']))}
    result = []
    for page in rows:
        snapshot = json.loads(page['published_json']) if page['published_json'] else {}
        published = next((item for item in snapshot_references(snapshot) if item['id'] == asset['id']), None)
        intro = json.loads(page['album_settings_json']).get('intro') if page['content_type'] == 'album' else None
        intro_draft = bool(intro and intro['id'] == asset['id'])
        learning = json.loads(page['learning_json']) if page['content_type']=='column' and 'learning_json' in page.keys() else {}
        learning_draft = any(item['id']==asset['id'] for item in learning.get('items',[]))
        in_draft = page['id'] in draft_ids or intro_draft or learning_draft
        if in_draft or published:
            result.append({'id': page['id'], 'title': page['title'], 'state': page['state'], 'content_type': page['content_type'],
                           'in_draft': in_draft, 'in_published': bool(published),
                           'requires_publish': in_draft and (not published or snapshot.get('assets', []) != [snapshot_item(row) for row in draft_assets(db, page['id'])]
                               or intro_draft and intro != snapshot.get('album_settings', {}).get('intro')
                               or learning_draft and learning != snapshot.get('learning_materials',{}))})
    return result


def asset_data(db, asset):
    result = dict(asset)
    result.pop('tags_json', None)
    result['tags'] = json.loads(asset['tags_json'])
    result['references'] = references(db, asset)
    result['preview_url'] = f"/api/assets/{asset['id']}/preview?v={asset['current_version']}&workspace={asset['workspace_id']}"
    result['original_url'] = result['preview_url']
    result['processing'] = media_processing.info(db, asset['current_version'])
    result['poster_url'] = None
    if result['processing'] and result['processing']['state'] == 'ready':
        result['preview_url'] += '&variant=playback'
        if asset['kind'] == 'video':
            result['poster_url'] = result['original_url'] + '&variant=poster'
    result['version_count'] = db.execute('SELECT COUNT(*) FROM asset_versions WHERE asset_id=?', (asset['id'],)).fetchone()[0]
    return result


def list_assets(db, workspace_id, query):
    all_assets = db.execute('SELECT * FROM assets WHERE workspace_id=? ORDER BY created_at DESC,id DESC', (workspace_id,)).fetchall()
    value = lambda key, default='': query.get(key, [default])[0]
    trash, kind, category, tag, search = value('trash'), value('kind'), value('category'), value('tag'), value('q').strip().casefold()
    folder = value('folder')
    folders = folder_list(db, workspace_id)
    matching = {folder}
    if folder and folder != 'unfiled':
        folder_owned(db, workspace_id, folder)
        if value('descendants') == '1':
            for _ in range(8):
                matching.update(row['id'] for row in folders if row['parent_id'] in matching)
    selected = []
    for asset in all_assets:
        tags = json.loads(asset['tags_json'])
        if trash != 'all' and bool(asset['deleted_at']) != (trash == '1'):
            continue
        if folder == 'unfiled' and asset['folder_id'] is not None or folder and folder != 'unfiled' and asset['folder_id'] not in matching:
            continue
        if kind and asset['kind'] != kind or category and asset['category'] != category or tag and tag not in tags:
            continue
        if search and search not in ' '.join([asset['name'], asset['category'], *tags]).casefold():
            continue
        selected.append(asset_data(db, asset))
    active = [asset for asset in all_assets if not asset['deleted_at']]
    return {'items': selected, 'total': len(selected), 'active_count': len(active),
            'trash_count': len(all_assets) - len(active),
            'categories': sorted({asset['category'] for asset in all_assets if asset['category']}),
            'tags': sorted({tag for asset in all_assets for tag in json.loads(asset['tags_json'])}), 'folders': folders}


def clean_metadata(body):
    if not isinstance(body, dict):
        raise LibraryError(400, 'errorAssetMetadata')
    if not isinstance(body.get('name'), str) or not isinstance(body.get('category', ''), str):
        raise LibraryError(400, 'errorAssetMetadata')
    name = body['name'].strip()
    category = body.get('category', '').strip()
    incoming = body.get('tags', [])
    if not name or len(name) > 160 or len(category) > 60 or not isinstance(incoming, list) or len(incoming) > 10:
        raise LibraryError(400, 'errorAssetMetadata')
    if any(ord(char) < 32 for char in name + category):
        raise LibraryError(400, 'errorAssetMetadata')
    tags, seen = [], set()
    for tag in incoming:
        if not isinstance(tag, str) or not tag.strip() or len(tag.strip()) > 40 or any(ord(c) < 32 for c in tag):
            raise LibraryError(400, 'errorAssetMetadata')
        tag = tag.strip()
        if tag.casefold() not in seen:
            tags.append(tag)
            seen.add(tag.casefold())
    return name.replace('/', '_').replace('\\', '_'), category, tags


def update_metadata(db, workspace_id, asset_id, body):
    asset = owned(db, workspace_id, asset_id)
    name, category, tags = clean_metadata(body)
    folder = folder_target(db, workspace_id, body.get('folder_id', asset['folder_id']))
    db.execute('UPDATE assets SET name=?,category=?,tags_json=?,folder_id=? WHERE id=?', (name, category, json.dumps(tags, ensure_ascii=False), folder, asset_id))
    return asset_data(db, owned(db, workspace_id, asset_id))


def check_upload_size(size):
    if size > MAX_FILE_BYTES:
        raise LibraryError(400, 'errorTooLarge')


def store_upload(db, directory, user, raw, mime, name, valid_file, types, page_id=None, replace_id=None, folder_id=None, upload_id=''):
    import quotas
    previous = owned(db, user['workspace_id'], replace_id) if replace_id else None
    folder_target(db, user['workspace_id'], folder_id)
    check_upload_size(len(raw))
    if not valid_file(mime, raw):
        raise LibraryError(415, 'errorFileInvalid')
    if page_id:
        page_target(db, user['workspace_id'], page_id, types[mime][0])
    if previous and types[mime][0] != previous['kind']:
        raise LibraryError(400, 'errorReplacementType')
    quotas.check(db, user['workspace_id'], 'original_bytes', len(raw), exclude_upload=upload_id)
    asset_id = previous['id'] if previous else secrets.token_urlsafe(16)
    version_id = secrets.token_urlsafe(20)
    name = name[:160].replace('/', '_').replace('\\', '_') or 'archivo'
    (directory / version_id).write_bytes(raw)
    try:
        if previous:
            db.execute('UPDATE assets SET mime=?,size=?,current_version=? WHERE id=?', (mime, len(raw), version_id, asset_id))
        else:
            db.execute("""INSERT INTO assets(id,owner_id,page_id,name,mime,kind,size,current_version,workspace_id,folder_id)
                VALUES(?,?,?,?,?,?,?,?,?,?)""", (asset_id, user['id'], page_id, name, mime, types[mime][0], len(raw), version_id, user['workspace_id'], folder_id))
        db.execute('INSERT INTO asset_versions(id,asset_id,mime,kind,size) VALUES(?,?,?,?,?)', (version_id, asset_id, mime, types[mime][0], len(raw)))
        media_processing.enqueue(db, version_id, types[mime][0])
        if page_id:
            attach(db, user['workspace_id'], page_id, [asset_id])
    except Exception:
        (directory / version_id).unlink(missing_ok=True)
        raise
    return asset_data(db, owned(db, user['workspace_id'], asset_id))


def page_target(db, workspace_id, page_id, kind=None):
    page = db.execute('SELECT * FROM pages WHERE id=? AND workspace_id=?', (page_id, workspace_id)).fetchone()
    if not page:
        raise LibraryError(404, 'errorPageNotFound')
    if page['archived_at']:
        raise LibraryError(409, 'errorAlbumArchived')
    if kind and page['content_type'] == 'album' and kind != 'video':
        raise LibraryError(400, 'errorAlbumVideoOnly')
    if kind and page['content_type'] == 'column' and kind != 'video':
        raise LibraryError(400, 'errorColumnVideoOnly')
    return page


def attach(db, workspace_id, page_id, asset_ids):
    page = page_target(db, workspace_id, page_id)
    if not isinstance(asset_ids, list) or not asset_ids or len(asset_ids) > 100 or any(not isinstance(i, str) for i in asset_ids):
        raise LibraryError(400, 'errorBadRequest')
    for asset_id in asset_ids:
        asset = owned(db, workspace_id, asset_id)
        page_target(db, workspace_id, page_id, asset['kind'])
    is_album = page['content_type'] == 'album'
    fresh = [asset_id for asset_id in dict.fromkeys(asset_ids) if not db.execute(
        'SELECT 1 FROM page_assets WHERE page_id=? AND asset_id=?', (page_id, asset_id)).fetchone()]
    if is_album and db.execute('SELECT COUNT(*) FROM album_entries WHERE page_id=?', (page_id,)).fetchone()[0] + len(fresh) > 1000:
        raise LibraryError(409, 'errorAlbumEntryLimit')
    position = db.execute('SELECT COALESCE(MAX(position),0) FROM page_assets WHERE page_id=?', (page_id,)).fetchone()[0]
    for asset_id in dict.fromkeys(asset_ids):
        position += 1
        db.execute('INSERT OR IGNORE INTO page_assets(page_id,asset_id,position) VALUES(?,?,?)', (page_id, asset_id, position))
    if is_album:
        position = db.execute('SELECT COALESCE(MAX(position),-1)+1 FROM album_entries WHERE page_id=?', (page_id,)).fetchone()[0]
        for offset, asset_id in enumerate(fresh):
            db.execute('INSERT INTO album_entries VALUES(?,?,?,?,?)', (secrets.token_urlsafe(12), page_id, asset_id, None, position + offset))


def trash(db, user, asset_id):
    asset = owned(db, user['workspace_id'], asset_id)
    if references(db, asset):
        raise LibraryError(409, 'errorAssetReferenced')
    db.execute('UPDATE assets SET deleted_at=? WHERE id=?', (int(time.time()), asset_id))
    return {'id': asset_id}


def restore(db, user, asset_id):
    asset = owned(db, user['workspace_id'], asset_id, include_deleted=True)
    if asset['deleted_at']:
        db.execute('UPDATE assets SET deleted_at=NULL WHERE id=?', (asset_id,))
    return asset_data(db, owned(db, user['workspace_id'], asset_id))


def public_version(db, asset_id, requested_version=None, permitted=None, page_slug=None):
    asset = db.execute('SELECT * FROM assets WHERE id=? AND deleted_at IS NULL', (asset_id,)).fetchone()
    if not asset:
        return None
    pages = db.execute("""SELECT p.*,u.expires_at FROM pages p LEFT JOIN workspaces w ON w.id=p.workspace_id
        LEFT JOIN users u ON u.id=w.owner_user_id
        WHERE p.workspace_id IS ? AND p.state='published' AND p.archived_at IS NULL AND p.published_json IS NOT NULL""", (asset['workspace_id'],)).fetchall()
    for page in pages:
        if page_slug is not None and page['slug'] != page_slug:
            continue
        if page['expires_at'] and page['expires_at'] <= int(time.time()):
            continue
        if permitted is not None and not permitted(page):
            continue
        for reference in snapshot_references(json.loads(page['published_json'])):
            if reference['id'] == asset_id and (not requested_version or reference['version_id'] == requested_version):
                return db.execute('SELECT * FROM asset_versions WHERE id=? AND asset_id=?', (reference['version_id'], asset_id)).fetchone()
    return None
