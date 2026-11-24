"""Local audience identity and column grants, separate from workspace memberships."""
import hashlib
import html
import json
import re
import secrets
import time
from http.cookies import SimpleCookie

import account_security
import form_templates
import audience
from media_library import LibraryError

MODES = ('public', 'registered', 'approval')
STATES = ('pending', 'approved', 'rejected', 'revoked', 'withdrawn')
SESSION_SECONDS = 24 * 60 * 60


def initialize(db):
    if 'viewer_mode' not in {r['name'] for r in db.execute('PRAGMA table_info(pages)')}:
        db.execute("ALTER TABLE pages ADD COLUMN viewer_mode TEXT NOT NULL DEFAULT 'public'")
    db.executescript('''
        CREATE TABLE IF NOT EXISTS viewers (
            id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS viewer_sessions (
            token_hash TEXT PRIMARY KEY,viewer_id TEXT NOT NULL REFERENCES viewers(id),expires_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS viewer_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,page_id TEXT NOT NULL REFERENCES pages(id),
            viewer_id TEXT NOT NULL REFERENCES viewers(id),state TEXT NOT NULL,
            message TEXT NOT NULL,consent_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,
            version INTEGER NOT NULL DEFAULT 1,reason TEXT NOT NULL DEFAULT '',UNIQUE(page_id,viewer_id));
        CREATE TABLE IF NOT EXISTS viewer_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,request_id INTEGER NOT NULL REFERENCES viewer_requests(id),
            action TEXT NOT NULL,note TEXT NOT NULL,actor_id TEXT REFERENCES users(id),created_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS viewer_subscriptions (
            page_id TEXT NOT NULL REFERENCES pages(id),viewer_id TEXT NOT NULL REFERENCES viewers(id),
            created_at INTEGER NOT NULL,PRIMARY KEY(page_id,viewer_id));
        CREATE INDEX IF NOT EXISTS viewer_request_page ON viewer_requests(page_id,id);
        CREATE INDEX IF NOT EXISTS viewer_session_identity ON viewer_sessions(viewer_id);
    ''')
    db.execute('DELETE FROM viewer_sessions WHERE expires_at<=?', (int(time.time()),))
    for table, fields in [('viewer_requests', ('form_json','answers_json')), ('viewer_events', ('details_json',))]:
        present={r['name'] for r in db.execute('PRAGMA table_info('+table+')')}
        for field in fields:
            if field not in present: db.execute('ALTER TABLE '+table+' ADD COLUMN '+field+" TEXT NOT NULL DEFAULT '{}'")


def digest(cookie):
    try:
        jar = SimpleCookie(); jar.load(cookie or '')
        return hashlib.sha256(jar['qrveo_viewer'].value.encode()).hexdigest() if 'qrveo_viewer' in jar else ''
    except Exception:
        return ''


def current(db, cookie):
    return db.execute('''SELECT v.id,v.email FROM viewers v JOIN viewer_sessions s ON s.viewer_id=v.id
        WHERE s.token_hash=? AND s.expires_at>?''', (digest(cookie), int(time.time()))).fetchone()


def identity(viewer):
    return dict(viewer) | {'email_verified': False} if viewer else None


def session(db, viewer_id, secure=False):
    now = int(time.time())
    db.execute('DELETE FROM viewer_sessions WHERE expires_at<=?', (now,))
    token = secrets.token_urlsafe(32)
    db.execute('INSERT INTO viewer_sessions VALUES(?,?,?)', (hashlib.sha256(token.encode()).hexdigest(), viewer_id, now + SESSION_SECONDS))
    # Keep at most ten active audience sessions per identity.
    db.execute('DELETE FROM viewer_sessions WHERE viewer_id=? AND token_hash NOT IN '
               '(SELECT token_hash FROM viewer_sessions WHERE viewer_id=? ORDER BY expires_at DESC,rowid DESC LIMIT 10)', (viewer_id, viewer_id))
    return {'Set-Cookie': f'qrveo_viewer={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age={SESSION_SECONDS}' + ('; Secure' if secure else '')}


