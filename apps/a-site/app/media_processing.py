"""Durable media jobs. One local worker; immutable outputs belong to file versions."""

import ctypes
import json
import math
import os
import re
import secrets
import shutil
import sqlite3
import subprocess
import threading
import time
from contextlib import contextmanager
from pathlib import Path

MAX_DURATION = 3600
MAX_OUTPUT_BYTES = 250 * 1024 * 1024


class ProcessingFailure(Exception):
    pass


def initialize(db):
    db.execute('''CREATE TABLE IF NOT EXISTS media_jobs (
        version_id TEXT PRIMARY KEY REFERENCES asset_versions(id),
        state TEXT NOT NULL DEFAULT 'queued', progress INTEGER NOT NULL DEFAULT 0,
        attempts INTEGER NOT NULL DEFAULT 0, error_code TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}', worker_id TEXT, lease_until INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )''')
    db.execute("INSERT OR IGNORE INTO media_jobs(version_id) SELECT id FROM asset_versions WHERE kind IN ('video','audio')")


def enqueue(db, version_id, kind):
    if kind in ('video', 'audio'):
        db.execute('INSERT OR IGNORE INTO media_jobs(version_id) VALUES(?)', (version_id,))


def info(db, version_id):
    row = db.execute('SELECT * FROM media_jobs WHERE version_id=?', (version_id,)).fetchone()
    if not row:
        return None
    return {'version_id': version_id, 'state': row['state'], 'progress': row['progress'],
            'attempts': row['attempts'], 'error_code': row['error_code'],
            'retryable': row['state'] == 'failed' and row['attempts'] < 3,
            **json.loads(row['metadata_json'])}


def assert_ready(db, assets):
    from media_library import LibraryError
    for asset in assets:
        if asset['kind'] in ('video', 'audio'):
            job = info(db, asset['current_version'])
            if not job or job['state'] != 'ready':
                raise LibraryError(409, 'errorMediaNotReady')


def retry(db, asset, version_id):
    from media_library import LibraryError
    if version_id != asset['current_version']:
        raise LibraryError(409, 'errorMediaVersionChanged')
    job = info(db, version_id)
    if not job or not job['retryable']:
        raise LibraryError(409, 'errorMediaRetry')
    db.execute("UPDATE media_jobs SET state='queued',progress=0,error_code=NULL,worker_id=NULL,lease_until=0,updated_at=CURRENT_TIMESTAMP WHERE version_id=?", (version_id,))
    return info(db, version_id)


def output_folder(root, version_id):
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,80}', version_id):
        raise ProcessingFailure('invalid_media')
    return Path(root) / 'derived' / version_id


def variant(root, db, version, name):
    if name not in ('playback', 'poster'):
        return None
    job = info(db, version['id'])
    if not job or job['state'] != 'ready' or (name == 'poster' and version['kind'] != 'video'):
        return None
    filename, mime = ('poster.jpg', 'image/jpeg') if name == 'poster' else (
        ('playback.mp4', 'video/mp4') if version['kind'] == 'video' else ('playback.mp3', 'audio/mpeg'))
    path = output_folder(root, version['id']) / filename
    return (path, mime) if path.is_file() else None


def tools():
    result = []
    for name in ('ffmpeg', 'ffprobe'):
        configured = os.getenv('QRVEO_' + name.upper())
        candidates = sorted((Path(__file__).parent / 'tools' / 'ffmpeg').glob('*/bin/' + name + '.exe'))
        path = configured or (str(candidates[-1]) if candidates else shutil.which(name))
        if not path or not Path(path).is_file():
            raise ProcessingFailure('processor_unavailable')
        result.append(str(Path(path).resolve()))
    return result


