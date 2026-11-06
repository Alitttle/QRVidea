(() => {
  const categories = ['标题', '正文', '图片', '导航', '底部导航', '分割线', '视频', '专栏', '分类', '信息采集', '二维码'];
  let catalogue = [], pending = null, active = '标题', insert;
  const name = preset => preset.names[I18n.locale] || preset.name;
  const get = id => catalogue.find(preset => preset.id === id);
  function defaults(preset) {
    return Object.fromEntries(['es-MX', 'en', 'zh-CN'].map(language => [language, Object.fromEntries(Object.entries(preset.fields).map(([key, field]) => [key, field.default[language]]))]));
  }
  function render(preset, values, language, imageUrl = () => null) {
    const root = document.createElement('div'); root.className = 'preset-content';
    // Only this bundled catalogue supplies HTML. Customer text never reaches innerHTML.
    root.innerHTML = preset.html;
    root.querySelectorAll('[data-preset-field]').forEach(field => {
      const key = field.dataset.presetField;
      field.textContent = values[language]?.[key] || values['es-MX']?.[key] || '';
    });
    root.querySelectorAll('[data-preset-image]').forEach(image => {
      const src = imageUrl(Number(image.dataset.presetImage)); if (src) image.src = src;
    });
    return root;
  }
  function renderPanel() {
    const tabs = $('#preset-tabs'), list = $('#preset-list'); tabs.replaceChildren(); list.replaceChildren();
    for (const category of categories) {
      const tab = node('button', t('presetTab_' + category), 'preset-tab'); tab.type = 'button';
      tab.id = 'preset-tab-' + categories.indexOf(category); tab.dataset.category = category; tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(active === category)); tab.setAttribute('aria-controls', 'preset-list'); tab.tabIndex = active === category ? 0 : -1;
      tab.addEventListener('click', () => { active = category; renderPanel(); $('#preset-tab-' + categories.indexOf(active)).focus(); });
      tab.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault(); const index = categories.indexOf(active);
        active = categories[event.key === 'Home' ? 0 : event.key === 'End' ? categories.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + categories.length) % categories.length];
        renderPanel(); $('#preset-tab-' + categories.indexOf(active)).focus();
      }); tabs.append(tab);
    }
    list.setAttribute('aria-labelledby', 'preset-tab-' + categories.indexOf(active));
    for (const preset of catalogue.filter(item => item.category === active)) {
      const card = node('button', '', 'preset-card'); card.type = 'button'; card.dataset.presetId = preset.id;
      const shell = node('div', '', 'preview-shell'), canvas = render(preset, defaults(preset), I18n.locale);
      canvas.classList.add('preview-canvas'); canvas.setAttribute('aria-hidden', 'true'); shell.append(canvas);
      card.append(shell, node('p', name(preset), 'caption'));
      card.addEventListener('click', () => insert?.(preset)); list.append(card);
    }
    if (!list.children.length) list.append(node('p', t('presetNotReady'), 'preset-empty library-note'));
    $('#preset-status').textContent = '';
    $('#preset-retry').hidden = true;
  }
  async function load() {
    if (catalogue.length) return;
    if (!pending) pending = (async () => {
      const response = await fetch('/presets.json'); if (!response.ok) throw new Error(t('presetLoadError'));
      catalogue = await response.json(); renderPanel();
    })().catch(error => { pending = null; $('#preset-status').textContent = t('presetLoadError'); $('#preset-retry').hidden = false; throw error; });
    return pending;
  }
  $('#preset-retry').addEventListener('click', () => load().catch(() => {}));
  I18n.subscribe(() => { if (catalogue.length) renderPanel(); });
  window.PagePresets = { get, name, defaults, render, load, mount(callback) { insert = callback; load().catch(() => {}); } };
})();
