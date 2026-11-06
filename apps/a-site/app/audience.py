"""Workspace audience records, local names, tags and atomic management actions."""
import csv
import io
import json
import re
import time
import secrets
from media_library import LibraryError


def initialize(db):
    db.executescript('''
        CREATE TABLE IF NOT EXISTS audience_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,workspace_id TEXT NOT NULL REFERENCES workspaces(id),
            viewer_id TEXT NOT NULL REFERENCES viewers(id),blocked INTEGER NOT NULL DEFAULT 0,
            reason TEXT NOT NULL DEFAULT '',tags_json TEXT NOT NULL DEFAULT '[]',version INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,UNIQUE(workspace_id,viewer_id));
        CREATE TABLE IF NOT EXISTS audience_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,member_id INTEGER NOT NULL REFERENCES audience_members(id),
            actor_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,details_json TEXT NOT NULL,
            created_at INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS audience_event_member ON audience_events(member_id,id);
        CREATE INDEX IF NOT EXISTS audience_workspace ON audience_members(workspace_id,id);
        CREATE INDEX IF NOT EXISTS viewer_request_identity ON viewer_requests(viewer_id,page_id);
    ''')
    columns={r['name'] for r in db.execute('PRAGMA table_info(audience_members)')}
    for name,definition in [('name', "TEXT NOT NULL DEFAULT ''"),('removed_at','INTEGER')]:
        if name not in columns: db.execute(f'ALTER TABLE audience_members ADD COLUMN {name} {definition}')
    db.execute('''CREATE TABLE IF NOT EXISTS audience_tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,workspace_id TEXT NOT NULL REFERENCES workspaces(id),
        name TEXT NOT NULL,name_key TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,
        UNIQUE(workspace_id,name_key))''')
    db.execute('''INSERT INTO audience_members(workspace_id,viewer_id,created_at,updated_at)
        SELECT p.workspace_id,r.viewer_id,MIN(r.consent_at),MAX(r.updated_at)
        FROM viewer_requests r JOIN pages p ON p.id=r.page_id
        WHERE NOT EXISTS(SELECT 1 FROM audience_members m WHERE m.workspace_id=p.workspace_id AND m.viewer_id=r.viewer_id)
        GROUP BY p.workspace_id,r.viewer_id''')
    # Backfill a stable workspace dictionary without changing existing member tag spelling.
    for row in db.execute('SELECT workspace_id,tags_json FROM audience_members'):
        for label in json.loads(row['tags_json']):
            db.execute('INSERT OR IGNORE INTO audience_tags(workspace_id,name,name_key) VALUES(?,?,?)',
                       (row['workspace_id'],label,label.casefold()))


def enroll(db, workspace_id, viewer_id):
    now=int(time.time())
    db.execute('''INSERT OR IGNORE INTO audience_members(workspace_id,viewer_id,created_at,updated_at)
        VALUES(?,?,?,?)''',(workspace_id,viewer_id,now,now))
    db.execute('''UPDATE audience_members SET removed_at=NULL,version=version+1,updated_at=?
        WHERE workspace_id=? AND viewer_id=? AND removed_at IS NOT NULL''',(now,workspace_id,viewer_id))


def blocked(db, workspace_id, viewer):
    return bool(viewer and db.execute('SELECT 1 FROM audience_members WHERE workspace_id=? AND viewer_id=? AND blocked=1',
                                     (workspace_id,viewer['id'])).fetchone())


