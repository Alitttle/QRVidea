import unittest
from datetime import datetime, timedelta, timezone
from urllib.request import build_opener

import analytics
import server
from test_page_editor import PageEditorFlow


class DashboardTest(PageEditorFlow):
    def seed(self):
        page = self.page('Manual de instalación')
        foreign = self.data('/api/pages', method='POST', body={'title': 'Other'}, client=self.other)
        today = datetime.now(timezone.utc).date()
        midnight = int(datetime.combine(today, datetime.min.time(), timezone.utc).timestamp())
        yesterday = today - timedelta(days=1)
        with server.connect() as db:
            db.execute("UPDATE analytics_meta SET value=? WHERE key='started_at'", (str(midnight - 4 * 86400),))
            analytics.add(db, page['id'], day=today.isoformat(), opens=8, plays=4, completions=3, watched_ms=120000, errors=1)
            analytics.add(db, page['id'], day=yesterday.isoformat(), opens=5, plays=2, completions=1)
            analytics.add(db, foreign['id'], day=today.isoformat(), opens=999, plays=999)
            for identity in ('reader1', 'reader2', 'reader3'):
                db.execute('INSERT INTO viewers VALUES(?,?,?,?)', (identity, identity + '@example.test', 'unused', midnight))
            for p, viewer, stamp in [(page, 'reader1', midnight), (page, 'reader2', midnight - 1), (foreign, 'reader3', midnight)]:
                db.execute('INSERT INTO viewer_subscriptions VALUES(?,?,?)', (p['id'], viewer, stamp))
                db.execute('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
                    VALUES(?,'revision',?,'contact','{}','{}','',?)''', (p['id'], viewer, stamp))
                db.execute('''INSERT INTO viewer_requests(page_id,viewer_id,state,message,consent_at,updated_at)
                    VALUES(?,?,'pending','',?,?)''', (p['id'], viewer, stamp, stamp))
        return page, today, yesterday

    def test_daily_kpis_window_counts_workspace_isolation_and_boundaries(self):
        page, today, yesterday = self.seed()
        result = self.data(f'/api/dashboard?start={today}&end={today}')
        self.assertEqual(result['today']['plays'], 4)
        self.assertEqual(result['yesterday']['plays'], 2)
        self.assertEqual(result['today']['subscriptions'], 1)
        self.assertEqual(result['yesterday']['subscriptions'], 1)
        self.assertEqual(result['totals'], dict(opens=8, plays=4, watched_ms=120000, completions=3, errors=1, subscriptions=1, responses=1))
        self.assertEqual(result['pending_requests'], 2)
        self.assertEqual([r['id'] for r in result['ranking']], [page['id']])
        self.assertEqual(len(result['daily']), 1)
        result = self.data(f'/api/dashboard?start={yesterday}&end={today}')
        self.assertEqual(result['totals']['subscriptions'], 2)
        self.assertEqual(result['totals']['responses'], 2)
        self.assertEqual(sum(d['plays'] for d in result['daily']), result['totals']['plays'])
        # Counts describe retained subscriptions: cancelling must change the count.
        with server.connect() as db:
            db.execute('DELETE FROM viewer_subscriptions WHERE page_id=? AND viewer_id=?', (page['id'], 'reader1'))
        self.assertEqual(self.data(f'/api/dashboard?start={today}&end={today}')['today']['subscriptions'], 0)

    def test_missing_history_authentication_and_range_validation(self):
        today = datetime.now(timezone.utc).date()
        result = self.data('/api/dashboard')
        self.assertFalse(result['yesterday']['available'])
        self.assertTrue(result['today']['available'])
        self.assertEqual(result['today']['plays'], 0)
        self.assertEqual(result['ranking'], [])
        self.assertEqual(self.call('/api/dashboard', client=build_opener())[0], 401)
        for query in ['start=bad', 'page_id=unsupported', f'start={today}&end={today - timedelta(days=1)}', f'end={today + timedelta(days=1)}', f'start={today - timedelta(days=90)}']:
            self.assertEqual(self.call('/api/dashboard?' + query)[0], 400, query)

    def test_read_only_members_do_not_receive_review_queue(self):
        self.seed()
        with server.connect() as db:
            owner = db.execute("SELECT id FROM users WHERE email='owner@example.test'").fetchone()[0]
            other = db.execute("SELECT id FROM users WHERE email='other@example.test'").fetchone()[0]
            db.execute("INSERT INTO memberships(workspace_id,user_id,role) VALUES(?,?,'viewer')", (owner, other))
        result = self.data('/api/dashboard', client=self.other, headers={'X-Workspace-ID': owner})
        self.assertIsNone(result['pending_requests'])
        self.assertEqual(result['today']['plays'], 4)
        self.assertEqual(self.call('/api/dashboard', headers={'X-Workspace-ID': 'missing'})[0], 403)


if __name__ == '__main__':
    unittest.main()
