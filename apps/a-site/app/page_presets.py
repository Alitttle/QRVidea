"""First-party v1 blocks. Keep existing IDs/HTML immutable; add new IDs for new layouts."""
import html
import base64
import hashlib
import json
import re
from pathlib import Path

import media_library
from media_library import LibraryError

PRESETS = {item['id']: item for item in json.loads(Path(__file__).with_name('presets.json').read_text(encoding='utf-8'))}
STYLES = {style for preset in PRESETS.values() for style in re.findall(r'\bstyle="([^"]*)"', preset['html'])}
STYLE_POLICY = "style-src-attr 'unsafe-hashes' " + ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(style.encode()).digest()).decode() + "'" for style in sorted(STYLES))
LANGUAGES = ('es-MX', 'en', 'zh-CN')
FIELD = re.compile(r'<(h[1-6]|p|span|strong|li)([^>]*data-preset-field="([a-z0-9_-]+)"[^>]*)>[^<]*</\1>')
IMAGE = re.compile(r'<img([^>]*data-preset-image="([0-9]+)"[^>]*)>')


def validate(db, page, block):
    preset = PRESETS.get(block.get('preset_id')) if isinstance(block.get('preset_id'), str) else None
    if not preset: raise LibraryError(400, 'builderInvalid')
    values, images = block.get('values'), block.get('asset_ids')
    if not isinstance(values, dict) or 'es-MX' not in values or set(values) - set(LANGUAGES):
        raise LibraryError(400, 'builderInvalid')
    clean = {}
    for language, fields in values.items():
        if not isinstance(fields, dict) or set(fields) - set(preset['fields']) or language == 'es-MX' and set(fields) != set(preset['fields']):
            raise LibraryError(400, 'builderInvalid')
        clean[language] = {}
        for key, value in fields.items():
            if not isinstance(value, str) or len(value) > preset['fields'][key]['limit']:
                raise LibraryError(400, 'builderInvalid')
            clean[language][key] = value.strip()
    if not isinstance(images, list) or len(images) != preset['image_count']:
        raise LibraryError(400, 'builderInvalid')
    for identifier in images:
        if identifier is None: continue
        if not isinstance(identifier, str) or len(identifier) > 100: raise LibraryError(400, 'builderInvalid')
        asset = media_library.owned(db, page['workspace_id'], identifier)
        if asset['kind'] != 'image': raise LibraryError(400, 'builderMediaKind')
    return {'preset_id': preset['id'], 'values': clean, 'asset_ids': images[:]}


def render(block, image_urls):
    preset = PRESETS[block['preset_id']]
    def field(match):
        tag, attrs, key = match.groups()
        copies = {language: block['values'].get(language, {}).get(key) or block['values']['es-MX'][key] for language in LANGUAGES}
        localized = html.escape(json.dumps(copies, ensure_ascii=False), quote=True)
        return f'<{tag}{attrs} data-localized-text="{localized}">{html.escape(copies["es-MX"])}</{tag}>'
    def image(match):
        attrs, slot = match.groups()
        identifier = block['asset_ids'][int(slot)]
        if identifier:
            src = html.escape(image_urls.get(identifier, '/preset-placeholder.svg'), quote=True)
            attrs = re.sub(r'\bsrc="[^"]*"', lambda _: f'src="{src}"', attrs)
        return f'<img{attrs}>'
    return '<div class="preset-content">' + IMAGE.sub(image, FIELD.sub(field, preset['html'])) + '</div>'
