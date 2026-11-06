"""Column bindings must not widen the public media scope of an aggregate page."""
import json
from urllib.request import build_opener

import test_albums
import test_custom_pages as designs
import test_viewers as audience_tests
import server
from test_page_editor import PageEditorFlow


class ColumnEmbedTest(PageEditorFlow):
    setUpClass=classmethod(test_albums.AlbumTest.setUpClass.__func__)
    tearDownClass=classmethod(test_albums.AlbumTest.tearDownClass.__func__)
    upload_video=test_albums.AlbumTest.upload_video
    change=test_albums.AlbumTest.change
    create_design=designs.CustomPageTest.create_design
    column=audience_tests.ViewerTest.column
    ready=audience_tests.ViewerTest.ready
    audience=audience_tests.ViewerTest.audience
    state=audience_tests.ViewerTest.state
    act=audience_tests.ViewerTest.act
    records=audience_tests.ViewerTest.records
    decision=audience_tests.ViewerTest.decision
    approve=audience_tests.ViewerTest.approve

    def doc(self, column):
        attrs={'data-qrveo-column':column['id'],'data-qrveo-collection':'column','class':'qrveo-collection'}
        markup=f'<section data-qrveo-column="{column["id"]}" data-qrveo-collection="column"><p>Forged source</p></section>'
        component={'tagName':'section','attributes':attrs,'components':'Forged project'}
        return {'schema':2,'locales':{'es-MX':{'html':markup,'css':'','project':{'pages':[{'frames':[{'component':{'type':'wrapper','components':[component]}}]}]}}}}

    def design(self, column):
        status,raw=self.create_design(self.doc(column),True)
        self.assertEqual(status,201,raw)
        return json.loads(raw)

    def test_binding_uses_trusted_metadata_and_does_not_publish_channel_assets(self):
        column,video=self.ready('public'); design=self.design(column)
        self.assertEqual(design['assets'],[])
        self.assertEqual(design['builder']['asset_ids'],[])
        serialized=json.dumps(design['builder'])
        self.assertNotIn('Forged',serialized)
        self.assertNotIn(video['id'],serialized)
        self.assertIn('qrveo-column-embed',serialized)
        code,markup=self.call('/q/'+design['slug'],client=build_opener())
        self.assertEqual(code,200);self.assertIn(column['slug'].encode(),markup)
        self.assertNotIn(b'/api/media/',markup)
        self.assertNotIn(b'<iframe',markup)  # The bundled runtime creates only local /q frames.

    def test_foreign_draft_wrong_type_and_paused_bindings_are_rejected(self):
        column=self.column()
        self.assertEqual(self.create_design(self.doc(column))[0],404)
        self.assertEqual(self.create_design(self.doc(self.page('Ordinary')))[0],404)
        column,_=self.ready('public')
        self.assertEqual(self.create_design(self.doc(column),client=self.other)[0],404)
        self.change(column,'pause')
        self.assertEqual(self.create_design(self.doc(column))[0],404)

    def test_embed_uses_column_media_context_and_keeps_full_page_unchanged(self):
        column,video=self.ready('public')
        design=self.design(column)
        second=self.upload_video('Second.webm'); self.attach(column,second); column=self.publish(column)
        anonymous=build_opener()
        normal=self.call('/q/'+column['slug'],client=anonymous)[1]
        code,markup=self.call('/q/'+column['slug']+'?embed=1&lang=en',client=anonymous)
        self.assertEqual(code,200)
        self.assertEqual(markup.count(b'data-column-episode'),2)
        self.assertIn(b'column-video-next',markup);self.assertIn(b'column-list-next',markup)
        self.assertIn(b'&amp;page='+column['slug'].encode(),markup)
        self.assertIn(b'preload="none"',markup)
        self.assertIn(b'<details class="column-account">',markup)
        self.assertEqual(next(page for page in self.data('/api/pages') if page['id']==design['id'])['assets'],[])
        with anonymous.open(self.base+'/q/'+column['slug']+'?embed=1') as response:
            self.assertIn("frame-ancestors 'self'",response.headers['Content-Security-Policy'])
        with anonymous.open(self.base+'/q/'+column['slug']) as response:
            self.assertIn("frame-ancestors 'none'",response.headers['Content-Security-Policy'])
        self.assertNotIn(b'column-inline-player',normal)
        self.assertIn(b'column-contact.js',normal)

    def test_approval_revoke_pause_and_expiry_never_expose_media_through_aggregate(self):
        column,video=self.ready();design=self.design(column);anonymous=build_opener()
        endpoint='/q/'+column['slug']+'?embed=1'
        self.assertEqual(self.call('/q/'+design['slug'],client=anonymous)[0],200)
        code,markup=self.call(endpoint,client=anonymous)
        self.assertEqual(code,403);self.assertIn(b'viewer-access',markup)
        self.assertIn(b'/column-embed.js',markup);self.assertNotIn(b'/api/media/',markup)
        viewer=self.audience();self.approve(column,viewer)
        self.assertEqual(self.call(endpoint,client=viewer)[0],200)
        media=f'/api/media/{video["id"]}?v={video["current_version"]}&variant=playback&page={column["slug"]}'
        self.assertEqual(self.call(media,client=viewer,headers={'Range':'bytes=0-7'})[0],206)
        self.assertEqual(self.call(media.replace(column['slug'],design['slug']),client=viewer)[0],404)
        self.assertEqual(self.decision(column,self.records(column)['items'][0],'revoke','Training ended')[0],200)
        self.assertEqual(self.call(endpoint,client=viewer)[0],403)
        self.assertEqual(self.call(media,client=viewer)[0],404)
        self.change(column,'pause')
        self.assertEqual(self.call(endpoint,client=anonymous)[0],410)
        self.assertEqual(self.call('/q/'+design['slug'],client=anonymous)[0],200)
        self.change(column,'resume')
        with server.connect() as db:
            db.execute('UPDATE users SET expires_at=1 WHERE id=(SELECT owner_user_id FROM workspaces WHERE id=?)',(column['workspace_id'],))
        self.assertEqual(self.call(endpoint,client=anonymous)[0],410)
        self.assertEqual(self.call(media,client=viewer)[0],404)

    def test_legacy_column_links_and_iframe_sanitization_still_work(self):
        column,_=self.ready('public')
        doc=designs.CustomPageTest.doc(self,f'<section data-qrveo-collection="column"><a data-qrveo-page="{column["id"]}" href="/q/{column["slug"]}">Legacy</a></section><iframe src="/q/{column["slug"]}?embed=1"></iframe>')
        status,raw=self.create_design(doc,True)
        self.assertEqual(status,201,raw)
        clean=json.loads(raw)['builder']['locales']['es-MX']['html']
        self.assertIn('Legacy',clean);self.assertNotIn('<iframe',clean)
