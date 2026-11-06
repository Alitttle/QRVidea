"""Anonymous, bounded playback reports and UTC daily aggregates; never viewer identities."""
import base64
import csv
import hashlib
import hmac
import html
import io
import json
import math
import secrets
import time
from datetime import date, datetime, timedelta, timezone

from media_library import LibraryError

TOKEN_SECONDS = 4 * 3600
RAW_DAYS = 30
DAILY_DAYS = 365
METRICS = ('opens', 'plays', 'watched_ms', 'completions', 'errors')


def initialize(db):
    db.executescript('''
        CREATE TABLE IF NOT EXISTS analytics_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS analytics_daily (
            page_id TEXT NOT NULL REFERENCES pages(id), day TEXT NOT NULL,
            opens INTEGER NOT NULL DEFAULT 0, plays INTEGER NOT NULL DEFAULT 0,
            watched_ms INTEGER NOT NULL DEFAULT 0, completions INTEGER NOT NULL DEFAULT 0,
            errors INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(page_id,day));
        CREATE TABLE IF NOT EXISTS playback_reports (
            visit_id TEXT NOT NULL, page_id TEXT NOT NULL REFERENCES pages(id),
            revision_id TEXT NOT NULL, asset_id TEXT NOT NULL, version_id TEXT NOT NULL,
            issued_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, seq INTEGER NOT NULL,
            started INTEGER NOT NULL, watched_ms INTEGER NOT NULL,
            completed INTEGER NOT NULL, error INTEGER NOT NULL, play_day TEXT,
            PRIMARY KEY(visit_id,asset_id,version_id));
        CREATE INDEX IF NOT EXISTS analytics_daily_day ON analytics_daily(day,page_id);
        CREATE INDEX IF NOT EXISTS playback_report_updated ON playback_reports(updated_at);
    ''')
    for key, value in (('started_at', str(int(time.time()))), ('secret', secrets.token_hex(32))):
        db.execute('INSERT OR IGNORE INTO analytics_meta VALUES(?,?)', (key, value))
    cleanup(db)


def utc_day(now=None):
    return datetime.fromtimestamp(time.time() if now is None else now, timezone.utc).date().isoformat()