def windows_job(process):
    """Bound native memory; kill encoder children if this server is stopped forcibly."""
    if os.name != 'nt':
        return None
    from ctypes import wintypes
    class Limits(ctypes.Structure):
        _fields_ = [('process_time', ctypes.c_longlong), ('job_time', ctypes.c_longlong),
                    ('flags', wintypes.DWORD), ('minimum', ctypes.c_size_t), ('maximum', ctypes.c_size_t),
                    ('active', wintypes.DWORD), ('affinity', ctypes.c_size_t),
                    ('priority', wintypes.DWORD), ('scheduling', wintypes.DWORD)]
    class Counters(ctypes.Structure):
        _fields_ = [(name, ctypes.c_ulonglong) for name in ('read_ops', 'write_ops', 'other_ops', 'read_bytes', 'write_bytes', 'other_bytes')]
    class Extended(ctypes.Structure):
        _fields_ = [('basic', Limits), ('io', Counters), ('process_memory', ctypes.c_size_t),
                    ('job_memory', ctypes.c_size_t), ('peak_process', ctypes.c_size_t), ('peak_job', ctypes.c_size_t)]
    kernel = ctypes.WinDLL('kernel32', use_last_error=True)
    kernel.CreateJobObjectW.restype = wintypes.HANDLE
    kernel.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    kernel.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    kernel.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    handle = kernel.CreateJobObjectW(None, None)
    limits = Extended()
    limits.basic.flags = 0x2000 | 0x100  # KILL_ON_JOB_CLOSE | PROCESS_MEMORY
    limits.process_memory = 768 * 1024 * 1024
    if not handle or not kernel.SetInformationJobObject(handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)) or not kernel.AssignProcessToJobObject(handle, wintypes.HANDLE(process._handle)):
        if handle:
            kernel.CloseHandle(handle)
        raise ProcessingFailure('processor_unavailable')
    return lambda: kernel.CloseHandle(handle)


@contextmanager
def connect(path):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    try:
        with db:
            yield db
    finally:
        db.close()


