"""Shared publication rules for single-page and reviewed batch actions."""
import json
import albums
import columns
import form_templates
import learning
import media_library
import media_processing
import page_editor
import page_builder
import viewers
from media_library import LibraryError


def snapshot(db, page):
    assets=media_library.draft_assets(db,page['id'])
    layout=page_builder.document(page)
    if layout is not None:
        layout=page_builder.validate(db,page,layout)
        import custom_pages
        if layout.get('schema')==2 and layout.get('categories')!=page_builder.document(page).get('categories'):
            raise LibraryError(409,'catRefresh')
        if not (custom_pages.meaningful(layout) if layout.get('schema')==2 else any(b['type'] in (*page_builder.MEDIA, 'button', 'qr') or b.get('text') or any(b.get('values', {}).get('es-MX', {}).values()) or any(b.get('asset_ids', [])) for b in layout['blocks'])):
            raise LibraryError(400,'builderEmpty')
        if layout.get('schema')==2:custom_pages.require_bound(layout)
        assets=page_builder.used_assets(page,assets)
    elif not assets: raise LibraryError(400,'errorNoAssets')
    media_processing.assert_ready(db,assets)
    value={'title':page['title'],'description':page['description'],'translations':json.loads(page['translations_json']),
           'asset_ids':[asset['id'] for asset in assets],'assets':[media_library.snapshot_item(asset) for asset in assets]}
    value.update(albums.snapshot(db,page));value.update(columns.snapshot(page));value.update(viewers.snapshot(page))
    value.update(form_templates.snapshot(page));value.update(learning.snapshot(page))
    if layout is not None: value['builder']=layout
    page_editor.validate_snapshot(db,page['workspace_id'],value)
    return value


def apply(db, page, user, action):
    albums.active(page)
    if action=='publish':
        value=snapshot(db,page)
        page_editor.record(db,page['id'],value,user['id'])
        db.execute("UPDATE pages SET published_json=?,state='published' WHERE id=?",(json.dumps(value),page['id']))
    elif action in ('pause','resume'):
        if not page['published_json']: raise LibraryError(400,'errorNotPublished')
        if action=='resume': page_editor.validate_snapshot(db,page['workspace_id'],json.loads(page['published_json']))
        db.execute('UPDATE pages SET state=? WHERE id=?',('paused' if action=='pause' else 'published',page['id']))
    else: raise LibraryError(400,'errorBadRequest')
