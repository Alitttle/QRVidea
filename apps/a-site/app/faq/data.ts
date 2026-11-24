export type Locale = 'es-MX' | 'en' | 'zh-CN';
export type Localized = Record<Locale, string>;
export const text = (es: string, en: string, zh: string): Localized => ({'es-MX': es, en, 'zh-CN': zh});
export const categories = [
  {id: 'all', name: text('Todas', 'All', '全部')},
  {id: 'getting-started', name: text('Primeros pasos', 'Getting started', '快速入门')},
  {id: 'qr-codes', name: text('Códigos QR', 'QR codes', '二维码')},
  {id: 'multimedia', name: text('Contenido multimedia', 'Multimedia content', '多媒体内容')},
  {id: 'editor', name: text('Plantillas y editor', 'Templates and editor', '模板与编辑器')},
  {id: 'account-support', name: text('Cuenta y soporte', 'Account and support', '账户与帮助')},
] as const;
export type Category = typeof categories[number]['id'];
export interface FAQItem {
  id: string;
  category: Exclude<Category, 'all'>;
  question: Localized;
  answer: Localized;
  featured: boolean;
  order: number;
  link?: {href: string; label: Localized};
}
export const faqs: FAQItem[] = [
  {id: 'primer-qr', category: 'getting-started', featured: true, order: 1,
    question: text('¿Cómo creo mi primer código QR?', 'How do I create my first QR code?', '如何创建第一个二维码？'),
    answer: text('Crea una cuenta, abre Crear página y agrega tu contenido en el editor. Guarda un borrador o publica la página cuando esté lista. Al publicarla, podrás ver y descargar su código QR.', 'Create an account, open Create page and add your content in the editor. Save a draft or publish when it is ready. Once published, you can view and download its QR code.', '注册账户后，打开创建聚合页，在编辑器中添加内容。可以先保存草稿，准备好后再发布。发布后即可查看并下载页面的二维码。'),
    link: {href: '/register', label: text('Crear una cuenta', 'Create an account', '创建账户')}},
  {id: 'actualizar-contenido', category: 'qr-codes', featured: true, order: 2,
    question: text('¿Puedo actualizar el contenido sin volver a imprimir?', 'Can I update content without reprinting?', '更新内容后需要重新打印二维码吗？'),
    answer: text('Sí. Edita la misma página y vuelve a publicarla para que los cambios sean visibles. Su dirección y su código QR se mantienen. Comprueba el resultado antes de compartirlo; el acceso depende del estado y los permisos de la página.', 'Yes. Edit the same page and publish it again to make changes visible. Its address and QR code stay the same. Check the result before sharing; access depends on the page status and permissions.', '可以。编辑原来的页面并重新发布，即可让访客看到更新。页面地址和二维码保持不变。分享前请检查效果；能否访问取决于页面状态及访问权限。')},
  {id: 'tipos-archivos', category: 'multimedia', featured: true, order: 3,
    question: text('¿Qué tipos de archivos puedo compartir?', 'What file types can I share?', '可以分享哪些类型的文件？'),
    answer: text('Puedes agregar videos, imágenes, audio y documentos PDF. El selector de archivos muestra los formatos admitidos. Espera a que termine la carga y, cuando corresponda, el procesamiento antes de publicar.', 'You can add videos, images, audio and PDF documents. The file picker shows supported formats. Wait for the upload and any required processing to finish before publishing.', '可以添加视频、图片、音频和 PDF 文档。文件选择器会显示支持的格式。发布前请等待上传以及必要的处理完成。')},
  {id: 'editar-sin-programar', category: 'editor', featured: true, order: 4,
    question: text('¿Puedo personalizar mi página sin programar?', 'Can I customize my page without coding?', '不懂编程也能自定义页面吗？'),
    answer: text('Sí. Elige una plantilla o agrega bloques en el editor visual. Puedes cambiar textos, imágenes, colores y el orden de los elementos. Revisa la vista previa antes de publicar.', 'Yes. Choose a template or add blocks in the visual editor. You can change text, images, colors and element order. Review the preview before publishing.', '可以。选择整页模板，或在可视化编辑器中添加区块。可以修改文字、图片、颜色和元素顺序。发布前可通过预览检查效果。')},
  {id: 'ver-contenido', category: 'getting-started', featured: true, order: 5,
    question: text('¿Cómo pueden ver mi contenido otras personas?', 'How can other people view my content?', '其他人如何查看我分享的内容？'),
    answer: text('Pueden escanear el QR con la cámara de su celular o abrir el enlace de la página en un navegador. No necesitan instalar QRVidea. Si configuraste restricciones de acceso, deberán cumplirlas para ver el contenido.', 'They can scan the QR with their phone camera or open the page link in a browser. They do not need to install QRVidea. If you configured access restrictions, viewers must meet them to see the content.', '访客可以用手机相机扫描二维码，或在浏览器中打开页面链接，无需安装 QRVidea。如果设置了访问限制，访客需要满足相应条件才能查看内容。')},
  {id: 'registro-inicio-sesion', category: 'getting-started', featured: false, order: 6,
    question: text('¿Cómo me registro o inicio sesión?', 'How do I sign up or sign in?', '如何注册或登录？'),
    answer: text('En Crear cuenta, registra tu correo y una contraseña que cumpla los requisitos del formulario. Si ya tienes una cuenta, usa Iniciar sesión con el mismo correo. Revisa el mensaje del formulario si no puedes continuar.', 'On Create account, enter your email and a password that meets the form requirements. If you already have an account, sign in with the same email. Check the form message if you cannot continue.', '在创建账户页面填写邮箱，并设置符合表单要求的密码。已有账户可使用相同邮箱登录。如果无法继续，请查看表单中的具体提示。')},
  {id: 'borrador-publicacion', category: 'editor', featured: false, order: 7,
    question: text('¿Qué diferencia hay entre guardar un borrador y publicar?', 'What is the difference between saving a draft and publishing?', '保存草稿和发布有什么区别？'),
    answer: text('Guardar borrador conserva tu trabajo para seguir editándolo. Publicar hace visible la versión publicada mediante el enlace y el QR, de acuerdo con sus permisos. Los cambios posteriores deben publicarse de nuevo para que los visitantes los vean.', 'Saving a draft keeps your work for further editing. Publishing makes the published version available through its link and QR, subject to its permissions. Later changes must be published again for visitors to see them.', '保存草稿会保留编辑内容，方便继续修改。发布后，访客可根据访问权限，通过链接和二维码查看已发布版本。后续修改需要重新发布才会对访客生效。')},
  {id: 'descargar-qr', category: 'qr-codes', featured: false, order: 8,
    question: text('¿Dónde descargo mi código QR?', 'Where can I download my QR code?', '在哪里下载二维码？'),
    answer: text('Abre la página publicada o entra a la administración de códigos QR. Usa la opción de descarga y elige uno de los formatos disponibles. Verifica que corresponda a la página que deseas compartir.', 'Open the published page or go to QR code management. Use the download option and choose an available format. Check that the code points to the page you want to share.', '打开已发布页面，或进入二维码管理，使用下载功能选择可用格式。下载前请确认二维码对应的是要分享的页面。')},
  {id: 'imprimir-qr', category: 'qr-codes', featured: false, order: 9,
    question: text('¿Qué debo revisar antes de imprimir un QR?', 'What should I check before printing a QR?', '打印二维码前需要检查什么？'),
    answer: text('Descarga el archivo del QR, conserva su margen libre y evita estirarlo o recortarlo. Prueba una impresión al tamaño real y escanéala con varios celulares antes de imprimir más copias. Comprueba también que la página esté publicada y accesible.', 'Download the QR file, keep its clear margin and avoid stretching or cropping it. Test a print at its actual size with several phones before printing more copies. Also check that the page is published and accessible.', '下载二维码文件，保留四周留白，避免拉伸或裁切。正式批量打印前，先按实际尺寸试印，并用不同手机扫码。还需要确认页面已发布且可访问。')},
  {id: 'qr-no-abre', category: 'qr-codes', featured: false, order: 10,
    question: text('¿Qué hago si el QR no abre mi página?', 'What if the QR does not open my page?', '扫码后无法打开页面怎么办？'),
    answer: text('Abre primero el enlace de la página para comprobar que funciona. Revisa su publicación, vigencia y permisos, además de la conexión del celular. En un entorno local, el celular debe poder acceder a la dirección del equipo: una dirección 127.0.0.1 no apunta a tu computadora desde otro dispositivo.', 'First open the page link to check that it works. Check publication status, validity, permissions and the phone connection. In a local environment, the phone must be able to reach your computer address: 127.0.0.1 on another device does not point to your computer.', '先直接打开页面链接，确认链接是否可用。检查发布状态、有效期、访问权限及手机网络。本地开发环境中，手机需要能访问电脑的网络地址；手机上的 127.0.0.1 并不指向你的电脑。')},
  {id: 'subir-archivos', category: 'multimedia', featured: false, order: 11,
    question: text('¿Cómo agrego archivos a una página?', 'How do I add files to a page?', '如何给页面添加文件？'),
    answer: text('En el editor, elige el tipo de contenido y selecciona un archivo de la biblioteca o carga uno nuevo. Después, revisa el bloque en el lienzo. Para reemplazar una imagen, selecciona ese elemento y usa Elegir o reemplazar archivo en sus propiedades.', 'In the editor, choose a content type and select a library file or upload a new one. Then review the block on the canvas. To replace an image, select that element and use Choose or replace file in its properties.', '在编辑器中选择内容类型，从素材库选择文件或上传新文件，然后检查画布中的区块。更换图片时，先选中该图片元素，再使用属性面板中的选择或替换素材功能。')},
  {id: 'error-carga', category: 'multimedia', featured: false, order: 12,
    question: text('¿Qué hago si falla una carga?', 'What should I do if an upload fails?', '文件上传失败怎么办？'),
    answer: text('Revisa el mensaje de error, el formato del archivo y la conexión. Confirma que tu sesión siga activa y que el archivo cumpla los límites indicados en la pantalla de carga. Vuelve a intentarlo cuando hayas corregido el problema.', 'Check the error message, file format and connection. Confirm your session is still active and the file meets the limits shown on the upload screen. Retry after correcting the problem.', '查看错误提示，检查文件格式和网络连接。确认登录会话仍然有效，并检查文件是否符合上传页面显示的限制。解决问题后重新上传。')},
  {id: 'procesamiento-archivos', category: 'multimedia', featured: false, order: 13,
    question: text('¿Por qué un archivo aparece como pendiente o en procesamiento?', 'Why is a file pending or processing?', '为什么文件显示等待处理或处理中？'),
    answer: text('Algunos archivos requieren procesamiento después de cargarse. Espera a que estén listos y actualiza su estado. Si aparece un error, revisa el detalle y usa la opción de reintento disponible o reemplaza el archivo. No cierres una carga que todavía esté enviando datos.', 'Some files require processing after upload. Wait until they are ready and refresh their status. If an error appears, review the details and use the available retry option or replace the file. Do not close an upload while it is still sending data.', '部分文件上传后还需要处理。请等待文件就绪，并刷新状态查看结果。如果处理失败，查看错误详情，使用可用的重试功能或更换文件。文件仍在传输时请勿关闭上传页面。')},
  {id: 'elegir-plantilla', category: 'editor', featured: false, order: 14,
    question: text('¿Cómo elijo una plantilla para mi página?', 'How do I choose a page template?', '如何选择页面模板？'),
    answer: text('Abre Plantillas en el editor y busca una opción por nombre o escenario. Revisa su vista previa antes de aplicarla. Sustituye el contenido de ejemplo por tus propios textos y archivos, y guarda tu trabajo antes de cambiar de plantilla.', 'Open Templates in the editor and search by name or scenario. Review the preview before applying one. Replace sample content with your own text and files, and save your work before switching templates.', '在编辑器中打开整页模板，按名称或场景查找，并先查看预览。应用后，将示例文字和文件替换为自己的内容。切换模板前请先保存已有工作。')},
  {id: 'bloques-sin-vincular', category: 'editor', featured: false, order: 15,
    question: text('¿Por qué me pide vincular contenido antes de publicar?', 'Why am I asked to link content before publishing?', '为什么发布时提示先绑定真实内容？'),
    answer: text('Los bloques de video, columnas, categorías o formularios pueden incluir ejemplos sin vincular. Selecciona cada bloque señalado y vincula contenido real desde sus propiedades, o elimina el bloque si no lo necesitas. Después, revisa la vista previa e intenta publicar de nuevo.', 'Video, column, category or form blocks may include unlinked examples. Select each flagged block and link real content in its properties, or remove it if you do not need it. Then check the preview and try publishing again.', '视频、专栏、分类或信息采集区块可能带有尚未绑定的示例内容。请选中提示中的区块，在属性中绑定真实内容；不需要的区块可以删除。检查预览后，再次发布。')},
  {id: 'vista-movil', category: 'editor', featured: false, order: 16,
    question: text('¿Puedo revisar mi página en celular y computadora?', 'Can I preview my page on mobile and desktop?', '可以检查手机端和桌面端的页面效果吗？'),
    answer: text('Sí. Usa el selector de vista del editor para revisar distintos tamaños. Abre también la vista previa y prueba la página publicada en dispositivos reales. Comprueba que los textos, imágenes, botones y archivos se vean y funcionen correctamente.', 'Yes. Use the editor view selector to check different sizes. Also open the preview and test the published page on real devices. Check that text, images, buttons and files display and work correctly.', '可以。使用编辑器的视图选择器检查不同尺寸，也可以打开预览，并在真实设备上测试发布后的页面。请检查文字、图片、按钮及文件是否正常显示和使用。')},
  {id: 'recuperar-acceso', category: 'account-support', featured: false, order: 17,
    question: text('¿Cómo recupero el acceso a mi cuenta?', 'How do I recover access to my account?', '如何找回账户访问权限？'),
    answer: text('Si guardaste un código de recuperación desde la seguridad de tu cuenta, abre Recuperar acceso e ingresa tu correo, un código válido y una nueva contraseña. Guarda tus códigos en un lugar seguro. Esta opción utiliza códigos de recuperación, no un correo automático de restablecimiento.', 'If you saved a recovery code from your account security settings, open Recover access and enter your email, a valid code and a new password. Keep your codes somewhere safe. This option uses recovery codes rather than an automatic password-reset email.', '如果曾在账户安全设置中保存恢复码，可打开找回账户页面，填写邮箱、有效恢复码和新密码。请妥善保存恢复码。该功能使用恢复码，不会自动发送密码重置邮件。')},
  {id: 'seguridad-cuenta', category: 'account-support', featured: false, order: 18,
    question: text('¿Dónde cambio mi contraseña y reviso mis sesiones?', 'Where can I change my password and review sessions?', '在哪里修改密码并查看登录会话？'),
    answer: text('Entra a Cuenta y abre la sección de seguridad. Ahí puedes cambiar tu contraseña, revisar las sesiones y generar códigos de recuperación. Cierra las sesiones que no reconozcas y no compartas tus contraseñas ni códigos.', 'Go to Account and open security settings. You can change your password, review sessions and generate recovery codes there. End sessions you do not recognize, and do not share your password or codes.', '进入账户的安全设置，可以修改密码、查看登录会话并生成恢复码。请结束不认识的会话，不要与他人分享密码或恢复码。')},
];