def cleanup(db):
    today = utc_day()
    last = db.execute("SELECT value FROM analytics_meta WHERE key='cleaned_day'").fetchone()
    if last and last['value'] == today:
        return
    db.execute('DELETE FROM playback_reports WHERE updated_at<?', (int(time.time()) - RAW_DAYS * 86400,))
    db.execute('DELETE FROM analytics_daily WHERE day<?', ((date.fromisoformat(today) - timedelta(days=DAILY_DAYS - 1)).isoformat(),))
    db.execute("DELETE FROM security_limits WHERE key LIKE 'playback:%' AND reset_at<=?", (int(time.time()),))
    db.execute("INSERT INTO analytics_meta VALUES('cleaned_day',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (today,))


def add(db, page_id, day=None, **values):
    day = day or utc_day()
    db.execute('INSERT OR IGNORE INTO analytics_daily(page_id,day) VALUES(?,?)', (page_id, day))
    for key, value in values.items():
        if value:
            assert key in METRICS and type(value) is int and value >= 0
            db.execute(f'UPDATE analytics_daily SET {key}={key}+? WHERE page_id=? AND day=?', (value, page_id, day))


def signature(db, payload):
    secret = db.execute("SELECT value FROM analytics_meta WHERE key='secret'").fetchone()['value']
    return hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()


def open_page(db, page, revision_id, user):
    # Team members checking their own public page are previews, not audience traffic.
    if user and db.execute('SELECT 1 FROM memberships WHERE workspace_id=? AND user_id=?', (page['workspace_id'], user['id'])).fetchone():
        return ''
    cleanup(db)
    add(db, page['id'], opens=1)
    db.execute('INSERT INTO page_opens(page_id,count) VALUES(?,1) ON CONFLICT(page_id) DO UPDATE SET count=count+1', (page['id'],))
    payload = base64.urlsafe_b64encode(json.dumps([page['id'], revision_id, int(time.time()), secrets.token_urlsafe(18)], separators=(',', ':')).encode()).decode().rstrip('=')
    return payload + '.' + signature(db, payload)


def tracking_html(token):
    if not token:
        return ''
    return f'<meta name="qrveo-playback" content="{html.escape(token, quote=True)}"><script src="/playback.js" defer></script>'


def submit(db, slug, body):
    if not isinstance(body, dict) or set(body) != {'token', 'asset_id', 'version_id', 'seq', 'started', 'watched_ms', 'completed', 'error'}:
        raise LibraryError(400, 'errorBadRequest')
    token = body['token']
    if not isinstance(token, str) or len(token) > 1024 or token.count('.') != 1:
        raise LibraryError(400, 'errorBadRequest')
    payload, signed = token.split('.')
    if not hmac.compare_digest(signature(db, payload), signed):
        raise LibraryError(403, 'errorAnalyticsToken')
    try:
        page_id, revision_id, issued, visit_id = json.loads(base64.urlsafe_b64decode(payload + '=' * (-len(payload) % 4)))
    except (ValueError, TypeError):
        raise LibraryError(400, 'errorBadRequest')
    now = int(time.time())
    if type(issued) is not int or not 0 <= now - issued <= TOKEN_SECONDS:
        raise LibraryError(409, 'errorAnalyticsToken')
    page = db.execute('SELECT p.*,u.expires_at FROM pages p JOIN workspaces w ON w.id=p.workspace_id JOIN users u ON u.id=w.owner_user_id WHERE p.slug=? AND p.id=?', (slug, page_id)).fetchone()
    if not page or page['state'] != 'published' or page['archived_at'] or not page['published_json'] or (page['expires_at'] and page['expires_at'] <= now):
        raise LibraryError(404, 'errorPageNotFound')
    current = db.execute('SELECT id FROM page_revisions WHERE page_id=? ORDER BY sequence DESC LIMIT 1', (page_id,)).fetchone()
    if not current or current['id'] != revision_id:
        raise LibraryError(409, 'errorAnalyticsToken')
    seq, watched = body['seq'], body['watched_ms']
    if (type(seq) is not int or not 1 <= seq <= 10000 or type(watched) is not int or not 0 <= watched <= (now - issued + 2) * 1000
            or any(type(body[key]) is not bool for key in ('started', 'completed', 'error'))
            or any(not isinstance(body[key], str) or len(body[key]) > 100 for key in ('asset_id', 'version_id'))):
        raise LibraryError(400, 'errorBadRequest')
    snapshot = json.loads(page['published_json'])
    candidates = list(snapshot['assets'])
    intro = (snapshot.get('album_settings') or {}).get('intro')
    if intro:
        candidates.append(intro)
    item = next((a for a in candidates if a['id'] == body['asset_id'] and a['version_id'] == body['version_id']), None)
    if not item or not db.execute("SELECT 1 FROM asset_versions WHERE id=? AND asset_id=? AND kind='video'", (body['version_id'], body['asset_id'])).fetchone():
        raise LibraryError(404, 'errorAssetNotFound')
    job = db.execute('SELECT metadata_json FROM media_jobs WHERE version_id=?', (body['version_id'],)).fetchone()
    duration = json.loads(job['metadata_json']).get('duration') if job else None
    if ((not body['started'] and not body['error']) or (not body['started'] and (watched or body['completed'])) or (body['completed'] and
            (not isinstance(duration, (int, float)) or not math.isfinite(duration) or duration <= 0 or watched < duration * 900))):
        raise LibraryError(400, 'errorBadRequest')
    old = db.execute('SELECT * FROM playback_reports WHERE visit_id=? AND asset_id=? AND version_id=?', (visit_id, body['asset_id'], body['version_id'])).fetchone()
    bucket = 'playback:' + visit_id
    limit = db.execute('SELECT failures FROM security_limits WHERE key=?', (bucket,)).fetchone()
    if limit and limit['failures'] >= 5000:
        raise LibraryError(429, 'errorAnalyticsLimited')
    db.execute('INSERT INTO security_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET failures=failures+1', (bucket, issued + TOKEN_SECONDS))
    if old and seq <= old['seq']:
        return {'ok': True}
    if old and (watched < old['watched_ms'] or any(old[key] and not body[key] for key in ('started', 'completed', 'error'))):
        raise LibraryError(400, 'errorBadRequest')
    # The report is cumulative. Reordered or retried delivery cannot double count a play.
    play_day = old['play_day'] if old and old['started'] else utc_day() if body['started'] else None
    add(db, page_id, plays=int(body['started']) - (old['started'] if old else 0),
        watched_ms=watched - (old['watched_ms'] if old else 0),
        errors=int(body['error']) - (old['error'] if old else 0))
    add(db, page_id, day=play_day, completions=int(body['completed']) - (old['completed'] if old else 0))
    db.execute('''INSERT INTO playback_reports VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(visit_id,asset_id,version_id) DO UPDATE SET
        updated_at=excluded.updated_at,seq=excluded.seq,started=excluded.started,watched_ms=excluded.watched_ms,
        completed=excluded.completed,error=excluded.error,play_day=excluded.play_day''',
        (visit_id, page_id, revision_id, body['asset_id'], body['version_id'], issued, now, seq,
         int(body['started']), watched, int(body['completed']), int(body['error']), play_day))
    return {'ok': True}


def filters(db, workspace_id, query):
    today = date.fromisoformat(utc_day())
    try:
        start = date.fromisoformat(query.get('start', [(today - timedelta(days=29)).isoformat()])[0])
        end = date.fromisoformat(query.get('end', [today.isoformat()])[0])
        offset = int(query.get('offset', ['0'])[0])
    except (ValueError, TypeError):
        raise LibraryError(400, 'errorAnalyticsRange')
    if not today - timedelta(days=DAILY_DAYS - 1) <= start <= end <= today or (end - start).days >= 90 or not 0 <= offset <= 1000000:
        raise LibraryError(400, 'errorAnalyticsRange')
    page_id = query.get('page_id', [''])[0]
    sort = query.get('sort', ['plays'])[0]
    if sort not in METRICS:
        raise LibraryError(400, 'errorBadRequest')
    if page_id and not db.execute('SELECT 1 FROM pages WHERE id=? AND workspace_id=?', (page_id, workspace_id)).fetchone():
        raise LibraryError(404, 'errorPageNotFound')
    clause = 'p.workspace_id=? AND d.day>=? AND d.day<=?'
    args = [workspace_id, start.isoformat(), end.isoformat()]
    if page_id:
        clause += ' AND p.id=?'
        args.append(page_id)
    return start, end, offset, sort, clause, args


def report(db, workspace_id, query, export=False):
    cleanup(db)
    start, end, offset, sort, clause, args = filters(db, workspace_id, query)
    sums = ','.join(f'SUM(d.{key}) AS {key}' for key in METRICS)
    base = ' FROM analytics_daily d JOIN pages p ON p.id=d.page_id WHERE ' + clause
    if export:
        rows = db.execute('SELECT d.*,p.title,p.content_type' + base + ' ORDER BY d.day,p.id LIMIT 50001', args).fetchall()
        if len(rows) > 50000:
            raise LibraryError(400, 'errorAnalyticsExportLimit')
        out = io.StringIO(newline='')
        writer = csv.writer(out)
        writer.writerow(['day_utc', 'page_id', 'page_title', 'content_type', 'page_opens', 'plays', 'watched_seconds', 'completions', 'error_sessions'])
        for row in rows:
            title = row['title']
            if title.lstrip().startswith(('=', '+', '-', '@')) or title.startswith(('\t', '\r', '\n')):
                title = "'" + title
            writer.writerow([row['day'], row['page_id'], title, row['content_type'], row['opens'], row['plays'], f"{row['watched_ms'] / 1000:.3f}", row['completions'], row['errors']])
        return ('\ufeff' + out.getvalue()).encode('utf-8')
    total = db.execute('SELECT ' + sums + base, args).fetchone()
    totals = {key: total[key] or 0 for key in METRICS}
    days = {r['day']: {key: r[key] for key in METRICS} for r in db.execute('SELECT d.day,' + sums + base + ' GROUP BY d.day ORDER BY d.day', args)}
    started = int(db.execute("SELECT value FROM analytics_meta WHERE key='started_at'").fetchone()['value'])
    daily = [{'day': (start + timedelta(days=i)).isoformat(),
              'available': (start + timedelta(days=i)).isoformat() >= utc_day(started) or (start + timedelta(days=i)).isoformat() in days,
              **days.get((start + timedelta(days=i)).isoformat(), dict.fromkeys(METRICS, 0))} for i in range((end - start).days + 1)]
    grouped = 'SELECT p.id,p.title,p.content_type,p.slug,p.archived_at,' + sums + base + ' GROUP BY p.id'
    ranked = [dict(r) for r in db.execute(grouped + f' ORDER BY {sort} DESC,p.id LIMIT 21 OFFSET ?', [*args, offset])]
    count = db.execute('SELECT COUNT(*) AS n FROM (' + grouped + ')', args).fetchone()['n']
    return {'start': start.isoformat(), 'end': end.isoformat(), 'timezone': 'UTC', 'started_at': started,
            'totals': totals, 'daily': daily, 'ranking': ranked[:20], 'ranking_count': count,
            'next_offset': offset + 20 if len(ranked) > 20 else None, 'sort': sort,
            'page_options': [dict(r) for r in db.execute('SELECT id,title,content_type FROM pages WHERE workspace_id=? ORDER BY title,id', (workspace_id,))]}
