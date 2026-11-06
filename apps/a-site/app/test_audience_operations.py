"""HTTP acceptance for company contacts, stable tags and atomic batch operations."""
import json
from http.cookiejar import CookieJar
from urllib.request import build_opener, HTTPCookieProcessor

import server
import test_audience as old
import test_page_editor as editor


class AudienceOperationsTest(editor.PageEditorFlow):
    setUpClass=classmethod(old.AudienceTest.setUpClass.__func__)
    tearDownClass=classmethod(old.AudienceTest.tearDownClass.__func__)
    upload_video=old.AudienceTest.upload_video
    change=old.AudienceTest.change
    column=old.AudienceTest.column
    ready=old.AudienceTest.ready
    audience=old.AudienceTest.audience
    act=old.AudienceTest.act
    state=old.AudienceTest.state
    records=old.AudienceTest.records
    decision=old.AudienceTest.decision
    approve=old.AudienceTest.approve
    invite=old.AudienceTest.invite
    accept=old.AudienceTest.accept

    def create(self,email='manual@example.test',name='Cliente',**kwargs):
        return self.data('/api/audience/create',method='POST',body={'email':email,'name':name},**kwargs)

    def edit(self,row,action,**body):
        return self.data('/api/audience/'+row['viewer_id']+'/'+action,method='POST',body={'version':row['version'],**body})

    def batch(self,rows,action='add-tags',tags=None,reason='',**kwargs):
        return self.call('/api/audience/batch','POST',{'items':[{'viewer_id':r['viewer_id'],'version':r['version']} for r in rows],
            'action':action,'tags':tags or [],'reason':reason},**kwargs)

    def tags(self,action,**body):
        return self.call('/api/audience/tags/'+action,'POST',body)

    def test_manual_contact_registration_preserves_identity_and_does_not_grant(self):
        row=self.create(' Manual@Example.test ',' México 客户 ')
        self.assertEqual((row['email'],row['name']),('manual@example.test','México 客户'))
        self.assertEqual(self.call('/api/audience/create','POST',{'email':row['email'],'name':'Again'})[0],409)
        client=build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call('/api/viewer/login','POST',{'email':row['email'],'password':'Audience-local-2026!'},client=client)[0],401)
        self.assertEqual(self.call('/api/viewer/register','POST',{'email':row['email'],'password':'Audience-local-2026!'},client=client)[0],201)
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT id FROM viewers WHERE email=?',(row['email'],)).fetchone()[0],row['viewer_id'])
            self.assertEqual(db.execute('SELECT COUNT(*) FROM viewer_requests WHERE viewer_id=?',(row['viewer_id'],)).fetchone()[0],0)
        self.assertEqual(self.call('/api/viewer/register','POST',{'email':row['email'],'password':'Changed-pass-2026!'},client=client)[0],409)
        self.assertEqual(self.call('/api/viewer/login','POST',{'email':row['email'],'password':'Audience-local-2026!'},client=client)[0],200)

    def test_names_and_contacts_are_company_scoped_and_version_checked(self):
        self.audience('shared@example.test')
        row=self.create('shared@example.test','First company')
        other=self.create('shared@example.test','Other company',client=self.other)
        self.assertEqual(other['viewer_id'],row['viewer_id'])
        self.assertEqual(self.data('/api/audience/'+row['viewer_id'])['name'],'First company')
        edited=self.edit(row,'name',name='新姓名')
        self.assertEqual(self.data('/api/audience?search=%E6%96%B0%E5%A7%93%E5%90%8D')['total'],1)
        self.assertEqual(self.data('/api/audience/'+other['viewer_id'],client=self.other)['name'],'Other company')
        for name in ('a\n','x'*81,1):
            self.assertEqual(self.call('/api/audience/'+edited['viewer_id']+'/name','POST',{'version':edited['version'],'name':name})[0],400)
        self.assertEqual(self.call('/api/audience/'+edited['viewer_id']+'/name','POST',{'version':row['version'],'name':'stale'})[0],409)
        export=self.call('/api/audience.csv')[1].decode('utf-8-sig')
        self.assertIn('新姓名',export)

    def test_removal_keeps_account_audit_and_grants_and_survives_restart(self):
        page,_=self.ready();client=self.audience();self.approve(page,client)
        row=self.data('/api/audience')['items'][0]
        self.edit(row,'remove')
        self.assertEqual(self.data('/api/audience')['total'],0)
        self.assertTrue(self.state(page,client)['allowed'])
        server.initialize()
        self.assertEqual(self.data('/api/audience')['total'],0)
        restored=self.create(row['email'],'Restored')
        self.assertEqual(restored['viewer_id'],row['viewer_id'])
        events=self.data('/api/audience/'+row['viewer_id']+'/events')['items']
        self.assertIn('remove',[e['action'] for e in events])
        self.assertTrue(self.state(page,client)['allowed'])

    def test_batch_versions_foreign_records_and_overflow_are_atomic(self):
        a=self.create('a@example.test');b=self.create('b@example.test')
        self.edit(b,'name',name='Updated')
        self.assertEqual(self.batch([a,b],tags=['Sales'])[0],409)
        self.assertEqual(self.data('/api/audience/'+a['viewer_id'])['tags'],[])
        foreign=self.create('foreign@example.test',client=self.other)
        self.assertEqual(self.batch([a,foreign],tags=['Sales'])[0],404)
        self.assertEqual(self.batch([a,a],tags=['Sales'])[0],400)
        b=self.data('/api/audience/'+b['viewer_id'])
        b=self.edit(b,'tags',tags=[str(i) for i in range(10)])
        self.assertEqual(self.batch([a,b],tags=['Extra'])[0],400)
        self.assertEqual(self.data('/api/audience/'+a['viewer_id'])['tags'],[])
        self.assertNotIn('Extra',[r['name'] for r in self.data('/api/audience/tags')['items']])
        self.assertEqual(self.batch([],tags=['Sales'])[0],400)
        self.assertEqual(self.batch([a]*51,tags=['Sales'])[0],400)

    def test_batch_block_unblock_and_add_remove_tags(self):
        rows=[self.create('a@example.test'),self.create('b@example.test')]
        self.assertEqual(self.batch(rows,'block',reason='Company review')[0],200)
        rows=self.data('/api/audience')['items'];self.assertTrue(all(r['blocked'] for r in rows))
        self.assertEqual(self.batch(rows,'unblock',reason='Approved')[0],200)
        rows=self.data('/api/audience')['items']
        self.assertEqual(self.batch(rows,tags=['Sales','客户'])[0],200)
        rows=self.data('/api/audience')['items'];self.assertTrue(all(r['tags']==['Sales','客户'] for r in rows))
        self.assertEqual(self.batch(rows,'remove-tags',tags=['sales'])[0],200)
        self.assertTrue(all(r['tags']==['客户'] for r in self.data('/api/audience')['items']))

    def test_stable_tag_rename_associations_conflicts_and_delete_protection(self):
        row=self.create();row=self.edit(row,'tags',tags=['Sales'])
        tag=self.data('/api/audience/tags')['items'][0]
        self.assertEqual(tag['count'],1)
        self.assertEqual(self.tags('create',name='sales')[0],409)
        self.assertEqual(self.tags('delete',id=tag['id'],version=tag['version'])[0],409)
        self.assertEqual(self.tags('rename',id=tag['id'],version=tag['version'],name='Ventas')[0],200)
        current=self.data('/api/audience/tags')['items'][0];self.assertEqual(current['id'],tag['id'])
        updated=self.data('/api/audience/'+row['viewer_id']);self.assertEqual(updated['tags'],['Ventas'])
        self.assertEqual(self.tags('rename',id=tag['id'],version=tag['version'],name='Stale')[0],409)
        self.assertEqual(self.batch([row],tags=['Lost edit'])[0],409)
        self.assertEqual(self.batch([updated],'remove-tags',tags=['Ventas'])[0],200)
        self.assertEqual(self.tags('delete',id=current['id'],version=current['version'])[0],200)
        self.assertEqual(self.data('/api/audience/tags')['items'],[])

    def test_permissions_csrf_and_cross_company_tags(self):
        row=self.create();self.tags('create',name='Private')
        tag=self.data('/api/audience/tags')['items'][0]
        self.assertEqual(self.call('/api/audience/tags/rename','POST',{'id':tag['id'],'version':tag['version'],'name':'Foreign'},client=self.other)[0],404)
        self.assertEqual(self.data('/api/audience/tags',client=self.other)['items'],[])
        self.accept(self.invite('editor'))
        for role in ('viewer','editor'):
            with server.connect() as db: db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?',(role,row['workspace_id'],self.data('/api/me',client=self.other)['id']))
            for path,body in [('/api/audience/create',{'email':'x@example.test','name':''}),('/api/audience/batch',{}),('/api/audience/tags/create',{'name':'No'})]:
                self.assertEqual(self.call(path,'POST',body,client=self.other)[0],403)
            self.assertEqual(self.call('/api/audience/tags',client=self.other)[0],403)
        self.assertEqual(self.call('/api/audience/create','POST',{'email':'x@example.test','name':''},headers={'Origin':'https://foreign.test'})[0],403)

    def test_manual_restore_keeps_existing_block_and_does_not_change_other_company(self):
        row=self.create();other=self.create(row['email'],'Other',client=self.other)
        row=self.edit(row,'access',blocked=True,reason='Do not reset ban')
        self.edit(row,'remove');restored=self.create(row['email'])
        self.assertTrue(restored['blocked'])
        self.assertFalse(self.data('/api/audience/'+other['viewer_id'],client=self.other)['blocked'])
        self.assertEqual(self.data('/api/audience/'+other['viewer_id'],client=self.other)['name'],'Other')


if __name__=='__main__':
    import unittest
    unittest.main()
