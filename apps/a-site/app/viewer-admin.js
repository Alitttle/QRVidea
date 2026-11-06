(() => {
  let editing = null, dirty = false, page = null, rows = [], next = null, total = 0, busy = false, generation = 0, decision = null;
  let filters = new URLSearchParams();
  const date = value => new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value * 1000));
  function editor(value) {
    if (value.content_type !== 'column') return;
    if (editing !== value.id) { $('#viewer-settings-status').textContent = ''; delete $('#viewer-settings-status').dataset.i18n; }
    if (editing !== value.id || !dirty) { $('#viewer-mode').value = value.viewer_mode; dirty = false; editing = value.id; }
    $('#viewer-mode-form').querySelectorAll('select,button').forEach(el => { el.disabled = !can('edit') || PageEditorUI.isBusy(); });
    $('#viewer-open-requests').hidden = !can('manage_content');
  }
  $('#viewer-mode-form').addEventListener('input', () => { dirty = true; $('#viewer-settings-status').dataset.i18n = 'columnUnsaved'; $('#viewer-settings-status').textContent = t('columnUnsaved'); });
  $('#viewer-mode-form').addEventListener('submit', async event => {
    event.preventDefault();
    const saved = await PageEditorUI.save(activePage, 'viewer-settings', { mode: $('#viewer-mode').value });
    if (saved) { dirty = false; editor(activePage); }
    $('#viewer-settings-status').textContent = saved ? t('pageSettingsSaved') : $('#page-edit-status').textContent;
    if (saved) $('#viewer-settings-status').dataset.i18n = 'pageSettingsSaved'; else delete $('#viewer-settings-status').dataset.i18n;
  });
  function render() {
    $('#viewer-review-name').textContent = page?.title || '';
    $('#viewer-review-count').textContent = t('viewerRequestCount', { count: total });
    $('#viewer-review-more').hidden = !next; $('#viewer-review-more').disabled = busy;
    $('#viewer-review-filters').querySelectorAll('input,select,button').forEach(el => { el.disabled = busy; });
    $('#viewer-request-list').replaceChildren(...(rows.length ? rows.map(row => {
      const item = node('details', '', 'viewer-review-row'), summary = node('summary');
      summary.append(node('strong', row.email), node('span', t('viewerState_' + row.state)), node('span', date(row.updated_at))); item.append(summary);
      const values = node('dl');
      for (const [label, value] of [['viewerApplicationMessage', row.message || '—'], ['viewerReviewReason', row.reason || '—'], ['viewerConsentAt', date(row.consent_at)]]) values.append(node('dt', t(label)), node('dd', value));
      item.append(values);
      if (row.form?.template_id) { item.append(node('p', `${row.form.title} · v${row.form.template_version}`, 'viewer-note'), PublicForms.details(row.form, row.answers)); }
      const actions = node('div', '', 'viewer-actions');
      for (const actionName of row.state === 'pending' ? ['approve', 'reject'] : row.state === 'approved' ? ['revoke'] : []) {
        const button = action(t('viewerAction_' + actionName), () => {
          decision = { id: row.id, version: row.version, action: actionName };
          $('#viewer-confirm-title').textContent = t('viewerAction_' + actionName);
          $('#viewer-confirm-description').textContent = row.email;
          $('#viewer-review-reason').value = ''; $('#viewer-review-reason').required = actionName !== 'approve';
          $('#viewer-confirm-status').textContent = ''; $('#viewer-review-confirm').showModal();
        }); button.className = 'text-button'; button.disabled = busy; actions.append(button);
      }
      item.append(actions, node('h3', t('viewerRecentEvents')));
      for (const event of row.events) {
        const entry = node('div', '', 'viewer-event');
        entry.append(node('strong', t('viewerState_' + event.action)), node('p', `${date(event.created_at)} · ${event.actor || t('viewerActorSelf')}`));
        if (event.note) entry.append(node('p', event.note)); item.append(entry);
        if (event.details?.form?.template_id) { entry.append(node('p', `${event.details.form.title} · v${event.details.form.template_version}`), PublicForms.details(event.details.form,event.details.answers)); }
      }
      return item;
    }) : [node('p', t('viewerNoRequests'), 'viewer-note')]));
  }
  async function load(more = false) {
    if (!page || busy) return;
    busy = true; render(); const current = ++generation;
    if (!more) filters = new URLSearchParams({ state: $('#viewer-review-state').value, search: $('#viewer-review-search').value });
    const query = new URLSearchParams(filters); if (more && next) query.set('before', next);
    $('#viewer-admin-status').textContent = '';
    try {
      const value = await request(`/api/pages/${page.id}/viewer-requests?${query}`);
      if (current !== generation) return;
      rows = more ? [...rows, ...value.items] : value.items; next = value.next_before; total = value.total;
    } catch (e) { $('#viewer-admin-status').textContent = e.message; }
    finally { if (current === generation) { busy = false; render(); } }
  }
  $('#viewer-open-requests').addEventListener('click', () => {
    page = activePage; rows = []; next = null; total = 0; $('#viewer-review-state').value = 'pending'; $('#viewer-review-search').value = '';
    $('#viewer-requests-dialog').showModal(); load();
  });
  $('#viewer-review-filters').addEventListener('submit', event => { event.preventDefault(); load(); });
  $('#viewer-review-more').addEventListener('click', () => load(true));
  $('#viewer-confirm-form').addEventListener('submit', async event => {
    event.preventDefault(); const button = event.target.querySelector('button[type=submit]'); button.disabled = true;
    try {
      await request(`/api/pages/${page.id}/viewer-review`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...decision, reason: $('#viewer-review-reason').value }) });
      $('#viewer-review-confirm').close(); await load(); $('#viewer-admin-status').textContent = t('viewerSaved');
    } catch (e) { $('#viewer-confirm-status').textContent = e.message; }
    finally { button.disabled = false; }
  });
  I18n.subscribe(() => { if (activePage) editor(activePage); if ($('#viewer-requests-dialog').open) render(); });
  window.ViewerAdmin = { editor };
})();