def owned(db, workspace_id, viewer_id):
    if not isinstance(viewer_id,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',viewer_id):
        raise LibraryError(400,'errorBadRequest')
    row=db.execute('''SELECT m.*,v.email FROM audience_members m JOIN viewers v ON v.id=m.viewer_id
        WHERE m.workspace_id=? AND m.viewer_id=? AND m.removed_at IS NULL''',(workspace_id,viewer_id)).fetchone()
    if not row: raise LibraryError(404,'errorAudienceMissing')
    return row


def data(row):
    value=dict(row);value['tags']=json.loads(value.pop('tags_json'));value['blocked']=bool(value['blocked'])
    return value


def cursor(query):
    try: value=int(query.get('before',[str(2**63-1)])[0])
    except (TypeError,ValueError): raise LibraryError(400,'errorBadRequest')
    if not 0<value<2**63: raise LibraryError(400,'errorBadRequest')
    return value


def listing(db, workspace_id, query, export=False):
    search=query.get('search',[''])[0].strip().lower();tag=query.get('tag',[''])[0].strip();access=query.get('access',['all'])[0]
    before=cursor(query)
    if len(search)>100 or len(tag)>40 or access not in ('all','active','blocked'):
        raise LibraryError(400,'errorBadRequest')
    where='m.workspace_id=? AND m.removed_at IS NULL';args=[workspace_id]
    if search: where+=' AND (instr(lower(v.email),?)>0 OR instr(lower(m.name),?)>0)';args.extend([search,search])
    if tag:
        catalog=db.execute('SELECT name FROM audience_tags WHERE workspace_id=? AND name_key=?',(workspace_id,tag.casefold())).fetchone()
        labels=[tag] if not catalog else [v for r in db.execute('SELECT tags_json FROM audience_members WHERE workspace_id=?',(workspace_id,)) for v in json.loads(r[0]) if v.casefold()==tag.casefold()]
        labels=list(set(labels)) or [tag]
        where+=' AND EXISTS(SELECT 1 FROM json_each(m.tags_json) WHERE value IN ('+','.join('?' for _ in labels)+'))';args.extend(labels)
    if access!='all': where+=' AND m.blocked=?';args.append(int(access=='blocked'))
    base=' FROM audience_members m JOIN viewers v ON v.id=m.viewer_id WHERE '+where
    total=db.execute('SELECT COUNT(*)'+base,args).fetchone()[0]
    if export and total>5000: raise LibraryError(409,'errorAudienceExportLimit')
    counts=''.join(f''',(SELECT COUNT(*) FROM viewer_requests r JOIN pages p ON p.id=r.page_id
        WHERE p.workspace_id=m.workspace_id AND r.viewer_id=m.viewer_id{condition}) AS {key}'''
        for key,condition in [('requests_count',''),('pending_count'," AND r.state='pending'"),('approved_count'," AND r.state='approved'")])
    rows=[data(r) for r in db.execute('SELECT m.*,v.email'+counts+base+('' if export else ' AND m.id<?')+
        ' ORDER BY m.id DESC LIMIT ?',[*args,*([] if export else [before]),5000 if export else 51])]
    if export:
        out=io.StringIO(newline='');writer=csv.writer(out)
        keys=['email','name','blocked','tags','requests_count','pending_count','approved_count','created_at','updated_at']
        writer.writerow(keys[:-2]+['created_utc','updated_utc'])
        for row in rows:
            values=[json.dumps(row[k],ensure_ascii=False) if k=='tags' else time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(row[k])) if k.endswith('_at') else str(row[k]) for k in keys]
            writer.writerow(["'"+v if v.lstrip().startswith(('=','+','-','@')) else v for v in values])
        return ('\ufeff'+out.getvalue()).encode('utf-8')
    return {'items':rows[:50],'total':total,'next_before':rows[49]['id'] if len(rows)>50 else None}


def requests(db, workspace_id, viewer_id, query):
    owned(db,workspace_id,viewer_id);before=cursor(query)
    rows=[dict(r) for r in db.execute('''SELECT r.id,r.state,r.reason,r.updated_at,p.id AS page_id,p.title,p.slug,p.archived_at
        FROM viewer_requests r JOIN pages p ON p.id=r.page_id WHERE p.workspace_id=? AND r.viewer_id=? AND r.id<?
        ORDER BY r.id DESC LIMIT 51''',(workspace_id,viewer_id,before))]
    return {'items':rows[:50],'next_before':rows[49]['id'] if len(rows)>50 else None}


