import csv
import io
import json
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import server
import test_custom_pages as design
import test_page_editor as editor


class ResponseOperationsTest(editor.PageEditorFlow):
    create_design = design.CustomPageTest.create_design
    doc = design.CustomPageTest.doc

    def setup_responses(self, count=3):
        definition = {'name': 'Product enquiry', 'title': 'Contact us', 'notice': 'Contact consent v1',
                      'fields': [{'key': 'email', 'label': 'Your email', 'type': 'email', 'required': True, 'options': []}]}
        template = self.data('/api/form-templates', method='POST', body=definition)
        code, raw = self.create_design(self.doc(f'<h2>Product enquiry</h2><section data-qrveo-form="{template["template_id"]}"></section>'), True)
        self.assertEqual(code, 201, raw)
        page = json.loads(raw)
        body = {'form_id': template['template_id'], 'revision_id': page['current_revision_id'],
                'request_id': 'response-operations-12345678', 'answers': {'email': 'first@example.test'}, 'consent': True}
        self.assertEqual(self.call('/api/public/' + page['slug'] + '/design-response', 'POST', body)[0], 200)
        with server.connect() as db:
            original = dict(db.execute('SELECT * FROM column_responses WHERE page_id=?', (page['id'],)).fetchone())
            for index in range(1, count):
                answers = {'email': f'client-{index}@example.test'}
                db.execute('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
                    VALUES(?,?,?,?,?,?,?,?)''', (page['id'], original['revision_id'], f'fixture-{index}', page['title'],
                    original['form_json'], json.dumps(answers), answers['email'].casefold(), original['consent_at']))
        return page

    def records(self, page, suffix=''):
        return self.data(f'/api/pages/{page["id"]}/responses{suffix}')

    def act(self, page, items, action='contacted', **kwargs):
        return self.call(f'/api/pages/{page["id"]}/response-action', 'POST', {'items': items, 'action': action}, **kwargs)

    def items(self, page):
        return [{key: row[key] for key in ('id', 'version')} for row in self.records(page)['items']]

    def test_aggregation_record_actions_versions_and_frozen_answers(self):
        page = self.setup_responses()
        items = self.items(page)
        before = self.records(page)['items']
        self.assertEqual(self.act(page, items)[0], 200)
        after = self.records(page)['items']
        self.assertTrue(all(row['status'] == 'contacted' and row['version'] == 2 for row in after))
        for original, updated in zip(before, after):
            for key in ('answers', 'form', 'revision_id', 'consent_at'):
                self.assertEqual(original[key], updated[key])
        self.assertEqual(self.act(page, items, 'delete')[0], 409)
        self.assertEqual(self.records(page)['total'], 3)
        self.assertEqual(self.act(page, self.items(page), 'new')[0], 200)
        self.assertEqual(self.act(page, self.items(page)[:1], 'delete')[0], 200)
        self.assertEqual(self.records(page)['total'], 2)

    def test_batch_validates_all_rows_before_any_changes(self):
        page = self.setup_responses()
        first, second, _ = self.items(page)
        ordinary = self.page('Different page')
        for items, code in [([first, {'id': 99999999, 'version': 1}], 404),
                            ([first, second | {'version': 99}], 409), ([first, first], 400)]:
            self.assertEqual(self.act(page, items)[0], code)
            self.assertTrue(all(row['status'] == 'new' and row['version'] == 1 for row in self.records(page)['items']))
        self.assertEqual(self.act(ordinary, [first])[0], 400)
        foreign_page = self.data('/api/pages', method='POST', body={'title': 'Other column', 'content_type': 'column'})
        self.assertEqual(self.act(foreign_page, [first])[0], 404)
        self.assertEqual(self.act(page, [first], client=self.other)[0], 404)

    def test_roles_cannot_read_export_or_mutate_records(self):
        page = self.setup_responses()
        items = self.items(page)
        me = self.data('/api/me')
        for role, expected in [('viewer', 403), ('editor', 403), ('admin', 200)]:
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(self.call(f'/api/pages/{page["id"]}/responses')[0], expected)
            self.assertEqual(self.call(f'/api/pages/{page["id"]}/responses.csv')[0], expected)
            self.assertEqual(self.act(page, items)[0], expected)

    def test_competing_requests_only_one_version_wins(self):
        page = self.setup_responses(1)
        items = self.items(page)
        with ThreadPoolExecutor(max_workers=2) as pool:
            codes = list(pool.map(lambda action: self.act(page, items, action)[0], ['contacted', 'new']))
        self.assertEqual(sorted(codes), [200, 409])
        self.assertEqual(self.items(page)[0]['version'], 2)

    def test_column_accepts_maximum_batch_and_legacy_single_versions(self):
        aggregation = self.setup_responses(100)
        column = self.data('/api/pages', method='POST', body={'title': 'Contacts', 'content_type': 'column'})
        with server.connect() as db:
            db.execute('UPDATE column_responses SET page_id=? WHERE page_id=?', (column['id'], aggregation['id']))
        first = self.records(column)
        remaining = self.records(column, '?before=' + str(first['next_before']))
        items = [{key: row[key] for key in ('id', 'version')} for row in first['items'] + remaining['items']]
        self.assertEqual(len(items), 100)
        self.assertEqual(self.act(column, items)[0], 200)
        single = {'id': items[0]['id'], 'expected_version': 1, 'action': 'new'}
        self.assertEqual(self.call(f'/api/pages/{column["id"]}/response-action', 'POST', single)[0], 409)
        single['expected_version'] = 2
        self.assertEqual(self.call(f'/api/pages/{column["id"]}/response-action', 'POST', single)[0], 200)
        self.assertEqual(self.records(aggregation)['total'], 0)

    def test_dates_search_state_pagination_and_csv_share_filters(self):
        page = self.setup_responses(63)
        def stamp(day):
            return int(datetime.fromisoformat(day).replace(tzinfo=timezone.utc).timestamp())
        with server.connect() as db:
            ids = [row['id'] for row in db.execute('SELECT id FROM column_responses WHERE page_id=? ORDER BY id', (page['id'],))]
            db.execute('UPDATE column_responses SET consent_at=? WHERE page_id=?', (stamp('2026-10-20'), page['id']))
            db.execute('UPDATE column_responses SET consent_at=? WHERE id=?', (stamp('2026-10-19T23:59:59'), ids[0]))
            db.execute('UPDATE column_responses SET consent_at=? WHERE id=?', (stamp('2026-10-20T23:59:59'), ids[1]))
            db.execute('UPDATE column_responses SET consent_at=? WHERE id=?', (stamp('2026-10-21'), ids[2]))
        query = '?start=2026-10-20&end=2026-10-20'
        first = self.records(page, query)
        self.assertEqual(first['total'], 61)
        second = self.records(page, query + '&before=' + str(first['next_before']))
        self.assertEqual(len(second['items']), 11)
        self.assertFalse(set(row['id'] for row in first['items']) & set(row['id'] for row in second['items']))
        code, raw = self.call(f'/api/pages/{page["id"]}/responses.csv{query}&before=1')
        self.assertEqual(code, 200)
        exported = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(len(exported), 61)
        self.assertTrue(all(row['collection_notice'] == 'Contact consent v1' for row in exported))
        item = self.items(page)[0]
        self.assertEqual(self.act(page, [item])[0], 200)
        filtered = self.records(page, query + '&search=client&status=contacted')
        self.assertEqual(filtered['total'], 1)

    def test_invalid_filters_batch_payloads_and_export_limit(self):
        page = self.setup_responses(1)
        item = self.items(page)[0]
        for items in [[], [item] * 101, [item | {'id': True}], [item | {'version': True}],
                      [item | {'version': 0}], [item | {'version': None}], [item | {'id': 2**63}], [{'id': item['id']}]]:
            self.assertEqual(self.act(page, items)[0], 400, items)
        for query in ['?start=invalid', '?end=2026-02-30', '?start=2026-10-21&end=2026-10-20', '?end=2026-1-1']:
            self.assertEqual(self.call(f'/api/pages/{page["id"]}/responses{query}')[0], 400)
            self.assertEqual(self.call(f'/api/pages/{page["id"]}/responses.csv{query}')[0], 400)
        with server.connect() as db:
            row = dict(db.execute('SELECT * FROM column_responses WHERE id=?', (item['id'],)).fetchone())
            db.executemany('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
                VALUES(?,?,?,?,?,?,?,?)''', [(page['id'], row['revision_id'], f'limit-{i}', row['title'], row['form_json'], row['answers_json'], '', row['consent_at']) for i in range(5000)])
        self.assertEqual(self.call(f'/api/pages/{page["id"]}/responses.csv')[0], 400)

    def test_migration_backs_up_old_records_without_touching_answers(self):
        page = self.setup_responses(1)
        before = self.records(page)['items'][0]
        with server.connect() as db:
            db.execute('ALTER TABLE column_responses DROP COLUMN version')
        server.initialize(); server.initialize()
        after = self.records(page)['items'][0]
        self.assertEqual(before, after)
        self.assertTrue(server.DB.with_name(server.DB.name + '.before-response-operations').exists())
        with server.connect() as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())


if __name__ == '__main__':
    unittest.main()
