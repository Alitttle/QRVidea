(() => {
  if (view !== 'dashboard') return;
  I18n.extend({
    'es-MX': {
      dbTitle:'Resumen de actividad', dbIntro:'El alcance de tu contenido y lo que necesita atención.',
      dbDefinitions:'Criterios del recuento', dbToday:'Indicadores de hoy', dbUtc:'Fechas y días en UTC', dbTodayPlays:'Reproducciones de hoy', dbTodayOpens:'Aperturas de hoy', dbTodayCompletion:'Finalización de hoy', dbTodaySubscriptions:'Nuevas suscripciones de hoy',
      dbYesterday:'Ayer, día completo: {value}', dbNoBaseline:'Sin datos comparables de ayer', dbRange:'Periodo', dbMetric:'Métrica', db7:'Últimos 7 días', db30:'Últimos 30 días', dbCustom:'Personalizado', dbStart:'Desde', dbEnd:'Hasta', dbApply:'Aplicar',
      dbTrend:'Tendencia de actividad', dbReport:'Ver informe', dbInteractions:'Visitas y reproducción', dbJourneyNote:'Son eventos, no visitantes únicos. Una visita puede reproducir varios videos; no es un embudo de conversión.',
      dbCompleted:'Finalizaciones', dbMinutes:'Minutos vistos', dbResponses:'Respuestas recibidas', dbSubscriptions:'Suscripciones conservadas', dbErrors:'Sesiones con error', dbPending:'Solicitudes pendientes · total', dbReview:'Revisar',
      dbRetainedNote:'Respuestas y suscripciones conservadas del periodo. Cancelar una suscripción elimina su registro del recuento.',
      dbDaily:'Ver datos diarios', dbDate:'Fecha UTC', dbInventory:'Contenido del espacio', dbQr:'Gestionar códigos QR', dbTop:'Contenido más visto del periodo', dbTopEmpty:'Todavía no hay visitas en este periodo. Publica una página y comparte su QR.',
      dbEmpty:'Sin actividad registrada en este periodo. Las comprobaciones de tu propio equipo no cuentan como visitas.', dbMissing:'Los días anteriores al inicio del seguimiento se muestran sin datos. Sin reproducciones, la tasa no se calcula.',
      dbScope:'{start} – {end} · UTC', dbTotal:'{value} · {metric}', dbFresh:'Actualizado: {date}', dbLoading:'Actualizando el resumen…', dbFailed:'No se pudo actualizar el resumen. Pulsa Actualizar para reintentar.', dbPrevious:'Se conservan los datos del periodo indicado.', dbOpenNote:'Incluye enlaces y QR; no distingue el origen de la visita.', dbNoPlays:'Sin reproducciones, no hay tasa de finalización.', dbRangeError:'Elige hasta 90 días dentro del último año, sin fechas futuras.', dbTodayNote:'Hoy hasta la última actualización; comparación con ayer completo.'
    },
    en: {
      dbTitle:'Activity overview', dbIntro:'How your content is reaching people, and what needs attention.',
      dbDefinitions:'Counting definitions', dbToday:'Today’s metrics', dbUtc:'Dates and days use UTC', dbTodayPlays:'Today’s video plays', dbTodayOpens:'Today’s page opens', dbTodayCompletion:'Today’s completion rate', dbTodaySubscriptions:'New subscriptions today',
      dbYesterday:'Yesterday, full day: {value}', dbNoBaseline:'No comparable data for yesterday', dbRange:'Period', dbMetric:'Metric', db7:'Last 7 days', db30:'Last 30 days', dbCustom:'Custom', dbStart:'From', dbEnd:'To', dbApply:'Apply',
      dbTrend:'Activity trend', dbReport:'Full report', dbInteractions:'Visits and playback', dbJourneyNote:'Event counts, not unique visitors. One visit may play several videos; this is not a conversion funnel.',
      dbCompleted:'Completions', dbMinutes:'Minutes watched', dbResponses:'Form responses', dbSubscriptions:'Retained subscriptions', dbErrors:'Sessions with errors', dbPending:'Pending applications · all', dbReview:'Review',
      dbRetainedNote:'Retained responses and subscriptions created in this period. Unsubscribing removes that subscription from the count.',
      dbDaily:'View daily data', dbDate:'Date UTC', dbInventory:'Workspace content', dbQr:'Manage QR codes', dbTop:'Most viewed content in this period', dbTopEmpty:'No visits in this period yet. Publish a page and share its QR.',
      dbEmpty:'No activity recorded in this period. Checks by your own team are excluded from visits.', dbMissing:'Days before tracking began have no data. Completion rate is unavailable when there are no plays.',
      dbScope:'{start} – {end} · UTC', dbTotal:'{value} · {metric}', dbFresh:'Updated: {date}', dbLoading:'Updating overview…', dbFailed:'Could not update the overview. Select Refresh to try again.', dbPrevious:'The displayed period’s previous data is retained.', dbOpenNote:'Includes links and QR opens; visit sources are not distinguished.', dbNoPlays:'No completion rate until a video is played.', dbRangeError:'Choose up to 90 days within the last year, without future dates.', dbTodayNote:'Today so far, compared with yesterday’s full day.'
    },
    'zh-CN': {
      dbTitle:'数据概览', dbIntro:'了解内容的传播表现，及时处理需要关注的事项。',
      dbDefinitions:'统计口径', dbToday:'今日指标', dbUtc:'日期与日统计统一使用 UTC', dbTodayPlays:'今日视频播放', dbTodayOpens:'今日页面访问', dbTodayCompletion:'今日视频完播率', dbTodaySubscriptions:'今日新增订阅',
      dbYesterday:'昨日全天：{value}', dbNoBaseline:'昨日暂无可比统计', dbRange:'统计周期', dbMetric:'统计指标', db7:'近 7 天', db30:'近 30 天', dbCustom:'自定义', dbStart:'开始日期', dbEnd:'结束日期', dbApply:'应用',
      dbTrend:'内容访问趋势', dbReport:'完整数据报告', dbInteractions:'访问与播放表现', dbJourneyNote:'统计事件次数，并非去重访客数。同一次访问可播放多个视频，因此不作为访客转化漏斗。',
      dbCompleted:'视频完播', dbMinutes:'观看分钟', dbResponses:'信息采集记录', dbSubscriptions:'保留的订阅', dbErrors:'播放异常会话', dbPending:'全部待审核申请', dbReview:'去审核',
      dbRetainedNote:'按创建时间统计周期内仍保留的采集及订阅记录；取消订阅后，订阅计数会回落。',
      dbDaily:'查看每日数据', dbDate:'日期 UTC', dbInventory:'工作区内容', dbQr:'管理二维码', dbTop:'本期热门内容', dbTopEmpty:'本期还没有访问记录。发布页面后分享二维码，即可开始积累数据。',
      dbEmpty:'本期暂无活动记录，工作区成员自行查看不计入访问。', dbMissing:'统计启用前的日期没有数据；没有播放时，完播率不计算。',
      dbScope:'{start} 至 {end} · UTC', dbTotal:'{value} · {metric}', dbFresh:'更新于：{date}', dbLoading:'正在更新概览…', dbFailed:'概览更新失败，请点击刷新重试。', dbPrevious:'仍保留标注周期的上次数据。', dbOpenNote:'包括扫码与链接打开，暂不区分访问来源。', dbNoPlays:'尚无视频播放，不计算完播率。', dbRangeError:'请选择最近一年内、不超过 90 天且不含未来日期的区间。', dbTodayNote:'今日为截至更新时间的累计，昨日为全天统计。'
    }
  });
  let data = null, loading = false;
  const integer = v => new Intl.NumberFormat(I18n.locale).format(v);
  const decimal = v => new Intl.NumberFormat(I18n.locale, { maximumFractionDigits: 1 }).format(v);
  const percent = v => v === null ? '—' : new Intl.NumberFormat(I18n.locale, { style: 'percent', maximumFractionDigits: 1 }).format(v);
  const rate = day => day.plays ? day.completions / day.plays : null;
  const metricKeys = { plays: 'analyticsPlays', opens: 'analyticsOpens', completion: 'analyticsCompletionRate' };
  const dayLabel = value => new Intl.DateTimeFormat(I18n.locale, { month:'short', day:'numeric', timeZone:'UTC' }).format(new Date(value + 'T00:00:00Z'));
  const form = $('#db-filters');
  function kpis() {
    const definitions = [
      ['dbTodayPlays', d => d.available ? integer(d.plays) : '—'],
      ['dbTodayOpens', d => d.available ? integer(d.opens) : '—'],
      ['dbTodayCompletion', d => d.available ? percent(rate(d)) : '—'],
      ['dbTodaySubscriptions', d => integer(d.subscriptions)]
    ];
    $('#db-kpis').replaceChildren(...definitions.map(([label, value], index) => {
      const item = node('article', '', 'db-kpi');
      item.append(node('span', t(label)), node('strong', data ? value(data.today) : '—'));
      item.append(node('small', data ? (index === 3 || data.yesterday.available ? t('dbYesterday', { value: value(data.yesterday) }) : t('dbNoBaseline')) : t('loading')));
      if (index === 1) item.title = t('dbOpenNote');
      if (index === 2) item.title = t('dbNoPlays');
      if (index === 3) item.title = t('dbRetainedNote');
      return item;
    }));
    $('#db-kpis').title = t('dbTodayNote');
    $('#db-kpis').setAttribute('aria-busy', String(loading));
  }
  function chart() {
    if (!data) return;
    const metric = $('#db-metric').value;
    const values = data.daily.map(day => !day.available ? null : metric === 'completion' ? rate(day) : day[metric]);
    const maximum = Math.max(0, ...values.filter(v => v !== null));
    // Integer count ticks; don't draw fractional video plays on sparse accounts.
    const raw = Math.max(1, Math.ceil((maximum + 1) / 3));
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].find(n => n * power >= raw && Number.isInteger(n * power)) * power;
    const chartRoot = $('#db-chart');
    Charts.line(chartRoot, {
      labels: data.daily.map(day => dayLabel(day.day)), series: [{ name: t(metricKeys[metric]), values }],
      format: metric === 'completion' ? percent : integer, height: 185,
      ariaLabel: `${t(metricKeys[metric])}, ${t('dbScope', data)}`,
      yTicks: metric === 'completion' ? [0, .25, .5, .75, 1] : [0, step, step * 2, step * 3]
    });
    const total = metric === 'completion' ? percent(rate(data.totals)) : integer(data.totals[metric]);
    $('#db-chart-total').textContent = t('dbTotal', { value: total, metric: t(metricKeys[metric]) });
    $('#db-period').textContent = t('dbScope', data);
    $('#db-chart-note').textContent = (data.totals.plays || data.totals.opens ? '' : t('dbEmpty') + ' ') + t('dbMissing');
    $('#db-daily').replaceChildren(...data.daily.map(day => {
      const row = document.createElement('tr');
      for (const v of [day.day, ...['opens', 'plays', 'completions'].map(k => day.available ? integer(day[k]) : '—')]) row.append(node('td', v));
      return row;
    }));
  }
  function render() {
    kpis();
    if (!data) return;
    $('#db-updated').textContent = t('dbFresh', { date: new Intl.DateTimeFormat(I18n.locale, { dateStyle:'short', timeStyle:'short', timeZone:'UTC' }).format(new Date(data.as_of * 1000)) });
    chart();
    const totals = data.totals;
    $('#db-events-period').textContent = t('dbScope', data);
    const max = Math.max(1, totals.opens, totals.plays, totals.completions);
    $('#db-journey').replaceChildren(...[['analyticsOpens', 'opens'], ['analyticsPlays', 'plays'], ['dbCompleted', 'completions']].map(([key, metric]) => {
      const row = node('div', '', 'db-event');
      const label = node('div', '', 'db-event-label'); label.append(node('span', t(key)), node('strong', integer(totals[metric])));
      const track = node('div', '', 'db-event-track'); const fill = node('div'); fill.style.width = `${totals[metric] / max * 100}%`; track.append(fill); track.setAttribute('aria-hidden', 'true');
      row.append(label, track); return row;
    }));
    const retained = $('#db-retained'); retained.replaceChildren();
    for (const [label, value] of [['dbMinutes', decimal(totals.watched_ms / 60000)], ['dbErrors', integer(totals.errors)], ['dbResponses', integer(totals.responses)], ['dbSubscriptions', integer(totals.subscriptions)]]) {
      const cell = node('div'); cell.append(node('dt', t(label)), node('dd', value)); retained.append(cell);
    }
    retained.title = t('dbRetainedNote');
    if (data.pending_requests !== null && me.kind === 'registered') {
      const cell = node('div'); const link = node('a', `${integer(data.pending_requests)} · ${t('dbReview')}`); link.href = '/audience?pane=review';
      const value = node('dd'); value.append(link); cell.append(node('dt', t('dbPending')), value); retained.append(cell);
    }
    const ranking = $('#db-ranking'); ranking.replaceChildren();
    const rows = data.ranking.filter(row => row.plays || row.opens);
    if (!rows.length) ranking.append(node('p', t('dbTopEmpty'), 'library-note'));
    else {
      const head = node('div', '', 'db-rank db-rank-head'); head.append(node('span', t('dbInventory')), node('span', t('analyticsOpens')), node('span', t('analyticsPlays'))); ranking.append(head);
      for (const item of rows) {
        const row = node('div', '', 'db-rank');
        const link = node('a', item.title);
        // Management routes already resolve the content's true editor and permissions.
        link.href = (item.content_type === 'album' ? '/albums' : item.content_type === 'column' ? '/columns' : '/pages') + '?edit=' + encodeURIComponent(item.id);
        const cell = node('div'); cell.append(link); if (item.archived_at) cell.append(node('small', t('tuArchived')));
        row.append(cell, node('span', integer(item.opens)), node('span', integer(item.plays))); ranking.append(row);
      }
    }
  }
  function range() {
    const today = new Date().toISOString().slice(0, 10);
    const start = new Date(today + 'T00:00:00Z'); start.setUTCDate(start.getUTCDate() - 364);
    const earliest = start.toISOString().slice(0, 10);
    for (const id of ['#db-start', '#db-end']) { $(id).min = earliest; $(id).max = today; }
    if ($('#db-range').value !== 'custom') {
      start.setTime(Date.parse(today + 'T00:00:00Z')); start.setUTCDate(start.getUTCDate() - Number($('#db-range').value) + 1);
      $('#db-start').value = start.toISOString().slice(0, 10); $('#db-end').value = today;
    }
    $('#db-custom').hidden = $('#db-range').value !== 'custom';
    $('#db-custom').disabled = $('#db-custom').hidden;
  }
  function controls() {
    $('#db-refresh').disabled = loading;
    form.querySelectorAll('input,select,button').forEach(el => { el.disabled = loading; });
    $('#db-custom').disabled = loading || $('#db-custom').hidden;
    $('#db-kpis').setAttribute('aria-busy', String(loading));
  }
  async function load() {
    if (!me || loading) return;
    range();
    const start = $('#db-start').value, end = $('#db-end').value;
    if (!start || !end || start > end || start < $('#db-start').min || end > $('#db-end').max || (Date.parse(end) - Date.parse(start)) / 86400000 >= 90) {
      $('#db-status').textContent = t('dbRangeError'); return;
    }
    loading = true; controls(); $('#db-status').classList.remove('is-error'); $('#db-status').textContent = t('dbLoading');
    try {
      data = await request('/api/dashboard?' + new URLSearchParams({ start, end }));
      render(); $('#db-status').textContent = '';
    } catch (error) {
      $('#db-status').textContent = t('dbFailed') + ' ' + error.message + (data ? ' ' + t('dbPrevious') : '');
      $('#db-status').classList.add('is-error');
    } finally { loading = false; controls(); }
  }
  $('#db-refresh').addEventListener('click', load);
  $('#db-range').addEventListener('change', () => { range(); if ($('#db-range').value !== 'custom') load(); });
  $('#db-metric').addEventListener('change', chart);
  form.addEventListener('submit', event => { event.preventDefault(); load(); });
  window.addEventListener('qrveo-ready', load);
  I18n.subscribe(render);
  range(); kpis();
  if (me) load();
})();
