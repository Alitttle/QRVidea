import grapesjs from "grapesjs";
import zhPack from "grapesjs/locale/zh.js";
import esPack from "grapesjs/locale/es.js";
import { localMediaPlugin } from "./adapters/components";
import {
  createCustomRte,
  richTextEditorPlugin,
  richTextCanvasStyles,
  rteState,
  execCommand,
  saveSelection,
  startToolbarInteraction,
  endToolbarInteraction,
} from "./reference/pages/custom-page/plugins/rich-text-editor";
import { polyvAudioPlugin } from "./reference/pages/custom-page/plugins/audio";
import {
  polyvCarouselPlugin,
  CAROUSEL_CSS,
} from "./reference/pages/custom-page/plugins/carousel";
import {
  polyvVideoWidgetsPlugin,
  VIDEO_WIDGET_CSS,
} from "./reference/pages/custom-page/plugins/video-widgets";
import { polyvPdfPlugin } from "./reference/pages/custom-page/plugins/pdf";
import {
  bindBottomNavClickEvents,
  getActivePageContainer,
} from "./reference/pages/custom-page/plugins/multi-page-nav";
import { BOTTOM_NAV_LAYOUT_CSS } from "./reference/pages/custom-page/tools/bottom-nav-layout-css";
import { sanitizeGjsProjectData } from "./reference/pages/custom-page/tools/sanitize-gjs-project-data";

declare const I18n: any;
const zh = (zhPack as any).default || zhPack;
const es = (esPack as any).default || esPack;
const styleLabels = {
  "font-family": ["Tipografía", "字体"],
  "font-size": ["Tamaño de letra", "字号"],
  "font-weight": ["Grosor", "字重"],
  color: ["Color", "文字颜色"],
  "line-height": ["Interlineado", "行高"],
  "text-align": ["Alineación", "文字对齐"],
  display: ["Disposición", "布局"],
  width: ["Ancho", "宽度"],
  "max-width": ["Ancho máximo", "最大宽度"],
  height: ["Alto", "高度"],
  margin: ["Margen exterior", "外边距"],
  padding: ["Margen interior", "内边距"],
  border: ["Borde", "边框"],
  "border-radius": ["Esquinas", "圆角"],
  "background-color": ["Color de fondo", "背景色"],
  "background-image": ["Imagen de fondo", "背景图片"],
  opacity: ["Opacidad", "不透明度"],
  top: ["Superior", "上"],
  right: ["Derecha", "右"],
  bottom: ["Inferior", "下"],
  left: ["Izquierda", "左"],
};
for (const [locale, offset] of [
  [es, 0],
  [zh, 1],
] as const) {
  locale.styleManager.properties = {
    ...locale.styleManager.properties,
    ...Object.fromEntries(
      Object.entries(styleLabels).map(([key, labels]) => [key, labels[offset]])
    ),
  };
}
const $ = (selector: string) => document.querySelector(selector) as any;
const words = {
  categoryDisplay:['Vista de categoría','Category display','分类显示设置'],
  categoryPageSize:['Contenidos por página','Items per page','每页内容数'],
  categoryChildren:['Subcategorías','Subcategories','子分类'],
  categoryInclude:['Incluir subcategorías','Include subcategories','显示子分类'],
  categoryOnly:['Solo esta categoría','This category only','仅显示本级'],
  categoryDisplayHint:['La vista previa permite abrir subcategorías y mostrar más contenido. Ocultar subcategorías no cambia sus permisos.','Preview lets you expand subcategories and show more content. Hiding subcategories does not change access permissions.','点击预览可展开子分类和显示更多内容。隐藏子分类不会改变其访问权限。'],
  videoOptions:['Opciones de video','Video options','视频设置'],
  videoSaveFirst:['Guarda el borrador antes de configurar este video.','Save this draft before configuring the video.','请先保存草稿，再设置此视频。'],
  columnBindingHint: [
    'La vista previa reproduce el canal con paginación. El contenido y los permisos siguen la última publicación del canal.',
    'Preview plays the channel with pagination. Videos and access rules follow the latest channel publication.',
    '点击预览可在页面内播放并分页选集。视频内容及观看权限随专栏最新发布版本更新。',
  ],
  categoryBindingHint: [
    'Este bloque se actualiza desde Gestión de contenido → Categorías al guardar. Edita allí los nombres, las portadas y el contenido; vuelve a publicar para actualizar la página pública.',
    'This block refreshes from Content management → Categories when saved. Edit names, covers and content there; republish to update the public page.',
    '此区块在保存时按“内容管理 → 内容分类”更新。名称、封面及关联内容请在那里修改，再重新发布聚合页。',
  ],
  back: ["Páginas y QR", "Pages and QR", "聚合页管理"],
  pageTitle: ["Nombre de la página", "Page name", "页面名称"],
  templates: ["Plantillas", "Templates", "整页模板"],
  preview: ["Vista previa", "Preview", "预览"],
  save: ["Guardar borrador", "Save draft", "保存草稿"],
  publish: ["Publicar", "Publish", "发布"],
  view: ["Ver página", "View page", "查看发布页"],
  undo: ["Deshacer", "Undo", "撤销"],
  redo: ["Rehacer", "Redo", "重做"],
  layers: ["Estructura", "Layers", "页面结构"],
  export: ["Exportar proyecto", "Export project", "导出工程"],
  import: ["Importar proyecto", "Import project", "导入工程"],
  contentLanguage: ["Idioma del contenido", "Content language", "内容语言"],
  enlarge: ["Ampliar", "Enlarge", "放大预览"],
  insert: ["Insertar bloque", "Insert block", "插入区块"],
  mobile: ["Móvil", "Mobile", "手机"],
  tablet: ["Tableta", "Tablet", "平板"],
  desktop: ["Escritorio", "Desktop", "桌面"],
  library: ["Biblioteca", "Library", "预设库"],
  canvas: ["Lienzo", "Canvas", "画布"],
  properties: ["Propiedades", "Properties", "属性"],
  presets: ["Bloques predefinidos", "Block presets", "区块预设"],
  search: [
    "Buscar por nombre o escenario",
    "Search names or scenarios",
    "搜索名称或场景",
  ],
  more: ["Mostrar más", "Show more", "查看更多"],
  video: ["Video", "Video", "视频"],
  image: ["Imagen", "Image", "图片"],
  audio: ["Audio", "Audio", "音频"],
  text: ["Texto", "Text", "正文"],
  link: ["Enlace", "Link", "链接"],
  left: ["Izquierda", "Left", "左对齐"],
  center: ["Centro", "Center", "居中"],
  right: ["Derecha", "Right", "右对齐"],
  canvasHint: [
    "Haz doble clic en el texto para editarlo. Arrastra los bloques para ordenarlos. Guarda antes de salir.",
    "Double-click text to edit. Drag blocks to reorder. Save before leaving.",
    "双击文字直接编辑，拖动区块调整顺序。退出前请保存。",
  ],
  selectHint: [
    "Selecciona un elemento del lienzo.",
    "Select an element on the canvas.",
    "请在画布中选择一个元素。",
  ],
  duplicate: ["Duplicar", "Duplicate", "复制"],
  delete: ["Eliminar", "Delete", "删除"],
  up: ["Subir", "Move up", "上移"],
  down: ["Bajar", "Move down", "下移"],
  selectedText: ["Texto seleccionado", "Selected text", "选中文字"],
  replaceMedia: [
    "Elegir o reemplazar archivo",
    "Choose or replace media",
    "选择或替换素材",
  ],
  selectImage: [
    "Selecciona la imagen o el bloque con imagen de fondo que quieres reemplazar.",
    "Select the image or background-image block you want to replace.",
    "请先选中要替换的图片，或包含背景图片的区块。",
  ],
  mediaReplaced: ["Archivo actualizado", "Media updated", "素材已更新"],
  chooseColumn: ["Vincular columna", "Link a channel", "绑定专栏"],
  chooseCategory: ["Vincular categoría", "Link a category", "绑定分类"],
  chooseForm: ["Vincular formulario", "Link a form", "绑定信息采集表单"],
  appearance: ["Estilo del elemento", "Element style", "元素样式"],
  pageSettings: ["Ajustes de página", "Page settings", "页面设置"],
  description: ["Descripción", "Description", "页面描述"],
  theme: ["Tema", "Theme", "主题配色"],
  background: ["Fondo", "Background", "背景色"],
  backgroundImage: ["Imagen de fondo", "Background image", "背景图片"],
  clearBackground: [
    "Quitar imagen de fondo",
    "Clear background image",
    "移除背景图片",
  ],
  padding: ["Margen interior", "Page padding", "页面内边距"],
  sharing: [
    "Compartir y respuestas",
    "Sharing and responses",
    "分享与采集记录",
  ],
  qrHint: [
    "El QR real estará disponible después de guardar.",
    "The real QR appears after saving.",
    "首次保存后生成本页真实二维码。",
  ],
  downloadQr: ["Descargar QR", "Download QR", "下载二维码"],
  responses: ["Ver respuestas", "View responses", "查看采集记录"],
  exportResponses: [
    "Exportar respuestas CSV",
    "Export responses CSV",
    "导出采集记录 CSV",
  ],
  close: ["Cerrar", "Close", "关闭"],
  upload: ["Subir archivo", "Upload a file", "上传文件"],
  retry: ["Reintentar", "Retry", "重试"],
  cancel: ["Cancelar", "Cancel", "取消"],
  confirm: ["Confirmar", "Confirm", "确认"],
  saved: ["Guardado", "Saved", "已保存"],
  unsaved: ["Cambios sin guardar", "Unsaved changes", "有未保存的修改"],
  loading: ["Cargando…", "Loading…", "加载中…"],
  empty: [
    "Aún no hay contenido disponible.",
    "No content available yet.",
    "暂无可用内容。",
  ],
  replaceConfirm: [
    "Se reemplazarán el contenido y el diseño del lienzo.",
    "This replaces the canvas content and design.",
    "将替换画布中的内容和样式。",
  ],
  publishConfirm: [
    "La publicación actualizará el contenido del QR.",
    "Publishing updates the content behind your QR.",
    "发布将更新客户扫码后看到的内容。",
  ],
  leaveConfirm: [
    "Tienes cambios sin guardar. ¿Salir de todos modos?",
    "You have unsaved changes. Leave anyway?",
    "有未保存的修改，仍然离开吗？",
  ],
  needTitle: [
    "Escribe un nombre para la página.",
    "Enter a page name.",
    "请填写页面名称。",
  ],
  published: ["Página publicada", "Page published", "页面已发布"],
  error: [
    "No se pudo completar. Inténtalo de nuevo.",
    "Could not complete. Please try again.",
    "操作失败，请重试。",
  ],
  url: ["URL del enlace", "Link URL", "链接地址"],
  bindHint: [
    "Selecciona el bloque y vincula contenido de tu espacio de trabajo.",
    "Select the block and bind content from your workspace.",
    "选中区块后，绑定工作区内的真实内容。",
  ],
  noForm: [
    "Crea primero una plantilla de formulario en Audiencia → Formularios.",
    "Create a form template under Audience → Forms first.",
    "请先在“观众 → 表单模板”创建信息采集表单。",
  ],
  unavailable: ["Contenido no disponible", "Content unavailable", "内容不可用"],
  formNotice: [
    "El envío se habilita en la página publicada.",
    "Submission is available on the published page.",
    "发布后的页面才可提交信息。",
  ],
  templateCount: ["plantillas", "templates", "套模板"],
  invalidImport: [
    "El archivo no es un proyecto QRVidea válido.",
    "This is not a valid QRVidea project file.",
    "文件不是有效的 QRVidea 工程。",
  ],
  restored: [
    "Proyecto importado. Revisa y guarda los cambios.",
    "Project imported. Review and save your changes.",
    "工程已导入，请检查并保存。",
  ],
  bindRequired: [
    "Vincula los bloques de video, columna, categoría y formulario antes de publicar.",
    "Bind video, channel, category and form blocks before publishing.",
    "请先为视频、专栏、分类和信息采集区块绑定真实内容，再发布。",
  ],
};
const keys = [
  "title",
  "content",
  "image",
  "route",
  "bottomNav",
  "line",
  "video",
  "column",
  "category",
  "formCollection",
  "qrcode",
];
const categoryNames = {
  title: ["Títulos", "Headings", "标题"],
  content: ["Texto", "Text", "正文"],
  image: ["Imágenes", "Images", "图片"],
  route: ["Navegación", "Navigation", "导航"],
  bottomNav: ["Menú inferior", "Bottom navigation", "底部导航"],
  line: ["Separadores", "Dividers", "分割线"],
  video: ["Video", "Video", "视频"],
  column: ["Columnas", "Channels", "专栏"],
  category: ["Categorías", "Categories", "分类"],
  formCollection: ["Formularios", "Forms", "信息采集"],
  qrcode: ["Código QR", "QR code", "二维码"],
};
let language = localStorage.getItem("qrveo-language") || "es-MX",
  contentLanguage = "es-MX",
  catalogue: any,
  identity: any,
  page: any = {
    id: null,
    builder_version: 0,
    title: "",
    description: "",
    translations: {},
  },
  editor: any,
  locales: any = {},
  active = "image",
  limit = 18,
  dirty = false,
  loading = true,
  busy = false,
  pickerState: any = null,
  lastSaved = "";
