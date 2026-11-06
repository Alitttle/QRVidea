import csv
import io
import json
from http.cookiejar import CookieJar
from urllib.request import build_opener,HTTPCookieProcessor

import server
import test_page_editor as editor
import test_viewers
import test_columns


class FormTest(editor.PageEditorFlow):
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

    def definition(self):
        return {'name':'Capacitación México','title':'Información del equipo','notice':'Usaremos tus datos para responder. equipo@example.test',
                'fields':[{'key':'department','label':'Departamento 中文','type':'select','required':True,'options':['Ventas','Soporte']},
                          {'key':'people','label':'Personas','type':'number','required':False,'options':[]},
                          {'key':'email','label':'Correo de contacto','type':'email','required':True,'options':[]}]}

    def template(self,body=None):
        return self.data('/api/form-templates',method='POST',body=body or self.definition())

    def next_version(self,template,**changes):
        body=self.definition()|changes|{'expected_version':template['template_version']}
        return self.data('/api/form-templates/'+template['template_id']+'/versions',method='POST',body=body)

    def bind(self,page,template,purpose='contact',enabled=True):
        return self.change(page,'form-template',{'purpose':purpose,'template_id':template['template_id'],'version':template['template_version'],'enabled':enabled})

    def materials(self,page,items,enabled=True,expected=None):
        expected=page['learning_materials'] if expected is None else expected
        return self.change(page,'learning-materials',{'expected':expected,'enabled':enabled,'items':items})

    def item(self,asset,name=None):
        return {'id':asset['id'],'version_id':asset['current_version'],'name':name or asset['name']}

    def payload(self,page,**changes):
        return test_columns.ColumnTest.response_body(self,page,answers={'department':'Ventas','people':'4.5','email':'contacto@example.test'})|changes

    def test_template_versions_are_immutable_scoped_and_conflict_checked(self):
        first=self.template(); second=self.next_version(first,title='Nuevo título')
        self.assertEqual(second['template_version'],2)
        path='/api/form-templates/'+first['template_id']+'/versions'
        history=self.data(path); self.assertEqual([r['title'] for r in history['items']],['Nuevo título','Información del equipo'])
        self.assertEqual(self.data(path+'?before=2')['items'][0]['template_version'],1)
        self.assertEqual(self.call(path,'POST',self.definition()|{'expected_version':1})[0],409)
        self.assertEqual(self.call(path,client=self.other)[0],404)
        self.assertEqual(self.call(path,'POST',self.definition()|{'expected_version':2},client=self.other)[0],404)
        self.assertEqual(self.data('/api/form-templates',client=self.other),[])
        self.assertEqual(self.call(path+'?before=0')[0],400)

    def test_field_definitions_reject_unsafe_shapes_and_invalid_options_atomically(self):
        valid=self.definition(); field=valid['fields'][0]
        invalid=[valid|{'notice':' '},valid|{'fields':[]},valid|{'fields':[field]*2},valid|{'fields':[field|{'type':'html'}]},
                 valid|{'fields':[field|{'key':'consent'}]},valid|{'fields':[field|{'key':'<img>'}]},
                 valid|{'fields':[field|{'options':['one']}]},valid|{'fields':[field|{'required':1}]},
                 valid|{'fields':[field|{'options':['same','same']}]},valid|{'fields':[field|{'label':[]}]}]
        for body in invalid:self.assertEqual(self.call('/api/form-templates','POST',body)[0],400)
        self.assertEqual(self.data('/api/form-templates'),[])
        page=self.column();t=self.template()
        self.assertEqual(self.call(f"/api/pages/{page['id']}/form-template",'POST',{'purpose':'contact','template_id':{},'version':1,'enabled':True})[0],400)

    def test_contact_binding_freezes_schema_and_answers_until_explicit_republish(self):
        page,video=self.ready('public'); first=self.template(); self.bind(page,first); page=self.publish(page)
        anon=build_opener(); url='/api/public/'+page['slug']+'/responses'
        self.assertEqual(self.call(url,'POST',self.payload(page),client=anon)[0],200)
        second=self.next_version(first,fields=[self.definition()['fields'][0]|{'label':'Equipo nuevo','options':['Operaciones','Soporte']}])
        self.assertEqual(self.data('/api/pages')[0]['column_settings']['template_version'],1)
        self.bind(page,second)
        self.assertIn('Departamento 中文'.encode(),self.call('/q/'+page['slug'],client=anon)[1])
        updated=self.publish(page)
        self.assertEqual(self.call(url,'POST',self.payload(page),client=anon)[0],409)
        self.assertIn(b'Equipo nuevo',self.call('/q/'+page['slug'],client=anon)[1])
        records=self.data(f"/api/pages/{page['id']}/responses")['items']
        self.assertEqual(records[0]['form']['template_version'],1)
        self.assertEqual(records[0]['form']['fields'][0]['label'],'Departamento 中文')
        self.assertEqual(records[0]['answers']['department'],'Ventas')
        self.change(page,'form-reset',{'purpose':'contact'})
        self.assertIn(b'Equipo nuevo',self.call('/q/'+page['slug'],client=anon)[1])
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.svg")[0],200)

    def test_answers_validate_types_required_choices_and_csv_keeps_original_labels(self):
        page,video=self.ready('public'); self.bind(page,self.template());page=self.publish(page)
        url='/api/public/'+page['slug']+'/responses'; valid=self.payload(page)
        for answers in ({'department':'Other','email':'ok@example.test'},{'department':'Ventas','email':'bad'},
                        {'department':'Ventas','email':'ok@example.test','people':'NaN'},
                        {'department':'Ventas','email':'ok@example.test','people':4},
                        {'department':'Ventas','email':'ok@example.test','people':'1e999'},
                        {'department':'Ventas','email':'ok@example.test','extra':'secret'},{}):
            self.assertEqual(self.call(url,'POST',valid|{'answers':answers})[0],400)
        self.assertEqual(self.call(url,'POST',valid)[0],200)
        raw=self.call(f"/api/pages/{page['id']}/responses.csv")[1]
        row=next(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(row['template_version'],'1')
        self.assertEqual(json.loads(row['custom_answers'])[0],{'key':'department','label':'Departamento 中文','type':'select','answer':'Ventas'})

    def test_access_application_templates_preserve_each_attempt_and_stale_revision(self):
        page,video=self.ready();first=self.template();self.bind(page,first,'application');page=self.publish(page)
        client=self.audience();body={'message':'Formación','consent':True,'answers':self.payload(page)['answers'],'revision_id':page['current_revision_id']}
        self.assertEqual(self.act(page,client,body=body)[0],200)
        self.assertEqual(self.act(page,client,body=body)[0],200)
        row=self.records(page)['items'][0]
        self.assertEqual(row['answers']['people'],'4.5');self.assertEqual(row['form']['template_version'],1)
        self.assertEqual(self.decision(page,row,'reject','Cambiar departamento')[0],200)
        second=self.next_version(first,title='Solicitud nueva');self.bind(page,second,'application');current=self.publish(page)
        self.assertEqual(self.act(page,client,body=body)[0],409)
        self.assertEqual(self.act(page,client,body=body|{'revision_id':current['current_revision_id']})[0],200)
        row=self.records(page)['items'][0];pending=[e for e in row['events'] if e['action']=='pending']
        self.assertEqual([e['details']['form']['template_version'] for e in pending],[2,1])
        self.assertEqual(self.decision(page,row)[0],200);self.assertTrue(self.state(page,client)['allowed'])
        self.assertEqual(self.call(f"/api/pages/{page['id']}/responses")[0],200)
        self.assertEqual(self.data(f"/api/pages/{page['id']}/responses")['total'],0)

    def test_learning_resources_pin_versions_and_protect_draft_and_history_references(self):
        page,video=self.ready('public');file=self.upload(name='Guía.png');page=self.materials(page,[self.item(file)])
        path=f"/api/media/{file['id']}?v={file['current_version']}&page={page['slug']}&download=1"
        anon=build_opener();self.assertEqual(self.call(path,client=anon)[0],404)
        self.assertEqual(self.call('/api/assets/'+file['id'],'DELETE')[0],409)
        first=self.publish(page);self.assertEqual(self.call(path,client=anon,headers={'Range':'bytes=0-7'})[0],206)
        self.assertIn('Guía.png'.encode(),self.call('/q/'+page['slug'],client=anon)[1])
        newer=self.upload(name='Reemplazo.png',raw=editor.library.NEW_PNG,path='/api/assets/'+file['id']+'/replace')
        self.assertEqual(self.call(path,client=anon)[1],editor.library.PNG)
        self.assertEqual(self.call(path.replace(file['current_version'],newer['current_version']),client=anon)[0],404)
        draft=self.data('/api/pages')[0];self.assertEqual(draft['learning_materials']['items'][0]['version_id'],file['current_version'])
        disabled=self.materials(draft,draft['learning_materials']['items'] and [self.item(file)],enabled=False)
        self.publish(disabled);self.assertEqual(self.call(path,client=anon)[0],404)
        self.assertEqual(self.rollback(page,first['current_revision_id'])[0],200)
        self.assertEqual(self.call(path,client=anon)[0],200)
        self.assertFalse(self.data('/api/pages')[0]['learning_materials']['enabled'])

    def test_learning_range_downloads_use_current_grants_and_pause(self):
        page,video=self.ready();file=self.upload();self.materials(page,[self.item(file)]);page=self.publish(page)
        client=self.audience();url=f"/api/media/{file['id']}?v={file['current_version']}&page={page['slug']}&download=1"
        for who in (build_opener(),client,self.other):self.assertEqual(self.call(url,client=who,headers={'Range':'bytes=0-7'})[0],404)
        self.act(page,client);self.decision(page,self.records(page)['items'][0])
        self.assertEqual(self.call(url,client=client)[0],200)
        self.decision(page,self.records(page)['items'][0],'revoke','Fin')
        self.assertEqual(self.call(url,client=client,headers={'Range':'bytes=0-7'})[0],404)
        self.change(page,'pause');self.assertEqual(self.call(url)[0],404)

    def test_material_validation_conflicts_and_workspace_roles_do_not_partially_save(self):
        page=self.column();file=self.upload();foreign=self.upload(client=self.other)
        expected=page['learning_materials'];good={'expected':expected,'enabled':True,'items':[self.item(file)]}
        url=f"/api/pages/{page['id']}/learning-materials"
        for changes in ({'items':[self.item(file)]*2},{'items':[self.item(foreign)]},{'items':[self.item(file)|{'name':'\x00'}]},
                        {'items':[self.item(file)|{'version_id':'missing'}]},{'enabled':1}):
            self.assertIn(self.call(url,'POST',good|changes)[0],(400,404))
            self.assertEqual(self.data('/api/pages')[0]['learning_materials'],expected)
        self.assertEqual(self.call(url,'POST',good)[0],200)
        self.assertEqual(self.call(url,'POST',good)[0],409)
        me=self.data('/api/me')
        with server.connect() as db:db.execute("UPDATE memberships SET role='viewer' WHERE user_id=?",(me['id'],))
        self.assertEqual(self.call('/api/form-templates','POST',self.definition())[0],403)
        self.assertEqual(self.call(url,'POST',good)[0],403)
        self.assertEqual(self.call('/api/form-templates')[0],200)

    def test_old_database_upgrade_keeps_snapshots_and_default_no_materials(self):
        page,video=self.ready('public');snapshot=page['published']
        # Model the pre-batch database without modifying the published JSON.
        with server.connect() as db:
            db.execute('DROP TABLE form_template_versions');db.execute('DROP TABLE form_templates')
            db.execute('ALTER TABLE pages DROP COLUMN application_form_json');db.execute('ALTER TABLE pages DROP COLUMN learning_json')
        server.initialize();server.initialize()
        restored=self.data('/api/pages')[0]
        self.assertEqual(restored['published'],snapshot);self.assertFalse(restored['has_unpublished_changes'])
        self.assertEqual(restored['learning_materials'],{'enabled':False,'items':[]})
        self.assertTrue(server.DB.with_name(server.DB.name+'.before-forms').exists())
