"""Workspace category trees and ordered video/column relations (maximum four levels)."""
import html
import json
import secrets

import media_library
import teams
from media_library import LibraryError


def initialize(db):
    for statement in '''
        CREATE TABLE IF NOT EXISTS content_category_revisions(
            workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id), revision INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS content_categories(
            id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES workspaces(id),
            parent_id TEXT REFERENCES content_categories(id), name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
            cover_id TEXT REFERENCES assets(id), position INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS content_category_workspace ON content_categories(workspace_id,parent_id,position);
        CREATE TABLE IF NOT EXISTS content_category_items(
            id TEXT PRIMARY KEY, category_id TEXT NOT NULL REFERENCES content_categories(id) ON DELETE CASCADE,
            kind TEXT NOT NULL CHECK(kind IN ('video','column')), target_id TEXT NOT NULL, position INTEGER NOT NULL,
            UNIQUE(category_id,kind,target_id));
    '''.split(';'):
        if statement.strip(): db.execute(statement)


def owned(db, workspace, identifier):
    row=db.execute('SELECT * FROM content_categories WHERE id=? AND workspace_id=?',(identifier,workspace)).fetchone()
    if not row: raise LibraryError(404,'catMissing')
    return dict(row)


def revision(db, workspace):
    row=db.execute('SELECT revision FROM content_category_revisions WHERE workspace_id=?',(workspace,)).fetchone()
    return row[0] if row else 0


def listing(db, workspace, include_items=True):
    rows=[dict(r) for r in db.execute('SELECT * FROM content_categories WHERE workspace_id=? ORDER BY position,id',(workspace,))]
    by_id={r['id']:r for r in rows}
    for row in rows:
        ancestors=[];parent=row['parent_id']
        while parent:
            ancestors.insert(0,by_id[parent]['name']);parent=by_id[parent]['parent_id']
        row['level']=len(ancestors)+1;row['path']=' / '.join([*ancestors,row['name']])
        row['item_count']=db.execute('SELECT COUNT(*) FROM content_category_items WHERE category_id=?',(row['id'],)).fetchone()[0]
        if include_items: row['items']=items(db,workspace,row['id'])
    def ordered(parent=None):
        return [item for row in rows if row['parent_id']==parent for item in (row,*ordered(row['id']))]
    return {'revision':revision(db,workspace),'items':ordered()}


def items(db, workspace, identifier, limit=500, offset=0):
    result=[]
    for r in db.execute('SELECT * FROM content_category_items WHERE category_id=? ORDER BY position,id LIMIT ? OFFSET ?',(identifier,limit,offset)):
        item=dict(r)
        if r['kind']=='video':
            target=db.execute('SELECT name,deleted_at,current_version FROM assets WHERE id=? AND workspace_id=?',(r['target_id'],workspace)).fetchone()
            item.update(title=target['name'] if target else '',available=bool(target and not target['deleted_at']))
        else:
            target=db.execute('SELECT title,state,slug,archived_at FROM pages WHERE id=? AND workspace_id=?',(r['target_id'],workspace)).fetchone()
            item.update(title=target['title'] if target else '',available=bool(target and not target['archived_at']),state=target['state'] if target else '')
        result.append(item)
    return result


def item_page(db, workspace, identifier, query):
    owned(db,workspace,identifier)
    if set(query)-{'page','page_size','revision'} or any(len(v)!=1 for v in query.values()):raise LibraryError(400,'catInvalid')
    def number(key, default):
        value=query.get(key,[str(default)])[0]
        if not isinstance(value,str) or not value.isascii() or not value.isdecimal() or len(value)>10:raise LibraryError(400,'catInvalid')
        return int(value)
    page=number('page',1);size=number('page_size',20);current=revision(db,workspace)
    if not 1<=page<=500 or not 1<=size<=50:raise LibraryError(400,'catInvalid')
    if ('revision' in query and number('revision',0)!=current) or (page>1 and 'revision' not in query):raise LibraryError(409,'catConflict')
    total=db.execute('SELECT COUNT(*) FROM content_category_items WHERE category_id=?',(identifier,)).fetchone()[0]
    linked=[r['kind']+':'+r['target_id'] for r in db.execute('SELECT kind,target_id FROM content_category_items WHERE category_id=?',(identifier,))]
    return {'items':items(db,workspace,identifier,size,(page-1)*size),'total':total,'page':page,'page_size':size,'revision':current,'linked_targets':linked}


def text(value, limit, required=False):
    if not isinstance(value,str) or len(value)>limit or any(ord(c)<32 and c not in '\n\t' for c in value): raise LibraryError(400,'catInvalid')
    value=value.strip()
    if required and not value: raise LibraryError(400,'catInvalid')
    return value


