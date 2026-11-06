"""Page-scoped video drafts and publication-scoped, access-controlled subtitle tracks."""
import hashlib
import html
import json
import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

import media_library
from media_library import LibraryError

LANGUAGES={'es-MX':'Español','en':'English','zh-CN':'简体中文'}
DEFAULT={'autoplay':False,'muted':False,'loop':False,'allow_speed':True,'allow_download':False,'captions':{},'default_caption':None}


def initialize(db):
    if 'video_options_json' not in {r['name'] for r in db.execute('PRAGMA table_info(page_assets)')}:
        db.execute("ALTER TABLE page_assets ADD COLUMN video_options_json TEXT NOT NULL DEFAULT '{}'")


def settings(row):
    value=json.loads(row['video_options_json']) if 'video_options_json' in row.keys() else {}
    return DEFAULT | value.get('settings',{}) if value.get('source_version')==row['current_version'] else dict(DEFAULT)


def bound(db,page,identifier):
    row=db.execute('''SELECT a.*,r.video_options_json,r.cover_asset_id,r.cover_version_id FROM page_assets r JOIN assets a ON a.id=r.asset_id
        WHERE r.page_id=? AND a.id=? AND a.workspace_id=? AND a.deleted_at IS NULL''',(page['id'],identifier,page['workspace_id'])).fetchone()
    if not row or row['kind']!='video':raise LibraryError(404,'videoOptionsMissing')
    return row


def data(db,page,identifier):
    row=bound(db,page,identifier)
    asset=media_library.asset_data(db,row)
    return {'asset_id':identifier,'source_version':row['current_version'],'expected_revision':hashlib.sha256(row['video_options_json'].encode()).hexdigest(),
        'settings':settings(row),'name':row['name'],'preview_url':asset['preview_url'],
        'cover_asset_id':row['cover_asset_id'],'cover_url':f'/api/assets/{row["cover_asset_id"]}/preview?v={row["cover_version_id"]}&workspace={page["workspace_id"]}' if row['cover_asset_id'] else asset['poster_url']}


def timestamp(value):
    match=re.fullmatch(r'(?:(\d{2,3}):)?([0-5]\d):([0-5]\d)[.,](\d{3})',value)
    if not match:raise LibraryError(400,'videoCaptionInvalid')
    hours,minutes,seconds,milliseconds=map(int,(match[1] or '0',match[2],match[3],match[4]))
    return (hours*3600+minutes*60+seconds)*1000+milliseconds,f'{hours:02}:{minutes:02}:{seconds:02}.{milliseconds:03}'


def caption(source):
    if not isinstance(source,str):raise LibraryError(400,'videoCaptionInvalid')
    try:size=len(source.encode())
    except UnicodeError:raise LibraryError(400,'videoCaptionInvalid')
    if size>32768 or any(ord(c)<32 and c not in '\n\r\t' for c in source):raise LibraryError(400,'videoCaptionInvalid')
    source=source.lstrip('\ufeff').replace('\r\n','\n').replace('\r','\n').strip()
    if source.startswith('WEBVTT'):
        lines=source.split('\n')
        if lines[0]!='WEBVTT':raise LibraryError(400,'videoCaptionInvalid')
        source='\n'.join(lines[1:]).strip()
    blocks=[];previous=-1
    for block in re.split(r'\n\s*\n',source):
        lines=block.strip().split('\n')
        if lines and re.fullmatch(r'\d+',lines[0]):lines=lines[1:]
        if len(lines)<2 or ' --> ' not in lines[0]:raise LibraryError(400,'videoCaptionInvalid')
        times=lines[0].split(' --> ')
        if len(times)!=2:raise LibraryError(400,'videoCaptionInvalid')
        start,start_text=timestamp(times[0]);end,end_text=timestamp(times[1])
        if start>=end or start<previous:raise LibraryError(400,'videoCaptionInvalid')
        previous=start
        # Only cue text; no WebVTT STYLE/REGION blocks or executable HTML are retained.
        text='\n'.join(html.escape(html.unescape(re.sub(r'<[^>]*>','',line)),quote=False) for line in lines[1:])
        if not text.strip():raise LibraryError(400,'videoCaptionInvalid')
        blocks.append(start_text+' --> '+end_text+'\n'+text)
        if len(blocks)>1000:raise LibraryError(400,'videoCaptionInvalid')
    return 'WEBVTT\n\n'+'\n\n'.join(blocks)+'\n'


