(() => {
  let groupPage = null, groupId = null, pendingConfirmation = null, copyPage = null, copyAsset = null;
  let settingsPageId = null, settingsDirty = false;
  const disabled = page => !can('edit') || Boolean(page.archived_at) || PageEditorUI.isBusy();
  const button = (label, callback, off = false) => {
    const element = action(label, callback); element.className = 'text-button'; element.disabled = off; return element;
  };
  function render() {
    if (view !== 'albums') return;
    const labels = [
      ['#view-pages .page-head h1', 'albums'], ['#view-pages .page-head p:last-child', 'albumsIntro'],
      ['#view-pages .page-head .eyebrow', 'albumKicker'], ['#new-page span:first-child', 'newAlbum'],
      ['#view-pages .pages-section h2', 'albums'], ['#editor > .section-heading h2', 'prepareAlbum'],
      ['#create-form > label[for=title]', 'albumTitle'], ['#upload-step > .section-heading h2', 'albumAddVideos'],
      ['#choose-page-files strong', 'albumChooseVideos']
    ];
    for (const [selector, key] of labels) { const element = $(selector); element.dataset.i18n = key; element.textContent = t(key); }
    $('#album-tools').hidden = false;
    $('#album-guest').hidden = me?.kind !== 'guest';
    $('#albums-active').setAttribute('aria-pressed', String(!showArchivedAlbums));
    $('#albums-archived').setAttribute('aria-pressed', String(showArchivedAlbums));
  }
  function openGroup(page, group = null) {
    groupPage = page; groupId = group?.id || null;
    $('#album-group-title').value = group?.title || '';
    $('#album-group-status').textContent = '';
    $('#album-group-dialog').showModal(); $('#album-group-title').focus();
  }
  function confirm(description, callback) {
    pendingConfirmation = callback;
    $('#album-confirm-description').textContent = description;
    $('#album-confirm-status').textContent = '';
    $('#album-confirm-dialog').showModal();
  }
  function editor(page) {
    const isAlbum = page.content_type === 'album';
    $('#album-editor-tools').hidden = !isAlbum;
    $('#files').accept = isAlbum ? 'video/mp4,video/webm' : 'video/mp4,video/webm,image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,application/pdf';
    if (!isAlbum) return;
    $('#file-hint').dataset.i18n = 'albumVideoHint'; $('#file-hint').textContent = t('albumVideoHint');
    const list = $('#album-group-list'); list.replaceChildren();
    if (!page.groups.length) list.append(node('p', t('albumNoGroups'), 'library-note'));
    page.groups.forEach((group, index) => {
      const row = node('div', '', 'album-group-row'); row.dataset.groupId = group.id;
      const count = page.assets.filter(asset => asset.group_id === group.id).length;
      const info = node('div', ''); info.append(node('strong', group.title), node('span', t(count === 1 ? 'albumOneVideo' : 'albumVideoCount', { count })));
      const controls = node('div', '', 'album-group-actions');
      controls.append(button(t('edit'), () => openGroup(page, group), disabled(page)));
      for (const [key, delta] of [['moveEarlier', -1], ['moveLater', 1]]) {
        const move = button(t(key), async () => {
          const ids = page.groups.map(group => group.id);
          [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
          await PageEditorUI.save(page, 'group-order', { group_ids: ids });
        }, disabled(page) || index + delta < 0 || index + delta >= page.groups.length);
        move.setAttribute('aria-label', t('albumMoveGroup', { action: t(key), name: group.title })); controls.append(move);
      }
      controls.append(button(t('deleteAlbumGroup'), () => confirm(t('deleteAlbumGroupHint', { name: group.title }), async () => PageEditorUI.save(page, 'remove-group', { group_id: group.id })), disabled(page)));
      row.append(info, controls); list.append(row);
    });
    $('#new-album-group').disabled = disabled(page);
    if (settingsPageId !== page.id || !settingsDirty) {
      const display = page.album_settings;
      if (settingsPageId !== page.id) { $('#album-appearance-status').textContent = ''; delete $('#album-appearance-status').dataset.i18n; }
      settingsPageId = page.id; settingsDirty = false;
      $('#album-theme').value = display.theme;
      $('#album-alignment').value = display.alignment;
      $('#album-show-title').checked = display.show_title;
      $('#album-custom-color').checked = Boolean(display.accent_color);
      $('#album-accent').value = display.accent_color || '#064e3b';
      $('#album-accent-picker').value = $('#album-accent').value;
      $('#album-intro-button').value = display.intro_button || '';
      const select = $('#album-intro'); select.replaceChildren(new Option(t('albumNoIntro'), ''));
      const files = libraryData.items.filter(file => !file.deleted_at && ['image', 'video'].includes(file.kind));
      for (const file of files) select.add(new Option(`${fileKind(file.kind)} · ${file.name}`, JSON.stringify({ id: file.id, version_id: file.current_version })));
      if (display.intro) {
        const value = JSON.stringify({ id: display.intro.id, version_id: display.intro.version_id });
        if (![...select.options].some(option => option.value === value)) select.add(new Option(display.intro.name + ' · ' + t('albumSavedVersion'), value));
        select.value = value;
      }
    }
    previewAppearance(page);
    $('#album-settings-form').querySelectorAll('button,input,select').forEach(element => { element.disabled = disabled(page); });
    for (const id of ['#album-accent', '#album-accent-picker']) $(id).disabled = disabled(page) || !$('#album-custom-color').checked;
  }
  function appearance() {
    return { theme: $('#album-theme').value, alignment: $('#album-alignment').value, show_title: $('#album-show-title').checked,
      accent_color: $('#album-custom-color').checked ? $('#album-accent').value : null,
      intro: $('#album-intro').value ? JSON.parse($('#album-intro').value) : null,
      intro_button: $('#album-intro-button').value };
  }
  function previewAppearance(page) {
    const display = appearance(), preview = $('#album-appearance-preview');
    $('#album-color-fields').hidden = !$('#album-custom-color').checked;
    for (const id of ['#album-accent', '#album-accent-picker']) $(id).disabled = disabled(page) || !$('#album-custom-color').checked;
    const file = display.intro ? libraryData.items.find(file => file.id === display.intro.id) : null;
    const key = JSON.stringify([page.id, display, $('#title').value, I18n.locale, file?.processing?.state]);
    if (preview.dataset.state === key) return;
    preview.dataset.state = key;
    preview.className = `album-appearance-preview album-${display.theme} album-preview-${display.alignment}`;
    preview.replaceChildren(); preview.removeAttribute('style');
    if (display.accent_color && /^#[0-9a-fA-F]{6}$/.test(display.accent_color)) {
      const rgb = [1, 3, 5].map(i => parseInt(display.accent_color.slice(i, i + 2), 16) / 255);
      const light = rgb.reduce((sum, c, i) => sum + (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][i], 0);
      preview.style.setProperty('--album-accent', display.accent_color);
      preview.style.setProperty('--album-accent-ink', (light + .05) / .05 >= 1.05 / (light + .05) ? '#000000' : '#ffffff');
    }
    if (display.show_title) preview.append(node('strong', $('#title').value || page.title, 'album-preview-title'));
    if (display.intro) {
      const kind = file?.kind || page.album_settings.intro?.kind;
      const src = `/api/assets/${encodeURIComponent(display.intro.id)}/preview?v=${encodeURIComponent(display.intro.version_id)}&workspace=${encodeURIComponent(me.workspace.id)}`;
      if (kind === 'video' && file?.current_version === display.intro.version_id && file.processing?.state !== 'ready') preview.append(node('p', t('albumIntroProcessing'), 'library-note'));
      else {
        const media = document.createElement(kind === 'video' ? 'video' : 'img');
        media.src = src + (kind === 'video' ? '&variant=playback' : '');
        if (kind === 'video') { media.controls = true; media.playsInline = true; media.preload = 'none'; media.poster = src + '&variant=poster'; }
        else media.alt = file?.name || page.album_settings.intro?.name || '';
        preview.append(media);
      }
      preview.append(node('span', display.intro_button.trim() || t('albumStartWatching'), 'album-start'));
    } else preview.append(node('p', t('albumNoIntroPreview'), 'library-note'));
  }
  function decorate(item, asset, page, index) {
    if (page.content_type !== 'album') return;
    const title = page.groups.find(group => group.id === asset.group_id)?.title || t('albumUngrouped');
    if (index === 0 || page.assets[index - 1].group_id !== asset.group_id) item.prepend(node('h3', title, 'album-file-group'));
    const label = node('label', '', 'album-video-group'); label.append(node('span', t('albumVideoGroup')));
    const select = document.createElement('select'); select.setAttribute('aria-label', t('albumVideoGroupFor', { name: asset.name }));
    select.replaceChildren(new Option(t('albumUngrouped'), ''), ...page.groups.map(group => new Option(group.title, group.id)));
    for (const option of select.options) option.disabled = page.assets.some(row => row.id === asset.id && row.entry_id !== asset.entry_id && (row.group_id || '') === option.value);
    select.value = asset.group_id || ''; select.disabled = disabled(page);
    select.addEventListener('change', async () => {
      await PageEditorUI.save(page, 'move-video', { entry_id: asset.entry_id, group_id: select.value || null }, asset.entry_id);
    });
    label.append(select); item.append(label);
    const controls = node('div', '', 'album-group-actions');
    controls.append(button(t('albumAddToGroups'), () => openCopy(page, asset), disabled(page) || page.assets.filter(row => row.id === asset.id).length === page.groups.length + 1));
    controls.append(button(t('albumRemoveEntry'), () => confirm(t('albumRemoveEntryHint', { name: asset.name, group: title }),
      () => PageEditorUI.save(page, 'remove-entry', { entry_id: asset.entry_id })), disabled(page)));
    item.append(controls);
  }
  function openCopy(page, asset) {
    copyPage = page; copyAsset = asset;
    $('#album-copy-status').textContent = '';
    renderCopy();
    $('#album-copy-dialog').showModal();
  }
  function renderCopy(selected = []) {
    const page = copyPage, asset = copyAsset;
    $('#album-copy-name').textContent = asset.name;
    const list = $('#album-copy-options'); list.replaceChildren(node('legend', t('albumGroups')));
    for (const group of [{ id: null, title: t('albumUngrouped') }, ...page.groups]) {
      const label = node('label', '', 'album-copy-option'), input = document.createElement('input');
      const existing = page.assets.some(row => row.id === asset.id && row.group_id === group.id);
      input.type = 'checkbox'; input.value = group.id || ''; input.checked = existing || selected.includes(input.value); input.disabled = existing;
      input.dataset.existing = String(existing);
      label.append(input, node('span', group.title), ...(existing ? [node('span', t('albumAlreadyAdded'), 'library-note')] : [])); list.append(label);
    }
    $('#album-copy-submit').disabled = !selected.length;
  }
  $('#album-copy-options').addEventListener('change', () => { $('#album-copy-submit').disabled = !$('#album-copy-options input:not(:disabled):checked'); });
  $('#album-copy-form').addEventListener('submit', async event => {
    event.preventDefault();
    const ids = [...document.querySelectorAll('#album-copy-options input:checked')].filter(input => input.dataset.existing !== 'true').map(input => input.value || null);
    if (!ids.length) return;
    if (await PageEditorUI.save(copyPage, 'add-to-groups', { asset_id: copyAsset.id, group_ids: ids }, copyAsset.entry_id)) $('#album-copy-dialog').close();
  });
  function confirmArchive(page, restore = false) {
    confirm(t(restore ? 'restoreAlbumHint' : 'archiveAlbumHint', { name: page.title }), async () => {
      const saved = await PageEditorUI.save(page, restore ? 'restore-album' : 'archive', {});
      if (saved) { $('#editor').hidden = true; message(t(restore ? 'albumRestored' : 'albumArchivedNotice')); }
      return saved;
    });
  }
  $('#new-album-group').addEventListener('click', () => { if (activePage) openGroup(activePage); });
  $('#album-group-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (await PageEditorUI.save(groupPage, 'groups', { group_id: groupId, title: $('#album-group-title').value })) $('#album-group-dialog').close();
  });
  $('#album-confirm-action').addEventListener('click', async () => { if (pendingConfirmation && await pendingConfirmation()) $('#album-confirm-dialog').close(); });
  $('#album-settings-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!activePage) return;
    $('#album-appearance-status').textContent = t('savingPageSettings');
    $('#album-appearance-status').dataset.i18n = 'savingPageSettings';
    const saved = await PageEditorUI.save(activePage, 'album-settings', appearance());
    if (saved) { settingsDirty = false; editor(activePage); }
    $('#album-appearance-status').textContent = saved ? t('pageSettingsSaved') : $('#page-edit-status').textContent;
    if (saved) $('#album-appearance-status').dataset.i18n = 'pageSettingsSaved';
    else delete $('#album-appearance-status').dataset.i18n;
    $('#album-appearance-status').classList.toggle('is-error', !saved);
  });
  $('#album-settings-form').addEventListener('input', event => {
    settingsDirty = true;
    if (event.target.id === 'album-accent-picker') $('#album-accent').value = event.target.value;
    if (event.target.id === 'album-accent' && /^#[0-9a-fA-F]{6}$/.test(event.target.value)) $('#album-accent-picker').value = event.target.value;
    if (activePage) previewAppearance(activePage);
    $('#album-appearance-status').textContent = t('albumAppearanceUnsaved');
    $('#album-appearance-status').dataset.i18n = 'albumAppearanceUnsaved';
    $('#album-appearance-status').classList.remove('is-error');
  });
  for (const [id, archived] of [['#albums-active', false], ['#albums-archived', true]]) $(id).addEventListener('click', () => {
    showArchivedAlbums = archived; $('#editor').hidden = true; refresh().catch(error => message(error.message));
  });
  let searchTimer;
  $('#album-search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => refresh().catch(error => message(error.message)), 200); });
  window.addEventListener('qrveo-ready', render);
  I18n.subscribe(() => {
    render(); if (activePage && !$('#editor').hidden) editor(activePage);
    if ($('#album-copy-dialog').open) renderCopy([...document.querySelectorAll('#album-copy-options input:checked')].filter(input => input.dataset.existing !== 'true').map(input => input.value));
  });
  window.AlbumUI = { render, editor, decorate, confirmArchive };
})();
