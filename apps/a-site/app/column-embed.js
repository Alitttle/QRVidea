(() => {
  const root = document.querySelector('.column-inline-player');
  const words = {
    'es-MX': ['Video anterior', 'Video siguiente', 'Página anterior', 'Página siguiente', 'Videos', 'Página', 'Cuenta de espectador'],
    en: ['Previous video', 'Next video', 'Previous page', 'Next page', 'Videos', 'Page', 'Viewer account'],
    'zh-CN': ['上一集', '下一集', '上一页', '下一页', '视频列表', '页码', '观众账户'],
  };
  if (root) {
    const $ = selector => root.querySelector(selector);
    const episodes = [...root.querySelectorAll('[data-column-episode]')];
    const size = 6;
    let current = 0, page = 0;
    const copy = () => words[window.I18n?.locale] || words['es-MX'];
    function renderList() {
      const labels = copy();
      const account=document.querySelector('[data-column-account]');
      if(account)account.textContent=labels[6];
      $('#column-episode-list').replaceChildren();
      episodes.slice(page * size, (page + 1) * size).forEach((episode, offset) => {
        const index = page * size + offset;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `${index + 1}. ${episode.querySelector('h2,h3')?.textContent || labels[4]}`;
        button.setAttribute('aria-pressed', String(index === current));
        button.onclick = () => select(index);
        $('#column-episode-list').append(button);
      });
      $('#column-episode-list').setAttribute('aria-label', labels[4]);
      ['#column-video-prev', '#column-video-next', '#column-list-prev', '#column-list-next'].forEach((id, index) => { $(id).textContent = labels[index]; });
      $('#column-video-position').textContent = `${current + 1} / ${episodes.length}`;
      $('#column-list-position').textContent = `${labels[5]} ${page + 1} / ${Math.ceil(episodes.length / size)}`;
      $('#column-video-prev').disabled = current === 0;
      $('#column-video-next').disabled = current === episodes.length - 1;
      $('#column-list-prev').disabled = page === 0;
      $('#column-list-next').disabled = (page + 1) * size >= episodes.length;
    }
    function select(index) {
      if (index < 0 || index >= episodes.length) return;
      episodes[current]?.querySelector('video')?.pause();
      current = index; page = Math.floor(current / size);
      episodes.forEach((episode, at) => { episode.hidden = at !== current; });
      renderList();
    }
    $('#column-video-prev').onclick = () => select(current - 1);
    $('#column-video-next').onclick = () => select(current + 1);
    $('#column-list-prev').onclick = () => { page--; renderList(); };
    $('#column-list-next').onclick = () => { page++; renderList(); };
    if (episodes.length) select(0); else root.hidden = true;
    window.I18n?.subscribe(() => { if (episodes.length) renderList(); });
  }
  if (window.parent === window) return;
  // Authentication opens separately; this frame polls the existing access rules and refreshes on approval/login.
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link && new URL(link.href, location.href).pathname.startsWith('/viewer/')) { link.target = '_blank'; link.rel = 'noopener'; }
  }, true);
  let frame;
  const resize = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => parent.postMessage({ type: 'qrveo-column-height', height: Math.ceil(document.body.getBoundingClientRect().height) + 32 }, location.origin));
  };
  new ResizeObserver(resize).observe(document.body);
  resize();
})();
