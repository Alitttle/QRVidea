"""Workspace overview: existing playback aggregates and retained audience records."""
from datetime import date, datetime, timedelta, timezone
import time

import analytics
from media_library import LibraryError


def report(db, user, query):
    if set(query) - {'start', 'end'}:
        raise LibraryError(400, 'errorBadRequest')
    if not db.in_transaction:
        db.execute('BEGIN')
    workspace = user['workspace_id']
    activity = analytics.report(db, workspace, query)
    today = date.fromisoformat(analytics.utc_day())
    yesterday = today - timedelta(days=1)
    headline = analytics.report(db, workspace, {
        'start': [yesterday.isoformat()], 'end': [today.isoformat()]})
    # Subscriptions are current relationships, not a historical subscribe-event log.
    # Count retained records, and say so in the interface; never infer unique visitors.
    def records(start, end):
        start_ts = int(datetime.combine(start, datetime.min.time(), timezone.utc).timestamp())
        stop_ts = int(datetime.combine(end + timedelta(days=1), datetime.min.time(), timezone.utc).timestamp())
        result = {}
        for metric, table, field in (
            ('subscriptions', 'viewer_subscriptions', 'created_at'),
            ('responses', 'column_responses', 'consent_at'),
        ):
            rows = db.execute(f'''SELECT strftime('%Y-%m-%d',r.{field},'unixepoch') AS day,COUNT(*) AS count
                FROM {table} r JOIN pages p ON p.id=r.page_id
                WHERE p.workspace_id=? AND r.{field}>=? AND r.{field}<?
                GROUP BY day''', (workspace, start_ts, stop_ts)).fetchall()
            result[metric] = {row['day']: row['count'] for row in rows}
        return result

    retained = records(date.fromisoformat(activity['start']), date.fromisoformat(activity['end']))
    recent = records(yesterday, today)
    for day in activity['daily']:
        for metric in retained:
            day[metric] = retained[metric].get(day['day'], 0)
    for metric in retained:
        activity['totals'][metric] = sum(retained[metric].values())
    for day in headline['daily']:
        day['subscriptions'] = recent['subscriptions'].get(day['day'], 0)
    pending = None
    if 'manage_content' in user['permissions']:
        pending = db.execute('''SELECT COUNT(*) FROM viewer_requests r JOIN pages p ON p.id=r.page_id
            WHERE p.workspace_id=? AND r.state='pending' AND p.archived_at IS NULL''', (workspace,)).fetchone()[0]
    return {
        'as_of': int(time.time()), 'start': activity['start'], 'end': activity['end'],
        'timezone': 'UTC', 'started_at': activity['started_at'],
        'today': headline['daily'][1], 'yesterday': headline['daily'][0],
        'daily': activity['daily'], 'totals': activity['totals'],
        'ranking': activity['ranking'][:5], 'pending_requests': pending,
    }
