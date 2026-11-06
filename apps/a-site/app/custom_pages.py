"""Host adapter for the authorized GrapesJS module; HTML/CSS and project trust boundary."""
import base64
import hashlib
import html
import json
import re
import sys
import time
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).with_name('vendor')))
import bleach
import tinycss2
from bleach.css_sanitizer import CSSSanitizer
import form_templates
import content_categories
import viewers
import video_options
import media_library
from media_library import LibraryError

POLICY = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'"
LANGUAGES=('es-MX','en','zh-CN')
TAGS=set('div section article main header footer nav aside h1 h2 h3 h4 h5 h6 p span strong b em i u s strike br hr a img video audio source track figure figcaption ul ol li table thead tbody tr td th blockquote pre code button form label input textarea select option details summary'.split())
ATTRS=set('id class title alt width height controls poster preload loop muted playsinline href src type name value placeholder required checked selected disabled rows cols colspan rowspan role tabindex target rel data-gjs-type'.split())
MEDIA=re.compile(r'^/api/media/([A-Za-z0-9_-]+)(?:\?[^\s<>"\']*)?$')
SAFE_CSS=CSSSanitizer(allowed_css_properties=frozenset())

def url_safe(value, link=False):
    value=html.unescape(value).strip()
    if any(ord(c)<32 for c in value) or '\\' in value: return False
    if link and (value.startswith('#') or urlsplit(value).scheme in ('https','http','mailto','tel')): return True
    return bool(MEDIA.fullmatch(value) or re.fullmatch(r'/api/assets/[A-Za-z0-9_-]+/preview(?:\?[^\s<>"\']*)?',value) or re.fullmatch(r'/custom-page/media/[a-f0-9]{24}\.webp',value) or re.fullmatch(r'/preset-media/[a-z-]+\.webp',value) or re.fullmatch(r'/q/[A-Za-z0-9_-]+',value) or value in ('/logo.png','/preset-placeholder.svg') or re.fullmatch(r'/api/pages/[A-Za-z0-9_-]+/builder-qr.svg\?workspace=[A-Za-z0-9_-]+',value) or re.match(r'^data:image/(?:png|jpeg|webp|svg\+xml)[;,]',value) and len(value)<100000)

def declarations(source):
    result=[]
    for item in tinycss2.parse_declaration_list(source,skip_comments=True,skip_whitespace=True):
        if item.type!='declaration' or not re.fullmatch(r'(?:--)?[a-zA-Z][\w-]*',item.name): continue
        value=tinycss2.serialize(item.value)
        if re.search(r'expression|javascript|@import|behavior|-moz-binding|[<>]',value,re.I): continue
        urls=re.findall(r'url\(\s*[\'"]?([^\)\'"]+)',value,re.I)
        if any(not url_safe(url) for url in urls): continue
        result.append(item.name+':'+value+(' !important' if item.important else '')+';')
    return ''.join(result)

class Styles:
    def sanitize_css(self,style): return declarations(style)

def attributes(tag,name,value):
    if name.startswith('on') or name in ('srcdoc','formaction','action','contenteditable'): return False
    if name in ('src','poster'): return url_safe(value)
    if name=='href': return url_safe(value,True)
    return name in ATTRS or name=='style' or name.startswith(('aria-','data-'))

def clean_html(source):
    return bleach.clean(source,tags=TAGS,attributes=attributes,protocols={'http','https','mailto','tel','data'},strip=True,css_sanitizer=Styles())

def clean_css(source):
    output=[]
    for rule in tinycss2.parse_stylesheet(source,skip_comments=True,skip_whitespace=True):
        if rule.type=='qualified-rule':
            selector=tinycss2.serialize(rule.prelude)
            if not re.search(r'[<>@]',selector): output.append(selector+'{'+declarations(tinycss2.serialize(rule.content))+'}')
        elif rule.type=='at-rule' and rule.lower_at_keyword in ('media','supports') and rule.content:
            prelude=tinycss2.serialize(rule.prelude)
            if not re.search(r'[<>;{}]',prelude): output.append('@'+rule.lower_at_keyword+' '+prelude+'{'+clean_css(tinycss2.serialize(rule.content))+'}')
    return ''.join(output)

