"""Structured low-code pages: validated drafts, immutable publication and safe HTML."""
import html
import json
import re
from urllib.parse import urlsplit

import media_library
import page_presets
from media_library import LibraryError

KINDS = ('heading', 'text', 'image', 'video', 'audio', 'pdf', 'button', 'divider', 'qr', 'preset')
MEDIA = ('image', 'video', 'audio', 'pdf')


def initialize(db):
    columns = {row['name'] for row in db.execute('PRAGMA table_info(pages)')}
    if 'builder_json' not in columns:
        db.execute('ALTER TABLE pages ADD COLUMN builder_json TEXT')
        db.execute('ALTER TABLE pages ADD COLUMN builder_version INTEGER NOT NULL DEFAULT 0')


def document(page):
    return json.loads(page['builder_json']) if page['builder_json'] else None


def text(value, limit, required=False):
    if not isinstance(value, str) or len(value) > limit or required and not value.strip():
        raise LibraryError(400, 'builderInvalid')
    return value.strip()


def validate(db, page, value):
    if isinstance(value,dict) and type(value.get('schema')) is int and value['schema']==2:
        import custom_pages
        return custom_pages.validate(db,page,value)
    if not isinstance(value, dict) or set(value) != {'schema', 'theme', 'blocks'} or type(value['schema']) is not int or value['schema'] != 1:
        raise LibraryError(400, 'builderInvalid')
    theme = value['theme']
    if not isinstance(theme, dict) or set(theme) != {'surface', 'accent', 'width'}:
        raise LibraryError(400, 'builderInvalid')
    for key, choices in (('surface', ('white', 'cream', 'mint', 'dark')), ('accent', ('forest', 'teal', 'blue')), ('width', ('narrow', 'wide'))):
        if theme[key] not in choices:
            raise LibraryError(400, 'builderInvalid')
    blocks = value['blocks']
    if not isinstance(blocks, list) or len(blocks) > 60:
        raise LibraryError(400, 'builderLimit')
    ids, result = set(), []
    for block in blocks:
        if not isinstance(block, dict) or set(block) - {'id', 'type', 'text', 'translations', 'align', 'space', 'asset_id', 'url', 'preset_id', 'values', 'asset_ids'}:
            raise LibraryError(400, 'builderInvalid')
        identifier, kind = block.get('id'), block.get('type')
        if not isinstance(identifier, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,60}', identifier) or identifier in ids or kind not in KINDS:
            raise LibraryError(400, 'builderInvalid')
        ids.add(identifier)
        align, space = block.get('align', 'left'), block.get('space', 'normal')
        if align not in ('left', 'center', 'right') or space not in ('compact', 'normal', 'large'):
            raise LibraryError(400, 'builderInvalid')
        clean = {'id': identifier, 'type': kind, 'align': align, 'space': space}
        if kind == 'preset': clean.update(page_presets.validate(db, page, block))
        if kind in ('heading', 'text', 'button') or kind in MEDIA or kind == 'qr':
            limit = 4000 if kind == 'text' else 160
            clean['text'] = text(block.get('text', ''), limit, kind == 'button')
            translations = block.get('translations', {})
            if not isinstance(translations, dict) or set(translations) - {'en', 'zh-CN'}:
                raise LibraryError(400, 'builderInvalid')
            clean['translations'] = {lang: text(copy, limit) for lang, copy in translations.items()}
        if kind in MEDIA:
            asset = media_library.owned(db, page['workspace_id'], text(block.get('asset_id'), 100, True))
            if asset['kind'] != kind:
                raise LibraryError(400, 'builderMediaKind')
            clean['asset_id'] = asset['id']
        if kind == 'button':
            url = text(block.get('url', ''), 2000, True)
            parsed = urlsplit(url)
            try:
                parsed.port
            except ValueError:
                raise LibraryError(400, 'builderUrl')
            safe = (parsed.scheme in ('http', 'https') and parsed.hostname and not parsed.username and not parsed.password) or bool(re.fullmatch(r'/q/[A-Za-z0-9_-]+', url))
            if not safe or any(ord(char) <= 32 or char in '\\<>"' for char in url):
                raise LibraryError(400, 'builderUrl')
            clean['url'] = url
        result.append(clean)
    return {'schema': 1, 'theme': dict(theme), 'blocks': result}