def authenticate(db, action, body, ip, matches, hash_password, dummy):
    if set(body) != {'email', 'password'}:
        raise LibraryError(400, 'errorBadRequest')
    email, password = account_security.credentials(body)
    buckets = account_security.keys('viewer-' + action, email, ip)
    account_security.check_limit(db, buckets)
    if action == 'register':
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email) or not account_security.valid_password(password):
            raise LibraryError(400, 'errorRegistration')
        account_security.failure(db, buckets)  # Also bound local audience registration bursts.
        existing=db.execute('SELECT id,password_hash FROM viewers WHERE email=?',(email,)).fetchone()
        if existing and existing['password_hash']: raise LibraryError(409, 'errorEmailTaken')
        viewer_id=existing['id'] if existing else secrets.token_urlsafe(16)
        if existing: db.execute('UPDATE viewers SET password_hash=? WHERE id=?',(hash_password(password),viewer_id))
        else: db.execute('INSERT INTO viewers VALUES(?,?,?,?)', (viewer_id, email, hash_password(password), int(time.time())))
    else:
        viewer = db.execute('SELECT * FROM viewers WHERE email=?', (email,)).fetchone()
        correct = matches(password, viewer['password_hash'] if viewer and viewer['password_hash'] else dummy)
        if not viewer or not viewer['password_hash'] or not correct:
            account_security.failure(db, buckets)
            raise LibraryError(401, 'errorLogin')
        account_security.clear_account_limit(db, buckets)
        viewer_id = viewer['id']
    return viewer_id


def snapshot(page):
    return {'viewer_mode': page['viewer_mode']} if page['content_type'] == 'column' else {}


def mode(page):
    if page['content_type'] != 'column':
        return 'public'
    return json.loads(page['published_json']).get('viewer_mode', 'public') if page['published_json'] else 'public'


def published(db, slug):
    page = db.execute('''SELECT p.*,u.expires_at FROM pages p JOIN workspaces w ON w.id=p.workspace_id
        JOIN users u ON u.id=w.owner_user_id WHERE p.slug=?''', (slug,)).fetchone()
    if (not page or page['content_type'] != 'column' or page['state'] != 'published' or page['archived_at']
            or not page['published_json'] or page['expires_at'] and page['expires_at'] <= int(time.time())):
        raise LibraryError(404, 'errorViewerUnavailable')
    return page


def member(db, page, user):
    return bool(user and db.execute('SELECT 1 FROM memberships WHERE workspace_id=? AND user_id=?', (page['workspace_id'], user['id'])).fetchone())


def allowed(db, page, viewer, user=None):
    rule = mode(page)
    if rule == 'public' or member(db, page, user):
        return True
    if not viewer:
        return False
    if audience.blocked(db,page['workspace_id'],viewer):
        return False
    if rule == 'registered':
        return True
    grant = db.execute('SELECT state FROM viewer_requests WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id'])).fetchone()
    return bool(grant and grant['state'] == 'approved')


def require_access(db, page, viewer, user=None):
    if not allowed(db, page, viewer, user):
        raise LibraryError(403 if viewer or user else 401, 'errorViewerAccess')


def status(db, page, viewer, user=None):
    grant = db.execute('SELECT state,reason,message,version,updated_at,form_json,answers_json FROM viewer_requests WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id'])).fetchone() if viewer else None
    return {'slug': page['slug'], 'title': json.loads(page['published_json'])['title'], 'mode': mode(page),
            'viewer': identity(viewer), 'allowed': allowed(db, page, viewer, user),
            'member_preview': member(db, page, user), 'request': request_data(grant) if grant else None,
            'blocked': audience.blocked(db,page['workspace_id'],viewer),
            'application_form':json.loads(page['published_json']).get('application_form',{}),
            'revision_id':db.execute('SELECT id FROM page_revisions WHERE page_id=? ORDER BY sequence DESC LIMIT 1',(page['id'],)).fetchone()[0],
            'subscribed': bool(viewer and db.execute('SELECT 1 FROM viewer_subscriptions WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id'])).fetchone())}


def text(value, maximum=500):
    if not isinstance(value, str) or len(value) > maximum or any(ord(c) < 32 and c != '\n' for c in value):
        raise LibraryError(400, 'errorBadRequest')
    return value.strip()


def request_data(row):
    result=dict(row)
    for key in ('form','answers'):
        result[key]=json.loads(result.pop(key+'_json'))
    return result


def event(db, request_id, action, note='', actor_id=None, details=None):
    db.execute('INSERT INTO viewer_events(request_id,action,note,actor_id,created_at,details_json) VALUES(?,?,?,?,?,?)',
               (request_id, action, note, actor_id, int(time.time()),json.dumps(details or {},ensure_ascii=False)))