def change(db, user, body, include_items=True):
    teams.require(user,'edit')
    if user['kind']!='registered': raise LibraryError(403,'errorColumnRegister')
    action=body.get('action');workspace=user['workspace_id']
    fields={'create':{'name','parent_id','description','cover_id'},'update':{'id','name','parent_id','description','cover_id'},
            'delete':{'id'},'order':{'id','direction'},'add':{'id','items'},'remove':{'id','item_id'},'item-order':{'id','item_id','direction'}}
    if not isinstance(action,str) or action not in fields or set(body)!=(fields[action]|{'action','revision'}): raise LibraryError(400,'catInvalid')
    if action!='create' and not isinstance(body['id'],str) or 'item_id' in body and not isinstance(body['item_id'],str): raise LibraryError(400,'catInvalid')
    if type(body['revision']) is not int or body['revision']!=revision(db,workspace): raise LibraryError(409,'catConflict')
    current=None if action=='create' else owned(db,workspace,body['id'])
    if action in ('create','update'):
        name=text(body['name'],60,True);description=text(body['description'],1000);parent=body['parent_id'];cover=body['cover_id']
        if parent is not None and not isinstance(parent,str) or cover is not None and not isinstance(cover,str): raise LibraryError(400,'catInvalid')
        if parent=='' or cover=='':raise LibraryError(400,'catInvalid')
        if cover and media_library.owned(db,workspace,cover)['kind']!='image': raise LibraryError(400,'catCoverError')
        rows=listing(db,workspace)['items'];by_id={r['id']:r for r in rows}
        if parent: owned(db,workspace,parent)
        descendants={current['id']} if current else set()
        for _ in range(4): descendants.update(r['id'] for r in rows if r['parent_id'] in descendants)
        if parent in descendants: raise LibraryError(400,'catCycle')
        level=(by_id[parent]['level'] if parent else 0)+1
        height=max([by_id[i]['level']-by_id[current['id']]['level'] for i in descendants],default=0) if current else 0
        if level+height>4: raise LibraryError(400,'catDepth')
        if any(r['parent_id']==parent and r['name'].casefold()==name.casefold() and (not current or r['id']!=current['id']) for r in rows): raise LibraryError(409,'catDuplicate')
        if not current and len(rows)>=500: raise LibraryError(400,'catLimit')
        position=max([r['position'] for r in rows if r['parent_id']==parent],default=-1)+1
        if current:
            db.execute('UPDATE content_categories SET name=?,description=?,parent_id=?,cover_id=?,position=? WHERE id=?',
                       (name,description,parent,cover,current['position'] if parent==current['parent_id'] else position,current['id']))
        else:
            db.execute('INSERT INTO content_categories VALUES(?,?,?,?,?,?,?)',(secrets.token_urlsafe(12),workspace,parent,name,description,cover,position))
    elif action=='delete':
        teams.require(user,'manage_content')
        if db.execute('SELECT 1 FROM content_categories WHERE parent_id=?',(current['id'],)).fetchone(): raise LibraryError(409,'catChildren')
        db.execute('DELETE FROM content_categories WHERE id=?',(current['id'],))
    elif action=='add':
        additions=body['items']
        if not isinstance(additions,list) or not 1<=len(additions)<=50: raise LibraryError(400,'catInvalid')
        for item in additions:
            if not isinstance(item,dict) or set(item)!={'kind','target_id'} or item['kind'] not in ('video','column') or not isinstance(item['target_id'],str): raise LibraryError(400,'catInvalid')
            if item['kind']=='video':
                if media_library.owned(db,workspace,item['target_id'])['kind']!='video': raise LibraryError(400,'catVideoOnly')
            else:
                p=db.execute("SELECT 1 FROM pages WHERE id=? AND workspace_id=? AND content_type='column' AND archived_at IS NULL",(item['target_id'],workspace)).fetchone()
                if not p: raise LibraryError(404,'errorPageNotFound')
        position=db.execute('SELECT COALESCE(MAX(position),-1)+1 FROM content_category_items WHERE category_id=?',(current['id'],)).fetchone()[0]
        for i,item in enumerate(additions):
            db.execute('INSERT OR IGNORE INTO content_category_items VALUES(?,?,?,?,?)',(secrets.token_urlsafe(12),current['id'],item['kind'],item['target_id'],position+i))
        if db.execute('SELECT COUNT(*) FROM content_category_items WHERE category_id=?',(current['id'],)).fetchone()[0]>500: raise LibraryError(400,'catLimit')
    elif action=='remove':
        if not db.execute('SELECT 1 FROM content_category_items WHERE category_id=? AND id=?',(current['id'],body['item_id'])).fetchone(): raise LibraryError(404,'catMissing')
        db.execute('DELETE FROM content_category_items WHERE category_id=? AND id=?',(current['id'],body['item_id']))
    else:
        if body['direction'] not in ('up','down'): raise LibraryError(400,'catInvalid')
        if action=='order':
            rows=db.execute('SELECT id FROM content_categories WHERE workspace_id=? AND parent_id IS ? ORDER BY position,id',(workspace,current['parent_id'])).fetchall();target=current['id'];table='content_categories'
        else:
            rows=db.execute('SELECT id FROM content_category_items WHERE category_id=? ORDER BY position,id',(current['id'],)).fetchall();target=body['item_id'];table='content_category_items'
        identifiers=[r[0] for r in rows]
        if target not in identifiers: raise LibraryError(404,'catMissing')
        start=identifiers.index(target);end=start+(-1 if body['direction']=='up' else 1)
        if not 0<=end<len(identifiers): raise LibraryError(400,'catInvalid')
        identifiers[start],identifiers[end]=identifiers[end],identifiers[start]
        for i,identifier in enumerate(identifiers): db.execute('UPDATE '+table+' SET position=? WHERE id=?',(i,identifier))
    db.execute('INSERT INTO content_category_revisions VALUES(?,1) ON CONFLICT(workspace_id) DO UPDATE SET revision=revision+1',(workspace,))
    return listing(db,workspace,include_items)


