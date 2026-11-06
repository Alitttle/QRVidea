"""Exact template associations across drafts, publications and historical submissions."""
import json
import re
import form_templates
import audience
import request_queue
from media_library import LibraryError


def columns(db, workspace_id, template_id, query):
    form_templates.owned(db,workspace_id,template_id)
    before=query.get('before',[''])[0]
    if before and not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',before):raise LibraryError(400,'errorBadRequest')
    where="p.workspace_id=? AND p.content_type='column' AND (json_extract(p.column_settings_json,'$.template_id')=? OR json_extract(p.application_form_json,'$.template_id')=? OR json_extract(p.published_json,'$.column_settings.template_id')=? OR json_extract(p.published_json,'$.application_form.template_id')=? OR EXISTS(SELECT 1 FROM viewer_requests r WHERE r.page_id=p.id AND json_extract(r.form_json,'$.template_id')=?) OR EXISTS(SELECT 1 FROM column_responses c WHERE c.page_id=p.id AND json_extract(c.form_json,'$.template_id')=?) OR EXISTS(SELECT 1 FROM viewer_events e JOIN viewer_requests r ON r.id=e.request_id WHERE r.page_id=p.id AND json_extract(e.details_json,'$.form.template_id')=?))"
    args=[workspace_id]+[template_id]*7;base=' FROM pages p WHERE '+where
    total=db.execute('SELECT COUNT(*)'+base,args).fetchone()[0]
    rows=db.execute('SELECT p.*'+base+(' AND p.id<?' if before else '')+' ORDER BY p.id DESC LIMIT 51',[*args,*([before] if before else [])]).fetchall()
    result=[]
    for page in rows[:50]:
        published=json.loads(page['published_json']) if page['published_json'] else {}
        bindings={}
        for key,value in [('draft_contact',json.loads(page['column_settings_json'])),('draft_application',json.loads(page['application_form_json'])),('published_contact',published.get('column_settings',{})),('published_application',published.get('application_form',{}))]:
            if value.get('template_id')==template_id:bindings[key]={'version':value['template_version'],'enabled':bool(value.get('enabled'))}
        counts={key:db.execute(f"SELECT COUNT(*) FROM {table} WHERE page_id=? AND json_extract(form_json,'$.template_id')=?",(page['id'],template_id)).fetchone()[0] for key,table in [('applications','viewer_requests'),('contacts','column_responses')]}
        counts['attempts']=db.execute("SELECT COUNT(*) FROM viewer_events e JOIN viewer_requests r ON r.id=e.request_id WHERE r.page_id=? AND e.action='pending' AND json_extract(e.details_json,'$.form.template_id')=?",(page['id'],template_id)).fetchone()[0]
        result.append({key:page[key] for key in ('id','title','state','slug','archived_at')}|{'bindings':bindings,**counts})
    return {'items':result,'total':total,'next_before':rows[49]['id'] if len(rows)>50 else None}


def records(db, workspace_id, template_id, query):
    form_templates.owned(db,workspace_id,template_id)
    purpose=query.get('purpose',['application'])[0]
    if purpose=='application':return request_queue.listing(db,workspace_id,query|{'template_id':[template_id]})
    if purpose=='attempt':return attempts(db,workspace_id,template_id,query)
    if purpose!='contact':raise LibraryError(400,'errorBadRequest')
    search=query.get('search',[''])[0].strip();state=query.get('state',['all'])[0];version=query.get('template_version',[''])[0];before=audience.cursor(query)
    if len(search)>100 or state not in ('all','new','contacted'):raise LibraryError(400,'errorBadRequest')
    where="p.workspace_id=? AND json_extract(r.form_json,'$.template_id')=?";args=[workspace_id,template_id]
    if state!='all':where+=' AND r.status=?';args.append(state)
    if search:where+=' AND instr(r.search_text,?)>0';args.append(search.casefold())
    if version:where+=" AND json_extract(r.form_json,'$.template_version')=?";args.append(request_queue.identifier(version))
    base=' FROM column_responses r JOIN pages p ON p.id=r.page_id WHERE '+where
    total=db.execute('SELECT COUNT(*)'+base,args).fetchone()[0]
    rows=[dict(r) for r in db.execute('SELECT r.*,p.title AS current_title,p.archived_at'+base+' AND r.id<? ORDER BY r.id DESC LIMIT 51',[*args,before])]
    for row in rows[:50]:row['form']=json.loads(row.pop('form_json'));row['answers']=json.loads(row.pop('answers_json'))
    return {'items':rows[:50],'total':total,'next_before':rows[49]['id'] if len(rows)>50 else None}


def attempts(db, workspace_id, template_id, query):
    search=query.get('search',[''])[0].strip();version=query.get('template_version',[''])[0];before=audience.cursor(query)
    if len(search)>100 or query.get('state',['all'])[0]!='all':raise LibraryError(400,'errorBadRequest')
    where="p.workspace_id=? AND e.action='pending' AND json_extract(e.details_json,'$.form.template_id')=?";args=[workspace_id,template_id]
    if search:where+=" AND instr(lower(v.email||' '||e.note),lower(?))>0";args.append(search)
    if version:where+=" AND json_extract(e.details_json,'$.form.template_version')=?";args.append(request_queue.identifier(version))
    base=' FROM viewer_events e JOIN viewer_requests r ON r.id=e.request_id JOIN viewers v ON v.id=r.viewer_id JOIN pages p ON p.id=r.page_id WHERE '+where
    total=db.execute('SELECT COUNT(*)'+base,args).fetchone()[0]
    rows=[dict(r) for r in db.execute('SELECT e.id,e.created_at AS consent_at,e.note AS message,e.details_json,r.page_id,r.id AS request_id,v.email,p.title AS current_title,p.archived_at'+base+' AND e.id<? ORDER BY e.id DESC LIMIT 51',[*args,before])]
    for row in rows[:50]:row.update(json.loads(row.pop('details_json')))
    return {'items':rows[:50],'total':total,'next_before':rows[49]['id'] if len(rows)>50 else None}