let presetObserver: ResizeObserver;
const index = () => (language === "zh-CN" ? 2 : language === "en" ? 1 : 0);
const t = (key: string) => words[key]?.[index()] || key;
const el = (tag: string, text = "", className = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
};
const status = (text = "", error = false) => {
  $("#status").textContent = text;
  $("#status").classList.toggle("error", error);
};
const escape = (text: any) => {
  const node = el("span", String(text ?? ""));
  return node.innerHTML;
};
const previewUrl = (asset: any) =>
  `/api/assets/${asset.id}/preview?v=${asset.current_version}&workspace=${identity.workspace.id}`;
async function api(path: string, options: any = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "X-Workspace-ID":
        identity?.workspace.id ||
        new URLSearchParams(location.search).get("workspace") ||
        "",
      "X-QRveo-Editor": "grapesjs",
      ...options.headers,
    },
  });
  let data: any;
  try {
    data = await response.json();
  } catch {
    throw Error(t("error"));
  }
  if (!response.ok) {
    if (response.status === 401) {
      location.href = "/login";
      throw Error(t("unavailable"));
    }
    throw Error(
      data.code === "builderBindingRequired"
        ? t("bindRequired")
        : I18n?.t(data.code) || data.error || t("error")
    );
  }
  return data;
}
const send = (path: string, body: any) =>
  api(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
function changed() {
  if (loading) return;
  dirty = true;
  $("#save-state").textContent = t("unsaved");
}
function pane(value: string) {
  $(".editor-layout").dataset.pane = value;
  document.querySelectorAll("[data-pane]").forEach((button: any) => {
    if (button.tagName === "BUTTON")
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.pane === value)
      );
  });
  fitCanvas();
}
function localize() {
  document.documentElement.lang = language;
  document
    .querySelectorAll("[data-copy]")
    .forEach((node: any) => (node.textContent = t(node.dataset.copy)));
  document.querySelectorAll('[data-copy-label]').forEach((node: any) => {
    node.setAttribute('aria-label', t(node.dataset.copyLabel));
    node.title = t(node.dataset.copyLabel);
  });
  document
    .querySelectorAll("[data-placeholder]")
    .forEach((node: any) => (node.placeholder = t(node.dataset.placeholder)));
  $("#language").value = language;
  $("#save-state").textContent = t(dirty ? "unsaved" : "saved");
  if (catalogue) renderLibrary();
  if (editor && catalogue) syncCanvasLanguage();
  editor?.I18n.setLocale(
    language === "zh-CN" ? "zh" : language === "en" ? "en" : "es"
  );
  // Custom sector names are model values, not GrapesJS locale keys.
  editor?.StyleManager.getSector('qrveo-text')?.set('name', t('text'));
  editor?.StyleManager.getSector('qrveo-appearance')?.set('name', t('appearance'));
  editor?.StyleManager.render();
  // GrapesJS caches trait input elements, including their translated placeholders.
  editor?.getWrapper().onAll((component: any) => {
    component.getTraits().forEach((trait: any) => { delete trait.el; });
  });
  editor?.TraitManager.getTraitsViewer()?.render();
}
async function confirmAction(title: string, copy: string, input?: string) {
  const dialog = $("#confirm-dialog");
  $("#confirm-title").textContent = title;
  $("#confirm-copy").textContent = copy;
  let field: any;
  if (input !== undefined) {
    field = document.createElement("input");
    field.value = input;
    field.type = "url";
    field.style.width = "100%";
    field.setAttribute("aria-label", t("url"));
    $("#confirm-copy").after(field);
  }
  dialog.showModal();
  if (field) field.focus();
  return new Promise<any>((resolve) => {
    const end = (value: any) => {
      field?.remove();
      dialog.close();
      $("#confirm-ok").onclick = null;
      $("#confirm-cancel").onclick = null;
      dialog.oncancel = null;
      resolve(value);
    };
    $("#confirm-ok").onclick = () => end(field ? field.value : true);
    $("#confirm-cancel").onclick = () => end(false);
    dialog.oncancel = (event: any) => {
      event.preventDefault();
      end(false);
    };
  });
}
function capture() {
  // The canvas renders GrapesJS's body wrapper as a div. Export the same wrapper:
  // sanitizing a nested <body> would discard its ID and break page-background CSS.
  const html = editor
    .getHtml({ cleanId: false })
    .replace(/^<body(?=[\s>])/i, "<div")
    .replace(/<\/body>\s*$/i, "</div>");
  return {
    html,
    css: editor.getCss(),
    project: sanitizeGjsProjectData(editor.getProjectData()),
  };
}
function stash() {
  const metadata = {
    title: $("#page-title").value.trim(),
    description: $("#page-description").value,
  };
  if (contentLanguage === "es-MX") Object.assign(page, metadata);
  else
    page.translations = { ...page.translations, [contentLanguage]: metadata };
  locales[contentLanguage] = capture();
}
function documentValue() {
  stash();
  return { schema: 2, locales };
}
function fitCanvas() {
  if (!editor) return;
  const width = { mobile: 390, tablet: 768, desktop: 1100 }[$("#device").value];
  const canvas = editor.Canvas;
  const host = canvas.getElement();
  const available = host.clientWidth - 32;
  if (available <= 0 || host.clientHeight <= 32) return;
  const zoom = Math.max(0.01, Math.min(1, Math.floor(available / width * 100) / 100));
  const device = editor.Devices.get("responsive");
  device.set({
    width: width + "px",
    widthMedia: width + "px",
    height: Math.floor((host.clientHeight - 32) / zoom) + 'px',
  });
  editor.setDevice("responsive");
  // Fit the actual device viewport, rather than changing its responsive breakpoint.
  canvas.setZoom(zoom * 100);
  // GrapesJS zooms about the centre and auto-centres frames narrower than the canvas.
  canvas.setCoords(Math.min(0, (host.clientWidth - width) / 2) * zoom,
    16 - host.clientHeight * (1 - zoom) / 2);
  editor.refresh();
}
function sourceFor(id: string, kind = active) {
  return catalogue[contentLanguage].presets[kind].find(
    (item: any) => item.id === id
  );
}
function safePreview(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc
    .querySelectorAll("script,iframe,object,embed,link,style,form")
    .forEach((node) => {
      if (node.tagName === "FORM") {
        node.replaceWith(...node.childNodes);
      } else node.remove();
    });
  doc.querySelectorAll("*").forEach((node) => {
    for (const attr of [...node.attributes])
      if (
        attr.name.startsWith("on") ||
        attr.name === "srcdoc" ||
        attr.name === "href" ||
        attr.name === "action"
      )
        node.removeAttribute(attr.name);
  });
  return doc.body.innerHTML;
}
function previewCanvas(item: any, compact = false) {
  const canvas = el("div", "", "preview-canvas");
  canvas.innerHTML = safePreview(item.html);
  const theme = catalogue[language].themes.find(
    (theme: any) => theme.id === (item.themeId || $("#theme").value || "forest")
  );
  if (theme)
    for (const [key, value] of Object.entries(theme.variables))
      canvas.style.setProperty(key, String(value));
  if (compact) {
    // Reflow real HTML into the card rather than shrinking a fixed-width canvas.
    // Container-relative lengths preserve the source hierarchy without transform/zoom.
    canvas.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
      for (const property of Array.from(node.style)) {
        if (
          !/^(font-size|line-height|letter-spacing|padding.*|margin.*|gap|row-gap|column-gap|.*width|.*height|grid-template-.*|flex-basis|border.*radius|top|right|bottom|left)$/.test(
            property
          )
        )
          continue;
        if (!node.style.getPropertyValue(property).includes("px")) continue;
        node.style.setProperty(
          property,
          node.style
            .getPropertyValue(property)
            .replace(
              /(-?\d*\.?\d+)px/g,
              (_match, value) => `calc(${value} * 100cqw / 390)`
            )
        );
      }
      if (["fixed", "sticky"].includes(node.style.position))
        node.style.position = "relative";
    });
  }
  canvas.setAttribute("aria-hidden", "true");
  canvas.inert = true;
  return canvas;
}
function enlargePreset(item: any) {
  $("#block-preview-title").textContent = item.name;
  $("#block-preview-content").replaceChildren(previewCanvas(item));
  $("#block-preview-insert").onclick = () => {
    insertPreset(item.id);
    $("#block-preview").close();
  };
  $("#block-preview").showModal();
}
function renderLibrary() {
  const group = catalogue[language].presets[active];
  const query = $("#preset-search").value.trim().toLocaleLowerCase();
  const items = group.filter((item: any) =>
    [item.name, item.previewTitle, item.previewText]
      .join(" ")
      .toLocaleLowerCase()
      .includes(query)
  );
  $("#preset-count").textContent = `${items.length} / 299`;
  const tabs = $("#category-tabs");
  tabs.replaceChildren();
  keys.forEach((key, n) => {
    const button = el("button", categoryNames[key][index()]);
    button.type = "button";
    button.dataset.category = key;
    button.id = "category-" + key;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(key === active));
    button.tabIndex = key === active ? 0 : -1;
    button.onclick = () => {
      active = key;
      limit = 18;
      renderLibrary();
      $("#category-" + key).focus();
    };
    button.onkeydown = (event: any) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        return;
      event.preventDefault();
      const target =
        event.key === "Home"
          ? 0
          : event.key === "End"
          ? 10
          : (n + (event.key === "ArrowRight" ? 1 : -1) + 11) % 11;
      active = keys[target];
      limit = 18;
      renderLibrary();
      $("#category-" + active).focus();
    };
    tabs.append(button);
  });
  const list = $("#preset-cards");
  presetObserver?.disconnect();
  presetObserver = new ResizeObserver((entries) => {
    const spans = entries.map(
      ({ target }) =>
        [
          target as HTMLElement,
          Math.ceil((target.getBoundingClientRect().height + 12) / 16),
        ] as const
    );
    for (const [card, span] of spans) card.style.gridRowEnd = `span ${span}`;
  });
  list.replaceChildren();
  items.slice(0, limit).forEach((item: any) => {
    const card = el("div", "", "preset-card");
    const button = el("button", "", "preset-insert") as HTMLButtonElement;
    button.dataset.preset = item.id;
    const shell = el("div", "", "preview-shell");
    shell.append(previewCanvas(item, true));
    button.append(shell, el("p", item.name, "caption"));
    button.onclick = () => insertPreset(item.id);
    const enlarge = el("button", t("enlarge"), "preset-enlarge");
    enlarge.setAttribute("aria-label", t("enlarge") + " · " + item.name);
    enlarge.onclick = () => enlargePreset(item);
    card.append(button, enlarge);
    list.append(card);
    presetObserver.observe(card);
  });
  $("#more-presets").hidden = items.length <= limit;
}
function plainTextEditable(component: any) {
  return !!component && /^(p|h[1-6]|span|a|button|li|strong|b|em|i|u|blockquote|div)$/.test(component.get('tagName')) &&
    component.components().every((child: any) => child.get('type') === 'textnode');
}
function refreshSelected() {
  const component = editor.getSelected();
  $('#video-options').hidden=!selectedVideoId();
  $("#selected-label").textContent = component?.getName() || t("selectHint");
  $("#plain-text-label").hidden = !plainTextEditable(component);
  $("#selected-text").value = component?.getEl()?.textContent || '';
  const root = businessRoot(component);
  const generatedCategory = !!root?.getAttributes()['data-qrveo-category'];
  $('#category-options').hidden=!generatedCategory;
  if(generatedCategory){const attrs=root.getAttributes();$('#category-size').value=attrs['data-qrveo-category-size']||'6';$('#category-children').value=attrs['data-qrveo-category-children']||'1';}
  const generatedColumn = !!root?.getAttributes()['data-qrveo-column'];
  $('#category-binding-hint').hidden = !generatedCategory && !generatedColumn;
  $('#category-binding-hint').textContent=t(generatedColumn?'columnBindingHint':'categoryBindingHint');
  if (generatedCategory || generatedColumn) $('#plain-text-label').hidden = true;
  $("#bind-column").hidden =
    !root ||
    !root
      .getEl()
      ?.matches('.polyv-column-root,[data-qrveo-collection="column"]');
  $("#bind-category").hidden =
    !root ||
    !root
      .getEl()
      ?.matches('.cp-category-root,[data-qrveo-collection="category"],[data-qrveo-category]');
  $("#bind-form").hidden =
    !root || !root.getEl()?.matches(".cp-viewer-form,[data-qrveo-form]");
}
function selectedVideoId(){
  const component=editor?.getSelected();
  // Video views use a placeholder div inside the editor; inspect models, not DOM tags.
  const video=component?.get('tagName')==='video'?component:component?.findType?.('video')?.[0];
  const source=video?.getAttributes()?.src || video?.get('src') || '';
  return source.match(/\/api\/(?:media|assets)\/([A-Za-z0-9_-]+)/)?.[1];
}
function businessRoot(component: any) {
  const nested = component?.find?.(
    ".polyv-column-root,.cp-category-root,.cp-viewer-form,[data-qrveo-collection],[data-qrveo-form],[data-qrveo-category]"
  )?.[0];
  if (nested) return nested;
  let current = component;
  while (current) {
    if (
      current
        .getEl()
        ?.matches(
          ".polyv-column-root,.cp-category-root,.cp-viewer-form,[data-qrveo-collection],[data-qrveo-form],[data-qrveo-category]"
        )
    )
      return current;
    current = current.parent?.();
  }
  return null;
}
function insertPreset(id: string) {
  const preset = sourceFor(id);
  if (!preset) return;
  let components;
  if (active === "bottomNav") {
    const wrapper = editor.getWrapper();
    if (wrapper.find(".cp-bottom-nav").length) {
      editor.select(wrapper.find(".cp-bottom-nav")[0]);
      return;
    }
    const host = document.createElement("div");
    host.innerHTML = preset.html;
    const pages = (
      host.querySelector("[data-pages]")?.getAttribute("data-pages") || ""
    )
      .split(",")
      .filter(Boolean);
    const existing = wrapper.components().map((c: any) => c.clone());
    wrapper.components().reset([]);
    pages.forEach((id: string, index: number) => {
      const added = wrapper
        .components()
        .add(
          `<section data-gjs-type="page-container" data-page-id="${id}" style="display:${
            index ? "none" : "block"
          }"></section>`
        );
      const container = Array.isArray(added) ? added[0] : added;
      if (!index) existing.forEach((c: any) => container.components().add(c));
    });
    components = editor.addComponents(preset.html);
  } else {
    const container =
      getActivePageContainer(editor.getWrapper()) || editor.getWrapper();
    components = container.components().add(preset.html);
  }
  if (!Array.isArray(components)) components = [components];
  const component = components[0];
  editor.select(component);
  changed();
  pane("canvas");
  if (["video", "column", "category", "formCollection"].includes(active))
    status(t("bindHint"));
  bindBottomNavClickEvents(editor);
}
async function picker(
  title: string,
  items: any[],
  choose: (item: any) => any,
  kind = "",
  reload?: () => Promise<void>
) {
  pickerState = { title, items, choose, kind, reload, limit: 12 };
  $("#picker-title").textContent = title;
  $("#picker-search").value = "";
  $("#picker-status").textContent = items.length ? "" : t("empty");
  $("#upload-area").hidden = !["image", "video", "audio", "pdf"].includes(kind);
  renderPicker();
  if (!$("#picker").open) $("#picker").showModal();
}
function renderPicker() {
  const list = $("#picker-content");
  list.replaceChildren();
  const query = $("#picker-search").value.toLocaleLowerCase();
  const filtered = pickerState.items.filter((item: any) =>
    ((item.name || item.title || "") + " " + (item.id || ""))
      .toLocaleLowerCase()
      .includes(query)
  );
  for (const item of filtered.slice(0, pickerState.limit)) {
    const button = el("button", "", "media-option") as HTMLButtonElement;
    button.dataset.pick = item.id || item.template_id || item.name;
    if (item.html) {
      button.className = "template-card";
      const shell = el("div", "", "preview-shell");
      shell.append(previewCanvas(item, true));
      button.append(shell);
    } else if (item.kind === "image") {
      const img = el("img") as HTMLImageElement;
      img.src = previewUrl(item);
      img.alt = "";
      button.append(img);
    }
    button.append(el("strong", item.name || item.title));
    if (item.description)
      button.append(el("span", item.description, "description"));
    button.onclick = async () => {
      try {
        if ((await pickerState.choose(item)) !== false) $("#picker").close();
      } catch (error: any) {
        $("#picker-status").textContent = error.message;
      }
    };
    list.append(button);
  }
  if (filtered.length > pickerState.limit) {
    const more = el("button", t("more"));
    more.id = "picker-more";
    more.onclick = () => {
      pickerState.limit += 12;
      renderPicker();
    };
    list.append(more);
  }
}
function imageTarget(component: any) {
  let current = component;
  while (current) {
    if (current.get("tagName") === "img")
      return { component: current, background: false };
    const element = current.getEl();
    if (element && /url\(/i.test(getComputedStyle(element).backgroundImage))
      return { component: current, background: true };
    current = current.parent();
  }
  const images = component?.find("img") || [];
  return images.length === 1
    ? { component: images[0], background: false }
    : null;
}
async function chooseMedia(
  kind: string,
  component: any = null,
  background = false
) {
  try {
    let replaceBackground = false;
    if (kind === "image" && component && !background) {
      const target = imageTarget(component);
      if (!target) {
        status(t("selectImage"), true);
        return;
      }
      component = target.component;
      replaceBackground = target.background;
    }
    status(t("loading"));
    const data = await api("/api/assets?kind=" + kind);
    await picker(
      t(kind),
      data.items,
      async (asset) => {
        const src = previewUrl(asset);
        if (background || replaceBackground) {
          const target = background ? editor.getWrapper() : component;
          const previous = target.getEl()
            ? getComputedStyle(target.getEl()).backgroundImage
            : "none";
          const image = /url\(/i.test(previous)
            ? previous.replace(
                /url\((?:"[^"]*"|'[^']*'|[^)]*)\)/i,
                `url("${src}")`
              )
            : `url("${src}")`;
          target.addStyle({
            "background-image": image,
            "background-size": "cover",
            "background-position": "center",
          });
          target.addAttributes({ "data-qrveo-background-asset": asset.id });
        } else if (kind === "image" && component?.get("tagName") === "img") {
          component.set("src", src);
          component.removeAttributes(["srcset", "sizes"]);
          component.addAttributes({ src, "data-qrveo-asset": asset.id });
        } else {
          const tag = kind === "pdf" ? "a" : kind === "image" ? "img" : kind;
          const markup =
            kind === "pdf"
              ? `<a href="${src}" data-qrveo-asset="${
                  asset.id
                }" target="_blank" rel="noopener">PDF · ${escape(
                  asset.name
                )}</a>`
              : `<${tag} src="${src}" data-qrveo-asset="${asset.id}" ${
                  kind === "image"
                    ? 'alt=""'
                    : 'controls playsinline preload="metadata"'
                } style="width:100%;max-width:100%;height:auto;"></${tag}>`;
          if (component?.getEl()?.matches(".cp-vw__clip")) {
            component.addAttributes({
              "data-qrveo-video": asset.id,
              "data-vid": "",
              "data-cover": src,
            });
            component.components(
              `<video src="${src}" preload="metadata" muted playsinline style="width:100%;height:100%;object-fit:cover;pointer-events:none"></video>`
            );
          } else if (component?.get("tagName") === tag) {
            component.addAttributes({ src, "data-qrveo-asset": asset.id });
          } else if (component) {
            component.components(markup);
          } else {
            const container =
              getActivePageContainer(editor.getWrapper()) ||
              editor.getWrapper();
            const added = container.components().add(markup);
            editor.select(Array.isArray(added) ? added[0] : added);
          }
        }
        changed();
        status(t("mediaReplaced"));
        pane("canvas");
      },
      kind,
      () => chooseMedia(kind, component, background)
    );
    status();
  } catch (error: any) {
    status(error.message, true);
  }
}
async function chooseBusiness(kind: string) {
  const root = businessRoot(editor.getSelected()) || editor.getSelected();
  if (!root) return;
  try {
    if (kind === "form") {
      const forms = await api("/api/form-templates");
      if (!forms.length) {
        status(t("noForm"));
        return;
      }
      await picker(t("chooseForm"), forms, (form) => {
        const identifier = form.template_id;
        root.set({ type: "default" });
        root.addAttributes({
          "data-qrveo-form": identifier,
          "data-gjs-type": "default",
          class: "qrveo-form-slot",
        });
        root.components(formMarkup(form, identifier));
        changed();
      });
    } else {
      if (kind === "column") {
        const pages = await api("/api/pages");
        const published = pages.filter((page: any) => page.state === "published");
        await picker(
          t("chooseColumn"),
          published.filter((page: any) => page.content_type === "column"),
          (item) => bindColumn(root, item)
        );
      }
      else {
        const categories = await api('/api/categories?summary=1');
        await picker(
          t("chooseCategory"),
          categories.items.map((item: any) => ({...item,name:item.path})),
          async (item) => {
            const preview=await api(`/api/categories/${item.id}/preview?lang=${contentLanguage}`);
            root.set('type','default');
            root.addAttributes({'data-qrveo-category':item.id,'data-qrveo-collection':'category','data-gjs-type':'default',class:'qrveo-category'});
            root.components(preview.html);
            changed();
            refreshSelected();
          }
        );
      }
    }
  } catch (error: any) {
    status(error.message, true);
  }
}
function bindColumn(root: any, item: any) {
  root.set("type", "default");
  root.addAttributes({
    "data-qrveo-collection": "column",
    "data-qrveo-column": item.id,
    "data-gjs-type": "default",
    class: "qrveo-collection",
  });
  root.components(`<div class="qrveo-column-embed" data-column-slug="${item.slug}" data-column-title="${escape(item.title)}"><h3>${escape(item.title)}</h3><p>${escape(t('columnBindingHint'))}</p><a href="/q/${item.slug}">${escape(item.title)} ↗</a></div>`);
  changed();
}
function formMarkup(form: any, id: string) {
  return `<form class="qrveo-form" data-qrveo-form-id="${id}"><h3>${escape(
    form.title
  )}</h3>${form.fields
    .map(
      (field: any) =>
        `<label>${escape(field.label)}${field.required ? " *" : ""}${
          field.type === "textarea"
            ? `<textarea name="${field.key}" ${
                field.required ? "required" : ""
              }></textarea>`
            : field.type === "select"
            ? `<select name="${field.key}" ${
                field.required ? "required" : ""
              }><option value=""></option>${field.options
                .map((option: string) => `<option>${escape(option)}</option>`)
                .join("")}</select>`
            : `<input type="${field.type}" name="${field.key}" ${
                field.required ? "required" : ""
              }>`
        }</label>`
    )
    .join(
      ""
    )}<label class="consent"><input type="checkbox" name="consent" required>${escape(
    form.notice
  )}</label><button type="submit">${escape(
    t("confirm")
  )}</button><p role="status">${escape(t("formNotice"))}</p></form>`;
}
async function templates() {
  await picker(
    t("templates") + ` · 35 ${t("templateCount")}`,
    catalogue[language].templates,
    async (template) => {
      if (
        editor.getWrapper().components().length &&
        !(await confirmAction(t("templates"), t("replaceConfirm")))
      )
        return false;
      const target = catalogue[contentLanguage].templates.find(
        (item: any) => item.id === template.id
      );
      applyTemplate(target);
      bindBottomNavClickEvents(editor);
      changed();
      pane("canvas");
    }
  );
}
function applyTemplate(target: any) {
  const theme = catalogue[contentLanguage].themes.find(
    (theme: any) => theme.id === target.themeId
  );
  editor.getWrapper().setStyle({});
  // GrapesJS extracts inline component styles into its CSS composer. Reset first:
  // resetting AFTER setComponents discards every template's extracted layout.
  editor.setStyle(baseStyles() + (theme?.css || ""));
  editor.setComponents(target.html);
  editor.getWrapper().addAttributes({ "data-qrveo-template": target.id });
  $("#theme").value = target.themeId;
  if (target.bodyBackgroundUrl)
    editor.getWrapper().addStyle({
      "background-image": `url("${target.bodyBackgroundUrl}")`,
      "background-size": "cover",
    });
  syncCanvasLanguage();
}
function syncCanvasLanguage() {
  editor?.Canvas.getDocument()?.documentElement.setAttribute(
    "lang",
    contentLanguage
  );
}
function baseStyles() {
  return (
    richTextCanvasStyles +
    "\n" +
    BOTTOM_NAV_LAYOUT_CSS +
    "\n" +
    CAROUSEL_CSS +
    "\n" +
    VIDEO_WIDGET_CSS +
    "\n*{box-sizing:border-box}body{margin:0;padding:16px;font-family:Arial,sans-serif}img,video,audio{max-width:100%}"
  );
}
async function save(publish = false) {
  if (busy) return;
  if (!$("#page-title").value.trim()) {
    status(t("needTitle"), true);
    $("#page-title").focus();
    return;
  }
  if (publish && !(await confirmAction(t("publish"), t("publishConfirm"))))
    return;
  if (publish) {
    const host = document.createElement("div");
    host.innerHTML = editor.getHtml();
    const unbound = Array.from(
      host.querySelectorAll(
        ".polyv-video-wrapper,.cp-vw__clip,.polyv-column-root,.cp-category-root,.cp-viewer-form"
      )
    ).some((n: HTMLElement) =>
      n.matches(".polyv-video-wrapper,.cp-vw__clip")
        ? !n.querySelector("video[src]")
        : !n.hasAttribute("data-qrveo-collection") &&
          !n.hasAttribute("data-qrveo-category") &&
          !n.hasAttribute("data-qrveo-form")
    );
    if (unbound) {
      status(t("bindRequired"), true);
      return;
    }
  }
  busy = true;
  document
    .querySelectorAll("#save,#publish")
    .forEach((b: any) => (b.disabled = true));
  try {
    const doc = documentValue();
    const title = $("#page-title").value.trim();
    const body = {
      document: doc,
      title: contentLanguage === "es-MX" ? title : page.title || title,
      description:
        contentLanguage === "es-MX"
          ? $("#page-description").value
          : page.description,
      translations: {
        ...page.translations,
        ...(contentLanguage === "es-MX"
          ? {}
          : {
              [contentLanguage]: {
                title,
                description: $("#page-description").value,
              },
            }),
      },
      expected_version: page.builder_version || 0,
      ...(!page.id ? { publish } : {}),
    };
    status(t("loading"));
    page = await send(
      page.id
        ? `/api/pages/${page.id}/${publish ? "builder-publish" : "builder"}`
        : "/api/pages/builder",
      body
    );
    locales = page.builder.locales;
    const refreshed = new DOMParser().parseFromString(locales[contentLanguage]?.html || '', 'text/html');
    // Server-generated bindings are saved state, not another user edit.
    editor.getModel().skip(() => editor.getWrapper().find('[data-qrveo-category],[data-qrveo-column]').forEach((slot: any) => {
      const attr=slot.getAttributes()['data-qrveo-category']?'data-qrveo-category':'data-qrveo-column';
      const id=slot.getAttributes()[attr];
      const content=Array.from(refreshed.querySelectorAll(`[${attr}="${id}"]`)).find((candidate:Element)=>attr!=='data-qrveo-category' || ['data-qrveo-category-size','data-qrveo-category-children'].every(key=>(candidate.getAttribute(key)|| (key.endsWith('size')?'6':'1'))===(slot.getAttributes()[key]|| (key.endsWith('size')?'6':'1'))));
      if(content)slot.components(content.innerHTML);
    }));
    dirty = false;
    lastSaved = JSON.stringify(page.builder);
    history.replaceState(
      null,
      "",
      `/custom-page?edit=${page.id}&workspace=${identity.workspace.id}`
    );
    $("#save-state").textContent = t("saved");
    updateSharing();
    status(t(publish ? "published" : "saved"));
  } catch (error: any) {
    status(error.message, true);
  } finally {
    busy = false;
    $("#save").disabled = !identity.permissions.includes("edit");
    $("#publish").disabled = !identity.permissions.includes("publish");
  }
}
function updateSharing() {
  if (!page.id) return;
  $("#page-qr").hidden = false;
  $(
    "#page-qr"
  ).src = `/api/pages/${page.id}/builder-qr.svg?workspace=${identity.workspace.id}`;
  $("#qr-hint").hidden = true;
  $("#published-link").hidden = page.state !== "published";
  $("#published-link").href = page.public_url;
  $("#download-qr").hidden = !page.published;
  $("#export-responses").hidden = false;
  $(
    "#download-qr"
  ).href = `/api/pages/${page.id}/qr.svg?workspace=${identity.workspace.id}`;
  editor
    .getWrapper()
    .find("[data-cp-qrcode-img]")
    .forEach((component: any) =>
      component.addAttributes({
        src: $("#page-qr").src.replace(location.origin, ""),
      })
    );
}
async function validateDocument(document: any) {
  return send("/api/custom-page/validate", { document });
}
async function preview() {
  try {
    const content = await send('/api/custom-page/preview',{document:documentValue(),language:contentLanguage,page_id:page?.id||null});
    const host = document.createElement("div");
    host.innerHTML = content.html;
    // Same-origin is needed for authenticated column frames; only server-sanitized HTML and bundled scripts enter this preview.
    host.querySelectorAll('script,iframe,object,embed,link,meta,base').forEach(node=>node.remove());
    host
      .querySelectorAll("form button,form input[type=submit]")
      .forEach((button: any) => (button.disabled = true));
    const body = `<!doctype html><html lang="${contentLanguage}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${location.origin}/custom-page/public.css"><link rel="stylesheet" href="${location.origin}/video-options.css"><style>${content.css}</style><script src="${location.origin}/custom-page/preview-runtime.js" defer></script><script src="${location.origin}/custom-page/runtime.js" defer></script><script src="${location.origin}/video-playback.js" defer></script></head><body data-preview="1">${host.innerHTML}</body></html>`;
    $("#preview-frame").srcdoc = body;
    $("#preview-dialog").showModal();
  } catch (error: any) {
    status(error.message, true);
  }
}
function cleanLegacy(old: any) {
  let markup = "";
  if (old.builder?.schema === 1) {
    for (const block of old.builder.blocks) {
      const text = block.translations?.[contentLanguage] || block.text || "";
      if (block.type === "preset") {
        const preset = (window as any).__legacyPresets.find(
          (p: any) => p.id === block.preset_id
        );
        if (preset) {
          const host = el("div");
          host.innerHTML = preset.html;
          host
            .querySelectorAll("[data-preset-field]")
            .forEach(
              (node: any) =>
                (node.textContent =
                  block.values[contentLanguage]?.[node.dataset.presetField] ||
                  block.values["es-MX"][node.dataset.presetField])
            );
          host.querySelectorAll("[data-preset-image]").forEach((node: any) => {
            const id = block.asset_ids[Number(node.dataset.presetImage)],
              asset = old.assets.find((a: any) => a.id === id);
            if (asset) node.src = previewUrl(asset);
          });
          markup += host.innerHTML;
        }
      } else if (["heading", "text"].includes(block.type))
        markup += `<${block.type === "heading" ? "h2" : "p"}>${escape(text)}</${
          block.type === "heading" ? "h2" : "p"
        }>`;
      else if (["image", "video", "audio", "pdf"].includes(block.type)) {
        const asset = old.assets.find((a: any) => a.id === block.asset_id);
        if (asset)
          markup +=
            block.type === "pdf"
              ? `<a href="${previewUrl(asset)}">${escape(asset.name)}</a>`
              : `<${
                  block.type === "image" ? "img" : block.type
                } src="${previewUrl(asset)}" ${
                  block.type === "image" ? 'alt=""' : "controls"
                } style="width:100%;max-width:100%"></${block.type}>`;
      } else if (block.type === "button")
        markup += `<a href="${escape(block.url)}">${escape(text)}</a>`;
      else if (block.type === "divider") markup += "<hr>"; // taste-skill-ignore: preserves the user's divider block
      else if (block.type === "qr")
        markup +=
          '<img src="/preset-placeholder.svg" data-cp-qrcode-img="1" alt="QR" style="width:150px;height:150px">';
    }
  } else {
    markup = `<h1>${escape(old.title)}</h1><p>${escape(old.description)}</p>`;
    for (const asset of old.assets || [])
      markup +=
        asset.kind === "pdf"
          ? `<a href="${previewUrl(asset)}">${escape(asset.name)}</a>`
          : `<${asset.kind === "image" ? "img" : asset.kind} src="${previewUrl(
              asset
            )}" ${
              asset.kind === "image" ? 'alt=""' : "controls"
            } style="width:100%;max-width:100%"></${asset.kind}>`;
  }
  return markup;
}
async function start() {
  const previewStyle = document.createElement("style");
  previewStyle.textContent = CAROUSEL_CSS + "\n" + VIDEO_WIDGET_CSS;
  document.head.append(previewStyle);
  localize();
  status(t("loading"));
  try {
    identity = await api("/api/me");
    if (!identity.permissions.includes("edit")) {
      location.href = "/pages";
      return;
    }
    $("#workspace").textContent = identity.workspace.name;
    catalogue = await (await fetch("/custom-page/catalogue.json")).json();
    (window as any).__legacyPresets = await (
      await fetch("/presets.json")
    ).json();
    const id = new URLSearchParams(location.search).get("edit");
    if (id) {
      page = (await api("/api/pages")).find((item: any) => item.id === id);
      if (!page || page.content_type !== "page") throw Error(t("unavailable"));
    }
    if (page.builder?.schema === 2)
      locales = structuredClone(page.builder.locales);
    $("#page-title").value = page.title;
    $("#page-description").value = page.description;
    editor = grapesjs.init({
      container: "#grapes",
      height: "560px",
      width: "auto",
      storageManager: false,
      // Device controls preview the same document; edits must update its base styles.
      devicePreviewMode: true,
      panels: { defaults: [] },
      allowScripts: false,
      cssIcons: "",
      canvas: { styles: ["/custom-page/public.css"] },
      noticeOnUnload: false,
      fromElement: false,
      deviceManager: {
        devices: [{ id: "responsive", name: "Responsive", width: "390px" }],
      },
      layerManager: { appendTo: "#layers" },
      traitManager: { appendTo: "#traits" },
      styleManager: {
        appendTo: "#styles",
        sectors: [
          {
            id: 'qrveo-text',
            name: t("text"),
            open: true,
            buildProps: [
              "font-family",
              "font-size",
              "font-weight",
              "color",
              "line-height",
              "text-align",
            ],
          },
          {
            id: 'qrveo-appearance',
            name: t("appearance"),
            buildProps: [
              "display",
              "width",
              "max-width",
              "height",
              "margin",
              "padding",
              "border",
              "border-radius",
              "background-color",
              "background-image",
              "opacity",
            ],
          },
        ],
      },
      plugins: [
        polyvAudioPlugin,
        localMediaPlugin,
        polyvPdfPlugin,
        polyvCarouselPlugin,
        polyvVideoWidgetsPlugin,
        richTextEditorPlugin,
      ],
      i18n: {
        locale: language === "zh-CN" ? "zh" : language === "en" ? "en" : "es",
        messages: { zh, es },
      },
    });
    (window as any).QRVeoEditor = editor;
    editor.setCustomRte(createCustomRte(editor));
    for (const [command, kind] of [
      ["open-column-dialog", "column"],
      ["open-category-dialog", "category"],
      ["open-viewer-form-dialog", "form"],
    ]) {
      editor.Commands.add(command, (_ed: any, _sender: any, options: any) => {
        if (options.component) editor.select(options.component);
        return chooseBusiness(kind);
      });
    }
    editor.Commands.add(
      "open-material-dialog",
      (_ed: any, _sender: any, options: any) =>
        chooseMedia(options.type || "image", options.component)
    );
    editor.Commands.add("open-assets", {
      run: (_ed: any, _sender: any, options: any = {}) =>
        chooseMedia("image", options.target || editor.getSelected()),
    });
    editor.on("component:selected", refreshSelected);
    editor.on("component:deselected", refreshSelected);
    editor.on("update", changed);
    editor.on("load", () => {
      if (locales["es-MX"]) editor.loadProjectData(locales["es-MX"].project);
      else {
        for (const lang of page.id ? ["es-MX", "en", "zh-CN"] : ["es-MX"]) {
          contentLanguage = lang;
          editor.setStyle(
            baseStyles() +
              catalogue[lang].themes.find((theme: any) => theme.id === "forest")
                .css
          );
          editor.setComponents(page.id ? cleanLegacy(page) : "");
          locales[lang] = capture();
        }
        contentLanguage = "es-MX";
        editor.loadProjectData(locales["es-MX"].project);
      }
      bindBottomNavClickEvents(editor);
      dirty = false;
      refreshSelected();
      fitCanvas();
      updateSharing();
      renderLibrary();
      syncCanvasLanguage();
      status();
      setTimeout(() => {
        loading = false;
        dirty = false;
        $("#save-state").textContent = t("saved");
      }, 150);
      if (!page.id) templates();
    });
    for (const theme of catalogue[language].themes) {
      const option = el("option", theme.label) as HTMLOptionElement;
      option.value = theme.id;
      $("#theme").append(option);
    }
    $("#theme").value = "forest";
    $("#publish").disabled = !identity.permissions.includes("publish");
  } catch (error: any) {
    status(error.message, true);
  }
}
document.querySelectorAll("[data-pane]").forEach((button: any) => {
  if (button.tagName === "BUTTON")
    button.onclick = () => pane(button.dataset.pane);
});
$("#language").onchange = () => {
  language = $("#language").value;
  localStorage.setItem("qrveo-language", language);
  localize();
};
$("#preset-search").oninput = () => {
  limit = 18;
  renderLibrary();
};
$("#more-presets").onclick = () => {
  limit += 18;
  renderLibrary();
};
$("#picker-search").oninput = () => {
  pickerState.limit = 12;
  renderPicker();
};
$("#picker-close").onclick = () => $("#picker").close();
$("#retry-picker").onclick = () => pickerState.reload?.();
$("#templates").onclick = templates;
$("#save").onclick = () => save(false);
$("#publish").onclick = () => save(true);
$("#preview").onclick = preview;
$("#preview-close").onclick = () => {
  $("#preview-dialog").close();
  $("#preview-frame").removeAttribute("srcdoc");
};
$("#undo").onclick = () => editor.UndoManager.undo();
$("#redo").onclick = () => editor.UndoManager.redo();
$("#layers-toggle").onclick = () => {
  $("#layer-details").open = !$("#layer-details").open;
  pane("library");
  $("#layer-details").scrollIntoView({ block: "nearest" });
};
$("#device").onchange = fitCanvas;
window.addEventListener("resize", fitCanvas);
$("#page-title").oninput = changed;
$("#page-description").oninput = changed;
$("#selected-text").oninput = () => {
  const component = editor.getSelected();
  if (plainTextEditable(component)) {
    component.components(escape($("#selected-text").value));
    changed();
  }
};
$("#content-language").onchange = () => {
  stash();
  const sourceTemplate = editor.getWrapper().getAttributes()[
    "data-qrveo-template"
  ];
  contentLanguage = $("#content-language").value;
  loading = true;
  const saved = locales[contentLanguage];
  if (saved) editor.loadProjectData(saved.project);
  else {
    const target = catalogue[contentLanguage].templates.find(
      (item: any) => item.id === sourceTemplate
    );
    if (target) applyTemplate(target);
    else editor.loadProjectData(structuredClone(locales["es-MX"].project));
    locales[contentLanguage] = capture();
  }
  $("#page-title").value =
    contentLanguage === "es-MX"
      ? page.title || $("#page-title").value
      : page.translations?.[contentLanguage]?.title || page.title;
  $("#page-description").value =
    contentLanguage === "es-MX"
      ? page.description
      : page.translations?.[contentLanguage]?.description || page.description;
  loading = false;
  bindBottomNavClickEvents(editor);
  fitCanvas();
  renderLibrary();
  syncCanvasLanguage();
  refreshSelected();
  changed();
};
$("#block-preview-close").onclick = () => $("#block-preview").close();
document
  .querySelectorAll("[data-media]")
  .forEach(
    (button: any) => (button.onclick = () => chooseMedia(button.dataset.media))
  );
$("#bind-image").onclick = () => {
  let component = editor.getSelected();
  if (
    component &&
    !["img", "video", "audio"].includes(component.get("tagName"))
  ) {
    component =
      component.find(".polyv-video-wrapper,.cp-vw__clip")[0] || component;
  }
  const tag = component?.get("tagName");
  chooseMedia(
    tag === "video" ||
      component?.getEl()?.matches(".polyv-video-wrapper,.cp-vw__clip")
      ? "video"
      : tag === "audio"
      ? "audio"
      : "image",
    component
  );
};
$("#bind-column").onclick = () => chooseBusiness("column");
$("#bind-category").onclick = () => chooseBusiness("category");
for(const selector of ['#category-size','#category-children'])$(selector).onchange=async()=>{
  const root=businessRoot(editor.getSelected());const id=root?.getAttributes()['data-qrveo-category'];if(!id)return;
  const attrs={'data-qrveo-category-size':$('#category-size').value,'data-qrveo-category-children':$('#category-children').value};
  $('#category-options').disabled=true;
  try{
    const query=new URLSearchParams({lang:contentLanguage,...attrs});
    const preview=await api(`/api/categories/${id}/preview?${query}`);
    root.addAttributes(attrs);root.components(preview.html);changed();
  }catch(error:any){status(error.message,true);}finally{$('#category-options').disabled=false;refreshSelected();}
};
$('#video-options').onclick=async()=>{
  const id=selectedVideoId();
  if(!page?.id || !page.assets?.some((asset:any)=>asset.id===id)){status(t('videoSaveFirst'),true);return;}
  try{await (window as any).VideoOptions.open({pageId:page.id,assetId:id,workspaceId:identity.workspace.id});}catch(error:any){status(error.message,true);}
};
$("#bind-form").onclick = () => chooseBusiness("form");
$("#duplicate").onclick = () => {
  const component = editor.getSelected();
  if (component) {
    const parent = component.parent();
    if (parent) {
      const copy = component.clone();
      parent.components().add(copy, { at: component.index() + 1 });
      editor.select(copy);
    }
  }
};
$("#delete").onclick = () => editor.getSelected()?.remove();
for (const [id, offset] of [
  ["move-up", -1],
  ["move-down", 1],
] as const)
  $("#" + id).onclick = () => {
    const component = editor.getSelected();
    if (component?.parent())
      component.move(component.parent(), {
        at: Math.max(0, component.index() + offset),
      });
  };
$("#theme").onchange = () => {
  const theme = catalogue[language].themes.find(
    (theme: any) => theme.id === $("#theme").value
  );
  editor.addStyle(theme.css);
  renderLibrary();
  changed();
};
$("#page-background").oninput = () =>
  editor
    .getWrapper()
    .addStyle({ "background-color": $("#page-background").value });
$("#page-padding").onchange = () =>
  editor.getWrapper().addStyle({
    padding:
      Math.max(0, Math.min(100, Number($("#page-padding").value))) + "px",
  });
$("#background-image").onclick = () => chooseMedia("image", null, true);
$("#background-clear").onclick = () =>
  editor.getWrapper().removeStyle("background-image");
document.querySelectorAll("[data-rte]").forEach((button: any) => {
  button.onpointerdown = (event: any) => {
    event.preventDefault();
    startToolbarInteraction();
    saveSelection();
  };
  button.onclick = () => {
    execCommand(button.dataset.rte);
    endToolbarInteraction();
    changed();
  };
});
$("#font-size").onchange = () => {
  execCommand("fontSize", $("#font-size").value);
  changed();
};
$("#text-color").oninput = () => {
  execCommand("foreColor", $("#text-color").value);
  changed();
};
$("#rte-link").onpointerdown = () => saveSelection();
$("#rte-link").onclick = async () => {
  const url = await confirmAction(t("link"), t("url"), "https://");
  if (url && /^https?:\/\//i.test(url)) {
    execCommand("createLink", url);
    changed();
  }
};
$("#insert-text").onclick = () => {
  const container =
    getActivePageContainer(editor.getWrapper()) || editor.getWrapper();
  const added = container.components().add("<p>" + escape(t("text")) + "</p>");
  editor.select(Array.isArray(added) ? added[0] : added);
  changed();
  pane("canvas");
};
$("#insert-link").onclick = async () => {
  const url = await confirmAction(t("link"), t("url"), "https://");
  if (url && /^https?:\/\//i.test(url)) {
    editor.select(
      editor.addComponents(
        `<a href="${escape(url)}" target="_blank" rel="noopener">${escape(
          t("link")
        )}</a>`
      )[0]
    );
    changed();
  }
};
$("#upload-input").onchange = async () => {
  const input = $("#upload-input"),
    file = input.files[0];
  if (!file) return;
  try {
    $("#picker-status").textContent = t("loading");
    await api("/api/assets", {
      method: "POST",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name),
      },
      body: file,
    });
    await pickerState.reload();
  } catch (error: any) {
    $("#picker-status").textContent = error.message;
  } finally {
    input.value = "";
  }
};
$("#export-project").onclick = () => {
  const doc = documentValue();
  const blob = new Blob(
    [
      JSON.stringify(
        {
          format: "qrveo-custom-page",
          version: 1,
          title: page.title,
          description: page.description,
          translations: page.translations,
          document: doc,
        },
        null,
        2
      ),
    ],
    { type: "application/json" }
  );
  const url = URL.createObjectURL(blob),
    link = el("a") as HTMLAnchorElement;
  link.href = url;
  link.download = "qrvidea-page.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("#import-project").onchange = async () => {
  const input = $("#import-project"),
    file = input.files[0];
  if (!file) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw Error(t("invalidImport"));
    const data = JSON.parse(await file.text());
    if (data.format !== "qrveo-custom-page" || data.version !== 1)
      throw Error(t("invalidImport"));
    const doc = await validateDocument(data.document);
    if (!(await confirmAction(t("import"), t("replaceConfirm")))) return;
    locales = doc.locales;
    contentLanguage = "es-MX";
    $("#content-language").value = contentLanguage;
    editor.loadProjectData(locales["es-MX"].project);
    $("#page-title").value = String(data.title || "").slice(0, 120);
    $("#page-description").value = String(data.description || "").slice(
      0,
      1000
    );
    page.translations = Object.fromEntries(
      ["en", "zh-CN"]
        .filter((lang) => data.translations?.[lang])
        .map((lang) => [
          lang,
          {
            title: String(data.translations[lang].title || "").slice(0, 120),
            description: String(
              data.translations[lang].description || ""
            ).slice(0, 1000),
          },
        ])
    );
    changed();
    status(t("restored"));
    bindBottomNavClickEvents(editor);
    syncCanvasLanguage();
  } catch (error: any) {
    status(error.message, true);
  } finally {
    input.value = "";
  }
};
const openResponses = (download = false) => {
  if (!page.id) return;
  return (window as any).ResponseManager.open({id: page.id, title: page.title, workspaceId: identity.workspace.id, getLocale: () => language, download});
};
$("#responses").onclick = () => openResponses();
$("#export-responses").onclick = () => openResponses(true);
document.querySelectorAll('a[href="/pages"]').forEach(
  (link: any) =>
    (link.onclick = async (event: any) => {
      if (!dirty) return;
      event.preventDefault();
      if (await confirmAction(t("back"), t("leaveConfirm")))
        location.href = "/pages";
    })
);
window.addEventListener("beforeunload", (event) => {
  if (dirty && !busy) {
    event.preventDefault();
    event.returnValue = "";
  }
});
start();
