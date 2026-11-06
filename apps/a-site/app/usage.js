(() => {
  if (view !== 'usage') return;
  document.body.classList.add('usage-view');
  const keys = ['original_bytes', 'pages', 'albums', 'columns', 'members'];
  const paths = ['/assets', '/pages', '/albums', '/columns', '/team'];
  let data = null, busy = false, dirty = false;
  let storageInputValue = '', storageInputBytes = null;
  const form = $('#usage-form');
  const number = value => new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 0 }).format(value);
  function bytes(value) {
    if (value < 1024) return `${number(value)} B`;
    const unit = value < 1024 ** 2 ? 'KiB' : value < 1024 ** 3 ? 'MB' : 'GB';
    const divisor = value < 1024 ** 2 ? 1024 : value < 1024 ** 3 ? 1024 ** 2 : 1024 ** 3;
    return `${new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 2 }).format(value / divisor)} ${unit}`;
  }
  const format = (key, value) => key === 'original_bytes' ? bytes(value) : number(value);
  function status(message, error = false) {
    $('#usage-status').textContent = message;
    $('#usage-status').classList.toggle('is-error', error);
  }
  function controls() {
    $('#usage-results').setAttribute('aria-busy', String(busy));
    $('#usage-refresh').disabled = busy;
    form.querySelectorAll('input, button').forEach(el => { el.disabled = busy; });
    $('#usage-uploads').querySelectorAll('button').forEach(el => { el.disabled = busy; });
  }
  function render(reset = false) {
    if (!data) return;
    $('#usage-results').hidden = false;
    $('#usage-owner-settings').hidden = !data.editable;
    $('#usage-access').textContent = t(me.kind === 'guest' ? 'usageGuest' : data.editable ? 'usageLocalPolicy' : 'usageReadOnly');
    $('#usage-updated').textContent = t('usageUpdated', { date: new Intl.DateTimeFormat(I18n.locale, { timeStyle: 'medium' }).format(new Date(data.as_of * 1000)) });
    $('#usage-resources').replaceChildren(...keys.map((key, index) => {
      const resource = data.resources[key];
      const row = node('section', '', 'usage-resource');
      const header = node('div', '', 'usage-resource-head');
      const title = node('h2', t(`usage_${key}`));
      const link = node('a', t('usageManage')); link.href = paths[index];
      header.append(title, link); row.append(header);
      const count = node('p', '', 'usage-value');
      count.append(node('strong', format(key, resource.used)), node('span', t('usageOf', { limit: resource.limit === null ? t('usageUnlimited') : format(key, resource.limit) })));
      row.append(count);
      if (resource.limit !== null) {
        const ratio = resource.limit ? Math.min(1, resource.used / resource.limit) : resource.used ? 1 : 0;
        const reserved = resource.limit ? Math.min(1 - ratio, resource.reserved / resource.limit) : 0;
        const track = node('div', '', 'usage-track'); track.setAttribute('aria-hidden', 'true');
        const fill = node('span', '', 'usage-used'); fill.style.width = `${ratio * 100}%`;
        const held = node('span', '', 'usage-held'); held.style.width = `${reserved * 100}%`;
        track.append(fill, held); row.append(track);
      }
      const detail = node('p', resource.limit === null ? t('usageNoLimit') : t('usageRemaining', { value: format(key, resource.remaining) }), 'usage-note');
      if (resource.reserved) detail.append(document.createTextNode(' · ' + t('usageReserved', { value: format(key, resource.reserved) })));
      row.append(detail);
      if (resource.limit !== null && resource.used + resource.reserved >= resource.limit) {
        row.append(node('p', t(resource.used + resource.reserved > resource.limit ? 'usageOver' : 'usageAtLimit'), 'usage-warning'));
      }
      return row;
    }));
    const storage = data.storage;
    $('#usage-breakdown').replaceChildren(...['current_bytes', 'history_bytes', 'trash_bytes', 'derived_bytes', 'staged_bytes'].map(key => {
      const row = node('div', '', 'usage-detail-row'); row.append(node('dt', t(`usage_${key}`)), node('dd', bytes(storage[key]))); return row;
    }));
    $('#usage-file-limit').textContent = t('usageFileLimit', { value: bytes(data.file_limit_bytes) });
    $('#usage-uploads').replaceChildren(...(data.uploads.length ? data.uploads.map(upload => {
      const row = node('div', '', 'usage-upload');
      const info = node('div');
      info.append(node('strong', upload.name), node('p', t('usageUploadProgress', { received: bytes(upload.received), size: bytes(upload.size), date: new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(upload.expires_at * 1000)) }), 'usage-note'));
      const cancel = action(t('usageCancelUpload'), async () => {
        busy = true; controls();
        try { await request(`/api/uploads/${upload.id}`, { method: 'DELETE' }); await load(false); status(t('usageUploadCancelled')); }
        catch (error) { status(error.message, true); }
        finally { busy = false; controls(); }
      });
      cancel.className = 'text-button'; row.append(info); if (can('edit')) row.append(cancel); return row;
    }) : [node('p', t('usageNoUploads'), 'usage-note')]));
    if (reset || !dirty) {
      for (const key of keys) {
        const value = data.resources[key].limit;
        $(`#quota-${key}`).value = value === null ? '' : key === 'original_bytes' ? String(Number((value / (1024 ** 2)).toFixed(6))) : String(value);
        if (key === 'original_bytes') { storageInputValue = $(`#quota-${key}`).value; storageInputBytes = value; }
      }
      form.dataset.revision = String(data.revision); dirty = false;
    }
    controls();
  }
  async function load(reset = true) {
    data = await request('/api/usage'); render(reset);
  }
  async function refreshUsage() {
    busy = true; controls(); status(t('usageLoading'));
    try { await load(); status(''); }
    catch (error) { status(error.message, true); }
    finally { busy = false; controls(); }
  }
  form.addEventListener('input', () => { dirty = true; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const limits = {};
    for (const key of keys) {
      const raw = $(`#quota-${key}`).value;
      const value = raw === '' ? null : key === 'original_bytes' ? raw === storageInputValue ? storageInputBytes : Math.round(Number(raw) * 1024 ** 2) : Number(raw);
      if (value !== null && (!Number.isSafeInteger(value) || value < (key === 'members' ? 1 : 0) || value > (key === 'original_bytes' ? Number.MAX_SAFE_INTEGER : 1000000))) {
        status(t('errorQuotaSettings'), true); $(`#quota-${key}`).focus(); return;
      }
      limits[key] = value;
    }
    busy = true; controls();
    try {
      data = await request('/api/usage', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ limits, revision: Number(form.dataset.revision) }) });
      render(true); status(t('usageSaved'));
    } catch (error) { status(error.message, true); }
    finally { busy = false; controls(); }
  });
  $('#usage-refresh').addEventListener('click', refreshUsage);
  window.addEventListener('qrveo-ready', refreshUsage);
  I18n.subscribe(() => { render(); });
})();