def events(db, workspace_id, viewer_id, query):
    row=owned(db,workspace_id,viewer_id);before=cursor(query)
    rows=[dict(r) for r in db.execute('''SELECT e.id,e.action,e.details_json,e.created_at,u.email AS actor
        FROM audience_events e JOIN users u ON u.id=e.actor_id WHERE e.member_id=? AND e.id<?
        ORDER BY e.id DESC LIMIT 51''',(row['id'],before))]
    for event in rows: event['details']=json.loads(event.pop('details_json'))
    return {'items':rows[:50],'next_before':rows[49]['id'] if len(rows)>50 else None}


def change(db, user, viewer_id, action, body):
    row=owned(db,user['workspace_id'],viewer_id)
    required={'version','tags'} if action=='tags' else {'version','blocked','reason'} if action=='access' else {'version','name'} if action=='name' else {'version'} if action=='remove' else set()
    if not required or set(body)!=required or type(body['version']) is not int or not 0<body['version']<2**63:
        raise LibraryError(400,'errorBadRequest')
    if body['version']!=row['version']: raise LibraryError(409,'errorAudienceConflict')
    before=data(row);now=int(time.time())
    if action=='name':
        name=valid_name(body['name'])
        if name==row['name']: return before
        db.execute('UPDATE audience_members SET name=?,version=version+1,updated_at=? WHERE id=?',(name,now,row['id']))
        details={'before':row['name'],'after':name};event='name'
    elif action=='remove':
        db.execute("UPDATE audience_members SET removed_at=?,tags_json='[]',version=version+1,updated_at=? WHERE id=?",(now,now,row['id']))
        record(db,user,row,'remove',{'name':row['name']})
        return {'ok':True}
    elif action=='tags':
        if (not isinstance(body['tags'],list) or len(body['tags'])>10 or any(not isinstance(v,str) or not v.strip()
            or len(v)>40 or any(ord(c)<32 for c in v) for v in body['tags'])):
            raise LibraryError(400,'errorAudienceTags')
        tags=[v.strip() for v in body['tags']]
        if len({v.casefold() for v in tags})!=len(tags): raise LibraryError(400,'errorAudienceTags')
        if tags==before['tags']: return before
        tags=resolve_tags(db,user['workspace_id'],tags)
        db.execute('UPDATE audience_members SET tags_json=?,version=version+1,updated_at=? WHERE id=?',
                   (json.dumps(tags,ensure_ascii=False),now,row['id']))
        details={'before':before['tags'],'after':tags};event='tags'
    else:
        reason=body['reason']
        if type(body['blocked']) is not bool or not isinstance(reason,str) or not reason.strip() or len(reason)>500 or any(ord(c)<32 and c!='\n' for c in reason):
            raise LibraryError(400,'errorAudienceReason')
        if body['blocked']==before['blocked']: return before
        db.execute('UPDATE audience_members SET blocked=?,reason=?,version=version+1,updated_at=? WHERE id=?',
                   (body['blocked'],reason.strip(),now,row['id']))
        details={'reason':reason.strip()};event='block' if body['blocked'] else 'unblock'
    db.execute('INSERT INTO audience_events(member_id,actor_id,action,details_json,created_at) VALUES(?,?,?,?,?)',
               (row['id'],user['id'],event,json.dumps(details,ensure_ascii=False),now))
    return data(owned(db,user['workspace_id'],viewer_id))


def valid_name(value):
    if not isinstance(value,str) or len(value)>80 or any(ord(c)<32 for c in value): raise LibraryError(400,'errorAudienceName')
    return value.strip()


def record(db,user,row,action,details):
    db.execute('INSERT INTO audience_events(member_id,actor_id,action,details_json,created_at) VALUES(?,?,?,?,?)',
               (row['id'],user['id'],action,json.dumps(details,ensure_ascii=False),int(time.time())))


