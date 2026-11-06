(() => {
  const selection = new Set();
  let visible = [], editing = null, pendingBatch = null;
  const folders = () => libraryData.folders || [];
  const current = () => folders().some(folder => folder.id === $('#folder-filter').value) ? $('#folder-filter').value : null;
  const post = (path, body, method = 'POST') => request(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const path = id => folders().find(folder => folder.id === id)?.path || t('unfiled');
  const notice = (selector, text, error = false) => { $(selector).textContent = text; $(selector).classList.toggle('is-error', error); };

  function options(select, firstKey, value = '', excluded = new Set()) {
    select.replaceChildren(new Option(t(firstKey), ''), ...folders().filter(folder => !excluded.has(folder.id)).map(folder => new Option(folder.path, folder.id)));
    select.value = value || '';
  }
  function descendants(id) {
    const result = new Set([id]);
    for (let depth = 0; depth < 8; depth++) folders().forEach(folder => { if (result.has(folder.parent_id)) result.add(folder.id); });
    return result;
  }
  function clear() { selection.clear(); }
  function choose(id) {
    clear(); $('#folder-filter').value = id || ''; $('#folder-descendants').checked = false;
    renderLibrary();
  }
  function render() {
    const selected = $('#folder-filter').value;
    options($('#folder-filter'), 'allFolders', selected);
    $('#folder-filter').add(new Option(t('unfiled'), 'unfiled'), 1);
    $('#folder-filter').value = selected === 'unfiled' || folders().some(folder => folder.id === selected) ? selected : '';
    $('#new-folder').hidden = !can('edit');
    $('#edit-folder').hidden = !can('edit');
    $('#edit-folder').disabled = !current();
    $('#folder-descendants-label').hidden = !current();
    const breadcrumb = $('#folder-breadcrumb');
    breadcrumb.hidden = !current(); breadcrumb.replaceChildren();
    if (current()) {
      const chain = [], lookup = new Map(folders().map(folder => [folder.id, folder]));
      let folder = lookup.get(current());
      while (folder) { chain.unshift(folder); folder = lookup.get(folder.parent_id); }
      const root = action(t('allFolders'), () => choose('')); root.className = 'text-button'; breadcrumb.append(root);
      chain.forEach(folder => {
        breadcrumb.append(node('span', '/', 'folder-separator'));
        const button = action(folder.name, () => choose(folder.id)); button.className = 'text-button';
        if (folder.id === current()) button.setAttribute('aria-current', 'page');
        breadcrumb.append(button);
      });
    }
    const children = $('#folder-children'); children.replaceChildren();
    const childFolders = $('#folder-filter').value === 'unfiled' ? [] : folders().filter(folder => folder.parent_id === current());
    childFolders.slice(0, 6).forEach(folder => {
      const button = action(folder.name, () => choose(folder.id)); button.className = 'text-button folder-child';
      button.setAttribute('aria-label', t('openFolder', { name: folder.name })); children.append(button);
    });
    if (childFolders.length > 6) children.append(node('p', t('moreFoldersHint', { count: childFolders.length - 6 }), 'library-note'));
    $('#bulk-toolbar').hidden = !can('edit') || showingTrash && !can('manage_content');
  }
  function matches(asset) {
    const folder = $('#folder-filter').value;
    if (!folder) return true;
    if (folder === 'unfiled') return !asset.folder_id;
    return $('#folder-descendants').checked ? descendants(folder).has(asset.folder_id) : asset.folder_id === folder;
  }
  function renderSelection() {
    const chosen = visible.filter(asset => selection.has(asset.id));
    $('#selection-count').textContent = chosen.length ? t('selectedFiles', { count: chosen.length }) : t('batchHint');
    $('#select-visible').checked = Boolean(visible.length) && chosen.length === visible.length;
    $('#select-visible').indeterminate = chosen.length > 0 && chosen.length < visible.length;
    $('#select-visible').disabled = !visible.length;
    $('#clear-selection').hidden = !chosen.length; $('#bulk-actions').hidden = !chosen.length;
    const select = $('#batch-action'), previous = select.value;
    const operations = showingTrash ? ['restore'] : ['move', 'tag_add', 'tag_remove', ...(can('manage_content') ? ['trash'] : [])];
    select.replaceChildren(...operations.filter(op => op !== 'restore' || can('manage_content')).map(op => new Option(t('batch_' + op), op)));
    select.value = operations.includes(previous) ? previous : operations[0];
    const protectedCount = chosen.filter(asset => asset.references.length).length;
    $('#selection-protected').hidden = !protectedCount || showingTrash;
    $('#selection-protected').textContent = t('selectionProtected', { count: protectedCount });
    $('#open-batch').disabled = !select.value || select.value === 'trash' && protectedCount > 0;
    document.querySelectorAll('[data-asset-checkbox]').forEach(input => {
      input.checked = selection.has(input.dataset.assetCheckbox);
      input.closest('.asset-row')?.classList.toggle('is-selected', input.checked);
    });
  }
  function checkbox(asset) {
    if (!can('edit') || showingTrash && !can('manage_content')) return null;
    const label = node('label', '', 'asset-select');
    const input = document.createElement('input'); input.type = 'checkbox';
    input.dataset.assetCheckbox = asset.id; input.checked = selection.has(asset.id);
    input.setAttribute('aria-label', t('selectFile', { name: asset.name }));
    input.addEventListener('change', () => {
      if (input.checked && selection.size >= 100) {
        input.checked = false; notice('#library-status', t('errorBatchSelection'), true); return;
      }
      if (input.checked) selection.add(asset.id); else selection.delete(asset.id);
      renderSelection();
    });
    label.append(input); return label;
  }
  function openFolder(id = null) {
    editing = id;
    const folder = folders().find(folder => folder.id === id);
    $('#folder-dialog-title').textContent = t(id ? 'editFolder' : 'newFolder');
    $('#folder-name').value = folder?.name || '';
    options($('#folder-parent'), 'folderRoot', folder ? folder.parent_id : current(), id ? descendants(id) : new Set());
    $('#delete-folder').hidden = !id || !can('manage_content');
    const hasChildren = folders().some(folder => folder.parent_id === id);
    $('#delete-folder').disabled = Boolean(id && hasChildren);
    notice('#folder-dialog-status', id && hasChildren ? t('errorFolderChildren') : '');
    $('#folder-dialog').showModal();
  }
  $('#folder-filter').addEventListener('change', () => { clear(); $('#folder-descendants').checked = false; renderLibrary(); });
  $('#folder-descendants').addEventListener('change', () => { clear(); renderLibrary(); });
  $('#new-folder').addEventListener('click', () => openFolder());
  $('#edit-folder').addEventListener('click', () => openFolder(current()));
  $('#folder-form').addEventListener('submit', async event => {
    event.preventDefault(); const button = event.target.querySelector('[type=submit]'); button.disabled = true;
    notice('#folder-dialog-status', t('savingSecurity'));
    try {
      const result = await post(editing ? '/api/folders/' + editing : '/api/folders', { name: $('#folder-name').value, parent_id: $('#folder-parent').value || null }, editing ? 'PUT' : 'POST');
      await refresh(); choose(result.id); $('#folder-dialog').close();
      notice('#library-status', t('folderSaved'));
    } catch (error) { notice('#folder-dialog-status', error.message, true); }
    finally { button.disabled = false; }
  });
  $('#delete-folder').addEventListener('click', () => {
    $('#folder-delete-text').textContent = t('deleteFolderHint', { name: path(editing) });
    notice('#folder-delete-status', ''); $('#folder-dialog').close(); $('#folder-delete-confirm').showModal();
  });
  $('#folder-delete-action').addEventListener('click', async event => {
    event.target.disabled = true;
    try {
      await request('/api/folders/' + editing, { method: 'DELETE' });
      await refresh(); choose('unfiled'); $('#folder-delete-confirm').close(); notice('#library-status', t('folderDeleted'));
    } catch (error) { notice('#folder-delete-status', error.message, true); }
    finally { event.target.disabled = false; }
  });
  $('#select-visible').addEventListener('change', event => {
    clear(); if (event.target.checked) visible.slice(0, 100).forEach(asset => selection.add(asset.id));
    if (event.target.checked && visible.length > 100) notice('#library-status', t('batchFirstHundred'));
    renderSelection();
  });
  $('#clear-selection').addEventListener('click', () => { clear(); renderSelection(); });
  $('#batch-action').addEventListener('change', renderSelection);
  $('#open-batch').addEventListener('click', () => {
    const selected = visible.filter(asset => selection.has(asset.id));
    pendingBatch = { operation: $('#batch-action').value, asset_ids: selected.map(asset => asset.id) };
    if (!selected.length) return;
    $('#batch-dialog-title').textContent = t('batch_' + pendingBatch.operation);
    $('#batch-description').textContent = t(pendingBatch.operation === 'trash' ? 'batchTrashHint' : 'batchConfirmHint', { count: selected.length });
    $('#batch-names').replaceChildren(...selected.slice(0, 5).map(asset => node('li', asset.name)));
    if (selected.length > 5) $('#batch-names').append(node('li', t('batchMoreFiles', { count: selected.length - 5 })));
    $('#batch-folder-fields').hidden = pendingBatch.operation !== 'move';
    $('#batch-tags-fields').hidden = !pendingBatch.operation.startsWith('tag_');
    $('#batch-tags').required = pendingBatch.operation.startsWith('tag_'); $('#batch-tags').value = '';
    options($('#batch-folder'), 'unfiled', current());
    $('#batch-form [type=submit]').classList.toggle('danger', pendingBatch.operation === 'trash');
    notice('#batch-status', ''); $('#batch-dialog').showModal();
  });
  $('#batch-form').addEventListener('submit', async event => {
    event.preventDefault(); const button = event.target.querySelector('[type=submit]'); button.disabled = true;
    notice('#batch-status', t('savingSecurity'));
    const body = { ...pendingBatch };
    if (body.operation === 'move') body.folder_id = $('#batch-folder').value || null;
    if (body.operation.startsWith('tag_')) body.tags = $('#batch-tags').value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean);
    try {
      const result = await post('/api/assets/batch', body);
      clear(); await refresh(); $('#batch-dialog').close(); notice('#library-status', t('batchDone', { count: result.count }));
    } catch (error) { notice('#batch-status', error.message, true); }
    finally { button.disabled = false; }
  });
  window.FolderUI = {
    render, matches, checkbox, clear, current, path, selected: id => selection.has(id),
    visible(items) { visible = items; const ids = new Set(items.map(asset => asset.id)); selection.forEach(id => { if (!ids.has(id)) selection.delete(id); }); renderSelection(); },
    reset() { clear(); $('#folder-filter').value = ''; $('#folder-descendants').checked = false; },
    assetOptions(value) { options($('#asset-folder'), 'unfiled', value); }
  };
  window.addEventListener('qrveo-ready', renderLibrary);
})();
