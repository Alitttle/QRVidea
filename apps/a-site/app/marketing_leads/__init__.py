"""QRVidea platform acquisition. Deliberately independent of SaaS users and workspaces."""
import hashlib
import csv
import hmac
import io
import json
import re
import secrets
import smtplib
import threading
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from email.message import EmailMessage
from http.cookies import SimpleCookie
from pathlib import Path

EMAIL = re.compile(r'^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$')
CONSENT = 'consultation-followup-v1'
COOKIE = 'qrveo_platform_session'


class LeadError(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password):
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        raise LeadError(400, 'password')
    salt = secrets.token_hex(16)
    value = hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 600000).hex()
    return f'{salt}:{value}'


def matches(password, stored):
    salt, expected = stored.split(':')
    actual = hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 600000).hex()
    return hmac.compare_digest(actual, expected)


def validate(body):
    allowed = {'submissionId', 'name', 'email', 'whatsapp', 'question', 'locale', 'source', 'consent', 'website'}
    if not isinstance(body, dict) or set(body) - allowed:
        raise LeadError(400, 'invalid')
    values = {}
    for key, maximum in [('submissionId', 36), ('name', 100), ('email', 254), ('whatsapp', 30),
                         ('question', 2000), ('locale', 8), ('source', 16), ('website', 200)]:
        value = body.get(key, '')
        if not isinstance(value, str) or len(value) > maximum or '\x00' in value:
            raise LeadError(400, 'invalid')
        values[key] = value.strip()
    try:
        if str(uuid.UUID(values['submissionId'])) != values['submissionId']:
            raise ValueError()
    except ValueError:
        raise LeadError(400, 'invalid') from None
    values['email'] = values['email'].lower()
    values['whatsapp'] = re.sub(r'[\s()\-]', '', values['whatsapp'])
    if values['email'] and not EMAIL.fullmatch(values['email']):
        raise LeadError(400, 'contact')
    if values['whatsapp'] and not re.fullmatch(r'\+[1-9]\d{7,14}', values['whatsapp']):
        raise LeadError(400, 'contact')
    if not values['email'] and not values['whatsapp']:
        raise LeadError(400, 'contact')
    if not values['question'] or body.get('consent') is not True:
        raise LeadError(400, 'consent')
    if values['locale'] not in ('es-MX', 'en', 'zh-CN') or values['source'] not in ('/', '/faq'):
        raise LeadError(400, 'invalid')
    return values


