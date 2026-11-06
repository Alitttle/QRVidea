import hashlib
import unittest
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import server
import test_media_library as library


class FolderFlowTest(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register
    upload = library.LibraryFlowTest.upload
    page = library.LibraryFlowTest.page

    def make_folder(self, name='Campañas', parent=None, client=None):
        return self.data('/api/folders', method='POST', body={'name': name, 'parent_id': parent}, client=client)

    def batch(self, operation, assets, **body):
        return self.data('/api/assets/batch', method='POST', body={'operation': operation, 'asset_ids': [a['id'] for a in assets], **body})

    def test_folder_tree_duplicates_cycle_depth_move_and_isolation(self):
        root, other = self.make_folder(), self.make_folder('Catálogos')
        child = self.make_folder('Octubre', root['id'])
        self.make_folder('Octubre', other['id'])
        self.assertEqual(self.call('/api/folders', 'POST', {'name': 'campañas'})[0], 409)
        self.assertEqual(self.call('/api/folders', 'POST', {'name': 'bad/name'})[0], 400)
        self.assertEqual(self.call('/api/folders', 'POST', {'name': 'Cross tenant', 'parent_id': root['id']}, client=self.other)[0], 404)
        self.assertEqual(self.call('/api/folders/' + root['id'], 'PUT', {'name': root['name'], 'parent_id': child['id']})[0], 400)
        self.assertEqual(self.call('/api/folders/' + root['id'], 'PUT', {'name': 'Stolen'}, client=self.other)[0], 404)
        self.assertEqual(self.call('/api/folders/' + root['id'], 'DELETE', client=self.other)[0], 404)
        self.data('/api/folders/' + child['id'], method='PUT', body={'name': 'Noviembre', 'parent_id': other['id']})
        self.assertEqual(next(f['path'] for f in self.data('/api/folders') if f['id'] == child['id']), 'Catálogos / Noviembre')
        deepest = root
        for i in range(7):
            deepest = self.make_folder('Nivel ' + str(i), deepest['id'])
        self.assertEqual(self.call('/api/folders', 'POST', {'name': 'Too deep', 'parent_id': deepest['id']})[0], 400)
        self.assertEqual(self.call('/api/folders/' + root['id'], 'PUT', {'name': root['name'], 'parent_id': other['id']})[0], 400)
        self.assertEqual(self.data('/api/folders', client=self.other), [])
        owner = self.data('/api/me')['workspace']['id']
        with server.connect() as db:
            count = db.execute('SELECT COUNT(*) FROM folders WHERE workspace_id=?', (owner,)).fetchone()[0]
            db.executemany('INSERT INTO folders(id,workspace_id,name) VALUES(?,?,?)', [(f'capacity-{i}', owner, f'Capacity {i}') for i in range(250 - count)])
        self.assertEqual(self.call('/api/folders', 'POST', {'name': 'Over capacity'})[0], 409)

    def test_move_and_tags_do_not_change_published_versions_or_qr(self):
        root = self.make_folder()
        child = self.make_folder('Video', root['id'])
        first, second = self.upload(), self.upload('Oferta.png')
        page = self.page('Campaña México')
        self.data('/api/pages/' + page['id'] + '/attach', method='POST', body={'asset_ids': [first['id']]})
        self.data('/api/pages/' + page['id'] + '/publish', method='POST', body={})
        qr = self.call('/api/pages/' + page['id'] + '/qr.png')[1]
        published = self.call('/q/' + page['slug'])[1]
        self.batch('move', [first, second], folder_id=child['id'])
        self.batch('tag_add', [first, second], tags=['México', 'Oferta', 'oferta'])
        self.batch('tag_remove', [second], tags=['MÉXICO'])
        self.assertEqual(self.data('/api/assets/' + first['id'])['tags'], ['México', 'Oferta'])
        self.assertEqual(self.data('/api/assets/' + second['id'])['tags'], ['Oferta'])
        self.assertEqual(len(self.data('/api/assets?folder=' + root['id'])['items']), 0)
        self.assertEqual(len(self.data('/api/assets?folder=' + root['id'] + '&descendants=1')['items']), 2)
        self.assertEqual(len(self.data('/api/assets?folder=' + child['id'])['items']), 2)
        self.assertEqual(len(self.data('/api/assets?folder=unfiled')['items']), 0)
        self.assertEqual(self.call('/api/pages/' + page['id'] + '/qr.png')[1], qr)
        # Page-open counter changes, but published body and snapshot stay byte-identical.
        self.assertEqual(self.call('/q/' + page['slug'])[1], published)
        self.assertFalse(self.data('/api/pages')[0]['has_unpublished_changes'])
        self.assertEqual(self.data('/api/assets/' + first['id'])['current_version'], first['current_version'])

    def test_batch_is_atomic_for_foreign_files_references_and_tag_capacity(self):
        first, second = self.upload(), self.upload('Spare.png')
        foreign = self.upload('Private.png', client=self.other)
        folder = self.make_folder()
        body = {'operation': 'move', 'asset_ids': [first['id'], foreign['id']], 'folder_id': folder['id']}
        self.assertEqual(self.call('/api/assets/batch', 'POST', body)[0], 404)
        self.assertIsNone(self.data('/api/assets/' + first['id'])['folder_id'])
        self.data('/api/assets/' + second['id'], method='PUT', body={'name': second['name'], 'tags': [str(i) for i in range(10)]})
        body = {'operation': 'tag_add', 'asset_ids': [first['id'], second['id']], 'tags': ['Extra']}
        self.assertEqual(self.call('/api/assets/batch', 'POST', body)[0], 400)
        self.assertEqual(self.data('/api/assets/' + first['id'])['tags'], [])
        page = self.page('Keep linked file')
        self.data('/api/pages/' + page['id'] + '/attach', method='POST', body={'asset_ids': [second['id']]})
        body = {'operation': 'trash', 'asset_ids': [first['id'], second['id']]}
        self.assertEqual(self.call('/api/assets/batch', 'POST', body)[0], 409)
        self.assertIsNone(self.data('/api/assets/' + first['id'])['deleted_at'])
        self.assertEqual(self.call('/api/assets/batch', 'POST', {'operation': 'move', 'asset_ids': []})[0], 400)
        self.assertEqual(self.call('/api/assets/batch', 'POST', {'operation': 'move', 'asset_ids': [first['id']] * 101})[0], 400)
        self.assertEqual(self.call('/api/assets/batch', 'POST', {'operation': 'move', 'asset_ids': [first['id']]})[0], 400)

    def test_folder_delete_keeps_files_and_published_qr_and_unfiles_pending_upload(self):
        root = self.make_folder()
        child = self.make_folder('Child', root['id'])
        self.assertEqual(self.call('/api/folders/' + root['id'], 'DELETE')[0], 409)
        asset = self.upload()
        self.batch('move', [asset], folder_id=child['id'])
        page = self.page('Published file stays available')
        self.data('/api/pages/' + page['id'] + '/attach', method='POST', body={'asset_ids': [asset['id']]})
        self.data('/api/pages/' + page['id'] + '/publish', method='POST', body={})
        published = self.call('/q/' + page['slug'])[1]
        qr = self.call('/api/pages/' + page['id'] + '/qr.png')[1]
        raw = library.NEW_PNG
        session = self.data('/api/uploads', method='POST', body={'name': 'pending.png', 'mime': 'image/png', 'size': len(raw), 'sha256': hashlib.sha256(raw).hexdigest(), 'folder_id': child['id']})
        self.data('/api/folders/' + child['id'], method='DELETE')
        self.assertIsNone(self.data('/api/assets/' + asset['id'])['folder_id'])
        self.assertIsNone(self.data('/api/uploads/' + session['id'])['folder_id'])
        self.data('/api/uploads/' + session['id'], method='PUT', body=raw, headers={'Upload-Offset': '0'})
        result = self.data('/api/uploads/' + session['id'] + '/complete', method='POST', body={})
        self.assertIsNone(result['folder_id'])
        self.assertEqual(self.call(asset['preview_url'])[1], library.PNG)
        self.assertEqual(self.call('/q/' + page['slug'])[1], published)
        self.assertEqual(self.call('/api/pages/' + page['id'] + '/qr.png')[1], qr)
        self.data('/api/folders/' + root['id'], method='DELETE')

    def test_folder_target_survives_resumable_upload_and_replacement(self):
        folder = self.make_folder()
        raw = library.PNG
        body = {'name': 'upload.png', 'mime': 'image/png', 'size': len(raw), 'sha256': hashlib.sha256(raw).hexdigest(), 'folder_id': folder['id']}
        session = self.data('/api/uploads', method='POST', body=body)
        self.assertEqual(self.data('/api/uploads', method='POST', body=body)['id'], session['id'])
        self.assertEqual(self.data('/api/uploads')[0]['folder_id'], folder['id'])
        self.data('/api/uploads/' + session['id'], method='PUT', body=raw, headers={'Upload-Offset': '0'})
        asset = self.data('/api/uploads/' + session['id'] + '/complete', method='POST', body={})
        self.assertEqual(asset['folder_id'], folder['id'])
        replacement = self.upload(path='/api/assets/' + asset['id'] + '/replace', raw=library.NEW_PNG)
        self.assertEqual(replacement['folder_id'], folder['id'])
        body['folder_id'] = self.make_folder('Foreign', client=self.other)['id']
        self.assertEqual(self.call('/api/uploads', 'POST', body)[0], 404)
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'PUT', {'name': 'Cross', 'folder_id': body['folder_id']})[0], 404)

    def test_batch_restore_allows_multiple_guest_files_and_regular_recovery(self):
        first, second = self.upload(), self.upload('second.png')
        self.batch('trash', [first, second])
        self.assertEqual(len(self.data('/api/assets?trash=1')['items']), 2)
        self.batch('restore', [first, second])
        self.assertEqual(len(self.data('/api/assets')['items']), 2)
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        a = self.upload(client=guest)
        self.data('/api/assets/' + a['id'], method='DELETE', client=guest)
        b = self.upload(client=guest)
        self.data('/api/assets/' + b['id'], method='DELETE', client=guest)
        body = {'operation': 'restore', 'asset_ids': [a['id'], b['id']]}
        # Trial uploads no longer have a single-file restriction, including recovery from trash.
        self.assertEqual(self.call('/api/assets/batch', 'POST', body, client=guest)[0], 200)
        self.assertEqual(len(self.data('/api/assets?trash=1', client=guest)['items']), 0)
        self.assertEqual({asset['id'] for asset in self.data('/api/assets', client=guest)['items']}, {a['id'], b['id']})

    def test_editor_organizes_but_only_owner_or_admin_can_recycle_and_delete_folder(self):
        folder, asset = self.make_folder(), self.upload()
        invitation = self.data('/api/team/invitations', method='POST', body={'email': 'other@example.test', 'role': 'editor'})
        self.data('/api/workspaces/accept', method='POST', body={'token': invitation['token']}, client=self.other)
        self.make_folder('Editor folder', client=self.other)
        body = {'operation': 'move', 'asset_ids': [asset['id']], 'folder_id': folder['id']}
        self.data('/api/assets/batch', method='POST', body=body, client=self.other)
        body['operation'] = 'trash'
        self.assertEqual(self.call('/api/assets/batch', 'POST', body, client=self.other)[0], 403)
        self.assertEqual(self.call('/api/folders/' + folder['id'], 'DELETE', client=self.other)[0], 403)
        member_id = self.data('/api/me', client=self.other)['id']
        self.data('/api/team/members/' + member_id, method='PUT', body={'role': 'viewer'})
        body['operation'] = 'move'
        self.assertEqual(self.call('/api/assets/batch', 'POST', body, client=self.other)[0], 403)
        self.assertEqual(self.call('/api/folders', 'POST', {'name': 'No write'}, client=self.other)[0], 403)
        self.assertTrue(self.data('/api/folders', client=self.other))

    def test_legacy_folder_migration_keeps_metadata_versions_and_files(self):
        asset = self.upload()
        self.data('/api/assets/' + asset['id'], method='PUT', body={'name': 'Original.png', 'category': 'Legacy category', 'tags': ['Original']})
        with server.connect() as db:
            db.execute('ALTER TABLE assets DROP COLUMN folder_id')
            db.execute('ALTER TABLE uploads DROP COLUMN folder_id')
            db.execute('DROP TABLE folders')
        server.initialize()
        self.assertTrue(server.DB.with_name(server.DB.name + '.before-folders').exists())
        migrated = self.data('/api/assets/' + asset['id'])
        self.assertIsNone(migrated['folder_id'])
        self.assertEqual((migrated['name'], migrated['category'], migrated['tags']), ('Original.png', 'Legacy category', ['Original']))
        self.assertEqual(migrated['current_version'], asset['current_version'])
        self.assertEqual(self.call(asset['preview_url'])[1], library.PNG)


if __name__ == '__main__':
    unittest.main()
