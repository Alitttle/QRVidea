"""HTTP acceptance checks for workspace audience privacy, management and access."""
import csv
import io
import json
import html
import re
from urllib.request import build_opener

import server
import test_page_editor as editor
import test_viewers
import test_teams
import test_form_templates


class AudienceTest(editor.PageEditorFlow):
    setUpClass=classmethod(test_viewers.ViewerTest.setUpClass.__func__)
    tearDownClass=classmethod(test_viewers.ViewerTest.tearDownClass.__func__)
    upload_video=test_viewers.ViewerTest.upload_video
    change=test_viewers.ViewerTest.change
    column=test_viewers.ViewerTest.column
    ready=test_viewers.ViewerTest.ready
    audience=test_viewers.ViewerTest.audience
    act=test_viewers.ViewerTest.act
    state=test_viewers.ViewerTest.state
    records=test_viewers.ViewerTest.records
    decision=test_viewers.ViewerTest.decision
    approve=test_viewers.ViewerTest.approve
    invite=test_teams.TeamFlowTest.invite
    accept=test_teams.TeamFlowTest.accept
    materials=test_form_templates.FormTest.materials
    item=test_form_templates.FormTest.item

    def member(self): return self.data('/api/audience')['items'][0]

    def update(self,row,action='tags',body=None,**kwargs):
        return self.call('/api/audience/'+row['viewer_id']+'/'+action,'POST',{'version':row['version'],**(body or {'tags':['Ventas','客户']})},**kwargs)

    def enrollment(self):
        page,_=self.ready();client=self.audience();self.act(page,client)
        return page,client,self.member()

    def test_enrollment_requires_application_and_is_workspace_scoped(self):
        page,_=self.ready('registered');client=self.audience()
        self.assertEqual(self.call('/q/'+page['slug'],client=client)[0],200)
        self.act(page,client,'subscription',{'subscribed':True})
        self.assertEqual(self.data('/api/audience')['total'],0)
        self.change(page,'viewer-settings',{'mode':'approval'});self.publish(page)
        self.act(page,client);self.act(page,client)
        row=self.member();self.assertEqual(self.data('/api/audience')['total'],1)
        self.assertEqual(row['requests_count'],1);self.assertEqual(row['pending_count'],1)
        self.assertEqual(self.call('/api/audience/'+row['viewer_id'],client=self.other)[0],404)
        self.assertEqual(self.data('/api/audience',client=self.other)['total'],0)
        for path in ('/api/audience','/api/audience.csv','/api/audience/'+row['viewer_id']+'/events'):
            self.assertEqual(self.call(path,client=client)[0],401)
        self.assertNotIn('password',json.dumps(row));self.assertNotIn('token',json.dumps(row))

    def test_tags_validation_conflict_and_atomic_audit(self):
        _,_,row=self.enrollment()
        for tags in (['x']*2,['Sales','sales'],[' '],['x'*41],[1],['a\n'],['x'+str(i) for i in range(11)]):
            self.assertEqual(self.update(row,body={'tags':tags})[0],400)
        self.assertEqual(self.update(row)[0],200);updated=self.member()
        self.assertEqual(updated['tags'],['Ventas','客户']);self.assertEqual(updated['version'],2)
        self.assertEqual(self.update(row)[0],409)
        self.assertEqual(self.update(updated)[0],200)
        events=self.data('/api/audience/'+row['viewer_id']+'/events')['items']
        self.assertEqual(len(events),1);self.assertEqual(events[0]['details'],{'before':[],'after':['Ventas','客户']})
        self.assertEqual(events[0]['actor'],'owner@example.test')
        self.assertEqual(self.call('/api/audience/'+row['viewer_id']+'/tags','POST',{'version':True,'tags':[]})[0],400)
        self.assertEqual(self.data('/api/audience?tag=%E5%AE%A2%E6%88%B7')['total'],1)
        self.assertEqual(self.data('/api/audience?search=not-here')['total'],0)

    def test_block_protects_media_resources_registered_mode_and_preserves_grants(self):
        page,video=self.ready();file=self.upload();self.materials(page,[self.item(file)]);page=self.publish(page)
        client=self.audience();self.approve(page,client);row=self.member()
        registered=self.column();self.attach(registered,video);self.change(registered,'viewer-settings',{'mode':'registered'});registered=self.publish(registered)
        public=self.column();self.attach(public,video);public=self.publish(public)
        original=f"/api/media/{video['id']}?v={video['current_version']}&page={page['slug']}"
        resource=f"/api/media/{file['id']}?v={file['current_version']}&page={page['slug']}&download=1"
        self.assertEqual(self.call(resource,client=client)[0],200)
        for url in (original,original+'&variant=playback',original+'&variant=poster'):
            self.assertEqual(self.call(url,client=client,headers={'Range':'bytes=0-19'})[0],206)
        markup=self.call('/q/'+page['slug'],client=client)[1]
        token=html.unescape(re.search(rb'<meta name="qrveo-playback" content="([^"]+)"',markup)[1].decode())
        report={'token':token,'asset_id':video['id'],'version_id':video['current_version'],'seq':1,'started':True,'watched_ms':0,'completed':False,'error':False}
        self.assertEqual(self.call('/api/public/'+page['slug']+'/playback','POST',report,client=client)[0],200)
        self.assertEqual(self.update(row,'access',{'blocked':True,'reason':'Internal risk note'})[0],200)
        for url in (original,original+'&variant=playback',original+'&variant=poster',resource):
            self.assertEqual(self.call(url,client=client,headers={'Range':'bytes=0-19'})[0],404)
        self.assertEqual(self.call('/api/public/'+page['slug']+'/playback','POST',report,client=client)[0],403)
        self.assertEqual(self.call('/q/'+registered['slug'],client=client)[0],403)
        self.assertEqual(self.call('/q/'+page['slug'],client=client)[0],403)
        self.assertEqual(self.call('/q/'+page['slug'])[0],200)  # Own team preview.
        self.assertEqual(self.call('/q/'+public['slug'],client=client)[0],200)
        self.assertEqual(self.call('/q/'+public['slug'],client=build_opener())[0],200)
        state=self.state(page,client);self.assertTrue(state['blocked']);self.assertFalse(state['allowed'])
        self.assertNotIn('Internal risk note',json.dumps(state));self.assertEqual(state['request']['state'],'approved')
        self.assertEqual(self.act(page,client)[0],403)
        self.assertEqual(self.update(self.member(),'access',{'blocked':False,'reason':'Reviewed'})[0],200)
        self.assertTrue(self.state(page,client)['allowed']);self.assertEqual(self.call(resource,client=client)[0],200)

    def test_block_does_not_prevent_withdraw_or_unsubscribe_and_prevents_approval(self):
        page,client,row=self.enrollment();pending=self.records(page)['items'][0]
        for body in ({'blocked':True,'reason':''},{'blocked':1,'reason':'x'},{'blocked':True,'reason':'x'*501}):
            self.assertEqual(self.update(row,'access',body)[0],400)
        self.update(row,'access',{'blocked':True,'reason':'Check'})
        self.assertEqual(self.decision(page,pending)[0],409)
        self.assertEqual(self.act(page,client,'withdraw',{})[0],200)
        self.assertEqual(self.act(page,client,'subscription',{'subscribed':False})[0],200)
        self.assertEqual(self.data('/api/audience?access=blocked')['total'],1)
        self.assertEqual(self.data('/api/audience?access=active')['total'],0)

    def test_roles_cross_workspace_csrf_and_body_limits(self):
        _,_,row=self.enrollment();self.accept(self.invite('editor'))
        for role in ('editor','viewer','admin'):
            with server.connect() as db: db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?',(role,row['workspace_id'],self.data('/api/me',client=self.other)['id']))
            expected=200 if role=='admin' else 403
            self.assertEqual(self.call('/api/audience',client=self.other)[0],expected)
            self.assertEqual(self.call('/api/audience.csv',client=self.other)[0],expected)
            self.assertEqual(self.update(row,client=self.other)[0],expected)
        current=self.member()
        self.assertEqual(self.update(current,headers={'Origin':'https://foreign.test'})[0],403)
        self.assertEqual(self.call('/api/audience/'+row['viewer_id']+'/tags','POST',b'x'*8193)[0],400)
        self.assertEqual(self.call('/api/audience/missing/events')[0],404)

    def test_listing_history_pagination_export_safety_and_bounded_export(self):
        _,_,row=self.enrollment()
        with server.connect() as db:
            for i in range(52):
                viewer_id='seed'+str(i)
                db.execute('INSERT INTO viewers VALUES(?,?,?,?)',(viewer_id,('=formula' if i==0 else 'seed'+str(i))+'@example.test','unused',1))
                db.execute('INSERT INTO audience_members(workspace_id,viewer_id,created_at,updated_at) VALUES(?,?,1,1)',(row['workspace_id'],viewer_id))
            for i in range(52):db.execute('INSERT INTO audience_events(member_id,actor_id,action,details_json,created_at) VALUES(?,?,?,?,?)',(row['id'],self.data('/api/me')['id'],'tags','{"before":[],"after":[]}',1))
        first=self.data('/api/audience');second=self.data('/api/audience?before='+str(first['next_before']))
        self.assertEqual(first['total'],53);self.assertEqual(len(first['items']),50);self.assertEqual(len(second['items']),3)
        self.assertFalse({r['id'] for r in first['items']} & {r['id'] for r in second['items']})
        events=self.data('/api/audience/'+row['viewer_id']+'/events');self.assertEqual(len(events['items']),50)
        self.assertEqual(len(self.data('/api/audience/'+row['viewer_id']+'/events?before='+str(events['next_before']))['items']),2)
        code,raw=self.call('/api/audience.csv?search=formula');self.assertEqual(code,200)
        exported=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))));self.assertTrue(exported[0]['email'].startswith("'="))
        self.assertNotIn('reason',exported[0]);self.assertNotIn('password_hash',exported[0])
        for query in ('before=0','before=9223372036854775808','access=invalid','before=bad'):
            self.assertEqual(self.call('/api/audience?'+query)[0],400)
        with server.connect() as db:
            for i in range(5000):
                db.execute('INSERT INTO viewers VALUES(?,?,?,1)',('large'+str(i),'large'+str(i)+'@example.test','unused'))
                db.execute('INSERT INTO audience_members(workspace_id,viewer_id,created_at,updated_at) VALUES(?,?,1,1)',(row['workspace_id'],'large'+str(i)))
        self.assertEqual(self.call('/api/audience.csv')[0],409)

    def test_upgrade_backfills_consented_requests_once_preserves_old_snapshots(self):
        page,_,row=self.enrollment();snapshot=page['published'];qr=page['slug']
        with server.connect() as db:db.execute('DROP TABLE audience_events');db.execute('DROP TABLE audience_members')
        server.initialize();server.initialize()
        restored=self.data('/api/pages')[0]
        self.assertEqual(restored['published'],snapshot);self.assertEqual(restored['slug'],qr)
        self.assertEqual(self.data('/api/audience')['total'],1);self.assertFalse(self.member()['blocked']);self.assertEqual(self.member()['tags'],[])
        self.assertTrue(server.DB.with_name(server.DB.name+'.before-audience').exists())

