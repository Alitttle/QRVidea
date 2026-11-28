"""QRVidea local product slice. Run with the bundled Python 3.12 runtime."""

import html
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
import struct
import sys
import time
import zlib
from contextlib import closing, contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlparse

import media_library
import media_processing
import upload_sessions
import teams
import account_security
import page_editor
import video_options
import page_builder
import page_presets
import custom_pages
import albums
import columns
import analytics
import dashboard
import quotas
import viewers
import form_templates
import learning
import audience as audience_management
import request_queue
import column_management
import content_categories
import template_usage
import publication
import trial_policy
import qr_exports
import marketing_leads
import zipfile
import csv

ROOT = Path(__file__).resolve().parent
DATA = Path(os.getenv("QRVEO_DATA_DIR", ROOT / "data"))
DATA.mkdir(exist_ok=True)
sys.path.insert(0, str(ROOT / "vendor"))
import qrcode  # noqa: E402 - vendored BSD licensed encoder from the authorized source package

DB = DATA / "qrveo.db"
MAX_BYTES = media_library.MAX_FILE_BYTES
GUEST_SECONDS = trial_policy.SECONDS
BACKEND_ADMIN_URL = os.getenv("QRVEO_BACKEND_ADMIN_URL", "http://127.0.0.1:8090").rstrip("/")
BACKEND_API_URL = os.getenv("QRVEO_BACKEND_API_URL", "http://127.0.0.1:30015").rstrip("/")
# Google Tag Manager (container GTM-NTL9H4KJ) requires the browser to reach these
# Google origins from the marketing and account pages of this site.
TAG_MANAGER_ORIGIN = "https://www.googletagmanager.com"
TAG_SCRIPT_ORIGINS = f"{TAG_MANAGER_ORIGIN} https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net"
TAG_CONNECT_ORIGINS = f"{TAG_MANAGER_ORIGIN} https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://stats.g.doubleclick.net https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com"
TAG_IMAGE_ORIGINS = f"{TAG_MANAGER_ORIGIN} https://www.google-analytics.com https://*.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://www.google.com.br https://www.google.com.mx"
# Container tags inject inline configuration calls, so the site pages must allow
# inline scripts; user-published pages keep the strict custom_pages policy.
SITE_HTML_POLICY = (
    "default-src 'self'; "
    f"img-src 'self' data: {TAG_IMAGE_ORIGINS}; "
    "media-src 'self'; "
    "style-src 'self'; " + page_presets.STYLE_POLICY +
    f"; connect-src 'self' {BACKEND_API_URL} {TAG_CONNECT_ORIGINS}; "
    f"frame-src {BACKEND_ADMIN_URL}/ {TAG_MANAGER_ORIGIN}; "
    f"script-src 'self' 'unsafe-inline' {TAG_SCRIPT_ORIGINS}; "
    "object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
)
AUTH_COOKIE_DOMAIN = os.getenv("QRVEO_AUTH_COOKIE_DOMAIN", "").strip()
AUTH_COOKIE_SAME_SITE = os.getenv("QRVEO_AUTH_COOKIE_SAMESITE", "Lax").strip()
if AUTH_COOKIE_SAME_SITE not in ("Lax", "Strict", "None"):
    AUTH_COOKIE_SAME_SITE = "Lax"
TYPES = {
    "video/mp4": ("video", b"ftyp"),
    "video/webm": ("video", b"\x1aE\xdf\xa3"),
    "image/png": ("image", b"\x89PNG\r\n\x1a\n"),
    "image/jpeg": ("image", b"\xff\xd8\xff"),
    "image/webp": ("image", b"WEBP"),
    "audio/mpeg": ("audio", b""),
    "audio/wav": ("audio", b"RIFF"),
    "audio/ogg": ("audio", b"OggS"),
    "application/pdf": ("pdf", b"%PDF-"),
}
ERROR_CODES = {
    "Agrega un título.": "errorTitle",
    "Página no encontrada.": "errorPageNotFound",
    "Archivo no encontrado.": "errorAssetNotFound",
    "Archivo no disponible.": "errorAssetUnavailable",
    "Formato no compatible o archivo inválido. Máximo 100 MB.": "errorFileInvalid",
    "Sube al menos un archivo antes de publicar.": "errorNoAssets",
    "La página aún no está publicada.": "errorNotPublished",
    "Solicitud inválida.": "errorBadRequest",
    "El archivo o la solicitud supera el límite de 100 MB.": "errorTooLarge",
    "Inicia sesión o prueba como invitado.": "errorAuth",
    "Esta página pertenece a otra cuenta.": "errorForbidden",
    "La prueba permite una página.": "errorGuestLimit",
    "Correo o contraseña incorrectos.": "errorLogin",
    "Este correo ya está registrado.": "errorEmailTaken",
}
LANGUAGE_CONTROL = '<label class="language-control"><span class="sr-only" data-i18n="language">Idioma</span><select data-language-select aria-label="Idioma"><option value="es-MX">Español</option><option value="en">English</option><option value="zh-CN">简体中文</option></select></label>'


