import hashlib
import json
import unittest
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import media_processing
import albums
import server
import test_page_editor as editor
import test_media_processing as processing


class AlbumTest(editor.PageEditorFlow):
    setUpClass = classmethod(processing.RealProcessingTest.setUpClass.__func__)
    tearDownClass = classmethod(processing.RealProcessingTest.tearDownClass.__func__)

    def album(self, title='Capacitación'):
        return self.data('/api/pages', method='POST', body={'title': title, 'content_type': 'album'})

    def upload_video(self, name='Demo.webm', client=None):
        asset = self.data('/api/assets', method='POST', body=self.video, client=client,
                          headers={'Content-Type': 'video/webm', 'X-File-Name': name})
        self.assertTrue(media_processing.Worker(server.DATA, server.DB).run_once())
        return asset

    def change(self, page, action, body=None, **kwargs):
        return self.data(f"/api/pages/{page['id']}/{action}", method='POST', body=body or {}, **kwargs)

    def test_creation_type_and_guest_limits_do_not_change_pages(self):
        regular = self.page('Files'); album = self.album()
        self.assertEqual(regular['content_type'], 'page')
        self.assertEqual(album['content_type'], 'album')
        self.assertEqual(album['groups'], [])
        self.assertEqual(self.data('/api/pages', client=self.other), [])
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'Bad', 'content_type': 'unknown'})[0], 400)
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'Guest album', 'content_type': 'album'}, client=guest)[0], 403)
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'Trial page'}, client=guest)[0], 201)
        self.assertEqual(self.call(f"/api/pages/{regular['id']}/groups", 'POST', {'title': 'No'})[0], 400)

    def test_album_rejects_nonvideos_atomically_and_upload_target_is_checked_early(self):
        album = self.album(); video, image = self.upload_video(), self.upload()
        self.assertEqual(self.call(f"/api/pages/{album['id']}/attach", 'POST', {'asset_ids': [video['id'], image['id']]})[0], 400)
        self.assertEqual(self.data('/api/pages')[0]['assets'], [])
        count = len(self.data('/api/assets')['items'])
        self.assertEqual(self.call(f"/api/pages/{album['id']}/assets", 'POST', editor.library.PNG, {'Content-Type': 'image/png'})[0], 400)
        self.assertEqual(len(self.data('/api/assets')['items']), count)
        upload = {'name': 'Wrong.png', 'mime': 'image/png', 'size': len(editor.library.PNG), 'sha256': hashlib.sha256(editor.library.PNG).hexdigest(), 'page_id': album['id']}
        self.assertEqual(self.call('/api/uploads', 'POST', upload)[0], 400)
        self.assertEqual(self.data('/api/uploads'), [])
        self.attach(album, video); self.attach(album, video)
        self.assertEqual(len(self.data('/api/pages')[0]['assets']), 1)

    def test_groups_move_and_order_freeze_until_publish_and_keep_assets_on_removal(self):
        album = self.album(); videos = [self.upload_video(f'{i}.webm') for i in range(3)]
        self.attach(album, *videos)
        state = self.change(album, 'groups', {'title': 'Productos'})
        first_group = state['groups'][0]
        state = self.change(album, 'groups', {'title': 'Soporte'})
        second_group = state['groups'][1]
        for video in videos[:2]:
            self.change(album, 'move-video', {'asset_id': video['id'], 'group_id': first_group['id']})
        self.change(album, 'move-video', {'asset_id': videos[2]['id'], 'group_id': second_group['id']})
        first = self.publish(album)
        self.assertEqual([a['id'] for a in first['assets']], [v['id'] for v in videos])
        ids = [videos[1]['id'], videos[0]['id'], videos[2]['id']]
        state = self.change(album, 'order', {'asset_ids': ids})
        self.assertEqual([a['id'] for a in state['assets']], ids)
        self.assertEqual(state['published'], first['published'])
        self.assertEqual(self.call(f"/api/pages/{album['id']}/order", 'POST', {'asset_ids': ids[::-1]})[0], 409)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/group-order", 'POST', {'group_ids': [second_group['id']]})[0], 409)
        state = self.change(album, 'group-order', {'group_ids': [second_group['id'], first_group['id']]})
        self.assertEqual(state['assets'][0]['id'], videos[2]['id'])
        renamed = self.change(album, 'groups', {'group_id': first_group['id'], 'title': 'Catálogo'})
        self.assertTrue(renamed['has_unpublished_changes'])
        self.assertEqual(renamed['published'], first['published'])
        state = self.change(album, 'remove-group', {'group_id': first_group['id']})
        self.assertEqual(len(state['assets']), 3)
        self.assertEqual(len(self.data('/api/assets')['items']), 3)
        self.assertEqual([a['group_id'] for a in state['assets'][:2]], [None, None])
        self.assertIn(b'Productos', self.call('/q/' + album['slug'])[1])
        new = self.publish(album)
        self.assertNotIn(b'Productos', self.call('/q/' + album['slug'])[1])
        self.assertEqual(new['public_url'], first['public_url'])

    def test_group_ids_and_boundaries_are_owned_and_changes_are_atomic(self):
        album, other_album = self.album(), self.album('Other album')
        state = self.change(album, 'groups', {'title': 'Grupo'})
        group_id = state['groups'][0]['id']
        foreign_group = self.change(other_album, 'groups', {'title': 'Other'})['groups'][0]['id']
        video = self.upload_video(); self.attach(album, video)
        for action, body, code in [
            ('groups', {'title': 'grupo'}, 409), ('groups', {'title': '   '}, 400),
            ('groups', {'title': 'x' * 81}, 400), ('groups', {'title': 'No', 'group_id': foreign_group}, 404),
            ('remove-group', {'group_id': foreign_group}, 404), ('remove-group', {}, 400),
            ('move-video', {'asset_id': video['id'], 'group_id': foreign_group}, 404),
            ('move-video', {'asset_id': video['id']}, 400), ('move-video', {'asset_id': 'missing', 'group_id': group_id}, 404),
            ('group-order', {'group_ids': [group_id, group_id]}, 409)]:
            self.assertEqual(self.call(f"/api/pages/{album['id']}/{action}", 'POST', body)[0], code, action)
        self.assertIsNone(next(p for p in self.data('/api/pages') if p['id'] == album['id'])['assets'][0]['group_id'])
        with server.connect() as db:
            for i in range(99):
                db.execute('INSERT INTO album_groups VALUES(?,?,?,?)', (f'group-{i}', album['id'], f'Title {i}', i + 1))
        self.assertEqual(self.call(f"/api/pages/{album['id']}/groups", 'POST', {'title': 'Over limit'})[0], 409)

    def test_settings_and_historical_group_labels_survive_rollback(self):
        album = self.album('<Catalog>'); self.attach(album, self.upload_video())
        group = self.change(album, 'groups', {'title': '<img onerror=bad>'})['groups'][0]
        asset = self.data('/api/pages')[0]['assets'][0]
        self.change(album, 'move-video', {'asset_id': asset['id'], 'group_id': group['id']})
        first = self.publish(album)
        qr = self.call(f"/api/pages/{album['id']}/qr.svg")[1]
        display = {'theme': 'dark', 'alignment': 'center', 'show_title': False}
        for invalid in ({**display, 'theme': 'javascript:bad'}, {**display, 'show_title': 1}, {'theme': 'dark'}, {**display, 'extra': 'x'}):
            self.assertEqual(self.call(f"/api/pages/{album['id']}/album-settings", 'POST', invalid)[0], 400)
        self.change(album, 'album-settings', display)
        self.assertNotIn(b'album-dark', self.call('/q/' + album['slug'])[1])
        self.change(album, 'remove-group', {'group_id': group['id']})
        second = self.publish(album)
        self.assertIn(b'album-dark', self.call('/q/' + album['slug'])[1])
        self.assertEqual(self.rollback(album, first['current_revision_id'])[0], 200)
        state = self.data('/api/pages')[0]
        self.assertEqual(state['groups'], [])
        self.assertEqual(state['album_settings'], albums.DEFAULT_SETTINGS | display)
        self.assertEqual(state['published']['groups'], first['groups'])
        rendered = self.call('/q/' + album['slug'])[1]
        self.assertIn(b'&lt;img onerror=bad&gt;', rendered)
        self.assertNotIn(b'<img onerror=bad>', rendered)
        self.assertNotIn(b'album-dark', rendered)
        self.assertEqual(qr, self.call(f"/api/pages/{album['id']}/qr.svg")[1])
        self.assertNotEqual(first['current_revision_id'], second['current_revision_id'])

    def test_archive_revokes_access_preserves_references_and_restore_stays_paused(self):
        album = self.album(); video = self.upload_video(); self.attach(album, video)
        first = self.publish(album)
        media = f"/api/media/{video['id']}?v={video['current_version']}&variant=playback"
        self.assertEqual(self.call(media)[0], 200)
        archived = self.change(album, 'archive')
        self.assertTrue(archived['archived_at'])
        self.assertEqual(self.data('/api/pages'), [])
        self.assertEqual(self.data('/api/pages?include_archived=1')[0]['id'], album['id'])
        self.assertEqual(self.call('/q/' + album['slug'])[0], 410)
        self.assertEqual(self.call(media)[0], 404)
        self.assertEqual(self.call('/api/assets/' + video['id'], 'DELETE')[0], 409)
        for action in ('publish', 'resume', 'rollback', 'attach', 'groups', 'album-settings'):
            self.assertEqual(self.call(f"/api/pages/{album['id']}/{action}", 'POST', {})[0], 409)
        self.assertEqual(self.call('/api/pages/' + album['id'], 'PUT', {'title': 'No'})[0], 409)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/assets/{video['id']}", 'DELETE')[0], 409)
        restored = self.change(album, 'restore-album')
        self.assertIsNone(restored['archived_at'])
        self.assertEqual(restored['state'], 'paused')
        self.assertEqual(restored['public_url'], first['public_url'])
        self.assertEqual(self.call(media)[0], 404)
        self.assertEqual(len(self.history(album)['items']), 1)
        self.change(album, 'resume')
        self.assertEqual(self.call(media)[0], 200)

    def test_roles_and_workspaces_apply_to_all_album_mutations(self):
        album = self.album(); me = self.data('/api/me')
        self.assertEqual(self.call(f"/api/pages/{album['id']}/groups", 'POST', {'title': 'No'}, client=self.other)[0], 404)
        for role in ('viewer', 'editor', 'admin'):
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(self.call(f"/api/pages/{album['id']}/groups", 'POST', {'title': role})[0], 403 if role == 'viewer' else 200)
            self.assertEqual(self.call(f"/api/pages/{album['id']}/archive", 'POST', {})[0], 200 if role == 'admin' else 403)
            if role == 'admin':
                self.change(album, 'restore-album')

    def test_appearance_settings_validate_versions_colors_and_text_atomically(self):
        album = self.album(); image = self.upload(); foreign = self.upload(client=self.other)
        display = {'theme': 'transparent', 'alignment': 'right', 'show_title': False,
                   'accent_color': '#fFeE00', 'intro_button': '<img onerror=bad>',
                   'intro': {'id': image['id'], 'version_id': image['current_version']}}
        saved = self.change(album, 'album-settings', display)
        before = saved['album_settings']
        invalid = [({'accent_color': '#fff; color:red'}, 400), ({'accent_color': ['#ffffff']}, 400),
                   ({'intro_button': 'x' * 61}, 400), ({'intro_button': 'line\nbreak'}, 400),
                   ({'intro': 'https://example.test/file.png'}, 400),
                   ({'intro': {'id': image['id'], 'version_id': foreign['current_version']}}, 400),
                   ({'intro': {'id': foreign['id'], 'version_id': foreign['current_version']}}, 404),
                   ({'intro': {'id': image['id'], 'version_id': image['current_version'], 'kind': 'image'}}, 400)]
        for change, expected in invalid:
            status, raw = self.call(f"/api/pages/{album['id']}/album-settings", 'POST', display | change)
            self.assertEqual(status, expected, raw)
            self.assertEqual(self.data('/api/pages')[0]['album_settings'], before)
        pdf = self.data('/api/assets', method='POST', body=b'%PDF-1.7\nfixture', headers={'Content-Type': 'application/pdf'})
        self.assertEqual(self.call(f"/api/pages/{album['id']}/album-settings", 'POST', display | {'intro': {'id': pdf['id'], 'version_id': pdf['current_version']}})[0], 400)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/album-settings", 'POST', display, client=self.other)[0], 404)
        me = self.data('/api/me')
        with server.connect() as db:
            db.execute("UPDATE memberships SET role='viewer' WHERE workspace_id=? AND user_id=?", (me['workspace']['id'], me['id']))
        self.assertEqual(self.call(f"/api/pages/{album['id']}/album-settings", 'POST', display)[0], 403)

    def test_opening_image_freezes_versions_and_rollback_preserves_current_draft(self):
        album = self.album(); self.attach(album, self.upload_video()); image = self.upload(name='Opening.png')
        display = {'theme': 'transparent', 'alignment': 'center', 'show_title': True, 'accent_color': '#ffffff',
                   'intro_button': '<View videos>', 'intro': {'id': image['id'], 'version_id': image['current_version']}}
        self.change(album, 'album-settings', display)
        media = f"/api/media/{image['id']}?v={image['current_version']}"
        self.assertEqual(self.call(media)[0], 404)
        self.assertEqual(self.call('/api/assets/' + image['id'], 'DELETE')[0], 409)
        first = self.publish(album); qr = self.call(f"/api/pages/{album['id']}/qr.svg")[1]
        public = self.call('/q/' + album['slug'])[1]
        self.assertIn(b'album-transparent', public); self.assertIn(b'&lt;View videos&gt;', public)
        self.assertIn(b'--album-accent-ink:#000000', public); self.assertNotIn(b'<View videos>', public)
        self.assertIn(b'data-album-style="--album-accent:#ffffff;', public)
        self.assertNotIn(b' style="--album-accent', public)
        self.assertEqual(self.call(media)[1], editor.library.PNG)
        replacement = self.upload(raw=editor.library.NEW_PNG, path=f"/api/assets/{image['id']}/replace")
        # Changing unrelated settings must not silently bind a newly replaced file.
        unchanged = self.change(album, 'album-settings', {'theme': 'dark', 'alignment': 'left', 'show_title': True})
        self.assertEqual(unchanged['album_settings']['intro']['version_id'], image['current_version'])
        display['intro']['version_id'] = replacement['current_version']
        self.change(album, 'album-settings', display)
        self.assertEqual(self.call(media)[1], editor.library.PNG)
        self.assertEqual(self.call(f"/api/media/{image['id']}?v={replacement['current_version']}")[0], 404)
        self.publish(album)
        self.assertEqual(self.call(media)[0], 404)
        self.assertEqual(self.rollback(album, first['current_revision_id'])[0], 200)
        state = self.data('/api/pages')[0]
        self.assertEqual(state['album_settings']['intro']['version_id'], replacement['current_version'])
        self.assertEqual(self.call(media)[1], editor.library.PNG)
        self.assertEqual(qr, self.call(f"/api/pages/{album['id']}/qr.svg")[1])

    def test_intro_references_protect_assets_and_recycled_history_blocks_restore(self):
        album = self.album(); self.attach(album, self.upload_video()); image = self.upload()
        base = {'theme': 'light', 'alignment': 'left', 'show_title': True}
        self.change(album, 'album-settings', base | {'intro': {'id': image['id'], 'version_id': image['current_version']}})
        first = self.publish(album)
        refs = self.data('/api/assets/' + image['id'])['references']
        self.assertTrue(refs[0]['in_draft']); self.assertTrue(refs[0]['in_published'])
        self.change(album, 'album-settings', base | {'intro': None})
        self.assertEqual(self.call('/api/assets/' + image['id'], 'DELETE')[0], 409)
        self.publish(album); self.data('/api/assets/' + image['id'], method='DELETE')
        self.assertFalse(self.history(album)['items'][1]['available'])
        self.assertEqual(self.rollback(album, first['current_revision_id'])[0], 409)
        self.data('/api/assets/' + image['id'] + '/restore', method='POST', body={})
        self.assertEqual(self.rollback(album, first['current_revision_id'])[0], 200)
        self.assertEqual(self.call('/api/assets/' + image['id'], 'DELETE')[0], 409)

    def test_video_intro_requires_processing_and_obeys_publication_pause_and_archive(self):
        album = self.album(); self.attach(album, self.upload_video())
        video = self.data('/api/assets', method='POST', body=self.video, headers={'Content-Type': 'video/webm', 'X-File-Name': 'Intro.webm'})
        display = {'theme': 'dark', 'alignment': 'left', 'show_title': True, 'accent_color': '#000000',
                   'intro': {'id': video['id'], 'version_id': video['current_version']}}
        self.change(album, 'album-settings', display)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/publish", 'POST', {})[0], 409)
        self.assertEqual(self.history(album)['items'], [])
        self.assertTrue(media_processing.Worker(server.DATA, server.DB).run_once())
        self.publish(album)
        media = f"/api/media/{video['id']}?v={video['current_version']}&variant=playback"
        self.assertEqual(self.call(media)[0], 200)
        self.assertEqual(self.call(media.replace('playback', 'poster'))[0], 200)
        public = self.call('/q/' + album['slug'])[1]
        self.assertIn(b'--album-accent-ink:#ffffff', public); self.assertNotIn(b'autoplay', public)
        self.assertIn(b'data-i18n="albumStartWatching"', public)
        self.change(album, 'pause'); self.assertEqual(self.call(media)[0], 404)
        self.change(album, 'archive'); self.assertEqual(self.call(media)[0], 404)
        self.change(album, 'restore-album'); self.assertEqual(self.call(media)[0], 404)
        self.change(album, 'resume'); self.assertEqual(self.call(media)[0], 200)

    def test_legacy_three_field_appearance_does_not_gain_false_unpublished_changes(self):
        album = self.album(); self.attach(album, self.upload_video()); first = self.publish(album)
        original = dict(first['published']); original['album_settings'] = {'theme': 'light', 'alignment': 'left', 'show_title': True}
        raw = json.dumps(original)
        with server.connect() as db:
            db.execute('UPDATE pages SET album_settings_json=?,published_json=? WHERE id=?', (json.dumps(original['album_settings']), raw, album['id']))
        current = self.data('/api/pages')[0]
        self.assertFalse(current['has_unpublished_changes'])
        self.assertIsNone(current['album_settings']['intro'])
        self.assertEqual(current['published'], original)
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT published_json FROM pages WHERE id=?', (album['id'],)).fetchone()[0], raw)

    def test_multigroup_reuse_is_idempotent_atomic_and_does_not_copy_files(self):
        album, other = self.album(), self.album('Other')
        video = self.upload_video(); self.attach(album, video)
        g1 = self.change(album, 'groups', {'title': 'Products'})['groups'][0]['id']
        g2 = self.change(album, 'groups', {'title': 'Training'})['groups'][1]['id']
        foreign = self.change(other, 'groups', {'title': 'Foreign'})['groups'][0]['id']
        original = (server.DATA / video['current_version']).read_bytes()
        first = self.publish(album)
        url = f"/api/pages/{album['id']}/add-to-groups"
        self.assertEqual(self.call(url, 'POST', {'asset_id': video['id'], 'group_ids': [g1, foreign]})[0], 404)
        self.assertEqual(len(next(p for p in self.data('/api/pages') if p['id'] == album['id'])['assets']), 1)
        for invalid in ([], 'wrong', [g1] * 102, [{}]):
            self.assertIn(self.call(url, 'POST', {'asset_id': video['id'], 'group_ids': invalid})[0], (400, 404))
        body = {'asset_id': video['id'], 'group_ids': [None, g1, g2, g1]}
        state = self.data(url, method='POST', body=body)
        self.assertEqual([a['group_id'] for a in state['assets']], [None, g1, g2])
        self.assertEqual(len({a['entry_id'] for a in state['assets']}), 3)
        self.assertEqual(self.data(url, method='POST', body=body)['assets'], state['assets'])
        self.assertEqual(state['published'], first['published'])
        self.assertTrue(state['has_unpublished_changes'])
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM page_assets WHERE page_id=?', (album['id'],)).fetchone()[0], 1)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM asset_versions WHERE asset_id=?', (video['id'],)).fetchone()[0], 1)
        self.assertEqual((server.DATA / video['current_version']).read_bytes(), original)

    def test_independent_entry_order_move_conflicts_and_remove_keep_public_version(self):
        album = self.album(); v1, v2 = self.upload_video('One.webm'), self.upload_video('Two.webm')
        self.attach(album, v1, v2)
        group = self.change(album, 'groups', {'title': 'Support'})['groups'][0]['id']
        self.change(album, 'add-to-groups', {'asset_id': v1['id'], 'group_ids': [group]})
        state = self.change(album, 'add-to-groups', {'asset_id': v2['id'], 'group_ids': [group]})
        first = self.publish(album); qr = self.call(f"/api/pages/{album['id']}/qr.svg")[1]
        ids = [row['entry_id'] for row in state['assets']]
        state = self.change(album, 'order', {'entry_ids': ids[:2] + ids[2:][::-1]})
        self.assertEqual([row['id'] for row in state['assets']], [v1['id'], v2['id'], v2['id'], v1['id']])
        self.assertEqual(self.call(f"/api/pages/{album['id']}/order", 'POST', {'asset_ids': [v1['id'], v2['id']]})[0], 409)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/order", 'POST', {'entry_ids': ids[::-1]})[0], 409)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/move-video", 'POST', {'asset_id': v1['id'], 'group_id': group})[0], 409)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/move-video", 'POST', {'entry_id': ids[0], 'group_id': group})[0], 409)
        state = self.change(album, 'remove-entry', {'entry_id': ids[0]})
        self.assertEqual(len(state['assets']), 3)
        self.assertEqual(state['published'], first['published'])
        self.assertEqual(self.call('/q/' + album['slug'])[1].count(b'<video '), 4)
        self.assertEqual(self.call('/api/assets/' + v1['id'], 'DELETE')[0], 409)
        state = self.change(album, 'move-video', {'entry_id': ids[2], 'group_id': None})
        self.assertEqual([a['id'] for a in state['assets'] if a['group_id'] is None], [v2['id'], v1['id']])
        second = self.publish(album)
        self.assertEqual(self.call('/q/' + album['slug'])[1].count(b'<video '), 3)
        self.assertEqual(self.rollback(album, first['current_revision_id'])[0], 200)
        self.assertEqual(self.call('/q/' + album['slug'])[1].count(b'<video '), 4)
        self.assertEqual(len(self.data('/api/pages')[0]['assets']), 3)
        self.assertEqual(second['public_url'], first['public_url'])
        self.assertEqual(self.call(f"/api/pages/{album['id']}/qr.svg")[1], qr)

    def test_delete_group_preserves_other_placements_and_only_orphans_become_ungrouped(self):
        album = self.album(); v1, v2 = self.upload_video(), self.upload_video('Second.webm')
        self.attach(album, v1, v2)
        g1 = self.change(album, 'groups', {'title': 'One'})['groups'][0]['id']
        g2 = self.change(album, 'groups', {'title': 'Two'})['groups'][1]['id']
        for video in (v1, v2):
            self.change(album, 'move-video', {'asset_id': video['id'], 'group_id': g1})
        state = self.change(album, 'add-to-groups', {'asset_id': v1['id'], 'group_ids': [g2]})
        retained = next(a['entry_id'] for a in state['assets'] if a['group_id'] == g2)
        state = self.change(album, 'remove-group', {'group_id': g1})
        self.assertEqual([(a['id'], a['group_id']) for a in state['assets']], [(v2['id'], None), (v1['id'], g2)])
        self.assertEqual(state['assets'][1]['entry_id'], retained)
        self.change(album, 'remove-entry', {'entry_id': retained})
        self.assertEqual(self.call('/api/assets/' + v1['id'], 'DELETE')[0], 200)
        with server.connect() as db:
            self.assertFalse(db.execute('SELECT 1 FROM page_assets WHERE page_id=? AND asset_id=?', (album['id'], v1['id'])).fetchone())
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())

    def test_entry_scope_roles_archive_and_shared_cover_are_enforced(self):
        album, other_album = self.album(), self.album('Elsewhere')
        video = self.upload_video(); image = self.upload(); self.attach(album, video); self.attach(other_album, video)
        group = self.change(album, 'groups', {'title': 'Products'})['groups'][0]['id']
        state = self.change(album, 'add-to-groups', {'asset_id': video['id'], 'group_ids': [group]})
        entry = state['assets'][0]['entry_id']
        state = self.change(album, 'cover', {'asset_id': video['id'], 'cover_asset_id': image['id']})
        self.assertEqual([a['cover_asset_id'] for a in state['assets']], [image['id']] * 2)
        for action, body in [('remove-entry', {'entry_id': entry}), ('move-video', {'entry_id': entry, 'group_id': None}), ('order', {'entry_ids': [entry]})]:
            self.assertIn(self.call(f"/api/pages/{other_album['id']}/{action}", 'POST', body)[0], (404, 409))
            self.assertEqual(self.call(f"/api/pages/{album['id']}/{action}", 'POST', body, client=self.other)[0], 404)
        me = self.data('/api/me')
        with server.connect() as db:
            db.execute("UPDATE memberships SET role='viewer' WHERE workspace_id=? AND user_id=?", (me['workspace']['id'], me['id']))
        for action, body in [('add-to-groups', {'asset_id': video['id'], 'group_ids': [group]}), ('remove-entry', {'entry_id': entry})]:
            self.assertEqual(self.call(f"/api/pages/{album['id']}/{action}", 'POST', body)[0], 403)
        with server.connect() as db:
            db.execute("UPDATE memberships SET role='owner' WHERE workspace_id=? AND user_id=?", (me['workspace']['id'], me['id']))
        self.change(album, 'archive')
        for action in ('add-to-groups', 'remove-entry'):
            self.assertEqual(self.call(f"/api/pages/{album['id']}/{action}", 'POST', {})[0], 409)

    def test_placement_limit_rejects_new_references_but_allows_idempotent_retry(self):
        album = self.album()
        videos = [self.data('/api/assets', method='POST', body=self.video,
                            headers={'Content-Type': 'video/webm', 'X-File-Name': f'{i}.webm'}) for i in range(11)]
        self.attach(album, *videos[:10])
        with server.connect() as db:
            db.execute('DELETE FROM album_entries WHERE page_id=?', (album['id'],))
            for group in range(100):
                db.execute('INSERT INTO album_groups VALUES(?,?,?,?)', (f'g{group}', album['id'], f'Group {group}', group))
                for index, video in enumerate(videos[:10]):
                    db.execute('INSERT INTO album_entries VALUES(?,?,?,?,?)', (f'e{group}-{index}', album['id'], video['id'], f'g{group}', index))
        body = {'asset_id': videos[0]['id'], 'group_ids': [None]}
        self.assertEqual(self.call(f"/api/pages/{album['id']}/add-to-groups", 'POST', body)[0], 409)
        self.assertEqual(self.call(f"/api/pages/{album['id']}/attach", 'POST', {'asset_ids': [videos[10]['id']]})[0], 409)
        self.change(album, 'add-to-groups', {'asset_id': videos[0]['id'], 'group_ids': ['g0']})
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM album_entries WHERE page_id=?', (album['id'],)).fetchone()[0], 1000)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM page_assets WHERE page_id=?', (album['id'],)).fetchone()[0], 10)

    def test_old_album_placements_migrate_once_without_changing_public_snapshot(self):
        album = self.album(); v1, v2 = self.upload_video(), self.upload_video('Two.webm'); self.attach(album, v1, v2)
        group = self.change(album, 'groups', {'title': 'Existing'})['groups'][0]['id']
        self.change(album, 'move-video', {'asset_id': v1['id'], 'group_id': group})
        original = self.publish(album)
        with server.connect() as db:
            # Reconstruct the preceding single-placement schema, including its order/group fields.
            db.execute('UPDATE page_assets SET group_id=(SELECT group_id FROM album_entries e WHERE e.page_id=page_assets.page_id AND e.asset_id=page_assets.asset_id),position=(SELECT position FROM album_entries e WHERE e.page_id=page_assets.page_id AND e.asset_id=page_assets.asset_id) WHERE page_id=?', (album['id'],))
            raw = db.execute('SELECT published_json FROM pages WHERE id=?', (album['id'],)).fetchone()[0]
            db.execute('DROP TABLE album_entries')
        server.initialize()
        first = self.data('/api/pages')[0]
        server.initialize()
        second = self.data('/api/pages')[0]
        self.assertEqual(first['assets'], second['assets'])
        self.assertEqual(second['published'], original['published'])
        self.assertFalse(second['has_unpublished_changes'])
        self.assertTrue(server.DB.with_name(server.DB.name + '.before-album-entries').exists())
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT published_json FROM pages WHERE id=?', (album['id'],)).fetchone()[0], raw)
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())

    def test_old_pages_upgrade_without_rewriting_snapshots_or_file_bytes(self):
        page = self.page('Existing page'); image = self.upload(); self.attach(page, image); original = self.publish(page)
        before = (server.DATA / image['current_version']).read_bytes()
        with server.connect() as db:
            db.execute('DROP TABLE album_entries')
            db.execute('ALTER TABLE page_assets DROP COLUMN group_id')
            db.execute('DROP TABLE album_groups')
            for column in ('content_type', 'album_settings_json', 'archived_at'):
                db.execute('ALTER TABLE pages DROP COLUMN ' + column)
        server.initialize(); server.initialize()
        upgraded = self.data('/api/pages')[0]
        self.assertEqual(upgraded['content_type'], 'page')
        self.assertEqual(upgraded['published'], original['published'])
        self.assertEqual(upgraded['public_url'], original['public_url'])
        self.assertFalse(upgraded['has_unpublished_changes'])
        self.assertEqual((server.DATA / image['current_version']).read_bytes(), before)
        self.assertTrue(server.DB.with_name(server.DB.name + '.before-albums').exists())
        with server.connect() as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())
