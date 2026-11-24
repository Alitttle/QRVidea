const $ = (selector) => document.querySelector(selector);
const t = (key, args) => I18n.t(key, args);
let activePage = null;
let pages = [];
let me = null;
let libraryData = { items: [], categories: [], tags: [], folders: [], active_count: 0, trash_count: 0 };
let showingTrash = false;
let detailAssetId = null;
let replacingAssetId = null;
let previewAssetId = null;
const view = location.pathname.slice(1) || 'dashboard';
const can = permission => Boolean(me?.permissions?.includes(permission));
let showArchivedAlbums = false;
document.querySelectorAll('.view').forEach(section => { section.hidden = section.id !== `view-${['albums', 'columns'].includes(view) ? 'pages' : view}`; });
// Disclosure navigation keeps ordinary links and native Tab behavior.
(() => {
  const nav = $('.workspace-nav');
  const groups = [...nav.querySelectorAll('.nav-group')];
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  let openGroup = null, closeTimer;
  let openedByHover = false;
  const params = new URLSearchParams(location.search);
  const route = view === 'pages' && params.get('create') === '1' ? 'page-create'
    : view === 'assets' && params.get('kind') === 'video' ? 'videos'
    : view === 'audience' && params.get('responses') === '1' ? 'audience-responses'
    : view === 'audience' && params.get('pane') === 'tags' ? 'audience-tags'
    : view === 'audience' && params.get('pane') === 'review' ? 'audience-review' : view;
  const current = [...nav.querySelectorAll('[data-nav-route]')].find(link => link.dataset.navRoute === route);
  current?.setAttribute('aria-current', 'page');
  current?.closest('.nav-group')?.querySelector('.nav-trigger').classList.add('is-current');

  function close() {
    clearTimeout(closeTimer);
    if (!openGroup) return;
    openGroup.querySelector('.nav-trigger').setAttribute('aria-expanded', 'false');
    openGroup.querySelector('.nav-dropdown').hidden = true;
    openGroup = null;
    openedByHover = false;
  }
  function open(group, hover = false) {
    clearTimeout(closeTimer);
    if (openGroup !== group) close();
    openGroup = group;
    openedByHover = hover;
    group.querySelector('.nav-trigger').setAttribute('aria-expanded', 'true');
    group.querySelector('.nav-dropdown').hidden = false;
  }
  for (const group of groups) {
    const trigger = group.querySelector('.nav-trigger');
    trigger.addEventListener('click', () => {
      if (openGroup === group && !openedByHover) close();
      else open(group);
    });
    group.addEventListener('pointerenter', event => {
      if (finePointer.matches && event.pointerType === 'mouse' && !group.contains(document.activeElement)) open(group, true);
      else clearTimeout(closeTimer);
    });
    group.addEventListener('pointerleave', () => {
      if (!group.contains(document.activeElement)) closeTimer = setTimeout(close, 160);
    });
    group.addEventListener('focusout', event => {
      if (!group.contains(event.relatedTarget)) closeTimer = setTimeout(close, 0);
    });
    group.addEventListener('keydown', event => {
      const links = [...group.querySelectorAll('.nav-dropdown a:not([hidden])')];
      if (!links.length) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open(group);
        const index = links.indexOf(document.activeElement);
        const next = index < 0 ? (event.key === 'ArrowDown' ? 0 : links.length - 1)
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links[next].focus();
      } else if (openGroup === group && ['Home', 'End'].includes(event.key)) {
        event.preventDefault();
        links[event.key === 'Home' ? 0 : links.length - 1].focus();
      }
    });
  }
  document.addEventListener('pointerdown', event => { if (!nav.contains(event.target)) close(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && openGroup) {
      const trigger = openGroup.querySelector('.nav-trigger');
      close();
      trigger.focus();
      event.preventDefault();
    }
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) close(); });
  window.addEventListener('qrveo-ready', () => {
    nav.querySelectorAll('[data-nav-permission], [data-nav-registered]').forEach(link => {
      link.hidden = (link.dataset.navPermission && !can(link.dataset.navPermission))
        || ((link.hasAttribute('data-nav-registered') || link.dataset.navPermission === 'manage_content') && me.kind !== 'registered');
    });
  });
})();

