"""Workspace form definitions with immutable versions and explicit column binding."""
import json
import re
import secrets
import time
from media_library import LibraryError

TYPES = {'text': 160, 'textarea': 2000, 'email': 254, 'tel': 40, 'number': 40, 'select': 120}


def initialize(db):
    if 'application_form_json' not in {r['name'] for r in db.execute('PRAGMA table_info(pages)')}:
        db.execute("ALTER TABLE pages ADD COLUMN application_form_json TEXT NOT NULL DEFAULT '{}'")
    db.executescript('''
        CREATE TABLE IF NOT EXISTS form_templates (
            id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),
            name TEXT NOT NULL,current_version INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS form_template_versions (
            template_id TEXT NOT NULL REFERENCES form_templates(id),version INTEGER NOT NULL,
            definition_json TEXT NOT NULL,created_at INTEGER NOT NULL,actor_id TEXT NOT NULL REFERENCES users(id),
            PRIMARY KEY(template_id,version));
    ''')


def text(value, maximum, required=False):
    if not isinstance(value,str) or len(value)>maximum or any(ord(c)<32 and c!='\n' for c in value):
        raise LibraryError(400,'errorTemplateDefinition')
    value=value.strip()
    if required and not value: raise LibraryError(400,'errorTemplateDefinition')
    return value


def definition(body):
    if set(body)!={'name','title','notice','fields'}:
        raise LibraryError(400,'errorTemplateDefinition')
    result={k:text(body[k],limit,True) for k,limit in [('name',80),('title',120),('notice',1000)]}
    fields=body['fields']
    if not isinstance(fields,list) or not 1<=len(fields)<=12: raise LibraryError(400,'errorTemplateDefinition')
    clean=[]; seen=set()
    for field in fields:
        if (not isinstance(field,dict) or set(field)!={'key','label','type','required','options'}
                or not isinstance(field['key'],str) or not re.fullmatch(r'[a-z][a-z0-9_]{0,39}',field['key'])
                or field['key'] in seen or field['key'] in ('consent','submit','reset')
                or not isinstance(field['type'],str) or field['type'] not in TYPES or type(field['required']) is not bool
                or not isinstance(field['options'],list)):
            raise LibraryError(400,'errorTemplateDefinition')
        options=[text(value,120,True) for value in field['options']]
        if (field['type']=='select' and not 2<=len(options)<=20 or field['type']!='select' and options
                or len(set(options))!=len(options)):
            raise LibraryError(400,'errorTemplateDefinition')
        clean.append(field|{'label':text(field['label'],80,True),'options':options}); seen.add(field['key'])
    return result|{'fields':clean}


def owned(db, workspace_id, template_id):
    if not isinstance(template_id,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',template_id): raise LibraryError(400,'errorBadRequest')
    row=db.execute('SELECT * FROM form_templates WHERE id=? AND workspace_id=?',(template_id,workspace_id)).fetchone()
    if not row: raise LibraryError(404,'errorTemplateMissing')
    return row


def version(db, workspace_id, template_id, number=None):
    row=owned(db,workspace_id,template_id)
    number=row['current_version'] if number is None else number
    if type(number) is not int or not 0<number<2**63: raise LibraryError(400,'errorBadRequest')
    entry=db.execute('SELECT * FROM form_template_versions WHERE template_id=? AND version=?',(row['id'],number)).fetchone()
    if not entry: raise LibraryError(404,'errorTemplateMissing')
    return json.loads(entry['definition_json'])|{'template_id':row['id'],'template_version':number,'created_at':entry['created_at']}


def listing(db, workspace_id):
    return [version(db,workspace_id,r['id']) for r in db.execute('SELECT id FROM form_templates WHERE workspace_id=? ORDER BY name,id',(workspace_id,))]


def history(db, workspace_id, template_id, before=None):
    owned(db,workspace_id,template_id)
    try: before=int(before) if before is not None else 2**63-1
    except (ValueError,TypeError): raise LibraryError(400,'errorBadRequest')
    if not 0<before<2**63: raise LibraryError(400,'errorBadRequest')
    rows=db.execute('SELECT * FROM form_template_versions WHERE template_id=? AND version<? ORDER BY version DESC LIMIT 51',(template_id,before)).fetchall()
    return {'items':[json.loads(r['definition_json'])|{'template_version':r['version'],'created_at':r['created_at']} for r in rows[:50]],
            'next_before':rows[49]['version'] if len(rows)>50 else None}


def save(db, user, body, template_id=None):
    expected=body.get('expected_version') if template_id else None
    if template_id:
        row=owned(db,user['workspace_id'],template_id)
        if type(expected) is not int or expected!=row['current_version']: raise LibraryError(409,'errorTemplateConflict')
        if expected>=1000: raise LibraryError(409,'errorTemplateCapacity')
    content=definition({k:v for k,v in body.items() if k!='expected_version'} if template_id else body)
    if not template_id:
        if db.execute('SELECT COUNT(*) FROM form_templates WHERE workspace_id=?',(user['workspace_id'],)).fetchone()[0]>=100:
            raise LibraryError(409,'errorTemplateCapacity')
        template_id=secrets.token_urlsafe(16); number=1
        db.execute('INSERT INTO form_templates VALUES(?,?,?,?)',(template_id,user['workspace_id'],content['name'],number))
    else:
        number=expected+1
        db.execute('UPDATE form_templates SET name=?,current_version=? WHERE id=?',(content['name'],number,template_id))
    db.execute('INSERT INTO form_template_versions VALUES(?,?,?,?,?)',(template_id,number,json.dumps(content,ensure_ascii=False),int(time.time()),user['id']))
    return version(db,user['workspace_id'],template_id)


def bind(db, page, body):
    if (page['content_type']!='column' or set(body)!={'purpose','template_id','version','enabled'}
            or body['purpose'] not in ('contact','application') or type(body['enabled']) is not bool or type(body['version']) is not int):
        raise LibraryError(400,'errorBadRequest')
    bound=version(db,page['workspace_id'],body['template_id'],body['version'])
    bound.pop('created_at')
    bound['enabled']=body['enabled']
    column='column_settings_json' if body['purpose']=='contact' else 'application_form_json'
    db.execute('UPDATE pages SET '+column+'=? WHERE id=?',(json.dumps(bound,ensure_ascii=False),page['id']))


def snapshot(page):
    return {'application_form':json.loads(page['application_form_json'])} if page['content_type']=='column' else {}


def answers(form, incoming):
    keys={f['key'] for f in form['fields']}
    if not isinstance(incoming,dict) or set(incoming)-keys: raise LibraryError(400,'errorColumnAnswers')
    clean={}
    for field in form['fields']:
        key,kind=field['key'],field['type']; value=text(incoming.get(key,''),TYPES[kind])
        if field['required'] and not value: raise LibraryError(400,'errorColumnAnswers')
        if value and (kind=='email' and not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',value)
                      or kind=='number' and not re.fullmatch(r'-?\d{1,12}(\.\d{1,6})?',value)
                      or kind=='select' and value not in field['options']):
            raise LibraryError(400,'errorColumnAnswers')
        if value: clean[key]=value
    if not clean: raise LibraryError(400,'errorColumnAnswers')
    return clean
