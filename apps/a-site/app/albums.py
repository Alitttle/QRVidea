"""Video collections reuse page publication, immutable files and stable QR links."""
import json
import html
import secrets
import time
import re

from media_library import LibraryError, owned

DEFAULT_SETTINGS = {'theme': 'light', 'alignment': 'left', 'show_title': True,
                    'accent_color': None, 'intro': None, 'intro_button': ''}


def initialize(db):
    columns = {row['name'] for row in db.execute('PRAGMA table_info(pages)')}
    for name, definition in (('content_type', "TEXT NOT NULL DEFAULT 'page'"),
                             ('album_settings_json', "TEXT NOT NULL DEFAULT '{}'"), ('archived_at', 'INTEGER')):
        if name not in columns:
            db.execute(f'ALTER TABLE pages ADD COLUMN {name} {definition}')
    db.execute('''CREATE TABLE IF NOT EXISTS album_groups (
        id TEXT PRIMARY KEY, page_id TEXT NOT NULL REFERENCES pages(id),
        title TEXT NOT NULL, position INTEGER NOT NULL
    )''')
    db.execute('CREATE INDEX IF NOT EXISTS album_groups_page ON album_groups(page_id,position)')
    if 'group_id' not in {row['name'] for row in db.execute('PRAGMA table_info(page_assets)')}:
        db.execute('ALTER TABLE page_assets ADD COLUMN group_id TEXT REFERENCES album_groups(id)')
    db.execute('''CREATE TABLE IF NOT EXISTS album_entries (
        id TEXT PRIMARY KEY, page_id TEXT NOT NULL, asset_id TEXT NOT NULL,
        group_id TEXT REFERENCES album_groups(id), position INTEGER NOT NULL,
        FOREIGN KEY(page_id,asset_id) REFERENCES page_assets(page_id,asset_id) ON DELETE CASCADE
    )''')
    db.execute("CREATE UNIQUE INDEX IF NOT EXISTS album_entry_group ON album_entries(page_id,asset_id,COALESCE(group_id,''))")
    db.execute('CREATE INDEX IF NOT EXISTS album_entries_page ON album_entries(page_id,position)')
    # Backfill placements without rewriting immutable publications or file references.
    for row in db.execute('''SELECT r.* FROM page_assets r JOIN pages p ON p.id=r.page_id
            WHERE p.content_type='album' AND NOT EXISTS (
                SELECT 1 FROM album_entries e WHERE e.page_id=r.page_id AND e.asset_id=r.asset_id)''').fetchall():
        db.execute('INSERT INTO album_entries VALUES(?,?,?,?,?)',
                   (secrets.token_urlsafe(12), row['page_id'], row['asset_id'], row['group_id'], row['position']))


def require_album(page):
    if page['content_type'] != 'album':
        raise LibraryError(400, 'errorAlbumOnly')


def active(page):
    if page['archived_at']:
        raise LibraryError(409, 'errorAlbumArchived')


def groups(db, page_id):
    return [dict(row) for row in db.execute('SELECT id,title FROM album_groups WHERE page_id=? ORDER BY position,id', (page_id,))]


def settings(page):
    return DEFAULT_SETTINGS | json.loads(page['album_settings_json'])


def group_target(db, page, group_id):
    if group_id is not None and (not isinstance(group_id, str) or not db.execute(
            'SELECT 1 FROM album_groups WHERE id=? AND page_id=?', (group_id, page['id'])).fetchone()):
        raise LibraryError(404, 'errorAlbumGroup')
    return group_id


def save_group(db, page, body):
    group_id = body.get('group_id')
    title = body.get('title')
    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 80 or any(ord(c) < 32 for c in title):
        raise LibraryError(400, 'errorAlbumGroupTitle')
    title = title.strip()
    existing = groups(db, page['id'])
    if group_id is not None:
        group_target(db, page, group_id)
    if any(row['title'].casefold() == title.casefold() and row['id'] != group_id for row in existing):
        raise LibraryError(409, 'errorAlbumGroupDuplicate')
    if group_id is not None:
        db.execute('UPDATE album_groups SET title=? WHERE id=?', (title, group_id))
    else:
        if len(existing) >= 100:
            raise LibraryError(409, 'errorAlbumGroupLimit')
        position = db.execute('SELECT COALESCE(MAX(position),-1)+1 FROM album_groups WHERE page_id=?', (page['id'],)).fetchone()[0]
        db.execute('INSERT INTO album_groups VALUES(?,?,?,?)', (secrets.token_urlsafe(12), page['id'], title, position))


