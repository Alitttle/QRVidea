import copy
import json
from urllib.request import build_opener

import server
import video_options
import test_albums
import test_custom_pages as designs
import test_viewers as audience_tests
from test_page_editor import PageEditorFlow


class VideoOptionsTest(PageEditorFlow):
    setUpClass=classmethod(test_albums.AlbumTest.setUpClass.__func__)
    tearDownClass=classmethod(test_albums.AlbumTest.tearDownClass.__func__)
    upload_video=test_albums.AlbumTest.upload_video
    change=test_albums.AlbumTest.change
    column=audience_tests.ViewerTest.column
    ready=audience_tests.ViewerTest.ready
    audience=audience_tests.ViewerTest.audience
    state=audience_tests.ViewerTest.state
    act=audience_tests.ViewerTest.act
    records=audience_tests.ViewerTest.records
    decision=audience_tests.ViewerTest.decision
    approve=audience_tests.ViewerTest.approve
    create_design=designs.CustomPageTest.create_design

    def options(self,page,video):return self.data(f'/api/pages/{page["id"]}/video-options?asset_id={video["id"]}')
    def save_options(self,page,video,**changes):
        value=self.options(page,video)
        body={key:value[key] for key in ('asset_id','source_version','expected_revision')}
        body['settings']=value['settings'] | changes
        return self.call(f'/api/pages/{page["id"]}/video-options','POST',body)
    def track_url(self,page,video,language='es-MX'):
        return f'/api/public/{page["slug"]}/subtitles/{video["id"]}?revision={page["current_revision_id"]}&lang={language}'

    def test_srt_vtt_canonicalization_plain_text_and_invalid_timing(self):
        raw='1\r\n00:00:00,000 --> 00:00:01,500\r\n<b>Hola México</b> & 世界\r\n'
        result=video_options.caption(raw)
        self.assertIn('00:00:00.000 --> 00:00:01.500',result)
        self.assertIn('Hola México &amp; 世界',result)
        self.assertNotIn('<b>',result)
        self.assertEqual(video_options.caption(result),result)
        for invalid in ('',{},'\ud800','WEBVTT\n\nSTYLE\n::cue{color:red}', '00:00:02.000 --> 00:00:01.000\nBad', '00:00:01.000 --> 00:00:02.000\nLater\n\n00:00:00.000 --> 00:00:01.000\nEarlier','x'*32769):
            with self.assertRaises(video_options.LibraryError):video_options.caption(invalid)

    def test_options_validation_concurrency_workspace_and_csrf(self):
        page,video=self.ready('public');value=self.options(page,video)
        path=f'/api/pages/{page["id"]}/video-options'
        body={key:value[key] for key in ('asset_id','source_version','expected_revision')};body['settings']=value['settings']
        self.assertEqual(self.call(path,'POST',body,client=self.other)[0],404)
        self.assertEqual(self.call(path,'POST',body,{'Origin':'https://foreign.test'})[0],403)
        self.assertEqual(self.save_options(page,video,autoplay=True)[0],400)
        self.assertEqual(self.save_options(page,video,loop=1)[0],400)
        self.assertEqual(self.save_options(page,video,default_caption='en')[0],400)
        self.assertEqual(self.save_options(page,video,captions={'fr':'bad'})[0],400)
        self.assertEqual(self.options(page,video)['expected_revision'],value['expected_revision'])
        self.assertEqual(self.save_options(page,video,loop=True)[0],200)
        self.assertEqual(self.call(path,'POST',body)[0],409)
        self.assertEqual(self.call(path,'POST',body | {'source_version':'stale','expected_revision':self.options(page,video)['expected_revision']})[0],409)
        image=self.upload();self.assertEqual(self.call(path+'?asset_id='+image['id'])[0],404)

    def test_draft_publish_caption_freeze_republish_and_rollback(self):
        page,video=self.ready('public');anonymous=build_opener()
        old_url=self.track_url(page,video)
        self.assertEqual(self.call(old_url,client=anonymous)[0],404)
        srt='1\n00:00:00,000 --> 00:00:02,000\nPrimera versión'
        self.assertEqual(self.save_options(page,video,captions={'es-MX':srt},default_caption='es-MX',loop=True,allow_speed=False)[0],200)
        self.assertNotIn(b'<track',self.call('/q/'+page['slug'],client=anonymous)[1])
        first=self.publish(page);url=self.track_url(first,video)
        code,source=self.call(url,client=anonymous);self.assertEqual(code,200);self.assertIn('Primera versión'.encode(),source)
        markup=self.call('/q/'+page['slug'],client=anonymous)[1]
        self.assertIn(b'<track',markup);self.assertIn(b'default>',markup);self.assertIn(b'nodownload noplaybackrate',markup);self.assertIn(b'loop=""',markup)
        self.assertEqual(self.save_options(page,video,captions={'es-MX':srt.replace('Primera','Segunda')})[0],200)
        self.assertEqual(self.call(url,client=anonymous)[1],source)
        second=self.publish(page);self.assertEqual(second['public_url'],first['public_url'])
        self.assertEqual(self.call(url,client=anonymous)[0],404)
        self.assertIn(b'Segunda',self.call(self.track_url(second,video),client=anonymous)[1])
        self.assertEqual(self.rollback(page,first['current_revision_id'])[0],200)
        current=next(row for row in self.data('/api/pages') if row['id']==page['id'])
        self.assertIn(b'Primera',self.call(self.track_url(current,video),client=anonymous)[1])

    def test_subtitles_follow_approval_revoke_pause_and_expiry(self):
        page,video=self.ready();self.assertEqual(self.save_options(page,video,captions={'en':'WEBVTT\n\n00:00.000 --> 00:02.000\nPrivate text'})[0],200)
        page=self.publish(page);url=self.track_url(page,video,'en');anonymous=build_opener()
        self.assertEqual(self.call(url,client=anonymous)[0],404)
        viewer=self.audience();self.approve(page,viewer)
        self.assertEqual(self.call(url,client=viewer)[0],200)
        self.assertEqual(self.decision(page,self.records(page)['items'][0],'revoke','Course ended')[0],200)
        self.assertEqual(self.call(url,client=viewer)[0],404)
        self.change(page,'pause');self.assertEqual(self.call(url)[0],404)
        self.change(page,'resume')
        with server.connect() as db:db.execute('UPDATE users SET expires_at=1 WHERE id=(SELECT owner_user_id FROM workspaces WHERE id=?)',(page['workspace_id'],))
        self.assertEqual(self.call(url)[0],404)

    def test_grapes_page_and_embedded_column_share_trusted_video_options(self):
        video=self.upload_video();doc=designs.CustomPageTest.doc(self,f'<video controls src="/api/assets/{video["id"]}/preview"></video>')
        status,raw=self.create_design(doc,True);self.assertEqual(status,201,raw);page=json.loads(raw)
        self.assertEqual(self.save_options(page,video,muted=True,autoplay=True,captions={'zh-CN':'WEBVTT\n\n00:00.000 --> 00:01.000\n你好'},default_caption='zh-CN')[0],200)
        page=self.publish(page)
        markup=self.call('/q/'+page['slug'])[1]
        self.assertIn(b'data-qrveo-video-options=',markup);self.assertIn(b'<track',markup);self.assertIn(b'/video-playback.js',markup)
        self.assertEqual(self.call(self.track_url(page,video,'zh-CN'))[0],200)
        image=self.upload()
        self.change(page,'cover',{'asset_id':video['id'],'cover_asset_id':image['id']})
        preview_path=f'/api/pages/{page["id"]}/video-preview'
        preview=self.data(preview_path,method='POST',body={'html':doc['locales']['es-MX']['html']+'<script>evil()</script>'})['html']
        self.assertNotIn('<script',preview);self.assertIn(f'/api/pages/{page["id"]}/subtitles/',preview)
        self.assertIn(f'/api/assets/{image["id"]}/preview',preview)
        interactive=self.data('/api/custom-page/preview',method='POST',body={'document':doc,'language':'zh-CN','page_id':page['id']})['html']
        self.assertIn('data-qrveo-video-options',interactive);self.assertIn(f'/api/pages/{page["id"]}/subtitles/',interactive)
        self.assertIn(f'/api/assets/{image["id"]}/preview',interactive)
        private_url=f'/api/pages/{page["id"]}/subtitles/{video["id"]}?version={video["current_version"]}&lang=zh-CN'
        self.assertEqual(self.call(private_url)[0],200)
        self.assertEqual(self.call(private_url,client=self.other)[0],404)
        self.assertEqual(self.call(preview_path,'POST',{'html':'<video></video>'},client=self.other)[0],404)
        self.assertEqual(self.call(private_url,client=build_opener())[0],401)
        page=self.publish(page)
        self.assertIn(f'/api/media/{image["id"]}?v={image["current_version"]}'.encode(),self.call('/q/'+page['slug'])[1])
        column=self.column();self.attach(column,video)
        self.assertEqual(self.save_options(column,video,loop=True)[0],200);self.publish(column)
        self.assertIn(b'data-qrveo-video-options=',self.call('/q/'+column['slug']+'?embed=1')[1])

    def test_replace_video_resets_draft_options_without_changing_old_publication(self):
        page,video=self.ready('public');self.assertEqual(self.save_options(page,video,loop=True)[0],200);first=self.publish(page)
        response=self.data('/api/assets/'+video['id']+'/replace',method='POST',body=self.video,headers={'Content-Type':'video/webm','X-File-Name':'Replacement.webm'})
        self.assertNotEqual(response['current_version'],video['current_version'])
        self.assertFalse(self.options(page,video)['settings']['loop'])
        self.assertTrue(first['published']['assets'][0]['video_options']['loop'])
        self.assertIn(b'loop=""',self.call('/q/'+page['slug'])[1])
