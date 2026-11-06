"""HTTP checks for tenant-scoped application review and atomic multi-column decisions."""
import json
from urllib.parse import urlencode
from urllib.request import build_opener
import server
import test_page_editor as editor
import test_viewers
import test_teams
import test_form_templates


class RequestQueueTest(editor.PageEditorFlow):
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
    invite=test_teams.TeamFlowTest.invite
    accept=test_teams.TeamFlowTest.accept
    definition=test_form_templates.FormTest.definition
    template=test_form_templates.FormTest.template
    next_version=test_form_templates.FormTest.next_version
    bind=test_form_templates.FormTest.bind

    def queue(self, **filters):
        return self.data('/api/viewer-requests?'+urlencode(filters))

    def batch(self, rows, action='approve', reason='', **kwargs):
        return self.call('/api/viewer-requests/review','POST',{'items':[{'id':r['id'],'version':r['version']} for r in rows],
            'action':action,'reason':reason},**kwargs)

    def pair(self):
        first,video=self.ready();second=self.column();self.attach(second,video)
        self.change(second,'viewer-settings',{'mode':'approval'});second=self.publish(second)
        client=self.audience();self.assertEqual(self.act(first,client)[0],200);self.assertEqual(self.act(second,client)[0],200)
        return first,second,client,self.queue()['items']

    def test_list_detail_scope_roles_and_csrf(self):
        first,_,client,rows=self.pair();row=rows[0]
        self.assertEqual(self.queue()['pending'],2);self.assertEqual(self.queue()['total'],2)
        self.assertEqual(self.queue()['items'][0]['email'],'cliente@example.test')
        self.assertNotIn('answers',row);self.assertNotIn('message',row);self.assertNotIn('password',json.dumps(row))
        detail=self.data('/api/viewer-requests/'+str(row['id']))
        self.assertIn('Quiero ver',detail['message']);self.assertEqual(detail['events'][0]['action'],'pending')
        self.assertEqual(self.data('/api/viewer-requests',client=self.other)['items'],[])
        self.assertEqual(self.call('/api/viewer-requests/'+str(row['id']),client=self.other)[0],404)
        self.assertEqual(self.batch(rows,client=self.other)[0],404)
        for who in (client,build_opener()):
            for path in ('/api/viewer-requests','/api/viewer-requests/'+str(row['id'])):
                self.assertEqual(self.call(path,client=who)[0],401)
        self.assertEqual(self.batch(rows,headers={'Origin':'https://foreign.test'})[0],403)
        self.assertEqual(self.call('/api/viewer-requests/review','POST',b'x'*8193)[0],400)
        self.accept(self.invite());workspace=self.data('/api/me')['workspace']['id'];other_id=self.data('/api/me',client=self.other)['id']
        for role in ('viewer','editor','admin'):
            with server.connect() as db:db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?',(role,workspace,other_id))
            expected=200 if role=='admin' else 403
            self.assertEqual(self.call('/api/viewer-requests',client=self.other)[0],expected)
            self.assertEqual(self.call('/api/viewer-requests/'+str(row['id']),client=self.other)[0],expected)
            self.assertEqual(self.batch([row],'reject','No disponible',client=self.other)[0],expected)

    def test_atomic_conflicts_and_foreign_records_do_not_partially_review(self):
        first,second,client,rows=self.pair()
        snapshot=[self.records(p)['items'][0] for p in (first,second)]
        stale=rows[1]|{'version':999}
        self.assertEqual(self.batch([rows[0],stale])[0],409)
        self.assertEqual(self.batch([rows[0],{'id':9223372036854775806,'version':1}])[0],404)
        for p,old in zip((first,second),snapshot):
            now=self.records(p)['items'][0];self.assertEqual(now['version'],old['version']);self.assertEqual(now['events'],old['events'])
        self.assertFalse(self.state(first,client)['allowed']);self.assertFalse(self.state(second,client)['allowed'])
        self.assertEqual(self.batch(rows,'reject','Solo clientes')[0],200)
        self.assertTrue(all(r['state']=='rejected' for r in self.queue(state='all')['items']))
        self.assertEqual(self.batch(rows)[0],409)

    def test_multi_column_approve_revoke_and_immutable_publication(self):
        first,second,client,rows=self.pair();before={p['id']:self.call('/api/pages/'+p['id']+'/qr.svg')[1] for p in (first,second)}
        self.assertEqual(self.batch(rows)[0],200);self.assertEqual(self.queue()['pending'],0)
        for p in (first,second):
            self.assertTrue(self.state(p,client)['allowed']);self.assertEqual(self.call('/api/pages/'+p['id']+'/qr.svg')[1],before[p['id']])
            self.assertEqual(self.data('/api/viewer-requests/'+str(next(r['id'] for r in rows if r['page_id']==p['id'])))['events'][0]['actor'],'owner@example.test')
        approved=self.queue(state='approved')['items'];self.assertEqual(self.batch(approved,'revoke','Capacitación finalizada')[0],200)
        for p in (first,second):self.assertFalse(self.state(p,client)['allowed']);self.assertEqual(self.state(p,client)['request']['reason'],'Capacitación finalizada')
        self.assertEqual(self.act(first,client)[0],200);self.assertEqual(self.queue()['pending'],1)
        detail=self.data('/api/viewer-requests/'+str(next(r['id'] for r in rows if r['page_id']==first['id'])))
        self.assertEqual([e['action'] for e in detail['events']],['pending','revoked','approved','pending'])

    def test_blocks_changed_modes_and_paused_archived_columns_reject_approval(self):
        first,second,client,rows=self.pair();member=self.data('/api/audience')['items'][0]
        self.assertEqual(self.call('/api/audience/'+member['viewer_id']+'/access','POST',{'version':1,'blocked':True,'reason':'Revisión interna'})[0],200)
        self.assertTrue(all(r['blocked'] for r in self.queue()['items']));self.assertEqual(self.batch(rows)[0],409)
        self.assertEqual(self.batch(rows,'reject','Revisión necesaria')[0],200)
        self.assertNotIn('Revisión interna',json.dumps(self.data('/api/viewer-requests/'+str(rows[0]['id']))))
        # Separate identity so column state failures are not masked by a block.
        other=self.audience('second@example.test');self.assertEqual(self.act(first,other)[0],200)
        row=self.queue()['items'][0];self.data('/api/pages/'+first['id']+'/pause',method='POST',body={})
        self.assertEqual(self.batch([row])[0],409);self.assertEqual(self.decision(first,row)[0],409)
        self.data('/api/pages/'+first['id']+'/resume',method='POST',body={})
        self.change(first,'viewer-settings',{'mode':'registered'});self.publish(first)
        self.assertEqual(self.batch([row])[0],409)
        self.change(first,'viewer-settings',{'mode':'approval'});self.publish(first)
        # Columns do not yet expose archival in the UI; guard legacy/imported archived rows.
        with server.connect() as db: db.execute('UPDATE pages SET archived_at=1 WHERE id=?',(first['id'],))
        self.assertTrue(self.data('/api/viewer-requests/'+str(row['id']))['archived'])
        self.assertEqual(self.batch([row])[0],409);self.assertEqual(self.batch([row],'reject','Archivado')[0],200)

    def test_filters_use_submitted_template_snapshot_and_pagination(self):
        page,video=self.ready();template=self.template();self.bind(page,template,'application');page=self.publish(page)
        client=self.audience();body={'message':'Original','consent':True,'answers':{'department':'Ventas','people':'4.5','email':'sales@example.test'},'revision_id':page['current_revision_id']}
        self.assertEqual(self.act(page,client,body=body)[0],200)
        newer=self.next_version(template,title='Otro formulario');self.bind(page,newer,'application');self.publish(page)
        self.assertEqual(self.queue(template='Información',template_version='1')['total'],1)
        self.assertEqual(self.queue(template='Otro')['total'],0);self.assertEqual(self.queue(template_version='2')['total'],0)
        row=self.queue()['items'][0];detail=self.data('/api/viewer-requests/'+str(row['id']))
        self.assertEqual(detail['form']['title'],'Información del equipo');self.assertEqual(detail['answers']['department'],'Ventas')
        self.assertEqual(self.queue(search='CLIENTE@EXAMPLE')['total'],1);self.assertEqual(self.queue(column='nothing')['total'],0)
        with server.connect() as db:
            for i in range(52):
                v='queue-seed-'+str(i);db.execute('INSERT INTO viewers VALUES(?,?,?,1)',(v,v+'@example.test','unused'))
                db.execute("INSERT INTO viewer_requests(page_id,viewer_id,state,message,consent_at,updated_at) VALUES(?,?,'pending','seed',1,1)",(page['id'],v))
        first=self.queue();second=self.queue(before=first['next_before']);self.assertEqual(first['total'],53)
        self.assertEqual(len(first['items']),50);self.assertEqual(len(second['items']),3);self.assertFalse({r['id'] for r in first['items']}&{r['id'] for r in second['items']})
        self.assertEqual(self.queue(column=page['title'])['total'],53)
        self.assertEqual(self.batch(first['items'])[0],200)
        self.assertEqual(self.queue()['pending'],3)
        self.assertEqual(self.queue(state='approved')['total'],50)

    def test_validation_limits_empty_and_retry_after_lost_response(self):
        self.assertEqual(self.queue()['total'],0)
        for query in ({'before':'0'},{'before':'bad'},{'state':'other'},{'template_version':'-1'},{'template_version':'1.5'},{'search':'x'*101}):
            self.assertEqual(self.call('/api/viewer-requests?'+urlencode(query))[0],400)
        _,_,_,rows=self.pair()
        for items in ([],rows*26,[rows[0],rows[0]],[{'id':True,'version':1}],[{'id':1,'version':'1'}]):
            payload={'items':[{k:r[k] for k in ('id','version')} for r in items],'action':'approve','reason':''}
            self.assertEqual(self.call('/api/viewer-requests/review','POST',payload)[0],400)
        self.assertEqual(self.batch(rows,'reject','')[0],400);self.assertEqual(self.batch(rows,'wrong')[0],400)
        self.assertEqual(self.batch(rows)[0],200);self.assertEqual(self.batch(rows)[0],409)
        self.assertEqual(len(self.data('/api/viewer-requests/'+str(rows[0]['id']))['events']),2)
        self.assertEqual(self.call('/api/viewer-requests/nope')[0],400)