def snapshot(db, workspace, identifier):
    root=owned(db,workspace,identifier);ids=set();nodes=[]
    def collect(row):
        node={key:row[key] for key in ('id','parent_id','name','description','cover_id')};node['items']=[]
        if row['cover_id']:
            media_library.owned(db,workspace,row['cover_id']);ids.add(row['cover_id'])
        for item in items(db,workspace,row['id']):
            if not item['available']: raise LibraryError(409,'catUnavailable')
            if item['kind']=='video':
                ids.add(item['target_id']);node['items'].append({'kind':'video','id':item['target_id'],'title':item['title']})
            else:
                page=db.execute('SELECT * FROM pages WHERE id=?',(item['target_id'],)).fetchone()
                if page['state']!='published' or not page['published_json']: raise LibraryError(409,'catUnpublished')
                public=json.loads(page['published_json'])
                node['items'].append({'kind':'column','id':page['id'],'title':public['title'],'description':public['description'],'slug':page['slug']})
        nodes.append(node)
        for child in db.execute('SELECT * FROM content_categories WHERE parent_id=? ORDER BY position,id',(row['id'],)).fetchall():collect(dict(child))
    collect(root)
    if len(nodes)>100 or sum(len(n['items']) for n in nodes)>100: raise LibraryError(400,'builderLimit')
    return {'root_id':identifier,'nodes':nodes},ids


def binding_options(attrs):
    size=attrs.get('data-qrveo-category-size','6');children=attrs.get('data-qrveo-category-children','1')
    if size not in ('6','12','24') or children not in ('0','1'):raise LibraryError(400,'catInvalid')
    return int(size),children=='1'


def render(value, urls, language, attrs=None, interactive=False):
    size,children_enabled=binding_options(attrs or {})
    labels={'es-MX':('Ver columna','Sin contenido','Mostrar más','Contenido mostrado'),'en':('Open channel','No content','Show more','Content shown'),'zh-CN':('查看专栏','暂无内容','显示更多','已显示内容')}[language]
    def node(row, root=False):
        cover=f'<img loading="lazy" src="{html.escape(urls.get(row["cover_id"],"/preset-placeholder.svg"),quote=True)}" alt="">' if row['cover_id'] else ''
        cards=[]
        for item in row['items']:
            title=html.escape(item['title'])
            if item['kind']=='video':cards.append(f'<article><h4>{title}</h4><video controls playsinline preload="none" src="{html.escape(urls[item["id"]],quote=True)}"></video></article>')
            else:cards.append(f'<article><h4>{title}</h4><p>{html.escape(item["description"])}</p><a href="/q/{item["slug"]}">{labels[0]}</a></article>')
        children=''.join(node(n) for n in value['nodes'] if children_enabled and n['parent_id']==row['id'])
        more=''
        if interactive and len(cards)>size:
            chunks=''.join('<template data-category-page>'+''.join(cards[i:i+size])+'</template>' for i in range(size,len(cards),size))
            more=f'<div class="qrveo-category-pagination"><p role="status" data-category-count data-label="{labels[3]}" data-total="{len(cards)}">{labels[3]}: {min(size,len(cards))} / {len(cards)}</p><button type="button" data-category-more>{labels[2]}</button></div>{chunks}'
        body=f'{cover}<p>{html.escape(row["description"])}</p><div class="qrveo-category-items">{"".join(cards[:size])}</div>{more}{children or ("" if cards else "<p>"+labels[1]+"</p>")}'
        if interactive and not root:body='<template data-category-body>'+body+'</template>'
        return f'<details class="qrveo-category-node" {"open" if root or not interactive else ""}><summary>{html.escape(row["name"])}</summary>{body}</details>'
    return node(next(n for n in value['nodes'] if n['id']==value['root_id']),True)
