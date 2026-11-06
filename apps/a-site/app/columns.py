"""Video columns and optional contact forms; submissions never grant viewing access."""
import csv
import hashlib
import html
import io
import json
import re
import time
from datetime import datetime, timezone
import form_templates

from media_library import LibraryError

FIELDS = {'name': 100, 'email': 254, 'phone': 40, 'company': 160, 'message': 2000}
DEFAULT = {'enabled': False, 'title': '', 'notice': '',
           'fields': [{'key': 'name', 'required': False}, {'key': 'email', 'required': True},
                      {'key': 'message', 'required': False}]}


def initialize(db):
    if 'column_settings_json' not in {r['name'] for r in db.execute('PRAGMA table_info(pages)')}:
        db.execute("ALTER TABLE pages ADD COLUMN column_settings_json TEXT NOT NULL DEFAULT '{}'")
    db.execute('''CREATE TABLE IF NOT EXISTS column_responses (
        id INTEGER PRIMARY KEY AUTOINCREMENT, page_id TEXT NOT NULL REFERENCES pages(id),
        revision_id TEXT NOT NULL, request_id TEXT NOT NULL, title TEXT NOT NULL,
        form_json TEXT NOT NULL, answers_json TEXT NOT NULL, search_text TEXT NOT NULL, consent_at INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted')),
        UNIQUE(page_id,request_id))''')
    db.execute('CREATE INDEX IF NOT EXISTS column_response_page ON column_responses(page_id,id)')
    if 'version' not in {r['name'] for r in db.execute('PRAGMA table_info(column_responses)')}:
        db.execute('ALTER TABLE column_responses ADD COLUMN version INTEGER NOT NULL DEFAULT 1')


def require_column(page):
    if page['content_type'] != 'column':
        raise LibraryError(400, 'errorColumnOnly')


def settings(page):
    return DEFAULT | json.loads(page['column_settings_json'])


def snapshot(page):
    return {'content_type': 'column', 'column_settings': settings(page)} if page['content_type'] == 'column' else {}


def save(db, page, body):
    require_column(page)
    if set(body) != set(DEFAULT) or type(body['enabled']) is not bool:
        raise LibraryError(400, 'errorBadRequest')
    for key, limit in [('title', 120), ('notice', 1000)]:
        if not isinstance(body[key], str) or len(body[key]) > limit or any(ord(c) < 32 and c != '\n' for c in body[key]):
            raise LibraryError(400, 'errorColumnForm')
    fields = body['fields']
    if not isinstance(fields, list) or len(fields) > len(FIELDS) or body['enabled'] and not fields:
        raise LibraryError(400, 'errorColumnForm')
    seen = set()
    for field in fields:
        if (not isinstance(field, dict) or set(field) != {'key', 'required'}
                or not isinstance(field['key'], str) or field['key'] not in FIELDS
                or type(field['required']) is not bool or field['key'] in seen):
            raise LibraryError(400, 'errorColumnForm')
        seen.add(field['key'])
    clean = body | {'title': body['title'].strip(), 'notice': body['notice'].strip()}
    if clean['enabled'] and not clean['notice']:
        raise LibraryError(400, 'errorColumnNotice')
    db.execute('UPDATE pages SET column_settings_json=? WHERE id=?', (json.dumps(clean), page['id']))


def published(db, slug):
    page = db.execute('SELECT * FROM pages WHERE slug=?', (slug,)).fetchone()
    if not page or page['content_type'] != 'column' or page['state'] != 'published' or page['archived_at'] or not page['published_json']:
        raise LibraryError(404, 'errorColumnFormUnavailable')
    owner = db.execute('SELECT u.expires_at FROM workspaces w JOIN users u ON u.id=w.owner_user_id WHERE w.id=?', (page['workspace_id'],)).fetchone()
    if owner and owner['expires_at'] and owner['expires_at'] <= int(time.time()):
        raise LibraryError(404, 'errorColumnFormUnavailable')
    content = json.loads(page['published_json'])
    form = content.get('column_settings', DEFAULT)
    if not form['enabled']:
        raise LibraryError(404, 'errorColumnFormUnavailable')
    revision = db.execute('SELECT id FROM page_revisions WHERE page_id=? ORDER BY sequence DESC LIMIT 1', (page['id'],)).fetchone()[0]
    return page, content, form, revision