def project(value,depth=0):
    if depth>45: raise LibraryError(400,'builderLimit')
    if isinstance(value,list): return [project(item,depth+1) for item in value]
    if not isinstance(value,dict): return value
    out={}
    for key,item in value.items():
        if key in ('script','script-props','script-export','scripts','stylesAdd','head','canvas','commands','plugins') or key.lower().startswith('on'): continue
        if key in ('src','href','poster'):
            if isinstance(item,str) and url_safe(item,key=='href'): out[key]=item
            continue
        if key=='attributes':
            if not isinstance(item,dict): raise LibraryError(400,'builderInvalid')
            out[key]={k:v for k,v in item.items() if isinstance(v,(str,int,float,bool)) and attributes('',k,str(v))}
            if 'style' in out[key]: out[key]['style']=declarations(str(out[key]['style']))
        elif key=='style' and isinstance(item,dict):
            out[key]={decl.name:tinycss2.serialize(decl.value).strip() for decl in tinycss2.parse_declaration_list(declarations(';'.join(str(k)+':'+str(v) for k,v in item.items()))) if decl.type=='declaration'}
        elif key in ('content','components') and isinstance(item,str): out[key]=clean_html(item)
        elif key=='tagName': out[key]=item if isinstance(item,str) and item in TAGS else 'div'
        elif key=='type' and item in ('script','iframe','style','link','meta','object','embed'): out[key]='default'
        else: out[key]=project(item,depth+1)
    return out

def validate(db,page,value):
    if set(value)-{'schema','locales','asset_ids','forms','categories'} or not isinstance(value.get('locales'),dict) or 'es-MX' not in value['locales'] or set(value['locales'])-set(LANGUAGES): raise LibraryError(400,'builderInvalid')
    locales={};ids=set();forms={};categories={}
    for language,content in value['locales'].items():
        if not isinstance(content,dict) or set(content)!={'html','css','project'} or not isinstance(content['html'],str) or not isinstance(content['css'],str) or not isinstance(content['project'],dict): raise LibraryError(400,'builderInvalid')
        if len(content['html'])>600000 or len(content['css'])>200000: raise LibraryError(400,'builderLimit')
        clean={'html':clean_html(content['html']),'css':clean_css(content['css']),'project':project(content['project'])}
        column_previews={}
        for identifier in set(re.findall(r'data-qrveo-column=["\']([A-Za-z0-9_-]+)',clean['html'])):
            linked=db.execute('SELECT * FROM pages WHERE id=? AND workspace_id=?',(identifier,page['workspace_id'])).fetchone()
            if not linked: raise LibraryError(404,'errorPageNotFound')
            linked=viewers.published(db,linked['slug'])
            published=json.loads(linked['published_json'])
            title=html.escape(published.get('translations',{}).get(language,{}).get('title') or published['title'])
            hint={'es-MX':'Reproduce y cambia de video en la vista previa. Se mantienen los permisos del canal.','en':'Play and switch videos in Preview. Channel access rules still apply.','zh-CN':'点击预览可在页面内播放、切换视频；沿用专栏的观看权限。'}[language]
            column_previews[identifier]=f'<div class="qrveo-column-embed" data-column-slug="{linked["slug"]}" data-column-title="{title}"><h3>{title}</h3><p>{hint}</p><a href="/q/{linked["slug"]}">{title} ↗</a></div>'
        if column_previews:
            clean['html']=replace_category_slots(clean['html'],column_previews,'data-qrveo-column')
            clean['project']=category_project(clean['project'],column_previews,'data-qrveo-column')
        category_ids=set(re.findall(r'data-qrveo-category=["\']([A-Za-z0-9_-]+)',clean['html']))
        for identifier in category_ids:
            if identifier not in categories:
                categories[identifier],media=content_categories.snapshot(db,page['workspace_id'],identifier);ids.update(media)
        if category_ids:
            urls={identifier:media_library.asset_data(db,media_library.owned(db,page['workspace_id'],identifier))['preview_url'] for identifier in ids}
            previews={identifier:(lambda attrs, identifier=identifier:content_categories.render(categories[identifier],urls,language,attrs)) for identifier in category_ids}
            clean['html']=replace_category_slots(clean['html'],previews)
            clean['project']=category_project(clean['project'],previews)
        serialized=json.dumps(clean,ensure_ascii=False)
        ids.update(re.findall(r'/api/(?:media|assets)/([A-Za-z0-9_-]+)',serialized))
        for identifier in re.findall(r'data-qrveo-form=["\']([A-Za-z0-9_-]+)',clean['html']):
            forms[identifier]=form_templates.version(db,page['workspace_id'],identifier)
        for identifier in re.findall(r'data-qrveo-page=["\']([A-Za-z0-9_-]+)',clean['html']):
            linked=db.execute('SELECT * FROM pages WHERE id=? AND workspace_id=? AND archived_at IS NULL',(identifier,page['workspace_id'])).fetchone()
            if not linked: raise LibraryError(400,'builderInvalid')
        locales[language]=clean
    if len(ids)>100: raise LibraryError(400,'builderLimit')
    for identifier in ids: media_library.owned(db,page['workspace_id'],identifier)
    return {'schema':2,'locales':locales,'asset_ids':sorted(ids),'forms':forms,**({'categories':categories} if categories else {})}

