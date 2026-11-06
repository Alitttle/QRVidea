(() => {
  const shell = document.querySelector('.shell');
  const menu = $('#console-menu');
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    shell.classList.toggle('nav-open', open);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && shell.classList.contains('nav-open')) {
      shell.classList.remove('nav-open'); menu.setAttribute('aria-expanded', 'false'); menu.focus();
    }
  });
  $('#console-load-retry').addEventListener('click', () => start());
  window.addEventListener('qrveo-ready', () => {
    document.querySelectorAll('[data-permission]').forEach(element => { element.hidden = !can(element.dataset.permission); });
  });
  if (view !== 'dashboard') return;
  let usage = null, busy = false;
  const number = value => new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 1 }).format(value);
  const bytes = value => value < 1024 ** 2 ? `${number(value / 1024)} KiB` : `${number(value / 1024 ** 2)} MB`;
  function render() {
    if (!me) return;
    const empty = !pages.length && !libraryData.active_count;
    $('#dashboard-onboarding').hidden = !empty;
    $('#summary').hidden = false;
    const issues = libraryData.items.filter(asset => !asset.deleted_at && asset.processing && asset.processing.state !== 'ready');
    $('#dashboard-processing').hidden = !issues.length;
    $('#dashboard-processing-list').replaceChildren(...issues.slice(0, 5).map(asset => {
      const row = node('div', '', 'simple-row');
      const link = node('a', asset.name); link.href = '/assets';
      row.append(link, node('span', t(asset.processing.state === 'failed' ? 'v3FailedShort' : 'v3ProcessingShort'))); return row;
    }));
    if (!usage) return;
    if (!busy) $('#dashboard-usage-status').textContent = '';
    const resource = usage.resources.original_bytes;
    const body = $('#dashboard-usage-body'); body.replaceChildren();
    body.append(node('p', t('v3OriginalStorage')), node('strong', bytes(resource.used)));
    if (resource.limit !== null) {
      const meter = document.createElement('progress'); meter.className = 'dashboard-storage-bar';
      meter.max = Math.max(1, resource.limit); meter.value = resource.used;
      meter.setAttribute('aria-label', t('v3OriginalStorage'));
      body.append(meter, node('p', `${bytes(resource.used)} / ${bytes(resource.limit)}`, 'library-note'));
    }
    body.append(node('p', t('v3StorageHint'), 'library-note'));
    const tasks = node('div', '', 'dashboard-task-counts');
    tasks.append(node('p', t('v3PendingUploads', { count: usage.uploads.length })),
      node('p', t('v3Processing', { count: issues.filter(a => a.processing.state !== 'failed').length })),
      node('p', t('v3Failed', { count: issues.filter(a => a.processing.state === 'failed').length })));
    body.append(tasks, node('p', t('usageUpdated', { date: new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(usage.as_of * 1000)) }), 'library-note')); body.hidden = false;
  }
  async function load() {
    if (busy) return;
    busy = true; $('#dashboard-refresh').disabled = true; $('#dashboard-usage').setAttribute('aria-busy', 'true');
    $('#dashboard-usage-status').textContent = t('loading');
    try {
      usage = await request('/api/usage'); render(); $('#dashboard-usage-status').textContent = '';
    } catch (error) { $('#dashboard-usage-status').textContent = error.message || t('v3LoadFailed'); }
    finally { busy = false; $('#dashboard-refresh').disabled = false; $('#dashboard-usage').setAttribute('aria-busy', 'false'); }
  }
  $('#dashboard-refresh').addEventListener('click', load);
  window.addEventListener('qrveo-ready', () => { render(); load(); });
  I18n.subscribe(render);
})();