async function request(path, options = {}) {
  options.headers = { ...options.headers, ...(me ? { 'X-Workspace-ID': me.workspace.id } : {}) };
  let response;
  try { response = await fetch(path, options); }
  catch (_) { throw new Error(t('errorConnection')); }
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.code ? t(data.code) : (data.error || t('errorGeneric')));
    error.status = response.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

function message(value) { $('#global-status').textContent = value; }
function node(tag, text, className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function refresh() {
  [pages, libraryData] = await Promise.all([request('/api/pages' + (view === 'albums' ? '?include_archived=1' : '')), request('/api/assets?trash=all')]);
  const visiblePages = pages.filter(page => page.content_type === (view === 'albums' ? 'album' : view === 'columns' ? 'column' : 'page') && Boolean(page.archived_at) === showArchivedAlbums)
    .filter(page => view !== 'albums' || (page.title + ' ' + page.description).toLocaleLowerCase(I18n.locale).includes($('#album-search').value.trim().toLocaleLowerCase(I18n.locale)));
  $('#page-count').textContent = ['albums', 'columns'].includes(view) ? t(view === 'albums' ? 'albumCount' : 'columnCount', { count: visiblePages.length }) : t('pageCount', { count: visiblePages.length, noun: t(visiblePages.length === 1 ? 'pageSingular' : 'pagePlural') });
  const list = $('#pages');
  list.replaceChildren();
  if (!visiblePages.length) {
    const empty = node('div', '', 'empty');
    empty.append(node('strong', t(view === 'albums' ? 'albumEmpty' : view === 'columns' ? 'columnEmpty' : 'emptyTitle')), node('span', t(view === 'albums' ? 'albumEmptyHint' : view === 'columns' ? 'columnEmptyHint' : 'emptyBody')));
    list.append(empty);
    renderOtherViews();
    return;
  }
  for (const page of visiblePages) {
    const row = node('article', '', 'page-item');
    const detail = node('div', '');
    const title = node('h3', page.title);
    const badge = node('span', t(page.archived_at ? 'albumArchived' : page.state === 'published' ? 'published' : page.state === 'paused' ? 'paused' : 'draft'), `badge ${page.state === 'published' && !page.archived_at ? 'live' : ''}`);
    title.append(badge);
    const countKey = page.content_type !== 'page' ? (page.assets.length === 1 ? 'albumOneVideo' : 'albumVideoCount') : 'filesCount';
    const uniqueVideos = new Set(page.assets.map(asset => asset.id)).size;
    const count = page.content_type === 'album' && uniqueVideos !== page.assets.length ? t('albumPlacementCount', { count: uniqueVideos, placements: page.assets.length }) : t(countKey, { count: page.assets.length });
    detail.append(title, node('p', page.description || t('noDescription')), node('p', `${count} · ${page.public_url}`, 'meta'));
    if (page.has_unpublished_changes) detail.append(node('span', t('unpublishedChanges'), 'unpublished-label'));
    const actions = node('div', '', 'page-actions');
    if (page.archived_at) {
      if (can('manage_content')) actions.append(action(t('restoreAlbum'), () => AlbumUI.confirmArchive(page, true)));
      row.append(detail, actions); list.append(row); continue;
    }
    if (can('edit')) actions.append(action(t(page.content_type === 'page' ? 'builderOpen' : page.state === 'draft' ? 'continue' : 'edit'), () => editPage(page)));
    if (page.content_type === 'column' && can('manage_content')) actions.append(action(t('columnResponses'), () => ColumnUI.responses(page)));
    if (page.published) {
      if (window.PageEditorUI) actions.append(action(t('publicationHistory'), () => PageEditorUI.history(page)));
      const link = document.createElement('a'); link.href = `/q/${page.slug}`; link.target = '_blank'; link.rel = 'noopener'; link.textContent = t('viewPage'); actions.append(link);
      for (const format of ['png', 'svg']) {
        const qr = document.createElement('a'); qr.href = `/api/pages/${page.id}/qr.${format}?workspace=${encodeURIComponent(me.workspace.id)}`; qr.textContent = `QR ${format.toUpperCase()}`; actions.append(qr);
      }
      if (can('publish')) actions.append(action(t(page.state === 'published' ? 'pause' : 'resume'), () => mutate(page, page.state === 'published' ? 'pause' : 'resume')));
    }
    row.append(detail, actions); list.append(row);
    if (page.content_type === 'album' && can('manage_content')) actions.append(action(t('archiveAlbum'), () => AlbumUI.confirmArchive(page)));
    if (page.published) {
      const qr = node('div', '', 'qr-inline');
      const image = document.createElement('img');
      image.src = `/api/pages/${page.id}/qr-preview.svg?workspace=${encodeURIComponent(me.workspace.id)}`;
      image.alt = t('qrPreview');
      const info = node('div', '');
      info.append(node('strong', t('qrPreview')), node('code', page.public_url));
      if (me?.kind === 'guest') {
        const date = new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(me.expires_at * 1000));
        info.append(node('small', t('trialQrNote', { date })));
      }
      qr.append(image, info); row.append(qr);
    }
  }
  renderOtherViews();
}

