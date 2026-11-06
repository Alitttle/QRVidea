(() => {
  const dialog = $('#builder-dialog'), kinds = ['heading', 'text', 'image', 'video', 'audio', 'pdf', 'button', 'divider', 'qr'];
  const mediaKinds = ['image', 'video', 'audio', 'pdf'];
  let state = null, baseline = '', selected = null, undo = [], redo = [], busy = false, uploading = false;
  let copyLanguage = 'es-MX', mediaType = null, replacing = null, confirmAction = null, editGroup = null, imageSlot = null;
  const clone = value => structuredClone(value);
  function pane(value) {
    $('.builder-grid').dataset.pane = value;
    document.querySelectorAll('[data-builder-pane]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.builderPane === value)));
  }
  document.querySelectorAll('[data-builder-pane]').forEach(button => button.addEventListener('click', () => pane(button.dataset.builderPane)));
  const snapshot = () => JSON.stringify(state);
  const dirty = () => state && snapshot() !== baseline;
  const label = kind => t('builder_kind_' + kind);
  const blockLabel = block => block.type === 'preset' ? PagePresets.name(PagePresets.get(block.preset_id)) : label(block.type);
  const makeBlock = type => ({ id: crypto.randomUUID(), type, align: 'left', space: 'normal', ...(type === 'heading' ? BuilderCopy('builderDefaultHeading') : type === 'text' ? BuilderCopy('builderDefaultText') : type === 'button' ? { ...BuilderCopy('builderDefaultButton'), url: state.page.public_url } : type !== 'divider' ? { text: '', translations: {} } : {}) });
  function status(text = '', error = false) { $('#builder-status').textContent = text; $('#builder-status').classList.toggle('is-error', error); }
  function updateControls() {
    $('#builder-undo').disabled = busy || !undo.length;
    $('#builder-redo').disabled = busy || !redo.length;
    $('#builder-save-state').textContent = t(dirty() ? 'builderUnsaved' : state?.page.id ? 'builderSaved' : 'builderNew');
    $('#builder-publish').disabled = busy || !can('publish');
  }
  function change(mutator, field = null) {
    if (busy) return;
    const before = snapshot();
    mutator();
    if (snapshot() === before) return;
    if (!field || editGroup !== field) { undo.push(before); if (undo.length > 60) undo.shift(); }
    editGroup = field; redo = []; updateControls();
  }
  function ask(key, callback) {
    if (busy || uploading) return;
    confirmAction = callback; $('#builder-confirm-copy').textContent = t(key); $('#builder-confirm-dialog').showModal();
  }
  $('#builder-confirm-yes').addEventListener('click', () => { const callback = confirmAction; confirmAction = null; $('#builder-confirm-dialog').close(); callback?.(); });
  function close() {
    if (busy || uploading) return;
    if (dirty()) ask('builderLeaveConfirm', () => { state = null; dialog.close(); });
    else { state = null; dialog.close(); }
  }
  $('#builder-close').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  window.addEventListener('beforeunload', event => { if (dialog.open && (dirty() || busy || uploading)) { event.preventDefault(); event.returnValue = ''; } });
  function initial(page) {
    return { schema: 1, theme: { surface: 'cream', accent: 'forest', width: 'narrow' }, blocks: page.assets.map(asset => ({ id: crypto.randomUUID(), type: asset.kind, asset_id: asset.id, text: '', translations: {}, align: 'left', space: 'normal' })) };
  }
  function load(page) {
    state = { page: { id: page.id, slug: page.slug, public_url: page.public_url }, title: page.title, description: page.description, translations: clone(page.translations || {}), document: clone(page.builder || initial(page)), version: page.builder_version };
    baseline = snapshot(); undo = []; redo = []; selected = state.document.blocks[0]?.id || null; editGroup = null;
    $('#builder-conflict-note').hidden = true; status(); render();
  }
  async function open(page) {
    if (page.content_type !== 'page' || !can('edit')) return;
    try { await PagePresets.load(); } catch (error) { message(error.message); return; }
    copyLanguage = 'es-MX'; $('#builder-content-language').value = copyLanguage; load(page); pane('stage');
    if (!dialog.open) dialog.showModal();
    if (matchMedia('(min-width:621px)').matches) $('#builder-page-title').focus({ preventScroll: true });
    else $('#builder-close').focus({ preventScroll: true });
    return true;
  }
  async function create() {
    if (!can('edit')) return;
    if (await open({ content_type: 'page', id: null, slug: null, public_url: '', title: '', description: '', assets: [], builder_version: 0 })) showTemplates();
  }
  function copy(block) { return copyLanguage === 'es-MX' ? block.text || '' : block.translations?.[copyLanguage] || block.text || ''; }
  function previewUrl(asset) { return `/api/assets/${encodeURIComponent(asset.id)}/preview?v=${encodeURIComponent(asset.current_version)}&workspace=${encodeURIComponent(me.workspace.id)}`; }
  function assetFor(block) { return libraryData.items.find(asset => asset.id === block.asset_id && !asset.deleted_at); }
  function documentNode(editable) {
    const doc = state.document, root = node('div', '', `builder-document surface-${doc.theme.surface} accent-${doc.theme.accent} width-${doc.theme.width}`);
    for (const block of doc.blocks) {
      const section = node('section', '', `builder-block align-${block.align} space-${block.space}${editable ? ' builder-selectable' : ''}`);
      section.dataset.blockId = block.id;
      if (block.type === 'preset') {
        const preset = PagePresets.get(block.preset_id);
        const content = PagePresets.render(preset, block.values, copyLanguage, slot => {
          const asset = libraryData.items.find(item => item.id === block.asset_ids[slot] && !item.deleted_at); return asset ? previewUrl(asset) : null;
        });
        if (editable) content.querySelectorAll('[data-preset-field]').forEach(field => {
          const key = field.dataset.presetField; field.contentEditable = 'plaintext-only'; field.spellcheck = true;
          field.setAttribute('role', 'textbox'); field.setAttribute('aria-label', t('presetField_' + preset.fields[key].label));
          field.addEventListener('pointerdown', () => { section.draggable = false; });
          field.addEventListener('focus', () => {
            selected = block.id; section.draggable = false;
            document.querySelectorAll('#builder-canvas [data-block-id]').forEach(el => el.setAttribute('aria-current', String(el.dataset.blockId === block.id)));
            renderOutline(); renderProperties();
          });
          field.addEventListener('click', event => { event.stopPropagation(); });
          field.addEventListener('keydown', event => { event.stopPropagation(); });
          field.addEventListener('beforeinput', event => { if (busy) event.preventDefault(); });
          field.addEventListener('input', () => {
            const value = field.textContent.slice(0, preset.fields[key].limit);
            change(() => { block.values[copyLanguage] ||= {}; block.values[copyLanguage][key] = value; }, block.id + ':' + key);
            if (field.textContent !== value) field.textContent = value;
            renderOutline(); renderProperties();
          });
          field.addEventListener('blur', () => { editGroup = null; section.draggable = true; });
        });
        section.append(content);
      } else if (block.type === 'heading' || block.type === 'text') section.append(node(block.type === 'heading' ? 'h2' : 'p', copy(block) || label(block.type)));
      else if (mediaKinds.includes(block.type)) {
        const asset = assetFor(block);
        if (!asset) section.append(node('p', t('builderMissingMedia')));
        else {
          const src = previewUrl(asset), type = block.type;
          let media;
          if (type === 'image') { media = document.createElement('img'); media.src = src; media.alt = copy(block) || asset.name; }
          else if (type === 'pdf') { media = document.createElement('a'); media.href = src; media.textContent = `PDF · ${asset.name}`; media.target = '_blank'; media.rel = 'noopener noreferrer'; }
          else {
            media = document.createElement(type); media.src = src + (asset.processing?.state === 'ready' ? '&variant=playback' : '');
            media.controls = true; media.preload = 'none'; if (type === 'video') media.setAttribute('playsinline', '');
          }
          if (type === 'video' || type === 'audio') {
            const wrapper = document.createElement('section'); wrapper.append(node('h2', asset.name), media); section.append(wrapper);
          } else section.append(media);
          if (copy(block)) section.append(node('p', copy(block), 'builder-caption'));
          if (asset.processing && asset.processing.state !== 'ready') section.append(processingStatus(asset));
        }
      } else if (block.type === 'button') {
        const link = node('a', copy(block), 'builder-link');
        // Saved links are validated by the server; unsaved input never becomes an executable URL.
        if (/^https?:\/\/[^\s\\<>"]+$/i.test(block.url) || /^\/q\/[A-Za-z0-9_-]+$/.test(block.url)) link.href = block.url;
        link.target = '_blank'; link.rel = 'noopener noreferrer'; section.append(link);
      } else if (block.type === 'divider') section.append(document.createElement('hr'));
      else if (block.type === 'qr') {
        const wrap = node('div', '', 'builder-qr'), image = document.createElement('img');
        if (state.page.id) {
          image.src = `/api/pages/${state.page.id}/builder-qr.svg?workspace=${encodeURIComponent(me.workspace.id)}`; image.alt = 'QR'; wrap.append(image);
        } else wrap.append(node('p', t('builderQrPending'), 'builder-qr-pending'));
        section.append(wrap, node('p', copy(block)));
      }
      if (editable) {
        section.tabIndex = 0; section.setAttribute('aria-label', blockLabel(block)); section.setAttribute('aria-current', String(selected === block.id));
        section.draggable = true;
        section.addEventListener('click', event => { event.preventDefault(); select(block.id); });
        section.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(block.id); } });
        section.addEventListener('dragstart', event => { event.dataTransfer.setData('application/x-qrveo-block', block.id); event.dataTransfer.effectAllowed = 'move'; });
      }
      root.append(section);
    }
    if (!doc.blocks.length) root.append(node('p', t('builderEmptyHint'), 'builder-empty'));
    return root;
  }
  function titleCopy(field) { return copyLanguage === 'es-MX' ? state[field] : state.translations[copyLanguage]?.[field] || ''; }
  function pageHeader() {
    const header = node('header', '', 'builder-page-header'); header.append(node('h1', titleCopy('title') || state.title), node('p', titleCopy('description') || state.description)); return header;
  }
  function renderCanvas() { $('#builder-canvas').replaceChildren(pageHeader(), documentNode(true)); renderOutline(); updateControls(); }
  function renderOutline() {
    const list = $('#builder-outline'); list.replaceChildren();
    for (const block of state.document.blocks) {
      const button = action(blockLabel(block) + (copy(block) ? ' · ' + copy(block).slice(0, 24) : ''), () => { select(block.id); $('#builder-properties').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
      button.type = 'button'; button.setAttribute('aria-pressed', String(selected === block.id)); list.append(button);
    }
  }
  function select(id) {
    selected = id; editGroup = null;
    document.querySelectorAll('#builder-canvas [data-block-id]').forEach(el => el.setAttribute('aria-current', String(el.dataset.blockId === id)));
    renderOutline(); renderProperties();
    if (matchMedia('(max-width:620px)').matches) pane('inspector');
  }
  function field(parent, name, key, value, callback, options = {}) {
    const id = 'builder-prop-' + name, label = node('label', options.label || t(key)); label.htmlFor = id;
    const input = document.createElement(options.tag || 'input'); input.id = id;
    if (options.choices) for (const [optionValue, optionKey] of options.choices) { const option = node('option', t(optionKey)); option.value = optionValue; input.append(option); }
    input.value = value;
    if (input.tagName === 'TEXTAREA') input.rows = 5;
    if (options.max) input.maxLength = options.max;
    input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => { change(() => callback(input.value), id); renderCanvas(); });
    input.addEventListener('blur', () => { editGroup = null; }); parent.append(label, input); return input;
  }
  function renderProperties() {
    const panel = $('#builder-properties'); panel.replaceChildren();
    const block = state.document.blocks.find(b => b.id === selected);
    if (!block) { panel.append(node('p', t('builderSelectHint'), 'library-note')); return; }
    panel.append(node('strong', blockLabel(block)));
    if (block.type === 'preset') {
      const preset = PagePresets.get(block.preset_id);
      for (const [key, metadata] of Object.entries(preset.fields)) field(panel, 'preset-' + key, 'builderText', block.values[copyLanguage]?.[key] || '', value => {
        block.values[copyLanguage] ||= {}; block.values[copyLanguage][key] = value;
      }, { tag: metadata.limit > 160 ? 'textarea' : 'input', max: metadata.limit, label: t('presetField_' + metadata.label) + (key.match(/\d+$/)?.[0] || '') });
      for (let slot = 0; slot < preset.image_count; slot++) {
        const asset = libraryData.items.find(item => item.id === block.asset_ids[slot] && !item.deleted_at);
        panel.append(node('p', asset?.name || (block.asset_ids[slot] ? t('builderMissingMedia') : t('presetImagePlaceholder', { number: slot + 1 })), 'library-note'));
        const button = action(t('presetReplaceImage', { number: slot + 1 }), () => chooseMedia('image', block.id, null, slot));
        button.type = 'button'; button.className = 'text-button'; panel.append(button);
      }
    } else if (block.type !== 'divider') field(panel, 'text', 'builderText', copyLanguage === 'es-MX' ? block.text || '' : block.translations?.[copyLanguage] || '', value => {
      if (copyLanguage === 'es-MX') block.text = value; else { block.translations ||= {}; block.translations[copyLanguage] = value; }
    }, { tag: block.type === 'text' ? 'textarea' : 'input', max: block.type === 'text' ? 4000 : 160 });
    if (block.type === 'button') { field(panel, 'url', 'builderUrlLabel', block.url || '', value => { block.url = value; }, { max: 2000 }); panel.append(node('p', t('builderUrlHint'), 'library-note')); }
    if (mediaKinds.includes(block.type)) {
      panel.append(node('p', assetFor(block)?.name || t('builderMissingMedia'), 'library-note'));
      const button = action(t('builderChangeMedia'), () => chooseMedia(block.type, block.id)); button.type = 'button'; button.className = 'text-button'; panel.append(button);
    }
    if (block.type === 'qr') panel.append(node('p', t('builderQrHint'), 'library-note'));
    field(panel, 'align', 'builderAlignment', block.align, value => { block.align = value; }, { tag: 'select', choices: [['left', 'builderLeft'], ['center', 'builderCenter'], ['right', 'builderRight']] });
    field(panel, 'space', 'builderSpacing', block.space, value => { block.space = value; }, { tag: 'select', choices: [['compact', 'builderCompact'], ['normal', 'builderNormal'], ['large', 'builderLarge']] });
    const actions = node('div', '', 'builder-block-actions');
    const index = state.document.blocks.indexOf(block);
    for (const [key, delta] of [['moveEarlier', -1], ['moveLater', 1]]) {
      const button = action(t(key), () => { change(() => { const blocks = state.document.blocks; [blocks[index], blocks[index + delta]] = [blocks[index + delta], blocks[index]]; }); renderCanvas(); renderProperties(); });
      button.type = 'button'; button.disabled = index + delta < 0 || index + delta >= state.document.blocks.length; actions.append(button);
    }
    const duplicate = action(t('builderDuplicate'), () => {
      if (state.document.blocks.length >= 60) return status(t('builderLimit'), true);
      change(() => { const item = clone(block); item.id = crypto.randomUUID(); state.document.blocks.splice(index + 1, 0, item); selected = item.id; }); renderCanvas(); renderProperties();
    }); duplicate.type = 'button'; actions.append(duplicate);
    const remove = action(t('builderDelete'), () => ask('builderDeleteConfirm', () => { change(() => { state.document.blocks.splice(index, 1); selected = state.document.blocks[index]?.id || state.document.blocks[index - 1]?.id || null; }); renderCanvas(); renderProperties(); }));
    remove.type = 'button'; actions.append(remove); panel.append(actions);
  }
  function render() {
    if (!state) return;
    $('#builder-page-title').value = titleCopy('title'); $('#builder-page-description').value = titleCopy('description');
    for (const key of ['surface', 'accent', 'width']) $('#builder-' + key).value = state.document.theme[key];
    renderCanvas(); renderProperties();
  }
  function add(type, before = null, asset = null) {
    if (busy) return;
    if (state.document.blocks.length >= 60) return status(t('builderLimit'), true);
    if (mediaKinds.includes(type) && !asset) return chooseMedia(type, null, before);
    change(() => { const block = makeBlock(type); if (asset) block.asset_id = asset.id; const index = state.document.blocks.findIndex(b => b.id === before); state.document.blocks.splice(index < 0 ? state.document.blocks.length : index, 0, block); selected = block.id; });
    status(); renderCanvas(); renderProperties(); pane('stage');
  }
  for (const type of kinds) {
    const button = action(label(type), () => add(type)); button.dataset.kind = type; button.type = 'button'; button.draggable = true;
    button.addEventListener('dragstart', event => { event.dataTransfer.setData('application/x-qrveo-kind', type); event.dataTransfer.effectAllowed = 'copy'; }); $('#builder-components').append(button);
  }
  const canvas = $('#builder-canvas');
  canvas.addEventListener('dragover', event => { if (!busy) event.preventDefault(); });
  canvas.addEventListener('drop', event => {
    event.preventDefault(); if (busy) return;
    const before = event.target.closest('[data-block-id]')?.dataset.blockId || null;
    const id = event.dataTransfer.getData('application/x-qrveo-block'), type = event.dataTransfer.getData('application/x-qrveo-kind');
    if (id && id !== before && state.document.blocks.some(b => b.id === id)) {
      change(() => { const blocks = state.document.blocks, index = blocks.findIndex(b => b.id === id); const [item] = blocks.splice(index, 1); const target = blocks.findIndex(b => b.id === before); blocks.splice(target < 0 ? blocks.length : target, 0, item); selected = id; }); renderCanvas(); renderProperties();
    } else if (kinds.includes(type)) add(type, before);
  });
  for (const [key, id] of [['title', 'builder-page-title'], ['description', 'builder-page-description']]) {
    $('#' + id).addEventListener('input', event => {
      change(() => { if (copyLanguage === 'es-MX') state[key] = event.target.value; else { state.translations[copyLanguage] ||= {}; state.translations[copyLanguage][key] = event.target.value; } }, id); renderCanvas();
    });
    $('#' + id).addEventListener('blur', () => { editGroup = null; });
  }
  for (const key of ['surface', 'accent', 'width']) $('#builder-' + key).addEventListener('change', event => { change(() => { state.document.theme[key] = event.target.value; }); renderCanvas(); });
  $('#builder-content-language').addEventListener('change', event => { copyLanguage = event.target.value; editGroup = null; render(); });
  $('#builder-device').addEventListener('change', event => { canvas.dataset.device = event.target.value; });
  $('#builder-undo').addEventListener('click', () => { if (!undo.length || busy) return; redo.push(snapshot()); state = JSON.parse(undo.pop()); editGroup = null; render(); });
  $('#builder-redo').addEventListener('click', () => { if (!redo.length || busy) return; undo.push(snapshot()); state = JSON.parse(redo.pop()); editGroup = null; render(); });
  const templates = [
    { id: 'product', key: 'builderProduct', surface: 'cream', accent: 'forest', sections: ['builderProductDetails', 'builderProductContact'] },
    { id: 'company', key: 'builderCompany', surface: 'white', accent: 'forest', sections: ['builderCompanyServices', 'builderCompanyContact'] },
    { id: 'event', key: 'builderEvent', surface: 'mint', accent: 'teal', sections: ['builderEventAgenda', 'builderEventLocation'] },
    { id: 'training', key: 'builderTraining', surface: 'white', accent: 'blue', sections: ['builderTrainingLessons', 'builderTrainingSupport'] },
    { id: 'menu', key: 'builderMenu', surface: 'cream', accent: 'teal', sections: ['builderMenuSpecials', 'builderMenuHours'] },
    { id: 'blank', key: 'builderBlank', surface: 'white', accent: 'forest', sections: [] }
  ];
  function applyTemplate(template) {
    const apply = () => {
      change(() => {
        const blocks = [];
        if (template.id !== 'blank') {
          const heading = makeBlock('heading'), paragraph = makeBlock('text');
          Object.assign(heading, BuilderCopy(template.key)); Object.assign(paragraph, BuilderCopy(template.key + 'Copy'));
          blocks.push(heading, paragraph);
          for (const key of template.sections) {
            const title = makeBlock('heading'), text = makeBlock('text');
            Object.assign(title, BuilderCopy(key)); Object.assign(text, BuilderCopy(key + 'Copy'));
            blocks.push(makeBlock('divider'), title, text);
          }
          const qr = makeBlock('qr'); qr.align = 'center'; blocks.push(qr);
        }
        state.document = { schema: 1, theme: { surface: template.surface, accent: template.accent, width: 'narrow' }, blocks };
        selected = blocks[0]?.id || null;
      });
      render(); pane('stage'); $('#builder-template-dialog').close();
    };
    if (state.document.blocks.length) ask('builderReplaceConfirm', apply); else apply();
  }
  function showTemplates() {
    if (busy || uploading || !state) return;
    const list = $('#builder-template-list'); list.replaceChildren();
    for (const template of templates) {
      const card = node('button', '', 'builder-template-card'); card.type = 'button'; card.dataset.template = template.id;
      const sample = node('div', '', `builder-template-sample surface-${template.surface} accent-${template.accent}`);
      sample.setAttribute('aria-hidden', 'true');
      sample.append(node('strong', t(template.key)), node('p', t(template.id === 'blank' ? 'builderBlankCopy' : template.key + 'Copy')));
      for (const key of template.sections) sample.append(node('span', t(key)));
      card.append(sample, node('strong', t(template.key)), node('span', t('builderUseTemplate')));
      card.addEventListener('click', () => applyTemplate(template)); list.append(card);
    }
    $('#builder-template-dialog').showModal();
  }
  $('#builder-templates').addEventListener('click', showTemplates);
  let insertBefore = null;
  function chooseMedia(type, id = null, before = null, slot = null) {
    mediaType = type; replacing = id; insertBefore = before; imageSlot = slot;
    $('#builder-media-search').value = ''; $('#builder-media-status').textContent = '';
    $('#builder-upload').accept = { image: 'image/png,image/jpeg,image/webp', video: 'video/mp4,video/webm', audio: 'audio/mpeg,audio/wav,audio/ogg', pdf: 'application/pdf' }[type];
    renderMedia(); $('#builder-media-dialog').showModal();
  }
  function renderMedia() {
    const list = $('#builder-media-list'); list.replaceChildren();
    const search = $('#builder-media-search').value.trim().toLocaleLowerCase(I18n.locale);
    for (const asset of libraryData.items.filter(a => !a.deleted_at && a.kind === mediaType && a.name.toLocaleLowerCase(I18n.locale).includes(search))) {
      const button = action('', () => {
        if (uploading) return;
        if (replacing) change(() => { const block = state.document.blocks.find(b => b.id === replacing); if (block?.type === 'preset') block.asset_ids[imageSlot] = asset.id; else if (block) block.asset_id = asset.id; }); else add(mediaType, insertBefore, asset);
        $('#builder-media-dialog').close(); renderCanvas(); renderProperties();
      }); button.className = 'builder-media-option'; button.type = 'button';
      if (asset.kind === 'image') { const image = document.createElement('img'); image.src = previewUrl(asset); image.alt = ''; image.loading = 'lazy'; button.append(image); }
      button.append(node('span', `${asset.name} · ${fileSize(asset.size)}`)); list.append(button);
    }
    if (!list.children.length) list.append(node('p', t('builderNoMedia'), 'library-note'));
  }
  $('#builder-media-search').addEventListener('input', renderMedia);
  $('#builder-media-dialog').addEventListener('cancel', event => { if (uploading) event.preventDefault(); });
  $('#builder-upload').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = ''; if (!file || uploading) return;
    const limit = 100 * 1024 * 1024;
    if (file.size > limit) { $('#builder-media-status').textContent = t('errorTooLarge'); return; }
    uploading = true; $('#builder-media-status').textContent = t('builderUploading');
    $('#builder-media-dialog').querySelectorAll('button,input').forEach(el => { el.disabled = true; });
    try {
      const mime = ({ 'audio/x-wav': 'audio/wav', 'audio/mp3': 'audio/mpeg' })[file.type] || file.type || 'application/octet-stream';
      const asset = await request('/api/assets', { method: 'POST', headers: { 'Content-Type': mime, 'X-File-Name': encodeURIComponent(file.name) }, body: file });
      libraryData.items.unshift(asset); $('#builder-media-status').textContent = t('builderUploaded'); renderMedia();
    } catch (error) { $('#builder-media-status').textContent = error.message; }
    finally { uploading = false; $('#builder-media-dialog').querySelectorAll('button,input').forEach(el => { el.disabled = false; }); }
  });
  $('#builder-preview').addEventListener('click', () => {
    const content = $('#builder-preview-content'); content.replaceChildren(pageHeader(), documentNode(false));
    content.dataset.device = $('#builder-device').value; $('#builder-preview-dialog').showModal();
  });
  async function persist(publish = false) {
    if (busy || uploading || !state) return;
    if (!state.title.trim()) { status(t('builderTitleRequired'), true); copyLanguage = 'es-MX'; $('#builder-content-language').value = copyLanguage; render(); pane('inspector'); $('#builder-page-title').focus(); return; }
    const payload = JSON.stringify({ title: state.title, description: state.description, translations: state.translations, document: state.document, expected_version: state.version, ...(!state.page.id ? { publish } : {}) });
    if (new Blob([payload]).size > 128 * 1024) { status(t('builderPayload'), true); return; }
    busy = true; status(t('builderSaving'));
    const disabled = [...dialog.querySelectorAll('button,input,textarea,select')].map(el => [el, el.disabled]); disabled.forEach(([el]) => { el.disabled = true; });
    try {
      const url = state.page.id ? `/api/pages/${state.page.id}/${publish ? 'builder-publish' : 'builder'}` : '/api/pages/builder';
      const page = await request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
      const language = copyLanguage, selection = selected; load(page); copyLanguage = language;
      if (state.document.blocks.some(block => block.id === selection)) selected = selection;
      render();
      const index = pages.findIndex(p => p.id === page.id); if (index >= 0) pages[index] = page;
      if (activePage?.id === page.id) activePage = page;
      status(t(publish ? 'builderPublished' : 'builderSaved'));
      refresh().catch(error => message(error.message));
    } catch (error) { status(error.message, true); $('#builder-conflict-note').hidden = error.code !== 'builderConflict'; }
    finally { busy = false; disabled.forEach(([el, value]) => { if (el.isConnected) el.disabled = value; }); updateControls(); }
  }
  $('#builder-save').addEventListener('click', () => persist(false));
  $('#builder-publish').addEventListener('click', () => ask('builderPublishConfirm', () => persist(true)));
  $('#builder-reload').addEventListener('click', () => ask('builderReloadConfirm', async () => { try { await refresh(); const page = pages.find(p => p.id === state.page.id); if (!page) throw new Error(t('errorPageNotFound')); load(page); } catch (error) { status(error.message, true); } }));
  I18n.subscribe(() => {
    $('#builder-components').querySelectorAll('[data-kind]').forEach(button => { button.textContent = label(button.dataset.kind); });
    if (dialog.open && state) render();
  });
  PagePresets.mount(preset => {
    if (!state || busy) return;
    if (state.document.blocks.length >= 60) return status(t('builderLimit'), true);
    const block = { id: crypto.randomUUID(), type: 'preset', preset_id: preset.id, values: PagePresets.defaults(preset), asset_ids: Array(preset.image_count).fill(null), align: preset.id === 'heading-center' ? 'center' : 'left', space: 'normal' };
    change(() => { state.document.blocks.push(block); selected = block.id; }); render(); pane('stage');
    const section = $('#builder-canvas').lastElementChild?.lastElementChild;
    const target = matchMedia('(min-width:621px)').matches ? section?.querySelector('[contenteditable]') : section;
    target?.focus();
  });
  window.PageBuilderUI = { open, create };
})();