def create(db,user,body):
    if set(body)!={'email','name'}: raise LibraryError(400,'errorBadRequest')
    email=body['email'];name=valid_name(body['name'])
    if not isinstance(email,str) or len(email)>254 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email.strip()):
        raise LibraryError(400,'errorRegistration')
    email=email.strip().lower()
    viewer=db.execute('SELECT id FROM viewers WHERE email=?',(email,)).fetchone()
    viewer_id=viewer['id'] if viewer else secrets.token_urlsafe(16)
    existing=db.execute('SELECT * FROM audience_members WHERE workspace_id=? AND viewer_id=?',(user['workspace_id'],viewer_id)).fetchone()
    if existing and existing['removed_at'] is None: raise LibraryError(409,'errorAudienceExists')
    if not viewer:
        # An empty hash reserves a contact only; normal registration sets its first password.
        db.execute('INSERT INTO viewers VALUES(?,?,?,?)',(viewer_id,email,'',int(time.time())))
    enroll(db,user['workspace_id'],viewer_id)
    db.execute('UPDATE audience_members SET name=? WHERE workspace_id=? AND viewer_id=?',(name,user['workspace_id'],viewer_id))
    row=owned(db,user['workspace_id'],viewer_id);record(db,user,row,'create',{'name':name})
    return data(row)


def resolve_tags(db,workspace_id,labels):
    result=[]
    for label in labels:
        label=label.strip()
        if not label or len(label)>40 or any(ord(c)<32 for c in label): raise LibraryError(400,'errorAudienceTags')
        row=db.execute('SELECT * FROM audience_tags WHERE workspace_id=? AND name_key=?',(workspace_id,label.casefold())).fetchone()
        if not row:
            if db.execute('SELECT COUNT(*) FROM audience_tags WHERE workspace_id=?',(workspace_id,)).fetchone()[0]>=500:
                raise LibraryError(409,'errorAudienceTagLimit')
            db.execute('INSERT INTO audience_tags(workspace_id,name,name_key) VALUES(?,?,?)',(workspace_id,label,label.casefold()))
        result.append(row['name'] if row else label)
    return result


def tag_list(db,workspace_id):
    counts={}
    for member in db.execute('SELECT tags_json FROM audience_members WHERE workspace_id=? AND removed_at IS NULL',(workspace_id,)):
        for label in json.loads(member[0]): counts[label.casefold()]=counts.get(label.casefold(),0)+1
    return {'items':[dict(r)|{'count':counts.get(r['name_key'],0)} for r in db.execute('SELECT id,name,name_key,version FROM audience_tags WHERE workspace_id=? ORDER BY id DESC',(workspace_id,))]}


