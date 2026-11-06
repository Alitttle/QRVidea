(() => {
  let busy = false, coverPage = null, coverAsset = null;
  let historyPage = null, revisions = [], nextBefore = null, expectedRevision = null, selectedRevision = null;
  const post = (page, actionName, body) => request(`/api/pages/${page.id}/${actionName}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  function status(id, text, error = false) {
    const element = $(id); element.textContent = text; element.classList.toggle('is-error', error);
  }
  function previewUrl(assetId, versionId) {
    return `/api/assets/${encodeURIComponent(assetId)}/preview?v=${encodeURIComponent(versionId)}&workspace=${encodeURIComponent(me.workspace.id)}`;
  }
  async function save(page, actionName, body, assetId) {
    if (busy) return;
    busy = true;
    $('#publish').disabled = true;
    document.querySelectorAll('.editor-file button, .editor-file select, .page-cover-option, #album-editor-tools button, #album-editor-tools select, #album-editor-tools input, #album-group-form button[type=submit], #album-copy-form input, #album-copy-form button[type=submit], #album-confirm-action').forEach(button => { button.disabled = true; });
    status('#page-edit-status', t('savingPageSettings'));
    document.querySelectorAll('#column-settings-form input, #column-settings-form textarea, #column-settings-form button').forEach(element => { element.disabled = true; });
    if ($('#album-copy-dialog').open) status('#album-copy-status', t('savingPageSettings'));
    try {
      await post(page, actionName, body);
      await refresh();
      if (activePage?.id === page.id) { activePage = pages.find(row => row.id === page.id); renderEditorAssets(activePage); }
      status('#page-edit-status', t('pageSettingsSaved'));
      if (actionName === 'cover') $('#page-cover-dialog').close();
      return true;
    } catch (error) {
      status('#page-edit-status', error.message, true);
      if ($('#page-cover-dialog').open) status('#page-cover-status', error.message, true);
      if ($('#album-group-dialog').open) status('#album-group-status', error.message, true);
      if ($('#album-confirm-dialog').open) status('#album-confirm-status', error.message, true);
      if ($('#album-copy-dialog').open) status('#album-copy-status', error.message, true);
      return false;
    } finally {
      busy = false;
      $('#album-group-form button[type=submit]').disabled = false;
      $('#album-confirm-action').disabled = false;
      $('#album-copy-form').querySelectorAll('input,button[type=submit]').forEach(element => { element.disabled = element.dataset.existing === 'true'; });
      if (activePage?.id === page.id) renderEditorAssets(activePage);
      if ($('#page-cover-dialog').open) renderCoverOptions();
      else if (assetId) [...document.querySelectorAll('.editor-file')].find(row => (row.dataset.entryId || row.dataset.assetId) === assetId)?.querySelector('.editor-file-actions button:not(:disabled)')?.focus({ preventScroll: true });
    }
  }
  function decorate(item, asset, page, index) {
    const actions = node('div', '', 'editor-file-actions');
    for (const [key, delta] of [['moveEarlier', -1], ['moveLater', 1]]) {
      const button = action(t(key), () => {
        const album = page.content_type === 'album';
        const ids = page.assets.map(row => album ? row.entry_id : row.id);
        [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
        save(page, 'order', { [album ? 'entry_ids' : 'asset_ids']: ids }, asset.entry_id || asset.id);
      });
      button.disabled = busy || !can('edit') || index + delta < 0 || index + delta >= page.assets.length || (page.content_type === 'album' && page.assets[index + delta]?.group_id !== asset.group_id);
      button.setAttribute('aria-label', t(key + 'File', { name: asset.name }));
      actions.append(button);
    }
    if (asset.kind === 'video') {
      const options=action(t('videoOptions'),()=>window.VideoOptions.open({pageId:page.id,assetId:asset.id,workspaceId:me.workspace.id,onSaved:async()=>{await refresh();if(activePage?.id===page.id){activePage=pages.find(row=>row.id===page.id);renderEditorAssets(activePage);}}}).catch(error=>status('#page-edit-status',error.message,true)));
      options.disabled=busy || !can('edit');actions.append(options);
      if (asset.cover_asset_id) {
        const image = document.createElement('img'); image.className = 'editor-cover'; image.alt = t('customCover');
        image.src = previewUrl(asset.cover_asset_id, asset.cover_version_id); actions.append(image);
      }
      const choose = action(t(asset.cover_asset_id ? 'changeVideoCover' : 'chooseVideoCover'), () => {
        coverPage = page; coverAsset = asset;
        status('#page-cover-status', ''); renderCoverOptions(); $('#page-cover-dialog').showModal();
      });
      choose.disabled = busy || !can('edit'); actions.append(choose);
    }
    item.append(actions);
  }
  function renderCoverOptions() {
    const list = $('#page-cover-options'); list.replaceChildren();
    if (!coverAsset) return;
    const automatic = action(t('automaticCover'), () => save(coverPage, 'cover', { asset_id: coverAsset.id, cover_asset_id: null }, coverAsset.entry_id || coverAsset.id));
    automatic.className = 'page-cover-option'; automatic.disabled = busy;
    automatic.setAttribute('aria-pressed', String(!coverAsset.cover_asset_id)); list.append(automatic);
    const images = libraryData.items.filter(asset => asset.kind === 'image' && !asset.deleted_at);
    for (const image of images) {
      const button = action('', () => save(coverPage, 'cover', { asset_id: coverAsset.id, cover_asset_id: image.id }, coverAsset.entry_id || coverAsset.id));
      button.className = 'page-cover-option'; button.disabled = busy;
      button.setAttribute('aria-pressed', String(coverAsset.cover_asset_id === image.id && coverAsset.cover_version_id === image.current_version));
      const preview = document.createElement('img'); preview.src = image.original_url; preview.alt = ''; preview.loading = 'lazy';
      button.append(preview, node('span', image.name)); list.append(button);
    }
    if (!images.length) list.append(node('p', t('noCoverImages'), 'library-note'));
  }
  function renderHistory() {
    $('#page-history-name').textContent = historyPage?.title || '';
    const list = $('#page-history-list'); list.replaceChildren();
    for (const revision of revisions) {
      const block = node('div', '', 'page-history-row'); block.dataset.revisionId = revision.id;
      const details = document.createElement('details'); const summary = node('summary', t('revisionNumber', { number: revision.sequence }));
      if (revision.current) summary.append(node('span', t('currentPublishedVersion'), 'badge live'));
      const date = new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(revision.created_at.replace(' ', 'T') + 'Z'));
      summary.append(node('span', `${date} · ${t('revisionAction_' + revision.action)}`, 'page-history-meta'));
      details.append(summary, node('p', revision.snapshot.title));
      if (revision.snapshot.description) details.append(node('p', revision.snapshot.description));
      const intro = revision.snapshot.album_settings?.intro;
      if (intro) details.append(node('p', t('albumIntro') + ': ' + intro.name));
      const files = node('ol', '');
      for (const file of revision.snapshot.assets) {
        const group = revision.snapshot.content_type === 'album' ? ' · ' + (revision.snapshot.groups.find(group => group.id === file.group_id)?.title || t('albumUngrouped')) : '';
        files.append(node('li', file.name + group + (file.cover ? ` · ${t('customCover')}` : '')));
      }
      details.append(files); block.append(details);
      if (revision.snapshot.builder) {
        const outline = node('ol', '');
        for (const component of revision.snapshot.builder.blocks) {
          const name = revision.snapshot.assets.find(file => file.id === component.asset_id)?.name;
          outline.append(node('li', t('builder_kind_' + component.type) + (component.text || name ? ' · ' + (component.text || name) : '')));
        }
        details.append(outline);
      }
      if (!revision.available) block.append(node('p', t('errorRevisionFiles'), 'library-note'));
      if (can('publish') && !revision.current) {
        const restore = action(t('restorePublishedVersion'), () => {
          selectedRevision = revision;
          $('#page-rollback-description').textContent = t('rollbackDescription', { number: revision.sequence, title: revision.snapshot.title });
          status('#page-rollback-status', ''); $('#page-rollback-dialog').showModal();
        });
        restore.disabled = !revision.available; restore.className = 'text-button'; block.append(restore);
      }
      list.append(block);
    }
    if (!revisions.length) list.append(node('p', t('noPublicationHistory')));
    $('#page-history-more').hidden = !nextBefore;
  }
  async function loadHistory(append = false) {
    $('#page-history-more').disabled = true;
    status('#page-history-status', t('loadingHistory'));
    try {
      const data = await request(`/api/pages/${historyPage.id}/history${append ? '?before=' + nextBefore : ''}`);
      revisions = append ? [...revisions, ...data.items] : data.items;
      revisions.forEach(revision => { revision.current = revision.id === data.current_revision_id; });
      expectedRevision = data.current_revision_id; nextBefore = data.next_before;
      renderHistory(); status('#page-history-status', '');
    } catch (error) { status('#page-history-status', error.message, true); }
    finally { $('#page-history-more').disabled = false; }
  }
  async function history(page) {
    historyPage = page; revisions = []; nextBefore = null; renderHistory();
    $('#page-history-dialog').showModal(); await loadHistory();
  }
  $('#page-history-more').addEventListener('click', () => loadHistory(true));
  $('#page-rollback-confirm').addEventListener('click', async () => {
    if (!selectedRevision || !historyPage) return;
    const button = $('#page-rollback-confirm'); button.disabled = true;
    status('#page-rollback-status', t('restoringVersion'));
    try {
      await post(historyPage, 'rollback', { revision_id: selectedRevision.id, expected_revision: expectedRevision });
      await refresh();
      if (activePage?.id === historyPage.id) { activePage = pages.find(row => row.id === historyPage.id); renderEditorAssets(activePage); }
      $('#page-rollback-dialog').close(); message(t('versionRestored')); await loadHistory();
    } catch (error) { status('#page-rollback-status', error.message, true); }
    finally { button.disabled = false; }
  });
  I18n.subscribe(() => { if ($('#page-history-dialog').open) renderHistory(); if ($('#page-cover-dialog').open) renderCoverOptions(); });
  window.PageEditorUI = { decorate, history, save, isBusy: () => busy };
})();
