"""HTTP regression checks using an isolated temporary database and real processed video."""
import json
from urllib.parse import urlencode
from urllib.request import build_opener
import server
import test_page_editor as editor
import test_viewers
import test_form_templates
import test_teams


class ManagementTest(editor.PageEditorFlow):
    setUpClass=classmethod(test_viewers.ViewerTest.setUpClass.__func__)
    tearDownClass=classmethod(test_viewers.ViewerTest.tearDownClass.__func__)
    upload_video=test_viewers.ViewerTest.upload_video
    change=test_viewers.ViewerTest.change
    column=test_viewers.ViewerTest.column
    ready=test_viewers.ViewerTest.ready
    audience=test_viewers.ViewerTest.audience
    act=test_viewers.ViewerTest.act
    records=test_viewers.ViewerTest.records
    decision=test_viewers.ViewerTest.decision
    definition=test_form_templates.FormTest.definition
    template=test_form_templates.FormTest.template
    next_version=test_form_templates.FormTest.next_version
    bind=test_form_templates.FormTest.bind
    payload=test_form_templates.FormTest.payload
    invite=test_teams.TeamFlowTest.invite
    accept=test_teams.TeamFlowTest.accept

    def listing(self,**query):return self.data('/api/columns?'+urlencode(query))
    def batch(self,rows,action='category',category='Formación',phase='apply',**kwargs):
        return self.call('/api/columns/batch','POST',{'phase':phase,'action':action,'category':category if action=='category' else '', 'items':[{'id':r['id'],'token':r['token']} for r in rows]},**kwargs)
    def usage(self,t,kind='columns',**query):return self.data('/api/form-templates/'+t['template_id']+'/'+kind+'?'+urlencode(query))

    def test_preview_is_readonly_and_batch_publish_pause_resume_preserves_qr_and_draft(self):
        first,video=self.ready('public');second=self.column();self.attach(second,video)
        qr=self.call('/api/pages/'+first['id']+'/qr.svg')[1];history=len(self.history(first)['items'])
        rows=self.listing()['items'];self.assertEqual(self.batch(rows,'publish',phase='preview')[0],200)
        self.assertEqual(len(self.history(first)['items']),history)
        self.assertEqual(self.batch(rows,'publish')[0],200);self.assertEqual(len(self.history(first)['items']),history+1)
        self.assertTrue(all(r['state']=='published' for r in self.listing()['items']))
        self.assertEqual(self.batch(self.listing()['items'],'pause')[0],200)
        self.change(first,'viewer-settings',{'mode':'approval'})
        self.assertEqual(self.batch(self.listing()['items'],'resume')[0],200)
        with server.connect() as db:
            p=db.execute('SELECT * FROM pages WHERE id=?',(first['id'],)).fetchone()
            self.assertEqual(json.loads(p['published_json'])['viewer_mode'],'public');self.assertEqual(p['viewer_mode'],'approval')
        self.assertEqual(self.call('/api/pages/'+first['id']+'/qr.svg')[1],qr)

    def test_conflicting_drafts_and_invalid_items_roll_back_entire_selection(self):
        first,video=self.ready();second=self.column();self.attach(second,video);rows=self.listing()['items']
        self.change(first,'viewer-settings',{'mode':'public'})
        self.assertEqual(self.batch(rows)[0],409);self.assertTrue(all(not r['column_category'] for r in self.listing()['items']))
        fresh=self.listing()['items'];self.assertEqual(self.batch([fresh[0],fresh[0]])[0],400)
        self.assertEqual(self.batch([fresh[0],fresh[1]|{'id':'foreign'}])[0],404)
        self.assertEqual(self.batch(fresh,'pause')[0],409)
        self.assertTrue(all(not r['column_category'] for r in self.listing()['items']))
        # Asset metadata is covered by the token even without a page timestamp change.
        with server.connect() as db:db.execute("UPDATE assets SET name='Changed video' WHERE id=?",(video['id'],))
        self.assertEqual(self.batch(fresh)[0],409)

    def test_private_categories_filters_pagination_and_processing_validation(self):
        first,video=self.ready('public');self.assertEqual(self.batch(self.listing()['items'])[0],200)
        self.assertEqual(self.listing(category='Formación')['total'],1);self.assertEqual(self.listing(category='Other')['total'],0)
        self.assertNotIn(b'Formaci',self.call('/q/'+first['slug'],client=build_opener())[1])
        with server.connect() as db:db.execute("UPDATE assets SET category='Tutorial' WHERE id=?",(video['id'],))
        self.assertEqual(self.listing(video_category='Tutorial')['total'],1)
        self.assertEqual(self.listing(state='draft')['total'],0)
        second=self.column();self.assertEqual(self.batch(self.listing()['items'],'publish')[0],400)
        self.assertEqual(len(self.history(first)['items']),1)
        for i in range(50):self.column()
        page=self.listing();last=self.listing(before=page['next_before'])
        self.assertEqual(page['total'],52);self.assertEqual(len(page['items']),50);self.assertEqual(len(last['items']),2)
        self.assertFalse({r['id'] for r in page['items']}&{r['id'] for r in last['items']})
        self.assertEqual(self.batch(page['items'],category='')[0],200)
        for query in ({'before':'bad!'}, {'search':'a'*101}, {'state':'wrong'}):self.assertEqual(self.call('/api/columns?'+urlencode(query))[0],400)

    def test_permissions_tenant_csrf_payload_limits_and_migration(self):
        first,video=self.ready();rows=self.listing()['items'];template=self.template()
        self.assertEqual(self.call('/api/columns',client=build_opener())[0],401)
        self.assertEqual(self.data('/api/columns',client=self.other)['items'],[])
        self.assertEqual(self.batch(rows,client=self.other)[0],404)
        self.assertEqual(self.batch(rows,headers={'Origin':'https://foreign.test'})[0],403)
        self.assertEqual(self.call('/api/columns/batch','POST',b'x'*8193)[0],400)
        self.assertEqual(self.call('/api/form-templates/'+template['template_id']+'/columns',client=self.other)[0],404)
        self.accept(self.invite());workspace=self.data('/api/me')['workspace']['id'];other=self.data('/api/me',client=self.other)['id']
        for role in ('viewer','editor','admin'):
            with server.connect() as db:db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?',(role,workspace,other))
            fresh=self.listing()['items']
            self.assertEqual(self.batch(fresh,client=self.other)[0],403 if role=='viewer' else 200)
            self.assertEqual(self.batch(self.listing()['items'],'publish',client=self.other)[0],200 if role=='admin' else 403)
            self.assertEqual(self.call('/api/form-templates/'+template['template_id']+'/records',client=self.other)[0],200 if role=='admin' else 403)
        with server.connect() as db:
            before=db.execute('SELECT published_json,slug FROM pages WHERE id=?',(first['id'],)).fetchone()
            db.execute('ALTER TABLE pages DROP COLUMN column_category')
        server.initialize()
        self.assertTrue(server.DB.with_name(server.DB.name+'.before-management').exists())
        with server.connect() as db:
            after=db.execute('SELECT published_json,slug,column_category FROM pages WHERE id=?',(first['id'],)).fetchone()
            self.assertEqual(tuple(before),tuple(after)[:2]);self.assertEqual(after['column_category'],'')

    def test_exact_template_id_draft_publication_versions_and_archival(self):
        page,video=self.ready('public');first=self.template();duplicate=self.template()
        self.bind(page,first);self.publish(page);second=self.next_version(first,title='v2 title');self.bind(page,second)
        usage=self.usage(first)['items'][0];self.assertEqual(usage['bindings']['draft_contact']['version'],2);self.assertEqual(usage['bindings']['published_contact']['version'],1)
        self.assertEqual(self.usage(duplicate)['total'],0)
        self.data('/api/pages/'+page['id']+'/pause',method='POST',body={})
        self.assertEqual(self.usage(first)['items'][0]['state'],'paused')
        # Column archival has no public mutation endpoint yet; retain legacy/imported history.
        with server.connect() as db:db.execute('UPDATE pages SET archived_at=CURRENT_TIMESTAMP WHERE id=?',(page['id'],))
        self.assertTrue(self.usage(first)['items'][0]['archived_at'])
        self.assertEqual(self.usage(first,before=page['id'])['items'],[])

    def test_original_answers_and_attempts_remain_after_template_replacement(self):
        page,video=self.ready();first=self.template();self.bind(page,first,'application');page=self.publish(page);client=self.audience()
        body={'message':'Original','consent':True,'answers':{'department':'Ventas','people':'4.5','email':'sales@example.test'},'revision_id':page['current_revision_id']}
        self.assertEqual(self.act(page,client,body=body)[0],200)
        original=self.usage(first,'records',state='all')['items'][0];self.assertEqual(original['template_version'],1)
        self.assertEqual(self.decision(page,self.records(page)['items'][0],'reject','Try again')[0],200)
        other=self.template();self.bind(page,other,'application');page=self.publish(page)
        self.assertEqual(self.act(page,client,body=body|{'revision_id':page['current_revision_id']})[0],200)
        self.assertEqual(self.usage(first,'records',state='all')['total'],0)
        history=self.usage(first,'records',purpose='attempt',state='all')['items'];self.assertEqual(len(history),1);self.assertEqual(history[0]['form']['template_id'],first['template_id']);self.assertEqual(history[0]['answers']['department'],'Ventas')
        self.assertEqual(self.usage(first)['items'][0]['attempts'],1)
        self.assertEqual(self.usage(first,'records',purpose='attempt',template_version='2')['total'],0)
        self.assertEqual(self.usage(first,'records',purpose='attempt',search='CLIENTE')['total'],1)
        url='/api/viewer-requests?'+urlencode({'state':'all','template_id':other['template_id'],'page_id':page['id']})
        self.assertEqual(self.data(url)['total'],1)
        self.assertEqual(self.data(url+'&template_version=2')['total'],0)

    def test_contact_records_filter_original_answers_and_workspace_boundary(self):
        page,video=self.ready('public');first=self.template();self.bind(page,first);page=self.publish(page)
        self.assertEqual(self.call('/api/public/'+page['slug']+'/responses','POST',self.payload(page),client=build_opener())[0],200)
        result=self.usage(first,'records',purpose='contact',search='Ventas');self.assertEqual(result['total'],1)
        row=result['items'][0];self.assertEqual(row['answers']['department'],'Ventas');self.assertEqual(row['form']['template_version'],1)
        self.assertEqual(self.usage(first,'records',purpose='contact',template_version='2')['total'],0)
        self.assertEqual(self.usage(first,'records',purpose='contact',before=row['id'])['total'],1)
        self.assertEqual(self.usage(first,'records',purpose='contact',before=row['id'])['items'],[])
        for query in ({'purpose':'bad'}, {'purpose':'attempt','state':'pending'},{'purpose':'contact','template_version':'0'}):self.assertEqual(self.call('/api/form-templates/'+first['template_id']+'/records?'+urlencode(query))[0],400)
        self.assertEqual(self.call('/api/form-templates/'+first['template_id']+'/records?purpose=contact',client=self.other)[0],404)
