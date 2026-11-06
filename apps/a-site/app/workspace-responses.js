/* Workspace entry reuses the same inbox as each page editor. */
(() => {
  I18n.extend({
    'es-MX': {responseInbox: 'Bandeja de respuestas'},
    en: {responseInbox: 'Response inbox'},
    'zh-CN': {responseInbox: '采集记录汇总'},
  });
  const control = document.querySelector('#workspace-response-open');
  const open = () => ResponseManager.open({scope: 'workspace', workspaceId: me.workspace.id,
    title: me.workspace.name, getLocale: () => I18n.locale});
  control.addEventListener('click', open);
  window.addEventListener('qrveo-ready', () => {
    if (view !== 'audience' || me?.kind !== 'registered' || !can('manage_content')) return;
    control.hidden = false;
    if (new URLSearchParams(location.search).get('responses') === '1') open();
  });
})();