def delete_group(db, page, body):
    group_id = body.get('group_id')
    if not group_id:
        raise LibraryError(400, 'errorBadRequest')
    group_target(db, page, group_id)
    removed = db.execute('SELECT asset_id,position FROM album_entries WHERE page_id=? AND group_id=?', (page['id'], group_id)).fetchall()
    db.execute('DELETE FROM album_entries WHERE page_id=? AND group_id=?', (page['id'], group_id))
    for row in removed:
        if not db.execute('SELECT 1 FROM album_entries WHERE page_id=? AND asset_id=?', (page['id'], row['asset_id'])).fetchone():
            db.execute('INSERT INTO album_entries VALUES(?,?,?,?,?)',
                       (secrets.token_urlsafe(12), page['id'], row['asset_id'], None, row['position']))
    db.execute('UPDATE page_assets SET group_id=NULL WHERE page_id=? AND group_id=?', (page['id'], group_id))
    db.execute('DELETE FROM album_groups WHERE id=? AND page_id=?', (group_id, page['id']))


def order_groups(db, page, body):
    ids = body.get('group_ids')
    if not isinstance(ids, list) or len(ids) > 100 or any(not isinstance(i, str) for i in ids):
        raise LibraryError(400, 'errorBadRequest')
    if len(set(ids)) != len(ids) or set(ids) != {g['id'] for g in groups(db, page['id'])}:
        raise LibraryError(409, 'errorAlbumGroupOrder')
    for position, group_id in enumerate(ids):
        db.execute('UPDATE album_groups SET position=? WHERE id=?', (position, group_id))


def entry_target(db, page, body):
    if 'entry_id' in body:
        if not isinstance(body['entry_id'], str):
            raise LibraryError(400, 'errorBadRequest')
        rows = db.execute('SELECT * FROM album_entries WHERE page_id=? AND id=?', (page['id'], body['entry_id'])).fetchall()
    elif isinstance(body.get('asset_id'), str):
        rows = db.execute('SELECT * FROM album_entries WHERE page_id=? AND asset_id=?', (page['id'], body['asset_id'])).fetchall()
    else:
        raise LibraryError(400, 'errorBadRequest')
    if not rows:
        raise LibraryError(404, 'errorAssetNotFound')
    if len(rows) != 1:
        raise LibraryError(409, 'errorAlbumEntryChanged')
    return rows[0]


def move(db, page, body):
    if 'group_id' not in body:
        raise LibraryError(400, 'errorBadRequest')
    group_id = group_target(db, page, body['group_id'])
    entry = entry_target(db, page, body)
    if group_id == entry['group_id']:
        return
    if db.execute('SELECT 1 FROM album_entries WHERE page_id=? AND asset_id=? AND group_id IS ?', (page['id'], entry['asset_id'], group_id)).fetchone():
        raise LibraryError(409, 'errorAlbumEntryDuplicate')
    position = db.execute('SELECT COALESCE(MAX(position),-1)+1 FROM album_entries WHERE page_id=?', (page['id'],)).fetchone()[0]
    db.execute('UPDATE album_entries SET group_id=?,position=? WHERE id=?', (group_id, position, entry['id']))


def add_to_groups(db, page, body):
    ids, asset_id = body.get('group_ids'), body.get('asset_id')
    if not isinstance(asset_id, str) or not isinstance(ids, list) or not 1 <= len(ids) <= 101:
        raise LibraryError(400, 'errorBadRequest')
    targets = list(dict.fromkeys(group_target(db, page, value) for value in ids))
    if not db.execute('SELECT 1 FROM page_assets WHERE page_id=? AND asset_id=?', (page['id'], asset_id)).fetchone():
        raise LibraryError(404, 'errorAssetNotFound')
    existing = {row[0] for row in db.execute('SELECT group_id FROM album_entries WHERE page_id=? AND asset_id=?', (page['id'], asset_id))}
    targets = [value for value in targets if value not in existing]
    count = db.execute('SELECT COUNT(*) FROM album_entries WHERE page_id=?', (page['id'],)).fetchone()[0]
    if count + len(targets) > 1000:
        raise LibraryError(409, 'errorAlbumEntryLimit')
    position = db.execute('SELECT COALESCE(MAX(position),-1)+1 FROM album_entries WHERE page_id=?', (page['id'],)).fetchone()[0]
    for offset, target in enumerate(targets):
        db.execute('INSERT INTO album_entries VALUES(?,?,?,?,?)', (secrets.token_urlsafe(12), page['id'], asset_id, target, position + offset))


def remove_entry(db, page, body):
    if 'entry_id' not in body:
        raise LibraryError(400, 'errorBadRequest')
    entry = entry_target(db, page, body)
    db.execute('DELETE FROM album_entries WHERE id=?', (entry['id'],))
    if not db.execute('SELECT 1 FROM album_entries WHERE page_id=? AND asset_id=?', (page['id'], entry['asset_id'])).fetchone():
        db.execute('DELETE FROM page_assets WHERE page_id=? AND asset_id=?', (page['id'], entry['asset_id']))