function renderOtherViews() {
  window.AlbumUI?.render();
  window.ColumnUI?.render();
  const viewLabel = t(view === 'pages' ? 'pagesAndQr' : view === 'categories' ? 'catTitle' : view === 'column-manager' ? 'cmTitle' : view === 'templates' ? 'tuTitle' : view);
  $('#breadcrumb').textContent = `${t('workspace')} / ${viewLabel}`;
  document.title = `${viewLabel} · QRVidea`;
  const counts = [
    [t('summaryPages'), pages.filter(page => !page.archived_at).length], [t('summaryPublished'), pages.filter(page => page.state === 'published' && !page.archived_at).length],
    [t('summaryFiles'), libraryData.active_count],
    [t('summaryOpens'), pages.reduce((sum, page) => sum + page.opens, 0)]
  ];
  $('#summary').replaceChildren(...counts.map(([label, value]) => {
    const item = node('div', '', 'summary-item'); item.append(node('strong', new Intl.NumberFormat(I18n.locale).format(value)), node('span', label)); return item;
  }));
  const recent = pages.filter(page => !page.archived_at).slice(0, 3).map(page => {
    const row = node('div', '', 'simple-row');
    const link = node('a', page.title); link.href = page.content_type === 'album' ? '/albums' : page.content_type === 'column' ? '/columns' : '/pages';
    row.append(link, node('span', t(page.state === 'published' ? 'published' : page.state === 'paused' ? 'paused' : 'draft')));
    return row;
  });
  $('#recent-pages').replaceChildren(...(recent.length ? recent : [node('p', t('emptyTitle'), 'empty')]));
  renderLibrary();
  if (me) {
    $('#new-page').hidden = !can('edit') || (view === 'albums' && (me.kind === 'guest' || showArchivedAlbums));
    $('#library-upload').hidden = !can('edit');
    $('#role-notice').textContent = t(me.workspace.role === 'viewer' ? 'viewerNotice' : me.workspace.role === 'editor' ? 'editorNotice' : 'workspaceRole', { role: t(`role_${me.workspace.role}`) });
    $('#file-hint').dataset.i18n = activePage && activePage.content_type !== 'page' ? 'albumVideoHint' : me.kind === 'guest' ? 'trialNote' : 'fileHint';
    $('#file-hint').textContent = t($('#file-hint').dataset.i18n);
    $('#files').multiple = true;
    $('#library-files').multiple = true;
    $('#library-upload-hint').textContent = t(me.kind === 'guest' ? 'trialNote' : 'fileHint');
    $('#identity').textContent = me.kind === 'guest' ? t('guestIdentity') : t('registeredIdentity', { email: me.email });
    $('#account-limit').textContent = t(me.kind === 'guest' ? 'guestLimit' : 'registeredLimit');
    $('#upgrade-link').hidden = me.kind !== 'guest';
  }
}

function action(text, callback) {
  const button = node('button', text); button.type = 'button'; button.addEventListener('click', callback); return button;
}

function fileKind(kind) { return kind === 'pdf' ? 'PDF' : t(`${kind}Kind`); }
function fileSize(size) {
  const unit = size >= 1024 * 1024 ? 'MB' : 'KB';
  const amount = size / (unit === 'MB' ? 1024 * 1024 : 1024);
  return `${new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 1 }).format(amount)} ${unit}`;
}

function filterOptions(selector, values, defaultKey) {
  const select = $(selector);
  const selected = select.value;
  const options = [new Option(t(defaultKey), ''), ...values.map(value => new Option(value, value))];
  select.replaceChildren(...options);
  select.value = values.includes(selected) ? selected : '';
}