def save(db, page, body):
    if page['content_type'] != 'page':
        raise LibraryError(400, 'builderPageOnly')
    version = body.get('expected_version')
    if type(version) is not int or version != page['builder_version']:
        raise LibraryError(409, 'builderConflict')
    value = validate(db, page, body.get('document'))
    title = text(body.get('title'), 120, True)
    description = text(body.get('description', ''), 1000)
    translations = body.get('translations', {})
    if not isinstance(translations, dict) or set(translations) - {'en', 'zh-CN'}:
        raise LibraryError(400, 'builderInvalid')
    clean = {}
    for lang, copy in translations.items():
        if not isinstance(copy, dict) or set(copy) - {'title', 'description'}:
            raise LibraryError(400, 'builderInvalid')
        clean[lang] = {'title': text(copy.get('title', ''), 120), 'description': text(copy.get('description', ''), 1000)}
    asset_ids = list(dict.fromkeys(asset_ids_for(value)))
    if asset_ids:
        media_library.attach(db, page['workspace_id'], page['id'], asset_ids)
    for row in db.execute('SELECT asset_id FROM page_assets WHERE page_id=?', (page['id'],)).fetchall():
        if row['asset_id'] not in asset_ids:
            db.execute('DELETE FROM page_assets WHERE page_id=? AND asset_id=?', (page['id'], row['asset_id']))
    db.execute('UPDATE pages SET title=?,description=?,translations_json=?,builder_json=?,builder_version=builder_version+1 WHERE id=?',
               (title, description, json.dumps(clean, ensure_ascii=False), json.dumps(value, ensure_ascii=False), page['id']))


def asset_ids_for(value):
    if value.get('schema')==2: return value['asset_ids']
    return [identifier for block in value['blocks'] for identifier in ([block['asset_id']] if 'asset_id' in block else block.get('asset_ids', [])) if identifier]


def used_assets(page, assets, strict=True):
    value = document(page)
    if value is None:
        return assets
    ids = set(asset_ids_for(value))
    found = [asset for asset in assets if asset['id'] in ids]
    if strict and {asset['id'] for asset in found} != ids:
        raise LibraryError(409, 'builderMissingMedia')
    return found


def localized(block):
    values = {'es-MX': block.get('text', ''), **block.get('translations', {})}
    return 'data-localized-text="' + html.escape(json.dumps(values, ensure_ascii=False), quote=True) + '"'


def render(value, media, qr, image_urls=None):
    """Only trusted renderer markup reaches the public page; customer values are text/attributes."""
    theme = value['theme']
    output = [f'<div class="builder-document surface-{theme["surface"]} accent-{theme["accent"]} width-{theme["width"]}">']
    for block in value['blocks']:
        kind = block['type']
        output.append(f'<section class="builder-block align-{block["align"]} space-{block["space"]}" data-block-id="{block["id"]}">')
        content = html.escape(block.get('text', ''))
        if kind in ('heading', 'text'):
            tag = 'h2' if kind == 'heading' else 'p'
            output.append(f'<{tag} {localized(block)}>{content}</{tag}>')
        elif kind in MEDIA:
            output.append(media.get(block['asset_id'], ''))
            if content:
                output.append(f'<p class="builder-caption" {localized(block)}>{content}</p>')
        elif kind == 'button':
            output.append(f'<a class="builder-link" href="{html.escape(block["url"], quote=True)}" rel="noopener noreferrer" {localized(block)}>{content}</a>')
        elif kind == 'divider':
            output.append('<hr>')
        elif kind == 'qr':
            output.append(f'<div class="builder-qr">{qr}</div><p {localized(block)}>{content}</p>')
        elif kind == 'preset':
            output.append(page_presets.render(block, image_urls or {}))
        output.append('</section>')
    output.append('</div>')
    return ''.join(output)
