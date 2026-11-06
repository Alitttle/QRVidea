import csv
import io
import json
import unittest
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import server
import test_response_operations as records
import test_page_editor as editor


class WorkspaceResponsesTest(editor.PageEditorFlow):
    setup_responses = records.ResponseOperationsTest.setup_responses
    create_design = records.ResponseOperationsTest.create_design
    doc = records.ResponseOperationsTest.doc

    def inbox(self, query='', **kwargs):
        return self.data('/api/responses' + query, **kwargs)

    def action(self, items, action='contacted', **kwargs):
        return self.call('/api/response-action', 'POST', {'action': action, 'items': items}, **kwargs)

    def two_sources(self, count=2):
        first = self.setup_responses(count)
        second = self.setup_responses(2)
        column = self.data('/api/pages', method='POST', body={'title': 'Training contacts', 'content_type': 'column'})
        with server.connect() as db:
            db.execute('UPDATE column_responses SET page_id=? WHERE page_id=?', (column['id'], second['id']))
            db.execute('UPDATE pages SET title=?,archived_at=1 WHERE id=?', ('Renamed training', column['id']))
        return first, column

    def test_cross_page_cursor_sources_templates_and_original_snapshots(self):
        first, column = self.two_sources(52)
        result = self.inbox()
        self.assertEqual(result['total'], 54)
        self.assertEqual(len(result['items']), 50)
        self.assertEqual(len(result['sources']['pages']), 2)
        self.assertEqual(len(result['sources']['forms']), 2)
        latest = result['items'][0]
        self.assertEqual(latest['source']['id'], column['id'])
        self.assertEqual(latest['source']['title'], 'Renamed training')
        self.assertEqual(latest['source']['archived_at'], 1)
        self.assertEqual(latest['title'], 'New design')
        tail = self.inbox('?before=' + str(result['next_before']))
        self.assertEqual(len(tail['items']), 4)
        self.assertFalse({r['id'] for r in tail['items']} & {r['id'] for r in result['items']})
        template = latest['form']['template_id']
        filtered = self.inbox('?template_id=' + template)
        self.assertEqual(filtered['total'], 2)
        self.assertTrue(all(row['source']['id'] == column['id'] for row in filtered['items']))
        self.assertEqual(self.inbox('?page_id=' + first['id'])['total'], 52)
        self.assertEqual(self.inbox('?page_id=' + first['id'] + '&template_id=' + template)['total'], 0)

    def test_csv_and_basic_forms_keep_sources_and_spreadsheet_safety(self):
        first, column = self.two_sources()
        with server.connect() as db:
            db.execute('UPDATE pages SET title=? WHERE id=?', ('=unsafe page', column['id']))
            form = {'title': 'Basic', 'notice': 'Original consent', 'fields': []}
            db.execute('UPDATE column_responses SET form_json=?,status=? WHERE page_id=?', (json.dumps(form), 'contacted', column['id']))
        query = '?template_id=__legacy__&status=contacted'
        result = self.inbox(query)
        self.assertEqual(result['total'], 2)
        self.assertIn('__legacy__', [form['id'] for form in result['sources']['forms']])
        code, raw = self.call('/api/responses.csv' + query + '&before=1')
        self.assertEqual(code, 200)
        rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(row['source_page_id'] == column['id'] and row['source_page_title'] == "'=unsafe page" for row in rows))
        self.assertTrue(all(row['collection_notice'] == 'Original consent' and row['source_archived'] == 'True' for row in rows))
        # A removed template filter remains usable and returns an empty inbox.
        self.assertEqual(self.inbox('?template_id=unknown')['total'], 0)

    def test_workspace_permissions_scope_and_atomic_batch(self):
        first, column = self.two_sources()
        rows = self.inbox()['items']
        items = [{'id': row['id'], 'version': row['version']} for row in rows]
        self.assertEqual(self.inbox(client=self.other)['total'], 0)
        self.assertEqual(self.call('/api/responses?page_id=' + first['id'], client=self.other)[0], 404)
        self.assertEqual(self.action(items, client=self.other)[0], 404)
        foreign = self.data('/api/pages', method='POST', body={'title': 'Foreign contacts', 'content_type': 'column'}, client=self.other)
        with server.connect() as db:
            original = dict(db.execute('SELECT * FROM column_responses LIMIT 1').fetchone())
            inserted = db.execute('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
                VALUES(?,?,?,?,?,?,?,?)''', (foreign['id'], original['revision_id'], 'foreign', 'Private source', original['form_json'], original['answers_json'], 'private', original['consent_at'])).lastrowid
        self.assertEqual(self.action([items[0], {'id': inserted, 'version': 1}])[0], 404)
        self.assertEqual(self.action(items[:-1] + [items[-1] | {'version': 99}])[0], 409)
        self.assertTrue(all(row['version'] == 1 and row['status'] == 'new' for row in self.inbox()['items']))
        self.assertEqual(self.action(items)[0], 200)
        self.assertTrue(all(row['version'] == 2 and row['status'] == 'contacted' for row in self.inbox()['items']))
        self.assertEqual(self.action(items, 'delete')[0], 409)
        fresh = [{'id': row['id'], 'version': row['version']} for row in self.inbox()['items']]
        self.assertEqual(self.action(fresh, 'delete')[0], 200)
        self.assertEqual(self.inbox()['total'], 0)
        self.assertEqual(self.inbox()['sources'], {'pages': [], 'forms': []})
        anonymous = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call('/api/responses', client=anonymous)[0], 401)
        self.assertEqual(self.call('/api/responses.csv', client=anonymous)[0], 401)
        self.assertEqual(self.action(items, client=anonymous)[0], 401)
        self.data('/api/guest', method='POST', body={}, client=anonymous)
        self.assertEqual(self.call('/api/responses', client=anonymous)[0], 403)
        self.assertEqual(self.action(items, client=anonymous)[0], 403)
        me = self.data('/api/me')
        for role, expected in [('viewer', 403), ('editor', 403), ('admin', 200)]:
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(self.call('/api/responses')[0], expected)
            self.assertEqual(self.call('/api/responses.csv')[0], expected)
            self.assertEqual(self.action([{'id': 1, 'version': 1}])[0], 404 if expected == 200 else expected)

    def test_validation_dates_search_export_limit_and_unknown_filters(self):
        first = self.setup_responses(3)
        for query in ['?status=bad', '?before=0', '?start=2026-02-30', '?start=2026-10-29&end=2026-10-28',
                      '?page_id=x&page_id=y', '?other=x', '?template_id=' + 'x' * 101]:
            self.assertEqual(self.call('/api/responses' + query)[0], 400, query)
        self.assertEqual(self.inbox('?search=client-1')['total'], 1)
        self.assertEqual(self.call('/api/response-action', 'POST', {'action': 'contacted', 'id': 1})[0], 400)
        with server.connect() as db:
            source = dict(db.execute('SELECT * FROM column_responses LIMIT 1').fetchone())
            db.executemany('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
                VALUES(?,?,?,?,?,?,?,?)''', [(first['id'], source['revision_id'], 'limit-' + str(i), source['title'], source['form_json'], source['answers_json'], 'limit', source['consent_at']) for i in range(5000)])
        self.assertEqual(self.call('/api/responses.csv')[0], 400)
        self.assertEqual(self.call('/api/responses.csv?search=client-1')[0], 200)


if __name__ == '__main__':
    unittest.main()