def apply(db, page, viewer, body):
    if audience.blocked(db,page['workspace_id'],viewer):
        raise LibraryError(403,'errorAudienceBlocked')
    if mode(page) != 'approval':
        raise LibraryError(409, 'errorViewerModeChanged')
    form=json.loads(page['published_json']).get('application_form',{})
    custom=bool(form.get('enabled'))
    if set(body) != ({'message','consent','answers','revision_id'} if custom else {'message','consent'}) or body['consent'] is not True:
        raise LibraryError(400, 'errorViewerConsent')
    message = text(body['message'])
    answers=form_templates.answers(form,body['answers']) if custom else {}
    if custom and body['revision_id']!=db.execute('SELECT id FROM page_revisions WHERE page_id=? ORDER BY sequence DESC LIMIT 1',(page['id'],)).fetchone()[0]:
        raise LibraryError(409,'errorColumnFormChanged')
    previous = db.execute('SELECT * FROM viewer_requests WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id'])).fetchone()
    if previous and previous['state'] in ('pending', 'approved'):
        return  # Lost responses do not duplicate applications or undo approvals.
    buckets = [('viewer-apply:' + viewer['id'] + ':' + page['id'], 5)]
    account_security.check_limit(db, buckets)
    if not previous and db.execute('SELECT COUNT(*) FROM viewer_requests WHERE page_id=?', (page['id'],)).fetchone()[0] >= 5000:
        raise LibraryError(409, 'errorViewerRequestLimit')
    account_security.failure(db, buckets)
    now = int(time.time())
    db.execute('''INSERT INTO viewer_requests(page_id,viewer_id,state,message,consent_at,updated_at) VALUES(?,?,'pending',?,?,?)
        ON CONFLICT(page_id,viewer_id) DO UPDATE SET state='pending',message=excluded.message,consent_at=excluded.consent_at,
        updated_at=excluded.updated_at,version=version+1,reason='' ''', (page['id'], viewer['id'], message, now, now))
    request_id = db.execute('SELECT id FROM viewer_requests WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id'])).fetchone()[0]
    db.execute('UPDATE viewer_requests SET form_json=?,answers_json=? WHERE id=?',(json.dumps(form if custom else {},ensure_ascii=False),json.dumps(answers,ensure_ascii=False),request_id))
    event(db, request_id, 'pending', message, details={'form':form,'answers':answers} if custom else None)
    audience.enroll(db,page['workspace_id'],viewer['id'])


def viewer_action(db, page, viewer, action, body):
    if not viewer:
        raise LibraryError(401, 'errorViewerLogin')
    if action == 'apply':
        apply(db, page, viewer, body)
    elif action == 'withdraw':
        if body:
            raise LibraryError(400, 'errorBadRequest')
        row = db.execute('SELECT * FROM viewer_requests WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id'])).fetchone()
        if not row or row['state'] != 'pending':
            raise LibraryError(409, 'errorViewerReviewChanged')
        db.execute("UPDATE viewer_requests SET state='withdrawn',version=version+1,reason='',updated_at=? WHERE id=?", (int(time.time()), row['id']))
        event(db, row['id'], 'withdrawn')
    elif action == 'subscription':
        if set(body) != {'subscribed'} or type(body['subscribed']) is not bool:
            raise LibraryError(400, 'errorBadRequest')
        if body['subscribed']:
            require_access(db, page, viewer)
            db.execute('INSERT OR IGNORE INTO viewer_subscriptions VALUES(?,?,?)', (page['id'], viewer['id'], int(time.time())))
        else:
            db.execute('DELETE FROM viewer_subscriptions WHERE page_id=? AND viewer_id=?', (page['id'], viewer['id']))
    else:
        raise LibraryError(404, 'errorBadRequest')


def save_mode(db, page, body):
    if page['content_type'] != 'column' or set(body) != {'mode'} or body['mode'] not in MODES:
        raise LibraryError(400, 'errorBadRequest')
    db.execute('UPDATE pages SET viewer_mode=? WHERE id=?', (body['mode'], page['id']))


def with_events(db, row):
    row['events'] = [dict(e) for e in db.execute('''SELECT e.action,e.note,e.created_at,e.details_json,u.email AS actor FROM viewer_events e
        LEFT JOIN users u ON u.id=e.actor_id WHERE request_id=? ORDER BY e.id DESC LIMIT 10''', (row['id'],))]
    for event_row in row['events']: event_row['details'] = json.loads(event_row.pop('details_json'))
    return row


def requests(db, page, query):
    if page['content_type'] != 'column':
        raise LibraryError(400, 'errorColumnOnly')
    state, search = query.get('state', ['all'])[0], query.get('search', [''])[0].strip()
    try:
        before = int(query.get('before', [str(2**63 - 1)])[0])
    except (TypeError, ValueError):
        raise LibraryError(400, 'errorBadRequest')
    if state not in ('all', *STATES) or len(search) > 100 or not 0 < before < 2**63:
        raise LibraryError(400, 'errorBadRequest')
    where, args = 'r.page_id=?', [page['id']]
    if state != 'all': where += ' AND r.state=?'; args.append(state)
    if search: where += ' AND instr(v.email,?)>0'; args.append(search.lower())
    base = ' FROM viewer_requests r JOIN viewers v ON v.id=r.viewer_id WHERE ' + where
    total = db.execute('SELECT COUNT(*)' + base, args).fetchone()[0]
    rows = [request_data(row) for row in db.execute('SELECT r.*,v.email' + base + ' AND r.id<? ORDER BY r.id DESC LIMIT 51', [*args, before])]
    for row in rows[:50]: with_events(db, row)
    return {'items': rows[:50], 'total': total, 'next_before': rows[49]['id'] if len(rows) > 50 else None}