class Service:
    def __init__(self, config):
        self.config = config
        self.stopping = threading.Event()
        self.worker = None
        self.notification_lock = threading.Lock()
        self.dummy_password = password_hash(secrets.token_urlsafe(24))

    @contextmanager
    def db(self):
        import pymysql
        values = self.config['mysql']
        connection = pymysql.connect(host=values.get('host', '127.0.0.1'), port=int(values['port']),
                                     user=values['user'], password=values['password'], database=values['database'],
                                     charset='utf8mb4', cursorclass=pymysql.cursors.DictCursor,
                                     connect_timeout=3, read_timeout=5, write_timeout=5)
        try:
            with connection.cursor() as cursor:
                yield cursor
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def initialize(self):
        with self.db() as db:
            for statement in Path(__file__).with_name('schema.sql').read_text().split(';'):
                if statement.strip():
                    db.execute(statement)
            # Preserve existing records while adopting the requested follow-up terminology.
            db.execute("UPDATE marketing_leads SET status='resolved' WHERE status='closed'")

    def limit(self, scope, identity, maximum, seconds=900):
        now = int(time.time())
        key = hmac.new(self.config['rateSecret'].encode(), f'{scope}:{identity}:{now // seconds}'.encode(), hashlib.sha256).hexdigest()
        with self.db() as db:
            db.execute('INSERT INTO marketing_rate_limits VALUES(%s,1,%s) ON DUPLICATE KEY UPDATE hits=hits+1', (key, now + seconds))
            db.execute('SELECT hits FROM marketing_rate_limits WHERE rate_key=%s', (key,))
            hits = db.fetchone()['hits']
            db.execute('DELETE FROM marketing_rate_limits WHERE expires_at<%s LIMIT 100', (now,))
        if hits > maximum:
            raise LeadError(429, 'rate')

    def submit(self, body, ip):
        self.limit('submit', ip, 12)
        values = validate(body)
        if values['website']:
            return {'accepted': True}
        now, identity = int(time.time()), str(uuid.uuid4())
        with self.db() as db:
            # Atomic lead + outbox creation; request retries do not create additional outbox records.
            db.execute('INSERT IGNORE INTO marketing_leads '
                       '(id,submission_id,name,email,whatsapp,question,locale,source_path,consent_version,created_at,updated_at) '
                       'VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                       (identity, values['submissionId'], values['name'], values['email'], values['whatsapp'],
                        values['question'], values['locale'], values['source'], CONSENT, now, now))
            if db.rowcount:
                db.execute('INSERT INTO marketing_notification_outbox(lead_id,next_attempt_at) VALUES(%s,%s)', (identity, now))
        return {'accepted': True}

    def audit(self, db, operator, action, target=''):
        db.execute('INSERT INTO marketing_audit(operator_id,action,target_id,created_at) VALUES(%s,%s,%s,%s)',
                   (operator['id'], action, target, int(time.time())))

    def add_operator(self, email, password, role, actor=None):
        if role not in ('owner', 'marketing_operator') or (actor is not None and (actor['role'] != 'owner' or role != 'marketing_operator')):
            raise LeadError(403, 'forbidden')
        email = email.strip().lower() if isinstance(email, str) else ''
        if not EMAIL.fullmatch(email) or len(email) > 254:
            raise LeadError(400, 'contact')
        value, identity = password_hash(password), str(uuid.uuid4())
        with self.db() as db:
            if role == 'owner':
                db.execute('SELECT COUNT(*) AS n FROM marketing_operators WHERE role=%s', ('owner',))
                if db.fetchone()['n']:
                    raise LeadError(409, 'owner_exists')
            db.execute('SELECT id FROM marketing_operators WHERE email=%s', (email,))
            if db.fetchone():
                raise LeadError(409, 'exists')
            db.execute('INSERT INTO marketing_operators VALUES(%s,%s,%s,%s,TRUE,%s)', (identity, email, value, role, int(time.time())))
            self.audit(db, actor or {'id': identity}, 'operator.create', identity)
        return identity

    def login(self, body, ip):
        email, password = body.get('email', ''), body.get('password', '')
        if not isinstance(email, str) or not isinstance(password, str) or len(email) > 254 or len(password) > 128:
            raise LeadError(400, 'invalid')
        self.limit('login-ip', ip, 20)
        self.limit('login-email', email.strip().lower(), 10)
        with self.db() as db:
            db.execute('SELECT * FROM marketing_operators WHERE email=%s', (email.strip().lower(),))
            user = db.fetchone()
            valid = matches(password, user['password_hash'] if user else self.dummy_password)
            if not valid or not user or not user['active']:
                raise LeadError(401, 'credentials')
            token, csrf, now = secrets.token_urlsafe(32), secrets.token_hex(32), int(time.time())
            db.execute('DELETE FROM marketing_sessions WHERE expires_at<%s OR last_seen<%s', (now, now-1800))
            db.execute('INSERT INTO marketing_sessions VALUES(%s,%s,%s,%s,%s)', (digest(token), user['id'], csrf, now+28800, now))
            self.audit(db, user, 'session.login')
        return token

    def authenticate(self, token, csrf=None):
        if not token:
            raise LeadError(401, 'auth')
        now = int(time.time())
        with self.db() as db:
            db.execute('SELECT o.id,o.email,o.role,s.csrf FROM marketing_sessions s JOIN marketing_operators o ON o.id=s.operator_id '
                       'WHERE s.token_hash=%s AND s.expires_at>%s AND s.last_seen>%s AND o.active=TRUE', (digest(token), now, now-1800))
            user = db.fetchone()
            if not user or user['role'] not in ('owner', 'marketing_operator'):
                raise LeadError(401, 'auth')
            if csrf is not None and not hmac.compare_digest(user['csrf'], csrf):
                raise LeadError(403, 'csrf')
            db.execute('UPDATE marketing_sessions SET last_seen=%s WHERE token_hash=%s', (now, digest(token)))
        return user

    @staticmethod
    def lead_filter(filters):
        if set(filters) - {'status', 'contact', 'since', 'until'}:
            raise LeadError(400, 'invalid')
        status, contact = filters.get('status', ''), filters.get('contact', '')
        if status not in ('', 'new', 'contacted', 'resolved') or not isinstance(contact, str) or len(contact) > 254 or any(ord(c) < 32 for c in contact):
            raise LeadError(400, 'invalid')
        bounds = {}
        for key in ('since', 'until'):
            value = filters.get(key, '')
            if value == '':
                continue
            if isinstance(value, bool) or not re.fullmatch(r'\d{1,12}', str(value)) or not 0 <= int(value) <= 253402300799:
                raise LeadError(400, 'invalid')
            bounds[key] = int(value)
        if 'since' in bounds and 'until' in bounds and bounds['since'] >= bounds['until']:
            raise LeadError(400, 'invalid')
        clauses, params = [], []
        if status:
            clauses.append('l.status=%s')
            params.append(status)
        contact = contact.strip().lower()
        if contact:
            # Literal substring matching: user-provided % and _ are not SQL wildcards.
            phone = re.sub(r'[\s()\-]', '', contact)
            clauses.append('(LOCATE(%s,LOWER(l.email))>0 OR LOCATE(%s,l.whatsapp)>0)')
            params.extend([contact, phone or contact])
        for key, op in (('since', '>='), ('until', '<')):
            if key in bounds:
                clauses.append(f'l.created_at{op}%s')
                params.append(bounds[key])
        return ('WHERE ' + ' AND '.join(clauses) if clauses else ''), params

    def leads(self, operator, status='', offset=0, filters=None):
        if offset < 0 or offset > 1000000:
            raise LeadError(400, 'invalid')
        where, params = self.lead_filter(filters if filters is not None else {'status': status})
        with self.db() as db:
            db.execute('SELECT COUNT(*) AS total FROM marketing_leads l ' + where, params)
            total = db.fetchone()['total']
            db.execute('SELECT l.id,l.name,l.email,l.whatsapp,l.question,l.locale,l.source_path,l.consent_version,l.status,l.created_at,'
                       'n.state AS notification,n.attempts,n.last_error FROM marketing_leads l '
                       'JOIN marketing_notification_outbox n ON n.lead_id=l.id ' + where + ' ORDER BY l.created_at DESC,l.id LIMIT 50 OFFSET %s', params + [offset])
            rows = db.fetchall()
            self.audit(db, operator, 'leads.read')
        return {'rows': rows, 'total': total, 'offset': offset}

    def export(self, operator, filters):
        where, params = self.lead_filter(filters)
        with self.db() as db:
            db.execute('SELECT id,name,email,whatsapp,question,source_path,status,created_at FROM marketing_leads l '
                       + where + ' ORDER BY created_at DESC,id LIMIT 10001', params)
            rows = db.fetchall()
            if len(rows) > 10000:
                raise LeadError(400, 'export_limit')
            self.audit(db, operator, 'leads.export')
        output = io.StringIO(newline='')
        writer = csv.writer(output)
        writer.writerow(['ID', 'Name', 'Email', 'WhatsApp', 'Inquiry', 'Source page', 'Status', 'Submitted at (UTC)'])
        for row in rows:
            values = [row[key] for key in ('id', 'name', 'email', 'whatsapp', 'question', 'source_path', 'status')]
            values.append(datetime.fromtimestamp(row['created_at'], timezone.utc).isoformat())
            # Quoting alone does not stop spreadsheet formulas. Keep phone numbers as text too.
            writer.writerow(["'" + str(v) if str(v).lstrip().startswith(('=', '+', '-', '@')) or str(v).startswith(('\t', '\r', '\n')) else v for v in values])
        return output.getvalue().encode('utf-8-sig')

    def update(self, operator, identity, body):
        if set(body) != {'status'} or body['status'] not in ('new', 'contacted', 'resolved'):
            raise LeadError(400, 'invalid')
        with self.db() as db:
            db.execute('SELECT id FROM marketing_leads WHERE id=%s FOR UPDATE', (identity,))
            if not db.fetchone():
                raise LeadError(404, 'missing')
            db.execute('UPDATE marketing_leads SET status=%s,updated_at=%s WHERE id=%s', (body['status'], int(time.time()), identity))
            self.audit(db, operator, 'lead.status', identity)

    def operators(self, actor):
        if actor['role'] != 'owner':
            raise LeadError(403, 'forbidden')
        with self.db() as db:
            db.execute('SELECT id,email,role,active FROM marketing_operators ORDER BY created_at')
            return db.fetchall()

    def revoke(self, actor, identity):
        if actor['role'] != 'owner':
            raise LeadError(403, 'forbidden')
        with self.db() as db:
            db.execute('SELECT role FROM marketing_operators WHERE id=%s FOR UPDATE', (identity,))
            item = db.fetchone()
            if not item:
                raise LeadError(404, 'missing')
            if item['role'] == 'owner':
                raise LeadError(403, 'forbidden')
            db.execute('UPDATE marketing_operators SET active=FALSE WHERE id=%s', (identity,))
            db.execute('DELETE FROM marketing_sessions WHERE operator_id=%s', (identity,))
            self.audit(db, actor, 'operator.revoke', identity)

    def notify(self):
        if not self.notification_lock.acquire(blocking=False):
            return
        try:
            with self.db() as db:
                db.execute("SELECT l.*,n.attempts FROM marketing_notification_outbox n JOIN marketing_leads l ON l.id=n.lead_id "
                           "WHERE n.state<>'sent' AND n.next_attempt_at<=%s ORDER BY n.next_attempt_at LIMIT 3 FOR UPDATE SKIP LOCKED", (int(time.time()),))
                for lead in db.fetchall():
                    try:
                        mail = EmailMessage()
                        mail['From'] = 'QRVidea <veo@qrveo.local>'
                        mail['To'] = self.config.get('notifyTo', 'marketing@qrveo.local')
                        mail['Subject'] = f"QRVidea marketing lead {lead['id']}"
                        mail['Message-ID'] = f"<{lead['id']}@qrveo.local>"
                        mail.set_content(f"QRVidea platform consultation\nLead: {lead['id']}\nName: {lead['name']}\n"
                                         f"Email: {lead['email']}\nWhatsApp: {lead['whatsapp']}\nQuestion:\n{lead['question']}\n"
                                         f"Consent: {lead['consent_version']}\nSource: {lead['source_path']}\n")
                        with smtplib.SMTP('127.0.0.1', int(self.config.get('mailpitPort', 1026)), timeout=4) as smtp:
                            smtp.send_message(mail)
                        db.execute("UPDATE marketing_notification_outbox SET state='sent',attempts=attempts+1,sent_at=%s,last_error='' WHERE lead_id=%s", (int(time.time()), lead['id']))
                    except (OSError, smtplib.SMTPException):
                        delay = min(3600, 30 * 2 ** min(lead['attempts'], 7))
                        db.execute("UPDATE marketing_notification_outbox SET state='retry',attempts=attempts+1,next_attempt_at=%s,last_error='mailpit_unavailable' WHERE lead_id=%s", (int(time.time())+delay, lead['id']))
        finally:
            self.notification_lock.release()

    def retry(self, actor, identity):
        with self.db() as db:
            db.execute('SELECT state FROM marketing_notification_outbox WHERE lead_id=%s FOR UPDATE', (identity,))
            item = db.fetchone()
            if not item:
                raise LeadError(404, 'missing')
            if item['state'] != 'sent':
                db.execute("UPDATE marketing_notification_outbox SET next_attempt_at=%s WHERE lead_id=%s", (int(time.time()), identity))
            self.audit(db, actor, 'notification.retry', identity)

    def start(self):
        def run():
            while not self.stopping.wait(5):
                try:
                    self.notify()
                except Exception:
                    pass  # MySQL or Mailpit recovery is retried; do not log contacts or credentials.
        self.worker = threading.Thread(target=run, daemon=True, name='marketing-leads-outbox')
        self.worker.start()


