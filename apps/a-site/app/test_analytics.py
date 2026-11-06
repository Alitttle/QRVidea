import csv
import html
import io
import json
import re
import sqlite3
import time
import unittest
from datetime import date, timedelta
from contextlib import closing
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener
from unittest.mock import patch

import analytics
import albums
import server
import test_albums
import test_page_editor as editor


class AnalyticsTest(editor.PageEditorFlow):
    setUpClass = classmethod(test_albums.AlbumTest.setUpClass.__func__)
    tearDownClass = classmethod(test_albums.AlbumTest.tearDownClass.__func__)
    upload_video = test_albums.AlbumTest.upload_video
    change = test_albums.AlbumTest.change

    def ready(self, content_type='page', title='Demostración'):
        page = self.data('/api/pages', method='POST', body={'title': title, 'content_type': content_type})
        asset = self.upload_video(); self.attach(page, asset)
        return self.publish(page), asset

    def public_token(self, page):
        anon = build_opener(HTTPCookieProcessor(CookieJar()))
        code, raw = self.call('/q/' + page['slug'], client=anon)
        self.assertEqual(code, 200)
        token = re.search(rb'<meta name="qrveo-playback" content="([^"]+)"', raw)
        self.assertIsNotNone(token, raw[:200])
        return html.unescape(token[1].decode())

    def payload(self, page, asset, **changes):
        return {'token': self.public_token(page), 'asset_id': asset['id'], 'version_id': asset['current_version'],
                'seq': 1, 'started': True, 'watched_ms': 0, 'completed': False, 'error': False} | changes

    def submit(self, page, body, **kwargs):
        return self.call('/api/public/' + page['slug'] + '/playback', 'POST', body, **kwargs)

    def report(self, query='', **kwargs):
        return self.data('/api/analytics' + query, **kwargs)

    def test_all_public_content_types_track_but_members_and_private_previews_do_not(self):
        for kind in ('page', 'album', 'column'):
            page, asset = self.ready(kind)
            self.assertNotIn(b'qrveo-playback', self.call('/q/' + page['slug'])[1])
            self.assertNotIn(b'qrveo-playback', self.call('/api/assets/' + asset['id'] + '/preview')[1])
            self.assertEqual(self.submit(page, self.payload(page, asset))[0], 200)
        report = self.report()
        self.assertEqual(report['totals']['opens'], 3)
        self.assertEqual(report['totals']['plays'], 3)
        self.assertEqual({r['content_type'] for r in report['ranking']}, {'page', 'album', 'column'})
        self.assertEqual(self.call('/api/analytics', client=build_opener())[0], 401)

    def test_cumulative_retry_reordering_pause_resume_and_errors_count_once(self):
        page, asset = self.ready(); body = self.payload(page, asset)
        for _ in range(2): self.assertEqual(self.submit(page, body)[0], 200)
        with patch('analytics.time.time', return_value=time.time() + 30):
            newer = body | {'seq': 3, 'watched_ms': 1500, 'completed': True, 'error': True}
            self.assertEqual(self.submit(page, newer)[0], 200)
            self.assertEqual(self.submit(page, newer)[0], 200)
            self.assertEqual(self.submit(page, body | {'seq': 2, 'watched_ms': 500})[0], 200)
            self.assertEqual(self.submit(page, newer | {'seq': 4, 'watched_ms': 2000})[0], 200)
            self.assertEqual(self.submit(page, newer | {'seq': 5, 'watched_ms': 500})[0], 400)
        totals = self.report()['totals']
        self.assertEqual(totals, {'opens': 1, 'plays': 1, 'watched_ms': 2000, 'completions': 1, 'errors': 1})
        with server.connect() as db:
            row = db.execute('SELECT * FROM playback_reports').fetchone()
            self.assertEqual(row['revision_id'], page['current_revision_id'])
            self.assertEqual(row['version_id'], asset['current_version'])

    def test_validation_origin_signed_token_clock_and_video_membership(self):
        page, asset = self.ready(); body = self.payload(page, asset)
        foreign, other_asset = self.ready()
        for changes, status in [({'token': 'bad'}, 400), ({'token': body['token'] + 'x'}, 403),
                                ({'seq': True}, 400), ({'seq': -1}, 400), ({'seq': 10001}, 400),
                                ({'watched_ms': True}, 400), ({'watched_ms': -1}, 400), ({'watched_ms': 1000000}, 400),
                                ({'started': 1}, 400), ({'completed': True}, 400),
                                ({'asset_id': other_asset['id'], 'version_id': other_asset['current_version']}, 404),
                                ({'extra': 'PII'}, 400), ({'asset_id': {}}, 400)]:
            self.assertEqual(self.submit(page, body | changes)[0], status, changes)
        self.assertEqual(self.submit(foreign, body)[0], 404)
        self.assertEqual(self.submit(page, body, headers={'Origin': 'https://other.example'})[0], 403)
        self.assertEqual(self.call('/api/public/' + page['slug'] + '/playback', 'POST', b'x' * 8193)[0], 400)
        with patch('analytics.time.time', return_value=time.time() + analytics.TOKEN_SECONDS + 1):
            self.assertEqual(self.submit(page, body)[0], 409)
        self.assertEqual(self.report()['totals']['plays'], 0)

    def test_revision_pause_archive_trial_expiry_and_old_file_version(self):
        page, asset = self.ready('album'); body = self.payload(page, asset)
        self.assertEqual(self.submit(page, body)[0], 200)
        self.change(page, 'pause'); self.assertEqual(self.submit(page, body)[0], 404)
        self.change(page, 'resume')
        newer = self.publish(page)
        self.assertEqual(self.submit(page, body)[0], 409)
        fresh = self.payload(newer, asset)
        self.change(page, 'archive'); self.assertEqual(self.submit(page, fresh)[0], 404)
        self.change(page, 'restore-album'); self.change(page, 'resume')
        fresh = self.payload(newer, asset)
        with server.connect() as db:
            db.execute('UPDATE users SET expires_at=? WHERE id=?', (int(time.time()) - 1, self.data('/api/me')['id']))
        self.assertEqual(self.submit(page, fresh)[0], 404)

    def test_roles_workspace_scoping_and_page_filter(self):
        page, asset = self.ready(); self.assertEqual(self.submit(page, self.payload(page, asset))[0], 200)
        self.assertEqual(self.report(client=self.other)['totals']['plays'], 0)
        self.assertEqual(self.call('/api/analytics?page_id=' + page['id'], client=self.other)[0], 404)
        self.assertEqual(self.call('/api/analytics.csv?page_id=' + page['id'], client=self.other)[0], 404)
        identity = self.data('/api/me')
        for role in ('viewer', 'editor', 'admin'):
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, identity['workspace']['id'], identity['id']))
            self.assertEqual(self.report()['totals']['plays'], 1)
            self.assertEqual(self.call('/api/analytics.csv')[0], 200)
        for value in ('start=bad', 'end=2999-01-01', 'start=2020-01-01', 'offset=-1', 'sort=DROP', 'start=2026-10-25&end=2026-10-01'):
            self.assertEqual(self.call('/api/analytics?' + value)[0], 400)

    def test_filters_daily_totals_pagination_csv_and_legacy_counts(self):
        first, asset = self.ready(title='=1+1')
        today = analytics.utc_day(); yesterday = (date.fromisoformat(today) - timedelta(days=1)).isoformat()
        with server.connect() as db:
            db.execute('INSERT INTO page_opens VALUES(?,123)', (first['id'],))
            analytics.add(db, first['id'], day=yesterday, opens=3, plays=2, watched_ms=1234, completions=1)
        for index in range(23):
            page = self.page('Rank ' + str(index))
            with server.connect() as db: analytics.add(db, page['id'], opens=1, plays=index)
        report = self.report()
        self.assertEqual(len(report['ranking']), 20)
        self.assertEqual(report['ranking_count'], 24)
        last = self.report('?offset=' + str(report['next_offset']))
        self.assertEqual(len(last['ranking']), 4)
        self.assertFalse({r['id'] for r in last['ranking']} & {r['id'] for r in report['ranking']})
        for key in analytics.METRICS: self.assertEqual(report['totals'][key], sum(day[key] for day in report['daily']))
        filtered = self.report(f'?start={yesterday}&end={yesterday}&page_id=' + first['id'])
        self.assertEqual(filtered['totals']['opens'], 3)
        self.assertEqual(filtered['daily'][0]['watched_ms'], 1234)
        code, raw = self.call('/api/analytics.csv?page_id=' + first['id'])
        self.assertEqual(code, 200); self.assertTrue(raw.startswith(b'\xef\xbb\xbf'))
        rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 1); self.assertEqual(rows[0]['page_title'], "'=1+1")
        self.assertEqual(rows[0]['watched_seconds'], '1.234')
        self.assertEqual(next(row['opens'] for row in self.data('/api/pages') if row['id'] == first['id']), 123)

    def test_retention_restart_idempotency_and_per_visit_report_limit(self):
        page, asset = self.ready(); body = self.payload(page, asset)
        self.assertEqual(self.submit(page, body)[0], 200)
        with server.connect() as db:
            started = db.execute("SELECT value FROM analytics_meta WHERE key='started_at'").fetchone()['value']
            db.execute('UPDATE playback_reports SET updated_at=?', (int(time.time()) - 31 * 86400,))
            analytics.add(db, page['id'], day=(date.today() - timedelta(days=366)).isoformat(), opens=99)
            db.execute("DELETE FROM analytics_meta WHERE key='cleaned_day'")
        server.initialize(); server.initialize()
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM playback_reports').fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT value FROM analytics_meta WHERE key='started_at'").fetchone()[0], started)
            self.assertEqual(db.execute('SELECT SUM(opens) FROM analytics_daily').fetchone()[0], 1)
        fresh = self.payload(page, asset)
        self.assertEqual(self.submit(page, fresh)[0], 200)
        with server.connect() as db: db.execute("UPDATE security_limits SET failures=5000 WHERE key LIKE 'playback:%'")
        self.assertEqual(self.submit(page, fresh | {'seq': 2})[0], 429)

    def test_completion_stays_on_play_start_day_across_midnight(self):
        page, asset = self.ready()
        # A completed play belongs to its start cohort, so a date filter never exceeds 100%.
        midnight = int(time.time()) - int(time.time()) % 86400
        with patch('analytics.time.time', return_value=midnight - 5):
            body = self.payload(page, asset)
            self.assertEqual(self.submit(page, body)[0], 200)
        with patch('analytics.time.time', return_value=midnight + 5):
            self.assertEqual(self.submit(page, body | {'seq': 2, 'watched_ms': 1500, 'completed': True})[0], 200)
        with server.connect() as db:
            rows = db.execute('SELECT * FROM analytics_daily WHERE page_id=? ORDER BY day', (page['id'],)).fetchall()
            self.assertEqual((rows[0]['plays'], rows[0]['completions']), (1, 1))
            self.assertEqual((rows[1]['plays'], rows[1]['completions'], rows[1]['watched_ms']), (0, 0, 1500))

    def test_upgrade_backs_up_old_data_without_backfilling_plays(self):
        page, asset = self.ready()
        with server.connect() as db:
            db.execute('INSERT INTO page_opens VALUES(?,37)', (page['id'],))
            before = dict(db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone())
            db.execute('DROP TABLE playback_reports'); db.execute('DROP TABLE analytics_daily'); db.execute('DROP TABLE analytics_meta')
        media = (server.DATA / asset['current_version']).read_bytes()
        server.initialize(); server.initialize()
        with server.connect() as db:
            self.assertEqual(dict(db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone()), before)
            self.assertEqual(db.execute('SELECT count FROM page_opens WHERE page_id=?', (page['id'],)).fetchone()[0], 37)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM analytics_daily').fetchone()[0], 0)
        with closing(sqlite3.connect(server.DB.with_name(server.DB.name + '.before-analytics'))) as backup:
            self.assertEqual(backup.execute('SELECT count FROM page_opens').fetchone()[0], 37)
            self.assertIsNone(backup.execute("SELECT name FROM sqlite_master WHERE name='analytics_meta'").fetchone())
        report = self.report()
        self.assertEqual(report['totals'], dict.fromkeys(analytics.METRICS, 0))
        self.assertFalse(report['daily'][0]['available'])
        self.assertTrue(report['daily'][-1]['available'])
        self.assertEqual((server.DATA / asset['current_version']).read_bytes(), media)

    def test_album_intro_and_shared_group_video_count_by_version_not_placement(self):
        page, asset = self.ready('album')
        group = self.change(page, 'groups', {'title': 'Group'})['groups'][0]['id']
        self.change(page, 'add-to-groups', {'asset_id': asset['id'], 'group_ids': [group]})
        intro = self.upload_video('Intro.webm')
        self.change(page, 'album-settings', dict(albums.DEFAULT_SETTINGS, intro={'id': intro['id'], 'version_id': intro['current_version']}))
        page = self.publish(page)
        body = self.payload(page, asset)
        self.assertEqual(self.submit(page, body)[0], 200)
        self.assertEqual(self.submit(page, body | {'seq': 2})[0], 200)
        self.assertEqual(self.submit(page, body | {'asset_id': intro['id'], 'version_id': intro['current_version']})[0], 200)
        self.assertEqual(self.report()['totals']['plays'], 2)


if __name__ == '__main__': unittest.main()
