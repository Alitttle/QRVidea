(() => {
  if (view !== 'analytics') return;
  let data = null, applied = null, loading = false, generation = 0;
  const form = $('#analytics-filters');
  const number = value => new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 0 }).format(value);
  const decimal = value => new Intl.NumberFormat(I18n.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
  const dateLabel = value => new Intl.DateTimeFormat(I18n.locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
  function status(text, error = false) {
    $('#analytics-status').textContent = text; $('#analytics-status').classList.toggle('is-error', error);
  }
  function controls() {
    form.querySelectorAll('input, select, button').forEach(element => { element.disabled = loading; });
    $('#analytics-export').disabled = loading || !data?.ranking_count || !applied;
    $('#analytics-more').disabled = loading;
    $('#analytics-results').setAttribute('aria-busy', String(loading));
  }
  function query() {
    return new URLSearchParams({ start: $('#analytics-start').value, end: $('#analytics-end').value,
      page_id: $('#analytics-page').value, sort: $('#analytics-sort').value });
  }
  function render() {
    if (!data) return;
    const totals = data.totals;
    const summary = $('#analytics-summary'); summary.replaceChildren();
    for (const [label, value] of [
      ['analyticsPlays', number(totals.plays)], ['analyticsOpens', number(totals.opens)],
      ['analyticsMinutes', decimal(totals.watched_ms / 60000)],
      ['analyticsCompletionRate', totals.plays ? new Intl.NumberFormat(I18n.locale, { style: 'percent', maximumFractionDigits: 1 }).format(totals.completions / totals.plays) : '—']
    ]) {
      const item = node('div', '', 'analytics-stat'); item.append(node('span', t(label)), node('strong', value)); summary.append(item);
    }
    $('#analytics-period').textContent = t('analyticsPeriod', { start: data.start, end: data.end });
    const since = new Intl.DateTimeFormat(I18n.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(data.started_at * 1000));
    $('#analytics-since').textContent = t('analyticsSince', { date: since });
    $('#analytics-errors').textContent = t('analyticsErrorCount', { count: number(totals.errors), complete: number(totals.completions) });
    const selected = $('#analytics-page').value;
    $('#analytics-page').replaceChildren(new Option(t('analyticsAllContent'), ''), ...data.page_options.map(row => new Option(row.title, row.id)));
    $('#analytics-page').value = selected;
    const bars = $('#analytics-bars'); bars.replaceChildren();
    const max = Math.max(1, Math.ceil(Math.max(...data.daily.map(day => day.plays)) * 1.15));
    $('#analytics-chart-max').textContent = number(max);
    $('#analytics-no-plays').hidden = Boolean(totals.plays);
    data.daily.forEach(day => {
      const column = node('div', '', 'analytics-bar-slot');
      const bar = document.createElement('button'); bar.type = 'button'; bar.className = 'analytics-bar';
      bar.style.setProperty('--bar-height', `${day.plays / max * 100}%`);
      const label = t(day.available ? 'analyticsDayValue' : 'analyticsDayUnavailable', { date: day.day, count: number(day.plays) });
      bar.setAttribute('aria-label', label); bar.title = label;
      bar.addEventListener('focus', () => { $('#analytics-chart-value').textContent = label; });
      bar.addEventListener('pointerenter', () => { $('#analytics-chart-value').textContent = label; });
      column.append(bar); bars.append(column);
    });
    $('#analytics-chart-value').textContent = t('analyticsChartHint');
    const indices = [...new Set([0, Math.floor((data.daily.length - 1) / 2), data.daily.length - 1])];
    $('#analytics-chart-dates').replaceChildren(...indices.map(i => node('span', dateLabel(data.daily[i].day))));
    const ranking = $('#analytics-ranking'); ranking.replaceChildren();
    if (!data.ranking.length) ranking.append(node('p', t('analyticsEmpty'), 'analytics-empty'));
    data.ranking.forEach(row => {
      const article = node('article', '', 'analytics-rank-row');
      const link = node('a', row.title); link.href = (row.content_type === 'album' ? '/albums' : row.content_type === 'column' ? '/columns' : '/pages') + '?edit=' + encodeURIComponent(row.id);
      article.append(link);
      const stats = node('dl', '', 'analytics-rank-stats');
      for (const [label, value] of [['analyticsPlays', number(row.plays)], ['analyticsOpens', number(row.opens)], ['analyticsMinutes', decimal(row.watched_ms / 60000)]]) {
        const cell = node('div', ''); cell.append(node('dt', t(label)), node('dd', value)); stats.append(cell);
      }
      article.append(stats); ranking.append(article);
    });
    $('#analytics-ranking-count').textContent = t('analyticsRankingCount', { count: number(data.ranking_count) });
    $('#analytics-more').hidden = data.next_offset === null;
    const rows = $('#analytics-daily-rows'); rows.replaceChildren();
    for (const day of data.daily) {
      const row = document.createElement('tr');
      const values = day.available ? [number(day.opens), number(day.plays), decimal(day.watched_ms / 60000), number(day.completions), number(day.errors)] : Array(5).fill('—');
      for (const value of [day.day, ...values]) row.append(node('td', value));
      rows.append(row);
    }
    controls();
  }
  async function load(more = false) {
    if (loading || !me) return;
    loading = true; controls(); status(t('analyticsLoading'));
    const serial = ++generation;
    const params = more ? new URLSearchParams(applied) : query();
    if (more) params.set('offset', data.next_offset);
    try {
      const result = await request('/api/analytics?' + params);
      if (serial !== generation) return;
      if (more) result.ranking = [...data.ranking, ...result.ranking];
      data = result; applied = new URLSearchParams(params); applied.delete('offset');
      $('#analytics-results').hidden = false;
      render(); status(t('analyticsUpdated'));
    } catch (error) {
      // Keep the previous applied period visible and its export bound to that period.
      status(error.message + (data ? ' ' + t('analyticsPrevious') : ''), true);
    } finally { loading = false; controls(); }
  }
  form.addEventListener('submit', event => { event.preventDefault(); load(); });
  $('#analytics-more').addEventListener('click', () => load(true));
  $('#analytics-export').addEventListener('click', async () => {
    if (!applied || loading) return;
    loading = true; controls(); status(t('analyticsExporting'));
    try {
      const response = await fetch('/api/analytics.csv?' + applied, { headers: { 'X-Workspace-ID': me.workspace.id } });
      if (!response.ok) { const error = await response.json(); throw new Error(t(error.code || 'errorGeneric')); }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = `qrvidea-${data.start}-${data.end}.csv`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000); status(t('analyticsExported'));
    } catch (error) { status(error.name === 'TypeError' ? t('errorConnection') : error.message || t('errorConnection'), true); }
    finally { loading = false; controls(); }
  });
  const today = new Date().toISOString().slice(0, 10);
  const start = new Date(today + 'T00:00:00Z'); start.setUTCDate(start.getUTCDate() - 29);
  $('#analytics-start').value = start.toISOString().slice(0, 10); $('#analytics-end').value = today;
  for (const id of ['#analytics-start', '#analytics-end']) $(id).max = today;
  window.addEventListener('qrveo-ready', () => load());
  I18n.subscribe(() => { render(); if (!loading) status(''); });
  if (me) load();
})();
