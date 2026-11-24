(() => {
  const section = document.querySelector('#funciones-principales');
  if (!section) return;
  I18n.extend({
    'es-MX': {
      coreTitle: 'Mucho más que un código QR.',
      coreIntro: 'Una forma sencilla de organizar, actualizar y compartir tu contenido.',
      coreMediaCategory: '01 / CONTENIDO MULTIMEDIA', coreMediaTitle: 'Todo tu contenido, en un solo lugar.',
      coreMediaDescription: 'Reúne videos, imágenes, audios y documentos PDF en una sola página multimedia. Compártela fácilmente con un código QR.',
      coreDynamicCategory: '02 / CÓDIGOS QR DINÁMICOS', coreDynamicTitle: 'Imprime una vez. Actualiza cuando quieras.',
      coreDynamicDescription: 'Mantén el mismo código QR y actualiza el contenido de tu página cuando lo necesites. Sin volver a imprimir.',
      coreEditorCategory: '03 / PLANTILLAS Y EDITOR VISUAL', coreEditorTitle: 'Elige una plantilla. Hazla tuya.',
      coreEditorDescription: 'Explora plantillas listas para usar y personaliza cada detalle con nuestro editor visual. Diseña tu propia página sin escribir código.',
      coreExplore: 'Explorar plantillas',
      coreMediaAlt: 'Presentación multimedia con archivos de video, imágenes y PDF, un reproductor con paisaje costero y una tarjeta de preguntas ilustrativa.',
      coreDynamicAlt: 'Frasco de cuidado de la piel con una etiqueta QR, flores y hojas bajo luz natural.',
      coreEditorAlt: 'Captura real de la biblioteca de QRVidea con 35 plantillas de página y el editor visual al fondo.',
    },
    en: {
      coreTitle: 'Much more than a QR code.', // taste-skill-ignore: direct translation of the headline in the supplied brief.
      coreIntro: 'A simple way to organize, update, and share your content.',
      coreMediaCategory: '01 / MULTIMEDIA CONTENT', coreMediaTitle: 'All your content, in one place.',
      coreMediaDescription: 'Bring videos, images, audio, and PDF documents together on one multimedia page. Share it easily with a QR code.',
      coreDynamicCategory: '02 / DYNAMIC QR CODES', coreDynamicTitle: 'Print once. Update anytime.',
      coreDynamicDescription: 'Keep the same QR code and update your page whenever you need to. No reprinting required.',
      coreEditorCategory: '03 / TEMPLATES AND VISUAL EDITOR', coreEditorTitle: 'Choose a template. Make it yours.',
      coreEditorDescription: 'Explore ready-to-use templates and customize every detail with our visual editor. Design your own page without writing code.',
      coreExplore: 'Explore templates',
      coreMediaAlt: 'Multimedia presentation with video, image and PDF files, a coastal video player and an illustrative question card.',
      coreDynamicAlt: 'Skincare bottle with a QR label, flowers and leaves in natural light.',
      coreEditorAlt: 'Real screenshot of the QRVidea library with 35 page templates and the visual editor in the background.',
    },
    'zh-CN': {
      coreTitle: '不止是一个二维码。',
      coreIntro: '轻松整理、更新和分享你的内容。',
      coreMediaCategory: '01 / 多媒体内容管理', coreMediaTitle: '所有内容，集中一处。',
      coreMediaDescription: '将视频、图片、音频和 PDF 文档集中到一个多媒体页面，通过一个二维码轻松分享。',
      coreDynamicCategory: '02 / 动态二维码', coreDynamicTitle: '打印一次，随时更新。',
      coreDynamicDescription: '保留同一个二维码，随时更新页面内容，无需重新打印。',
      coreEditorCategory: '03 / 模板与可视化编辑器', coreEditorTitle: '选择模板，打造你的页面。',
      coreEditorDescription: '探索开箱即用的整页模板，使用可视化编辑器自由调整每个细节，无需编写代码。',
      coreExplore: '探索模板',
      coreMediaAlt: '多媒体展示图，包含视频、图片与 PDF 文件列表、海岸风景播放器和示意问答卡片。',
      coreDynamicAlt: '自然光下的护肤瓶，瓶身贴有二维码标签，周围摆放花朵与绿叶。',
      coreEditorAlt: 'QRVidea 模板库真实截图，展示 35 套整页模板及后方的可视化编辑器。',
    },
  });
  const localizeImages = () => section.querySelectorAll('[data-core-alt]').forEach(image => {
    image.alt = I18n.t(image.dataset.coreAlt);
  });
  localizeImages();
  I18n.subscribe(localizeImages);

  // Static markup is the fallback on narrow screens, reduced motion and older browsers.
  if (!Element.prototype.animate) return;
  const motion = matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)');
  const tracks = [...section.querySelectorAll('.core-advantage-track')];
  let entries = [], frame = 0;

  function render() {
    frame = 0;
    // Measure stationary wrappers first; never use the transformed card as its own trigger.
    const positions = entries.map(({ track }) => track.getBoundingClientRect());
    const viewport = window.innerHeight;
    entries.forEach(({ card, animation }, index) => {
      const rect = positions[index];
      const progress = card.contains(document.activeElement) ? .5 :
        Math.max(0, Math.min(1, (viewport - rect.top) / (viewport + rect.height)));
      animation.currentTime = progress * 1000;
    });
  }
  function schedule() {
    if (entries.length && !frame) frame = requestAnimationFrame(render);
  }
  function syncMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    entries.forEach(({ animation }) => animation.cancel());
    entries = [];
    if (!motion.matches) return;
    entries = tracks.map(track => {
      const card = track.querySelector('.core-advantage');
      const direction = card.classList.contains('core-advantage-reverse') ? -1 : 1;
      const animation = card.animate([
        { transform: `translateX(${72 * direction}px)`, opacity: 0, offset: 0 },
        { transform: 'translateX(0px)', opacity: 1, offset: .25 },
        { transform: 'translateX(0px)', opacity: 1, offset: .75 },
        { transform: `translateX(${-72 * direction}px)`, opacity: 0, offset: 1 },
      ], { duration: 1000, fill: 'both', easing: 'linear' });
      animation.pause();
      return { track, card, animation };
    });
    render();
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  section.addEventListener('focusin', schedule);
  section.addEventListener('focusout', schedule);
  section.addEventListener('load', schedule, true);
  motion.addEventListener('change', syncMotion);
  if (window.ResizeObserver) {
    const resize = new ResizeObserver(schedule);
    tracks.forEach(track => resize.observe(track));
  }
  document.fonts?.ready.then(schedule);
  syncMotion();
})();