def meaningful(value):
    return bool(bleach.clean(value['locales']['es-MX']['html'],tags=[],strip=True).strip() or re.search(r'<(?:img|video|audio|form)\b',value['locales']['es-MX']['html']))


def preview(db, workspace, body):
    if set(body)!={'document','language','page_id'} or not isinstance(body['language'],str) or body['language'] not in LANGUAGES or not isinstance(body['document'],dict):raise LibraryError(400,'builderInvalid')
    identifier=body['page_id'];page=None
    if identifier is not None:
        if not isinstance(identifier,str):raise LibraryError(400,'builderInvalid')
        page=db.execute('SELECT * FROM pages WHERE id=? AND workspace_id=? AND archived_at IS NULL',(identifier,workspace)).fetchone()
        if not page:raise LibraryError(404,'errorPageNotFound')
    value=validate(db,{'workspace_id':workspace},body['document']);language=body['language']
    content=value['locales'].get(language) or value['locales']['es-MX']
    urls={asset:media_library.asset_data(db,media_library.owned(db,workspace,asset))['preview_url'] for asset in value['asset_ids']}
    markup=category_slots(content['html'],value.get('categories',{}),urls,language)
    if page:
        markup=video_options.decorate(markup,[media_library.snapshot_item(row) for row in media_library.draft_assets(db,page['id'])],page['slug'],'',preview={'page_id':page['id'],'workspace_id':workspace})
    return {'html':markup,'css':content['css'],'language':language}

def require_bound(value):
    class Bindings(HTMLParser):
        def __init__(self):
            super().__init__();self.stack=[];self.missing=False
        def handle_starttag(self,tag,pairs):
            attrs=dict(pairs);classes=set(attrs.get('class','').split())
            needs_video=bool(classes & {'polyv-video-wrapper','cp-vw__clip'})
            if classes & {'polyv-column-root','cp-category-root','cp-viewer-form'} and not attrs.get('data-qrveo-collection') and not attrs.get('data-qrveo-form') and not attrs.get('data-qrveo-category'):self.missing=True
            if tag=='video' and attrs.get('src'):
                for frame in self.stack:frame[2]=True
            if tag not in {'img','input','br','hr','source','track'}:self.stack.append([tag,needs_video,False])
        def handle_endtag(self,tag):
            for index in range(len(self.stack)-1,-1,-1):
                if self.stack[index][0]==tag:
                    for _,needs_video,bound in self.stack[index:]:
                        if needs_video and not bound:self.missing=True
                    del self.stack[index:];break
    for content in value['locales'].values():
        parser=Bindings();parser.feed(content['html']);parser.close()
        if parser.missing:raise LibraryError(400,'builderBindingRequired')