function renderLibrary() {
  window.FolderUI?.render();
  $('#active-assets').textContent = t('activeFiles', { count: libraryData.active_count });
  $('#trash-assets').textContent = t('recycleBin', { count: libraryData.trash_count });
  $('#active-assets').setAttribute('aria-pressed', String(!showingTrash));
  $('#trash-assets').setAttribute('aria-pressed', String(showingTrash));
  filterOptions('#asset-category', libraryData.categories, 'allCategories');
  filterOptions('#asset-tag', libraryData.tags, 'allTags');
  $('#library-categories').replaceChildren(...libraryData.categories.map(value => new Option(value, value)));
  const search = $('#asset-search').value.trim().toLocaleLowerCase(I18n.locale);
  const kind = $('#asset-kind').value;
  const category = $('#asset-category').value;
  const tag = $('#asset-tag').value;
  const items = libraryData.items.filter(asset => Boolean(asset.deleted_at) === showingTrash
    && (window.FolderUI?.matches(asset) ?? true)
    && (!kind || asset.kind === kind) && (!category || asset.category === category)
    && (!tag || asset.tags.includes(tag))
    && (!search || [asset.name, asset.category, ...asset.tags].join(' ').toLocaleLowerCase(I18n.locale).includes(search)));
  $('#asset-count').textContent = t('assetCount', { count: items.length });
  window.FolderUI?.visible(items);
  const list = $('#assets-list');
  list.replaceChildren();
  if (!items.length) {
    const isFiltered = search || kind || category || tag;
    list.append(node('p', t(isFiltered ? 'libraryNoResults' : showingTrash ? 'trashEmpty' : 'emptyAssets'), 'empty'));
  }
  for (const asset of items) {
    const row = node('article', '', 'asset-row');
    const identity = node('div', '', 'asset-identity');
    const checkbox = window.FolderUI?.checkbox(asset);
    if (checkbox) identity.append(checkbox);
    if (asset.kind === 'image' || asset.poster_url) {
      const image = document.createElement('img');
      image.className = 'asset-thumb'; image.src = asset.poster_url || asset.preview_url; image.alt = ''; image.loading = 'lazy';
      identity.append(image);
    }
    const text = node('div', '', 'asset-text');
    text.append(node('h3', asset.name), node('p', [fileKind(asset.kind), fileSize(asset.size), asset.category].filter(Boolean).join(' · ')));
    if (asset.folder_id) text.append(node('p', window.FolderUI?.path(asset.folder_id) || '', 'asset-folder-path'));
    if (asset.processing) text.append(processingStatus(asset));
    if (asset.tags.length) {
      const tags = node('div', '', 'asset-tags');
      tags.append(...asset.tags.map(tag => node('span', tag)));
      text.append(tags);
    }
    identity.append(text);
    const use = node('div', '', 'asset-use');
    use.append(node('span', asset.references.length ? t('referenceCount', { count: asset.references.length }) : t('unusedAsset')));
    if (asset.references.some(ref => ref.requires_publish)) use.append(node('div', t('unpublishedChanges'), 'unpublished-label'));
    const buttons = node('div', '', 'asset-buttons');
    const preview = action(t('preview'), () => previewAsset(asset)); preview.className = 'text-button';
    buttons.append(preview);
    if (showingTrash && can('manage_content')) {
      const restore = action(t('restoreFile'), async () => {
        restore.disabled = true;
        try {
          await request(`/api/assets/${asset.id}/restore`, { method: 'POST', body: '{}' });
          await refresh(); $('#library-status').textContent = t('restoredNotice');
        } catch (error) { $('#library-status').textContent = error.message; restore.disabled = false; }
      });
      restore.className = 'text-button'; buttons.append(restore);
    } else if (!showingTrash) {
      const manage = action(t(can('edit') ? 'manage' : 'viewDetails'), () => openAssetDetails(asset.id)); manage.className = 'text-button'; buttons.append(manage);
    }
    row.dataset.assetId = asset.id;
    row.classList.toggle('is-selected', window.FolderUI?.selected(asset.id) || false);
    row.append(identity, use, buttons); list.append(row);
  }
  if (showingTrash) list.append(node('p', t('trashRetentionNote'), 'library-note'));
  if ($('#asset-details').open) renderReferences();
  if ($('#asset-preview').open) {
    const asset = libraryData.items.find(asset => asset.id === previewAssetId);
    $('#preview-processing').replaceChildren(...(asset?.processing ? [processingStatus(asset)] : []));
  }
}

