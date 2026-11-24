import csv
import io
import json
import time
import unittest
import zipfile
from http.cookiejar import CookieJar
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, build_opener

from PIL import Image
from pypdf import PdfReader

import server
import test_media_library as library


class QrExportTest(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register

    def published(self, title='Catálogo México', client=None):
        page = self.data('/api/pages', method='POST', body={'title': title}, client=client)
        self.data('/api/pages/' + page['id'] + '/assets', method='POST', body=library.PNG,
                  headers={'Content-Type': 'image/png', 'X-File-Name': 'catalog.png'}, client=client)
        self.data('/api/pages/' + page['id'] + '/publish', method='POST', body={}, client=client)
        return next(item for item in self.data('/api/pages', client=client) if item['id'] == page['id'])

    def export(self, ids, format='zip', **options):
        return self.call('/api/qr/export', 'POST', {'ids': ids, 'format': format, **options})

    def test_png_sizes_colors_and_opaque_quiet_zone_match_stable_matrix(self):
        page = self.published()
        matrix = server.qr_matrix(page['public_url'])
        for size in (1024, 2048):
            status, raw = self.call(f"/api/pages/{page['id']}/qr.png?styled=1&size={size}")
            self.assertEqual(status, 200)
            image = Image.open(io.BytesIO(raw))
            self.assertEqual((image.size, image.mode), ((size, size), 'RGB'))
            self.assertEqual(image.getpixel((0, 0)), (255, 255, 255))
            n = len(matrix)
            for y, row in enumerate(matrix):
                for x, on in enumerate(row):
                    self.assertEqual(image.getpixel((int((x + .5) * size / n), int((y + .5) * size / n))),
                                     (6, 78, 59) if on else (255, 255, 255))
        before = self.call(f"/api/pages/{page['id']}/qr.svg?styled=1")[1]
        self.data('/api/pages/' + page['id'], method='PUT', body={'title': 'Actualizado'})
        self.data('/api/pages/' + page['id'] + '/publish', method='POST', body={})
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.svg?styled=1")[1], before)

    def test_pdf_physical_paper_and_batch_pages(self):
        pages = [self.published('Uno'), self.published('Dos')]
        for paper, width, height in (('A4', 210, 297), ('Carta', 215.9, 279.4)):
            status, raw = self.export([p['id'] for p in pages], 'pdf', paper=paper, mm=50, copies=4)
            self.assertEqual(status, 200, raw[:100])
            pdf = PdfReader(io.BytesIO(raw))
            self.assertEqual(len(pdf.pages), 2)
            self.assertAlmostEqual(float(pdf.pages[0].mediabox.width), width * 72 / 25.4, delta=.01)
            self.assertAlmostEqual(float(pdf.pages[0].mediabox.height), height * 72 / 25.4, delta=.01)
            self.assertIn(pages[0]['slug'], pdf.pages[0].extract_text())
            self.assertNotIn(b'/Subtype /Image', raw)  # QR is vector geometry, not an embedded screenshot.

    def test_zip_and_csv_have_only_selected_pages_and_safe_titles(self):
        first, second = self.published('=1+1'), self.published('Privado')
        status, raw = self.export([first['id']])
        self.assertEqual(status, 200)
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            self.assertEqual(set(archive.namelist()), {f"qrvidea-{first['slug']}.png", f"qrvidea-{first['slug']}.svg"})
        status, raw = self.export([first['id']], 'csv', color='invalid style does not affect CSV')
        self.assertEqual(status, 200)
        rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['title'], "'=1+1")
        self.assertEqual(rows[0]['public_url'], first['public_url'])
        self.assertNotIn(second['id'].encode(), raw)

    def test_invalid_contrast_sizes_and_layout_reject_without_binary_export(self):
        page = self.published()
        for options in ({'color': '#ffffff'}, {'color': 'url(x)'}, {'color': '#888888'}, {'size': 99999},
                        {'size': 'bad'}, {'paper': 'bad'}, {'copies': 16}):
            self.assertEqual(self.export([page['id']], **options)[0], 400, options)
            self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.png?" + urlencode({'styled': 1, **options}))[0], 400)
        self.assertEqual(self.export([page['id']], 'pdf', copies=9, mm=100)[0], 400)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.png?styled=1&copies=9&mm=100")[0], 200)

    def test_cross_workspace_drafts_and_partial_selection_never_leak(self):
        own, other = self.published(), self.published('Other', client=self.other)
        draft = self.data('/api/pages', method='POST', body={'title': 'Draft'})
        for ids in ([other['id']], [own['id'], other['id']], [draft['id']], [own['id'], draft['id']]):
            status, raw = self.export(ids)
            self.assertEqual(status, 404)
            self.assertNotIn(b'PK\x03\x04', raw)
        self.assertEqual(self.call(f"/api/pages/{own['id']}/qr.pdf?styled=1", client=self.other)[0], 404)
        self.assertEqual(self.call('/api/qr/export', 'POST', {'ids': [own['id']]}, headers={'Origin': 'https://outside.test'})[0], 403)

    def test_selection_limits_guest_expiry_and_read_only_role(self):
        page = self.published()
        for ids in ([], [page['id']] * 2, ['x'] * 51, [None], 'not a list'):
            self.assertEqual(self.export(ids)[0], 400)
        self.assertEqual(self.call('/api/qr/export', 'POST', {'ids': [page['id']], 'format': 'exe'})[0], 400)
        with server.connect() as db:
            owner = db.execute("SELECT id FROM users WHERE email='owner@example.test'").fetchone()[0]
            db.execute("UPDATE memberships SET role='viewer' WHERE user_id=?", (owner,))
        self.assertEqual(self.export([page['id']])[0], 200)
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        trial = self.published('Trial', client=guest)
        me = self.data('/api/me', client=guest)
        with server.connect() as db:
            db.execute('UPDATE users SET expires_at=? WHERE id=?', (int(time.time()) - 1, me['id']))
        self.assertEqual(self.call('/api/qr/export', 'POST', {'ids': [trial['id']]}, client=guest)[0], 401)
        self.assertEqual(self.call(f"/api/pages/{trial['id']}/qr.pdf?styled=1", client=guest)[0], 401)


if __name__ == '__main__':
    unittest.main()