def review(db, page, user, body):
    if page['content_type'] != 'column' or set(body) != {'id', 'version', 'action', 'reason'}:
        raise LibraryError(400, 'errorBadRequest')
    action = body['action']
    if (action not in ('approve', 'reject', 'revoke') or type(body['id']) is not int or type(body['version']) is not int
            or not 0 < body['id'] < 2**63 or not 0 < body['version'] < 2**63):
        raise LibraryError(400, 'errorBadRequest')
    row = db.execute('SELECT * FROM viewer_requests WHERE id=? AND page_id=?', (body['id'], page['id'])).fetchone()
    if not row:
        raise LibraryError(404, 'errorViewerRequestMissing')
    reason = text(body['reason'])
    if action != 'approve' and not reason:
        raise LibraryError(400, 'errorViewerReason')
    if row['version'] != body['version'] or row['state'] != ('approved' if action == 'revoke' else 'pending'):
        raise LibraryError(409, 'errorViewerReviewChanged')
    if action == 'approve' and mode(page) != 'approval':
        raise LibraryError(409, 'errorViewerModeChanged')
    if action == 'approve' and (page['archived_at'] or page['state'] != 'published' or not page['published_json']):
        raise LibraryError(409, 'errorQueueUnavailable')
    if action == 'approve' and audience.blocked(db,page['workspace_id'],{'id':row['viewer_id']}):
        raise LibraryError(409,'errorAudienceBlocked')
    state = {'approve': 'approved', 'reject': 'rejected', 'revoke': 'revoked'}[action]
    db.execute('UPDATE viewer_requests SET state=?,reason=?,version=version+1,updated_at=? WHERE id=?', (state, reason, int(time.time()), row['id']))
    event(db, row['id'], state, reason, user['id'])


def library(db, viewer):
    # Never reveal another viewer's requests, or unpublished column titles.
    ids = {r[0] for r in db.execute('SELECT page_id FROM viewer_requests WHERE viewer_id=? UNION SELECT page_id FROM viewer_subscriptions WHERE viewer_id=?', (viewer['id'], viewer['id']))}
    rows = []
    for page_id in ids:
        page = db.execute('SELECT slug FROM pages WHERE id=?', (page_id,)).fetchone()
        try:
            rows.append(status(db, published(db, page['slug']), viewer))
        except LibraryError:
            rows.append({'slug': page['slug'], 'unavailable': True, 'subscribed': bool(db.execute('SELECT 1 FROM viewer_subscriptions WHERE page_id=? AND viewer_id=?', (page_id, viewer['id'])).fetchone())})
    return sorted(rows, key=lambda row: row['slug'])


def panel(page, locked=False):
    return f'''<section id="viewer-access" class="viewer-access" data-column-slug="{html.escape(page['slug'], quote=True)}" data-locked="{int(locked)}">
        <h2 data-i18n="viewerAccessTitle">Acceso al canal</h2><p id="viewer-access-description"></p>
        <p id="viewer-account-info" class="viewer-note"></p><p id="viewer-access-status" role="status" aria-live="polite"></p>
        <div id="viewer-access-actions" class="viewer-actions"></div>
        <p class="viewer-note" data-i18n="viewerSubscriptionNote"></p>
        <form id="viewer-apply-form" hidden><div id="viewer-template-fields"></div><label for="viewer-message" data-i18n="viewerApplicationMessage">Mensaje opcional</label><textarea id="viewer-message" maxlength="500" rows="3"></textarea>
        <p id="viewer-template-notice" class="viewer-note"></p>
        <label class="viewer-consent"><input id="viewer-consent" type="checkbox" required><span data-i18n="viewerConsent"></span></label><button type="submit" class="primary" data-i18n="viewerApply">Solicitar acceso</button></form>
        </section>'''


def gate(page, language_control):
    title = html.escape(json.loads(page['published_json'])['title'])
    return f'''<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} · QRVidea</title>
        <link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/viewer.css"><script src="/i18n.js" defer></script><script src="/forms-public.js" defer></script><script src="/viewer-access.js" defer></script></head>
        <body class="viewer"><main class="view-wrap">{language_control}<img class="view-logo" src="/logo.png" alt="QRVidea"><h1>{title}</h1>{panel(page, True)}</main></body></html>'''