def update_settings(db, page, body):
    if not {'theme', 'alignment', 'show_title'} <= set(body) or set(body) - set(DEFAULT_SETTINGS):
        raise LibraryError(400, 'errorBadRequest')
    display = settings(page) | body
    if display['theme'] not in ('light', 'dark', 'transparent') or display['alignment'] not in ('left', 'center', 'right') or type(display['show_title']) is not bool:
        raise LibraryError(400, 'errorBadRequest')
    color, label = display['accent_color'], display['intro_button']
    if color is not None and (not isinstance(color, str) or not re.fullmatch(r'#[0-9a-fA-F]{6}', color)):
        raise LibraryError(400, 'errorAlbumColor')
    if not isinstance(label, str) or len(label.strip()) > 60 or any(ord(c) < 32 for c in label):
        raise LibraryError(400, 'errorAlbumButton')
    display['intro_button'] = label.strip()
    if 'intro' in body and body['intro'] is not None:
        ref = body['intro']
        if not isinstance(ref, dict) or set(ref) != {'id', 'version_id'} or any(not isinstance(v, str) or not v for v in ref.values()):
            raise LibraryError(400, 'errorBadRequest')
        asset = owned(db, page['workspace_id'], ref['id'])
        version = db.execute('SELECT * FROM asset_versions WHERE id=? AND asset_id=?', (ref['version_id'], asset['id'])).fetchone()
        if not version or version['kind'] not in ('image', 'video'):
            raise LibraryError(400, 'errorAlbumIntro')
        display['intro'] = dict(ref, kind=version['kind'], name=asset['name'])
        if version['kind'] == 'video':
            display['intro']['delivery'] = 'playback'
    db.execute('UPDATE pages SET album_settings_json=? WHERE id=?', (json.dumps(display), page['id']))


def accent_style(display):
    color = display.get('accent_color')
    if not color:
        return ''
    rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    light = sum(weight * (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
                for c, weight in zip(rgb, (.2126, .7152, .0722)))
    ink = '#000000' if (light + .05) / .05 >= 1.05 / (light + .05) else '#ffffff'
    return f'--album-accent:{color};--album-accent-ink:{ink};'


def render_intro(snapshot):
    display = DEFAULT_SETTINGS | snapshot.get('album_settings', {})
    ref = display['intro']
    if not ref:
        return ''
    src = f'/api/media/{ref["id"]}?v={ref["version_id"]}'
    name = html.escape(ref['name'], quote=True)
    if ref['kind'] == 'video':
        media = f'<video controls playsinline preload="none" src="{src}&amp;variant=playback" poster="{src}&amp;variant=poster" aria-label="{name}"></video>'
    else:
        media = f'<img src="{src}" alt="{name}">'
    label = html.escape(display['intro_button']) if display['intro_button'] else '<span data-i18n="albumStartWatching">Ver videos</span>'
    return f'<section class="album-intro" aria-label="{name}">{media}<a class="album-start" href="#album-content">{label}<span aria-hidden="true"> ↓</span></a></section>'


def archive(db, page, restore=False):
    # Restoring access stays explicit: unarchive retains pause until an administrator resumes it.
    db.execute("UPDATE pages SET archived_at=?,state=CASE WHEN published_json IS NULL THEN 'draft' ELSE 'paused' END WHERE id=?",
               (None if restore else int(time.time()), page['id']))


def mutate(db, page, action, body):
    require_album(page)
    if action == 'restore-album':
        if not page['archived_at']:
            raise LibraryError(409, 'errorBadRequest')
        return archive(db, page, restore=True)
    active(page)
    handlers = {'groups': save_group, 'remove-group': delete_group, 'group-order': order_groups,
                'move-video': move, 'add-to-groups': add_to_groups, 'remove-entry': remove_entry, 'album-settings': update_settings}
    if action == 'archive':
        return archive(db, page)
    handlers[action](db, page, body)


def snapshot(db, page):
    return {'content_type': 'album', 'groups': groups(db, page['id']), 'album_settings': settings(page)} if page['content_type'] == 'album' else {}


def render(snapshot, blocks):
    grouped = {}
    for group_id, block in blocks:
        grouped.setdefault(group_id, []).append(block)
    navigation, sections = [], []
    groups = [{'id': None, 'title': None}] + snapshot.get('groups', [])
    for group in groups:
        if not grouped.get(group['id']):
            continue
        anchor = 'album-group-' + str(group['id'] or 'unfiled')
        title = html.escape(group['title']) if group['title'] else '<span data-i18n="albumUngrouped">Sin grupo</span>'
        navigation.append(f'<a href="#{anchor}">{title}</a>')
        sections.append(f'<div class="album-public-group" id="{anchor}"><h2>{title}</h2>{"".join(grouped[group["id"]])}</div>')
    return f'<nav class="album-public-nav" aria-label="Grupos" data-i18n-aria-label="albumGroups">{"".join(navigation)}</nav>{"".join(sections)}'
