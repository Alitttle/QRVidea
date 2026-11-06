import json
import unittest
from pathlib import Path

import custom_pages
import server
from test_page_editor import PageEditorFlow
from test_page_builder import PageBuilderTest


class CustomPageTest(PageEditorFlow):
    create_design=PageBuilderTest.create_design

    def doc(self,markup='<h2>Tea workshop</h2>',css='h2{color:#064e3b}'):
        return {'schema':2,'locales':{'es-MX':{'html':markup,'css':css,'project':{'pages':[{'frames':[{'component':{'type':'wrapper','components':[{'tagName':'h2','type':'text','content':'Tea workshop'}]}}]}]}}}}

    def test_direct_draft_publish_frozen_media_and_legacy_coexist(self):
        asset=self.upload()
        doc=self.doc(f'<h2>Product</h2><img src="/api/assets/{asset["id"]}/preview?v={asset["current_version"]}"><img data-cp-qrcode-img="1" src="/preset-placeholder.svg">')
        status,raw=self.create_design(doc)
        self.assertEqual(status,201,raw);page=json.loads(raw)
        self.assertEqual([a['id'] for a in page['assets']],[asset['id']])
        self.assertEqual(self.call('/q/'+page['slug'])[0],404)
        result=self.data(f'/api/pages/{page["id"]}/builder-publish',method='POST',body={'document':page['builder'],'title':'Workshop','expected_version':page['builder_version']})
        html=self.call('/q/'+page['slug'])[1].decode()
        self.assertIn(f'/api/media/{asset["id"]}?v={asset["current_version"]}',html)
        self.assertNotIn('/api/assets/',html)
        self.assertIn('data:image/svg+xml;base64,',html)
        self.assertIn('/custom-page/runtime.js',html)
        self.assertEqual(result['builder']['schema'],2)
        with self.client.open(self.base+'/q/'+page['slug']) as response:
            self.assertIn("script-src 'self'",response.headers['Content-Security-Policy'])
            self.assertNotIn('unsafe-eval',response.headers['Content-Security-Policy'])

    def test_import_removes_executable_html_css_and_project_scripts(self):
        doc=self.doc('<h2 onclick="alert(1)">Safe</h2><script>alert(1)</script><iframe srcdoc="evil"></iframe><img src="https://evil.invalid/pixel" onerror="evil()"><a href="javascript:evil()">X</a>','@import "https://evil.invalid/x";h2{color:red;background:url(https://evil.invalid/x);width:expression(evil());} @media(max-width:400px){h2{font-size:20px}}')
        doc['locales']['es-MX']['project']['script']='evil()'
        doc['locales']['es-MX']['project']['pages'][0]['frames'][0]['component']['components'][0].update({'script':'evil()','attributes':{'onclick':'evil()','srcdoc':'evil()','style':'background:url(https://evil.invalid/x);color:red;'}})
        clean=self.data('/api/custom-page/validate',method='POST',body={'document':doc})
        raw=json.dumps(clean)
        self.assertNotIn('onclick',raw);self.assertNotIn('srcdoc',raw);self.assertNotIn('"script"',raw)
        self.assertNotIn('evil.invalid',raw);self.assertNotIn('expression(',raw)
        self.assertIn('@media',raw);self.assertIn('font-size',raw)
        self.assertNotIn('<script',clean['locales']['es-MX']['html'])

    def test_foreign_references_rejected_without_creating_page(self):
        foreign=self.upload(client=self.other)
        before=self.data('/api/pages')
        status,raw=self.create_design(self.doc(f'<img src="/api/assets/{foreign["id"]}/preview">'))
        self.assertEqual(status,404,raw);self.assertEqual(self.data('/api/pages'),before)
        self.assertEqual(self.create_design(self.doc(''),True)[0],400)

    def test_forms_submit_retry_and_response_authorization(self):
        definition={'name':'Contact','title':'Book a workshop','notice':'Consent to contact','fields':[{'key':'email','label':'Email','type':'email','required':True,'options':[]}]}
        form=self.data('/api/form-templates',method='POST',body=definition)
        identifier=form['template_id']
        status,raw=self.create_design(self.doc(f'<section data-qrveo-form="{identifier}"></section><p>Booking</p>'),True)
        self.assertEqual(status,201,raw);page=json.loads(raw)
        body={'form_id':identifier,'revision_id':page['current_revision_id'],'request_id':'test-request-123456789','answers':{'email':'client@example.com'},'consent':True}
        path='/api/public/'+page['slug']+'/design-response'
        self.assertEqual(self.call(path,method='POST',body=body)[0],200)
        self.assertEqual(self.call(path,method='POST',body=body)[0],200)
        rows=self.data(f'/api/pages/{page["id"]}/responses')
        self.assertEqual(rows['total'],1)
        self.assertEqual(rows['items'][0]['answers'],body['answers'])
        self.assertEqual(self.call(f'/api/pages/{page["id"]}/responses',client=self.other)[0],404)
        self.assertEqual(self.call(path,method='POST',body=body|{'consent':False})[0],400)
        self.assertEqual(self.call(path,method='POST',body=body|{'revision_id':'stale'})[0],409)

    def test_reference_catalogue_and_closed_static_routes(self):
        catalog=json.loads(self.call('/custom-page/catalogue.json')[1])
        for locale in custom_pages.LANGUAGES:
            self.assertEqual(len(catalog[locale]['presets']),11)
            self.assertEqual(sum(len(group) for group in catalog[locale]['presets'].values()),299)
            self.assertEqual(len(catalog[locale]['templates']),35)
        self.assertEqual(self.call('/custom-page/reference/source-manifest.json')[0],404)
        self.assertEqual(self.call('/custom-page/../server.py')[0],404)
        self.assertEqual(self.call('/custom-page')[0],200)

    def test_template_locale_keys_match_source_ids(self):
        catalog=json.loads(self.call('/custom-page/catalogue.json')[1])
        packs=Path(__file__).parent/'custom-page/reference/intl/locales/custom_page_templates/packs'
        for locale,pack in (('es-MX','es_ES'),('en','en_US'),('zh-CN','zh_CN')):
            source=json.loads((packs/(pack+'.json')).read_text(encoding='utf-8'))['custom_page_templates']['items']
            for template in catalog[locale]['templates']:
                self.assertEqual(template['name'],source[template['id']]['name'])
                self.assertEqual(template['description'],source[template['id']]['description'])
        self.assertIn('Product Manual QR Page',catalog['en']['templates'][0]['html'])
        self.assertIn('产品说明书二维码',catalog['zh-CN']['templates'][0]['html'])
        self.assertNotEqual(catalog['en']['templates'][0]['html'],catalog['zh-CN']['templates'][0]['html'])

    def test_unbound_business_blocks_can_be_drafted_but_not_published(self):
        status,raw=self.create_design(self.doc('<section class="cp-viewer-form">Choose form</section>'))
        self.assertEqual(status,201,raw);page=json.loads(raw)
        result,raw=self.call(f'/api/pages/{page["id"]}/builder-publish',method='POST',body={'document':page['builder'],'title':'Unbound','expected_version':page['builder_version']})
        self.assertEqual(result,400,raw)
        self.assertEqual(json.loads(raw)['code'],'builderBindingRequired')
        custom_pages.require_bound(self.doc('<div class="polyv-video-wrapper"><video src="/api/media/one"></video></div>'))
        with self.assertRaises(custom_pages.LibraryError):custom_pages.require_bound(self.doc('<div class="cp-vw__clip"><img src="/logo.png"></div>'))

if __name__=='__main__':unittest.main()
