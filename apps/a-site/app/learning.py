"""Version-pinned column resources using the same published media authorization."""
import html
import json
import media_library
from media_library import LibraryError

DEFAULT={'enabled':False,'items':[]}


def initialize(db):
    if 'learning_json' not in {r['name'] for r in db.execute('PRAGMA table_info(pages)')}:
        db.execute("ALTER TABLE pages ADD COLUMN learning_json TEXT NOT NULL DEFAULT '{}'")


def settings(page):
    return DEFAULT|json.loads(page['learning_json'])


def snapshot(page):
    return {'learning_materials':settings(page)} if page['content_type']=='column' else {}


def save(db,page,body):
    if (page['content_type']!='column' or set(body)!={'expected','enabled','items'} or type(body['enabled']) is not bool
            or not isinstance(body['items'],list) or len(body['items'])>20):
        raise LibraryError(400,'errorBadRequest')
    if body['expected']!=settings(page): raise LibraryError(409,'errorLearningConflict')
    items=[]; seen=set()
    for item in body['items']:
        if (not isinstance(item,dict) or set(item)!={'id','version_id','name'} or not isinstance(item['id'],str)
                or not isinstance(item['version_id'],str) or not isinstance(item['name'],str) or not item['name'].strip()
                or len(item['name'])>160 or any(ord(c)<32 for c in item['name']) or item['id'] in seen):
            raise LibraryError(400,'errorBadRequest')
        media_library.owned(db,page['workspace_id'],item['id'])
        version=db.execute('SELECT * FROM asset_versions WHERE id=? AND asset_id=?',(item['version_id'],item['id'])).fetchone()
        if not version: raise LibraryError(404,'errorAssetNotFound')
        items.append(item|{'name':item['name'].strip(),'kind':version['kind'],'size':version['size']}); seen.add(item['id'])
    db.execute('UPDATE pages SET learning_json=? WHERE id=?',(json.dumps({'enabled':body['enabled'],'items':items},ensure_ascii=False),page['id']))


def render(content,slug):
    value=content.get('learning_materials',DEFAULT)
    if not value['enabled'] or not value['items']: return ''
    links=''.join(f'<li><a href="/api/media/{item["id"]}?v={item["version_id"]}&amp;page={slug}&amp;download=1">{html.escape(item["name"])}</a></li>' for item in value['items'])
    return '<section class="column-learning"><h2 data-i18n="learningTitle">Material de apoyo</h2><ul>'+links+'</ul></section>'