def save(db,page,body):
    if set(body)!={'asset_id','source_version','expected_revision','settings'} or not isinstance(body['asset_id'],str):raise LibraryError(400,'videoOptionsInvalid')
    current=data(db,page,body['asset_id']);value=body['settings']
    if current['source_version']!=body['source_version'] or current['expected_revision']!=body['expected_revision']:raise LibraryError(409,'videoOptionsConflict')
    if not isinstance(value,dict) or set(value)!=set(DEFAULT) or any(type(value[key]) is not bool for key in ('autoplay','muted','loop','allow_speed','allow_download')):raise LibraryError(400,'videoOptionsInvalid')
    if value['autoplay'] and not value['muted']:raise LibraryError(400,'videoAutoplayMuted')
    tracks=value['captions']
    if not isinstance(tracks,dict) or set(tracks)-set(LANGUAGES) or not (value['default_caption'] is None or isinstance(value['default_caption'],str) and value['default_caption'] in tracks):raise LibraryError(400,'videoCaptionInvalid')
    value=value | {'captions':{key:caption(source) for key,source in tracks.items()}}
    db.execute('UPDATE page_assets SET video_options_json=? WHERE page_id=? AND asset_id=?',
        (json.dumps({'source_version':body['source_version'],'settings':value},ensure_ascii=False),page['id'],body['asset_id']))
    return data(db,page,body['asset_id'])


def decorate(markup,items,slug,revision,preview=None):
    options={item['id']:item for item in items if item.get('video_options') or item.get('cover')}
    if not options:return markup
    class Videos(HTMLParser):
        def __init__(self):super().__init__(convert_charrefs=False);self.output=[]
        def handle_starttag(self,tag,pairs):
            attrs=dict(pairs);match=re.match(r'^/api/(?:media|assets)/([A-Za-z0-9_-]+)',urlsplit(attrs.get('src','')).path);identifier=match[1] if match else ''
            item=options.get(identifier) if tag=='video' else None
            if not item:self.output.append(self.get_starttag_text());return
            option=item.get('video_options',DEFAULT)
            if item.get('cover'):
                cover=item['cover'];attrs['poster']=f'/api/assets/{cover["id"]}/preview?v={cover["version_id"]}&workspace={preview["workspace_id"]}' if preview else f'/api/media/{cover["id"]}?v={cover["version_id"]}&page={slug}'
            for key in ('autoplay','muted','loop'):
                attrs.pop(key,None)
                if option[key] and key!='autoplay':attrs[key]=''
            controls=[]
            if not option['allow_download']:controls.append('nodownload')
            if not option['allow_speed']:controls.append('noplaybackrate')
            attrs['controlslist']=' '.join(controls)
            attrs['data-qrveo-video-options']=json.dumps({key:option[key] for key in ('autoplay','muted','loop','allow_speed','allow_download')})
            self.output.append('<video'+''.join(' '+key+'="'+html.escape(value or '',quote=True)+'"' for key,value in attrs.items())+'>')
            for language in option['captions']:
                url=f'/api/pages/{preview["page_id"]}/subtitles/{identifier}?version={item["version_id"]}&lang={language}&workspace={preview["workspace_id"]}' if preview else f'/api/public/{slug}/subtitles/{identifier}?revision={revision}&lang={language}'
                self.output.append(f'<track kind="subtitles" srclang="{language}" label="{LANGUAGES[language]}" src="{html.escape(url,quote=True)}"'+(' default' if language==option['default_caption'] else '')+'>')
        def handle_startendtag(self,tag,pairs):self.output.append(self.get_starttag_text())
        def handle_endtag(self,tag):self.output.append('</'+tag+'>')
        def handle_data(self,text):self.output.append(text)
        def handle_entityref(self,name):self.output.append('&'+name+';')
        def handle_charref(self,name):self.output.append('&#'+name+';')
        def handle_comment(self,text):self.output.append('<!--'+text+'-->')
    parser=Videos();parser.feed(markup);parser.close();return ''.join(parser.output)