def submit(db, slug, body, ip):
    page, content, form, revision = published(db, slug)
    if set(body) != {'revision_id', 'request_id', 'answers', 'consent'} or body.get('consent') is not True:
        raise LibraryError(400, 'errorColumnConsent')
    if body['revision_id'] != revision:
        raise LibraryError(409, 'errorColumnFormChanged')
    request_id = body['request_id']
    if not isinstance(request_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]{16,80}', request_id):
        raise LibraryError(400, 'errorBadRequest')
    answers = body['answers']
    keys = {f['key'] for f in form['fields']}
    if not isinstance(answers, dict) or set(answers) - keys:
        raise LibraryError(400, 'errorColumnAnswers')
    clean = form_templates.answers(form, answers) if form.get('template_id') else {}
    for field in ([] if form.get('template_id') else form['fields']):
        key = field['key']; value = answers.get(key, '')
        if not isinstance(value, str) or len(value) > FIELDS[key] or any(ord(c) < 32 and c != '\n' for c in value):
            raise LibraryError(400, 'errorColumnAnswers')
        value = value.strip()
        if field['required'] and not value or value and key == 'email' and not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', value):
            raise LibraryError(400, 'errorColumnAnswers')
        if value:
            clean[key] = value
    if not clean:
        raise LibraryError(400, 'errorColumnAnswers')
    previous = db.execute('SELECT * FROM column_responses WHERE page_id=? AND request_id=?', (page['id'], request_id)).fetchone()
    if previous:
        if previous['revision_id'] != revision or json.loads(previous['answers_json']) != clean:
            raise LibraryError(409, 'errorColumnRetryChanged')
        return {'ok': True}  # A lost response may be retried without duplicating a contact.
    now = int(time.time())
    key = 'column:' + hashlib.sha256((ip + '|' + page['id']).encode()).hexdigest()
    db.execute("DELETE FROM security_limits WHERE key LIKE 'column:%' AND reset_at<=?", (now,))
    limited = db.execute('SELECT failures FROM security_limits WHERE key=? AND reset_at>?', (key, now)).fetchone()
    if limited and limited['failures'] >= 10:
        raise LibraryError(429, 'errorColumnLimited')
    if db.execute('SELECT COUNT(*) FROM column_responses WHERE page_id=?', (page['id'],)).fetchone()[0] >= 5000:
        raise LibraryError(409, 'errorColumnResponseLimit')
    db.execute('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
        VALUES(?,?,?,?,?,?,?,?)''', (page['id'], revision, request_id, content['title'], json.dumps(form), json.dumps(clean, ensure_ascii=False), '\n'.join(clean.values()).casefold(), now))
    db.execute('INSERT INTO security_limits(key,failures,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET failures=failures+1', (key, now + 900))
    return {'ok': True}


def require_response_page(page):
    if page['content_type']!='page' or not page['builder_json'] or json.loads(page['builder_json']).get('schema')!=2:
        require_column(page)


def response_scope(page, workspace_id):
    if workspace_id is not None:
        return 'page_id IN (SELECT id FROM pages WHERE workspace_id=?)', [workspace_id]
    require_response_page(page)
    return 'page_id=?', [page['id']]


def response_sources(db, workspace_id):
    pages = [dict(row) for row in db.execute('''SELECT p.id,p.title,p.content_type,p.archived_at,COUNT(*) AS total
        FROM pages p JOIN column_responses r ON r.page_id=p.id WHERE p.workspace_id=?
        GROUP BY p.id ORDER BY p.title,p.id''', (workspace_id,))]
    forms = []
    for row in db.execute('''SELECT r.form_json FROM column_responses r JOIN (
        SELECT MAX(r.id) AS id FROM column_responses r JOIN pages p ON p.id=r.page_id
        WHERE p.workspace_id=? GROUP BY json_extract(r.form_json,'$.template_id')) latest ON latest.id=r.id
        ORDER BY r.id DESC''', (workspace_id,)):
        form = json.loads(row['form_json'])
        forms.append({'id': form.get('template_id') or '__legacy__', 'name': form.get('name') or form.get('title') or ''})
    return {'pages': pages, 'forms': forms}


def responses(db, page, query, export=False, workspace_id=None):
    scope, scope_params = response_scope(page, workspace_id)
    if workspace_id is not None and (set(query) - {'status','search','before','start','end','page_id','template_id'}
                                    or any(len(values) != 1 for values in query.values())):
        raise LibraryError(400, 'errorBadRequest')
    status, search = query.get('status', ['all'])[0], query.get('search', [''])[0].strip()
    if status not in ('all', 'new', 'contacted') or len(search) > 100:
        raise LibraryError(400, 'errorBadRequest')
    try:
        before = int(query.get('before', [str(2**63 - 1)])[0])
        if not 0 < before < 2**63:
            raise ValueError()
    except (ValueError, TypeError):
        raise LibraryError(400, 'errorBadRequest')
    filters, params = [scope], list(scope_params)
    if workspace_id is not None:
        page_id, template_id = query.get('page_id', [''])[0], query.get('template_id', [''])[0]
        if len(page_id) > 100 or len(template_id) > 100:
            raise LibraryError(400, 'errorBadRequest')
        if page_id:
            if not db.execute('SELECT id FROM pages WHERE id=? AND workspace_id=?', (page_id, workspace_id)).fetchone():
                raise LibraryError(404, 'errorColumnResponseMissing')
            filters.append('page_id=?'); params.append(page_id)
        if template_id:
            condition = "COALESCE(json_extract(form_json,'$.template_id'),'')=?"
            value = '' if template_id == '__legacy__' else template_id
            filters.append(condition); params.append(value)
    dates = []
    for key in ('start', 'end'):
        value = query.get(key, [''])[0]
        try:
            date = datetime.strptime(value, '%Y-%m-%d').replace(tzinfo=timezone.utc) if value else None
            if date and date.strftime('%Y-%m-%d') != value:
                raise ValueError()
            dates.append(date)
        except (ValueError, TypeError):
            raise LibraryError(400, 'errorBadRequest')
    if dates[0] and dates[1] and dates[0] > dates[1]:
        raise LibraryError(400, 'errorBadRequest')
    if dates[0]:
        filters.append('consent_at>=?'); params.append(int(dates[0].timestamp()))
    if dates[1]:
        filters.append('consent_at<?'); params.append(int(dates[1].timestamp()) + 86400)
    if status != 'all':
        filters.append('status=?'); params.append(status)
    if search:
        filters.append('instr(search_text,?)>0'); params.append(search.casefold())
    where = ' AND '.join(filters)
    count = db.execute('SELECT COUNT(*) FROM column_responses WHERE ' + where, params).fetchone()[0]
    if export and count > 5000:
        raise LibraryError(400, 'errorResponseExportLimit')
    rows = db.execute('SELECT * FROM column_responses WHERE ' + where + ' AND id<? ORDER BY id DESC LIMIT ?',
                      [*params, 2**63 - 1 if export else before, 5000 if export else 51]).fetchall()
    if export:
        out = io.StringIO(newline=''); writer = csv.writer(out)
        sources = {row['id']: dict(row) for row in db.execute('SELECT id,title,content_type,archived_at FROM pages WHERE workspace_id=?', (workspace_id,))} if workspace_id is not None else {}
        writer.writerow(['id', 'submitted_utc', 'status', 'column_title', *FIELDS, 'collection_notice', 'publication_revision', 'template_id', 'template_version', 'custom_answers'] + (['source_page_id','source_page_title','source_type','source_archived'] if workspace_id is not None else []))
        def cell(value):
            value = str(value)
            return "'" + value if value.lstrip().startswith(('=', '+', '-', '@')) else value
        for row in rows:
            answers = json.loads(row['answers_json'])
            form = json.loads(row['form_json'])
            custom = [{'key':f['key'],'label':f['label'],'type':f['type'],'answer':answers.get(f['key'],'')} for f in form['fields']] if form.get('template_id') else []
            writer.writerow([cell(v) for v in [row['id'], time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime(row['consent_at'])),
                row['status'], row['title'], *[answers.get(key, '') for key in FIELDS], form['notice'], row['revision_id'],
                form.get('template_id',''), form.get('template_version',''), json.dumps(custom,ensure_ascii=False) if custom else ''] +
                ([row['page_id'], sources[row['page_id']]['title'], sources[row['page_id']]['content_type'], bool(sources[row['page_id']]['archived_at'])] if workspace_id is not None else [])])
        return ('\ufeff' + out.getvalue()).encode('utf-8')
    result = {'items': [{key: row[key] for key in ('id', 'title', 'status', 'consent_at', 'revision_id', 'version')} | {'answers': json.loads(row['answers_json']), 'form': json.loads(row['form_json'])}
                      for row in rows[:50]], 'total': count, 'next_before': rows[49]['id'] if len(rows) > 50 else None}
    if workspace_id is not None:
        sources = response_sources(db, workspace_id)
        page_map = {source['id']: source for source in sources['pages']}
        for item, row in zip(result['items'], rows):
            source = page_map[row['page_id']]
            item['source'] = {key: source[key] for key in ('id','title','content_type','archived_at')}
        result['sources'] = sources
    return result


def response_action(db, page, body, workspace_id=None):
    scope, params = response_scope(page, workspace_id)
    if body.get('action') not in ('new', 'contacted', 'delete'):
        raise LibraryError(400, 'errorBadRequest')
    # Legacy single-record calls stay supported; new clients send versions for every selected row.
    batch = 'items' in body
    if workspace_id is not None and not batch:
        raise LibraryError(400, 'errorBadRequest')
    items = body.get('items') if batch else [{'id': body.get('id'), 'version': body.get('expected_version')}]
    if (not isinstance(items, list) or not 1 <= len(items) <= 100
            or batch and set(body) != {'items', 'action'}):
        raise LibraryError(400, 'errorBadRequest')
    seen = set()
    for item in items:
        if (not isinstance(item, dict) or set(item) != {'id', 'version'} or type(item['id']) is not int
                or item['id'] <= 0 or item['id'] >= 2**63 or item['id'] in seen
                or (batch or item['version'] is not None) and (type(item['version']) is not int or item['version'] < 1)):
            raise LibraryError(400, 'errorBadRequest')
        seen.add(item['id'])
    # Validate every row before any mutation, including cross-page IDs and stale selections.
    for item in items:
        row = db.execute('SELECT version FROM column_responses WHERE id=? AND ' + scope, [item['id'], *params]).fetchone()
        if not row:
            raise LibraryError(404, 'errorColumnResponseMissing')
        if item['version'] is not None and row['version'] != item['version']:
            raise LibraryError(409, 'errorResponseChanged')
    for item in items:
        if body['action'] == 'delete':
            db.execute('DELETE FROM column_responses WHERE id=? AND ' + scope, [item['id'], *params])
        else:
            db.execute('UPDATE column_responses SET status=?,version=version+1 WHERE id=? AND ' + scope, [body['action'], item['id'], *params])


def render_player(blocks):
    items=''.join(f'<div data-column-episode{" hidden" if index else ""}>{block}</div>' for index,(_,block) in enumerate(blocks))
    return f'''<section class="column-inline-player" aria-label="Videos">
        <div id="column-player-screen">{items}</div>
        <div class="column-player-controls"><button type="button" id="column-video-prev"></button><output id="column-video-position" aria-live="polite"></output><button type="button" id="column-video-next"></button></div>
        <div id="column-episode-list" class="column-episode-list"></div>
        <nav class="column-player-controls"><button type="button" id="column-list-prev"></button><output id="column-list-position" aria-live="polite"></output><button type="button" id="column-list-next"></button></nav>
        </section>'''


def render_form(content, slug, revision_id):
    form = content.get('column_settings', DEFAULT)
    if not form['enabled']:
        return ''
    title = html.escape(form['title']) if form['title'] else '<span data-i18n="columnContactTitle">Contacta al equipo</span>'
    fields = []
    for field in form['fields']:
        key = field['key']; required = ' required' if field['required'] else ''
        custom = bool(form.get('template_id'))
        label = (html.escape(field['label']) if custom else f'<span data-i18n="columnField_{key}">{key}</span>') + (' <span aria-hidden="true">*</span>' if required else '')
        kind = field['type'] if custom else {'message':'textarea','email':'email','phone':'tel'}.get(key,'text')
        maximum = form_templates.TYPES[kind] if custom else FIELDS[key]
        if kind == 'textarea':
            control = f'<textarea id="contact-{key}" name="{key}" rows="4" maxlength="{maximum}"{required}></textarea>'
        elif kind == 'select':
            options='<option value="" data-i18n="formChoose">Selecciona una opción</option>'+''.join(f'<option value="{html.escape(o,quote=True)}">{html.escape(o)}</option>' for o in field['options'])
            control=f'<select id="contact-{key}" name="{key}"{required}>{options}</select>'
        else:
            autocomplete = {'name': 'name', 'email': 'email', 'phone': 'tel', 'company': 'organization'}.get(key,'off')
            step = ' step="any"' if kind=='number' else ''
            control = f'<input id="contact-{key}" name="{key}" type="{kind}" autocomplete="{autocomplete}" maxlength="{maximum}"{step}{required}>'
        fields.append(f'<label for="contact-{key}">{label}</label>{control}')
    return f'''<section class="column-contact" aria-labelledby="column-contact-title"><h2 id="column-contact-title">{title}</h2>
        <p data-i18n="columnVoluntary">Este formulario es opcional. Puedes ver los videos sin completarlo.</p>
        <form id="column-contact-form" data-slug="{html.escape(slug, quote=True)}" data-revision="{html.escape(revision_id, quote=True)}">
        {''.join(fields)}<p class="column-notice" id="column-collection-notice">{html.escape(form['notice'])}</p>
        <label class="column-consent"><input type="checkbox" name="consent" required aria-describedby="column-collection-notice"><span data-i18n="columnConsent">Acepto enviar estos datos al equipo responsable según la explicación anterior.</span></label>
        <button type="submit" class="primary" data-i18n="columnSubmit">Enviar</button><p id="column-contact-status" role="status"></p></form></section>'''