function previewAsset(asset) {
  previewAssetId = asset.id;
  $('#asset-preview-title').textContent = asset.name;
  const content = $('#preview-content');
  content.replaceChildren();
  if (asset.kind === 'pdf') {
    const link = node('a', t('openFile')); link.href = asset.preview_url; link.target = '_blank'; link.rel = 'noopener';
    content.append(link);
  } else {
    const media = document.createElement(asset.kind === 'image' ? 'img' : asset.kind);
    media.src = asset.preview_url;
    if (asset.kind === 'image') media.alt = asset.name;
    else { media.controls = true; media.preload = 'metadata'; media.playsInline = true; }
    if (asset.poster_url) media.poster = asset.poster_url;
    media.addEventListener('error', () => {
      if (!content.querySelector('.media-preview-error')) content.append(node('p', t('mediaPreviewError'), 'media-preview-error'));
    });
    content.append(media);
  }
  $('#preview-processing').replaceChildren(...(asset.processing ? [processingStatus(asset)] : []));
  $('#asset-preview').showModal();
}

function renderReferences() {
  const asset = libraryData.items.find(asset => asset.id === detailAssetId);
  if (!asset) return;
  $('#asset-version').textContent = `${fileKind(asset.kind)} · ${fileSize(asset.size)} · ${t('versionCount', { count: asset.version_count })}`;
  $('#asset-details-title').textContent = t(can('edit') ? 'detailsTitle' : 'viewDetails');
  $('#asset-processing').replaceChildren(...(asset.processing ? [processingStatus(asset)] : []));
  $('#asset-original').href = asset.original_url;
  $('#asset-original').download = asset.name;
  $('#asset-references').replaceChildren(...(asset.references.length ? asset.references.map(ref => {
    const row = node('div', '', 'asset-reference');
    const link = node('a', ref.title); link.href = `${ref.content_type === 'album' ? '/albums' : ref.content_type === 'column' ? '/columns' : '/pages'}?edit=${encodeURIComponent(ref.id)}`;
    const labels = [ref.in_draft ? t('draftReference') : '', ref.in_published ? t('publishedReference') : '', ref.requires_publish ? t('unpublishedChanges') : ''];
    row.append(link, node('span', labels.filter(Boolean).join(' · '))); return row;
  }) : [node('p', t('noReferences'), 'library-note')]));
  $('#trash-asset').disabled = asset.references.length > 0;
  $('#trash-asset').hidden = !can('manage_content');
  $('#replace-asset').hidden = !can('edit');
  $('#asset-metadata-form button[type=submit]').hidden = !can('edit');
  $('#asset-metadata-form').querySelectorAll('input').forEach(input => { input.readOnly = !can('edit'); });
  $('#asset-folder').disabled = !can('edit');
  $('#trash-block-note').textContent = can('manage_content') && asset.references.length ? t('referenceBlock') : '';
  $('#asset-details [data-i18n="replacementHint"]').hidden = !can('edit');
}

function openAssetDetails(assetId) {
  const asset = libraryData.items.find(asset => asset.id === assetId);
  if (!asset) return;
  detailAssetId = assetId;
  $('#asset-name').value = asset.name;
  $('#asset-group').value = asset.category;
  $('#asset-tags').value = asset.tags.join(', ');
  window.FolderUI?.assetOptions(asset.folder_id);
  $('#asset-details-status').textContent = '';
  renderReferences();
  if (!$('#asset-details').open) $('#asset-details').showModal();
}

