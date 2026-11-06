"""Isolated HTTP checks for four-level mixed categories and frozen page publication."""
import json
from http.cookiejar import CookieJar
from urllib.request import build_opener, HTTPCookieProcessor

import content_categories
import server
import test_albums
import test_teams
from test_custom_pages import CustomPageTest
from test_page_editor import PageEditorFlow


class CategoryTest(PageEditorFlow):
    setUpClass=classmethod(test_albums.AlbumTest.setUpClass.__func__)
    tearDownClass=classmethod(test_albums.AlbumTest.tearDownClass.__func__)
    upload_video=test_albums.AlbumTest.upload_video
    create_design=CustomPageTest.create_design
    invite=test_teams.TeamFlowTest.invite
    accept=test_teams.TeamFlowTest.accept

    def tree(self,client=None):return self.data('/api/categories',client=client)
    def change(self,action,**body):
        return self.call('/api/categories','POST',{'action':action,'revision':self.tree()['revision'],**body})
    def create(self,name='Training',parent_id=None,**values):
        before={r['id'] for r in self.tree()['items']}
        status,raw=self.change('create',name=name,parent_id=parent_id,description='',cover_id=None,**values)
        self.assertEqual(status,200,raw)
        return next(r for r in json.loads(raw)['items'] if r['id'] not in before)
    def update(self,row,**values):
        return self.change('update',id=row['id'],**({k:row[k] for k in ('name','parent_id','description','cover_id')}|values))
    def doc(self,category,inner='Old sample',project_inner=None):
        attrs={'class':'cp-category-root','data-qrveo-category':category['id']}
        component={'tagName':'section','type':'default','attributes':attrs,'components':project_inner or inner}
        return {'schema':2,'locales':{'es-MX':{'html':f'<section class="cp-category-root" data-qrveo-category="{category["id"]}">{inner}</section>','css':'','project':{'pages':[{'frames':[{'component':{'type':'wrapper','components':[component]}}]}]}}}}
    def column(self):return self.data('/api/pages',method='POST',body={'title':'Private channel','content_type':'column'})
    def add(self,row,*items):return self.change('add',id=row['id'],items=list(items))

    def test_four_levels_cycle_subtree_moves_and_unicode_duplicates(self):
        root=self.create('México');child=self.create('Videos',root['id']);third=self.create('Safety',child['id']);fourth=self.create('Induction',third['id'])
        self.assertEqual([r['level'] for r in self.tree()['items']],[1,2,3,4])
        self.assertEqual(self.change('create',name='Fifth',parent_id=fourth['id'],description='',cover_id=None)[0],400)
        self.assertEqual(self.update(root,parent_id=fourth['id'])[0],400)
        other=self.create('Other');other_child=self.create('Child',other['id'])
        self.assertEqual(self.update(root,parent_id=other_child['id'])[0],400)
        self.assertEqual(self.change('create',name='MÉXICO',parent_id=None,description='',cover_id=None)[0],409)
        self.assertEqual(self.update(child,parent_id=None)[0],200)
        self.assertEqual(next(r for r in self.tree()['items'] if r['id']==fourth['id'])['level'],3)

    def test_order_rename_cover_and_leaf_delete_preserve_files(self):
        first=self.create('First');second=self.create('Second');third=self.create('Third');image=self.upload()
        self.assertEqual(self.change('order',id=third['id'],direction='up')[0],200)
        self.assertEqual([r['name'] for r in self.tree()['items']],['First','Third','Second'])
        self.assertEqual(self.update(first,name='Renamed',description='Customer training',cover_id=image['id'])[0],200)
        child=self.create('Child',first['id'])
        self.assertEqual(self.change('delete',id=first['id'])[0],409)
        self.assertEqual(self.change('delete',id=child['id'])[0],200)
        self.assertEqual(self.change('delete',id=first['id'])[0],200)
        self.assertEqual(self.call(image['preview_url'])[0],200)

    def test_mixed_relations_deduplicate_reorder_remove_and_cross_category_reuse(self):
        root=self.create();other=self.create('Second');video=self.upload_video();column=self.column();self.attach(column,video);self.publish(column)
        additions=[{'kind':'video','target_id':video['id']},{'kind':'column','target_id':column['id']}]
        self.assertEqual(self.add(root,*additions)[0],200);self.assertEqual(self.add(root,*additions)[0],200)
        self.assertEqual(self.add(other,additions[0])[0],200)
        relations=next(r for r in self.tree()['items'] if r['id']==root['id'])['items'];self.assertEqual(len(relations),2)
        self.assertEqual(self.change('item-order',id=root['id'],item_id=relations[1]['id'],direction='up')[0],200)
        self.assertEqual(next(r for r in self.tree()['items'] if r['id']==root['id'])['items'][0]['kind'],'column')
        self.assertEqual(self.change('remove',id=root['id'],item_id=relations[0]['id'])[0],200)
        self.assertEqual(len(next(r for r in self.tree()['items'] if r['id']==other['id'])['items']),1)
        self.assertEqual(self.call('/api/assets/'+video['id'])[0],200)

    def test_concurrent_changes_invalid_batch_and_untrusted_input_are_atomic(self):
        root=self.create();revision=self.tree()['revision'];self.create('Elsewhere')
        self.assertEqual(self.call('/api/categories','POST',{'action':'delete','revision':revision,'id':root['id']})[0],409)
        video=self.upload_video();image=self.upload();before=self.tree()
        self.assertEqual(self.add(root,{'kind':'video','target_id':video['id']},{'kind':'video','target_id':image['id']})[0],400)
        self.assertEqual(self.tree(),before)
        for body in ({'action':[],'revision':0},{'action':'delete','revision':before['revision'],'id':{}},{'action':'create','revision':before['revision'],'name':'X','parent_id':'','cover_id':None,'description':''}):
            self.assertEqual(self.call('/api/categories','POST',body)[0],400)
        self.assertEqual(self.call('/api/categories','POST',b'x'*8193)[0],400)

    def test_permissions_workspaces_and_csrf(self):
        root=self.create();foreign=self.upload(client=self.other)
        self.assertEqual(self.tree(self.other)['items'],[])
        body={'action':'update','revision':0,'id':root['id'],'name':'Bad','description':'','parent_id':None,'cover_id':None}
        self.assertEqual(self.call('/api/categories','POST',body,client=self.other)[0],404)
        self.assertEqual(self.update(root,cover_id=foreign['id'])[0],404)
        self.assertEqual(self.call('/api/categories/'+root['id']+'/preview',client=self.other)[0],404)
        self.assertEqual(self.call('/api/categories',client=build_opener())[0],401)
        self.assertEqual(self.call('/api/categories','POST',body,headers={'Origin':'https://foreign.test'})[0],403)
        self.accept(self.invite());workspace=self.data('/api/me')['workspace']['id'];member=self.data('/api/me',client=self.other)['id']
        for role in ('viewer','editor','admin'):
            with server.connect() as db:db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?',(role,workspace,member))
            body={'action':'create','revision':self.tree()['revision'],'name':role,'description':'','parent_id':None,'cover_id':None}
            self.assertEqual(self.call('/api/categories','POST',body,client=self.other)[0],403 if role=='viewer' else 200)
        with server.connect() as db:db.execute("UPDATE memberships SET role='editor' WHERE workspace_id=? AND user_id=?",(workspace,member))
        self.assertEqual(self.call('/api/categories','POST',{'action':'delete','revision':self.tree()['revision'],'id':root['id']},client=self.other)[0],403)

    def test_category_publication_freezes_tree_media_versions_and_stable_qr(self):
        root=self.create('Before');child=self.create('Nested',root['id']);video=self.upload_video();image=self.upload()
        self.assertEqual(self.update(root,cover_id=image['id'])[0],200)
        self.assertEqual(self.add(child,{'kind':'video','target_id':video['id']})[0],200)
        status,raw=self.create_design(self.doc(root),True);self.assertEqual(status,201,raw);page=json.loads(raw)
        public='/q/'+page['slug'];original=self.call(public,client=build_opener())[1];qr=self.call('/api/pages/'+page['id']+'/qr.svg')[1]
        self.assertIn(b'Before',original);self.assertIn(b'Nested',original);self.assertIn(b'<video',original);self.assertNotIn(b'/api/assets/',original)
        self.assertEqual(self.update(root,name='After',cover_id=image['id'])[0],200)
        self.assertEqual(self.call(public,client=build_opener())[1],original)
        self.assertEqual(self.call('/api/pages/'+page['id']+'/publish','POST',{})[0],409)
        changed=self.data('/api/pages/'+page['id']+'/builder-publish',method='POST',body={'document':self.doc(root),'expected_version':page['builder_version'],'title':'New design'})
        self.assertIn(b'After',self.call(public,client=build_opener())[1]);self.assertEqual(self.call('/api/pages/'+page['id']+'/qr.svg')[1],qr)
        old_media=f'/api/media/{video["id"]}?v={video["current_version"]}&variant=playback'
        self.assertEqual(self.call(old_media,client=build_opener())[0],200)
        self.assertEqual(self.change('delete',id=child['id'])[0],200)
        self.assertEqual(self.call(old_media,client=build_opener())[0],200)
        self.data('/api/pages/'+page['id']+'/pause',method='POST',body={})
        self.assertEqual(self.call(old_media,client=build_opener())[0],404)
        self.assertEqual(changed['builder']['categories'][root['id']]['nodes'][0]['name'],'After')

    def test_private_column_only_links_and_unpublished_columns_block_binding(self):
        root=self.create();video=self.upload_video();column=self.column();self.attach(column,video)
        self.assertEqual(self.add(root,{'kind':'column','target_id':column['id']})[0],200)
        self.assertEqual(self.create_design(self.doc(root),True)[0],409)
        self.data('/api/pages/'+column['id']+'/viewer-settings',method='POST',body={'mode':'approval'});self.publish(column)
        status,raw=self.create_design(self.doc(root),True);self.assertEqual(status,201,raw);page=json.loads(raw)
        markup=self.call('/q/'+page['slug'],client=build_opener())[1]
        self.assertIn(('/q/'+column['slug']).encode(),markup);self.assertNotIn(video['id'].encode(),markup)
        self.assertNotEqual(self.call('/api/media/'+video['id']+'?v='+video['current_version']+'&variant=playback',client=build_opener())[0],200)

    def test_server_regenerates_preview_and_project_without_stale_sample_media(self):
        root=self.create('<Training & Safety>');video=self.upload_video();self.add(root,{'kind':'video','target_id':video['id']})
        foreign=self.upload(client=self.other)
        stale=f'<img src="/api/assets/{foreign["id"]}/preview">'
        value=self.data('/api/custom-page/validate',method='POST',body={'document':self.doc(root,stale,stale)})
        self.assertEqual(value['asset_ids'],[video['id']]);self.assertNotIn(foreign['id'],json.dumps(value))
        self.assertIn('&lt;Training &amp; Safety&gt;',value['locales']['es-MX']['html'])
        project=value['locales']['es-MX']['project'];self.assertIn('<video',json.dumps(project))
        self.assertEqual(self.call('/api/categories/'+root['id']+'/preview?lang=bad')[0],400)

    def test_guest_rejection_and_idempotent_migration_preserve_old_pages(self):
        page=self.page('Keep me');self.attach(page,self.upload());published=self.publish(page)
        guest=build_opener(HTTPCookieProcessor(CookieJar()));self.assertEqual(self.call('/api/guest','POST',{},client=guest)[0],200)
        self.assertEqual(self.call('/api/categories',client=guest)[0],403)
        self.assertEqual(self.call('/api/categories','POST',{'action':'create','revision':0,'name':'No','description':'','parent_id':None,'cover_id':None},client=guest)[0],403)
        with server.connect() as db:
            db.execute('DROP TABLE content_category_items');db.execute('DROP TABLE content_categories');db.execute('DROP TABLE content_category_revisions')
        server.initialize();server.initialize()
        self.assertTrue(server.DB.with_name(server.DB.name+'.before-content-categories').exists())
        self.assertEqual(next(p for p in self.data('/api/pages') if p['id']==page['id'])['published'],published['published'])
        self.assertEqual(self.tree()['items'],[])

    def test_light_tree_pagination_boundaries_conflicts_and_workspace_isolation(self):
        root=self.create()
        columns=[self.column() for _ in range(23)]
        self.assertEqual(self.add(root,*[{'kind':'column','target_id':p['id']} for p in columns])[0],200)
        summary=self.data('/api/categories?summary=1')
        self.assertNotIn('items',summary['items'][0]);self.assertEqual(summary['items'][0]['item_count'],23)
        url='/api/categories/'+root['id']+'/items'
        first=self.data(url+'?page_size=20');self.assertEqual(len(first['items']),20)
        self.assertEqual(len(first['linked_targets']),23);self.assertIn('column:'+columns[-1]['id'],first['linked_targets'])
        second=self.data(url+f'?page=2&page_size=20&revision={first["revision"]}')
        self.assertEqual(len(second['items']),3);self.assertEqual(second['total'],23)
        self.assertEqual([r['target_id'] for r in first['items']+second['items']],[p['id'] for p in columns])
        for query in ('page=0','page=-1','page=1.5','page_size=51','page=1&page=2','page_size=0','unknown=1'):
            self.assertEqual(self.call(url+'?'+query)[0],400,query)
        self.assertEqual(self.call(url+'?page=2')[0],409)
        self.assertEqual(self.call(url,client=self.other)[0],404)
        self.assertEqual(self.call(url,client=build_opener())[0],401)
        # Moving the first item of page two crosses the page boundary without reordering a page in isolation.
        self.change('item-order',id=root['id'],item_id=second['items'][0]['id'],direction='up')
        self.assertEqual(self.call(url+f'?page=2&revision={first["revision"]}')[0],409)
        fresh=self.data(url+'?page_size=20');self.assertEqual(fresh['items'][-1]['target_id'],columns[20]['id'])
        result=self.data('/api/categories?summary=1',method='POST',body={'action':'remove','revision':fresh['revision'],'id':root['id'],'item_id':second['items'][-1]['id']})
        self.assertEqual(result['items'][0]['item_count'],22);self.assertNotIn('items',result['items'][0])

    def test_binding_parameters_are_per_slot_validated_and_frozen(self):
        root=self.create('Root');child=self.create('Hidden child',root['id']);video=self.upload_video()
        self.add(child,{'kind':'video','target_id':video['id']})
        doc=self.doc(root)
        base=doc['locales']['es-MX']['html']
        doc['locales']['es-MX']['html']=base.replace('class="cp-category-root"','class="cp-category-root" data-qrveo-category-size="12" data-qrveo-category-children="0"')+base
        value=self.data('/api/custom-page/validate',method='POST',body={'document':doc})
        self.assertEqual(value['locales']['es-MX']['html'].count('Hidden child'),1)
        status,raw=self.create_design(doc,True);self.assertEqual(status,201,raw);page=json.loads(raw)
        original=self.call('/q/'+page['slug'],client=build_opener())[1]
        self.assertEqual(original.count(b'Hidden child'),1)
        self.assertIn(b'template data-category-body',original)
        self.update(child,name='Unpublished change')
        self.assertEqual(self.call('/q/'+page['slug'],client=build_opener())[1],original)
        for size,children in [('0','1'),('500','1'),('6','yes')]:
            invalid=self.doc(root);invalid['locales']['es-MX']['html']=base.replace('class="cp-category-root"',f'class="cp-category-root" data-qrveo-category-size="{size}" data-qrveo-category-children="{children}"')
            self.assertEqual(self.call('/api/custom-page/validate','POST',{'document':invalid})[0],400)
        self.assertEqual(self.call('/api/categories/'+root['id']+'/preview?data-qrveo-category-size=999')[0],400)

    def test_public_category_has_bounded_active_media_and_complete_frozen_pages(self):
        root=self.create();video=self.upload_video();self.add(root,{'kind':'video','target_id':video['id']})
        for _ in range(7):
            column=self.column();self.attach(column,video);self.publish(column);self.add(root,{'kind':'column','target_id':column['id']})
        status,raw=self.create_design(self.doc(root),True);self.assertEqual(status,201,raw)
        public=self.call('/q/'+json.loads(raw)['slug'],client=build_opener())[1].decode()
        self.assertIn('data-category-page',public);self.assertIn('6 / 8',public);self.assertIn('Mostrar más',public)
        self.assertEqual(public.count('<article>'),8)
        self.assertIn('preload="none"',public)
        for language,label in [('es-MX','Mostrar más'),('en','Show more'),('zh-CN','显示更多')]:
            preview=self.data('/api/custom-page/preview',method='POST',body={'document':self.doc(root),'language':language,'page_id':None})
            self.assertIn('data-category-page',preview['html']);self.assertIn(label,preview['html'])
            self.assertIn('/api/assets/',preview['html']);self.assertEqual(preview['html'].count('<article>'),8)

    def test_interactive_preview_enforces_workspaces_languages_and_sanitization(self):
        root=self.create();video=self.upload_video();self.add(root,{'kind':'video','target_id':video['id']})
        document=self.doc(root,inner='<script>evil()</script>')
        body={'document':document,'language':'en','page_id':None};path='/api/custom-page/preview'
        self.assertNotIn('<script',self.data(path,method='POST',body=body)['html'])
        self.assertEqual(self.call(path,'POST',body,client=self.other)[0],404)
        self.assertEqual(self.call(path,'POST',body,client=build_opener())[0],401)
        foreign=self.data('/api/pages',method='POST',body={'title':'Private'},client=self.other)
        self.assertEqual(self.call(path,'POST',body|{'page_id':foreign['id']})[0],404)
        for invalid in ({'language':'fr'},{'language':[]},{'document':[]},{'page_id':{}},{'extra':True}):
            self.assertEqual(self.call(path,'POST',body|invalid)[0],400)

