import hashlib
import json
import os
import subprocess
import tempfile
import time
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

import media_processing
import server
import test_media_library as library


class ProcessingFlow(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register
    page = library.LibraryFlowTest.page

    def upload(self, raw, mime='video/webm', name='Demo.webm', path='/api/assets'):
        return self.data(path, method='POST', body=raw, headers={'Content-Type': mime, 'X-File-Name': name})

    def worker(self):
        return media_processing.Worker(server.DATA, server.DB)


class ProcessingStateTest(ProcessingFlow):
    def test_unavailable_processor_failed_job_retry_limit_and_publication_gate(self):
        asset = self.upload(b'\x1aE\xdf\xa3broken-media')
        page = self.page('Private until ready')
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
        self.assertEqual(self.call(f"/api/pages/{page['id']}/publish", 'POST', {})[0], 409)
        process = f"/api/assets/{asset['id']}/process"
        body = {'version_id': asset['current_version']}
        with patch('media_processing.tools', side_effect=media_processing.ProcessingFailure('processor_unavailable')):
            for attempt in range(1, 4):
                self.worker().run_once()
                job = self.data('/api/assets/' + asset['id'])['processing']
                self.assertEqual((job['state'], job['error_code'], job['attempts']), ('failed', 'processor_unavailable', attempt))
                self.assertEqual(self.call(process, 'POST', body, client=self.other)[0], 404)
                self.assertEqual(self.call(process, 'POST', {'version_id': 'stale'})[0], 409)
                self.assertEqual(self.call(process, 'POST', body)[0], 200 if attempt < 3 else 409)
        self.assertEqual(self.call(f"/api/media/{asset['id']}?variant=playback")[0], 404)

    def test_legacy_published_original_survives_processing_failure(self):
        raw = b'\x1aE\xdf\xa3legacy-invalid-video'
        asset = self.upload(raw)
        page = self.page('Old published page')
        legacy = {'title': page['title'], 'description': '', 'asset_ids': [asset['id']]}
        with server.connect() as db:
            db.execute("UPDATE pages SET published_json=?,state='published' WHERE id=?", (json.dumps(legacy), page['id']))
        server.initialize()
        viewer = self.call('/q/' + page['slug'])
        self.assertEqual(viewer[0], 200)
        self.assertNotIn(b'variant=playback', viewer[1])
        with patch('media_processing.tools', side_effect=media_processing.ProcessingFailure('processor_unavailable')):
            self.worker().run_once()
        self.assertEqual(self.call(f"/api/media/{asset['id']}")[1], raw)


class RealProcessingTest(ProcessingFlow):
    @classmethod
    def setUpClass(cls):
        cls.ffmpeg, cls.ffprobe = media_processing.tools()
        cls.fixtures = tempfile.TemporaryDirectory()
        folder = Path(cls.fixtures.name)
        clip = folder / 'clip.webm'
        command = [cls.ffmpeg, '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
                   '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=15', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
                   '-t', '1.2', '-c:v', 'libvpx', '-threads', '2', '-deadline', 'realtime', '-cpu-used', '8', '-c:a', 'libopus', str(clip)]
        subprocess.run(command, check=True, timeout=30, capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        cls.video = clip.read_bytes()
        audio = folder / 'clip.wav'
        with wave.open(str(audio), 'wb') as stream:
            stream.setparams((1, 2, 22050, 0, 'NONE', 'not compressed'))
            stream.writeframes(b'\0\0' * 22050)
        cls.audio = audio.read_bytes()

    @classmethod
    def tearDownClass(cls):
        cls.fixtures.cleanup()

    def process(self, asset):
        self.assertTrue(self.worker().run_once())
        current = self.data('/api/assets/' + asset['id'])
        self.assertEqual(current['processing']['state'], 'ready', current['processing'])
        return current

    def test_video_poster_transcode_metadata_private_and_published_ranges(self):
        asset = self.upload(self.video)
        self.assertEqual(asset['processing']['state'], 'queued')
        page = self.page('Video page')
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
        self.assertEqual(self.call(f"/api/pages/{page['id']}/publish", 'POST', {})[0], 409)
        ready = self.process(asset)
        self.assertGreater(ready['processing']['duration'], 1)
        self.assertEqual((ready['processing']['playback_width'], ready['processing']['playback_height']), (320, 180))
        self.assertTrue(self.call(ready['poster_url'])[1].startswith(b'\xff\xd8'))
        playback = self.call(ready['preview_url'])[1]
        self.assertEqual(playback[4:8], b'ftyp')
        self.assertEqual(hashlib.sha256((server.DATA / asset['current_version']).read_bytes()).digest(), hashlib.sha256(self.video).digest())
        self.assertEqual(self.call(ready['poster_url'], client=self.other)[0], 404)
        public = f"/api/media/{asset['id']}?v={asset['current_version']}&variant=playback"
        poster = public.replace('playback', 'poster')
        self.assertEqual(self.call(public)[0], 404)
        self.assertEqual(self.call(poster)[0], 404)
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        self.assertEqual(self.call(public, headers={'Range': 'bytes=0-31'}), (206, playback[:32]))
        self.assertEqual(self.call(poster)[0], 200)
        viewer = self.call('/q/' + page['slug'])[1]
        self.assertIn(b'variant=playback', viewer)
        self.assertIn(b'variant=poster', viewer)
        self.assertIn(b'playsinline', viewer)
        self.data(f"/api/pages/{page['id']}/pause", method='POST', body={})
        self.assertEqual(self.call(public)[0], 404)
        self.assertEqual(self.call(poster)[0], 404)

    def test_replacement_keeps_old_outputs_until_republish_and_qr_stable(self):
        asset = self.process(self.upload(self.video))
        page = self.page('Stable QR')
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        qr = self.call(f"/api/pages/{page['id']}/qr.png")[1]
        old = f"/api/media/{asset['id']}?v={asset['current_version']}&variant=playback"
        replacement = self.upload(self.video, path=f"/api/assets/{asset['id']}/replace")
        new = f"/api/media/{asset['id']}?v={replacement['current_version']}&variant=playback"
        self.assertEqual(self.call(old)[0], 200)
        self.assertEqual(self.call(new)[0], 404)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/publish", 'POST', {})[0], 409)
        self.process(replacement)
        self.assertEqual(self.call(old)[0], 200)
        self.assertEqual(self.call(new)[0], 404)
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        self.assertEqual(self.call(old)[0], 404)
        self.assertEqual(self.call(new)[0], 200)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.png")[1], qr)

    def test_audio_playback_and_expiry_protection(self):
        asset = self.process(self.upload(self.audio, mime='audio/wav', name='Audio.wav'))
        self.assertEqual(asset['processing']['playback_mime'], 'audio/mpeg')
        self.assertIsNone(asset['poster_url'])
        page = self.page('Audio page')
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        public = f"/api/media/{asset['id']}?v={asset['current_version']}&variant=playback"
        self.assertEqual(self.call(public)[0], 200)
        with server.connect() as db:
            db.execute('UPDATE users SET expires_at=? WHERE id=?', (int(time.time()) - 1, asset['owner_id']))
        self.assertEqual(self.call(public)[0], 404)
        self.assertEqual(self.call(asset['preview_url'])[0], 401)

    def test_recovery_and_version_lease_prevents_stale_worker_updates(self):
        asset = self.upload(self.video)
        worker = self.worker()
        old_job = worker.claim()
        self.assertIsNone(self.worker().claim())
        with server.connect() as db:
            db.execute('UPDATE media_jobs SET lease_until=? WHERE version_id=?', (int(time.time()) - 1, asset['current_version']))
        ready = self.process(asset)
        self.assertEqual(ready['processing']['attempts'], 2)
        with self.assertRaises(media_processing.ProcessingFailure):
            worker.update(old_job, progress=1)
        self.assertEqual(self.data('/api/assets/' + asset['id'])['processing']['progress'], 100)

    def test_corrupt_media_fails_without_publishing_or_changing_original(self):
        raw = b'\x1aE\xdf\xa3not-a-real-video'
        asset = self.upload(raw)
        self.worker().run_once()
        failed = self.data('/api/assets/' + asset['id'])
        self.assertEqual(failed['processing']['state'], 'failed')
        self.assertTrue(failed['processing']['retryable'])
        self.assertEqual(self.call(failed['original_url'])[1], raw)
        self.assertIsNone(failed['poster_url'])


if __name__ == '__main__':
    unittest.main()