for (const id of ['asset-search', 'asset-kind', 'asset-category', 'asset-tag']) {
  $(`#${id}`).addEventListener(id === 'asset-search' ? 'input' : 'change', () => { window.FolderUI?.clear(); renderLibrary(); });
}
$('#active-assets').addEventListener('click', () => { showingTrash = false; window.FolderUI?.clear(); $('#library-status').textContent = ''; renderLibrary(); });
$('#trash-assets').addEventListener('click', () => { showingTrash = true; window.FolderUI?.clear(); $('#library-status').textContent = ''; renderLibrary(); });
$('#clear-filters').addEventListener('click', () => {
  ['asset-search', 'asset-kind', 'asset-category', 'asset-tag'].forEach(id => { $(`#${id}`).value = ''; });
  window.FolderUI?.reset();
  renderLibrary();
});
document.querySelectorAll('[data-close-dialog]').forEach(button => button.addEventListener('click', () => {
  $(`#${button.dataset.closeDialog}`).close();
}));
$('#asset-preview').addEventListener('close', () => { $('#preview-content').replaceChildren(); });
$('#asset-metadata-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('#asset-metadata-form button[type="submit"]');
  submit.disabled = true;
  try {
    await request(`/api/assets/${detailAssetId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      name: $('#asset-name').value, category: $('#asset-group').value, folder_id: $('#asset-folder').value || null,
      tags: $('#asset-tags').value.split(/[,，]/).map(value => value.trim()).filter(Boolean)
    }) });
    await refresh(); $('#asset-details-status').textContent = t('metadataSaved');
  } catch (error) { $('#asset-details-status').textContent = error.message; }
  finally { submit.disabled = false; }
});
$('#trash-asset').addEventListener('click', async () => {
  $('#trash-asset').disabled = true;
  try {
    await request(`/api/assets/${detailAssetId}`, { method: 'DELETE' });
    $('#asset-details').close(); await refresh(); $('#library-status').textContent = t('trashedNotice');
  } catch (error) { $('#asset-details-status').textContent = error.message; renderReferences(); }
});
$('#replace-asset').addEventListener('click', () => {
  replacingAssetId = detailAssetId;
  const asset = libraryData.items.find(asset => asset.id === detailAssetId);
  const accept = { image: 'image/png,image/jpeg,image/webp', video: 'video/mp4,video/webm', audio: 'audio/mpeg,audio/wav,audio/ogg', pdf: 'application/pdf' };
  $('#replacement-file').accept = accept[asset.kind];
  $('#replacement-file').click();
});
$('#replacement-file').addEventListener('change', event => {
  const file = event.target.files[0];
  if (!file || !replacingAssetId) return;
  UploadQueue.add([file], { replace_id: replacingAssetId });
  $('#asset-details').close(); event.target.value = '';
});
$('#library-upload').addEventListener('click', () => { $('#library-files').click(); });
$('#library-files').addEventListener('change', event => {
  UploadQueue.add(Array.from(event.target.files), { folder_id: window.FolderUI?.current() || null });
  event.target.value = '';
});
$('#pick-library').addEventListener('click', () => {
  if (!activePage) return;
  const attached = new Set(activePage.assets.map(asset => asset.id));
  const available = libraryData.items.filter(asset => !asset.deleted_at && !attached.has(asset.id) && (activePage.content_type === 'page' || asset.kind === 'video'));
  const list = $('#asset-picker-list'); list.replaceChildren();
  for (const asset of available) {
    const label = node('label', '', 'picker-item');
    const check = document.createElement('input'); check.type = 'checkbox'; check.name = 'asset'; check.value = asset.id;
    label.append(check, node('span', `${asset.name} · ${fileKind(asset.kind)} · ${fileSize(asset.size)}`)); list.append(label);
  }
  if (!available.length) list.append(node('p', t('pickerEmpty'), 'library-note'));
  $('#attach-assets').disabled = !available.length;
  $('#picker-status').textContent = '';
  $('#asset-picker').showModal();
});
$('#asset-picker-form').addEventListener('submit', async event => {
  event.preventDefault();
  const ids = Array.from(new FormData(event.target).getAll('asset'));
  if (!ids.length) { $('#picker-status').textContent = t('chooseAtLeastOne'); return; }
  $('#attach-assets').disabled = true;
  try {
    await request(`/api/pages/${activePage.id}/attach`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ asset_ids: ids }) });
    $('#asset-picker').close(); await refresh(); editPage(pages.find(page => page.id === activePage.id)); message(t('attachedNotice'));
  } catch (error) { $('#picker-status').textContent = error.message; }
  finally { $('#attach-assets').disabled = false; }
});

function editPage(page) {
  activePage = page;
  if (page.content_type === 'page' && window.PageBuilderUI) {
    location.href=`/custom-page?edit=${encodeURIComponent(page.id)}&workspace=${encodeURIComponent(me.workspace.id)}`;
    return;
  }
  $('#editor').hidden = false;
  $('#create-form').hidden = false;
  $('#title').value = page.title;
  $('#description').value = page.description;
  $('#title-en').value = page.translations?.en?.title || '';
  $('#description-en').value = page.translations?.en?.description || '';
  $('#title-zh').value = page.translations?.['zh-CN']?.title || '';
  $('#description-zh').value = page.translations?.['zh-CN']?.description || '';
  $('#create-form button[type=submit]').textContent = t('saveChanges');
  $('#upload-step').hidden = false;
  renderEditorAssets(page);
  $('#editor').scrollIntoView({ behavior: 'smooth' });
}

function renderEditorAssets(page) {
  window.AlbumUI?.editor(page);
  window.ColumnUI?.editor(page);
  $('#publish').textContent = t(page.published ? 'publishChanges' : 'publishQr');
  $('#page-publish-hint').dataset.i18n = page.published ? 'pageChangesStayPrivate' : 'privateUntilPublish';
  $('#page-publish-hint').textContent = t($('#page-publish-hint').dataset.i18n);
  const waiting = page.assets.some(asset => asset.processing && asset.processing.state !== 'ready');
  $('#publish').disabled = !can('publish') || waiting || !page.assets.length || Boolean(window.PageEditorUI?.isBusy());
  $('#publish-not-ready').textContent = !can('publish') ? t('editorNotice') : waiting ? t('errorMediaNotReady') : '';
  const entries = page.assets.map((asset, index) => {
    const item = node('li', '', 'editor-file');
    item.dataset.assetId = asset.id;
    if (asset.entry_id) item.dataset.entryId = asset.entry_id;
    item.append(node('strong', asset.name), node('span', `${new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 1 }).format(asset.size / 1024)} KB`, 'library-note'));
    if (asset.processing) item.append(processingStatus(asset));
    const remove = action(t('remove'), async () => {
      try {
        await request(`/api/pages/${page.id}/assets/${asset.id}`, { method: 'DELETE' });
        await refresh(); activePage = pages.find(current => current.id === page.id); renderEditorAssets(activePage);
        message(t('removedNotice'));
      } catch (error) { message(error.message); }
    });
    remove.className = 'text-button'; if (page.content_type !== 'album') item.append(remove);
    window.PageEditorUI?.decorate(item, asset, page, index);
    window.AlbumUI?.decorate(item, asset, page, index);
    return item;
  });
  $('#uploaded-files').replaceChildren(...entries);
}

function processingStatus(asset) {
  const job = asset.processing;
  const block = node('div', '', `media-status media-${job.state}`);
  let label = t(`mediaState_${job.state}`);
  if (job.state === 'processing' && job.duration && job.progress > 10) label += ` · ${job.progress}%`;
  if (job.state === 'ready' && job.duration) {
    const seconds = Math.round(job.duration);
    label += ` · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (job.playback_width) label += ` · ${job.playback_width} × ${job.playback_height}`;
  }
  block.append(node('span', label));
  if (job.state === 'failed') block.append(node('span', t(`mediaError_${job.error_code}`), 'media-failure'));
  if (job.retryable && can('edit')) {
    const retry = action(t('retryProcessing'), async () => {
      retry.disabled = true;
      try {
        await request(`/api/assets/${asset.id}/process`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version_id: asset.current_version }) });
        await refresh();
        if (activePage) {
          activePage = pages.find(page => page.id === activePage.id);
          if (activePage && !$('#editor').hidden) renderEditorAssets(activePage);
        }
      } catch (error) { message(error.message); retry.disabled = false; }
    });
    retry.className = 'text-button'; block.append(retry);
  }
  return block;
}