_services = {}
_lock = threading.Lock()


def service(data_dir):
    path = Path(data_dir) / 'marketing-leads.json'
    with _lock:
        if str(path) in _services:
            return _services[str(path)]
        try:
            config = json.loads(path.read_text(encoding='utf-8-sig'))
            if config.get('enabled') is not True:
                return None
            if config['mysql']['host'] not in ('127.0.0.1', 'localhost') or len(config['rateSecret']) < 32:
                return None
            result = Service(config)
            result.initialize()
            result.start()
            _services[str(path)] = result
            return result
        except Exception:
            return None


def stop():
    for value in _services.values():
        value.stopping.set()


def public_config(data_dir):
    instance = service(data_dir)
    return {'enabled': bool(instance), 'provider': 'qrveo-rules', 'consentVersion': CONSENT}


def handle(handler, method, path, query, data_dir):
    """All platform requests terminate here before the SaaS database or tenant auth."""
    if path == '/platform-ops' and method == 'GET':
        return False  # Static shell contains no business data.
    public = path == '/api/marketing-leads'
    platform = path.startswith('/platform-ops/api/')
    if not public and not platform:
        return False
    try:
        instance = service(data_dir)
        if not instance:
            raise LeadError(503, 'unavailable')
        cookies = SimpleCookie()
        try:
            cookies.load(handler.headers.get('Cookie', ''))
        except Exception:
            pass
        token = cookies[COOKIE].value if COOKIE in cookies else ''
        body = {}
        if method == 'POST':
            if handler.headers.get('Content-Type', '').split(';')[0] != 'application/json':
                raise LeadError(415, 'invalid')
            try:
                length = int(handler.headers.get('Content-Length', '0'))
                if not 0 < length <= 16384:
                    raise LeadError(413, 'invalid')
                body = json.loads(handler.rfile.read(length))
                if not isinstance(body, dict):
                    raise ValueError()
            except (ValueError, UnicodeDecodeError):
                raise LeadError(400, 'invalid') from None
        if public:
            if method != 'POST':
                raise LeadError(405, 'method')
            handler.send_json(202, instance.submit(body, handler.client_address[0]))
            return True
        cookie_options = '; Path=/platform-ops; HttpOnly; SameSite=Strict' + ('; Secure' if instance.config.get('secureCookies') else '')
        if path == '/platform-ops/api/login' and method == 'POST':
            value = instance.login(body, handler.client_address[0])
            handler.send_json(200, {'ok': True}, {'Set-Cookie': f'{COOKIE}={value}; Max-Age=28800{cookie_options}'})
            return True
        actor = instance.authenticate(token, handler.headers.get('X-Platform-CSRF', '') if method != 'GET' else None)
        if path == '/platform-ops/api/me' and method == 'GET':
            handler.send_json(200, actor)
        elif path == '/platform-ops/api/leads' and method == 'GET':
            try:
                offset = int(query.get('offset', ['0'])[0])
            except ValueError:
                raise LeadError(400, 'invalid') from None
            filters = {key: query[key][0] for key in query if key != 'offset'}
            handler.send_json(200, instance.leads(actor, offset=offset, filters=filters))
        elif path == '/platform-ops/api/leads/export' and method == 'POST':
            handler.send_bytes(200, instance.export(actor, body), 'text/csv; charset=utf-8',
                               {'Content-Disposition': 'attachment; filename="qrvidea-marketing-leads.csv"'})
        elif path == '/platform-ops/api/operators' and method == 'GET':
            handler.send_json(200, instance.operators(actor))
        elif path == '/platform-ops/api/operators' and method == 'POST':
            identity = instance.add_operator(body.get('email'), body.get('password'), 'marketing_operator', actor)
            handler.send_json(201, {'id': identity})
        elif re.fullmatch('/platform-ops/api/operators/[^/]+/revoke', path) and method == 'POST':
            instance.revoke(actor, path.split('/')[-2])
            handler.send_json(200, {'ok': True})
        elif re.fullmatch('/platform-ops/api/leads/[^/]+/(status|retry)', path) and method == 'POST':
            action, identity = path.split('/')[-1], path.split('/')[-2]
            if action == 'status':
                instance.update(actor, identity, body)
            else:
                instance.retry(actor, identity)
            handler.send_json(200, {'ok': True})
        elif path == '/platform-ops/api/logout' and method == 'POST':
            with instance.db() as db:
                db.execute('DELETE FROM marketing_sessions WHERE token_hash=%s', (digest(token),))
                instance.audit(db, actor, 'session.logout')
            handler.send_json(200, {'ok': True}, {'Set-Cookie': f'{COOKIE}=; Max-Age=0{cookie_options}'})
        else:
            raise LeadError(404, 'missing')
    except LeadError as error:
        handler.send_json(error.status, {'code': error.code}, {'Retry-After': '900'} if error.status == 429 else None)
    except Exception:
        handler.send_json(503, {'code': 'unavailable'})
    return True
