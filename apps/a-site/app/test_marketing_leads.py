"""Real MySQL/Mailpit verification, isolated from the daily platform database.

Run from app: python test_marketing_leads.py [--serve]
--serve keeps the isolated HTTP fixture on 8766 for browser interaction tests.
"""
import copy
import json
import secrets
import sys
import tempfile
import threading
import time
import unittest
import uuid
from http.cookiejar import CookieJar
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, build_opener, HTTPCookieProcessor, urlopen

import server
import marketing_leads as leads
import pymysql

APP = Path(__file__).resolve().parent
ROOT = APP.parent
SERVE = '--serve' in sys.argv
if SERVE:
    sys.argv.remove('--serve')


class MarketingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory(prefix='qrveo-marketing-qa-')
        cls.data = Path(cls.folder.name)
        cls.config = json.loads((APP / 'data/marketing-leads.json').read_text())
        cls.schema = 'qrveo_marketing_qa_' + secrets.token_hex(6)
        env = dict(line.split('=', 1) for line in (APP / 'data/marketing-compose.env').read_text().splitlines() if '=' in line)
        cls.root_password = env['MYSQL_ROOT_PASSWORD']
        with cls.admin() as connection:
            with connection.cursor() as db:
                db.execute(f'CREATE DATABASE `{cls.schema}` CHARACTER SET utf8mb4')
                db.execute(f"GRANT ALL ON `{cls.schema}`.* TO 'qrveo_marketing'@'%'")
        cls.config['mysql']['database'] = cls.schema
        (cls.data / 'marketing-leads.json').write_text(json.dumps(cls.config))
        cls.instance = leads.Service(cls.config)
        cls.instance.initialize()
        leads._services[str(cls.data / 'marketing-leads.json')] = cls.instance
        cls.password = secrets.token_urlsafe(18)
        cls.email = 'owner-' + secrets.token_hex(5) + '@qa.invalid'
        cls.owner_id = cls.instance.add_operator(cls.email, cls.password, 'owner')
        server.DATA, server.DB = cls.data, cls.data / 'saas-qa.db'
        server.initialize()
        cls.http = ThreadingHTTPServer(('127.0.0.1', 8766 if SERVE else 0), server.Handler)
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.http.server_port}'
        cls.owner = cls.client()
        code, _, _ = cls.call('/platform-ops/api/login', {'email': cls.email, 'password': cls.password}, client=cls.owner)
        assert code == 200, 'QA owner login failed'
        cls.actor = cls.call('/platform-ops/api/me', client=cls.owner)[1]

    @classmethod
    def admin(cls):
        return pymysql.connect(host='127.0.0.1', port=13308, user='root', password=cls.root_password, autocommit=True)

    @staticmethod
    def client():
        return build_opener(HTTPCookieProcessor(CookieJar()))

    @classmethod
    def call(cls, path, body=None, client=None, headers=None, method=None, raw_body=False):
        headers = dict(headers or {})
        if body is not None:
            headers['Content-Type'] = 'application/json'
        request = Request(cls.base+path, data=json.dumps(body).encode() if body is not None else None,
                          headers=headers, method=method or ('POST' if body is not None else 'GET'))
        try:
            response = (client or cls.client()).open(request)
        except HTTPError as error:
            response = error
        with response:
            raw = response.read()
            try:
                value = json.loads(raw)
            except (ValueError, UnicodeDecodeError):
                value = None
            return response.status, raw if raw_body else value, dict(response.headers)

    def body(self, **changes):
        value = dict(submissionId=str(uuid.uuid4()), name='QA visitor', email='visitor@qa.invalid', whatsapp='',
                     question='QA: pregunta sobre QRVidea', locale='es-MX', source='/', consent=True, website='')
        value.update(changes)
        return value

    def test_01_anonymous_mysql_idempotency_and_notification(self):
        body = self.body(question='QA notification '+secrets.token_hex(5))
        self.assertEqual(self.call('/api/marketing-leads', body)[:2], (202, {'accepted': True}))
        self.assertEqual(self.call('/api/marketing-leads', body)[:2], (202, {'accepted': True}))
        with self.instance.db() as db:
            db.execute('SELECT id FROM marketing_leads WHERE submission_id=%s', (body['submissionId'],))
            items = db.fetchall()
        self.assertEqual(len(items), 1)
        identity = items[0]['id']
        self.instance.notify()
        with self.instance.db() as db:
            db.execute('SELECT state,attempts FROM marketing_notification_outbox WHERE lead_id=%s', (identity,))
            self.assertEqual(db.fetchone(), {'state': 'sent', 'attempts': 1})
        with urlopen('http://127.0.0.1:8026/api/v1/messages') as response:
            messages = json.load(response)
        matches = [item for item in messages['messages'] if item['Subject'] == 'QRVidea marketing lead '+identity]
        self.assertEqual(len(matches), 1, 'Mailpit must receive one actual SMTP notification')

    def test_02_validation_and_no_tenant_fields(self):
        for changes in [dict(consent=False), dict(email='', whatsapp=''), dict(whatsapp='123'), dict(email='bad'), dict(question=''), dict(tenant_id='x')]:
            self.assertEqual(self.call('/api/marketing-leads', self.body(**changes))[0], 400)
        self.assertEqual(self.call('/api/marketing-leads', self.body(email='', whatsapp='+52 55 1234 5678'))[0], 202)
        with self.instance.db() as db:
            db.execute('SHOW COLUMNS FROM marketing_leads')
            fields = {item['Field'] for item in db.fetchall()}
        self.assertFalse(fields & {'tenant_id', 'workspace_id', 'user_id'})
        self.assertEqual(set(self.call('/support-config.json')[1]), {'enabled', 'provider', 'consentVersion'})

    def test_03_public_and_saas_cannot_read(self):
        self.assertEqual(self.call('/api/marketing-leads')[0], 405)
        self.assertEqual(self.call('/platform-ops/api/leads')[0], 401)
        saas = self.client()
        self.assertEqual(self.call('/api/guest', {}, client=saas)[0], 200)
        self.assertEqual(self.call('/platform-ops/api/leads', client=saas)[0], 401)
        self.assertEqual(self.call('/platform-ops/api/operators', {}, client=saas)[0], 401)
        account = {'email': 'saas-'+secrets.token_hex(5)+'@qa.invalid', 'password': secrets.token_hex(6)+'Aa1!'}
        self.assertEqual(self.call('/api/register', account, client=saas)[0], 201)
        self.assertEqual(self.call('/api/me', client=saas)[1]['kind'], 'registered')
        self.assertEqual(self.call('/platform-ops/api/leads', client=saas)[0], 401)
        self.assertEqual(self.call('/platform-ops/api/operators', client=saas)[0], 401)
        self.assertEqual(self.call('/platform-ops/api/leads/export', {}, client=saas)[0], 401)
        self.assertEqual(self.call('/platform-ops/api/login', account, client=saas)[0], 401)
        self.assertEqual(self.call('/api/marketing-leads/anything')[0], 404)
        self.assertEqual(self.call('/platform-ops/api/login', {'email': 'ordinary@qa.invalid', 'password': self.password})[0], 401)

    def test_04_platform_roles_csrf_revocation(self):
        headers = {'X-Platform-CSRF': self.actor['csrf']}
        body = {'email': 'operator-'+secrets.token_hex(5)+'@qa.invalid', 'password': self.password}
        self.assertEqual(self.call('/platform-ops/api/operators', body, client=self.owner)[0], 403)
        self.assertEqual(self.call('/platform-ops/api/operators', body, client=self.owner, headers={**headers, 'Origin': 'https://evil.invalid'})[0], 403)
        code, record, _ = self.call('/platform-ops/api/operators', body, client=self.owner, headers=headers)
        self.assertEqual(code, 201)
        operator = self.client()
        self.assertEqual(self.call('/platform-ops/api/login', body, client=operator)[0], 200)
        actor = self.call('/platform-ops/api/me', client=operator)[1]
        self.assertEqual(actor['role'], 'marketing_operator')
        self.assertEqual(self.call('/platform-ops/api/leads', client=operator)[0], 200)
        self.assertEqual(self.call('/platform-ops/api/leads/export', {}, client=operator, headers={'X-Platform-CSRF': actor['csrf']})[0], 200)
        self.assertEqual(self.call('/platform-ops/api/operators', client=operator)[0], 403)
        self.assertEqual(self.call('/platform-ops/api/operators', body, client=operator, headers={'X-Platform-CSRF': actor['csrf']})[0], 403)
        self.assertEqual(self.call('/platform-ops/api/operators/'+record['id']+'/revoke', {}, client=self.owner, headers=headers)[0], 200)
        self.assertEqual(self.call('/platform-ops/api/leads', client=operator)[0], 401)
        self.assertEqual(self.call('/platform-ops/api/leads/export', {}, client=operator, headers={'X-Platform-CSRF': actor['csrf']})[0], 401)

    def test_05_failed_notification_preserves_data_and_retries(self):
        config = copy.deepcopy(self.config)
        config['mailpitPort'] = 1
        instance = leads.Service(config)
        body = self.body()
        instance.submit(body, 'qa-retry')
        instance.notify()
        with instance.db() as db:
            db.execute('SELECT l.id,n.state FROM marketing_leads l JOIN marketing_notification_outbox n ON l.id=n.lead_id WHERE submission_id=%s', (body['submissionId'],))
            item = db.fetchone()
        self.assertEqual(item['state'], 'retry')
        instance.retry(self.actor, item['id'])
        instance.config['mailpitPort'] = 1026
        instance.notify()
        with instance.db() as db:
            db.execute('SELECT state FROM marketing_notification_outbox WHERE lead_id=%s', (item['id'],))
            self.assertEqual(db.fetchone()['state'], 'sent')

    def test_06_rate_honeypot_and_safe_storage(self):
        for number in range(12):
            self.instance.submit(self.body(website='bot'), 'qa-bot')
        with self.assertRaises(leads.LeadError) as caught:
            self.instance.submit(self.body(), 'qa-bot')
        self.assertEqual(caught.exception.status, 429)
        malicious = '<img src=x onerror=alert(1)>'
        body = self.body(question=malicious)
        self.instance.submit(body, 'qa-xss')
        with self.instance.db() as db:
            db.execute('SELECT question FROM marketing_leads WHERE submission_id=%s', (body['submissionId'],))
            self.assertEqual(db.fetchone()['question'], malicious)

    def test_07_follow_up_filter_logout_and_secret_files(self):
        headers = {'X-Platform-CSRF': self.actor['csrf']}
        rows = self.call('/platform-ops/api/leads', client=self.owner)[1]['rows']
        identity = rows[0]['id']
        self.assertEqual(self.call('/platform-ops/api/leads/'+identity+'/status', {'status':'contacted'}, client=self.owner, headers=headers)[0], 200)
        filtered = self.call('/platform-ops/api/leads?status=contacted', client=self.owner)[1]['rows']
        self.assertTrue(any(row['id'] == identity for row in filtered))
        self.assertTrue(all(row['status'] == 'contacted' for row in filtered))
        for path in ['/data/marketing-leads.json','/data/marketing-compose.env','/marketing_leads/schema.sql']:
            self.assertEqual(self.call(path)[0], 404)
        client = self.client()
        result = self.call('/platform-ops/api/login', {'email':self.email,'password':self.password}, client=client)
        cookie = result[2]['Set-Cookie']
        self.assertIn('HttpOnly', cookie)
        self.assertIn('SameSite=Strict', cookie)
        self.assertIn('Path=/platform-ops', cookie)
        actor = self.call('/platform-ops/api/me', client=client)[1]
        self.assertEqual(self.call('/platform-ops/api/logout', {}, client=client, headers={'X-Platform-CSRF':actor['csrf']})[0], 200)
        self.assertEqual(self.call('/platform-ops/api/leads', client=client)[0], 401)

    def test_08_contact_dates_status_and_export(self):
        import csv
        import io
        from urllib.parse import urlencode
        headers = {'X-Platform-CSRF': self.actor['csrf']}
        identities = []
        contact = 'filter-'+secrets.token_hex(4)+'@qa.invalid'
        question = '=HYPERLINK("https://invalid.example","test")\nConsulta, 中文'
        for index, when in enumerate([1700000000, 1700000100, 1700000200]):
            body = self.body(email=contact, whatsapp='+525512345678', question=question, name='QA filters')
            self.instance.submit(body, 'filter-'+str(index))
            with self.instance.db() as db:
                db.execute('UPDATE marketing_leads SET created_at=%s WHERE submission_id=%s', (when, body['submissionId']))
                db.execute('SELECT id FROM marketing_leads WHERE submission_id=%s', (body['submissionId'],))
                identities.append(db.fetchone()['id'])
        path = '/platform-ops/api/leads/' + identities[1] + '/status'
        self.assertEqual(self.call(path, {'status': 'resolved'}, client=self.owner, headers=headers)[0], 200)
        filters = {'contact':contact.upper(),'since':1700000100,'until':1700000200,'status':'resolved'}
        result = self.call('/platform-ops/api/leads?'+urlencode(filters), client=self.owner)
        self.assertEqual(result[0], 200)
        self.assertEqual([row['id'] for row in result[1]['rows']], [identities[1]])
        # An inclusive start and exclusive end avoid double-counting at date boundaries.
        self.assertEqual(self.call('/platform-ops/api/leads?'+urlencode({'contact':contact,'since':1700000000,'until':1700000100}), client=self.owner)[1]['total'], 1)
        self.assertGreaterEqual(self.call('/platform-ops/api/leads?'+urlencode({'contact':'+52 (55) 1234-5678'}), client=self.owner)[1]['total'], 3)
        self.assertEqual(self.call('/platform-ops/api/leads?contact=%25', client=self.owner)[1]['total'], 0)
        for invalid in [{'since':'bad'},{'since':20,'until':10},{'until':-1},{'status':'closed'},{'contact':'x'*255},{'tenant_id':'x'}]:
            self.assertEqual(self.call('/platform-ops/api/leads?'+urlencode(invalid), client=self.owner)[0], 400)
            self.assertEqual(self.call('/platform-ops/api/leads/export', invalid, client=self.owner, headers=headers)[0], 400)
        self.assertEqual(self.call('/platform-ops/api/leads/export', {})[0], 401)
        self.assertEqual(self.call('/platform-ops/api/leads/export', {}, client=self.owner)[0], 403)
        self.assertEqual(self.call('/platform-ops/api/leads/export', {}, client=self.owner, headers={**headers,'Origin':'https://evil.invalid'})[0], 403)
        code, data, response_headers = self.call('/platform-ops/api/leads/export', filters, client=self.owner, headers=headers, raw_body=True)
        self.assertEqual(code, 200)
        self.assertEqual(response_headers['Cache-Control'], 'no-store')
        self.assertIn('attachment;', response_headers['Content-Disposition'])
        self.assertTrue(data.startswith(b'\xef\xbb\xbf'))
        rows = list(csv.reader(io.StringIO(data.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[1][0], identities[1])
        self.assertEqual(rows[1][3], "'+525512345678")
        self.assertEqual(rows[1][4], "'"+question)
        self.assertEqual(rows[1][6], 'resolved')
        self.assertTrue(rows[1][7].endswith('+00:00'))
        with self.instance.db() as db:
            db.execute("SELECT COUNT(*) AS total FROM marketing_audit WHERE action='leads.export'")
            self.assertGreater(db.fetchone()['total'], 0)

    def test_09_legacy_status_migration_preserves_lead(self):
        body = self.body()
        self.instance.submit(body, 'qa-migrate')
        with self.instance.db() as db:
            db.execute("UPDATE marketing_leads SET status='closed' WHERE submission_id=%s", (body['submissionId'],))
        self.instance.initialize()
        self.instance.initialize()
        with self.instance.db() as db:
            db.execute('SELECT status,question FROM marketing_leads WHERE submission_id=%s', (body['submissionId'],))
            self.assertEqual(db.fetchone(), {'status':'resolved','question':body['question']})

    def test_10_export_includes_results_beyond_current_page(self):
        import csv
        import io
        from urllib.parse import urlencode
        contact = 'pagination-'+secrets.token_hex(4)+'@qa.invalid'
        identities = [str(uuid.uuid4()) for _ in range(51)]
        with self.instance.db() as db:
            db.executemany('INSERT INTO marketing_leads (id,submission_id,name,email,whatsapp,question,locale,source_path,consent_version,status,created_at,updated_at) '
                           'VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                           [(identity,identity,'QA pagination',contact,'','QA page boundary','es-MX','/',leads.CONSENT,'new',1700000000,1700000000) for identity in identities])
            db.executemany("INSERT INTO marketing_notification_outbox (lead_id,state,attempts,next_attempt_at,last_error) VALUES(%s,'sent',1,0,'')", [(identity,) for identity in identities])
        try:
            result = self.call('/platform-ops/api/leads?'+urlencode({'contact':contact}), client=self.owner)[1]
            self.assertEqual(result['total'], 51)
            self.assertEqual(len(result['rows']), 50)
            second = self.call('/platform-ops/api/leads?'+urlencode({'contact':contact,'offset':50}), client=self.owner)[1]
            self.assertEqual(len(second['rows']), 1)
            code, data, _ = self.call('/platform-ops/api/leads/export', {'contact':contact}, client=self.owner,
                                      headers={'X-Platform-CSRF':self.actor['csrf']}, raw_body=True)
            self.assertEqual(code, 200)
            rows = list(csv.reader(io.StringIO(data.decode('utf-8-sig'))))
            self.assertEqual(len(rows), 52)
            self.assertEqual({row[0] for row in rows[1:]}, set(identities))
        finally:
            with self.instance.db() as db:
                db.executemany('DELETE FROM marketing_notification_outbox WHERE lead_id=%s', [(identity,) for identity in identities])
                db.executemany('DELETE FROM marketing_leads WHERE id=%s', [(identity,) for identity in identities])

    @classmethod
    def tearDownClass(cls):
        if SERVE:
            with cls.instance.db() as db:
                db.execute('DELETE FROM marketing_rate_limits')
            cls.instance.start()
            # Test-only credentials, never served by the application. Removed when this process exits cleanly.
            runtime = ROOT / 'outputs/marketing-qa/runtime.json'
            runtime.parent.mkdir(exist_ok=True)
            runtime.write_text(json.dumps({'base': cls.base, 'email': cls.email, 'password': cls.password}))
            print('Isolated browser QA ready on http://127.0.0.1:8766; press Ctrl+C to clean up.', flush=True)
            stopfile = runtime.with_name('stop')
            stopfile.unlink(missing_ok=True)
            try:
                while not stopfile.exists():
                    time.sleep(1)
            except KeyboardInterrupt:
                pass
            stopfile.unlink(missing_ok=True)
            runtime.unlink(missing_ok=True)
        cls.http.shutdown()
        cls.http.server_close()
        leads.stop()
        with cls.admin() as connection:
            with connection.cursor() as db:
                if not cls.schema.startswith('qrveo_marketing_qa_') or len(cls.schema) != len('qrveo_marketing_qa_')+12:
                    raise RuntimeError('Refusing to drop unexpected schema')
                db.execute(f'DROP DATABASE `{cls.schema}`')
                db.execute(f"REVOKE ALL PRIVILEGES ON `{cls.schema}`.* FROM 'qrveo_marketing'@'%'")
        cls.folder.cleanup()


if __name__ == '__main__':
    unittest.main(verbosity=2)