def render(value,title,slug,revision,urls,qr,language='es-MX',video_items=None):
    content=dict(value['locales'].get(language) or value['locales']['es-MX'])
    markup=content['html']
    if value.get('categories'):
        markup=category_slots(markup,value['categories'],urls,language)
    markup=re.sub(r'/api/media/([A-Za-z0-9_-]+)(?:\?[^\s<>"\']*)?',lambda m:urls.get(m[1],'/preset-placeholder.svg'),markup)
    markup=re.sub(r'/api/assets/([A-Za-z0-9_-]+)/preview(?:\?[^\s<>"\']*)?',lambda m:urls.get(m[1],'/preset-placeholder.svg'),markup)
    for identifier,url in urls.items():
        content['css']=re.sub(r'/api/assets/'+re.escape(identifier)+r'/preview(?:\?[^\s\)"\']*)?',lambda _:url,content['css'])
    markup=video_options.decorate(markup,video_items or [],slug,revision)
    encoded='data:image/svg+xml;base64,'+base64.b64encode(qr).decode()
    markup=re.sub(r'(<img\b[^>]*data-cp-qrcode-img=["\']1["\'][^>]*\bsrc=)["\'][^"\']*["\']',lambda m:m[1]+'"'+encoded+'"',markup)
    # Attribute order varies between presets and GrapesJS output.
    markup=re.sub(r'<img\b[^>]*data-cp-qrcode-img=["\']1["\'][^>]*>',lambda m:re.sub(r'\bsrc=["\'][^"\']*["\']','src="'+encoded+'"',m[0]),markup)
    definitions=html.escape(json.dumps(value.get('forms',{}),ensure_ascii=False),quote=True)
    if len(value['locales'])>1:
        labels={'es-MX':'Español','en':'English','zh-CN':'简体中文'}
        links=''.join(f'<a href="?lang={lang}" lang="{lang}" aria-current="{"page" if lang==language else "false"}">{labels[lang]}</a>' for lang in value['locales'])
        markup='<nav class="qrveo-languages" aria-label="Language">'+links+'</nav>'+markup
    return f'<!doctype html><html lang="{language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)}</title><link rel="stylesheet" href="/custom-page/public.css"><link rel="stylesheet" href="/video-options.css"><style>{content["css"]}</style><script src="/custom-page/runtime.js" defer></script><script src="/video-playback.js" defer></script></head><body data-qrveo-slug="{slug}" data-revision="{revision}" data-forms="{definitions}">{markup}</body></html>'


def category_project(value, previews, attribute='data-qrveo-category'):
    if isinstance(value,list):return [category_project(item,previews,attribute) for item in value]
    if not isinstance(value,dict):return value
    identifier=value.get('attributes',{}).get(attribute) if isinstance(value.get('attributes',{}),dict) else None
    if identifier in previews:
        preview=previews[identifier]
        return {**{key:item for key,item in value.items() if key not in ('content','components')},'components':preview(value.get('attributes',{})) if callable(preview) else preview}
    return {key:category_project(item,previews,attribute) for key,item in value.items()}


def category_slots(markup, definitions, urls, language):
    return replace_category_slots(markup,{identifier:(lambda attrs, value=value:content_categories.render(value,urls,language,attrs,interactive=True)) for identifier,value in definitions.items()})