def tag_change(db,user,action,body):
    workspace_id=user['workspace_id']
    if action=='create':
        if set(body)!={'name'} or not isinstance(body['name'],str): raise LibraryError(400,'errorAudienceTags')
        label=body['name'].strip()
        if db.execute('SELECT 1 FROM audience_tags WHERE workspace_id=? AND name_key=?',(workspace_id,label.casefold())).fetchone():
            raise LibraryError(409,'errorAudienceTagExists')
        resolve_tags(db,workspace_id,[label]);return tag_list(db,workspace_id)
    expected={'id','version','name'} if action=='rename' else {'id','version'} if action=='delete' else set()
    if not expected or set(body)!=expected or type(body['id']) is not int or type(body['version']) is not int:
        raise LibraryError(400,'errorBadRequest')
    tag=db.execute('SELECT * FROM audience_tags WHERE workspace_id=? AND id=?',(workspace_id,body['id'])).fetchone()
    if not tag: raise LibraryError(404,'errorAudienceTagMissing')
    if tag['version']!=body['version']: raise LibraryError(409,'errorAudienceConflict')
    members=[(r,json.loads(r['tags_json'])) for r in db.execute('SELECT * FROM audience_members WHERE workspace_id=? AND removed_at IS NULL',(workspace_id,))]
    affected=[(r,tags) for r,tags in members if any(t.casefold()==tag['name_key'] for t in tags)]
    if action=='delete':
        if affected: raise LibraryError(409,'errorAudienceTagUsed')
        db.execute('DELETE FROM audience_tags WHERE id=?',(tag['id'],))
    else:
        label=body['name']
        if not isinstance(label,str) or not label.strip() or len(label)>40 or any(ord(c)<32 for c in label): raise LibraryError(400,'errorAudienceTags')
        label=label.strip()
        duplicate=db.execute('SELECT id FROM audience_tags WHERE workspace_id=? AND name_key=? AND id!=?',(workspace_id,label.casefold(),tag['id'])).fetchone()
        if duplicate: raise LibraryError(409,'errorAudienceTagExists')
        db.execute('UPDATE audience_tags SET name=?,name_key=?,version=version+1 WHERE id=?',(label,label.casefold(),tag['id']))
        for row,tags in affected:
            after=[label if t.casefold()==tag['name_key'] else t for t in tags]
            db.execute('UPDATE audience_members SET tags_json=?,version=version+1,updated_at=? WHERE id=?',(json.dumps(after,ensure_ascii=False),int(time.time()),row['id']))
            record(db,user,row,'tags',{'before':tags,'after':after})
    return tag_list(db,workspace_id)


def batch(db,user,body):
    if not isinstance(body,dict) or set(body)!={'items','action','reason','tags'} or body['action'] not in ('block','unblock','add-tags','remove-tags'):
        raise LibraryError(400,'errorBadRequest')
    items=body['items']
    if not isinstance(items,list) or not 1<=len(items)<=50: raise LibraryError(400,'errorAudienceBatchLimit')
    rows=[];ids=set()
    for item in items:
        if not isinstance(item,dict) or set(item)!={'viewer_id','version'} or type(item['version']) is not int: raise LibraryError(400,'errorBadRequest')
        row=owned(db,user['workspace_id'],item['viewer_id'])
        if row['viewer_id'] in ids: raise LibraryError(400,'errorBadRequest')
        if row['version']!=item['version']: raise LibraryError(409,'errorAudienceConflict')
        ids.add(row['viewer_id']);rows.append(row)
    action=body['action'];labels=body['tags']
    if action in ('block','unblock'):
        if labels!=[]: raise LibraryError(400,'errorBadRequest')
        # Validate even if every selected record is already in the requested state.
        if not isinstance(body['reason'],str) or not body['reason'].strip() or len(body['reason'])>500 or any(ord(c)<32 and c!='\n' for c in body['reason']):
            raise LibraryError(400,'errorAudienceReason')
        for row in rows: change(db,user,row['viewer_id'],'access',{'version':row['version'],'blocked':action=='block','reason':body['reason']})
    else:
        if body['reason']!='' or not isinstance(labels,list) or not 1<=len(labels)<=10 or any(not isinstance(t,str) for t in labels): raise LibraryError(400,'errorAudienceTags')
        if any(not t.strip() or len(t)>40 or any(ord(c)<32 for c in t) for t in labels): raise LibraryError(400,'errorAudienceTags')
        keys={t.strip().casefold() for t in labels}
        if len(keys)!=len(labels): raise LibraryError(400,'errorAudienceTags')
        updates=[]
        for row in rows:
            old=json.loads(row['tags_json'])
            updated=old+[t.strip() for t in labels if t.strip().casefold() not in {v.casefold() for v in old}] if action=='add-tags' else [t for t in old if t.casefold() not in keys]
            if len(updated)>10: raise LibraryError(400,'errorAudienceTags')
            updates.append((row,updated))
        for row,updated in updates: change(db,user,row['viewer_id'],'tags',{'version':row['version'],'tags':updated})
    return {'updated':len(rows)}
