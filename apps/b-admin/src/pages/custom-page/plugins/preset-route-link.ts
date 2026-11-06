export const PRESET_ROUTE_CLASS = 'nav-list';
export const PRESET_ROUTE_LINK_ATTR = 'data-route-url';

/** 路由块绑定「信息采集」模板（点击块打开底部表单，与 polyv-viewer-form sheet 一致） */
export const PRESET_ROUTE_FORM_TEMPLATE_ID_ATTR = 'data-route-form-template-id';
export const PRESET_ROUTE_FORM_TEMPLATE_NAME_ATTR =
  'data-route-form-template-name';
export const PRESET_ROUTE_FORM_SCHEMA_ATTR = 'data-route-form-schema';

const splitClassName = (className: string) =>
  String(className || '')
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

export const componentHasClass = (
  comp: {
    getClasses?: () => string[];
    getAttributes?: () => Record<string, string>;
  } | null,
  className: string
): boolean => {
  if (!comp || !className) return false;

  const fromGetter =
    typeof comp.getClasses === 'function' ? comp.getClasses() : null;
  if (Array.isArray(fromGetter) && fromGetter.includes(className)) {
    return true;
  }

  const attrs =
    typeof comp.getAttributes === 'function' ? comp.getAttributes() : {};
  return splitClassName(attrs.class || '').includes(className);
};

export const findNearestRoutePresetComponent = (
  start: any,
  root: any
): any | null => {
  let current = start;
  while (current && current !== root) {
    if (componentHasClass(current, PRESET_ROUTE_CLASS)) {
      return current;
    }
    current = current.parent?.() ?? null;
  }
  return null;
};

export const buildPresetRouteRuntimeScript = () =>
  `<script>
(function () {
  function normalize(url) {
    if (!url) return '';
    var next = String(url).trim();
    if (!next) return '';
    return next;
  }

  document.addEventListener('click', function (event) {
    var routeNode = event.target && event.target.closest
      ? event.target.closest('.${PRESET_ROUTE_CLASS}')
      : null;
    if (!routeNode) return;
    var formTid = routeNode.getAttribute('${PRESET_ROUTE_FORM_TEMPLATE_ID_ATTR}');
    var formSchema = routeNode.getAttribute('${PRESET_ROUTE_FORM_SCHEMA_ATTR}');
    if (formTid && formSchema && window.__cpOpenRouteBoundViewerForm) {
      event.preventDefault();
      event.stopPropagation();
      window.__cpOpenRouteBoundViewerForm(routeNode);
      return;
    }
    var rawUrl = routeNode.getAttribute('${PRESET_ROUTE_LINK_ATTR}');
    var url = normalize(rawUrl);
    if (!url) return;
    event.preventDefault();
    window.location.href = url;
  });
})();
</script>`;
