(() => {
  const fieldKeys = ['name', 'email', 'phone', 'company', 'message'];
  let settingsPage = null, dirty = false, selectedFields = [];
  function render() {
    if (view !== 'columns') return;
    for (const [selector, key] of [
      ['#view-pages .page-head h1', 'columns'], ['#view-pages .page-head .eyebrow', 'columnKicker'],
      ['#view-pages .page-head p:last-child', 'columnsIntro'], ['#new-page span:first-child', 'newColumn'],
      ['#view-pages .pages-section h2', 'columns'], ['#editor > .section-heading h2', 'prepareColumn'],
      ['#create-form > label[for=title]', 'columnTitle'], ['#upload-step > .section-heading h2', 'albumAddVideos'],
      ['#choose-page-files strong', 'albumChooseVideos']
    ]) { const element = $(selector); element.dataset.i18n = key; element.textContent = t(key); }
    $('#new-page').disabled = me?.kind === 'guest';
    if (me?.kind === 'guest') $('#view-pages .page-head p:last-child').textContent = t('errorColumnRegister');
  }
  function editor(page) {
    const isColumn = page.content_type === 'column';
    $('#column-editor-tools').hidden = !isColumn;
    $('#column-learning-tools').hidden = !isColumn;
    if (!isColumn) return;
    $('#files').accept = 'video/mp4,video/webm';
    $('#file-hint').dataset.i18n = 'albumVideoHint'; $('#file-hint').textContent = t('albumVideoHint');
    if (settingsPage !== page.id || !dirty) {
      if (settingsPage !== page.id) { $('#column-settings-status').textContent = ''; delete $('#column-settings-status').dataset.i18n; }
      settingsPage = page.id; dirty = false;
      const form = page.column_settings;
      $('#column-form-enabled').checked = form.enabled;
      $('#column-form-title').value = form.title; $('#column-form-notice').value = form.notice;
      selectedFields = form.fields.map(field => ({ ...field }));
    }
    renderFields();
    $('#column-settings-form').hidden = Boolean(page.column_settings.template_id);
    window.ColumnExtras?.editor(page);
    const off = !can('edit') || PageEditorUI.isBusy();
    $('#column-settings-form').querySelectorAll('input,textarea,button').forEach(element => { element.disabled = off; });
    fieldKeys.forEach(key => { $(`#column-required-${key}`).disabled = off || !$(`#column-field-${key}`).checked; });
    $('#column-form-options').hidden = !$('#column-form-enabled').checked;
    $('#column-form-notice').required = $('#column-form-enabled').checked;
    window.ViewerAdmin?.editor(page);
  }
  function renderFields() {
    const list = $('#column-form-fields'); list.replaceChildren(node('legend', t('columnFields')));
    for (const key of fieldKeys) {
      const row = node('div', '', 'column-field-option');
      const field = selectedFields.find(field => field.key === key);
      for (const required of [false, true]) {
        const label = node('label', '', 'column-check'), input = document.createElement('input');
        input.type = 'checkbox'; input.id = `column-${required ? 'required' : 'field'}-${key}`;
        input.checked = required ? Boolean(field?.required) : Boolean(field);
        input.setAttribute('aria-label', t(required ? 'columnRequiredFor' : 'columnField_' + key, { name: t('columnField_' + key) }));
        label.append(input, node('span', t(required ? 'columnRequired' : 'columnField_' + key))); row.append(label);
      }
      list.append(row);
    }
  }
  $('#column-settings-form').addEventListener('input', () => {
    dirty = true;
    selectedFields = fieldKeys.filter(key => $(`#column-field-${key}`).checked).map(key => ({ key, required: $(`#column-required-${key}`).checked }));
    fieldKeys.forEach(key => { $(`#column-required-${key}`).disabled = !$(`#column-field-${key}`).checked; });
    $('#column-form-options').hidden = !$('#column-form-enabled').checked;
    $('#column-form-notice').required = $('#column-form-enabled').checked;
    $('#column-settings-status').textContent = t('columnUnsaved'); $('#column-settings-status').dataset.i18n = 'columnUnsaved';
    $('#column-settings-status').classList.remove('is-error');
  });
  $('#column-settings-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!activePage) return;
    const body = { enabled: $('#column-form-enabled').checked, title: $('#column-form-title').value,
      notice: $('#column-form-notice').value, fields: selectedFields };
    $('#column-settings-status').textContent = t('savingPageSettings'); delete $('#column-settings-status').dataset.i18n;
    const saved = await PageEditorUI.save(activePage, 'column-settings', body);
    if (saved) { dirty = false; editor(activePage); }
    $('#column-settings-status').textContent = saved ? t('pageSettingsSaved') : $('#page-edit-status').textContent;
    $('#column-settings-status').classList.toggle('is-error', !saved);
    if (saved) $('#column-settings-status').dataset.i18n = 'pageSettingsSaved';
  });
  function responses(page) {
    window.ResponseManager.open({id: page.id, title: page.title, workspaceId: me.workspace.id, getLocale: () => I18n.locale});
  }
  window.addEventListener('qrveo-ready', render);
  I18n.subscribe(() => { render(); if (activePage && !$('#editor').hidden) editor(activePage); });
  window.ColumnUI = { render, editor, responses };
})();
