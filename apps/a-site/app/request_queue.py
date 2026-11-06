"""Workspace-wide access applications; voluntary contact responses stay separate."""
import audience
import viewers
import form_templates
from media_library import LibraryError


def identifier(value):
    try: number = int(value)
    except (TypeError, ValueError): raise LibraryError(400, 'errorBadRequest')
    if not 0 < number < 2**63: raise LibraryError(400, 'errorBadRequest')
    return number


def owned(db, workspace_id, request_id):
    row = db.execute('''SELECT r.*,v.email FROM viewer_requests r JOIN viewers v ON v.id=r.viewer_id
        JOIN pages p ON p.id=r.page_id WHERE r.id=? AND p.workspace_id=?''',
        (identifier(request_id), workspace_id)).fetchone()
    if not row: raise LibraryError(404, 'errorViewerRequestMissing')
    return row


def context(db, row):
    page = db.execute('SELECT * FROM pages WHERE id=?', (row['page_id'],)).fetchone()
    return {'page_id': page['id'], 'title': page['title'], 'slug': page['slug'],
            'archived': bool(page['archived_at']), 'page_state': page['state'], 'mode': viewers.mode(page),
            'blocked': audience.blocked(db, page['workspace_id'], {'id': row['viewer_id']})}


def listing(db, workspace_id, query):
    state = query.get('state', ['pending'])[0]
    values = [query.get(key, [''])[0].strip() for key in ('search', 'column', 'template')]
    version = query.get('template_version', [''])[0]
    before = audience.cursor(query)
    if state not in ('all', *viewers.STATES) or any(len(v) > 100 for v in values):
        raise LibraryError(400, 'errorBadRequest')
    where, args = 'p.workspace_id=?', [workspace_id]
    template_id=query.get('template_id',[''])[0]
    if template_id:
        form_templates.owned(db,workspace_id,template_id)
        where+=" AND json_extract(r.form_json,'$.template_id')=?";args.append(template_id)
    page_id=query.get('page_id',[''])[0]
    if page_id:
        if not db.execute('SELECT 1 FROM pages WHERE id=? AND workspace_id=?',(page_id,workspace_id)).fetchone():raise LibraryError(404,'errorPageNotFound')
        where+=' AND p.id=?';args.append(page_id)
    if state != 'all': where += ' AND r.state=?'; args.append(state)
    for value, field in zip(values, ('v.email', 'p.title', "COALESCE(json_extract(r.form_json,'$.title'),'')")):
        if value: where += ' AND instr(lower(' + field + '),lower(?))>0'; args.append(value)
    if version:
        where += " AND json_extract(r.form_json,'$.template_version')=?"; args.append(identifier(version))
    base = ' FROM viewer_requests r JOIN viewers v ON v.id=r.viewer_id JOIN pages p ON p.id=r.page_id WHERE ' + where
    total = db.execute('SELECT COUNT(*)' + base, args).fetchone()[0]
    pending = db.execute("SELECT COUNT(*) FROM viewer_requests r JOIN pages p ON p.id=r.page_id WHERE p.workspace_id=? AND r.state='pending'", (workspace_id,)).fetchone()[0]
    rows = [dict(row) for row in db.execute('''SELECT r.id,r.page_id,r.viewer_id,r.state,r.version,r.updated_at,v.email,
        json_extract(r.form_json,'$.title') AS template_title,json_extract(r.form_json,'$.template_version') AS template_version'''
        + base + ' AND r.id<? ORDER BY r.id DESC LIMIT 51', [*args, before])]
    for row in rows[:50]: row.update(context(db, row))
    return {'items': rows[:50], 'total': total, 'pending': pending, 'next_before': rows[49]['id'] if len(rows) > 50 else None}


def detail(db, workspace_id, request_id):
    row = owned(db, workspace_id, request_id)
    return viewers.with_events(db, viewers.request_data(row)) | context(db, row)


def review(db, user, body):
    if set(body) != {'items', 'action', 'reason'} or body['action'] not in ('approve', 'reject', 'revoke'):
        raise LibraryError(400, 'errorBadRequest')
    items = body['items']
    if (not isinstance(items, list) or not 1 <= len(items) <= 50 or any(not isinstance(i, dict)
        or set(i) != {'id', 'version'} or type(i['id']) is not int or type(i['version']) is not int
        or not 0 < i['id'] < 2**63 or not 0 < i['version'] < 2**63 for i in items)
        or len({i['id'] for i in items}) != len(items)):
        raise LibraryError(400, 'errorQueueSelection')
    # The caller's BEGIN IMMEDIATE rolls the entire selection back on any conflict.
    for item in items:
        row = owned(db, user['workspace_id'], item['id'])
        page = db.execute('SELECT * FROM pages WHERE id=?', (row['page_id'],)).fetchone()
        viewers.review(db, page, user, item | {'action': body['action'], 'reason': body['reason']})
    return {'updated': len(items)}