export const copy = {
  name: text('Preguntas frecuentes', 'Frequently asked questions', '常见问题'),
  skip: text('Ir al contenido', 'Skip to content', '跳到主要内容'),
  eyebrow: text('PREGUNTAS FRECUENTES', 'FREQUENTLY ASKED QUESTIONS', '常见问题'),
  homeTitle: text('¿Tienes alguna pregunta?', 'Have a question?', '有什么想了解的？'),
  homeIntro: text('Todo lo que necesitas saber para empezar con QRVidea.', 'What you need to know to get started with QRVidea.', '了解开始使用 QRVidea 所需的信息。'),
  viewAll: text('Ver todas las preguntas', 'View all questions', '查看全部问题'),
  helpEyebrow: text('CENTRO DE AYUDA', 'HELP CENTER', '帮助中心'),
  title: text('¿En qué podemos ayudarte?', 'How can we help you?', '有什么可以帮你？'),
  intro: text('Encuentra respuestas sobre QRVidea.', 'Find answers about QRVidea.', '查找有关 QRVidea 的解答。'),
  home: text('Inicio', 'Home', '首页'),
  search: text('Buscar en preguntas y respuestas', 'Search questions and answers', '搜索问题和答案'),
  placeholder: text('Por ejemplo: imprimir, video, contraseña…', 'For example: print, video, password…', '例如：打印、视频、密码……'),
  categoryLabel: text('Categorías de ayuda', 'Help categories', '帮助分类'),
  count: text('{count} preguntas', '{count} questions', '{count} 个问题'),
  clear: text('Limpiar filtros', 'Clear filters', '清空筛选'),
  empty: text('No encontramos respuestas con esos filtros.', 'No answers match these filters.', '没有找到符合条件的解答。'),
  emptyHint: text('Prueba otra palabra o consulta todas las categorías.', 'Try another word or browse all categories.', '试试其他关键词，或查看全部分类。'),
  closingTitle: text('Empieza a compartir con QRVidea.', 'Start sharing with QRVidea.', '开始用 QRVidea 分享内容。'),
  closingLink: text('Crea tu primer código QR', 'Create your first QR code', '创建你的第一个二维码'),
  description: text('Respuestas sobre códigos QR, archivos, plantillas, publicación y tu cuenta de QRVidea.', 'Answers about QR codes, files, templates, publishing and your QRVidea account.', '了解 QRVidea 二维码、文件、模板、页面发布和账户的常见问题。'),
};
export function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim();
}
export function filterFAQs(locale: Locale, category: Category, query: string) {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return faqs.filter(item => (category === 'all' || item.category === category) &&
    words.every(word => normalizeSearch(`${item.question[locale]} ${item.answer[locale]}`).includes(word)))
    .sort((a, b) => a.order - b.order);
}