async function mutate(page, actionName) {
  try {
    await request(`/api/pages/${page.id}/${actionName}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    message(t(actionName === 'publish' ? 'publishedNotice' : 'stateUpdated'));
    $('#editor').hidden = true;
    await refresh();
  } catch (error) { message(error.message); }
}

$('#new-page').addEventListener('click', () => {
  activePage = null;
  if (view === 'pages' && window.PageBuilderUI) {
    location.href=`/custom-page?workspace=${encodeURIComponent(me.workspace.id)}`;
    return;
  }
  $('#create-form').hidden = false;
  $('#upload-step').hidden = true;
  $('#editor').hidden = false;
  $('#create-form').reset();
  $('#create-form button[type=submit]').textContent = t('createDraft');
  $('#title').focus();
});
$('#close-editor').addEventListener('click', () => { $('#editor').hidden = true; });
$('#create-form').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const translations = {
      en: { title: $('#title-en').value, description: $('#description-en').value },
      'zh-CN': { title: $('#title-zh').value, description: $('#description-zh').value }
    };
    const page = await request(activePage ? `/api/pages/${activePage.id}` : '/api/pages', { method: activePage ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: $('#title').value, description: $('#description').value, translations, content_type: view === 'albums' ? 'album' : view === 'columns' ? 'column' : 'page' }) });
    editPage(page); await refresh(); message(t(page.published ? 'changesSaved' : 'draftSaved'));
  } catch (error) { message(error.message); }
});
$('#choose-page-files').addEventListener('click', () => $('#files').click());
$('#files').addEventListener('change', event => {
  if (!activePage) return;
  UploadQueue.add(Array.from(event.target.files), { page_id: activePage.id });
  $('#files').value = '';
});
$('#publish').addEventListener('click', () => { if (activePage) mutate(activePage, 'publish'); });
$('#logout').addEventListener('click', async () => {
  $('#logout').disabled = true;
  try {
    await request('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    location.href = '/';
  } catch (error) { message(error.message); $('#logout').disabled = false; }
});
async function start() {
  $('#console-load-error').hidden = true;
  $('#console-load-retry').disabled = true;
  try {
    me = await request('/api/me');
    if (view === 'assets' && new URLSearchParams(location.search).get('kind') === 'video') $('#asset-kind').value = 'video';
    await refresh();
    await UploadQueue.configure({ user: me, onComplete: async (asset, target) => {
      await refresh();
      if (activePage && target.page_id === activePage.id) { activePage = pages.find(page => page.id === activePage.id); renderEditorAssets(activePage); }
      if (target.replace_id) $('#library-status').textContent = t('replacementDone');
    } });
    document.querySelectorAll('.view').forEach(section => { section.hidden = section.id !== `view-${['albums', 'columns'].includes(view) ? 'pages' : view}`; });
    window.dispatchEvent(new Event('qrveo-ready'));
    if (view === 'pages' && new URLSearchParams(location.search).get('create') === '1' && can('edit')) $('#new-page').click();
    const editId = new URLSearchParams(location.search).get('edit');
    if (['pages', 'albums', 'columns'].includes(view) && editId && can('edit')) {
      const page = pages.find(page => page.id === editId && !page.archived_at && page.content_type === (view === 'albums' ? 'album' : view === 'columns' ? 'column' : 'page'));
      if (page) {
        editPage(page);
        if (new URLSearchParams(location.search).get('review') === '1' && can('manage_content')) $('#viewer-open-requests').click();
        if (new URLSearchParams(location.search).get('responses') === '1' && can('manage_content')) ColumnUI.responses(page);
      }
    }
  } catch (error) {
    if (error.status === 401) location.href = '/login' + (location.hash.startsWith('#invite=') ? location.hash : '');
    else {
      document.querySelectorAll('.view').forEach(section => { section.hidden = true; });
      $('#console-load-message').textContent = error.message || t('v3LoadFailed');
      $('#console-load-error').hidden = false;
    }
  } finally {
    $('#console-load-retry').disabled = false;
  }
}
start();
I18n.subscribe(() => {
  if(me)renderOtherViews();
  refresh().catch(error => message(error.message));
  if (activePage && !$('#editor').hidden) {
    $('#create-form button[type=submit]').textContent = t('saveChanges');
    $('#publish').textContent = t(activePage.published ? 'publishChanges' : 'publishQr');
    renderEditorAssets(activePage);
  }
});

async function pollProcessing() {
  try {
    if (me && !document.hidden && libraryData.items.some(asset => !asset.deleted_at && ['queued', 'processing'].includes(asset.processing?.state))) {
      await refresh();
      if (activePage) {
        activePage = pages.find(page => page.id === activePage.id);
        if (activePage && !$('#editor').hidden) renderEditorAssets(activePage);
      }
    }
  } catch (_) { /* Retain the current view and retry on the next poll. */ }
  finally { setTimeout(pollProcessing, 2000); }
}
setTimeout(pollProcessing, 2000);