def replace_category_slots(markup, previews, attribute='data-qrveo-category'):
    class Slots(HTMLParser):
        def __init__(self):super().__init__(convert_charrefs=False);self.output=[];self.depth=0
        def handle_starttag(self,tag,pairs):
            attrs=dict(pairs);identifier=attrs.get(attribute)
            if self.depth:
                if tag not in {'img','input','br','hr','source','track'}:self.depth+=1
            elif identifier in previews:
                preview=previews[identifier]
                self.output.append(self.get_starttag_text()+(preview(attrs) if callable(preview) else preview));self.depth=1
            else:self.output.append(self.get_starttag_text())
        def handle_startendtag(self,tag,pairs):
            if not self.depth:self.output.append(self.get_starttag_text())
        def handle_endtag(self,tag):
            if self.depth:
                self.depth-=1
                if self.depth:return
            self.output.append('</'+tag+'>')
        def handle_data(self,data):
            if not self.depth:self.output.append(data)
        def handle_entityref(self,name):self.handle_data('&'+name+';')
        def handle_charref(self,name):self.handle_data('&#'+name+';')
        def handle_comment(self,data):
            if not self.depth:self.output.append('<!--'+data+'-->')
    parser=Slots();parser.feed(markup);parser.close();return ''.join(parser.output)

def submit(db,slug,body,ip):
    page=db.execute('SELECT p.*,u.expires_at FROM pages p JOIN workspaces w ON w.id=p.workspace_id JOIN users u ON u.id=w.owner_user_id WHERE p.slug=?',(slug,)).fetchone()
    if not page or page['content_type']!='page' or page['state']!='published' or page['archived_at'] or page['expires_at'] and page['expires_at']<=int(time.time()): raise LibraryError(404,'errorPageNotFound')
    snapshot=json.loads(page['published_json']);value=snapshot.get('builder',{})
    if value.get('schema')!=2 or body.get('consent') is not True: raise LibraryError(400,'errorColumnConsent')
    form=value['forms'].get(body.get('form_id'))
    import page_editor
    revision=page_editor.current_id(db,page['id'])
    if not form or body.get('revision_id')!=revision: raise LibraryError(409,'errorColumnFormChanged')
    request=body.get('request_id')
    if not isinstance(request,str) or not re.fullmatch(r'[A-Za-z0-9_-]{16,80}',request): raise LibraryError(400,'errorBadRequest')
    clean=form_templates.answers(form,body.get('answers'))
    previous=db.execute('SELECT * FROM column_responses WHERE page_id=? AND request_id=?',(page['id'],request)).fetchone()
    if previous:
        if previous['revision_id']!=revision or json.loads(previous['answers_json'])!=clean: raise LibraryError(409,'errorColumnRetryChanged')
        return {'ok':True}
    now=int(time.time());key='design:'+hashlib.sha256((ip+'|'+page['id']).encode()).hexdigest()
    limited=db.execute('SELECT failures FROM security_limits WHERE key=? AND reset_at>?',(key,now)).fetchone()
    if limited and limited['failures']>=10: raise LibraryError(429,'errorColumnLimited')
    if db.execute('SELECT COUNT(*) FROM column_responses WHERE page_id=?',(page['id'],)).fetchone()[0]>=5000: raise LibraryError(409,'errorColumnResponseLimit')
    db.execute('INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at) VALUES(?,?,?,?,?,?,?,?)',(page['id'],revision,request,snapshot['title'],json.dumps(form),json.dumps(clean,ensure_ascii=False),'\n'.join(clean.values()).casefold(),now))
    db.execute('INSERT INTO security_limits(key,failures,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET failures=CASE WHEN reset_at<=? THEN 1 ELSE failures+1 END,reset_at=CASE WHEN reset_at<=? THEN ? ELSE reset_at END',(key,now+900,now,now,now+900))
    return {'ok':True}