@contextmanager
def connect():
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize():
    if DB.exists():
        with closing(sqlite3.connect(DB)) as existing:
            user_columns = {row[1] for row in existing.execute('PRAGMA table_info(users)')}
            trial_backup = DB.with_name(DB.name + '.before-trial-14days')
            if user_columns and 'trial_started_at' not in user_columns and not trial_backup.exists():
                with closing(sqlite3.connect(trial_backup)) as backup:
                    existing.backup(backup)
            old_columns = {row[1] for row in existing.execute('PRAGMA table_info(assets)')}
            if old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='content_categories'").fetchone() and not DB.with_name(DB.name+'.before-content-categories').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name+'.before-content-categories'))) as backup: existing.backup(backup)
            if old_columns and existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='audience_members'").fetchone() and 'name' not in {r[1] for r in existing.execute('PRAGMA table_info(audience_members)')} and not DB.with_name(DB.name+'.before-audience-operations').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name+'.before-audience-operations'))) as backup: existing.backup(backup)
            needs_media = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='media_jobs'").fetchone()
            needs_teams = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='workspaces'").fetchone()
            needs_security = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='recovery_codes'").fetchone()
            needs_folders = old_columns and 'folder_id' not in old_columns
            needs_editor = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='page_revisions'").fetchone()
            if old_columns and 'builder_json' not in {r[1] for r in existing.execute('PRAGMA table_info(pages)')} and not DB.with_name(DB.name + '.before-builder').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name + '.before-builder'))) as backup:
                    existing.backup(backup)
            needs_albums = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='album_groups'").fetchone()
            needs_entries = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='album_entries'").fetchone()
            needs_columns = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='column_responses'").fetchone()
            if not needs_columns and old_columns and 'version' not in {r[1] for r in existing.execute('PRAGMA table_info(column_responses)')} and not DB.with_name(DB.name+'.before-response-operations').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name+'.before-response-operations'))) as backup:
                    existing.backup(backup)
            needs_analytics = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='analytics_meta'").fetchone()
            needs_quotas = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='workspace_quotas'").fetchone()
            needs_forms = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='form_templates'").fetchone()
            if old_columns and 'column_category' not in {r[1] for r in existing.execute('PRAGMA table_info(pages)')} and not DB.with_name(DB.name+'.before-management').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name+'.before-management'))) as backup: existing.backup(backup)
            if old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='audience_members'").fetchone():
                if not DB.with_name(DB.name+'.before-audience').exists():
                    with closing(sqlite3.connect(DB.with_name(DB.name+'.before-audience'))) as backup: existing.backup(backup)
            if needs_forms and not DB.with_name(DB.name + '.before-forms').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name + '.before-forms'))) as backup:
                    existing.backup(backup)
            needs_viewers = old_columns and not existing.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='viewer_requests'").fetchone()
            if needs_viewers and not DB.with_name(DB.name + '.before-viewers').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name + '.before-viewers'))) as destination:
                    existing.backup(destination)
            if needs_quotas and not DB.with_name(DB.name + '.before-quotas').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name + '.before-quotas'))) as destination:
                    existing.backup(destination)
            if needs_analytics and not DB.with_name(DB.name + '.before-analytics').exists():
                with closing(sqlite3.connect(DB.with_name(DB.name + '.before-analytics'))) as destination:
                    existing.backup(destination)
            for suffix, needed in (('.before-library', old_columns and 'owner_id' not in old_columns), ('.before-media', needs_media), ('.before-teams', needs_teams), ('.before-security', needs_security), ('.before-folders', needs_folders), ('.before-editor', needs_editor), ('.before-albums', needs_albums), ('.before-album-entries', needs_entries), ('.before-columns', needs_columns)):
                backup = DB.with_name(DB.name + suffix)
                if needed and not backup.exists():
                    with closing(sqlite3.connect(backup)) as destination:
                        existing.backup(destination)
    with connect() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS pages (
                id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
                description TEXT NOT NULL, translations_json TEXT NOT NULL DEFAULT '{}',
                owner_id TEXT, state TEXT NOT NULL DEFAULT 'draft',
                published_json TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT,
                kind TEXT NOT NULL, expires_at INTEGER,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS page_opens (
                page_id TEXT PRIMARY KEY REFERENCES pages(id), count INTEGER NOT NULL DEFAULT 0
            );
        """)
        page_columns = {row["name"] for row in db.execute("PRAGMA table_info(pages)")}
        if "translations_json" not in page_columns:
            db.execute("ALTER TABLE pages ADD COLUMN translations_json TEXT NOT NULL DEFAULT '{}' ")
        if "owner_id" not in page_columns:
            db.execute("ALTER TABLE pages ADD COLUMN owner_id TEXT")
        media_library.initialize(db)
        media_processing.initialize(db)
        upload_sessions.initialize(db)
        teams.initialize(db)
        account_security.initialize(db)
        trial_policy.initialize(db)
        media_library.initialize_folders(db)
        albums.initialize(db)
        page_editor.initialize(db)
        video_options.initialize(db)
        page_builder.initialize(db)
        columns.initialize(db)
        column_management.initialize(db)
        content_categories.initialize(db)
        analytics.initialize(db)
        quotas.initialize(db)
        viewers.initialize(db)
        form_templates.initialize(db)
        learning.initialize(db)
        audience_management.initialize(db)
        upload_sessions.clean_expired(db, DATA)


def page_data(db, page):
    result = dict(page)
    result["translations"] = json.loads(page["translations_json"])
    result["public_url"] = os.getenv("QRVEO_PUBLIC_BASE_URL", "http://127.0.0.1:8765").rstrip("/") + "/q/" + page["slug"]
    draft = media_library.draft_assets(db, page['id'])
    result["assets"] = [{**dict(row), 'processing': media_processing.info(db, row['current_version'])} for row in draft]
    result["published"] = json.loads(page["published_json"]) if page["published_json"] else None
    published = result['published']
    result['has_unpublished_changes'] = bool(published and (
        published.get('assets', []) != [media_library.snapshot_item(asset) for asset in page_builder.used_assets(page, draft, strict=False)]
        or published['title'] != page['title'] or published['description'] != page['description']
        or published.get('translations', {}) != result['translations']))
    count = db.execute("SELECT count FROM page_opens WHERE page_id=?", (page["id"],)).fetchone()
    result["opens"] = count["count"] if count else 0
    result['current_revision_id'] = page_editor.current_id(db, page['id'])
    result.update(albums.snapshot(db, page))
    result.update(columns.snapshot(page))
    result.update(viewers.snapshot(page))
    result.update(form_templates.snapshot(page))
    result.update(learning.snapshot(page))
    result['builder'] = page_builder.document(page)
    if published and page['content_type'] == 'page':
        result['has_unpublished_changes'] |= published.get('builder') != result['builder']
    if published and page['content_type'] == 'column':
        result['has_unpublished_changes'] |= published.get('application_form', {}) != result['application_form'] or published.get('learning_materials', learning.DEFAULT) != result['learning_materials']
    if published and page['content_type'] == 'column':
        result['has_unpublished_changes'] |= published.get('viewer_mode', 'public') != page['viewer_mode']
    if published and page['content_type'] == 'column':
        result['has_unpublished_changes'] |= any(published.get(key) != value for key, value in columns.snapshot(page).items())
    if published and page['content_type'] == 'album':
        previous = published | {'album_settings': albums.DEFAULT_SETTINGS | published.get('album_settings', {})}
        result['has_unpublished_changes'] |= any(previous.get(key) != value for key, value in albums.snapshot(db, page).items())
    return result


def password_hash(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
    return salt.hex() + ":" + digest.hex()


def password_matches(password, encoded):
    try:
        salt, expected = encoded.split(":", 1)
        actual = password_hash(password, bytes.fromhex(salt)).split(":", 1)[1]
        return hmac.compare_digest(actual, expected)
    except (ValueError, AttributeError):
        return False


DUMMY_PASSWORD_HASH = password_hash(secrets.token_urlsafe(32))


def clean_translations(body):
    incoming = body.get("translations") or {}
    if not isinstance(incoming, dict):
        raise ValueError("Invalid translations")
    cleaned = {}
    for locale in ("en", "zh-CN"):
        value = incoming.get(locale) or {}
        if not isinstance(value, dict):
            raise ValueError("Invalid translation")
        cleaned[locale] = {
            "title": str(value.get("title") or "").strip()[:120],
            "description": str(value.get("description") or "").strip()[:1000],
        }
    return cleaned


def json_object(raw):
    value = json.loads(raw)
    if not isinstance(value, dict):
        raise ValueError('Expected an object')
    return value


def qr_matrix(value):
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4, box_size=1)
    qr.add_data(value)
    qr.make(fit=True)
    return qr.get_matrix()


def qr_svg(matrix):
    size = len(matrix)
    cells = "".join(f'<path d="M{x} {y}h1v1h-1z"/>' for y, row in enumerate(matrix) for x, on in enumerate(row) if on)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges"><rect width="{size}" height="{size}" fill="#fff"/><g fill="#111">{cells}</g></svg>'.encode()


def qr_png(matrix, scale=12):
    size = len(matrix) * scale
    raw = bytearray()
    for row in matrix:
        line = b"".join((b"\x00" if on else b"\xff") * scale for on in row)
        for _ in range(scale):
            raw.extend(b"\x00" + line)

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 0, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def valid_file(mime, data):
    if mime not in TYPES or not data or len(data) > MAX_BYTES:
        return False
    signature = TYPES[mime][1]
    if mime == "video/mp4":
        return data[4:8] == signature
    if mime == "image/webp":
        return data[:4] == b"RIFF" and data[8:12] == signature
    if mime == "audio/mpeg":
        return data.startswith(b"ID3") or data[:2] in (b"\xff\xfb", b"\xff\xf3", b"\xff\xf2")
    return data.startswith(signature)


class Handler(BaseHTTPRequestHandler):
    def log_request(self, code='-', size='-'):
        if self.path.startswith('/platform-ops/api/'):
            # Contact searches must not copy personal information into access logs.
            self.log_message('"%s %s %s" %s %s', self.command, self.path.split('?')[0], self.request_version, str(code), str(size))
        else:
            super().log_request(code, size)

    def send_bytes(self, status, body, mime="application/json", extra=None, policy=None, cache_control="no-store"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", cache_control)
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", policy or "default-src 'self'; img-src 'self' data:; media-src 'self'; style-src 'self'; " + page_presets.STYLE_POLICY + f"; connect-src 'self' {BACKEND_API_URL}; frame-src {BACKEND_ADMIN_URL}/; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
        if extra:
            for key, value in extra.items():
                self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, status, obj, extra=None):
        self.send_bytes(status, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8", extra)

    def send_redirect(self, location):
        self.send_bytes(
            302,
            b"",
            "text/plain; charset=utf-8",
            {"Location": location},
        )

    def error(self, status, message):
        self.send_json(status, {"error": message, "code": ERROR_CODES.get(message, "errorGeneric")})

    def library_error(self, error):
        self.send_json(error.status, {'code': error.code, 'error': error.code})

    def send_version(self, version, variant=None, download=False):
        path = DATA / version['id']
        mime = version['mime']
        if variant:
            with connect() as db:
                rendition = media_processing.variant(DATA, db, version, variant)
            if not rendition:
                return self.error(404, 'Archivo no disponible.')
            path, mime = rendition
        if not path.is_file():
            return self.error(404, 'Archivo no disponible.')
        size = path.stat().st_size
        start, end, status = 0, size - 1, 200
        requested = self.headers.get('Range')
        if requested:
            match = re.fullmatch(r'bytes=(\d*)-(\d*)', requested.strip())
            if not match or not any(match.groups()):
                return self.send_bytes(416, b'', extra={'Content-Range': f'bytes */{size}'})
            first, last = match.groups()
            if first:
                start = int(first)
                end = min(int(last), end) if last else end
            else:
                start = max(0, size - int(last))
            if start >= size or start > end:
                return self.send_bytes(416, b'', extra={'Content-Range': f'bytes */{size}'})
            status = 206
        self.send_response(status)
        for key, value in {'Content-Type': mime, 'Content-Length': str(end - start + 1),
                           'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store',
                           'X-Content-Type-Options': 'nosniff', 'Content-Disposition': ("attachment; filename*=UTF-8''" + quote(download, safe='') if download else 'inline'),
                           'Content-Security-Policy': "default-src 'none'; object-src 'none'; base-uri 'none'"}.items():
            self.send_header(key, value)
        if status == 206:
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.end_headers()
        try:
            with path.open('rb') as stream:
                stream.seek(start)
                remaining = end - start + 1
                while remaining:
                    chunk = stream.read(min(64 * 1024, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # Seeking or pausing media can close an earlier range request.

    def body(self):
        size = int(self.headers.get("Content-Length", "0"))
        path = urlparse(self.path).path
        if re.fullmatch(r'/api/pages/[^/]+/video-options',path):
            if size<1 or size>256*1024:raise media_library.LibraryError(400,'videoOptionsInvalid')
            return self.rfile.read(size)
        if re.fullmatch(r'/api/pages/[^/]+/video-preview',path):
            if size<1 or size>2*1024*1024:raise media_library.LibraryError(400,'videoOptionsInvalid')
            return self.rfile.read(size)
        if path.startswith('/api/form-templates') or re.fullmatch(r'/api/pages/[^/]+/(form-template|form-reset|learning-materials)', path) or path.startswith('/api/viewer/columns/'):
            if size < 1 or size > 128 * 1024:
                raise ValueError('Solicitud inválida.')
            return self.rfile.read(size)
        if path == '/api/categories' or path == '/api/columns/batch' or path == '/api/usage' or path.startswith('/api/audience/') or path.startswith('/api/viewer-requests/') or path.startswith('/api/viewer/') or re.fullmatch(r'/api/pages/[^/]+/(viewer-settings|viewer-review)', path) or re.fullmatch(r'/api/public/[^/]+/playback', path):
            if size < 1 or size > 8192:
                raise ValueError('Solicitud inválida.')
            return self.rfile.read(size)
        if path == '/api/pages/builder' or path in ('/api/custom-page/validate','/api/custom-page/preview') or re.fullmatch(r'/api/pages/[^/]+/(builder|builder-publish)', path):
            limit=2*1024*1024 if self.headers.get('X-QRveo-Editor')=='grapesjs' else 128*1024
            if size < 1 or size > limit:
                # Drain bounded JSON bodies so Windows does not reset the socket before the error is read.
                if 0 < size <= 1024 * 1024: self.rfile.read(size)
                raise media_library.LibraryError(400, 'builderPayload')
            return self.rfile.read(size)
        if re.fullmatch(r'/api/public/[^/]+/responses', path):
            if size < 1 or size > 128 * 1024: raise ValueError('Solicitud inválida.')
            return self.rfile.read(size)
        if path == '/api/response-action' or re.fullmatch(r'/api/pages/[^/]+/(column-settings|response-action)', path):
            if size < 1 or size > 32 * 1024:
                raise ValueError('Solicitud inválida.')
            return self.rfile.read(size)
        limit = 64 * 1024 if re.fullmatch(r'/api/pages/[^/]+/(order|cover|rollback|groups|remove-group|group-order|move-video|add-to-groups|remove-entry|album-settings|archive|restore-album)', path) else 16 * 1024 if path in ('/api/login', '/api/register', '/api/recover', '/api/assets/batch', '/api/qr/export') or path.startswith(('/api/security', '/api/folders')) else MAX_BYTES
        if size < 1 or size > limit:
            raise ValueError("El archivo o la solicitud supera el límite de 100 MB.")
        return self.rfile.read(size)

    def current_user(self, db):
        cookie = SimpleCookie()
        try:
            cookie.load(self.headers.get("Cookie", ""))
            token = cookie.get("qrveo_session")
            if not token:
                return None
            digest = hashlib.sha256(token.value.encode()).hexdigest()
        except Exception:
            return None
        now = int(time.time())
        user = db.execute("""SELECT u.*,s.workspace_id AS selected_workspace,s.token_hash AS session_hash,s.last_seen AS session_last_seen FROM sessions s JOIN users u ON u.id=s.user_id
            WHERE s.token_hash=? AND s.expires_at>? AND (u.kind='guest' OR s.last_seen>?) AND (u.expires_at IS NULL OR u.expires_at>?)""",
            (digest, now, now - account_security.IDLE_SECONDS, now)).fetchone()
        if user and user['session_last_seen'] < now - 60:
            db.execute('UPDATE sessions SET last_seen=? WHERE token_hash=? AND last_seen<?', (now, digest, now - 60))
        return user

    def require_user(self, db):
        user = self.current_user(db)
        if not user:
            self.error(401, "Inicia sesión o prueba como invitado.")
            return None
        try:
            requested = self.headers.get('X-Workspace-ID') or parse_qs(urlparse(self.path).query).get('workspace', [None])[0]
            return teams.context(db, user, requested)
        except media_library.LibraryError as error:
            if parse_qs(urlparse(self.path).query).get('workspace'):
                self.error(404, 'Archivo no encontrado.')
                return None
            self.library_error(error)
            return None

    def team_request(self, db, parts, body=None):
        user = self.current_user(db)
        if not user:
            return self.error(401, 'Inicia sesión o prueba como invitado.')
        status, data = teams.dispatch(db, user, self.headers.get('X-Workspace-ID'), self.command, parts, body or {})
        return self.send_json(status, data)

    def session_headers(self, db, user_id, duration=30 * 24 * 60 * 60, workspace_id=None):
        token = secrets.token_urlsafe(32)
        teams.personal(db, user_id)
        now = int(time.time())
        db.execute("DELETE FROM sessions WHERE expires_at<=? OR (last_seen<=? AND user_id IN "
                   "(SELECT id FROM users WHERE kind!='guest'))", (now, now - account_security.IDLE_SECONDS))
        # Keep at most ten active browser sessions per account.
        db.execute('DELETE FROM sessions WHERE user_id=? AND id NOT IN '
                   '(SELECT id FROM sessions WHERE user_id=? ORDER BY last_seen DESC,created_at DESC LIMIT 9)', (user_id, user_id))
        db.execute("INSERT INTO sessions(token_hash,user_id,expires_at,workspace_id,id,created_at,last_seen,user_agent) VALUES(?,?,?,?,?,?,?,?)",
                   (hashlib.sha256(token.encode()).hexdigest(), user_id, now + duration, workspace_id or user_id,
                    secrets.token_urlsafe(12), now, now, self.headers.get('User-Agent', '')[:240]))
        return self.session_cookie_headers(token, duration)

    def session_cookie_headers(self, token, duration):
        secure = '; Secure' if os.getenv('QRVEO_PUBLIC_BASE_URL', '').startswith('https://') else ''
        return {"Set-Cookie": f"qrveo_session={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age={duration}{secure}"}

    def security_request(self, db, path, body=None):
        try:
            if path == '/api/recover':
                account_security.recover(db, body, self.client_address[0], password_hash)
                return self.send_json(200, {'ok': True})
            user = self.current_user(db)
            if not user:
                return self.error(401, 'Inicia sesión o prueba como invitado.')
            if user['kind'] != 'registered':
                raise account_security.SecurityError(403, 'errorSecurityGuest')
            if path == '/api/security' and self.command == 'GET':
                return self.send_json(200, account_security.overview(db, user))
            if path == '/api/security/password':
                account_security.change_password(db, user, body, self.client_address[0], password_matches, password_hash)
                return self.send_json(200, {'ok': True}, self.session_headers(db, user['id'], workspace_id=user['selected_workspace']))
            if path == '/api/security/recovery-codes':
                return self.send_json(200, {'codes': account_security.create_recovery_codes(db, user, body, self.client_address[0], password_matches)})
            if path == '/api/security/revoke':
                account_security.revoke(db, user, body)
                return self.send_json(200, {'ok': True})
            return self.error(404, 'Ruta no encontrada.')
        except account_security.SecurityError as error:
            db.commit()  # Failed verification attempts must survive the response.
            return self.library_error(error)

    def same_origin(self):
        origin = self.headers.get("Origin")
        host = self.headers.get("Host", "")
        configured = os.getenv('QRVEO_PUBLIC_BASE_URL', '')
        public = urlparse(configured)
        allowed = f'{public.scheme}://{public.netloc}' if configured else f'http://{host}'
        allowed_origins = {allowed}
        # The QR public URL may be a LAN address while this browser uses loopback.
        try:
            local = urlparse(f'http://{host}')
            if local.hostname in ('localhost', '127.0.0.1', '::1') and (local.port or 80) == self.server.server_port:
                allowed_origins.add(f'http://{host}')
        except ValueError:
            pass
        if self.headers.get('Sec-Fetch-Site') == 'cross-site' or (origin and origin not in allowed_origins):
            self.library_error(media_library.LibraryError(403, 'errorRequestOrigin'))
            return False
        return True

    def do_GET(self):
        path = urlparse(self.path).path
        query = parse_qs(urlparse(self.path).query)
        if path == '/backend-runtime.js':
            runtime = json.dumps(
                {
                    'adminOrigin': BACKEND_ADMIN_URL,
                    'apiOrigin': BACKEND_API_URL,
                    'authCookieDomain': AUTH_COOKIE_DOMAIN,
                    'authCookieSameSite': AUTH_COOKIE_SAME_SITE,
                },
                ensure_ascii=False,
                separators=(',', ':'),
            ).replace('</', '<\\/')
            return self.send_bytes(
                200,
                f'window.__QRVEO_A_RUNTIME__={runtime};'.encode('utf-8'),
                'text/javascript; charset=utf-8',
            )
        if path == "/backend":
            return self.send_redirect(f"{BACKEND_ADMIN_URL}/#/")
        if path.rstrip('/') in ("/trial", "/plans", "/pricing"):
            language = query.get('lang', [''])[0]
            return self.send_redirect(f"/?lang={language}" if language in ('es-MX', 'en', 'zh-CN') else "/")
        if path == "/recover":
            return self.send_redirect(f"{BACKEND_ADMIN_URL}/#/forget")
        if path in {
            "/dashboard", "/pages", "/albums", "/columns", "/assets",
            "/analytics", "/account", "/team", "/usage", "/audience",
            "/column-manager", "/templates", "/qr", "/categories",
        }:
            return self.send_redirect(f"{BACKEND_ADMIN_URL}/#/")
        if path == '/support-config.json':
            return self.send_json(200, marketing_leads.public_config(DATA))
        if marketing_leads.handle(self, 'GET', path, query, DATA):
            return
        if path=='/custom-page':
            return self.send_bytes(200,(ROOT/'custom-page/index.html').read_bytes(),'text/html; charset=utf-8',policy=custom_pages.POLICY)
        if path.startswith('/custom-page/'):
            name=path[len('/custom-page/'):]
            if name in ('main.js','runtime.js','main.css','grapes.min.css','catalogue.json','public.css','preview-runtime.js'):
                local=ROOT/'custom-page'/('dist' if name in ('main.js','runtime.js','grapes.min.css','catalogue.json') else '')/name
                mime='application/json' if name.endswith('.json') else 'text/css' if name.endswith('.css') else 'text/javascript'
            elif re.fullmatch(r'media/[a-f0-9]{24}\.webp',name):
                local=ROOT/'custom-page'/name;mime='image/webp'
            else: return self.error(404,'Not found')
            if not local.is_file(): return self.error(404,'Not found')
            return self.send_bytes(200,local.read_bytes(),mime,policy=custom_pages.POLICY)
        static = {
            '/robots.txt': (ROOT / 'robots.txt', 'text/plain; charset=utf-8'),
            '/sitemap.xml': (ROOT / 'sitemap.xml', 'application/xml; charset=utf-8'),
            '/platform-ops': (ROOT / 'platform-ops/index.html', 'text/html; charset=utf-8'),
            '/platform-ops/main.js': (ROOT / 'platform-ops/main.js', 'text/javascript; charset=utf-8'),
            '/platform-ops/main.css': (ROOT / 'platform-ops/main.css', 'text/css; charset=utf-8'),
            '/faq': (ROOT / 'faq' / 'index.html', 'text/html; charset=utf-8'),
            '/faq.js': (ROOT / 'faq' / 'dist' / 'main.js', 'text/javascript; charset=utf-8'),
            '/faq.css': (ROOT / 'faq' / 'main.css', 'text/css; charset=utf-8'),
            '/faq-hero.png': (ROOT / 'faq' / 'hero.png', 'image/png'),
            '/veo-support.css': (ROOT / 'support' / 'main.css', 'text/css; charset=utf-8'),
            '/workspace-responses.js': (ROOT / 'workspace-responses.js', 'text/javascript; charset=utf-8'),
            '/response-manager.js': (ROOT / 'response-manager.js', 'text/javascript; charset=utf-8'),
            '/response-manager.css': (ROOT / 'response-manager.css', 'text/css; charset=utf-8'),
            '/featured-use-cases.js': (ROOT / 'featured-use-cases.js', 'text/javascript; charset=utf-8'),
            '/featured-use-cases.css': (ROOT / 'featured-use-cases.css', 'text/css; charset=utf-8'),
            '/core-advantages.js': (ROOT / 'core-advantages.js', 'text/javascript; charset=utf-8'),
            '/core-advantages.css': (ROOT / 'core-advantages.css', 'text/css; charset=utf-8'),
            **{f'/marketing-media/{feature}-{width}.webp': (ROOT / 'marketing-media' / f'{feature}-{width}.webp', 'image/webp') for feature in ('multimedia-content', 'dynamic-qr', 'page-templates-editor') for width in (640, 1280)},
            '/marketing-media/inter-latin.woff2': (ROOT / 'marketing-media' / 'inter-latin.woff2', 'font/woff2'),
            '/marketing-media/manrope-latin.woff2': (ROOT / 'marketing-media' / 'manrope-latin.woff2', 'font/woff2'),
            **{f'/marketing-media/case-{case}-{width}.webp': (ROOT / 'marketing-media' / f'case-{case}-{width}.webp', 'image/webp') for case in ('education', 'tourism', 'wedding') for width in (640, 1280)},
            '/marketing-media/workflow-upload.png': (ROOT / 'marketing-media' / 'workflow-upload.png', 'image/png'),
            '/marketing-media/workflow-editor.png': (ROOT / 'marketing-media' / 'workflow-editor.png', 'image/png'),
            '/marketing-media/workflow-scan.png': (ROOT / 'marketing-media' / 'workflow-scan.png', 'image/png'),
            '/presets.js': (ROOT / 'presets.js', 'text/javascript; charset=utf-8'),
            '/presets.json': (ROOT / 'presets.json', 'application/json; charset=utf-8'),
            '/preset-placeholder.svg': (ROOT / 'preset-placeholder.svg', 'image/svg+xml'),
            '/preset-media/tea-product.webp': (ROOT / 'preset-media' / 'tea-product.webp', 'image/webp'),
            '/preset-media/tea-workshop.webp': (ROOT / 'preset-media' / 'tea-workshop.webp', 'image/webp'),
            '/preset-media/tea-practice.webp': (ROOT / 'preset-media' / 'tea-practice.webp', 'image/webp'),
            '/builder.js': (ROOT / 'builder.js', 'text/javascript; charset=utf-8'),
            '/builder-i18n.js': (ROOT / 'builder-i18n.js', 'text/javascript; charset=utf-8'),
            '/builder.css': (ROOT / 'builder.css', 'text/css; charset=utf-8'),
            '/builder-content.css': (ROOT / 'builder-content.css', 'text/css; charset=utf-8'),
            "/": (ROOT / "welcome.html", "text/html; charset=utf-8"),
            "/privacy": (ROOT / "privacy.html", "text/html; charset=utf-8"),
            "/terms": (ROOT / "terms.html", "text/html; charset=utf-8"),
            "/legal.css": (ROOT / "legal.css", "text/css; charset=utf-8"),
            "/console-v3.css": (ROOT / "console-v3.css", "text/css; charset=utf-8"),
            "/console-v3.js": (ROOT / "console-v3.js", "text/javascript; charset=utf-8"),
            "/qr-center.js": (ROOT / "qr-center.js", "text/javascript; charset=utf-8"),
            "/ui-v3-i18n.js": (ROOT / "ui-v3-i18n.js", "text/javascript; charset=utf-8"),
            "/marketing-v3.css": (ROOT / "marketing-v3.css", "text/css; charset=utf-8"),
            "/login": (ROOT / "auth.html", "text/html; charset=utf-8"),
            "/register": (ROOT / "auth.html", "text/html; charset=utf-8"),
            "/cases": (ROOT / "solutions.html", "text/html; charset=utf-8"),
            "/recover": (ROOT / "recover.html", "text/html; charset=utf-8"),
            "/security.js": (ROOT / "security.js", "text/javascript; charset=utf-8"),
            "/folders.js": (ROOT / "folders.js", "text/javascript; charset=utf-8"),
            "/folders.css": (ROOT / "folders.css", "text/css; charset=utf-8"),
            "/page-editor.js": (ROOT / "page-editor.js", "text/javascript; charset=utf-8"),
            "/page-editor.css": (ROOT / "page-editor.css", "text/css; charset=utf-8"),
            "/albums.js": (ROOT / "albums.js", "text/javascript; charset=utf-8"),
            "/albums.css": (ROOT / "albums.css", "text/css; charset=utf-8"),
            "/album-viewer.js": (ROOT / "album-viewer.js", "text/javascript; charset=utf-8"),
            "/columns.js": (ROOT / "columns.js", "text/javascript; charset=utf-8"),
            "/columns.css": (ROOT / "columns.css", "text/css; charset=utf-8"),
            "/column-contact.js": (ROOT / "column-contact.js", "text/javascript; charset=utf-8"),
            "/column-embed.js": (ROOT / "column-embed.js", "text/javascript; charset=utf-8"),
            "/column-embed.css": (ROOT / "column-embed.css", "text/css; charset=utf-8"),
            "/video-options.js": (ROOT / "video-options.js", "text/javascript; charset=utf-8"),
            "/video-options.css": (ROOT / "video-options.css", "text/css; charset=utf-8"),
            "/video-playback.js": (ROOT / "video-playback.js", "text/javascript; charset=utf-8"),
            "/analytics.js": (ROOT / "analytics.js", "text/javascript; charset=utf-8"),
            "/analytics.css": (ROOT / "analytics.css", "text/css; charset=utf-8"),
            "/dashboard.js": (ROOT / "dashboard.js", "text/javascript; charset=utf-8"),
            "/dashboard.css": (ROOT / "dashboard.css", "text/css; charset=utf-8"),
            "/dashboard-charts.js": (ROOT / "dashboard-charts.js", "text/javascript; charset=utf-8"),
            "/usage.js": (ROOT / "usage.js", "text/javascript; charset=utf-8"),
            "/usage.css": (ROOT / "usage.css", "text/css; charset=utf-8"),
            "/viewer/login": (ROOT / "viewer.html", "text/html; charset=utf-8"),
            "/viewer/register": (ROOT / "viewer.html", "text/html; charset=utf-8"),
            "/viewer/account": (ROOT / "viewer.html", "text/html; charset=utf-8"),
            "/viewer.js": (ROOT / "viewer.js", "text/javascript; charset=utf-8"),
            "/viewer.css": (ROOT / "viewer.css", "text/css; charset=utf-8"),
            "/viewer-access.js": (ROOT / "viewer-access.js", "text/javascript; charset=utf-8"),
            "/viewer-admin.js": (ROOT / "viewer-admin.js", "text/javascript; charset=utf-8"),
            "/forms-public.js": (ROOT / "forms-public.js", "text/javascript; charset=utf-8"),
            "/column-extras.js": (ROOT / "column-extras.js", "text/javascript; charset=utf-8"),
            "/form-templates.js": (ROOT / "form-templates.js", "text/javascript; charset=utf-8"),
            "/audience.js": (ROOT / "audience.js", "text/javascript; charset=utf-8"),
            "/audience.css": (ROOT / "audience.css", "text/css; charset=utf-8"),
            "/request-queue.js": (ROOT / "request-queue.js", "text/javascript; charset=utf-8"),
            "/column-manager.js": (ROOT / "column-manager.js", "text/javascript; charset=utf-8"),
            "/content-categories.js": (ROOT / "content-categories.js", "text/javascript; charset=utf-8"),
            "/content-categories.css": (ROOT / "content-categories.css", "text/css; charset=utf-8"),
            "/template-usage.js": (ROOT / "template-usage.js", "text/javascript; charset=utf-8"),
            "/management.css": (ROOT / "management.css", "text/css; charset=utf-8"),
            "/playback.js": (ROOT / "playback.js", "text/javascript; charset=utf-8"),
            "/security.css": (ROOT / "security.css", "text/css; charset=utf-8"),
            "/recover.js": (ROOT / "recover.js", "text/javascript; charset=utf-8"),
            "/password-controls.js": (ROOT / "password-controls.js", "text/javascript; charset=utf-8"),
            "/app.css": (ROOT / "app.css", "text/css; charset=utf-8"),
            "/auth.css": (ROOT / "auth.css", "text/css; charset=utf-8"),
            "/marketing.css": (ROOT / "marketing.css", "text/css; charset=utf-8"),
            "/library.css": (ROOT / "library.css", "text/css; charset=utf-8"),
            "/app.js": (ROOT / "app.js", "text/javascript; charset=utf-8"),
            "/team.js": (ROOT / "team.js", "text/javascript; charset=utf-8"),
            "/uploads.js": (ROOT / "uploads.js", "text/javascript; charset=utf-8"),
            "/backend.js": (ROOT / "backend.js", "text/javascript; charset=utf-8"),
            "/solutions.js": (ROOT / "solutions.js", "text/javascript; charset=utf-8"),
            "/solutions.css": (ROOT / "solutions.css", "text/css; charset=utf-8"),
            "/veo-assistant-boot.js": (ROOT / "veo-assistant-boot.js", "text/javascript; charset=utf-8"),
            "/auth.js": (ROOT / "auth.js", "text/javascript; charset=utf-8"),
            "/welcome.js": (ROOT / "welcome.js", "text/javascript; charset=utf-8"),
            "/i18n.js": (ROOT / "i18n.js", "text/javascript; charset=utf-8"),
            "/qrvidea.svg": (ROOT / "qrvidea.svg", "image/svg+xml"),
            "/logo.png": (ROOT.parent / "assets" / "QRVidea-选定Logo原图.png", "image/png"),
            "/favicon.ico": (ROOT.parent / "assets" / "QRVidea-选定Logo原图.png", "image/png"),
            "/hero-bg.png": (ROOT.parent / "assets" / "QRVeo-Liquid-Glass-首屏背景-v2.png", "image/png"),
        }
        for route in ("/dashboard", "/pages", "/albums", "/columns", "/assets", "/analytics", "/account", "/team", "/usage", "/audience", "/column-manager", "/templates", "/qr", "/categories"):
            static[route] = (ROOT / "index.html", "text/html; charset=utf-8")
        versioned_marketing_images = (
            "hero-v1-desktop.webp", "hero-v1-mobile.webp",
            "workflow-upload-v1.webp", "workflow-editor-v1.webp", "workflow-scan-v1.webp",
        )
        for name in versioned_marketing_images:
            if path == "/marketing-media/" + name:
                body = (ROOT / "marketing-media" / name).read_bytes()
                return self.send_bytes(200, body, "image/webp", cache_control="public, max-age=31536000, immutable")
        if path in static:
            filename, mime = static[path]
            body = filename.read_bytes()
            if mime.startswith('text/html'):
                markup = body.decode('utf-8')
                backend_marker = '<script src="/backend.js'
                runtime_marker = '/backend-runtime.js'
                if backend_marker in markup and runtime_marker not in markup:
                    markup = markup.replace(
                        backend_marker,
                        '<script src="/backend-runtime.js" defer></script>'
                        + backend_marker,
                        1,
                    )
                    body = markup.encode('utf-8')
            policy = SITE_HTML_POLICY if mime.startswith('text/html') else None
            return self.send_bytes(200, body, mime, policy=policy)
        with connect() as db:
            parts = path.strip('/').split('/')
            if len(parts) == 4 and parts[:2] == ['api', 'pages'] and parts[3] == 'builder-qr.svg':
                user = self.require_user(db)
                if not user: return
                try:
                    page = page_editor.owned(db, user['workspace_id'], parts[2])
                    value = os.getenv('QRVEO_PUBLIC_BASE_URL', 'http://127.0.0.1:8765').rstrip('/') + '/q/' + page['slug']
                    return self.send_bytes(200, qr_svg(qr_matrix(value)), 'image/svg+xml')
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if len(parts)==5 and parts[:2]==['api','pages'] and parts[3]=='subtitles':
                user=self.require_user(db)
                if not user:return
                try:
                    page=page_editor.owned(db,user['workspace_id'],parts[2]);value=video_options.data(db,page,parts[4])
                    source=value['settings']['captions'].get(query.get('lang',[''])[0])
                    if value['source_version']!=query.get('version',[''])[0] or source is None:return self.error(404,'Subtítulos no disponibles.')
                    return self.send_bytes(200,source.encode(),'text/vtt; charset=utf-8')
                except media_library.LibraryError as error:return self.library_error(error)
            if len(parts)==4 and parts[:2]==['api','pages'] and parts[3]=='video-options':
                user=self.require_user(db)
                if not user:return
                try:
                    page=page_editor.owned(db,user['workspace_id'],parts[2])
                    return self.send_json(200,video_options.data(db,page,query.get('asset_id',[''])[0]))
                except media_library.LibraryError as error:return self.library_error(error)
            if len(parts)==5 and parts[:2]==['api','public'] and parts[3]=='subtitles':
                page=db.execute('SELECT * FROM pages WHERE slug=?',(parts[2],)).fetchone()
                if not page or not page['published_json'] or page_editor.current_id(db,page['id'])!=query.get('revision',[''])[0]:return self.error(404,'Subtítulos no disponibles.')
                snapshot=json.loads(page['published_json'])
                item=next((item for item in snapshot.get('assets',[]) if item['id']==parts[4]),None)
                if not item or not media_library.public_version(db,parts[4],item['version_id'],permitted=lambda p:viewers.allowed(db,p,viewers.current(db,self.headers.get('Cookie')),self.current_user(db)),page_slug=parts[2]):return self.error(404,'Subtítulos no disponibles.')
                source=item.get('video_options',{}).get('captions',{}).get(query.get('lang',[''])[0])
                if source is None:return self.error(404,'Subtítulos no disponibles.')
                return self.send_bytes(200,source.encode(),'text/vtt; charset=utf-8')
            if parts[:2] == ['api', 'viewer']:
                try:
                    audience = viewers.current(db, self.headers.get('Cookie'))
                    if parts == ['api', 'viewer', 'me']:
                        return self.send_json(200, {'viewer': viewers.identity(audience)})
                    if len(parts) == 4 and parts[2] == 'columns':
                        page = viewers.published(db, parts[3])
                        return self.send_json(200, viewers.status(db, page, audience, self.current_user(db)))
                    if parts == ['api', 'viewer', 'library']:
                        if not audience:
                            raise media_library.LibraryError(401, 'errorViewerLogin')
                        return self.send_json(200, viewers.library(db, audience))
                except media_library.LibraryError as error:
                    return self.library_error(error)
                return self.error(404, 'Ruta no encontrada.')
            if len(parts) == 4 and parts[:2] == ['api', 'pages'] and parts[3] == 'viewer-requests':
                user = self.require_user(db)
                if not user:
                    return
                try:
                    teams.require(user, 'manage_content')
                    page = page_editor.owned(db, user['workspace_id'], parts[2])
                    return self.send_json(200, viewers.requests(db, page, query))
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if parts[:2] == ['api', 'viewer-requests']:
                user = self.require_user(db)
                if not user: return
                try:
                    teams.require(user, 'manage_content')
                    if user['kind'] != 'registered': raise media_library.LibraryError(403, 'errorColumnRegister')
                    if len(parts) == 2: return self.send_json(200, request_queue.listing(db, user['workspace_id'], query))
                    if len(parts) == 3: return self.send_json(200, request_queue.detail(db, user['workspace_id'], parts[2]))
                    raise media_library.LibraryError(404, 'errorViewerRequestMissing')
                except media_library.LibraryError as error: return self.library_error(error)
            if parts[:2] == ['api','audience'] or path=='/api/audience.csv':
                user=self.require_user(db)
                if not user: return
                try:
                    teams.require(user,'manage_content')
                    if user['kind']!='registered': raise media_library.LibraryError(403,'errorColumnRegister')
                    if len(parts)==2:
                        result=audience_management.listing(db,user['workspace_id'],query,export=path.endswith('.csv'))
                        if isinstance(result,bytes): return self.send_bytes(200,result,'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="qrvidea-audience.csv"'})
                        return self.send_json(200,result)
                    if parts==['api','audience','tags']: return self.send_json(200,audience_management.tag_list(db,user['workspace_id']))
                    if len(parts)==3: return self.send_json(200,audience_management.data(audience_management.owned(db,user['workspace_id'],parts[2])))
                    if len(parts)==4 and parts[3] in ('requests','events'):
                        method=audience_management.requests if parts[3]=='requests' else audience_management.events
                        return self.send_json(200,method(db,user['workspace_id'],parts[2],query))
                    raise media_library.LibraryError(404,'errorAudienceMissing')
                except media_library.LibraryError as error: return self.library_error(error)
            if parts[:2]==['api','categories']:
                user=self.require_user(db)
                if not user:return
                try:
                    if user['kind']!='registered':raise media_library.LibraryError(403,'errorColumnRegister')
                    if not db.in_transaction:db.execute('BEGIN')
                    if len(parts)==2:return self.send_json(200,content_categories.listing(db,user['workspace_id'],query.get('summary')!=['1']))
                    if len(parts)==4 and parts[3]=='items':
                        return self.send_json(200,content_categories.item_page(db,user['workspace_id'],parts[2],query))
                    if len(parts)==4 and parts[3]=='preview':
                        value,identifiers=content_categories.snapshot(db,user['workspace_id'],parts[2])
                        urls={identifier:media_library.asset_data(db,media_library.owned(db,user['workspace_id'],identifier))['preview_url'] for identifier in identifiers}
                        language=query.get('lang',['es-MX'])[0]
                        if language not in custom_pages.LANGUAGES:raise media_library.LibraryError(400,'errorBadRequest')
                        attrs={key:query[key][0] for key in ('data-qrveo-category-size','data-qrveo-category-children') if key in query}
                        return self.send_json(200,{'html':content_categories.render(value,urls,language,attrs)})
                    raise media_library.LibraryError(404,'catMissing')
                except media_library.LibraryError as error:return self.library_error(error)
            if path=='/api/columns':
                user=self.require_user(db)
                if not user:return
                try:
                    if user['kind']!='registered':raise media_library.LibraryError(403,'errorColumnRegister')
                    return self.send_json(200,column_management.listing(db,user['workspace_id'],query))
                except media_library.LibraryError as error:return self.library_error(error)
            if parts[:2] == ['api','form-templates']:
                user = self.require_user(db)
                if not user: return
                try:
                    if user['kind'] != 'registered': raise media_library.LibraryError(403,'errorColumnRegister')
                    if len(parts)==2: return self.send_json(200,form_templates.listing(db,user['workspace_id']))
                    if len(parts)==4 and parts[3]=='versions':
                        return self.send_json(200,form_templates.history(db,user['workspace_id'],parts[2],query.get('before',[None])[0]))
                    if len(parts)==4 and parts[3] in ('columns','records'):
                        teams.require(user,'manage_content')
                        method=template_usage.columns if parts[3]=='columns' else template_usage.records
                        return self.send_json(200,method(db,user['workspace_id'],parts[2],query))
                    raise media_library.LibraryError(404,'errorTemplateMissing')
                except media_library.LibraryError as error: return self.library_error(error)
            if path == '/api/usage':
                user = self.require_user(db)
                if not user:
                    return
                return self.send_json(200, quotas.report(db, DATA, user))
            if path == '/api/dashboard':
                user = self.require_user(db)
                if not user:
                    return
                try:
                    return self.send_json(200, dashboard.report(db, user, query))
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if path in ('/api/analytics', '/api/analytics.csv'):
                user = self.require_user(db)
                if not user:
                    return
                try:
                    result = analytics.report(db, user['workspace_id'], query, export=path.endswith('.csv'))
                    if isinstance(result, bytes):
                        return self.send_bytes(200, result, 'text/csv; charset=utf-8', {'Content-Disposition': 'attachment; filename="qrvidea-analytics.csv"'})
                    return self.send_json(200, result)
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if path == '/api/security':
                return self.security_request(db, path)
            if path == '/api/folders':
                user = self.require_user(db)
                if not user:
                    return
                return self.send_json(200, media_library.folder_list(db, user['workspace_id']))
            if parts[:2] in (['api', 'team'], ['api', 'workspaces']):
                try:
                    return self.team_request(db, parts)
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if parts[:2] == ['api', 'uploads']:
                user = self.require_user(db)
                if not user:
                    return
                try:
                    if len(parts) == 2:
                        return self.send_json(200, upload_sessions.pending(db, user))
                    if len(parts) == 3:
                        return self.send_json(200, upload_sessions.data(upload_sessions.get(db, user, parts[2])))
                except media_library.LibraryError as error:
                    return self.library_error(error)
                return self.error(404, 'Ruta no encontrada.')
            if parts[:2] == ['api', 'assets']:
                user = self.require_user(db)
                if not user:
                    return
                try:
                    if len(parts) == 2:
                        return self.send_json(200, media_library.list_assets(db, user['workspace_id'], query))
                    asset = media_library.owned(db, user['workspace_id'], parts[2], include_deleted=True)
                    if len(parts) == 3:
                        return self.send_json(200, media_library.asset_data(db, asset))
                    if len(parts) == 4 and parts[3] == 'preview':
                        version_id = query.get('v', [asset['current_version']])[0]
                        version = db.execute('SELECT * FROM asset_versions WHERE id=? AND asset_id=?', (version_id, asset['id'])).fetchone()
                        if not version:
                            return self.error(404, 'Archivo no encontrado.')
                        return self.send_version(version, query.get('variant', [None])[0])
                except media_library.LibraryError as error:
                    return self.library_error(error)
                return self.error(404, 'Ruta no encontrada.')
            if path == "/api/me":
                user = self.require_user(db)
                if not user:
                    return
                headers = None
                if user['kind'] == 'guest':
                    # Refresh legacy one-hour cookies without extending the fixed trial deadline.
                    cookie = SimpleCookie(self.headers.get('Cookie', ''))
                    headers = self.session_cookie_headers(cookie['qrveo_session'].value,
                                                         max(0, user['expires_at'] - int(time.time())))
                return self.send_json(200, teams.identity(db, user), headers)
            if path == "/api/pages":
                user = self.require_user(db)
                if not user:
                    return
                pages = [page_data(db, row) for row in db.execute("SELECT * FROM pages WHERE workspace_id=? ORDER BY created_at DESC,id DESC", (user["workspace_id"],))
                         if not row['archived_at'] or query.get('include_archived') == ['1']]
                return self.send_json(200, pages)
            if path in ('/api/responses', '/api/responses.csv'):
                user = self.require_user(db)
                if not user:
                    return
                try:
                    teams.require(user, 'manage_content')
                    if user['kind'] != 'registered': raise media_library.LibraryError(403, 'errorColumnRegister')
                    if not db.in_transaction: db.execute('BEGIN')
                    result = columns.responses(db, None, query, export=path.endswith('.csv'), workspace_id=user['workspace_id'])
                    if isinstance(result, bytes):
                        return self.send_bytes(200, result, 'text/csv; charset=utf-8', {'Content-Disposition': 'attachment; filename="qrvidea-workspace-responses.csv"'})
                    return self.send_json(200, result)
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if len(parts) == 4 and parts[:2] == ['api', 'pages'] and parts[3] in ('responses', 'responses.csv'):
                user = self.require_user(db)
                if not user:
                    return
                try:
                    page = page_editor.owned(db, user['workspace_id'], parts[2])
                    teams.require(user, 'manage_content')
                    if not db.in_transaction: db.execute('BEGIN')
                    result = columns.responses(db, page, query, export=parts[3].endswith('.csv'))
                    if isinstance(result, bytes):
                        return self.send_bytes(200, result, 'text/csv; charset=utf-8', {'Content-Disposition': 'attachment; filename="qrvidea-contacts.csv"'})
                    return self.send_json(200, result)
                except media_library.LibraryError as error:
                    return self.library_error(error)
            if len(parts) == 4 and parts[:2] == ['api', 'pages'] and parts[3] == 'history':
                user = self.require_user(db)
                if not user:
                    return
                try:
                    page = page_editor.owned(db, user['workspace_id'], parts[2])
                    return self.send_json(200, page_editor.history(db, page, query.get('before', [None])[0]))
                except media_library.LibraryError as error:
                    return self.library_error(error)
            parts = path.strip("/").split("/")
            if len(parts) == 3 and parts[:2] == ["api", "media"]:
                audience, user = viewers.current(db, self.headers.get('Cookie')), self.current_user(db)
                version = media_library.public_version(db, parts[2], query.get('v', [None])[0],
                    permitted=lambda p: viewers.allowed(db, p, audience, user), page_slug=query.get('page', [None])[0])
                if not version:
                    return self.error(404, "Archivo no disponible.")
                download_name = db.execute('SELECT name FROM assets WHERE id=?',(version['asset_id'],)).fetchone()[0] if query.get('download')==['1'] else False
                return self.send_version(version, query.get('variant', [None])[0], download=download_name)
            if len(parts) == 2 and parts[0] == "q":
                page = db.execute("SELECT * FROM pages WHERE slug=?", (parts[1],)).fetchone()
                if not page or not page["published_json"]:
                    return self.error(404, "Página no encontrada.")
                embedded = page['content_type']=='column' and query.get('embed')==['1']
                embed_head = '<link rel="stylesheet" href="/column-embed.css"><script src="/column-embed.js" defer></script>' if embedded else ''
                owner = db.execute("SELECT u.expires_at FROM workspaces w JOIN users u ON u.id=w.owner_user_id WHERE w.id=?", (page["workspace_id"],)).fetchone()
                if owner and owner["expires_at"] and owner["expires_at"] <= int(time.time()):
                    page = dict(page)
                    page["state"] = "paused"
                if page["state"] != "published":
                    unavailable = f'<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QRVidea</title><link rel="stylesheet" href="/app.css"><script src="/i18n.js" defer></script></head><body class="viewer"><main class="view-wrap">{LANGUAGE_CONTROL}<img class="view-logo" src="/qrvidea.svg" alt="QRVidea"><h1 data-i18n="unavailable">Este contenido no está disponible.</h1></main></body></html>'
                    return self.send_bytes(410, unavailable.replace('</head>',embed_head+'</head>').encode(), "text/html; charset=utf-8",policy=custom_pages.POLICY if embedded else None)
                snapshot = json.loads(page["published_json"])
                if not viewers.allowed(db, page, viewers.current(db, self.headers.get('Cookie')), self.current_user(db)):
                    return self.send_bytes(403, viewers.gate(page, LANGUAGE_CONTROL).replace('</head>',embed_head+'</head>').encode(), 'text/html; charset=utf-8',policy=custom_pages.POLICY if embedded else None)
                is_album = snapshot.get('content_type') == 'album'
                is_column = snapshot.get('content_type') == 'column'
                blocks = []
                builder_media = {}
                builder_image_urls = {}
                for item in snapshot['assets']:
                    asset = db.execute('SELECT * FROM asset_versions WHERE id=? AND asset_id=?', (item['version_id'], item['id'])).fetchone()
                    if not asset:
                        continue
                    src = f"/api/media/{item['id']}?v={item['version_id']}"
                    builder_image_urls[item['id']] = src + ('&variant=playback' if item.get('delivery')=='playback' else '')
                    if is_column:
                        src += '&amp;page=' + page['slug']
                    name = html.escape(item['name'])
                    if item.get('delivery') == 'playback':
                        src += '&amp;variant=playback'
                    if asset["kind"] == "video":
                        poster = f' poster="/api/media/{item["id"]}?v={item["version_id"]}&amp;variant=poster"' if item.get('delivery') == 'playback' else ''
                        if item.get('cover'):
                            cover = item['cover']
                            poster = f' poster="/api/media/{cover["id"]}?v={cover["version_id"]}"'
                        if is_column and poster:
                            poster = poster[:-1] + '&amp;page=' + page['slug'] + '"'
                        heading = 'h3' if is_album else 'h2'
                        preload = 'none' if is_album or is_column else 'metadata'
                        block = f'<section><{heading}>{name}</{heading}><video controls playsinline preload="{preload}" src="{src}"{poster}></video></section>'
                    elif asset["kind"] == "image":
                        block = f'<section><img src="{src}" alt="{name}" loading="lazy"></section>'
                    elif asset["kind"] == "audio":
                        block = f'<section><h2>{name}</h2><audio controls preload="none" src="{src}"></audio></section>'
                    else:
                        block = f'<section><a href="{src}" target="_blank" rel="noopener" data-i18n="openPdf" data-i18n-arg-name="{name}">Abrir PDF: {name}</a></section>'
                    blocks.append((item.get('group_id'), block))
                    builder_media[item['id']] = block
                translations = snapshot.get("translations") or {}
                titles = {"es-MX": snapshot["title"]}
                descriptions = {"es-MX": snapshot["description"]}
                for locale in ("en", "zh-CN"):
                    text = translations.get(locale) or {}
                    if text.get("title"):
                        titles[locale] = text["title"]
                    if text.get("description"):
                        descriptions[locale] = text["description"]
                title_data = html.escape(json.dumps(titles, ensure_ascii=False), quote=True)
                description_data = html.escape(json.dumps(descriptions, ensure_ascii=False), quote=True)
                body_class = 'viewer'
                viewer_style = ''
                extra_head = ''
                if is_album:
                    display = albums.DEFAULT_SETTINGS | snapshot.get('album_settings', {})
                    body_class += ' album-viewer album-' + display['theme'] + ' album-align-' + display['alignment']
                    if not display['show_title']:
                        body_class += ' album-hide-title'
                    viewer_style = albums.accent_style(display)
                    extra_head = '<link rel="stylesheet" href="/albums.css"><script src="/album-viewer.js" defer></script>'
                if is_column:
                    extra_head = '<link rel="stylesheet" href="/columns.css"><link rel="stylesheet" href="/viewer.css"><script src="/album-viewer.js" defer></script><script src="/forms-public.js" defer></script><script src="/column-contact.js" defer></script><script src="/viewer-access.js" defer></script>'
                rendered_blocks = albums.render_intro(snapshot) + '<div id="album-content">' + albums.render(snapshot, blocks) + '</div>' if is_album else ''.join(block for _, block in blocks)
                if snapshot.get('builder'):
                    public_url = os.getenv('QRVEO_PUBLIC_BASE_URL', 'http://127.0.0.1:8765').rstrip('/') + '/q/' + page['slug']
                    if snapshot['builder'].get('schema')==2:
                        language=query.get('lang',['es-MX'])[0]
                        if language not in custom_pages.LANGUAGES: language='es-MX'
                        design_title=snapshot.get('translations',{}).get(language,{}).get('title') or snapshot['title']
                        content=custom_pages.render(snapshot['builder'],design_title,page['slug'],page_editor.current_id(db,page['id']),builder_image_urls,qr_svg(qr_matrix(public_url)),language,video_items=snapshot['assets'])
                        return self.send_bytes(200,content.encode(),'text/html; charset=utf-8',policy=custom_pages.POLICY)
                    rendered_blocks = page_builder.render(snapshot['builder'], builder_media, qr_svg(qr_matrix(public_url)).decode(), builder_image_urls)
                    body_class += ' builder-viewer'
                    extra_head += '<link rel="stylesheet" href="/builder-content.css">'
                if is_column:
                    if embedded:
                        rendered_blocks = columns.render_player(blocks)
                    else:
                        rendered_blocks += learning.render(snapshot,page['slug'])
                        rendered_blocks += columns.render_form(snapshot, page['slug'], page_editor.current_id(db, page['id']))
                    panel=viewers.panel(page)
                    rendered_blocks += '<details class="column-account"><summary data-column-account>Cuenta de espectador</summary>'+panel+'</details>' if embedded else panel
                token = analytics.open_page(db, page, page_editor.current_id(db, page['id']), self.current_user(db))
                extra_head += analytics.tracking_html(token)
                extra_head += embed_head
                rendered_blocks=video_options.decorate(rendered_blocks,snapshot['assets'],page['slug'],page_editor.current_id(db,page['id']))
                extra_head += '<link rel="stylesheet" href="/video-options.css"><script src="/video-playback.js" defer></script>'
                content = f'''<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(snapshot['title'])} · QRVidea</title><link rel="stylesheet" href="/app.css"><script src="/i18n.js" defer></script>{extra_head}</head><body class="{body_class}" data-album-style="{viewer_style}"><main class="view-wrap">{LANGUAGE_CONTROL}<img class="view-logo" src="/qrvidea.svg" alt="QRVidea"><p class="kicker" data-i18n="sharedContent">CONTENIDO COMPARTIDO</p><h1 data-localized-text="{title_data}" data-page-title>{html.escape(snapshot['title'])}</h1><p data-localized-text="{description_data}">{html.escape(snapshot['description'])}</p>{rendered_blocks}<small data-i18n="viewerFooter">Estás viendo contenido publicado en QRVidea.</small></main></body></html>'''
                return self.send_bytes(200, content.encode(), "text/html; charset=utf-8",policy=custom_pages.POLICY if embedded else None)
            if len(parts) == 4 and parts[:2] == ["api", "pages"] and parts[3].startswith("qr"):
                user = self.require_user(db)
                if not user:
                    return
                page = db.execute("SELECT * FROM pages WHERE id=?", (parts[2],)).fetchone()
                if not page or page["workspace_id"] != user["workspace_id"] or not page["published_json"]:
                    return self.error(404, "Publica la página antes de descargar el QR.")
                matrix = qr_matrix(page_data(db, page)["public_url"])
                preview = parts[3].startswith("qr-preview.")
                kind = parts[3].split(".")[-1]
                if query.get('styled') == ['1']:
                    try:
                        settings = qr_exports.options({key: value[0] for key, value in query.items()})
                        if kind not in ('svg', 'png', 'pdf'):
                            return self.error(404, 'Ruta no encontrada.')
                        raw = qr_exports.pdf([(page['slug'], matrix)], settings) if kind == 'pdf' else getattr(qr_exports, kind)(matrix, settings)
                        mime = {'svg': 'image/svg+xml', 'png': 'image/png', 'pdf': 'application/pdf'}[kind]
                        return self.send_bytes(200, raw, mime, None if preview else {'Content-Disposition': f'attachment; filename="qrvidea-{page["slug"]}.{kind}"'})
                    except media_library.LibraryError as error:
                        return self.library_error(error)
                if kind == "svg":
                    return self.send_bytes(200, qr_svg(matrix), "image/svg+xml",
                                           None if preview else {"Content-Disposition": f'attachment; filename="qrvidea-{page["slug"]}.svg"'})
                if kind == "png":
                    return self.send_bytes(200, qr_png(matrix), "image/png",
                                           {"Content-Disposition": f'attachment; filename="qrvidea-{page["slug"]}.png"'})
        return self.error(404, "Ruta no encontrada.")

    def do_POST(self):
        if not self.same_origin():
            return
        path = urlparse(self.path).path
        query = parse_qs(urlparse(self.path).query)
        if path in ("/api/login", "/api/register", "/api/guest", "/api/recover"):
            return self.send_json(
                410,
                {
                    "error": "账号体系已迁移到 b 后台。",
                    "code": "backendMoved",
                },
            )
        if marketing_leads.handle(self, 'POST', path, query, DATA):
            return
        parts = path.strip("/").split("/")
        try:
            raw = self.body()
            with connect() as db:
                db.execute('BEGIN IMMEDIATE')
                if path == '/api/qr/export':
                    user = self.require_user(db)
                    if not user: return
                    try:
                        body = json_object(raw)
                        ids = body.get('ids')
                        kind = body.get('format', 'zip')
                        if not isinstance(ids, list) or not 1 <= len(ids) <= 50 or any(not isinstance(value, str) for value in ids) or len(set(ids)) != len(ids) or kind not in ('zip', 'csv', 'pdf'):
                            raise media_library.LibraryError(400, 'errorQrSelection')
                        settings = qr_exports.options(body) if kind != 'csv' else None
                        selected = []
                        for identity in ids:
                            page = db.execute('SELECT * FROM pages WHERE id=? AND workspace_id=?', (identity, user['workspace_id'])).fetchone()
                            if not page or not page['published_json'] or page['archived_at']:
                                raise media_library.LibraryError(404, 'errorPageNotFound')
                            selected.append((page, page_data(db, page)['public_url']))
                        output = io.BytesIO()
                        if kind == 'pdf':
                            payload = qr_exports.pdf([(page['slug'], qr_matrix(url)) for page, url in selected], settings)
                            mime, extension = 'application/pdf', 'pdf'
                        elif kind == 'csv':
                            text = io.StringIO(newline='')
                            writer = csv.writer(text)
                            writer.writerow(['qr_id', 'title', 'state', 'content_type', 'public_url'])
                            for page, url in selected:
                                title = page['title']
                                if title.lstrip().startswith(('=', '+', '-', '@')) or title.startswith(('\t', '\r', '\n')): title = "'" + title
                                writer.writerow([page['id'], title, page['state'], page['content_type'], url])
                            payload, mime, extension = ('\ufeff' + text.getvalue()).encode(), 'text/csv; charset=utf-8', 'csv'
                        else:
                            with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
                                for page, url in selected:
                                    matrix = qr_matrix(url)
                                    for format_name in ('png', 'svg'):
                                        archive.writestr('qrvidea-' + page['slug'] + '.' + format_name, getattr(qr_exports, format_name)(matrix, settings))
                            payload, mime, extension = output.getvalue(), 'application/zip', 'zip'
                        return self.send_bytes(200, payload, mime, {'Content-Disposition': f'attachment; filename="qrvidea-codes.{extension}"'})
                    except media_library.LibraryError as error:
                        return self.library_error(error)
                if parts[:2] == ['api', 'viewer']:
                    body = json_object(raw)
                    audience = viewers.current(db, self.headers.get('Cookie'))
                    if len(parts) == 3 and parts[2] in ('register', 'login'):
                        try:
                            viewer_id = viewers.authenticate(db, parts[2], body, self.client_address[0], password_matches, password_hash, DUMMY_PASSWORD_HASH)
                        except (media_library.LibraryError, account_security.SecurityError) as error:
                            db.commit()
                            return self.library_error(error)
                        return self.send_json(201 if parts[2] == 'register' else 200, {'ok': True}, viewers.session(db, viewer_id, os.getenv('QRVEO_PUBLIC_BASE_URL', '').startswith('https://')))
                    if parts == ['api', 'viewer', 'logout']:
                        db.execute('DELETE FROM viewer_sessions WHERE token_hash=?', (viewers.digest(self.headers.get('Cookie')),))
                        return self.send_json(200, {'ok': True}, {'Set-Cookie': 'qrveo_viewer=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})
                    if parts == ['api', 'viewer', 'unsubscribe']:
                        if not audience:
                            raise media_library.LibraryError(401, 'errorViewerLogin')
                        if set(body) != {'slug'} or not isinstance(body['slug'], str) or len(body['slug']) > 80:
                            raise media_library.LibraryError(400, 'errorBadRequest')
                        db.execute('DELETE FROM viewer_subscriptions WHERE viewer_id=? AND page_id IN (SELECT id FROM pages WHERE slug=?)', (audience['id'], body['slug']))
                        return self.send_json(200, {'ok': True})
                    if len(parts) == 5 and parts[2] == 'columns':
                        page = viewers.published(db, parts[3])
                        viewers.viewer_action(db, page, audience, parts[4], body)
                        return self.send_json(200, viewers.status(db, page, audience, self.current_user(db)))
                    raise media_library.LibraryError(404, 'errorBadRequest')
                if len(parts) == 4 and parts[:2] == ['api', 'public'] and parts[3] == 'playback':
                    page = db.execute('SELECT * FROM pages WHERE slug=?', (parts[2],)).fetchone()
                    if page:
                        viewers.require_access(db, page, viewers.current(db, self.headers.get('Cookie')), self.current_user(db))
                    return self.send_json(200, analytics.submit(db, parts[2], json_object(raw)))
                if len(parts) == 4 and parts[:2] == ['api', 'public'] and parts[3] == 'responses':
                    viewers.require_access(db, viewers.published(db, parts[2]), viewers.current(db, self.headers.get('Cookie')), self.current_user(db))
                    return self.send_json(200, columns.submit(db, parts[2], json_object(raw), self.client_address[0]))
                if len(parts)==4 and parts[:2]==['api','public'] and parts[3]=='design-response':
                    return self.send_json(200,custom_pages.submit(db,parts[2],json_object(raw),self.client_address[0]))
                if path == '/api/recover' or path.startswith('/api/security/'):
                    return self.security_request(db, path, json_object(raw))
                if path == "/api/guest":
                    user = self.current_user(db)
                    if not user:
                        user_id = secrets.token_urlsafe(12)
                        started = int(time.time())
                        expires = started + GUEST_SECONDS
                        db.execute("INSERT INTO users(id,kind,trial_started_at,expires_at) VALUES(?,'guest',?,?)", (user_id, started, expires))
                    else:
                        user_id = user["id"]
                        expires = user['expires_at']
                    duration = max(0, expires - int(time.time())) if not user or user['kind'] == 'guest' else 30 * 24 * 60 * 60
                    return self.send_json(200, {"kind": user["kind"] if user else "guest"}, self.session_headers(db, user_id, duration))
                if path == "/api/register":
                    body = json_object(raw)
                    try:
                        email, password = account_security.credentials(body)
                    except account_security.SecurityError as error:
                        return self.library_error(error)
                    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
                        return self.library_error(media_library.LibraryError(400, 'errorTeamEmail'))
                    if not account_security.valid_password(password):
                        return self.library_error(media_library.LibraryError(400, 'errorPasswordPolicy'))
                    if db.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
                        return self.error(409, "Este correo ya está registrado.")
                    first_registered = not db.execute("SELECT 1 FROM users WHERE kind='registered' LIMIT 1").fetchone()
                    current = self.current_user(db)
                    if current and current["kind"] == "guest":
                        user_id = current["id"]
                        db.execute("UPDATE users SET email=?,password_hash=?,kind='registered',expires_at=NULL WHERE id=?",
                                   (email, password_hash(password), user_id))
                    else:
                        user_id = secrets.token_urlsafe(12)
                        db.execute("INSERT INTO users(id,email,password_hash,kind) VALUES(?,?,?,'registered')",
                                   (user_id, email, password_hash(password)))
                    if first_registered:
                        # Adopt pages from the earlier single-user local prototype once.
                        teams.personal(db, user_id)
                        db.execute("UPDATE pages SET owner_id=?,workspace_id=? WHERE owner_id IS NULL", (user_id, user_id))
                        db.execute('UPDATE assets SET owner_id=?,workspace_id=? WHERE owner_id IS NULL', (user_id, user_id))
                    db.execute('DELETE FROM sessions WHERE user_id=?', (user_id,))
                    return self.send_json(201, {"email": email, "kind": "registered"}, self.session_headers(db, user_id))
                if path == "/api/login":
                    body = json_object(raw)
                    try:
                        user = account_security.login(db, body, self.client_address[0], password_matches, DUMMY_PASSWORD_HASH)
                    except account_security.SecurityError as error:
                        db.commit()
                        return self.library_error(error)
                    return self.send_json(200, {"email": user['email'], "kind": "registered"}, self.session_headers(db, user["id"]))
                if path == "/api/logout":
                    cookie = SimpleCookie()
                    cookie.load(self.headers.get("Cookie", ""))
                    if cookie.get("qrveo_session"):
                        db.execute("DELETE FROM sessions WHERE token_hash=?", (hashlib.sha256(cookie["qrveo_session"].value.encode()).hexdigest(),))
                    return self.send_json(200, {"ok": True}, {"Set-Cookie": "qrveo_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"})
                if parts[:2] in (['api', 'team'], ['api', 'workspaces']):
                    return self.team_request(db, parts, json_object(raw))
                user = self.require_user(db)
                if not user:
                    return
                permission = 'edit'
                if path == '/api/response-action':
                    teams.require(user, 'manage_content')
                    if user['kind'] != 'registered': raise media_library.LibraryError(403, 'errorColumnRegister')
                    columns.response_action(db, None, json_object(raw), workspace_id=user['workspace_id'])
                    return self.send_json(200, {'ok': True})
                if path=='/api/categories':
                    return self.send_json(200,content_categories.change(db,user,json_object(raw),query.get('summary')!=['1']))
                if path=='/api/custom-page/validate':
                    teams.require(user,'edit')
                    return self.send_json(200,custom_pages.validate(db,{'workspace_id':user['workspace_id']},json_object(raw).get('document',{})))
                if path=='/api/custom-page/preview':
                    teams.require(user,'edit')
                    return self.send_json(200,custom_pages.preview(db,user['workspace_id'],json_object(raw)))
                if path == '/api/pages/builder':
                    builder_body = json_object(raw)
                    if type(builder_body.get('publish', False)) is not bool or builder_body.get('content_type', 'page') != 'page':
                        raise media_library.LibraryError(400, 'builderInvalid')
                    if builder_body.get('publish', False): permission = 'publish'
                if path=='/api/columns/batch':
                    if user['kind']!='registered':raise media_library.LibraryError(403,'errorColumnRegister')
                    return self.send_json(200,column_management.batch(db,user,json_object(raw)))
                if parts[:2] in (['api','audience'], ['api','viewer-requests']): permission='manage_content'
                if len(parts) == 4 and parts[:2] == ['api', 'pages'] and parts[3] in ('publish', 'pause', 'resume', 'rollback', 'builder-publish'):
                    permission = 'publish'
                if len(parts) == 4 and parts[:2] == ['api', 'assets'] and parts[3] == 'restore':
                    permission = 'manage_content'
                if len(parts) == 4 and parts[:2] == ['api', 'pages'] and parts[3] in ('archive', 'restore-album', 'response-action', 'viewer-review'):
                    permission = 'manage_content'
                teams.require(user, permission)
                if parts[:2] == ['api', 'viewer-requests']:
                    if user['kind'] != 'registered': raise media_library.LibraryError(403, 'errorColumnRegister')
                    if parts != ['api', 'viewer-requests', 'review']: raise media_library.LibraryError(404, 'errorViewerRequestMissing')
                    return self.send_json(200, request_queue.review(db, user, json_object(raw)))
                if parts[:2]==['api','audience']:
                    if user['kind']!='registered': raise media_library.LibraryError(403,'errorColumnRegister')
                    if parts==['api','audience','create']: return self.send_json(201,audience_management.create(db,user,json_object(raw)))
                    if parts==['api','audience','batch']: return self.send_json(200,audience_management.batch(db,user,json_object(raw)))
                    if len(parts)==4 and parts[2]=='tags': return self.send_json(200,audience_management.tag_change(db,user,parts[3],json_object(raw)))
                    if len(parts)!=4: raise media_library.LibraryError(404,'errorAudienceMissing')
                    return self.send_json(200,audience_management.change(db,user,parts[2],parts[3],json_object(raw)))
                if parts[:2] == ['api','form-templates']:
                    if user['kind'] != 'registered': raise media_library.LibraryError(403,'errorColumnRegister')
                    if len(parts)==2:
                        return self.send_json(201,form_templates.save(db,user,json_object(raw)))
                    if len(parts)==4 and parts[3]=='versions':
                        return self.send_json(200,form_templates.save(db,user,json_object(raw),parts[2]))
                    raise media_library.LibraryError(404,'errorTemplateMissing')
                if path == '/api/folders':
                    return self.send_json(201, media_library.folder_save(db, user['workspace_id'], json_object(raw)))
                if path == '/api/assets/batch':
                    return self.send_json(200, media_library.batch(db, user, json_object(raw)))
                if path == '/api/uploads':
                    return self.send_json(201, upload_sessions.create(db, DATA, user, json_object(raw), TYPES))
                if len(parts) == 4 and parts[:2] == ['api', 'uploads'] and parts[3] == 'complete':
                    try:
                        asset = upload_sessions.complete(db, DATA, user, parts[2], valid_file, TYPES)
                    except media_library.LibraryError as error:
                        if error.code in ('errorUploadChecksum', 'errorFileInvalid'):
                            upload_sessions.cancel(db, DATA, user, parts[2])
                            db.commit()  # Terminal invalid bytes release their reservation.
                        raise
                    db.commit()
                    try:
                        upload_sessions.discard_chunks(DATA, upload_sessions.get(db, user, parts[2]))
                    except OSError:
                        self.log_error('Completed upload chunks will be cleaned on expiry.')
                    return self.send_json(200, asset)
                if path == '/api/assets':
                    asset = media_library.store_upload(db, DATA, user, raw,
                        self.headers.get('Content-Type', '').split(';')[0],
                        unquote(self.headers.get('X-File-Name', 'archivo')), valid_file, TYPES)
                    return self.send_json(201, asset)
                if len(parts) == 4 and parts[:2] == ['api', 'assets']:
                    if parts[3] == 'process':
                        asset = media_library.owned(db, user['workspace_id'], parts[2])
                        result = media_processing.retry(db, asset, json_object(raw).get('version_id'))
                        return self.send_json(200, result)
                    if parts[3] == 'replace':
                        asset = media_library.store_upload(db, DATA, user, raw,
                            self.headers.get('Content-Type', '').split(';')[0],
                            unquote(self.headers.get('X-File-Name', 'archivo')), valid_file, TYPES, replace_id=parts[2])
                        return self.send_json(200, asset)
                    if parts[3] == 'restore':
                        return self.send_json(200, media_library.restore(db, user, parts[2]))
                if path in ("/api/pages", "/api/pages/builder"):
                    body = json_object(raw)
                    content_type = body.get('content_type', 'page')
                    if content_type not in ('page', 'album', 'column'):
                        raise media_library.LibraryError(400, 'errorBadRequest')
                    if content_type == 'album' and user['kind'] == 'guest':
                        raise media_library.LibraryError(403, 'errorAlbumRegister')
                    if content_type == 'column' and user['kind'] == 'guest':
                        raise media_library.LibraryError(403, 'errorColumnRegister')
                    title = str(body.get("title", "")).strip()[:120]
                    description = str(body.get("description", "")).strip()[:1000]
                    if not title:
                        return self.error(400, "Agrega un título.")
                    if user["kind"] == "guest" and db.execute("SELECT COUNT(*) FROM pages WHERE workspace_id=?", (user["workspace_id"],)).fetchone()[0] >= 1:
                        return self.error(403, "La prueba permite una página.")
                    page_id, slug = secrets.token_urlsafe(12), secrets.token_urlsafe(9)
                    quotas.check(db, user['workspace_id'], {'page': 'pages', 'album': 'albums', 'column': 'columns'}[content_type])
                    translations = clean_translations(body)
                    db.execute("INSERT INTO pages(id,slug,title,description,translations_json,owner_id,workspace_id,content_type) VALUES(?,?,?,?,?,?,?,?)", (page_id, slug, title, description, json.dumps(translations, ensure_ascii=False), user["id"], user['workspace_id'], content_type))
                    if path == '/api/pages/builder':
                        page_builder.save(db, page_editor.owned(db, user['workspace_id'], page_id), body)
                        if body.get('publish', False):
                            publication.apply(db, page_editor.owned(db, user['workspace_id'], page_id), user, 'publish')
                    return self.send_json(201, page_data(db, db.execute("SELECT * FROM pages WHERE id=?", (page_id,)).fetchone()))
                if len(parts) == 4 and parts[:2] == ["api", "pages"]:
                    page = db.execute("SELECT * FROM pages WHERE id=?", (parts[2],)).fetchone()
                    if not page or page["workspace_id"] != user["workspace_id"]:
                        return self.error(404, "Página no encontrada.")
                    action = parts[3]
                    if action=='video-options':
                        albums.active(page)
                        return self.send_json(200,video_options.save(db,page,json_object(raw)))
                    if action=='video-preview':
                        value=json_object(raw)
                        if set(value)!={'html'} or not isinstance(value['html'],str) or len(value['html'])>600000:raise media_library.LibraryError(400,'videoOptionsInvalid')
                        markup=video_options.decorate(custom_pages.clean_html(value['html']),[media_library.snapshot_item(row) for row in media_library.draft_assets(db,page['id'])],page['slug'],'',preview={'page_id':page['id'],'workspace_id':page['workspace_id']})
                        return self.send_json(200,{'html':markup})
                    if action in ('form-template','form-reset','learning-materials'):
                        albums.active(page)
                        body=json_object(raw)
                        if action=='form-template': form_templates.bind(db,page,body)
                        elif action=='learning-materials': learning.save(db,page,body)
                        else:
                            columns.require_column(page)
                            if set(body)!={'purpose'} or body['purpose'] not in ('contact','application'): raise media_library.LibraryError(400,'errorBadRequest')
                            field='column_settings_json' if body['purpose']=='contact' else 'application_form_json'
                            db.execute('UPDATE pages SET '+field+"='{}' WHERE id=?",(page['id'],))
                        return self.send_json(200,page_data(db,db.execute('SELECT * FROM pages WHERE id=?',(page['id'],)).fetchone()))
                    if action == 'viewer-review':
                        viewers.review(db, page, user, json_object(raw))
                        return self.send_json(200, {'ok': True})
                    if action == 'viewer-settings':
                        albums.active(page)
                        viewers.save_mode(db, page, json_object(raw))
                        return self.send_json(200, page_data(db, db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone()))
                    if action == 'response-action':
                        columns.response_action(db, page, json_object(raw))
                        return self.send_json(200, {'ok': True})
                    if action == 'column-settings':
                        albums.active(page)
                        columns.save(db, page, json_object(raw))
                        return self.send_json(200, page_data(db, db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone()))
                    if action in ('groups', 'remove-group', 'group-order', 'move-video', 'add-to-groups', 'remove-entry', 'album-settings', 'archive', 'restore-album'):
                        albums.mutate(db, page, action, json_object(raw))
                        return self.send_json(200, page_data(db, db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone()))
                    albums.active(page)
                    if action in ('builder', 'builder-publish'):
                        page_builder.save(db, page, json_object(raw))
                        page = page_editor.owned(db, user['workspace_id'], page['id'])
                        if action == 'builder-publish':
                            publication.apply(db, page, user, 'publish')
                        return self.send_json(200, page_data(db, page_editor.owned(db, user['workspace_id'], page['id'])))
                    if action in ('order', 'cover', 'rollback'):
                        body = json_object(raw)
                        if action == 'order':
                            page_editor.reorder(db, page, body)
                        elif action == 'cover':
                            page_editor.cover(db, page, body)
                        else:
                            page_editor.rollback(db, page, body, user['id'])
                        return self.send_json(200, page_data(db, db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone()))
                    if action == "assets":
                        asset = media_library.store_upload(db, DATA, user, raw,
                            self.headers.get('Content-Type', '').split(';')[0],
                            unquote(self.headers.get('X-File-Name', 'archivo')), valid_file, TYPES, page_id=page['id'])
                        return self.send_json(201, asset)
                    if action == 'attach':
                        media_library.attach(db, user['workspace_id'], page['id'], json_object(raw).get('asset_ids'))
                        return self.send_json(200, page_data(db, page))
                    if action in ('publish','pause','resume'):
                        publication.apply(db,page,user,action)
                    else:
                        return self.error(404, "Acción no encontrada.")
                    return self.send_json(200, page_data(db, db.execute("SELECT * FROM pages WHERE id=?", (page["id"],)).fetchone()))
        except media_library.LibraryError as error:
            return self.library_error(error)
        except (ValueError, json.JSONDecodeError):
            return self.error(400, "Solicitud inválida.")
        return self.error(404, "Ruta no encontrada.")

    def do_PUT(self):
        if not self.same_origin():
            return
        parts = urlparse(self.path).path.strip("/").split("/")
        if parts == ['api', 'usage']:
            try:
                body = json_object(self.body())
                with connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    user = self.require_user(db)
                    if not user:
                        return
                    return self.send_json(200, quotas.save(db, DATA, user, body))
            except media_library.LibraryError as error:
                return self.library_error(error)
            except ValueError:
                return self.error(400, 'Solicitud inválida.')
        if parts[:2] in (['api', 'team'], ['api', 'workspaces']):
            try:
                body = json_object(self.body())
                with connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    return self.team_request(db, parts, body)
            except media_library.LibraryError as error:
                return self.library_error(error)
            except ValueError:
                return self.error(400, 'Solicitud inválida.')
        if len(parts) == 3 and parts[:2] == ['api', 'uploads']:
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= upload_sessions.CHUNK_SIZE:
                    return self.error(400, 'Solicitud inválida.')
                raw = self.rfile.read(size)
                with connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    user = self.require_user(db)
                    if not user:
                        return
                    teams.require(user, 'edit')
                    return self.send_json(200, upload_sessions.chunk(db, DATA, user, parts[2], self.headers.get('Upload-Offset'), raw))
            except media_library.LibraryError as error:
                return self.library_error(error)
            except ValueError:
                return self.error(400, 'Solicitud inválida.')
        if len(parts) != 3 or parts[0] != 'api' or parts[1] not in ('pages', 'assets', 'folders'):
            return self.error(404, "Ruta no encontrada.")
        try:
            body = json_object(self.body())
            if parts[1] in ('assets', 'folders'):
                with connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    user = self.require_user(db)
                    if not user:
                        return
                    teams.require(user, 'edit')
                    if parts[1] == 'folders':
                        return self.send_json(200, media_library.folder_save(db, user['workspace_id'], body, parts[2]))
                    return self.send_json(200, media_library.update_metadata(db, user['workspace_id'], parts[2], body))
            title = str(body.get("title", "")).strip()[:120]
            description = str(body.get("description", "")).strip()[:1000]
            translations = clean_translations(body)
            if not title:
                return self.error(400, "Agrega un título.")
        except media_library.LibraryError as error:
            return self.library_error(error)
        except (ValueError, json.JSONDecodeError):
            return self.error(400, "Solicitud inválida.")
        with connect() as db:
            db.execute('BEGIN IMMEDIATE')
            user = self.require_user(db)
            if not user:
                return
            try:
                teams.require(user, 'edit')
            except media_library.LibraryError as error:
                return self.library_error(error)
            page = db.execute("SELECT * FROM pages WHERE id=? AND workspace_id=?", (parts[2], user["workspace_id"])).fetchone()
            if not page:
                return self.error(404, "Página no encontrada.")
            if page['archived_at']:
                return self.send_json(409, {'code': 'errorAlbumArchived'})
            db.execute("UPDATE pages SET title=?,description=?,translations_json=? WHERE id=?", (title, description, json.dumps(translations, ensure_ascii=False), parts[2]))
            db.execute('UPDATE pages SET builder_version=builder_version+1 WHERE id=?', (parts[2],))
            return self.send_json(200, page_data(db, db.execute("SELECT * FROM pages WHERE id=?", (parts[2],)).fetchone()))

    def do_DELETE(self):
        if not self.same_origin():
            return
        parts = urlparse(self.path).path.strip("/").split("/")
        if len(parts) == 3 and parts[:2] == ['api', 'folders']:
            try:
                with connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    user = self.require_user(db)
                    if not user:
                        return
                    teams.require(user, 'manage_content')
                    return self.send_json(200, media_library.folder_delete(db, user['workspace_id'], parts[2]))
            except media_library.LibraryError as error:
                return self.library_error(error)
        if parts[:2] in (['api', 'team'], ['api', 'workspaces']):
            try:
                with connect() as db:
                    db.execute('BEGIN IMMEDIATE')
                    return self.team_request(db, parts)
            except media_library.LibraryError as error:
                return self.library_error(error)
        if len(parts) == 3 and parts[:2] == ['api', 'uploads']:
            with connect() as db:
                db.execute('BEGIN IMMEDIATE')
                user = self.require_user(db)
                if not user:
                    return
                try:
                    teams.require(user, 'edit')
                    return self.send_json(200, upload_sessions.cancel(db, DATA, user, parts[2]))
                except media_library.LibraryError as error:
                    return self.library_error(error)
        library_delete = len(parts) == 3 and parts[:2] == ['api', 'assets']
        if not library_delete and (len(parts) != 5 or parts[:2] != ["api", "pages"] or parts[3] != "assets"):
            return self.error(404, "Ruta no encontrada.")
        with connect() as db:
            db.execute('BEGIN IMMEDIATE')
            user = self.require_user(db)
            if not user:
                return
            try:
                teams.require(user, 'manage_content' if library_delete else 'edit')
            except media_library.LibraryError as error:
                return self.library_error(error)
            if library_delete:
                try:
                    return self.send_json(200, media_library.trash(db, user, parts[2]))
                except media_library.LibraryError as error:
                    return self.library_error(error)
            asset = db.execute("""SELECT r.asset_id AS id FROM page_assets r JOIN pages p ON p.id=r.page_id
                WHERE r.asset_id=? AND r.page_id=? AND p.workspace_id=?""", (parts[4], parts[2], user["workspace_id"])).fetchone()
            if not asset:
                return self.error(404, "Archivo no encontrado.")
            try:
                media_library.page_target(db, user['workspace_id'], parts[2])
            except media_library.LibraryError as error:
                return self.library_error(error)
            db.execute('DELETE FROM page_assets WHERE page_id=? AND asset_id=?', (parts[2], asset['id']))
            return self.send_json(200, {"removed": asset["id"]})


if __name__ == "__main__":
    initialize()
    host = os.getenv("QRVEO_BIND_HOST", "127.0.0.1")
    port = int(os.getenv("QRVEO_PORT", "8765"))
    print(f"QRVidea local: http://{host}:{port}")
    httpd = ThreadingHTTPServer((host, port), Handler)
    worker = media_processing.Worker(DATA, DB)
    worker.start()
    try:
        httpd.serve_forever()
    finally:
        marketing_leads.stop()
        worker.stop()
        httpd.server_close()
