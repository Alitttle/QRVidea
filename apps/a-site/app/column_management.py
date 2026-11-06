"""Internal column organization and optimistic atomic publication batches."""
import hashlib
import json
import re
import media_library
import page_editor
import publication
import teams
from media_library import LibraryError


def initialize(db):
    if 'column_category' not in {r['name'] for r in db.execute('PRAGMA table_info(pages)')}:
        db.execute("ALTER TABLE pages ADD COLUMN column_category TEXT NOT NULL DEFAULT ''")


def token(db, page):
    # Includes draft file/cover versions and the current publication, not only a timestamp.
    value={'page':dict(page),'assets':[dict(a) for a in media_library.draft_assets(db,page['id'])],
           'revision':page_editor.current_id(db,page['id'])}
    return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False).encode()).hexdigest()


def listing(db, workspace_id, query):
    search=query.get('search',[''])[0].strip();category=query.get('category',[''])[0]
    video_category=query.get('video_category',[''])[0];state=query.get('state',['all'])[0];before=query.get('before',[''])[0]
    if (len(search)>100 or len(category)>60 or len(video_category)>60 or state not in ('all','draft','published','paused')
        or before and not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',before)): raise LibraryError(400,'errorBadRequest')
    where="p.workspace_id=? AND p.content_type='column' AND p.archived_at IS NULL";args=[workspace_id]
    if search:where+=' AND instr(lower(p.title||\' \'||p.description),lower(?))>0';args.append(search)
    if category:where+=' AND p.column_category=?';args.append(category)
    if state!='all':where+=' AND p.state=?';args.append(state)
    if video_category:
        where+=" AND EXISTS(SELECT 1 FROM page_assets r JOIN assets a ON a.id=r.asset_id WHERE r.page_id=p.id AND a.deleted_at IS NULL AND a.kind='video' AND a.category=?)";args.append(video_category)
    base=' FROM pages p WHERE '+where
    total=db.execute('SELECT COUNT(*)'+base,args).fetchone()[0]
    rows=db.execute('SELECT p.*'+base+(' AND p.id<?' if before else '')+' ORDER BY p.id DESC LIMIT 51',[*args,*([before] if before else [])]).fetchall()
    result=[]
    for row in rows[:50]:
        assets=media_library.draft_assets(db,row['id'])
        result.append({key:row[key] for key in ('id','title','state','slug','column_category')}|
                      {'token':token(db,row),'videos':len(assets),'has_publication':bool(row['published_json'])})
    return {'items':result,'total':total,'next_before':rows[49]['id'] if len(rows)>50 else None,
            'categories':[r[0] for r in db.execute("SELECT DISTINCT column_category FROM pages WHERE workspace_id=? AND content_type='column' AND column_category!='' AND archived_at IS NULL ORDER BY column_category",(workspace_id,))],
            'video_categories':[r[0] for r in db.execute("SELECT DISTINCT category FROM assets WHERE workspace_id=? AND kind='video' AND deleted_at IS NULL AND category!='' ORDER BY category",(workspace_id,))]}


def batch(db, user, body):
    if set(body)!={'phase','action','items','category'} or body['phase'] not in ('preview','apply') or body['action'] not in ('category','publish','pause','resume'):
        raise LibraryError(400,'errorBadRequest')
    action=body['action'];teams.require(user,'edit' if action=='category' else 'publish')
    items=body['items'];category=body['category']
    if (not isinstance(items,list) or not 1<=len(items)<=50 or any(not isinstance(i,dict) or set(i)!={'id','token'}
        or not isinstance(i['id'],str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',i['id'])
        or not isinstance(i['token'],str) or not re.fullmatch(r'[a-f0-9]{64}',i['token']) for i in items)
        or len({i['id'] for i in items})!=len(items)): raise LibraryError(400,'errorQueueSelection')
    if not isinstance(category,str) or len(category)>60 or any(ord(c)<32 for c in category) or action!='category' and category:
        raise LibraryError(400,'errorColumnCategory')
    changes=[];pages=[]
    for item in items:
        page=page_editor.owned(db,user['workspace_id'],item['id'])
        if page['content_type']!='column' or page['archived_at']:raise LibraryError(409,'errorColumnBatchUnavailable')
        if token(db,page)!=item['token']:raise LibraryError(409,'errorColumnBatchChanged')
        if action=='pause' and page['state']!='published' or action=='resume' and page['state']!='paused':raise LibraryError(409,'errorColumnBatchUnavailable')
        snapshot=publication.snapshot(db,page) if action=='publish' else None
        if action=='resume':
            if not page['published_json']:raise LibraryError(409,'errorColumnBatchUnavailable')
            page_editor.validate_snapshot(db,user['workspace_id'],json.loads(page['published_json']))
        old=json.loads(page['published_json']) if page['published_json'] else {}
        changes.append({'id':page['id'],'title':page['title'],'from_state':page['state'],
            'to_state':('published' if action in ('publish','resume') else 'paused' if action=='pause' else page['state']),
            'from_category':page['column_category'],'to_category':category.strip() if action=='category' else page['column_category'],
            'old_mode':old.get('viewer_mode','public'),'new_mode':snapshot.get('viewer_mode','public') if snapshot else old.get('viewer_mode','public'),
            'videos':len(snapshot['assets']) if snapshot else len(old.get('assets',[])),'publishes_draft':action=='publish'})
        pages.append(page)
    # Validate the whole selection before making any changes; caller rolls back on failure.
    if body['phase']=='apply':
        for page in pages:
            if action=='category':db.execute('UPDATE pages SET column_category=? WHERE id=?',(category.strip(),page['id']))
            else:publication.apply(db,page,user,action)
    return {'items':changes,'updated':len(pages) if body['phase']=='apply' else 0}
