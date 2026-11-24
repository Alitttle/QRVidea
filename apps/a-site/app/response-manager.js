/* Shared response inbox for the aggregation editor and video columns. */
(() => {
  const copy = {
    title: ['Respuestas recibidas', 'Collected responses', '采集记录'],
    workspaceTitle: ['Bandeja de respuestas', 'Response inbox', '采集记录汇总'],
    workspaceHint: ['Reúne respuestas de páginas y columnas de este espacio. Los datos y avisos originales se conservan; contactar no concede acceso a videos.', 'Review submissions across this workspace’s pages and columns. Original answers and notices are preserved; contact status does not grant video access.', '集中管理工作区内聚合页与专栏收到的信息，保留提交时的回答和采集说明；联系状态不会授予观看权限。'],
    source: ['Página de origen', 'Source page', '来源页面'],
    template: ['Formulario', 'Form template', '采集表单'],
    legacy: ['Formulario básico', 'Basic form', '基础表单'],
    archived: ['Archivada', 'Archived', '已归档'],
    submittedTitle: ['Título al enviar', 'Title at submission', '提交时的页面名称'],
    hint: ['Gestiona los datos enviados en esta página. Marcar un contacto no concede permiso para ver videos.', 'Manage submissions to this page. Contact status does not grant video access.', '管理此页面收到的信息；标记“已联系”不会授予视频观看权限。'],
    close: ['Cerrar', 'Close', '关闭'], search: ['Buscar respuestas', 'Search answers', '搜索回答'],
    state: ['Estado', 'Status', '状态'], all: ['Todos', 'All', '全部'],
    new: ['Nuevos', 'New', '待联系'], contacted: ['Contactados', 'Contacted', '已联系'],
    start: ['Desde (UTC)', 'From (UTC)', '开始日期（UTC）'], end: ['Hasta (UTC)', 'Through (UTC)', '结束日期（UTC）'],
    apply: ['Aplicar filtros', 'Apply filters', '应用筛选'], reset: ['Restablecer', 'Reset', '重置'],
    filters: ['Filtrar respuestas', 'Filter responses', '筛选记录'],
    refresh: ['Actualizar', 'Refresh', '刷新'], export: ['Exportar CSV', 'Export CSV', '导出 CSV'],
    exportHint: ['El CSV incluye todos los resultados del filtro aplicado, hasta 5000 respuestas.', 'CSV includes all results of the applied filter, up to 5,000 responses.', 'CSV 包含已应用筛选的全部结果，最多 5000 条。'],
    count: ['{loaded} de {total} respuestas · {selected} seleccionadas', '{loaded} of {total} responses · {selected} selected', '已加载 {loaded} / {total} 条 · 已选 {selected} 条'],
    select: ['Seleccionar respuesta {id}', 'Select response {id}', '选择第 {id} 条记录'],
    selectAll: ['Seleccionar cargadas (máx. 100)', 'Select loaded (up to 100)', '选择已加载记录（最多 100 条）'],
    contact: ['Marcar contactadas', 'Mark contacted', '标记已联系'], reopen: ['Marcar nuevas', 'Mark new', '标记待联系'],
    remove: ['Eliminar', 'Delete', '删除'], more: ['Cargar más', 'Load more', '加载更多'],
    empty: ['No hay respuestas con estos filtros.', 'No responses match these filters.', '当前筛选下没有采集记录。'],
    loading: ['Cargando…', 'Loading…', '正在加载…'], saving: ['Guardando…', 'Saving…', '正在处理…'],
    saved: ['Se actualizaron {count} respuestas.', '{count} responses updated.', '已处理 {count} 条记录。'],
    exported: ['CSV descargado.', 'CSV downloaded.', 'CSV 已下载。'],
    cancel: ['Cancelar', 'Cancel', '取消'], confirm: ['Eliminar definitivamente', 'Delete permanently', '确认永久删除'],
    deleteTitle: ['¿Eliminar {count} respuestas?', 'Delete {count} responses?', '删除 {count} 条记录？'],
    deleteHint: ['Se eliminarán las respuestas seleccionadas. No se puede deshacer; los videos y los permisos no cambian.', 'Selected responses will be permanently deleted. Videos and access permissions are unchanged.', '将永久删除选中的采集记录，此操作无法撤销。视频和观看权限不受影响。'],
    limit: ['Selecciona un máximo de 100 respuestas por operación.', 'Select up to 100 responses per operation.', '每次最多选择 100 条记录。'],
    notice: ['Aviso aceptado', 'Accepted collection notice', '提交时同意的采集说明'],
    form: ['Formulario y versión', 'Form and version', '表单与版本'],
    revision: ['Publicación', 'Publication revision', '发布版本'],
    name: ['Nombre', 'Name', '姓名'], email: ['Correo electrónico', 'Email', '邮箱'],
    phone: ['Teléfono', 'Phone', '电话'], company: ['Empresa', 'Company', '企业'], message: ['Mensaje', 'Message', '留言'],
    record: ['Respuesta #{id}', 'Response #{id}', '记录 #{id}'],
    errorConnection: ['No se pudo conectar. Tus filtros y respuestas se conservaron. Inténtalo de nuevo.', 'Connection failed. Your filters and responses were kept. Try again.', '连接失败，已保留筛选条件和记录，请重试。'],
    errorGeneric: ['No se pudo completar la operación. Inténtalo de nuevo.', 'The operation failed. Please try again.', '操作失败，请重试。'],
    errorBadRequest: ['Revisa los filtros y el intervalo de fechas.', 'Check your filters and date range.', '请检查筛选条件与日期范围。'],
    errorResponseChanged: ['Otra sesión modificó una respuesta. Actualiza la lista antes de continuar.', 'Another session changed a response. Refresh the list before continuing.', '其他会话已修改记录，请刷新列表后再操作。'],
    errorResponseExportLimit: ['Hay más de 5000 resultados. Acota las fechas o la búsqueda antes de exportar.', 'More than 5,000 results. Narrow your dates or search before exporting.', '筛选结果超过 5000 条，请缩小日期或搜索范围后导出。'],
    errorColumnResponseMissing: ['Una respuesta ya no está disponible. Actualiza la lista.', 'A response is no longer available. Refresh the list.', '部分记录已不存在，请刷新列表。'],
    errorForbidden: ['No tienes permiso para gestionar estas respuestas.', 'You do not have permission to manage these responses.', '你没有管理这些记录的权限。'],
    errorUnauthorized: ['La sesión caducó. Inicia sesión de nuevo.', 'Your session expired. Sign in again.', '登录已过期，请重新登录。'],
  };
  let context, dialog, confirmation, rows = [], selected = new Set(), total = 0, next = null;
  let filters = new URLSearchParams(), busy = false, stale = false, message = '', messageError = false, pending = [], sources = {pages: [], forms: []};
  const workspace = () => context?.scope === 'workspace';
  const $ = selector => dialog.querySelector(selector);
  const locale = () => context?.getLocale?.() || document.documentElement.lang || 'es-MX';
  const t = (key, values = {}) => {
    let value = copy[key]?.[locale() === 'zh-CN' ? 2 : locale().startsWith('en') ? 1 : 0] || key;
    for (const [name, text] of Object.entries(values)) value = value.replaceAll(`{${name}}`, String(text));
    return value;
  };
  const node = (tag, text = '', className = '') => {
    const element = document.createElement(tag); element.textContent = text; element.className = className; return element;
  };
  function button(key, handler) {
    const element = node('button', '', 'rm-button'); element.type = 'button'; element.dataset.rmCopy = key;
    element.addEventListener('click', handler); return element;
  }
  function tell(text = '', error = false) { message = text; messageError = error; renderState(); }
  function translate() {
    $('#rm-title').dataset.rmCopy = workspace() ? 'workspaceTitle' : 'title';
    $('.rm-intro').dataset.rmCopy = workspace() ? 'workspaceHint' : 'hint';
    dialog.querySelectorAll('[data-rm-copy]').forEach(element => { element.textContent = t(element.dataset.rmCopy); });
    confirmation.querySelectorAll('[data-rm-copy]').forEach(element => { element.textContent = t(element.dataset.rmCopy); });
    renderSources();
    renderRows();
  }
  function create() {
    dialog = node('dialog', '', 'response-manager'); dialog.id = 'response-manager';
    dialog.setAttribute('aria-labelledby', 'rm-title');
    const head = node('header', '', 'rm-heading'), title = node('h2'); title.id = 'rm-title'; title.dataset.rmCopy = 'title';
    head.append(title, button('close', () => dialog.close())); dialog.append(head);
    dialog.append(node('p', '', 'rm-page'));
    const hint = node('p', '', 'rm-note rm-intro'); hint.dataset.rmCopy = 'hint'; dialog.append(hint);
    const form = node('form', '', 'rm-filters'); form.id = 'rm-filters';
    for (const [id, type, key] of [['search', 'search', 'search'], ['state', 'select', 'state'], ['start', 'date', 'start'], ['end', 'date', 'end']]) {
      const label = node('label'), span = node('span'); span.dataset.rmCopy = key;
      const input = node(type === 'select' ? 'select' : 'input'); input.id = `rm-${id}`;
      if (type === 'select') for (const value of ['all', 'new', 'contacted']) { const option = node('option'); option.value = value; option.dataset.rmCopy = value; input.append(option); }
      else { input.type = type; if (type === 'search') input.maxLength = 100; }
      label.append(span, input); form.append(label);
    }
    for (const [id, key] of [['page_id', 'source'], ['template_id', 'template']]) {
      const label = node('label', '', 'rm-source-filter'), span = node('span'), input = node('select');
      span.dataset.rmCopy = key; input.id = `rm-${id}`; label.append(span, input); form.append(label);
    }
    const apply = button('apply', () => {}); apply.type = 'submit';
    form.append(apply, button('reset', () => { form.reset(); load(false, readFilters()); }));
    form.addEventListener('submit', event => { event.preventDefault(); load(false, readFilters()); });
    const filterPanel = node('details', '', 'rm-filter-panel'), filterSummary = node('summary');
    filterPanel.open = window.matchMedia('(min-width: 681px)').matches; filterSummary.dataset.rmCopy = 'filters';
    filterPanel.append(filterSummary, form); dialog.append(filterPanel);
    const toolbar = node('div', '', 'rm-toolbar');
    toolbar.append(button('refresh', () => load(false, filters)), button('export', exportCSV));
    toolbar.lastChild.id = 'rm-export'; dialog.append(toolbar);
    const exportHint = node('p', '', 'rm-note'); exportHint.dataset.rmCopy = 'exportHint'; dialog.append(exportHint);
    const selection = node('div', '', 'rm-selection'), selectLabel = node('label', '', 'rm-check');
    const all = node('input'); all.type = 'checkbox'; all.id = 'rm-all'; const labelText = node('span'); labelText.dataset.rmCopy = 'selectAll';
    all.addEventListener('change', () => { selected = all.checked ? new Set(rows.slice(0, 100).map(row => row.id)) : new Set(); renderRows(); });
    selectLabel.append(all, labelText); selection.append(selectLabel);
    for (const [key, action] of [['contact', 'contacted'], ['reopen', 'new'], ['remove', 'delete']]) {
      const control = button(key, () => perform(action, rows.filter(row => selected.has(row.id))));
      control.dataset.rmMutation = '1'; selection.append(control);
    }
    dialog.append(selection, node('p', '', 'rm-count'));
    const status = node('p', '', 'rm-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); dialog.append(status);
    dialog.append(node('div', '', 'rm-list'), button('more', () => load(true, filters))); dialog.lastChild.id = 'rm-more';
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    confirmation = node('dialog', '', 'response-manager rm-confirm'); confirmation.setAttribute('aria-labelledby', 'rm-confirm-title');
    const confirmTitle = node('h2'); confirmTitle.id = 'rm-confirm-title';
    const confirmHint = node('p'); confirmHint.dataset.rmCopy = 'deleteHint';
    const actions = node('div', '', 'rm-toolbar'); actions.append(button('cancel', () => confirmation.close()), button('confirm', () => mutate('delete', pending)));
    confirmation.append(confirmTitle, confirmHint, node('ul', '', 'rm-delete-list'), actions);
    confirmation.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    document.body.append(dialog, confirmation);
    window.I18n?.subscribe(() => { if (dialog.open) translate(); });
  }
  function readFilters() {
    const result = new URLSearchParams({ search: $('#rm-search').value.trim(), status: $('#rm-state').value, start: $('#rm-start').value, end: $('#rm-end').value });
    if (workspace()) for (const key of ['page_id', 'template_id']) result.set(key, $(`#rm-${key}`).value);
    return result;
  }
  function restoreFilters() { for (const [name, key] of [['search', 'search'], ['state', 'status'], ['start', 'start'], ['end', 'end'], ['page_id','page_id'], ['template_id','template_id']]) $(`#rm-${name}`).value = filters.get(key) || (name === 'state' ? 'all' : ''); }
  function renderSources(preserve = true) {
    for (const [key, list] of [['page_id', sources.pages], ['template_id', sources.forms]]) {
      const select = $(`#rm-${key}`), value = preserve ? select.value : '', previous = select.selectedOptions[0]?.textContent;
      select.parentElement.hidden = !workspace();
      select.replaceChildren(new Option(t('all'), ''), ...list.map(item => new Option(key === 'page_id' ? item.title + (item.archived_at ? ` · ${t('archived')}` : '') : item.id === '__legacy__' ? t('legacy') : item.name, item.id)));
      if (value && !list.some(item => item.id === value)) select.append(new Option(previous || value, value));
      select.value = value;
    }
  }
  function renderState() {
    if (!dialog) return;
    dialog.querySelectorAll('button, input, select').forEach(element => { element.disabled = busy; });
    dialog.querySelectorAll('[data-rm-mutation]').forEach(element => { element.disabled = busy || stale || !selected.size; });
    dialog.querySelectorAll('[data-rm-row-action], .rm-row-check input').forEach(element => { element.disabled = busy || stale; });
    $('#rm-more').hidden = !next;
    $('#rm-export').disabled = busy || !total;
    const all = $('#rm-all'); all.disabled = busy || stale || !rows.length;
    const size = Math.min(rows.length, 100); all.checked = size > 0 && rows.slice(0, size).every(row => selected.has(row.id)); all.indeterminate = selected.size > 0 && !all.checked;
    $('.rm-count').textContent = t('count', { loaded: rows.length, total, selected: selected.size });
    $('.rm-status').textContent = message; $('.rm-status').classList.toggle('rm-error', messageError);
    dialog.setAttribute('aria-busy', String(busy));
    confirmation.querySelectorAll('button').forEach(element => { element.disabled = busy; });
  }
  function renderRows() {
    const list = $('.rm-list'), opened = new Set([...list.querySelectorAll('details[open]')].map(element => Number(element.dataset.id)));
    list.replaceChildren();
    for (const record of rows) {
      const row = node('article', '', 'rm-row'), checkLabel = node('label', '', 'rm-check rm-row-check'), check = node('input');
      check.type = 'checkbox'; check.checked = selected.has(record.id); check.setAttribute('aria-label', t('select', { id: record.id }));
      check.addEventListener('change', () => {
        if (check.checked && selected.size >= 100) { check.checked = false; tell(t('limit'), true); return; }
        if (check.checked) selected.add(record.id); else selected.delete(record.id); renderState();
      }); checkLabel.append(check);
      const details = node('details'), summary = node('summary'); details.dataset.id = record.id; details.open = opened.has(record.id);
      summary.append(node('strong', String(record.answers.name || record.answers.email || t('record', {id: record.id}))),
        node('span', new Intl.DateTimeFormat(locale(), {dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC'}).format(new Date(record.consent_at * 1000)) + ' · UTC', 'rm-note'), node('span', t(record.status), 'rm-badge'));
      const values = node('dl');
      if (workspace() && record.source) {
        summary.append(node('span', record.source.title + (record.source.archived_at ? ` · ${t('archived')}` : ''), 'rm-source'));
        values.append(node('dt', t('source')), node('dd', record.source.title), node('dt', t('submittedTitle')), node('dd', record.title));
      }
      for (const [key, value] of Object.entries(record.answers)) {
        const label = record.form.template_id ? record.form.fields?.find(field => field.key === key)?.label || key : t(key);
        values.append(node('dt', label), node('dd', String(value)));
      }
      if (record.form.template_id) values.append(node('dt', t('form')), node('dd', `${record.form.name} · v${record.form.template_version}`));
      values.append(node('dt', t('notice')), node('dd', record.form.notice || ''), node('dt', t('revision')), node('dd', record.revision_id));
      const actions = node('div', '', 'rm-toolbar');
      for (const [key, action] of [[record.status === 'new' ? 'contact' : 'reopen', record.status === 'new' ? 'contacted' : 'new'], ['remove', 'delete']]) {
        const control = button(key, () => perform(action, [record])); control.dataset.rmRowAction = '1'; actions.append(control);
      }
      details.append(summary, values, actions); row.append(checkLabel, details); list.append(row);
    }
    if (!rows.length) list.append(node('p', t('empty'), 'rm-empty'));
    translateButtons(); renderState();
  }
  function translateButtons() { dialog.querySelectorAll('[data-rm-copy]').forEach(element => { element.textContent = t(element.dataset.rmCopy); }); }
  async function request(path, options = {}) {
    let response;
    try { response = await fetch(workspace() ? `/api/${path}` : `/api/pages/${encodeURIComponent(context.id)}/${path}`, { ...options, headers: { 'X-Workspace-ID': context.workspaceId, ...options.headers } }); }
    catch { throw new Error(t('errorConnection')); }
    if (!response.ok) {
      let code; try { code = (await response.json()).code; } catch { /* HTTP status still gives a useful message. */ }
      const key = response.status === 401 ? 'errorUnauthorized' : response.status === 403 ? 'errorForbidden' : code;
      const error = new Error(copy[key] ? t(key) : t('errorGeneric')); error.status = response.status; throw error;
    }
    return response;
  }
  async function load(append = false, proposed = filters, successMessage = '') {
    if (busy) return;
    busy = true; tell(t('loading')); renderRows();
    const query = new URLSearchParams(proposed); if (append) query.set('before', next);
    try {
      const result = await request(`responses?${query}`);
      let data;
      try { data = await result.json(); } catch { throw new Error(t('errorGeneric')); }
      rows = append ? [...rows, ...data.items] : data.items;
      if (data.sources) { sources = data.sources; renderSources(); }
      total = data.total; next = data.next_before; filters = new URLSearchParams(proposed);
      if (!append) selected.clear(); stale = false; restoreFilters(); tell(successMessage);
    } catch (error) {
      if ([401, 403, 404].includes(error.status)) { rows = []; total = 0; next = null; selected.clear(); sources = {pages: [], forms: []}; renderSources(false); stale = true; }
      tell(error.message, true);
    } finally { busy = false; renderRows(); }
  }
  function perform(action, records) {
    if (busy || stale || !records.length) return;
    const items = records.map(record => ({id: record.id, version: record.version}));
    if (action !== 'delete') { mutate(action, items); return; }
    pending = items;
    confirmation.querySelector('h2').textContent = t('deleteTitle', {count: items.length});
    const list = confirmation.querySelector('ul'); list.replaceChildren(...records.slice(0, 5).map(record => node('li', String(record.answers.name || record.answers.email || t('record', {id: record.id})))));
    confirmation.querySelectorAll('[data-rm-copy]').forEach(element => { element.textContent = t(element.dataset.rmCopy); });
    confirmation.showModal(); confirmation.querySelector('button').focus();
  }
  async function mutate(action, items) {
    if (busy || stale) return;
    busy = true; tell(t('saving')); renderRows();
    try {
      await request('response-action', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action, items})});
      if (confirmation.open) confirmation.close();
      busy = false; await load(false, filters, t('saved', {count: items.length}));
    } catch (error) {
      if (confirmation.open) confirmation.close();
      if ([401, 403].includes(error.status)) { rows = []; selected.clear(); total = 0; next = null; sources = {pages: [], forms: []}; renderSources(false); }
      stale = true; tell(error.message, true);
    } finally { busy = false; renderRows(); dialog.querySelector('[data-rm-copy="refresh"]').focus({preventScroll: true}); }
  }
  async function exportCSV() {
    if (busy) return; busy = true; renderRows();
    try {
      const result = await request(`responses.csv?${filters}`), url = URL.createObjectURL(await result.blob());
      const link = node('a'); link.href = url; link.download = 'qrvidea-responses.csv'; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      tell(t('exported'));
    } catch (error) {
      if ([401, 403].includes(error.status)) { rows = []; selected.clear(); total = 0; next = null; sources = {pages: [], forms: []}; renderSources(false); stale = true; }
      tell(error.message, true);
    }
    finally { busy = false; renderRows(); }
  }
  window.ResponseManager = {
    async open(options) {
      if (busy) return;
      context = options; if (!dialog) create();
      rows = []; total = 0; next = null; selected.clear(); filters = new URLSearchParams(); sources = {pages: [], forms: []}; stale = false; message = '';
      $('.rm-list').replaceChildren();
      $('.rm-filter-panel').open = window.matchMedia('(min-width: 681px)').matches;
      $('.rm-page').textContent = options.title; $('#rm-filters').reset(); translate();
      if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; await load();
      if (options.download && total > 0 && !stale) await exportCSV();
    },
  };
})();