class Worker:
    def __init__(self, root, database):
        self.root, self.database = Path(root), Path(database)
        self.stopping = threading.Event()
        self.thread = threading.Thread(target=self.loop, name='QRveo-media', daemon=True)

    def start(self):
        self.thread.start()

    def stop(self):
        self.stopping.set()
        self.thread.join(timeout=8)

    def loop(self):
        while not self.stopping.is_set():
            try:
                if not self.run_once():
                    self.stopping.wait(1)
            except (OSError, sqlite3.Error):
                self.stopping.wait(2)

    def claim(self):
        with connect(self.database) as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute("UPDATE media_jobs SET state=CASE WHEN attempts<3 THEN 'queued' ELSE 'failed' END,error_code='interrupted',worker_id=NULL,lease_until=0 WHERE state='processing' AND lease_until<?", (int(time.time()),))
            job = db.execute('''SELECT j.*,v.kind FROM media_jobs j JOIN asset_versions v ON v.id=j.version_id
                JOIN assets a ON a.id=v.asset_id JOIN workspaces w ON w.id=a.workspace_id JOIN users u ON u.id=w.owner_user_id
                WHERE j.state='queued' AND a.deleted_at IS NULL AND (u.expires_at IS NULL OR u.expires_at>?)
                ORDER BY j.rowid LIMIT 1''', (int(time.time()),)).fetchone()
            if not job:
                return None
            token = secrets.token_urlsafe(12)
            db.execute("UPDATE media_jobs SET state='processing',progress=1,attempts=attempts+1,error_code=NULL,worker_id=?,lease_until=?,updated_at=CURRENT_TIMESTAMP WHERE version_id=?", (token, int(time.time()) + 30, job['version_id']))
            return {**dict(job), 'worker_id': token}

    def update(self, job, **fields):
        with connect(self.database) as db:
            active = db.execute('''SELECT u.expires_at FROM media_jobs j JOIN asset_versions v ON v.id=j.version_id
                JOIN assets a ON a.id=v.asset_id JOIN workspaces w ON w.id=a.workspace_id JOIN users u ON u.id=w.owner_user_id
                WHERE j.version_id=? AND j.worker_id=? AND j.state='processing' ''', (job['version_id'], job['worker_id'])).fetchone()
            if not active:
                raise ProcessingFailure('interrupted')
            if active['expires_at'] and active['expires_at'] <= int(time.time()) and fields.get('state') != 'failed':
                raise ProcessingFailure('expired')
            fields['lease_until'] = int(time.time()) + 30
            sql = ','.join(key + '=?' for key in fields)
            db.execute(f'UPDATE media_jobs SET {sql},updated_at=CURRENT_TIMESTAMP WHERE version_id=? AND worker_id=?', (*fields.values(), job['version_id'], job['worker_id']))

    def command(self, job, command, work, timeout, duration=None):
        stdout, stderr = work / 'stdout.txt', work / 'stderr.txt'
        with stdout.open('wb') as out, stderr.open('wb') as err:
            process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=out, stderr=err,
                                       creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
            close_job = None
            try:
                close_job = windows_job(process)
                deadline, heartbeat = time.monotonic() + timeout, 0
                while process.poll() is None:
                    if self.stopping.wait(.2):
                        raise ProcessingFailure('interrupted')
                    if time.monotonic() >= deadline:
                        raise ProcessingFailure('timeout')
                    if time.monotonic() >= heartbeat:
                        progress = None
                        progress_file = work / 'progress.txt'
                        if duration and progress_file.exists():
                            values = dict(re.findall(r'^(\w+)=(.*)$', progress_file.read_text(errors='replace'), re.M))
                            try:
                                progress = min(95, 10 + int(85 * int(values.get('out_time_us', 0)) / (duration * 1_000_000)))
                            except (ValueError, OverflowError):
                                progress = 10
                        self.update(job, **({'progress': progress} if progress is not None else {}))
                        heartbeat = time.monotonic() + 1
                    if stdout.stat().st_size > 1024 * 1024 or stderr.stat().st_size > 2 * 1024 * 1024:
                        raise ProcessingFailure('limits_exceeded')
                if process.returncode:
                    raise ProcessingFailure('encode_failed')
            finally:
                if process.poll() is None:
                    process.kill()
                process.wait(timeout=5)
                if close_job:
                    close_job()
        return stdout.read_text(encoding='utf-8', errors='replace')

    def probe(self, job, ffprobe, source, work):
        command = [ffprobe, '-v', 'error', '-max_alloc', '67108864', '-probesize', '5000000',
                   '-analyzeduration', '10000000', '-protocol_whitelist', 'file,pipe',
                   '-format_whitelist', 'mov,matroska,webm,mp3,wav,ogg',
                   '-show_entries', 'format=duration:stream=index,codec_type,codec_name,width,height,duration', '-of', 'json', str(source)]
        try:
            result = json.loads(self.command(job, command, work, 20))
            duration = float(result.get('format', {}).get('duration') or max((float(s.get('duration') or 0) for s in result.get('streams', [])), default=0)) or None
        except (ValueError, TypeError, KeyError):
            raise ProcessingFailure('invalid_media')
        if (duration is not None and (not math.isfinite(duration) or duration <= 0 or duration > MAX_DURATION)) or len(result.get('streams', [])) > 16:
            raise ProcessingFailure('limits_exceeded')
        result['duration'] = duration
        return result

    def run_once(self):
        job = self.claim()
        if not job:
            return False
        work = None
        try:
            ffmpeg, ffprobe = tools()
            source = self.root / job['version_id']
            if not source.is_file():
                raise ProcessingFailure('missing_source')
            folder = output_folder(self.root, job['version_id'])
            work = folder / ('work-' + job['worker_id'])
            work.mkdir(parents=True)
            original = self.probe(job, ffprobe, source, work)
            streams = original.get('streams', [])
            audio = next((s for s in streams if s['codec_type'] == 'audio'), None)
            video = next((s for s in streams if s['codec_type'] == 'video'), None) if job['kind'] == 'video' else None
            if (job['kind'] == 'video' and not video) or (job['kind'] == 'audio' and not audio):
                raise ProcessingFailure('invalid_media')
            if video and (not 1 < video.get('width', 0) <= 4096 or not 1 < video.get('height', 0) <= 4096 or video['width'] * video['height'] > 4096 * 2160):
                raise ProcessingFailure('limits_exceeded')
            metadata = {'duration': round(original['duration'], 3) if original['duration'] else None, 'width': video.get('width') if video else None,
                        'height': video.get('height') if video else None, 'source_codec': (video or audio)['codec_name']}
            self.update(job, metadata_json=json.dumps(metadata), progress=10)
            common = [ffmpeg, '-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-max_alloc', '67108864',
                      '-threads', '2', '-filter_threads', '1', '-protocol_whitelist', 'file,pipe',
                      '-format_whitelist', 'mov,matroska,webm,mp3,wav,ogg']
            if video:
                poster = common + ['-ss', str(min(1, original['duration'] / 2) if original['duration'] else 0), '-i', str(source), '-map', f"0:{video['index']}",
                                   '-frames:v', '1', '-vf', "scale=w='min(640,iw)':h='min(640,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-q:v', '3', str(work / 'poster.jpg')]
                self.command(job, poster, work, 30)
                filename = 'playback.mp4'
                command = common + ['-i', str(source), '-map', f"0:{video['index']}"]
                if audio:
                    command += ['-map', f"0:{audio['index']}", '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000']
                command += ['-vf', "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30",
                            '-c:v', 'libx264', '-threads', '2', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-maxrate', '2500k', '-bufsize', '5000k', '-movflags', '+faststart']
            else:
                filename = 'playback.mp3'
                command = common + ['-i', str(source), '-map', f"0:{audio['index']}", '-c:a', 'libmp3lame', '-b:a', '128k', '-ac', '2', '-ar', '44100']
            command += ['-map_metadata', '-1', '-map_chapters', '-1', '-t', str(MAX_DURATION + 1), '-fs', str(MAX_OUTPUT_BYTES),
                        '-progress', str(work / 'progress.txt'), '-nostats', str(work / filename)]
            self.command(job, command, work, 1200, duration=original['duration'])
            self.update(job, progress=97)
            generated = self.probe(job, ffprobe, work / filename, work)
            if (work / filename).stat().st_size >= MAX_OUTPUT_BYTES - 64 * 1024:
                raise ProcessingFailure('limits_exceeded')
            if not generated['duration'] or (original['duration'] and abs(generated['duration'] - original['duration']) > 1):
                raise ProcessingFailure('encode_failed')
            metadata.update({'duration': round(generated['duration'], 3), 'playback_size': (work / filename).stat().st_size,
                             'playback_mime': 'video/mp4' if video else 'audio/mpeg'})
            if video:
                output_video = next(s for s in generated['streams'] if s['codec_type'] == 'video')
                if output_video['codec_name'] != 'h264':
                    raise ProcessingFailure('encode_failed')
                metadata.update({'playback_width': output_video['width'], 'playback_height': output_video['height']})
                (work / 'poster.jpg').replace(folder / 'poster.jpg')
            (work / filename).replace(folder / filename)
            self.update(job, state='ready', progress=100, error_code=None, metadata_json=json.dumps(metadata))
        except (ProcessingFailure, OSError, ValueError, KeyError, StopIteration, subprocess.SubprocessError) as error:
            code = str(error) if isinstance(error, ProcessingFailure) else 'encode_failed'
            if work and (work / 'stderr.txt').exists():
                shutil.copyfile(work / 'stderr.txt', work.parent / 'last-error.log')
            state = 'queued' if code == 'interrupted' and self.stopping.is_set() and job['attempts'] < 2 else 'failed'
            try:
                self.update(job, state=state, error_code=code, progress=0)
            except ProcessingFailure:
                pass  # Another worker reclaimed the expired lease.
        finally:
            if work and work.exists():
                shutil.rmtree(work)
        return True
