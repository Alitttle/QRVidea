(() => {
  if (view !== 'qr') return;
  let active = null, visible = [], selected = new Set(), busy = false, generation = 0, timer;
  const settings = () => ({ color: $('#qr-color').value, background: $('#qr-background').value,
    size: $('#qr-resolution').value, paper: $('#qr-paper').value, mm: $('#qr-mm').value, copies: $('#qr-copies').value });
  const target = page => (page.content_type === 'album' ? '/albums' : page.content_type === 'column' ? '/columns' : '/pages') + '?edit=' + encodeURIComponent(page.id);
  function status(text, style = false) { $(style ? '#qr-style-status' : '#qr-center-status').textContent = text; }
  function controls() {
    document.querySelectorAll('[data-qr-download]').forEach(button => { button.disabled = busy || !active?.published; });
    for (const id of ['#qr-zip', '#qr-csv', '#qr-batch-pdf']) $(id).disabled = busy || !selected.size;
    $('#qr-refresh').disabled = busy;
    $('#qr-count').textContent = t('v3QrSelected', { count: selected.size });
    const eligible = visible.filter(page => page.published);
    $('#qr-select-all').checked = !!eligible.length && eligible.every(page => selected.has(page.id));
    $('#qr-select-all').indeterminate = selected.size > 0 && !$('#qr-select-all').checked;
    $('#qr-select-all').disabled = busy || !eligible.length || eligible.length > 50;
  }
  async function binary(path, options = {}) {
    let response;
    try { response = await fetch(path, { ...options, headers: { 'X-Workspace-ID': me.workspace.id, ...options.headers } }); }
    catch (_) { throw new Error(t('errorConnection')); }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(t(data.code || 'errorGeneric'));
    }
    return response.blob();
  }
  function save(blob, name) {
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function preview() {
    const ownGeneration = ++generation;
    $('#qr-preview-name').textContent = active?.title || '';
    $('#qr-real-preview').replaceChildren(node('p', t(active?.published ? 'loading' : active ? 'v3QrDraft' : 'v3ChooseQr')));
    $('#qr-preview-state').textContent = active ? t(active.state === 'published' ? 'published' : active.state === 'paused' ? 'paused' : 'draft') : '';
    $('#qr-open-page').hidden = !active?.published;
    if (active?.published) $('#qr-open-page').href = active.public_url;
    controls(); status('', true);
    if (!active?.published) return;
    try {
      const query = new URLSearchParams({ ...settings(), styled: '1' });
      const blob = await binary(`/api/pages/${encodeURIComponent(active.id)}/qr-preview.svg?${query}`);
      const source = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
      if (ownGeneration !== generation) return;
      const image = document.createElement('img'); image.src = source; image.alt = t('qrPreview'); image.width = 220; image.height = 220;
      $('#qr-real-preview').replaceChildren(image);
    } catch (error) {
      if (ownGeneration === generation) { $('#qr-real-preview').replaceChildren(node('p', error.message)); status(error.message, true); }
    }
  }
  function render() {
    const search = $('#qr-search').value.trim().toLocaleLowerCase(I18n.locale);
    visible = pages.filter(page => !page.archived_at && (!$('#qr-state').value || page.state === $('#qr-state').value)
      && (!$('#qr-kind').value || page.content_type === $('#qr-kind').value)
      && (!search || (page.title + ' ' + page.public_url).toLocaleLowerCase(I18n.locale).includes(search)));
    selected = new Set([...selected].filter(id => visible.some(page => page.id === id && page.published)));
    active = visible.find(page => page.id === active?.id) || visible.find(page => page.published) || visible[0] || null;
    $('#qr-center-list').replaceChildren(...visible.map(page => {
      const row = node('article', '', 'qr-center-row');
      const check = document.createElement('input'); check.type = 'checkbox'; check.checked = selected.has(page.id);
      check.disabled = !page.published || busy; check.setAttribute('aria-label', `${t('v3SelectCode')} ${page.title}`);
      check.addEventListener('change', () => {
        if (check.checked && selected.size >= 50) { check.checked = false; status(t('errorQrSelection')); return; }
        if (check.checked) selected.add(page.id); else selected.delete(page.id); controls();
      });
      const content = node('div'); const button = node('button', page.title, 'qr-row-title'); button.type = 'button';
      button.setAttribute('aria-pressed', String(active?.id === page.id));
      button.addEventListener('click', () => { active = page; render(); });
      content.append(button, node('span', `${t(page.content_type === 'album' ? 'albums' : page.content_type === 'column' ? 'columns' : 'navPages')} · ${t(page.state === 'published' ? 'published' : page.state === 'paused' ? 'paused' : 'draft')}`, 'qr-row-meta'));
      const link = node('a', t(can('edit') ? 'v3EditContent' : 'v3ViewContent')); link.href = target(page);
      const checkTarget = node('label', '', 'qr-check-target'); checkTarget.append(check);
      row.append(checkTarget, content, link); return row;
    }));
    if (!visible.length) $('#qr-center-list').append(node('p', t('v3QrEmpty'), 'empty'));
    document.title = `${t('v3QrTitle')} · QRVidea`; $('#breadcrumb').textContent = t('v3QrTitle');
    preview();
  }
  for (const id of ['#qr-search', '#qr-state', '#qr-kind']) $(id).addEventListener(id === '#qr-search' ? 'input' : 'change', () => { selected.clear(); render(); });
  $('#qr-select-all').addEventListener('change', event => { selected = event.target.checked ? new Set(visible.filter(page => page.published).slice(0, 50).map(page => page.id)) : new Set(); render(); });
  $('#qr-style-form').addEventListener('submit', event => event.preventDefault());
  $('#qr-style-form').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(preview, 180); });
  $('#qr-refresh').addEventListener('click', async () => {
    busy = true; controls(); status(t('loading'));
    try { await refresh(); status(''); render(); } catch (error) { status(error.message); }
    finally { busy = false; controls(); }
  });
  async function download(format, batch = false) {
    if (busy || (batch ? !selected.size : !active?.published)) return;
    const page = active, ids = [...selected], options = settings();
    busy = true; controls(); status(t('loading'), !batch);
    try {
      const blob = batch ? await binary('/api/qr/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...options, format, ids }) })
        : await binary(`/api/pages/${encodeURIComponent(page.id)}/qr.${format}?${new URLSearchParams({ ...options, styled: '1' })}`);
      save(blob, batch ? `qrvidea-codes.${format}` : `qrvidea-${page.slug}.${format}`); status(t('v3QrDownloadDone'), !batch);
    } catch (error) { status(error.message, !batch); }
    finally { busy = false; controls(); }
  }
  document.querySelectorAll('[data-qr-download]').forEach(button => button.addEventListener('click', () => download(button.dataset.qrDownload)));
  for (const [id, format] of [['#qr-zip', 'zip'], ['#qr-csv', 'csv'], ['#qr-batch-pdf', 'pdf']]) $(id).addEventListener('click', () => download(format, true));
  window.addEventListener('qrveo-ready', render);
  I18n.subscribe(() => { if (me) render(); });
})();
