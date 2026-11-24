(() => {
  const messages = {
    'es-MX': {
      language: 'Idioma', primaryNavigation: 'Navegación principal', documentTitle: 'QRVidea · Gestión de contenido', workspace: 'Espacio de trabajo', myCompany: 'Mi empresa', pagesAndQr: 'Páginas y QR', localVersion: 'Versión local de desarrollo',
      breadcrumb: 'Contenido / Páginas y QR', developmentView: 'Vista de desarrollo', shareKicker: 'CONTENIDO PARA COMPARTIR',
      headline: 'Convierte tus archivos en una página con QR.', intro: 'Crea una página, sube videos y otros archivos, y publica un enlace que puedes imprimir.',
      newPage: 'Nueva página', stepContent: 'PASO 01 / CONTENIDO', preparePage: 'Preparar página', close: 'Cerrar', pageTitle: 'Título de la página',
      titlePlaceholder: 'Ej. Catálogo de productos de octubre', description: 'Descripción', descriptionPlaceholder: 'Cuéntale a tus clientes qué encontrarán aquí',
      optionalTranslations: 'English / 简体中文 (opcional)', translationHint: 'Añade traducciones para el título y la descripción. Si faltan, se mostrará la versión en español.',
      createDraft: 'Crear borrador', saveChanges: 'Guardar cambios', stepFiles: 'PASO 02 / ARCHIVOS', uploadContent: 'Subir contenido', chooseFiles: 'Elegir archivos',
      fileHint: 'Video MP4/WebM, imagen PNG/JPG/WebP, audio MP3/WAV/OGG o PDF · hasta 100 MB cada uno',
      privateUntilPublish: 'La página seguirá privada hasta que selecciones Publicar.', publishQr: 'Publicar y generar QR', publishChanges: 'Publicar cambios',
      library: 'TU BIBLIOTECA', pages: 'Páginas', pageCount: '{count} {noun}', pageSingular: 'página', pagePlural: 'páginas',
      emptyTitle: 'Aún no tienes páginas.', emptyBody: 'Crea una página para convertir tus archivos en un QR compartible.',
      published: 'Publicada', paused: 'Pausada', draft: 'Borrador', noDescription: 'Sin descripción', filesCount: '{count} archivos',
      continue: 'Continuar', edit: 'Editar', viewPage: 'Ver página', pause: 'Pausar', resume: 'Reanudar', remove: 'Quitar',
      uploaded: '{name} · {size} KB', publishedNotice: 'Página publicada. Descarga el QR y prueba el enlace antes de imprimir.', stateUpdated: 'Estado actualizado.',
      removedNotice: 'Archivo quitado del borrador. Si está publicado, vuelve a publicar los cambios.', draftSaved: 'Borrador guardado. Sube tus archivos.',
      changesSaved: 'Cambios guardados en el borrador. Publícalos cuando estén listos.', uploading: 'Subiendo {name}…', uploadDone: '{name} subido.',
      sharedContent: 'CONTENIDO COMPARTIDO', viewerFooter: 'Estás viendo contenido publicado en QRVidea.', openPdf: 'Abrir PDF: {name}', unavailable: 'Este contenido no está disponible.',
      errorTitle: 'Agrega un título.', errorPageNotFound: 'Página no encontrada.', errorAssetNotFound: 'Archivo no encontrado.',
      errorAssetUnavailable: 'Archivo no disponible.', errorFileInvalid: 'Formato no compatible o archivo inválido. Máximo 100 MB.',
      errorNoAssets: 'Sube al menos un archivo antes de publicar.', errorNotPublished: 'La página aún no está publicada.',
      errorBadRequest: 'Solicitud inválida.', errorTooLarge: 'El archivo o la solicitud supera el límite de 100 MB.',
      errorGeneric: 'No se pudo completar la operación.', errorAuth: 'Inicia sesión o prueba como invitado.', errorForbidden: 'No tienes acceso a este contenido.',
      errorGuestLimit: 'La prueba permite una página.', errorLogin: 'Correo o contraseña incorrectos.',
      errorRegistration: 'Usa un correo válido. Usa entre 8 y 20 caracteres con mayúsculas, minúsculas y números.', errorEmailTaken: 'Este correo ya está registrado.',
      dashboard: 'Resumen', assets: 'Archivos', analytics: 'Datos', account: 'Cuenta', dashboardKicker: 'TU ESPACIO', dashboardTitle: 'Tu contenido, de un vistazo.',
      dashboardIntro: 'Revisa tus páginas y continúa donde lo dejaste.', managePages: 'Gestionar páginas', recentPages: 'Páginas recientes', allPages: 'Ver todas',
      summaryPages: 'Páginas', summaryPublished: 'Publicadas', summaryFiles: 'Archivos', summaryOpens: 'Aperturas',
      assetsKicker: 'BIBLIOTECA DE ARCHIVOS', assetsTitle: 'Tus videos y archivos.', assetsIntro: 'Consulta lo que has subido y la página a la que pertenece.',
      addContent: 'Añadir contenido', emptyAssets: 'Aún no has subido archivos.', analyticsKicker: 'ACTIVIDAD', analyticsTitle: 'Aperturas de tus páginas.',
      analyticsIntro: 'Cuenta aperturas de página, no personas únicas ni escaneos confirmados.', opens: '{count} aperturas',
      accountKicker: 'CUENTA', accountTitle: 'Tu espacio de trabajo.', accountIntro: 'Consulta el acceso y los límites de este entorno local.',
      guestIdentity: 'Estás usando una prueba sin registro.', registeredIdentity: 'Sesión iniciada como {email}.',
      guestLimit: 'La prueba dura 14 días desde tu primer QR: 3 códigos, 500 MB totales y 100 MB por archivo.', registeredLimit: 'Cuenta registrada en este entorno local.',
      registerToKeep: 'Crear cuenta para conservar tu trabajo', logout: 'Cerrar sesión',
      signIn: 'Iniciar sesión', register: 'Crear cuenta', home: 'Inicio', yourWorkspace: 'TU ESPACIO', email: 'Correo electrónico', password: 'Contraseña',
      registerTitle: 'Crea tu cuenta.', registerIntro: 'Guarda tus páginas y continúa tu trabajo.', loginTitle: 'Bienvenido de nuevo.', loginIntro: 'Entra a tu espacio de QRVidea.',
      createAccount: 'Crear cuenta', haveAccount: '¿Ya tienes cuenta? Inicia sesión', needAccount: '¿No tienes cuenta? Regístrate', or: 'o',
      tryNow: 'Probar sin registrarme', trialNote: "La prueba de 14 días empieza con tu primer QR. Al vencer, se pausa el acceso público; se conservan los archivos y se restablece el acceso al mejorar el plan. 3 códigos QR · 1,000 escaneos en total · 500 MB de espacio total · 100 MB por archivo · Videos de hasta 3 minutos · 6 conversiones en total",
      menu: 'Menú', features: 'Funciones', trialNav: 'Prueba', plansNav: 'Planes y cuotas', casesNav: 'Casos por sector', faqNav: 'Preguntas frecuentes', createQr: 'Crear QR', heroEyebrow: 'TU CONTENIDO, EN UN SOLO QR', heroLine1: 'Convierte tus videos, imágenes y más', heroLine2: 'en un código QR.', heroLead: 'Sube tu contenido, organízalo en una página y comparte un QR que puedes imprimir y actualizar.', firstQr: 'Crear mi primer QR', howItWorks: 'Cómo funciona', trialShort: '14 días · Varios archivos · Hasta 100 MB por archivo', workflowKicker: 'DE ARCHIVOS A UNA EXPERIENCIA', workflowTitle: 'Tu contenido, listo para el mundo físico.', workflowOne: 'Agrega videos y otros archivos a una página.', workflowTwo: 'El contenido se muestra en una página fácil de abrir desde el celular.', workflowThree: 'Imprime un código nítido que conserva su dirección al actualizar el contenido.', trialKicker: 'PRUEBA EL FLUJO', trialTitle: 'Empieza con un archivo pequeño.',
      welcomeKicker: 'VIDEOS PARA COMPARTIR', welcomeTitle: 'Un QR para mostrar lo que hace tu negocio.',
      welcomeIntro: 'Sube videos, imágenes, audio y PDF a una página que puedes actualizar sin cambiar el código impreso.',
      welcomeStepOne: 'Sube tus archivos', welcomeStepTwo: 'Publica una página', welcomeStepThree: 'Descarga y prueba tu QR',
      qrPreview: 'Código QR de esta página', trialQrNote: 'Este QR de prueba vence el {date}. Crea una cuenta para conservarlo.'
    },
    en: {
      language: 'Language', primaryNavigation: 'Main navigation', documentTitle: 'QRVidea · Content management', workspace: 'Workspace', myCompany: 'My company', pagesAndQr: 'Pages & QR', localVersion: 'Local development version',
      breadcrumb: 'Content / Pages & QR', developmentView: 'Development view', shareKicker: 'CONTENT TO SHARE',
      headline: 'Turn your files into a page with a QR code.', intro: 'Create a page, upload videos and other files, then publish a link you can print.',
      newPage: 'New page', stepContent: 'STEP 01 / CONTENT', preparePage: 'Prepare page', close: 'Close', pageTitle: 'Page title',
      titlePlaceholder: 'E.g. October product catalog', description: 'Description', descriptionPlaceholder: 'Tell your customers what they will find here',
      optionalTranslations: 'English / 简体中文 (optional)', translationHint: 'Add translated titles and descriptions. Missing text falls back to Spanish.',
      createDraft: 'Create draft', saveChanges: 'Save changes', stepFiles: 'STEP 02 / FILES', uploadContent: 'Upload content', chooseFiles: 'Choose files',
      fileHint: 'MP4/WebM video, PNG/JPG/WebP image, MP3/WAV/OGG audio, or PDF · up to 100 MB each',
      privateUntilPublish: 'The page stays private until you select Publish.', publishQr: 'Publish and generate QR', publishChanges: 'Publish changes',
      library: 'YOUR LIBRARY', pages: 'Pages', pageCount: '{count} {noun}', pageSingular: 'page', pagePlural: 'pages',
      emptyTitle: 'You have no pages yet.', emptyBody: 'Create a page to turn your files into a shareable QR code.',
      published: 'Published', paused: 'Paused', draft: 'Draft', noDescription: 'No description', filesCount: '{count} files',
      continue: 'Continue', edit: 'Edit', viewPage: 'View page', pause: 'Pause', resume: 'Resume', remove: 'Remove',
      uploaded: '{name} · {size} KB', publishedNotice: 'Page published. Download the QR code and test the link before printing.', stateUpdated: 'Status updated.',
      removedNotice: 'File removed from the draft. Publish the changes again if this page is live.', draftSaved: 'Draft saved. Upload your files.',
      changesSaved: 'Changes saved in the draft. Publish when ready.', uploading: 'Uploading {name}…', uploadDone: '{name} uploaded.',
      sharedContent: 'SHARED CONTENT', viewerFooter: 'You are viewing content published on QRVidea.', openPdf: 'Open PDF: {name}', unavailable: 'This content is unavailable.',
      errorTitle: 'Add a title.', errorPageNotFound: 'Page not found.', errorAssetNotFound: 'File not found.',
      errorAssetUnavailable: 'File unavailable.', errorFileInvalid: 'Unsupported format or invalid file. Maximum 100 MB.',
      errorNoAssets: 'Upload at least one file before publishing.', errorNotPublished: 'This page has not been published.',
      errorBadRequest: 'Invalid request.', errorTooLarge: 'The file or request exceeds the 100 MB limit.',
      errorGeneric: 'The operation could not be completed.', errorAuth: 'Sign in or try as a guest.', errorForbidden: 'You do not have access to this content.',
      errorGuestLimit: 'The trial allows one page.', errorLogin: 'Incorrect email or password.',
      errorRegistration: 'Use a valid email. Use 8–20 characters with at least one uppercase letter, one lowercase letter and one number.', errorEmailTaken: 'This email is already registered.',
      dashboard: 'Overview', assets: 'Files', analytics: 'Analytics', account: 'Account', dashboardKicker: 'YOUR WORKSPACE', dashboardTitle: 'Your content at a glance.',
      dashboardIntro: 'Review your pages and pick up where you left off.', managePages: 'Manage pages', recentPages: 'Recent pages', allPages: 'View all',
      summaryPages: 'Pages', summaryPublished: 'Published', summaryFiles: 'Files', summaryOpens: 'Opens',
      assetsKicker: 'FILE LIBRARY', assetsTitle: 'Your videos and files.', assetsIntro: 'See your uploads and the page each belongs to.',
      addContent: 'Add content', emptyAssets: 'You have not uploaded files yet.', analyticsKicker: 'ACTIVITY', analyticsTitle: 'Page opens.',
      analyticsIntro: 'Counts page opens, not unique people or confirmed scans.', opens: '{count} opens',
      accountKicker: 'ACCOUNT', accountTitle: 'Your workspace.', accountIntro: 'Review access and limits in this local environment.',
      guestIdentity: 'You are using a trial without registration.', registeredIdentity: 'Signed in as {email}.',
      guestLimit: 'The trial lasts 14 days and allows one page with multiple files, up to 100 MB each.', registeredLimit: 'Registered account in this local environment.',
      registerToKeep: 'Create an account to keep your work', logout: 'Sign out',
      signIn: 'Sign in', register: 'Create account', home: 'Home', yourWorkspace: 'YOUR WORKSPACE', email: 'Email', password: 'Password',
      registerTitle: 'Create your account.', registerIntro: 'Save your pages and keep working.', loginTitle: 'Welcome back.', loginIntro: 'Enter your QRVidea workspace.',
      createAccount: 'Create account', haveAccount: 'Already have an account? Sign in', needAccount: 'No account? Register', or: 'or',
      tryNow: 'Try without registering', trialNote: "Your 14-day trial starts with your first QR code. At expiry, public access pauses; files remain and access resumes with a plan upgrade. 3 QR codes · 1,000 scans total · 500 MB total storage · 100 MB per file · Videos up to 3 minutes · 6 transcodes total",
      menu: 'Menu', features: 'Features', trialNav: 'Trial', plansNav: 'Plans & quotas', casesNav: 'Industry cases', faqNav: 'FAQ', createQr: 'Create QR', heroEyebrow: 'YOUR CONTENT, ONE QR CODE', heroLine1: 'Turn videos, images and more', heroLine2: 'into a QR code.', heroLead: 'Upload your content, organize it on a page, and share a QR code you can print and update.', firstQr: 'Create my first QR', howItWorks: 'How it works', trialShort: '14 days · Multiple files · Up to 100 MB each', workflowKicker: 'FROM FILES TO EXPERIENCE', workflowTitle: 'Bring your content into the physical world.', workflowOne: 'Add videos and other files to a page.', workflowTwo: 'Your content appears on a page that is easy to open on a phone.', workflowThree: 'Print a sharp code that keeps the same link as you update content.', trialKicker: 'TRY THE FLOW', trialTitle: 'Start with a small file.',
      welcomeKicker: 'VIDEOS TO SHARE', welcomeTitle: 'One QR code to show what your business does.',
      welcomeIntro: 'Upload videos, images, audio, and PDFs to a page you can update without changing the printed code.',
      welcomeStepOne: 'Upload your files', welcomeStepTwo: 'Publish a page', welcomeStepThree: 'Download and test your QR',
      qrPreview: 'QR code for this page', trialQrNote: 'This trial QR expires on {date}. Create an account to keep it.'
    },
    'zh-CN': {
      language: '语言', primaryNavigation: '主导航', documentTitle: 'QRVidea · 内容管理', workspace: '工作区', myCompany: '我的企业', pagesAndQr: '内容页与二维码', localVersion: '本地开发版',
      breadcrumb: '内容 / 页面与二维码', developmentView: '开发预览', shareKicker: '便于分享的内容',
      headline: '把文件整理成可扫码访问的页面。', intro: '创建页面，上传视频等文件，发布可供打印的二维码链接。',
      newPage: '新建页面', stepContent: '第 01 步 / 内容', preparePage: '准备页面', close: '关闭', pageTitle: '页面标题',
      titlePlaceholder: '例如：十月产品目录', description: '描述', descriptionPlaceholder: '告诉客户这里有哪些内容',
      optionalTranslations: 'English / 简体中文（可选）', translationHint: '可填写标题与描述的译文。未填写的内容会回退为西班牙语。',
      createDraft: '创建草稿', saveChanges: '保存修改', stepFiles: '第 02 步 / 文件', uploadContent: '上传内容', chooseFiles: '选择文件',
      fileHint: 'MP4/WebM 视频、PNG/JPG/WebP 图片、MP3/WAV/OGG 音频或 PDF · 单个文件不超过 100 MB',
      privateUntilPublish: '点击发布前，此页面保持未公开状态。', publishQr: '发布并生成二维码', publishChanges: '发布修改',
      library: '内容库', pages: '页面', pageCount: '{count} 个页面', pageSingular: '页面', pagePlural: '页面',
      emptyTitle: '还没有页面。', emptyBody: '创建页面，把文件变成可分享的二维码。',
      published: '已发布', paused: '已暂停', draft: '草稿', noDescription: '暂无描述', filesCount: '{count} 个文件',
      continue: '继续', edit: '编辑', viewPage: '查看页面', pause: '暂停', resume: '恢复', remove: '移除',
      uploaded: '{name} · {size} KB', publishedNotice: '页面已发布。打印前请下载二维码并测试链接。', stateUpdated: '状态已更新。',
      removedNotice: '文件已从草稿移除。如果页面已发布，请再次发布修改。', draftSaved: '草稿已保存，请上传文件。',
      changesSaved: '修改已保存到草稿，准备好后再发布。', uploading: '正在上传 {name}…', uploadDone: '{name} 上传完成。',
      sharedContent: '分享内容', viewerFooter: '你正在查看发布在 QRVidea 上的内容。', openPdf: '打开 PDF：{name}', unavailable: '此内容暂不可用。',
      errorTitle: '请填写标题。', errorPageNotFound: '找不到页面。', errorAssetNotFound: '找不到文件。',
      errorAssetUnavailable: '文件不可访问。', errorFileInvalid: '文件格式不支持或文件无效，最大 100 MB。',
      errorNoAssets: '发布前请至少上传一个文件。', errorNotPublished: '页面尚未发布。',
      errorBadRequest: '请求无效。', errorTooLarge: '文件或请求超过 100 MB 限制。',
      errorGeneric: '操作未能完成。', errorAuth: '请登录或免注册试用。', errorForbidden: '你没有权限访问此内容。',
      errorGuestLimit: '试用账户仅能创建一个页面。', errorLogin: '邮箱或密码错误。',
      errorRegistration: '请输入有效邮箱。密码须为 8～20 位，并包含数字、大写和小写字母。', errorEmailTaken: '该邮箱已注册。',
      dashboard: '概览', assets: '文件', analytics: '数据', account: '账户', dashboardKicker: '你的工作区', dashboardTitle: '快速了解你的内容。',
      dashboardIntro: '查看页面并继续之前的工作。', managePages: '管理页面', recentPages: '最近的页面', allPages: '查看全部',
      summaryPages: '页面', summaryPublished: '已发布', summaryFiles: '文件', summaryOpens: '打开次数',
      assetsKicker: '文件库', assetsTitle: '你的视频和文件。', assetsIntro: '查看上传的文件及其所属页面。',
      addContent: '添加内容', emptyAssets: '还没有上传文件。', analyticsKicker: '访问情况', analyticsTitle: '页面打开次数。',
      analyticsIntro: '统计页面打开次数，不代表独立访客或已确认的扫码次数。', opens: '打开 {count} 次',
      accountKicker: '账户', accountTitle: '你的工作区。', accountIntro: '查看此本地环境的登录状态和试用限制。',
      guestIdentity: '你正在免注册试用。', registeredIdentity: '当前账户：{email}。',
      guestLimit: '试用期 14 天，可创建一个页面并上传多个文件，单文件最大 100 MB。', registeredLimit: '已在此本地环境注册。',
      registerToKeep: '注册以保留试用内容', logout: '退出登录',
      signIn: '登录', register: '注册', home: '首页', yourWorkspace: '你的工作区', email: '电子邮箱', password: '密码',
      registerTitle: '创建账户。', registerIntro: '保存页面并继续管理内容。', loginTitle: '欢迎回来。', loginIntro: '进入你的 QRVidea 工作区。',
      createAccount: '创建账户', haveAccount: '已有账户？去登录', needAccount: '没有账户？去注册', or: '或',
      tryNow: '免注册试用', trialNote: "从创建首个二维码开始试用 14 天。到期暂停公开访问，保留文件，升级后恢复。 3 个二维码 · 共 1,000 次扫描 · 500 MB 总空间 · 单文件最大 100 MB · 视频最长 3 分钟 · 共 6 次转码",
      menu: '菜单', features: '功能', trialNav: '试用', plansNav: '套餐与额度', casesNav: '行业案例', faqNav: '常见问题', createQr: '创建二维码', heroEyebrow: '所有内容，一个二维码', heroLine1: '把视频、图片等内容', heroLine2: '变成二维码。', heroLead: '上传并整理内容，生成可打印、内容可更新的二维码。', firstQr: '创建我的第一个二维码', howItWorks: '了解流程', trialShort: '14 天 · 多文件上传 · 单文件最大 100 MB', workflowKicker: '从文件到分享体验', workflowTitle: '让线下客户轻松查看你的内容。', workflowOne: '将视频等文件添加到内容页。', workflowTwo: '手机扫码即可打开你发布的内容页。', workflowThree: '下载清晰的二维码；更新内容后无需重新打印。', trialKicker: '体验流程', trialTitle: '从一个小文件开始。',
      welcomeKicker: '分享企业视频', welcomeTitle: '用一个二维码展示你的企业内容。',
      welcomeIntro: '把视频、图片、音频和 PDF 整理成页面，更新内容时无需更换已打印的二维码。',
      welcomeStepOne: '上传文件', welcomeStepTwo: '发布页面', welcomeStepThree: '下载并测试二维码',
      qrPreview: '此页面的二维码', trialQrNote: '此试用二维码将于 {date} 失效；注册后可保留。'
    }
  };

  Object.assign(messages['es-MX'], {
    libraryIntro: 'Organiza tus archivos y consulta dónde se utilizan.', assetState: 'Estado de los archivos',
    assetSearch: 'Buscar archivos', assetSearchPlaceholder: 'Buscar por nombre, categoría o etiqueta',
    allTypes: 'Todos los tipos', allCategories: 'Todas las categorías', allTags: 'Todas las etiquetas',
    videoKind: 'Video', imageKind: 'Imagen', audioKind: 'Audio', activeFiles: 'Biblioteca ({count})', recycleBin: 'Papelera ({count})',
    uploadFiles: 'Subir archivos', preview: 'Vista previa', manage: 'Gestionar', category: 'Categoría', tags: 'Etiquetas',
    tagsHint: 'Separa las etiquetas con comas. Máximo 10; hasta 40 caracteres cada una.', fileName: 'Nombre del archivo', fileType: 'Tipo',
    usedBy: 'Páginas que utilizan este archivo', unusedAsset: 'Sin páginas vinculadas', referenceCount: '{count} páginas vinculadas',
    versionCount: '{count} versiones guardadas', assetCount: '{count} resultados', clearFilters: 'Limpiar filtros',
    libraryNoResults: 'No hay archivos que coincidan. Prueba otros filtros.', trashEmpty: 'La papelera está vacía.',
    detailsTitle: 'Gestionar archivo', saveMetadata: 'Guardar cambios', metadataSaved: 'Cambios guardados.',
    replaceFile: 'Reemplazar archivo', replacementHint: 'Los cambios de nombre y archivo se muestran al volver a publicar las páginas. El QR conserva su dirección.',
    replacementDone: 'Nueva versión guardada. Vuelve a publicar las páginas para mostrarla.',
    moveToTrash: 'Mover a la papelera', restoreFile: 'Restaurar', trashedNotice: 'Archivo movido a la papelera.', restoredNotice: 'Archivo restaurado.',
    referenceBlock: 'Quita el archivo de las páginas vinculadas y publica los cambios antes de moverlo a la papelera.',
    noReferences: 'Puedes añadir este archivo desde el editor de una página.',
    trashRetentionNote: 'Los archivos de la papelera siguen guardados y pueden restaurarse.',
    pickFromLibrary: 'Elegir de la biblioteca', pickerTitle: 'Elegir archivos de la biblioteca', attachSelected: 'Añadir a la página',
    attachedNotice: 'Archivos añadidos al borrador.', pickerEmpty: 'No hay más archivos disponibles. Sube un archivo a la biblioteca.',
    unpublishedChanges: 'Cambios sin publicar', openFile: 'Abrir archivo', draftReference: 'En el borrador', publishedReference: 'En la versión publicada',
    saving: 'Guardando…', chooseAtLeastOne: 'Elige al menos un archivo.',
    errorAssetMetadata: 'Añade un nombre de hasta 160 caracteres, categoría de hasta 60 y un máximo de 10 etiquetas de 40 caracteres.',
    errorReplacementType: 'El archivo nuevo debe ser del mismo tipo: video, imagen, audio o PDF.',
    errorAssetReferenced: 'El archivo aún se utiliza en una página. Quita la referencia y publica los cambios primero.',
    removedNotice: 'Archivo quitado del borrador; sigue en la biblioteca. Si estaba publicado, vuelve a publicar los cambios.'
  });
  Object.assign(messages.en, {
    libraryIntro: 'Organize your files and see where they are used.', assetState: 'File status',
    assetSearch: 'Search files', assetSearchPlaceholder: 'Search by name, category or tag',
    allTypes: 'All types', allCategories: 'All categories', allTags: 'All tags',
    videoKind: 'Video', imageKind: 'Image', audioKind: 'Audio', activeFiles: 'Library ({count})', recycleBin: 'Recycle bin ({count})',
    uploadFiles: 'Upload files', preview: 'Preview', manage: 'Manage', category: 'Category', tags: 'Tags',
    tagsHint: 'Separate tags with commas. Up to 10 tags, 40 characters each.', fileName: 'File name', fileType: 'Type',
    usedBy: 'Pages using this file', unusedAsset: 'No linked pages', referenceCount: '{count} linked pages',
    versionCount: '{count} saved versions', assetCount: '{count} results', clearFilters: 'Clear filters',
    libraryNoResults: 'No files match. Try different filters.', trashEmpty: 'The recycle bin is empty.',
    detailsTitle: 'Manage file', saveMetadata: 'Save changes', metadataSaved: 'Changes saved.',
    replaceFile: 'Replace file', replacementHint: 'Name and file changes appear after you publish the pages again. The QR keeps the same link.',
    replacementDone: 'New version saved. Publish the pages again to show it.',
    moveToTrash: 'Move to recycle bin', restoreFile: 'Restore', trashedNotice: 'File moved to the recycle bin.', restoredNotice: 'File restored.',
    referenceBlock: 'Remove this file from linked pages and publish the changes before moving it to the recycle bin.',
    noReferences: 'You can add this file from a page editor.',
    trashRetentionNote: 'Files in the recycle bin remain stored and can be restored.',
    pickFromLibrary: 'Choose from library', pickerTitle: 'Choose files from your library', attachSelected: 'Add to page',
    attachedNotice: 'Files added to the draft.', pickerEmpty: 'No more files are available. Upload a file to the library.',
    unpublishedChanges: 'Unpublished changes', openFile: 'Open file', draftReference: 'In the draft', publishedReference: 'In the published version',
    saving: 'Saving…', chooseAtLeastOne: 'Choose at least one file.',
    errorAssetMetadata: 'Use a name up to 160 characters, a category up to 60, and up to 10 tags of 40 characters each.',
    errorReplacementType: 'The new file must have the same type: video, image, audio or PDF.',
    errorAssetReferenced: 'This file is still used by a page. Remove the reference and publish the changes first.',
    removedNotice: 'File removed from the draft and kept in the library. Publish again if the page is live.'
  });
  Object.assign(messages['zh-CN'], {
    libraryIntro: '整理文件，并查看文件被哪些页面使用。', assetState: '文件状态',
    assetSearch: '搜索文件', assetSearchPlaceholder: '搜索名称、分类或标签',
    allTypes: '所有类型', allCategories: '所有分类', allTags: '所有标签',
    videoKind: '视频', imageKind: '图片', audioKind: '音频', activeFiles: '素材库（{count}）', recycleBin: '回收站（{count}）',
    uploadFiles: '上传文件', preview: '预览', manage: '管理', category: '分类', tags: '标签',
    tagsHint: '用逗号分隔，最多 10 个标签，每个不超过 40 个字符。', fileName: '文件名称', fileType: '类型',
    usedBy: '使用此文件的页面', unusedAsset: '尚未被页面引用', referenceCount: '被 {count} 个页面引用',
    versionCount: '已保存 {count} 个文件版本', assetCount: '{count} 个结果', clearFilters: '清空筛选',
    libraryNoResults: '没有匹配的文件，请调整筛选条件。', trashEmpty: '回收站为空。',
    detailsTitle: '管理文件', saveMetadata: '保存修改', metadataSaved: '修改已保存。',
    replaceFile: '替换文件', replacementHint: '名称和文件替换在页面重新发布后对外生效，原二维码地址保持不变。',
    replacementDone: '新版本已保存，请重新发布相关页面以更新对外内容。',
    moveToTrash: '移入回收站', restoreFile: '恢复', trashedNotice: '文件已移入回收站。', restoredNotice: '文件已恢复。',
    referenceBlock: '请先从相关页面移除此文件，并重新发布这些页面，再移入回收站。',
    noReferences: '可在页面编辑器中从素材库选择此文件。',
    trashRetentionNote: '回收站中的文件仍保存在本地，可随时恢复。',
    pickFromLibrary: '从素材库选择', pickerTitle: '选择素材库文件', attachSelected: '添加到页面',
    attachedNotice: '文件已添加到草稿。', pickerEmpty: '没有其他可选文件，请先上传到素材库。',
    unpublishedChanges: '有未发布更新', openFile: '打开文件', draftReference: '用于草稿', publishedReference: '用于已发布版本',
    saving: '正在保存…', chooseAtLeastOne: '请至少选择一个文件。',
    errorAssetMetadata: '名称最多 160 字符、分类最多 60 字符，最多 10 个标签且每个最多 40 字符。',
    errorReplacementType: '替换文件的类型需相同：视频、图片、音频或 PDF。',
    errorAssetReferenced: '此文件仍被页面引用，请先移除引用并重新发布页面。',
    removedNotice: '文件已从草稿移除，仍保留在素材库中；如页面已发布，请重新发布修改。'
  });

  Object.assign(messages['es-MX'], {
    uploadQueue: 'Subidas', resumeHint: 'Puedes pausar la subida. Si cierras la página, vuelve a elegir el mismo archivo para continuar. Los archivos pendientes se conservan hasta 24 horas; en la prueba, hasta que venza.',
    upload_queued: 'En espera', upload_preparing: 'Verificando el archivo…', upload_uploading: 'Subiendo…', upload_paused: 'En pausa', upload_finalizing: 'Comprobando y guardando…', upload_complete: 'Archivo guardado', upload_needsFile: 'Elige el mismo archivo para continuar.',
    pauseUpload: 'Pausar', retryUpload: 'Continuar / reintentar', chooseResumeFile: 'Elegir archivo y continuar', cancelUpload: 'Cancelar subida', dismissUpload: 'Quitar de la lista',
    errorUploadNetwork: 'Se interrumpió la conexión. Puedes volver a intentarlo.', errorResumeFile: 'El archivo no coincide. Elige exactamente el mismo archivo.',
    errorUploadSession: 'La subida no está disponible. Inicia una nueva.', errorUploadExpired: 'La subida venció. Vuelve a elegir el archivo para iniciar una nueva.',
    errorUploadOffset: 'Los datos no coinciden con el progreso guardado. Reintenta la subida.', errorUploadIncomplete: 'Faltan partes del archivo. Continúa la subida.',
    errorUploadChecksum: 'La comprobación falló. Se liberó la reserva; selecciona Reintentar para volver a subir el archivo.', errorUploadLimit: 'Tienes demasiadas subidas pendientes. Continúa o cancela una primero.'
  });
  Object.assign(messages.en, {
    uploadQueue: 'Uploads', resumeHint: 'You can pause an upload. After closing the page, select the same file to resume. Pending uploads last up to 24 hours, or until your trial expires.',
    upload_queued: 'Waiting', upload_preparing: 'Checking file…', upload_uploading: 'Uploading…', upload_paused: 'Paused', upload_finalizing: 'Checking and saving…', upload_complete: 'File saved', upload_needsFile: 'Select the same file to resume.',
    pauseUpload: 'Pause', retryUpload: 'Resume / retry', chooseResumeFile: 'Select file and resume', cancelUpload: 'Cancel upload', dismissUpload: 'Dismiss',
    errorUploadNetwork: 'The connection was interrupted. You can retry.', errorResumeFile: 'This file does not match. Select the exact same file.',
    errorUploadSession: 'This upload is unavailable. Start a new upload.', errorUploadExpired: 'This upload expired. Select the file to start a new upload.',
    errorUploadOffset: 'The data does not match the saved progress. Retry the upload.', errorUploadIncomplete: 'Parts of the file are missing. Resume the upload.',
    errorUploadChecksum: 'File verification failed. The reservation was released; select Retry to upload the file again.', errorUploadLimit: 'Too many pending uploads. Resume or cancel one first.'
  });
  Object.assign(messages['zh-CN'], {
    uploadQueue: '上传任务', resumeHint: '可以暂停上传；关闭页面后，重新选择同一个文件即可续传。待上传文件最多保留 24 小时，试用任务保留至试用到期。',
    upload_queued: '等待上传', upload_preparing: '正在校验文件…', upload_uploading: '正在上传…', upload_paused: '已暂停', upload_finalizing: '正在校验并保存…', upload_complete: '文件已保存', upload_needsFile: '重新选择同一个文件即可继续。',
    pauseUpload: '暂停', retryUpload: '继续／重试', chooseResumeFile: '选择文件并续传', cancelUpload: '取消上传', dismissUpload: '移出任务列表',
    errorUploadNetwork: '连接中断，可以重试继续上传。', errorResumeFile: '文件不匹配，请选择原来上传的同一个文件。',
    errorUploadSession: '上传任务不可用，请重新上传。', errorUploadExpired: '上传任务已到期，请重新选择文件上传。',
    errorUploadOffset: '文件分块与已保存进度不一致，请重试。', errorUploadIncomplete: '文件尚未传完，请继续上传。',
    errorUploadChecksum: '文件完整性校验失败，预占空间已释放。点击重试可重新上传。', errorUploadLimit: '待上传任务过多，请先继续或取消已有任务。'
  });
  Object.assign(messages['es-MX'], {
    mediaState_queued: 'En espera de procesamiento', mediaState_processing: 'Preparando reproducción', mediaState_ready: 'Listo para publicar', mediaState_failed: 'No se pudo procesar',
    retryProcessing: 'Reintentar procesamiento', downloadOriginal: 'Descargar original',
    errorMediaNotReady: 'Espera a que terminen de procesarse los videos y audios antes de publicar. Si fallaron, reintenta o reemplaza el archivo.',
    errorMediaVersionChanged: 'El archivo cambió. Actualiza la página antes de reintentar.', errorMediaRetry: 'Este archivo no se puede reintentar ahora. Si ya agotó tres intentos, reemplázalo.',
    mediaError_invalid_media: 'No se reconoce el contenido del archivo. Comprueba el original o reemplázalo.',
    mediaError_encode_failed: 'No se pudo crear una versión reproducible. Reintenta o reemplaza el original.',
    mediaError_limits_exceeded: 'El archivo supera los límites de procesamiento local: 60 minutos y hasta 4K.',
    mediaError_timeout: 'El procesamiento tardó demasiado. Reintenta o sube una versión más corta.',
    mediaError_processor_unavailable: 'El servicio de procesamiento no está disponible. Inténtalo más tarde.',
    mediaError_interrupted: 'El procesamiento se interrumpió. Puedes volver a intentarlo.',
    mediaError_expired: 'La prueba venció durante el procesamiento.', mediaError_missing_source: 'No se encuentra el original. Vuelve a subirlo.',
    mediaPreviewError: 'El navegador no puede reproducir esta versión. Espera al procesamiento o descarga el original.'
  });
  Object.assign(messages.en, {
    mediaState_queued: 'Waiting for processing', mediaState_processing: 'Preparing playback', mediaState_ready: 'Ready to publish', mediaState_failed: 'Processing failed',
    retryProcessing: 'Retry processing', downloadOriginal: 'Download original',
    errorMediaNotReady: 'Wait for video and audio processing before publishing. Retry or replace any files that failed.',
    errorMediaVersionChanged: 'This file changed. Refresh before retrying.', errorMediaRetry: 'This file cannot be retried now. After three attempts, replace the file.',
    mediaError_invalid_media: 'The file content is not recognized. Check or replace the original.',
    mediaError_encode_failed: 'A playable version could not be created. Retry or replace the original.',
    mediaError_limits_exceeded: 'This file exceeds local processing limits: 60 minutes and up to 4K.',
    mediaError_timeout: 'Processing took too long. Retry or upload a shorter version.',
    mediaError_processor_unavailable: 'The processing service is unavailable. Try again later.',
    mediaError_interrupted: 'Processing was interrupted. You can retry.',
    mediaError_expired: 'The trial expired during processing.', mediaError_missing_source: 'The original is missing. Upload it again.',
    mediaPreviewError: 'Your browser cannot play this version. Wait for processing or download the original.'
  });
  Object.assign(messages['zh-CN'], {
    mediaState_queued: '等待处理', mediaState_processing: '正在生成播放版本', mediaState_ready: '处理完成，可发布', mediaState_failed: '处理失败',
    retryProcessing: '重新处理', downloadOriginal: '下载原文件',
    errorMediaNotReady: '请等待视频和音频处理完成后再发布；处理失败的文件可重试或替换。',
    errorMediaVersionChanged: '文件已更新，请刷新页面后再试。', errorMediaRetry: '当前无法重试；达到 3 次处理上限后，请替换文件。',
    mediaError_invalid_media: '无法识别文件内容，请检查或替换原文件。', mediaError_encode_failed: '未能生成可播放版本，请重试或替换原文件。',
    mediaError_limits_exceeded: '文件超出本地处理范围：最长 60 分钟、最高 4K。', mediaError_timeout: '处理耗时过长，请重试或上传较短版本。',
    mediaError_processor_unavailable: '媒体处理服务暂不可用，请稍后再试。', mediaError_interrupted: '处理已中断，可以重试。',
    mediaError_expired: '处理期间试用已到期。', mediaError_missing_source: '原文件不可用，请重新上传。',
    mediaPreviewError: '浏览器暂时无法播放此版本，请等待处理完成或下载原文件。'
  });
  const supported = Object.keys(messages);
  const SHARED_LANGUAGE_COOKIE = 'qrveo-language-bridge';
  const SHARED_LANGUAGE_MAX_AGE = 60 * 60 * 24 * 365;
  const normalize = value => {
    if (!value) return null;
    if (supported.includes(value)) return value;
    if (value.toLowerCase().startsWith('zh')) return 'zh-CN';
    if (value.toLowerCase().startsWith('en')) return 'en';
    if (value.toLowerCase().startsWith('es')) return 'es-MX';
    return null;
  };
  function readSharedLanguage() {
    const prefix = `${encodeURIComponent(SHARED_LANGUAGE_COOKIE)}=`;
    for (const part of document.cookie.split(';')) {
      const value = part.trim();
      if (!value.startsWith(prefix)) continue;
      try {
        return decodeURIComponent(value.slice(prefix.length));
      } catch (_) {
        return '';
      }
    }
    return '';
  }
  function writeSharedLanguage(value) {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${encodeURIComponent(SHARED_LANGUAGE_COOKIE)}=${encodeURIComponent(value)}; Path=/; SameSite=Lax; Max-Age=${SHARED_LANGUAGE_MAX_AGE}${secure}`;
  }
  let saved = null;
  try { saved = localStorage.getItem('qrveo-language'); } catch (_) { /* Storage may be disabled. */ }
  const query = new URLSearchParams(location.search).get('lang');
  let locale = normalize(query) || normalize(readSharedLanguage()) || normalize(saved) || 'es-MX';
  if (normalize(query)) {
    try { localStorage.setItem('qrveo-language', locale); } catch (_) { /* Switching works without storage. */ }
  }
  writeSharedLanguage(locale);
  Object.assign(messages['es-MX'], {
    team: 'Equipo', teamTitle: 'Tu equipo y sus permisos.', teamIntro: 'Comparte archivos y páginas dentro de tu empresa.',
    role_owner: 'Propietario', role_admin: 'Administrador', role_editor: 'Editor', role_viewer: 'Lector',
    workspaceRole: 'Tu rol: {role}', viewerNotice: 'Acceso de lectura: puedes consultar contenido y descargar sus códigos QR.', editorNotice: 'Puedes subir archivos y editar borradores. Un propietario o administrador debe publicar los cambios.', viewDetails: 'Ver detalles',
    teamMembers: 'Miembros', teamPermissions: 'Los editores preparan contenido; propietarios y administradores publican y gestionan miembros. Los lectores solo consultan. Solo el propietario asigna administradores.',
    inviteMember: 'Invitar a una persona', memberRole: 'Rol', createInvitation: 'Crear invitación', invitationHint: 'Comparte el enlace de forma privada. Caduca en 48 horas y requiere una cuenta con el correo invitado. No se envía correo automáticamente.',
    invitationLink: 'Enlace de invitación', copyInvitation: 'Copiar enlace', invitationCopied: 'Enlace copiado.', copyManually: 'Selecciona y copia el enlace.', invitationCreated: 'Invitación creada. Copia el enlace ahora; no se volverá a mostrar.',
    pendingInvitations: 'Invitaciones pendientes', noInvitations: 'No hay invitaciones pendientes.', revokeInvitation: 'Revocar', inviteExpires: 'Vence el {date}',
    invitationTitle: 'Invitación a un equipo', invitationDescription: 'Te invitaron a {name} con el rol de {role}.', acceptInvitation: 'Aceptar invitación',
    workspaceSettings: 'Nombre de la empresa', workspaceName: 'Nombre', createWorkspace: 'Crear otro espacio', newWorkspaceHint: 'Los archivos y permisos se mantienen separados entre empresas. Cambiar de espacio pausa la sesión de subida de esta página; puedes reanudarla al volver.',
    removeMember: 'Quitar acceso', removeMemberConfirm: '¿Quitar el acceso de {email}? Sus archivos y páginas permanecen en la empresa. Sus invitaciones pendientes se revocarán.', revokeInvitationConfirm: '¿Revocar la invitación de {email}? El enlace dejará de funcionar.',
    confirmAccessChange: 'Confirmar cambio de acceso', cancelAction: 'Cancelar', confirmAction: 'Confirmar', teamSaved: 'Cambios guardados.', roleFor: 'Rol de {email}',
    teamActivity: 'Actividad del equipo', teamActivityHint: 'Últimos 50 cambios de acceso y configuración.', noTeamActivity: 'Aún no hay cambios de acceso registrados.',
    teamEvent_workspace_created: 'Espacio creado', teamEvent_workspace_renamed: 'Nombre actualizado', teamEvent_invitation_created: 'Invitación creada', teamEvent_invitation_revoked: 'Invitación revocada', teamEvent_invitation_accepted: 'Invitación aceptada', teamEvent_member_role_changed: 'Rol actualizado', teamEvent_member_removed: 'Acceso retirado',
    errorWorkspaceAccess: 'Ya no tienes acceso a este espacio. Inicia sesión de nuevo o selecciona otro espacio.', errorRolePermission: 'Tu rol no permite esta acción.', errorWorkspaceName: 'Escribe un nombre de 1 a 80 caracteres.', errorTeamGuest: 'Crea una cuenta para trabajar en equipo.', errorTeamEmail: 'Escribe un correo válido.', errorAlreadyMember: 'Esta persona ya pertenece al equipo.', errorInvitationExists: 'Ya existe una invitación pendiente para este correo. Revócala antes de crear otra.', errorInvitation: 'La invitación no existe, venció o ya fue utilizada.', errorInvitationEmail: 'Inicia sesión con el correo al que se dirigió la invitación.', errorMember: 'Miembro no encontrado.', errorOwnerProtected: 'El propietario y tu propio acceso están protegidos. La transferencia de propiedad aún no está disponible.'
  });
  Object.assign(messages.en, {
    team: 'Team', teamTitle: 'Your team and their access.', teamIntro: 'Share files and pages within your company.',
    role_owner: 'Owner', role_admin: 'Administrator', role_editor: 'Editor', role_viewer: 'Viewer',
    workspaceRole: 'Your role: {role}', viewerNotice: 'Read-only access: view content and download its QR codes.', editorNotice: 'You can upload files and edit drafts. An owner or administrator must publish changes.', viewDetails: 'View details',
    teamMembers: 'Members', teamPermissions: 'Editors prepare content; owners and administrators publish and manage members. Viewers have read-only access. Only owners assign administrators.',
    inviteMember: 'Invite a person', memberRole: 'Role', createInvitation: 'Create invitation', invitationHint: 'Share the link privately. It expires in 48 hours and requires an account with the invited email. Email is not sent automatically.',
    invitationLink: 'Invitation link', copyInvitation: 'Copy link', invitationCopied: 'Link copied.', copyManually: 'Select and copy the link.', invitationCreated: 'Invitation created. Copy the link now; it will not be shown again.',
    pendingInvitations: 'Pending invitations', noInvitations: 'No pending invitations.', revokeInvitation: 'Revoke', inviteExpires: 'Expires {date}',
    invitationTitle: 'Team invitation', invitationDescription: 'You were invited to {name} as {role}.', acceptInvitation: 'Accept invitation',
    workspaceSettings: 'Company name', workspaceName: 'Name', createWorkspace: 'Create another workspace', newWorkspaceHint: 'Files and permissions stay separate between companies. Switching pauses uploads on this page; return to resume them.',
    removeMember: 'Remove access', removeMemberConfirm: 'Remove access for {email}? Their files and pages remain in the company. Their pending invitations will be revoked.', revokeInvitationConfirm: 'Revoke the invitation for {email}? The link will stop working.',
    confirmAccessChange: 'Confirm access change', cancelAction: 'Cancel', confirmAction: 'Confirm', teamSaved: 'Changes saved.', roleFor: 'Role for {email}',
    teamActivity: 'Team activity', teamActivityHint: 'Last 50 access and configuration changes.', noTeamActivity: 'No access changes recorded yet.',
    teamEvent_workspace_created: 'Workspace created', teamEvent_workspace_renamed: 'Name updated', teamEvent_invitation_created: 'Invitation created', teamEvent_invitation_revoked: 'Invitation revoked', teamEvent_invitation_accepted: 'Invitation accepted', teamEvent_member_role_changed: 'Role updated', teamEvent_member_removed: 'Access removed',
    errorWorkspaceAccess: 'You no longer have access to this workspace. Sign in again or select another workspace.', errorRolePermission: 'Your role does not allow this action.', errorWorkspaceName: 'Enter a name with 1–80 characters.', errorTeamGuest: 'Create an account to work with a team.', errorTeamEmail: 'Enter a valid email.', errorAlreadyMember: 'This person is already a member.', errorInvitationExists: 'A pending invitation already exists for this email. Revoke it before creating another.', errorInvitation: 'This invitation is invalid, expired or already used.', errorInvitationEmail: 'Sign in with the email addressed by the invitation.', errorMember: 'Member not found.', errorOwnerProtected: 'The owner and your own access are protected. Ownership transfer is not available yet.'
  });
  Object.assign(messages['zh-CN'], {
    team: '团队', teamTitle: '团队成员与访问权限。', teamIntro: '让同事共同管理企业素材、页面和二维码。',
    role_owner: '所有者', role_admin: '管理员', role_editor: '编辑者', role_viewer: '查看者',
    workspaceRole: '你的角色：{role}', viewerNotice: '当前为只读权限，可查看内容和下载二维码。', editorNotice: '你可以上传素材、编辑草稿；发布变更需要所有者或管理员操作。', viewDetails: '查看详情',
    teamMembers: '团队成员', teamPermissions: '编辑者准备内容；所有者和管理员负责发布、回收与成员管理；查看者只读。只有所有者可设置管理员。',
    inviteMember: '邀请成员', memberRole: '角色', createInvitation: '创建邀请', invitationHint: '请私下分享链接。链接 48 小时内有效，接收者须使用被邀请邮箱的账户加入。当前不会自动发送邮件。',
    invitationLink: '邀请链接', copyInvitation: '复制链接', invitationCopied: '链接已复制。', copyManually: '请选中并复制链接。', invitationCreated: '邀请已创建，请现在复制链接；刷新后不会再次显示。',
    pendingInvitations: '待接受的邀请', noInvitations: '暂无待接受的邀请。', revokeInvitation: '撤销邀请', inviteExpires: '到期：{date}',
    invitationTitle: '团队邀请', invitationDescription: '你受邀以“{role}”身份加入“{name}”。', acceptInvitation: '接受邀请',
    workspaceSettings: '企业名称', workspaceName: '名称', createWorkspace: '创建其他工作区', newWorkspaceHint: '不同企业的文件和权限各自独立。切换工作区会中断当前页面的上传，返回后可以继续上传。',
    removeMember: '移除成员', removeMemberConfirm: '确认移除 {email} 的访问权限？其文件和页面仍保留在企业中，其创建的待接受邀请将被撤销。', revokeInvitationConfirm: '确认撤销发给 {email} 的邀请？该链接将立即失效。',
    confirmAccessChange: '确认访问权限变更', cancelAction: '取消', confirmAction: '确认', teamSaved: '变更已保存。', roleFor: '{email} 的角色',
    teamActivity: '团队活动', teamActivityHint: '最近 50 条访问权限和工作区配置变更。', noTeamActivity: '暂无访问权限变更记录。',
    teamEvent_workspace_created: '创建工作区', teamEvent_workspace_renamed: '更新企业名称', teamEvent_invitation_created: '创建成员邀请', teamEvent_invitation_revoked: '撤销成员邀请', teamEvent_invitation_accepted: '接受团队邀请', teamEvent_member_role_changed: '调整成员角色', teamEvent_member_removed: '移除成员访问权限',
    errorWorkspaceAccess: '你已无权访问该工作区，请重新登录或切换其他工作区。', errorRolePermission: '当前角色无权执行此操作。', errorWorkspaceName: '请输入 1 至 80 个字符的名称。', errorTeamGuest: '注册账户后即可使用团队功能。', errorTeamEmail: '请输入有效的邮箱。', errorAlreadyMember: '该用户已经是团队成员。', errorInvitationExists: '该邮箱已有待接受的邀请，请先撤销原邀请。', errorInvitation: '邀请无效、已到期或已使用。', errorInvitationEmail: '请使用被邀请的邮箱登录后接受邀请。', errorMember: '未找到该成员。', errorOwnerProtected: '不能修改所有者或自己的权限；所有权转移尚未开放。'
  });
  Object.assign(messages['es-MX'], {
    accountTitle: 'Tu cuenta, bajo control.', accountIntro: 'Administra tu contraseña, recuperación y sesiones.',
    changePassword: 'Cambiar contraseña', passwordChangeHint: 'Las demás sesiones se cerrarán. Seguirás conectado aquí.', currentPassword: 'Contraseña actual', newPassword: 'Nueva contraseña', confirmPassword: 'Confirma la contraseña', passwordPolicy: 'Usa entre 8 y 20 caracteres con mayúsculas, minúsculas y números.', savePassword: 'Guardar contraseña', showPassword: 'Mostrar', hidePassword: 'Ocultar', passwordChanged: 'Contraseña actualizada. Las demás sesiones se cerraron.', savingSecurity: 'Guardando…',
    securityGuest: 'Crea una cuenta para configurar la seguridad y conservar tu contenido.', recoveryCodes: 'Códigos de recuperación', recoveryHint: 'Recupera tu cuenta sin correo usando uno de estos códigos. Guárdalos fuera de este navegador.', recoveryReplaceHint: 'Generar un nuevo juego invalida los códigos anteriores. Cada código sirve una sola vez.', recoveryRemaining: '{count} códigos disponibles.', recoveryNotSet: 'Aún no has guardado códigos de recuperación.', generateRecovery: 'Generar códigos', regenerateRecovery: 'Renovar códigos', recoveryHow: 'Ir a recuperación de cuenta', saveRecoveryCodes: 'Guarda tus códigos', recoveryOnce: 'Solo se muestran ahora. Quien tenga un código y tu correo podrá cambiar tu contraseña.', downloadRecovery: 'Descargar códigos',
    activeSessions: 'Sesiones activas', sessionsHint: 'Máximo 30 días, o 12 horas sin actividad. Los navegadores son aproximados; no representan dispositivos verificados.', refreshSessions: 'Actualizar', revokeOtherSessions: 'Cerrar otras sesiones', currentSession: 'Esta sesión', sessionStarted: 'Inicio: {date}', sessionLastSeen: 'Última actividad: {date}', revokeSession: 'Cerrar sesión', revokeSessionHint: 'Este navegador tendrá que iniciar sesión otra vez. Sus archivos y páginas se conservarán.', revokeOthersHint: 'Los demás navegadores tendrán que iniciar sesión otra vez. Continuarás conectado aquí.', sessionRevoked: 'Sesiones seleccionadas cerradas.', unknownBrowser: 'Navegador sin identificar',
    securityActivity: 'Actividad de seguridad', securityActivityHint: 'Últimos 20 inicios de sesión y cambios de seguridad de tu cuenta.', noSecurityActivity: 'Todavía no hay actividad registrada.', securityEvent_login: 'Inicio de sesión', securityEvent_password_changed: 'Contraseña actualizada', securityEvent_password_recovered: 'Contraseña recuperada', securityEvent_recovery_created: 'Códigos de recuperación renovados', securityEvent_sessions_revoked: 'Sesiones cerradas',
    forgotPassword: '¿Olvidaste tu contraseña?', recoverTitle: 'Recupera tu acceso.', recoverIntro: 'Usa tu correo y uno de los códigos que guardaste en tu cuenta.', recoveryCode: 'Código de recuperación', resetPassword: 'Restablecer contraseña', backToLogin: 'Volver a iniciar sesión', recoverNoCode: 'Si no guardaste un código, esta opción no podrá recuperar tu cuenta. Aún no hay recuperación por correo.', recoveryDone: 'Contraseña restablecida. Inicia sesión con tu nueva contraseña.',
    errorPasswordMismatch: 'Las contraseñas no coinciden.', errorPasswordPolicy: 'Usa entre 8 y 20 caracteres con mayúsculas, minúsculas y números.', errorPasswordUnchanged: 'Elige una contraseña diferente de la actual.', errorCurrentPassword: 'La contraseña actual no es correcta.', errorRecoveryCode: 'El correo o el código no es válido. El código podría haber sido usado o reemplazado.', errorLoginLimited: 'Demasiados intentos. Espera hasta 15 minutos y vuelve a intentarlo.', errorSessionNotFound: 'Esta sesión ya no está disponible. Actualiza la lista.', errorSecurityGuest: 'Crea una cuenta para configurar la seguridad.', errorRequestOrigin: 'La dirección de esta página no coincide con el servicio. Recarga la página e inténtalo de nuevo.', errorConnection: 'No se pudo conectar. Comprueba que QRVidea siga abierto y vuelve a intentarlo.'
  });
  Object.assign(messages.en, {
    accountTitle: 'Your account, in your hands.', accountIntro: 'Manage your password, recovery codes and sessions.',
    changePassword: 'Change password', passwordChangeHint: 'Other sessions will be signed out. You will stay signed in here.', currentPassword: 'Current password', newPassword: 'New password', confirmPassword: 'Confirm password', passwordPolicy: 'Use 8–20 characters with at least one uppercase letter, one lowercase letter and one number.', savePassword: 'Save password', showPassword: 'Show', hidePassword: 'Hide', passwordChanged: 'Password updated. Other sessions have been signed out.', savingSecurity: 'Saving…',
    securityGuest: 'Create an account to manage security and keep your content.', recoveryCodes: 'Recovery codes', recoveryHint: 'Recover your account without email using one of these codes. Store them outside this browser.', recoveryReplaceHint: 'Generating a new set replaces all previous codes. Each code can be used once.', recoveryRemaining: '{count} codes available.', recoveryNotSet: 'You have not set up recovery codes yet.', generateRecovery: 'Generate codes', regenerateRecovery: 'Replace codes', recoveryHow: 'Open account recovery', saveRecoveryCodes: 'Save your recovery codes', recoveryOnce: 'These are shown only now. Anyone with a code and your email can change your password.', downloadRecovery: 'Download codes',
    activeSessions: 'Active sessions', sessionsHint: 'Up to 30 days, or 12 hours without activity. Browser names are estimates, not verified devices.', refreshSessions: 'Refresh', revokeOtherSessions: 'Sign out other sessions', currentSession: 'This session', sessionStarted: 'Started: {date}', sessionLastSeen: 'Last active: {date}', revokeSession: 'Sign out', revokeSessionHint: 'This browser will need to sign in again. Its files and pages will be kept.', revokeOthersHint: 'Other browsers will need to sign in again. You will stay signed in here.', sessionRevoked: 'Selected sessions signed out.', unknownBrowser: 'Unidentified browser',
    securityActivity: 'Security activity', securityActivityHint: 'Your last 20 sign-ins and account security changes.', noSecurityActivity: 'No security activity recorded yet.', securityEvent_login: 'Signed in', securityEvent_password_changed: 'Password changed', securityEvent_password_recovered: 'Password recovered', securityEvent_recovery_created: 'Recovery codes replaced', securityEvent_sessions_revoked: 'Sessions signed out',
    forgotPassword: 'Forgot your password?', recoverTitle: 'Get back into your account.', recoverIntro: 'Use your email and a recovery code you saved from your account.', recoveryCode: 'Recovery code', resetPassword: 'Reset password', backToLogin: 'Back to sign in', recoverNoCode: 'If you did not save a code, this option cannot recover your account. Email recovery is not available yet.', recoveryDone: 'Password reset. Sign in with your new password.',
    errorPasswordMismatch: 'The passwords do not match.', errorPasswordPolicy: 'Use 8–20 characters with at least one uppercase letter, one lowercase letter and one number.', errorPasswordUnchanged: 'Choose a different password from your current one.', errorCurrentPassword: 'The current password is incorrect.', errorRecoveryCode: 'The email or code is invalid. The code may have been used or replaced.', errorLoginLimited: 'Too many attempts. Wait up to 15 minutes and try again.', errorSessionNotFound: 'This session is no longer available. Refresh the list.', errorSecurityGuest: 'Create an account to manage security.', errorRequestOrigin: 'This page address does not match the service. Reload the page and try again.', errorConnection: 'Could not connect. Check that QRVidea is still running and try again.'
  });
  Object.assign(messages['zh-CN'], {
    accountTitle: '管理你的账户与安全。', accountIntro: '修改密码、保存恢复码，随时管理登录会话。',
    changePassword: '修改密码', passwordChangeHint: '修改后将退出其他登录会话，当前会话会保持登录。', currentPassword: '当前密码', newPassword: '新密码', confirmPassword: '确认新密码', passwordPolicy: '密码须为 8～20 位，并包含数字、大写和小写字母。', savePassword: '保存新密码', showPassword: '显示', hidePassword: '隐藏', passwordChanged: '密码已更新，其他登录会话已退出。', savingSecurity: '正在保存…',
    securityGuest: '注册账户后即可设置账户安全，并保留上传内容。', recoveryCodes: '账户恢复码', recoveryHint: '忘记密码时，可使用恢复码找回账户，无需邮件。请将恢复码保存在浏览器以外的安全位置。', recoveryReplaceHint: '重新生成会使全部旧恢复码失效；每个恢复码只能使用一次。', recoveryRemaining: '剩余 {count} 个可用恢复码。', recoveryNotSet: '尚未设置恢复码，建议现在生成并保存。', generateRecovery: '生成恢复码', regenerateRecovery: '重新生成恢复码', recoveryHow: '前往账户找回页面', saveRecoveryCodes: '请保存你的恢复码', recoveryOnce: '恢复码仅在此时显示。获得恢复码和你的邮箱的人可以重设密码，请妥善保管。', downloadRecovery: '下载恢复码',
    activeSessions: '登录会话', sessionsHint: '登录最长保留 30 天，连续 12 小时无活动将失效。浏览器名称为估计信息，不代表已验证的设备。', refreshSessions: '刷新列表', revokeOtherSessions: '退出其他登录会话', currentSession: '当前会话', sessionStarted: '登录时间：{date}', sessionLastSeen: '最近活动：{date}', revokeSession: '退出此会话', revokeSessionHint: '此浏览器需要重新登录，已有文件和页面会保留。', revokeOthersHint: '其他浏览器需要重新登录；你会在当前浏览器保持登录。', sessionRevoked: '已退出所选登录会话。', unknownBrowser: '未识别的浏览器',
    securityActivity: '账户安全记录', securityActivityHint: '最近 20 条账户登录和安全设置变更记录。', noSecurityActivity: '暂无账户安全记录。', securityEvent_login: '账户登录', securityEvent_password_changed: '修改账户密码', securityEvent_password_recovered: '使用恢复码重设密码', securityEvent_recovery_created: '生成新的恢复码', securityEvent_sessions_revoked: '退出登录会话',
    forgotPassword: '忘记密码？', recoverTitle: '找回你的账户。', recoverIntro: '填写账户邮箱和之前保存的恢复码，设置新密码。', recoveryCode: '账户恢复码', resetPassword: '重设密码', backToLogin: '返回登录', recoverNoCode: '如果之前没有保存恢复码，此方式将无法找回账户。目前尚未启用邮件找回。', recoveryDone: '密码已重设，请使用新密码登录。',
    errorPasswordMismatch: '两次输入的新密码不一致。', errorPasswordPolicy: '密码须为 8～20 位，并包含数字、大写和小写字母。', errorPasswordUnchanged: '新密码不能与当前密码相同。', errorCurrentPassword: '当前密码不正确。', errorRecoveryCode: '邮箱或恢复码无效，恢复码也可能已使用或被重新生成。', errorLoginLimited: '尝试次数过多，请最多等待 15 分钟后重试。', errorSessionNotFound: '此会话已不可用，请刷新列表。', errorSecurityGuest: '注册账户后即可管理账户安全。', errorRequestOrigin: '页面地址与服务不匹配，请刷新页面后重试。', errorConnection: '连接失败，请确认 QRVidea 本地服务仍在运行后重试。'
  });
  Object.assign(messages['es-MX'], {
    folder: 'Carpeta', allFolders: 'Todos los archivos', unfiled: 'Sin carpeta', newFolder: 'Nueva carpeta', editFolder: 'Editar carpeta', includeSubfolders: 'Incluir subcarpetas', folderPath: 'Ruta de la carpeta', openFolder: 'Abrir carpeta {name}', moreFoldersHint: '{count} carpetas más disponibles en el selector.', moreFilters: 'Categoría y etiquetas', folderName: 'Nombre de la carpeta', parentFolder: 'Carpeta superior', folderRoot: 'Nivel principal', folderHint: 'Hasta 8 niveles y 250 carpetas por empresa. Organizar carpetas no cambia tus códigos QR.', destinationFolder: 'Carpeta de destino', folderSaved: 'Carpeta guardada.', deleteFolder: 'Eliminar carpeta', deleteFolderHint: '¿Eliminar «{name}»? Sus archivos y subidas pendientes pasarán a «Sin carpeta». Los archivos, las páginas publicadas y los códigos QR se conservarán.', folderDeleted: 'Carpeta eliminada. Los archivos siguen disponibles en «Sin carpeta».',
    selectVisible: 'Seleccionar visibles', selectFile: 'Seleccionar {name}', selectedFiles: '{count} seleccionados', clearSelection: 'Quitar selección', batchHint: 'Selecciona archivos para organizarlos juntos.', batchAction: 'Acción para la selección', applyBatch: 'Continuar', batch_move: 'Mover a carpeta', batch_tag_add: 'Añadir etiquetas', batch_tag_remove: 'Quitar etiquetas', batch_trash: 'Mover a la papelera', batch_restore: 'Restaurar archivos', selectionProtected: '{count} archivos están vinculados a páginas y no se pueden enviar a la papelera. Puedes moverlos o etiquetarlos.', batchConfirmHint: 'Aplicar esta acción a {count} archivos. Si alguno no se puede modificar, no se cambiará ninguno.', batchTrashHint: 'Mover {count} archivos a la papelera. Podrás restaurarlos después. Si uno está vinculado a una página, no se moverá ninguno.', batchMoreFiles: 'Y {count} archivos más.', batchDone: 'Acción completada en {count} archivos.', batchFirstHundred: 'Se seleccionaron los primeros 100 resultados. Puedes continuar por grupos.',
    errorFolder: 'Esta carpeta no está disponible. Actualiza la página y vuelve a intentarlo.', errorFolderName: 'Usa un nombre de 1–80 caracteres, sin barras ni saltos de línea.', errorFolderDuplicate: 'Ya existe una carpeta con ese nombre en este nivel.', errorFolderCycle: 'Una carpeta no puede estar dentro de sí misma ni de sus subcarpetas.', errorFolderDepth: 'Esta ubicación superaría el máximo de 8 niveles.', errorFolderLimit: 'Esta empresa alcanzó el límite local de 250 carpetas.', errorFolderChildren: 'Mueve o elimina primero las subcarpetas; después podrás eliminar esta carpeta.', errorBatchSelection: 'Selecciona entre 1 y 100 archivos por acción.', errorBatchReferenced: 'Uno o más archivos están vinculados a páginas. No se movió ninguno a la papelera.'
  });
  Object.assign(messages.en, {
    folder: 'Folder', allFolders: 'All files', unfiled: 'Unfiled', newFolder: 'New folder', editFolder: 'Edit folder', includeSubfolders: 'Include subfolders', folderPath: 'Folder path', openFolder: 'Open folder {name}', moreFoldersHint: '{count} more folders are available in the selector.', moreFilters: 'Category and tags', folderName: 'Folder name', parentFolder: 'Parent folder', folderRoot: 'Top level', folderHint: 'Up to 8 levels and 250 folders per company. Organizing folders does not change your QR codes.', destinationFolder: 'Destination folder', folderSaved: 'Folder saved.', deleteFolder: 'Delete folder', deleteFolderHint: 'Delete “{name}”? Its files and pending uploads will become unfiled. Files, published pages and QR codes will be kept.', folderDeleted: 'Folder deleted. Its files are still available under Unfiled.',
    selectVisible: 'Select visible files', selectFile: 'Select {name}', selectedFiles: '{count} selected', clearSelection: 'Clear selection', batchHint: 'Select files to organize them together.', batchAction: 'Action for selected files', applyBatch: 'Continue', batch_move: 'Move to folder', batch_tag_add: 'Add tags', batch_tag_remove: 'Remove tags', batch_trash: 'Move to recycle bin', batch_restore: 'Restore files', selectionProtected: '{count} files are linked to pages and cannot be recycled. You can still move or tag them.', batchConfirmHint: 'Apply this action to {count} files. If any file cannot be changed, none will be changed.', batchTrashHint: 'Move {count} files to the recycle bin. You can restore them later. If any file is linked to a page, none will be moved.', batchMoreFiles: 'And {count} more files.', batchDone: 'Action completed for {count} files.', batchFirstHundred: 'The first 100 results were selected. Continue in groups.',
    errorFolder: 'This folder is unavailable. Refresh the page and try again.', errorFolderName: 'Use a name with 1–80 characters, without slashes or line breaks.', errorFolderDuplicate: 'A folder with this name already exists at this level.', errorFolderCycle: 'A folder cannot be inside itself or one of its subfolders.', errorFolderDepth: 'This location would exceed the limit of 8 levels.', errorFolderLimit: 'This company has reached the local limit of 250 folders.', errorFolderChildren: 'Move or delete the subfolders before deleting this folder.', errorBatchSelection: 'Select between 1 and 100 files per action.', errorBatchReferenced: 'One or more files are linked to pages. No files were moved to the recycle bin.'
  });
  Object.assign(messages['zh-CN'], {
    folder: '文件夹', allFolders: '全部文件', unfiled: '未分组', newFolder: '新建文件夹', editFolder: '编辑文件夹', includeSubfolders: '包含子文件夹', folderPath: '文件夹路径', openFolder: '打开文件夹“{name}”', moreFoldersHint: '另有 {count} 个文件夹，可通过上方选择器查看。', moreFilters: '分类与标签筛选', folderName: '文件夹名称', parentFolder: '上级文件夹', folderRoot: '顶层', folderHint: '每个企业最多 250 个文件夹，最多嵌套 8 层；整理文件夹不会改变二维码。', destinationFolder: '目标文件夹', folderSaved: '文件夹已保存。', deleteFolder: '删除文件夹', deleteFolderHint: '确认删除“{name}”？其中的文件和待上传任务会移至“未分组”，原文件、已发布页面和二维码均会保留。', folderDeleted: '文件夹已删除，文件仍可在“未分组”中找到。',
    selectVisible: '选择当前结果', selectFile: '选择“{name}”', selectedFiles: '已选择 {count} 个文件', clearSelection: '取消选择', batchHint: '勾选文件后即可批量整理。', batchAction: '批量操作', applyBatch: '继续', batch_move: '移动到文件夹', batch_tag_add: '添加标签', batch_tag_remove: '移除标签', batch_trash: '移至回收站', batch_restore: '恢复文件', selectionProtected: '其中 {count} 个文件正被页面引用，不能回收，但仍可移动或整理标签。', batchConfirmHint: '即将处理 {count} 个文件；如果其中任何文件无法处理，整组都不会更改。', batchTrashHint: '即将把 {count} 个文件移至回收站，之后可以恢复。若有文件被页面引用，整组都不会回收。', batchMoreFiles: '另有 {count} 个文件。', batchDone: '已完成 {count} 个文件的批量操作。', batchFirstHundred: '已选择前 100 个结果，可分批继续处理。',
    errorFolder: '该文件夹已不可用，请刷新页面后重试。', errorFolderName: '名称须为 1 至 80 个字符，不能包含斜杠或换行。', errorFolderDuplicate: '同一层级已存在同名文件夹。', errorFolderCycle: '不能把文件夹移入自身或其子文件夹。', errorFolderDepth: '移动后会超过 8 层文件夹的限制。', errorFolderLimit: '该企业已达到本地版本 250 个文件夹的上限。', errorFolderChildren: '请先移走或删除子文件夹，再删除当前文件夹。', errorBatchSelection: '每次请选择 1 至 100 个文件。', errorBatchReferenced: '部分文件正被页面引用，本次没有回收任何文件。'
  });
  Object.assign(messages['es-MX'], { uploadsFinished: '{count} archivos subidos', clearCompletedUploads: 'Quitar completadas' });
  Object.assign(messages.en, { uploadsFinished: '{count} uploads complete', clearCompletedUploads: 'Clear completed' });
  Object.assign(messages['zh-CN'], { uploadsFinished: '已完成 {count} 个文件的上传', clearCompletedUploads: '清空已完成任务' });
  Object.assign(messages['es-MX'], {
    moveEarlier: 'Subir', moveLater: 'Bajar', moveEarlierFile: 'Subir {name}', moveLaterFile: 'Bajar {name}',
    pageChangesStayPrivate: 'Los cambios se mostrarán al volver a publicar. El contenido actual seguirá disponible si la página está activa.',
    chooseVideoCover: 'Elegir portada', changeVideoCover: 'Cambiar portada', customCover: 'Portada elegida', automaticCover: 'Usar portada automática',
    coverHint: 'Elige una imagen de la biblioteca. La portada cambiará al volver a publicar la página.', noCoverImages: 'Aún no hay imágenes. Sube una imagen en Archivos y vuelve a elegir la portada.',
    savingPageSettings: 'Guardando…', pageSettingsSaved: 'Borrador actualizado. Vuelve a publicar para mostrar los cambios.',
    publicationHistory: 'Historial de publicación', historyHint: 'Cada publicación conserva sus archivos, orden y portadas. Recuperar una versión no cambia el enlace QR ni el borrador actual.',
    loadOlderVersions: 'Cargar versiones anteriores', revisionNumber: 'Versión {number}', currentPublishedVersion: 'Actual', revisionAction_publish: 'Publicación', revisionAction_migration: 'Versión inicial conservada', revisionAction_rollback: 'Recuperación',
    restorePublishedVersion: 'Recuperar versión publicada', rollbackDescription: '¿Recuperar la versión {number}: «{title}»?', rollbackHint: 'Se recuperará el contenido publicado elegido. El borrador y el enlace QR se conservan; una página pausada seguirá pausada.',
    noPublicationHistory: 'Todavía no hay publicaciones guardadas.', loadingHistory: 'Cargando historial…', restoringVersion: 'Recuperando versión…', versionRestored: 'Versión publicada recuperada. Se conservaron el borrador y el enlace QR.',
    errorPageOrderChanged: 'Los archivos cambiaron. Actualiza la página antes de volver a ordenarlos.', errorCoverVideo: 'Solo puedes elegir portada para un video de esta página.', errorCoverImage: 'Elige una imagen válida de la biblioteca.',
    errorRevisionFiles: 'Esta versión contiene archivos en la papelera o no disponibles. Restáuralos antes de recuperar la versión.', errorRevisionChanged: 'La publicación cambió. Cierra el historial y vuelve a abrirlo antes de recuperar una versión.', errorRevisionNotFound: 'Esta versión no está disponible.'
  });
  Object.assign(messages.en, {
    moveEarlier: 'Move up', moveLater: 'Move down', moveEarlierFile: 'Move {name} up', moveLaterFile: 'Move {name} down',
    pageChangesStayPrivate: 'Changes appear when you publish again. Existing content stays available while the page is active.',
    chooseVideoCover: 'Choose cover', changeVideoCover: 'Change cover', customCover: 'Custom cover', automaticCover: 'Use automatic cover',
    coverHint: 'Choose an image from your library. Publish the page again to update its cover.', noCoverImages: 'No images yet. Upload an image in Files, then choose the cover again.',
    savingPageSettings: 'Saving…', pageSettingsSaved: 'Draft updated. Publish again to make these changes visible.',
    publicationHistory: 'Publication history', historyHint: 'Each publication keeps its files, order and covers. Restoring a version preserves the QR link and your current draft.',
    loadOlderVersions: 'Load older versions', revisionNumber: 'Version {number}', currentPublishedVersion: 'Current', revisionAction_publish: 'Published', revisionAction_migration: 'Preserved initial version', revisionAction_rollback: 'Restored',
    restorePublishedVersion: 'Restore published version', rollbackDescription: 'Restore version {number}: “{title}”?', rollbackHint: 'This restores the selected published content. Your draft and QR link stay the same; a paused page stays paused.',
    noPublicationHistory: 'No saved publications yet.', loadingHistory: 'Loading history…', restoringVersion: 'Restoring version…', versionRestored: 'Published version restored. Your draft and QR link were preserved.',
    errorPageOrderChanged: 'The file list changed. Refresh before ordering the files again.', errorCoverVideo: 'Only a video attached to this page can have a cover.', errorCoverImage: 'Choose a valid image from your library.',
    errorRevisionFiles: 'This version includes unavailable or recycled files. Restore those files before restoring this version.', errorRevisionChanged: 'The publication changed. Close and reopen history before restoring a version.', errorRevisionNotFound: 'This version is not available.'
  });
  Object.assign(messages['zh-CN'], {
    moveEarlier: '上移', moveLater: '下移', moveEarlierFile: '上移 {name}', moveLaterFile: '下移 {name}',
    pageChangesStayPrivate: '重新发布后才更新扫码内容；页面处于发布状态时，访客仍可查看原内容。',
    chooseVideoCover: '选择视频封面', changeVideoCover: '更换封面', customCover: '自定义封面', automaticCover: '使用自动封面',
    coverHint: '选择文件库中的图片作为封面。重新发布页面后才会更新公开封面。', noCoverImages: '暂无图片，请先到文件库上传图片，再回来选择封面。',
    savingPageSettings: '正在保存…', pageSettingsSaved: '草稿已更新，重新发布后对外生效。',
    publicationHistory: '发布历史', historyHint: '每次发布会保留当时的文件、顺序和封面。恢复版本不会改变二维码地址或当前草稿。',
    loadOlderVersions: '加载更早版本', revisionNumber: '版本 {number}', currentPublishedVersion: '当前发布', revisionAction_publish: '发布', revisionAction_migration: '保留的初始版本', revisionAction_rollback: '回滚',
    restorePublishedVersion: '恢复此发布版本', rollbackDescription: '确认恢复版本 {number}：“{title}”？', rollbackHint: '将恢复选中的已发布内容。当前草稿和二维码地址保留；暂停中的页面仍保持暂停。',
    noPublicationHistory: '暂无已保存的发布记录。', loadingHistory: '正在加载发布历史…', restoringVersion: '正在恢复版本…', versionRestored: '已恢复所选发布版本，当前草稿和二维码地址已保留。',
    errorPageOrderChanged: '附件列表已变化，请刷新页面后重新排序。', errorCoverVideo: '只能为当前页面中的视频设置封面。', errorCoverImage: '请选择文件库中的有效图片。',
    errorRevisionFiles: '此版本包含已回收或不可用的素材，请先恢复这些素材再回滚。', errorRevisionChanged: '发布内容已发生变化，请关闭并重新打开历史记录后再操作。', errorRevisionNotFound: '此发布版本已不可用。'
  });
  Object.assign(messages['es-MX'], {
    prepareAlbum: 'Preparar álbum', albumTitle: 'Título del álbum', albumAddVideos: 'Añadir videos', albumChooseVideos: 'Elegir videos', albumOneVideo: '1 video',
    errorAlbumVideoOrder: 'Para mover un video a otro grupo, cambia su grupo. Usa las flechas para ordenar dentro del grupo.',
    albums: 'Álbumes de video', albumsIntro: 'Reúne tus videos en grupos y comparte un solo QR con tus clientes.', albumKicker: 'COLECCIONES PARA COMPARTIR', newAlbum: 'Nuevo álbum',
    activeAlbums: 'Activos', archivedAlbums: 'Archivados', albumArchived: 'Archivado', searchAlbums: 'Buscar álbumes', albumCount: '{count} álbumes', albumVideoCount: '{count} videos',
    albumEmpty: 'No hay álbumes en esta vista.', albumEmptyHint: 'Crea un álbum o cambia la búsqueda y el estado.', albumGuestHint: 'Crea una cuenta para organizar varios videos en álbumes.',
    albumGroups: 'Grupos del álbum', newAlbumGroup: 'Nuevo grupo', albumGroupName: 'Nombre del grupo', albumUngrouped: 'Sin grupo', albumNoGroups: 'Aún no hay grupos. Puedes añadir videos y agruparlos después.',
    albumDraftHint: 'Los grupos y ajustes se guardan en el borrador. Publica para actualizar el contenido del QR.', albumVideoHint: 'Videos MP4 o WebM · hasta 100 MB cada uno. También puedes elegir videos de la biblioteca.',
    albumMoveGroup: '{action}: {name}', albumVideoGroup: 'Grupo del video', albumVideoGroupFor: 'Grupo de {name}', deleteAlbumGroup: 'Eliminar grupo',
    deleteAlbumGroupHint: '¿Eliminar el grupo “{name}”? Sus videos pasarán a Sin grupo dentro del borrador. Los archivos y el contenido publicado se conservan.',
    albumDisplay: 'Presentación del álbum', albumTheme: 'Fondo', albumLight: 'Claro', albumDark: 'Oscuro', albumAlignment: 'Alineación del encabezado', albumLeft: 'Izquierda', albumCenter: 'Centro', albumRight: 'Derecha', albumShowTitle: 'Mostrar título',
    archiveAlbum: 'Archivar', restoreAlbum: 'Restaurar álbum', archiveAlbumHint: '¿Archivar “{name}”? El QR dejará de mostrar el contenido. Se conservarán los videos, el borrador y el historial.',
    restoreAlbumHint: '¿Restaurar “{name}”? Se conservará el mismo QR. Si ya estaba publicado, seguirá pausado hasta que reanudes el acceso.', albumArchivedNotice: 'Álbum archivado. Los archivos y el historial se conservan.', albumRestored: 'Álbum restaurado. Reanuda el acceso cuando quieras compartirlo otra vez.',
    errorAlbumOnly: 'Esta operación solo está disponible para álbumes.', errorAlbumArchived: 'Restaura el álbum antes de editarlo o publicarlo.', errorAlbumVideoOnly: 'Los álbumes solo aceptan videos. Usa una página de contenido para otros archivos.',
    errorAlbumRegister: 'Crea una cuenta para usar álbumes. La prueba sin registro sigue disponible en Páginas y QR.', errorAlbumGroup: 'El grupo no está disponible en este álbum.', errorAlbumGroupTitle: 'Escribe un nombre de 1 a 80 caracteres, sin saltos de línea.', errorAlbumGroupDuplicate: 'Ya existe un grupo con ese nombre.', errorAlbumGroupLimit: 'El álbum alcanzó el límite local de 100 grupos.', errorAlbumGroupOrder: 'La lista de grupos cambió. Actualiza la página y vuelve a ordenar.'
  });
  Object.assign(messages.en, {
    prepareAlbum: 'Prepare album', albumTitle: 'Album title', albumAddVideos: 'Add videos', albumChooseVideos: 'Choose videos', albumOneVideo: '1 video',
    errorAlbumVideoOrder: 'Change the video group to move it between groups. Use the arrows to reorder within a group.',
    albums: 'Video albums', albumsIntro: 'Organize videos into groups and share one QR code with your customers.', albumKicker: 'SHARED COLLECTIONS', newAlbum: 'New album',
    activeAlbums: 'Active', archivedAlbums: 'Archived', albumArchived: 'Archived', searchAlbums: 'Search albums', albumCount: '{count} albums', albumVideoCount: '{count} videos',
    albumEmpty: 'No albums in this view.', albumEmptyHint: 'Create an album or change the search and status.', albumGuestHint: 'Create an account to organize multiple videos into albums.',
    albumGroups: 'Album groups', newAlbumGroup: 'New group', albumGroupName: 'Group name', albumUngrouped: 'Ungrouped', albumNoGroups: 'No groups yet. Add videos and organize them later.',
    albumDraftHint: 'Groups and settings are saved to your draft. Publish to update the QR content.', albumVideoHint: 'MP4 or WebM videos · up to 100 MB each. You can also choose videos from the library.',
    albumMoveGroup: '{action}: {name}', albumVideoGroup: 'Video group', albumVideoGroupFor: 'Group for {name}', deleteAlbumGroup: 'Delete group',
    deleteAlbumGroupHint: 'Delete “{name}”? Its videos will become Ungrouped in the draft. Files and published content are kept.',
    albumDisplay: 'Album appearance', albumTheme: 'Background', albumLight: 'Light', albumDark: 'Dark', albumAlignment: 'Header alignment', albumLeft: 'Left', albumCenter: 'Center', albumRight: 'Right', albumShowTitle: 'Show title',
    archiveAlbum: 'Archive', restoreAlbum: 'Restore album', archiveAlbumHint: 'Archive “{name}”? The QR code will stop showing its content. Videos, draft and publication history will be kept.',
    restoreAlbumHint: 'Restore “{name}”? The QR link stays the same. A previously published album will remain paused until you resume access.', albumArchivedNotice: 'Album archived. Files and history are kept.', albumRestored: 'Album restored. Resume access when you are ready to share again.',
    errorAlbumOnly: 'This action is only available for albums.', errorAlbumArchived: 'Restore the album before editing or publishing it.', errorAlbumVideoOnly: 'Albums accept videos only. Use a content page for other files.',
    errorAlbumRegister: 'Create an account to use albums. The guest trial is still available under Pages and QR.', errorAlbumGroup: 'This group is unavailable in this album.', errorAlbumGroupTitle: 'Use a name with 1–80 characters and no line breaks.', errorAlbumGroupDuplicate: 'A group with this name already exists.', errorAlbumGroupLimit: 'This album has reached the local limit of 100 groups.', errorAlbumGroupOrder: 'The group list changed. Refresh the page before reordering.'
  });
  Object.assign(messages['zh-CN'], {
    prepareAlbum: '编辑专辑', albumTitle: '专辑标题', albumAddVideos: '添加视频', albumChooseVideos: '选择视频', albumOneVideo: '1 个视频',
    errorAlbumVideoOrder: '请通过所属分组选项跨组移动；上移/下移仅调整组内顺序。',
    albums: '视频专辑', albumsIntro: '把多个视频整理成分组，通过一个二维码分享给客户。', albumKicker: '内容集合', newAlbum: '新建专辑',
    activeAlbums: '使用中', archivedAlbums: '已归档', albumArchived: '已归档', searchAlbums: '搜索专辑', albumCount: '{count} 个专辑', albumVideoCount: '{count} 个视频',
    albumEmpty: '当前没有符合条件的专辑。', albumEmptyHint: '可以新建专辑，或调整搜索和归档筛选。', albumGuestHint: '注册账户后，可以把多个视频整理成专辑。',
    albumGroups: '专辑分组', newAlbumGroup: '新建分组', albumGroupName: '分组名称', albumUngrouped: '未分组', albumNoGroups: '暂无分组，可以先添加视频，再整理分组。',
    albumDraftHint: '分组和展示设置先保存到草稿，重新发布后才更新扫码内容。', albumVideoHint: 'MP4 或 WebM 视频，单个不超过 100 MB；也可从素材库选择已有视频。',
    albumMoveGroup: '{action}分组“{name}”', albumVideoGroup: '所属分组', albumVideoGroupFor: '“{name}”的分组', deleteAlbumGroup: '删除分组',
    deleteAlbumGroupHint: '确认删除分组“{name}”？组内视频会在草稿中移至“未分组”，原文件和当前发布内容保留。',
    albumDisplay: '专辑展示设置', albumTheme: '观看页背景', albumLight: '浅色', albumDark: '深色', albumAlignment: '标题区域对齐', albumLeft: '左对齐', albumCenter: '居中', albumRight: '右对齐', albumShowTitle: '显示专辑标题',
    archiveAlbum: '归档', restoreAlbum: '恢复专辑', archiveAlbumHint: '确认归档“{name}”？扫码后将无法查看内容，视频文件、草稿和发布历史会保留。',
    restoreAlbumHint: '确认恢复“{name}”？二维码地址保留；原来已发布的专辑仍保持暂停，需要另行恢复访问。', albumArchivedNotice: '专辑已归档，文件和发布历史已保留。', albumRestored: '专辑已恢复；准备好后可恢复公开访问。',
    errorAlbumOnly: '此操作仅适用于视频专辑。', errorAlbumArchived: '请先恢复专辑，再编辑或发布。', errorAlbumVideoOnly: '专辑仅接受视频，其他文件请使用内容页。',
    errorAlbumRegister: '注册账户后可使用专辑；免注册试用仍可在“内容页与二维码”中使用。', errorAlbumGroup: '此分组不属于当前专辑或已不可用。', errorAlbumGroupTitle: '请输入 1–80 个字符的名称，不能包含换行。', errorAlbumGroupDuplicate: '此专辑已存在同名分组。', errorAlbumGroupLimit: '每个专辑最多可创建 100 个分组。', errorAlbumGroupOrder: '分组列表已变化，请刷新后重新排序。'
  });
  Object.assign(messages['es-MX'], {
    albumIntro: 'Portada de apertura', albumNoIntro: 'Sin portada', albumIntroHint: 'Elige una imagen o un video de la biblioteca. Se conserva la versión elegida hasta que la cambies y publiques.',
    albumIntroButton: 'Texto del botón', albumStartWatching: 'Ver videos', albumButtonHint: 'Opcional, hasta 60 caracteres. Si está vacío, se adapta al idioma del visitante. El texto personalizado no se traduce.',
    albumTransparent: 'Transparente', albumTransparentHint: 'El fondo transparente deja ver el color de la página que lo contiene.',
    albumCustomColor: 'Usar un color de marca', albumAccent: 'Color del botón y los bordes activos', albumColorHint: 'El texto del botón se ajusta para mantener el contraste. El QR sigue en blanco y negro.',
    albumDraftPreview: 'Vista previa del borrador', albumNoIntroPreview: 'Los videos se mostrarán directamente, sin portada de apertura.', albumSavedVersion: 'Versión guardada',
    albumIntroProcessing: 'Este video aún se está procesando. Podrás publicar cuando esté listo.', albumAppearanceUnsaved: 'Cambios de presentación sin guardar.',
    errorAlbumColor: 'Usa un color HEX de seis dígitos, como #064e3b.', errorAlbumButton: 'El texto del botón admite hasta 60 caracteres, sin saltos de línea.', errorAlbumIntro: 'Elige una versión de imagen o video disponible en esta biblioteca.'
  });
  Object.assign(messages.en, {
    albumIntro: 'Opening cover', albumNoIntro: 'No opening cover', albumIntroHint: 'Choose an image or video from the library. The selected file version stays fixed until you change it and publish.',
    albumIntroButton: 'Button text', albumStartWatching: 'Watch videos', albumButtonHint: 'Optional, up to 60 characters. Leave blank to match the visitor’s language. Custom text is not translated.',
    albumTransparent: 'Transparent', albumTransparentHint: 'A transparent background shows the color of the containing page.',
    albumCustomColor: 'Use a brand color', albumAccent: 'Button and active border color', albumColorHint: 'Button text adjusts to maintain contrast. The QR stays black and white.',
    albumDraftPreview: 'Draft preview', albumNoIntroPreview: 'Videos will appear directly, without an opening cover.', albumSavedVersion: 'Saved version',
    albumIntroProcessing: 'This video is still processing. You can publish once it is ready.', albumAppearanceUnsaved: 'Unsaved appearance changes.',
    errorAlbumColor: 'Use a six-digit HEX color, such as #064e3b.', errorAlbumButton: 'Button text supports up to 60 characters with no line breaks.', errorAlbumIntro: 'Choose an available image or video version from this library.'
  });
  Object.assign(messages['zh-CN'], {
    albumIntro: '开场封面', albumNoIntro: '不使用开场封面', albumIntroHint: '从文件库选择图片或视频；所选文件版本会保留，重新选择并发布后才更新。',
    albumIntroButton: '封面按钮文字', albumStartWatching: '查看视频', albumButtonHint: '可选，最多 60 个字符。留空时自动适配访客语言；自定义文字不会自动翻译。',
    albumTransparent: '透明', albumTransparentHint: '透明背景不叠加底色，显示承载页面的底色。',
    albumCustomColor: '使用品牌颜色', albumAccent: '按钮和活动边框颜色', albumColorHint: '按钮文字会自动调整以保持对比度，业务二维码仍保持黑白。',
    albumDraftPreview: '草稿效果预览', albumNoIntroPreview: '直接展示视频列表，不显示开场封面。', albumSavedVersion: '已保存版本',
    albumIntroProcessing: '该视频仍在处理中，处理完成后才能发布。', albumAppearanceUnsaved: '展示设置有尚未保存的修改。',
    errorAlbumColor: '请输入六位 HEX 颜色，例如 #064e3b。', errorAlbumButton: '按钮文字最多 60 个字符，不能包含换行。', errorAlbumIntro: '请选择当前文件库中有效的图片或视频版本。'
  });
  Object.assign(messages['es-MX'], {
    albumAddToGroups: 'Añadir a otros grupos', albumAddSelected: 'Añadir a los grupos elegidos', albumAlreadyAdded: 'Ya añadido',
    albumCopyHint: 'Reutiliza el mismo archivo. Cada grupo conserva su propio orden. La portada se comparte en todo el álbum. Publica para actualizar el QR.',
    albumRemoveEntry: 'Quitar solo de este grupo', albumRemoveEntryHint: '¿Quitar “{name}” de “{group}”? El archivo, los otros grupos y el contenido publicado se conservan. Publica para actualizar el QR.',
    albumPlacementCount: '{count} videos · {placements} apariciones',
    deleteAlbumGroupHint: '¿Eliminar “{name}”? Los videos que aparezcan en otros grupos se conservan allí. Los demás pasan a Sin grupo. Los archivos y el contenido publicado se conservan.',
    errorAlbumEntryChanged: 'Este video aparece en varios grupos. Actualiza la página y elige la aparición que deseas cambiar.',
    errorAlbumEntryDuplicate: 'Este video ya está en el grupo elegido.', errorAlbumEntryLimit: 'Este álbum alcanzó el límite local de 1000 apariciones de video.'
  });
  Object.assign(messages.en, {
    albumAddToGroups: 'Add to other groups', albumAddSelected: 'Add to selected groups', albumAlreadyAdded: 'Already added',
    albumCopyHint: 'Reuse the same file. Each group has its own order. The cover is shared across this album. Publish to update the QR content.',
    albumRemoveEntry: 'Remove from this group only', albumRemoveEntryHint: 'Remove “{name}” from “{group}”? The file, other groups and published content are kept. Publish to update the QR content.',
    albumPlacementCount: '{count} videos · {placements} placements',
    deleteAlbumGroupHint: 'Delete “{name}”? Videos in other groups stay there. Videos with no other group become Ungrouped. Files and published content are kept.',
    errorAlbumEntryChanged: 'This video appears in several groups. Refresh and choose the placement to change.',
    errorAlbumEntryDuplicate: 'This video is already in the selected group.', errorAlbumEntryLimit: 'This album has reached the local limit of 1000 video placements.'
  });
  Object.assign(messages['zh-CN'], {
    albumAddToGroups: '添加到其他分组', albumAddSelected: '添加到所选分组', albumAlreadyAdded: '已添加',
    albumCopyHint: '复用同一文件，各分组独立排序；视频封面在本专辑内共用。重新发布后更新扫码内容。',
    albumRemoveEntry: '仅从此组移除', albumRemoveEntryHint: '确认将“{name}”从“{group}”移除？原文件、其他分组和当前发布内容保留，重新发布后更新扫码内容。',
    albumPlacementCount: '{count} 个视频 · {placements} 处展示',
    deleteAlbumGroupHint: '确认删除分组“{name}”？已在其他组展示的视频保留在那里；其余视频移至“未分组”。原文件和当前发布内容保留。',
    errorAlbumEntryChanged: '此视频已在多个分组展示，请刷新页面后选择具体展示项再操作。',
    errorAlbumEntryDuplicate: '此视频已在目标分组中。', errorAlbumEntryLimit: '每个专辑最多支持 1000 处视频展示。'
  });
  Object.assign(messages['es-MX'], {
    columns: 'Canales', columnKicker: 'VIDEOS Y CONTACTOS', columnsIntro: 'Publica una selección de videos y recibe consultas con un formulario opcional.',
    newColumn: 'Nuevo canal', prepareColumn: 'Preparar canal', columnTitle: 'Título del canal', columnCount: '{count} canales',
    columnEmpty: 'Aún no hay canales.', columnEmptyHint: 'Crea un canal, añade videos y comparte su QR.',
    columnContactSettings: 'Formulario de contacto', columnSettingsHint: 'Opcional. No limita el acceso a los videos. Guarda y publica para mostrar los cambios.',
    columnEnableForm: 'Mostrar formulario de contacto', columnFormTitle: 'Título opcional', columnFields: 'Campos a solicitar', columnRequired: 'Obligatorio', columnRequiredFor: '{name}: obligatorio',
    columnNotice: 'Explicación de la recogida de datos', columnNoticeHint: 'Explica quién recibe los datos, para qué los usará y cómo puede contactarte la persona. Se mostrará antes de enviar.',
    columnCustomTextHint: 'El título y la explicación personalizados se muestran tal como los escribes; no se traducen automáticamente.', columnUnsaved: 'Cambios del formulario sin guardar.',
    columnContactTitle: 'Contacta al equipo', columnVoluntary: 'Este formulario es opcional. Puedes ver los videos sin completarlo.',
    columnField_name: 'Nombre', columnField_email: 'Correo electrónico', columnField_phone: 'Teléfono', columnField_company: 'Empresa', columnField_message: 'Mensaje',
    columnConsent: 'Acepto enviar estos datos al equipo responsable según la explicación anterior.', columnSubmit: 'Enviar', columnSending: 'Enviando…', columnSent: 'Tu información se envió al equipo. Puedes seguir viendo los videos.',
    columnResponses: 'Contactos recibidos', columnResponsesHint: 'Solo propietarios y administradores pueden ver, gestionar y exportar estos datos. Descarga únicamente lo que necesites.',
    columnAllResponses: 'Todos', columnResponse_new: 'Nuevo', columnResponse_contacted: 'Contactado', columnApplyFilters: 'Aplicar filtros', columnExport: 'Exportar CSV',
    columnLoadMore: 'Cargar más', columnResponseCount: 'Contactos con este filtro: {count}', columnContactNumber: 'Contacto {number}', columnNoResponses: 'No hay contactos con estos filtros.',
    columnMarkContacted: 'Marcar como contactado', columnMarkNew: 'Marcar como nuevo', columnDeleteResponse: 'Eliminar contacto', columnDeleteHint: 'Se eliminarán los datos de esta respuesta. Esta acción no se puede deshacer y no modifica los videos.',
    columnLoading: 'Cargando contactos…', columnExported: 'CSV descargado. Contiene los contactos del filtro actual.', search: 'Buscar', status: 'Estado',
    errorColumnOnly: 'Esta operación solo está disponible para canales.', errorColumnVideoOnly: 'Los canales solo aceptan videos. Usa una página de contenido para otros archivos.',
    errorColumnRegister: 'Crea una cuenta para publicar canales. La prueba sin registro sigue disponible en Páginas y QR.',
    errorColumnForm: 'Elige al menos un campo y revisa el título y la explicación del formulario.', errorColumnNotice: 'Añade una explicación de cómo se usarán los datos antes de activar el formulario.',
    errorColumnFormUnavailable: 'Este formulario ya no está disponible.', errorColumnConsent: 'Confirma que deseas enviar los datos según la explicación del formulario.',
    errorColumnFormChanged: 'El canal cambió. Recarga la página y revisa el formulario antes de enviar.', errorColumnAnswers: 'Revisa los campos obligatorios, el correo y la longitud de tus respuestas.',
    errorColumnRetryChanged: 'El envío anterior contiene otros datos. Recarga la página antes de volver a enviar.', errorColumnLimited: 'Se recibieron varios envíos desde esta conexión. Intenta de nuevo en 15 minutos.',
    errorColumnResponseLimit: 'Este formulario alcanzó su capacidad local. Contacta al equipo por otro medio.', errorColumnResponseMissing: 'El contacto ya no está disponible.'
  });
  Object.assign(messages.en, {
    columns: 'Channels', columnKicker: 'VIDEOS AND CONTACTS', columnsIntro: 'Publish a selection of videos and receive inquiries through an optional form.',
    newColumn: 'New channel', prepareColumn: 'Prepare channel', columnTitle: 'Channel title', columnCount: '{count} channels',
    columnEmpty: 'No channels yet.', columnEmptyHint: 'Create a channel, add videos and share its QR code.',
    columnContactSettings: 'Contact form', columnSettingsHint: 'Optional. It does not restrict video access. Save and publish to show your changes.',
    columnEnableForm: 'Show contact form', columnFormTitle: 'Optional heading', columnFields: 'Fields to collect', columnRequired: 'Required', columnRequiredFor: '{name}: required',
    columnNotice: 'Data collection explanation', columnNoticeHint: 'Explain who receives the data, how it will be used and how the person can contact you. This appears before submission.',
    columnCustomTextHint: 'Your custom heading and explanation appear as written; they are not translated automatically.', columnUnsaved: 'Unsaved form changes.',
    columnContactTitle: 'Contact the team', columnVoluntary: 'This form is optional. You can watch the videos without completing it.',
    columnField_name: 'Name', columnField_email: 'Email', columnField_phone: 'Phone', columnField_company: 'Company', columnField_message: 'Message',
    columnConsent: 'I agree to send this information to the responsible team as explained above.', columnSubmit: 'Send', columnSending: 'Sending…', columnSent: 'Your information was sent to the team. You can keep watching the videos.',
    columnResponses: 'Received contacts', columnResponsesHint: 'Only owners and administrators can view, manage and export this information. Download only what you need.',
    columnAllResponses: 'All', columnResponse_new: 'New', columnResponse_contacted: 'Contacted', columnApplyFilters: 'Apply filters', columnExport: 'Export CSV',
    columnLoadMore: 'Load more', columnResponseCount: 'Contacts matching this filter: {count}', columnContactNumber: 'Contact {number}', columnNoResponses: 'No contacts match these filters.',
    columnMarkContacted: 'Mark as contacted', columnMarkNew: 'Mark as new', columnDeleteResponse: 'Delete contact', columnDeleteHint: 'This response and its information will be deleted. This cannot be undone and does not change the videos.',
    columnLoading: 'Loading contacts…', columnExported: 'CSV downloaded with contacts matching the current filter.', search: 'Search', status: 'Status',
    errorColumnOnly: 'This action is only available for channels.', errorColumnVideoOnly: 'Channels accept videos only. Use a content page for other files.',
    errorColumnRegister: 'Create an account to publish channels. The guest trial is still available under Pages and QR.',
    errorColumnForm: 'Choose at least one field and check the form heading and explanation.', errorColumnNotice: 'Explain how the information will be used before enabling the form.',
    errorColumnFormUnavailable: 'This form is no longer available.', errorColumnConsent: 'Confirm that you want to submit information as explained in this form.',
    errorColumnFormChanged: 'This channel changed. Reload and review the form before submitting.', errorColumnAnswers: 'Check the required fields, email address and answer lengths.',
    errorColumnRetryChanged: 'The earlier submission contains different information. Reload before submitting again.', errorColumnLimited: 'Several forms were submitted from this connection. Try again in 15 minutes.',
    errorColumnResponseLimit: 'This form reached its local capacity. Contact the team through another channel.', errorColumnResponseMissing: 'This contact is no longer available.'
  });
  Object.assign(messages['zh-CN'], {
    columns: '视频栏目', columnKicker: '视频与客户联系', columnsIntro: '发布一组视频，并通过可选的联系表单接收客户咨询。',
    newColumn: '新建栏目', prepareColumn: '编辑栏目', columnTitle: '栏目标题', columnCount: '{count} 个栏目',
    columnEmpty: '暂无视频栏目。', columnEmptyHint: '创建栏目、添加视频，再分享栏目二维码。',
    columnContactSettings: '联系表单', columnSettingsHint: '自愿填写，不限制视频观看。保存并发布后才会对外更新。',
    columnEnableForm: '显示联系表单', columnFormTitle: '表单标题（可选）', columnFields: '需要收集的字段', columnRequired: '必填', columnRequiredFor: '“{name}”设为必填',
    columnNotice: '信息收集说明', columnNoticeHint: '说明谁会接收这些信息、用途以及客户如何联系你。访客提交前会看到这段说明。',
    columnCustomTextHint: '自定义标题和说明按原文显示，不会自动翻译。', columnUnsaved: '表单设置有尚未保存的修改。',
    columnContactTitle: '联系企业团队', columnVoluntary: '表单为自愿填写，无需提交也可以观看视频。',
    columnField_name: '姓名', columnField_email: '电子邮箱', columnField_phone: '电话', columnField_company: '公司', columnField_message: '留言',
    columnConsent: '我同意按上述说明将这些信息提交给负责的企业团队。', columnSubmit: '提交', columnSending: '正在提交…', columnSent: '信息已提交给企业团队，你可以继续观看视频。',
    columnResponses: '收到的联系信息', columnResponsesHint: '仅企业所有者和管理员可以查看、管理和导出这些信息，请按实际需要下载。',
    columnAllResponses: '全部', columnResponse_new: '待联系', columnResponse_contacted: '已联系', columnApplyFilters: '应用筛选', columnExport: '导出 CSV',
    columnLoadMore: '加载更多', columnResponseCount: '当前筛选共 {count} 条联系信息', columnContactNumber: '联系信息 {number}', columnNoResponses: '当前筛选没有联系信息。',
    columnMarkContacted: '标记为已联系', columnMarkNew: '标记为待联系', columnDeleteResponse: '删除联系信息', columnDeleteHint: '将删除这条记录及其中的信息，此操作无法撤销，视频内容不受影响。',
    columnLoading: '正在加载联系信息…', columnExported: '已下载当前筛选范围的 CSV。', search: '搜索', status: '状态',
    errorColumnOnly: '此操作仅适用于视频栏目。', errorColumnVideoOnly: '栏目仅接受视频，其他文件请使用内容页。',
    errorColumnRegister: '注册账户后可以发布栏目，免注册试用仍可在“内容页与二维码”中使用。',
    errorColumnForm: '请至少选择一个字段，并检查表单标题和说明。', errorColumnNotice: '启用表单前，请填写信息接收方与用途说明。',
    errorColumnFormUnavailable: '此表单已不可用。', errorColumnConsent: '请先确认同意按表单说明提交信息。',
    errorColumnFormChanged: '栏目已更新，请刷新页面，核对表单后重新提交。', errorColumnAnswers: '请检查必填项、邮箱格式及回答长度。',
    errorColumnRetryChanged: '此前提交的内容不同，请刷新后重新提交。', errorColumnLimited: '当前连接提交较频繁，请在 15 分钟后重试。',
    errorColumnResponseLimit: '此表单已达到本地记录上限，请通过其他方式联系企业。', errorColumnResponseMissing: '这条联系信息已不存在。'
  });
  Object.assign(messages['es-MX'], {
    analyticsTitle: 'Actividad de tu contenido', analyticsIntro: 'Aperturas y reproducciones de tus páginas, álbumes y canales.',
    analyticsFrom: 'Desde', analyticsTo: 'Hasta', analyticsContent: 'Contenido', analyticsAllContent: 'Todo el contenido', analyticsSort: 'Ordenar por',
    analyticsPlays: 'Reproducciones', analyticsOpens: 'Aperturas', analyticsMinutes: 'Minutos vistos', analyticsCompletionRate: 'Finalización',
    analyticsCompletions: 'Completadas', analyticsErrors: 'Sesiones con error', analyticsApply: 'Actualizar', analyticsExport: 'Exportar CSV',
    analyticsPeriod: '{start} — {end} · UTC', analyticsSince: 'Registro desde {date} UTC. No reconstruye reproducciones anteriores; las aperturas históricas siguen en Resumen.',
    analyticsErrorCount: '{complete} reproducciones completadas · {count} sesiones con error de video.',
    analyticsTrend: 'Reproducciones por día', analyticsNoPlays: 'Aún no hay reproducciones en este periodo.', analyticsDayValue: '{date}: {count} reproducciones',
    analyticsChartHint: 'Acerca el cursor o enfoca una barra para consultar el día.', analyticsRanking: 'Contenido destacado', analyticsRankingCount: '{count} contenidos con actividad en el periodo',
    analyticsEmpty: 'Sin actividad en este periodo. Las visitas de tu propio equipo no se incluyen.', analyticsMore: 'Cargar más', analyticsLoading: 'Cargando actividad…', analyticsUpdated: 'Datos actualizados.',
    analyticsPrevious: 'Se conservan los datos y la exportación del último periodo aplicado.', analyticsExporting: 'Preparando CSV…', analyticsExported: 'CSV del periodo aplicado descargado.',
    analyticsDefinitions: 'Cómo se cuentan los datos', analyticsDefinitionsText: 'Aperturas: solicitudes válidas de la página pública, incluidas recargas; no equivalen a personas ni a escaneos confirmados. Una reproducción se cuenta al comenzar a reproducir cada versión de video por apertura; pausar, continuar o repetir no añade otra. Los minutos suman avance real de reproducción con la pestaña visible, sin pausas, saltos ni espera. Completada: llega al final con tiempo acumulado de al menos 90% de su duración. La tasa divide completadas entre reproducciones del periodo; puede faltar cuando no hay reproducciones. Los errores cuentan una vez por video y apertura, incluso si no pudo empezar. Las finalizaciones se atribuyen al día UTC de inicio de su reproducción; el tiempo visto y los errores, al día UTC de recepción.',
    analyticsPrivacy: 'Los datos provienen del navegador y pueden faltar por bloqueos o conexión; no acreditan identidad ni visualización humana. Sin cookies de seguimiento ni huellas de dispositivo. No se guardan IP, correo ni respuestas de formularios en las estadísticas. Detalle técnico de reproducción: 30 días; totales diarios: 365 días. Consulta hasta 90 días por vez. Las vistas previas y miembros que revisan su propio contenido no generan datos nuevos.',
    analyticsDaily: 'Datos diarios', analyticsDailyCaption: 'Totales por día, en UTC', analyticsDate: 'Fecha',
    errorAnalyticsRange: 'Elige un periodo de hasta 90 días dentro de los últimos 365 días, sin fechas futuras.', errorAnalyticsToken: 'Esta sesión de estadísticas terminó. Recarga el contenido.',
    errorAnalyticsExportLimit: 'Demasiadas filas para exportar. Reduce el periodo o selecciona un contenido.', errorAnalyticsLimited: 'Demasiados reportes en esta sesión. La reproducción sigue disponible.'
  });
  Object.assign(messages.en, {
    analyticsTitle: 'Content activity', analyticsIntro: 'Page opens and video playback across your pages, albums and channels.',
    analyticsFrom: 'From', analyticsTo: 'To', analyticsContent: 'Content', analyticsAllContent: 'All content', analyticsSort: 'Rank by',
    analyticsPlays: 'Plays', analyticsOpens: 'Page opens', analyticsMinutes: 'Minutes watched', analyticsCompletionRate: 'Completion rate',
    analyticsCompletions: 'Completed plays', analyticsErrors: 'Error sessions', analyticsApply: 'Refresh', analyticsExport: 'Export CSV',
    analyticsPeriod: '{start} — {end} · UTC', analyticsSince: 'Recording since {date} UTC. Earlier plays cannot be reconstructed; historical opens remain in Overview.',
    analyticsErrorCount: '{complete} completed plays · {count} sessions with a video error.',
    analyticsTrend: 'Daily video plays', analyticsNoPlays: 'No video plays in this period yet.', analyticsDayValue: '{date}: {count} plays',
    analyticsChartHint: 'Hover over or focus a bar to read its daily value.', analyticsRanking: 'Content ranking', analyticsRankingCount: '{count} content pages with activity in this period',
    analyticsEmpty: 'No activity in this period. Your own team’s visits are excluded.', analyticsMore: 'Load more', analyticsLoading: 'Loading activity…', analyticsUpdated: 'Data refreshed.',
    analyticsPrevious: 'The last applied period and its export remain available.', analyticsExporting: 'Preparing CSV…', analyticsExported: 'CSV downloaded for the applied period.',
    analyticsDefinitions: 'How the counts work', analyticsDefinitionsText: 'Page opens count valid public page requests, including reloads; they are not unique people or confirmed scans. A play starts when each video version begins playback per page open; pausing, resuming or replaying adds no extra play. Watch time counts real playback progress in a visible tab, excluding pauses, seeks and buffering. Completion requires reaching the end with accumulated watch time of at least 90% of duration. The rate divides completions by plays in the selected period and is unavailable without plays. Errors count once per video per page open, even when playback cannot start. Completions belong to the UTC day their play started; watch time and errors use their UTC receipt day.',
    analyticsPrivacy: 'Browser reports can be blocked or lost; they do not prove identity or human viewing. No tracking cookies or device fingerprints. Statistics store no IP addresses, email addresses or form answers. Playback technical detail is retained for 30 days; daily totals for 365 days. Query up to 90 days at a time. Previews and members checking their own content generate no new data.',
    analyticsDaily: 'Daily data', analyticsDailyCaption: 'Daily totals in UTC', analyticsDate: 'Date',
    errorAnalyticsRange: 'Choose up to 90 days within the last 365 days, with no future dates.', errorAnalyticsToken: 'This analytics session has expired. Reload the content.',
    errorAnalyticsExportLimit: 'Too many rows to export. Shorten the period or select one content page.', errorAnalyticsLimited: 'Too many reports in this session. Playback remains available.'
  });
  Object.assign(messages['zh-CN'], {
    analyticsTitle: '内容访问与播放', analyticsIntro: '查看内容页、专辑和栏目的访问及视频播放情况。',
    analyticsFrom: '开始日期', analyticsTo: '结束日期', analyticsContent: '内容', analyticsAllContent: '全部内容', analyticsSort: '排行依据',
    analyticsPlays: '播放次数', analyticsOpens: '页面访问', analyticsMinutes: '观看分钟', analyticsCompletionRate: '完成率',
    analyticsCompletions: '完成播放', analyticsErrors: '出错会话', analyticsApply: '更新统计', analyticsExport: '导出 CSV',
    analyticsPeriod: '{start} — {end} · UTC', analyticsSince: '从 {date} UTC 开始记录。此前播放无法补算，历史页面打开次数保留在概览中。',
    analyticsErrorCount: '完成播放 {complete} 次 · 出现视频错误的会话 {count} 次。',
    analyticsTrend: '每日视频播放', analyticsNoPlays: '当前日期范围还没有视频播放。', analyticsDayValue: '{date}：播放 {count} 次',
    analyticsChartHint: '悬停或用键盘聚焦柱形，查看当天数值。', analyticsRanking: '内容排行', analyticsRankingCount: '当前日期范围有 {count} 项内容产生访问或播放',
    analyticsEmpty: '当前日期范围暂无活动，团队成员查看自己的内容不计入。', analyticsMore: '加载更多', analyticsLoading: '正在加载统计…', analyticsUpdated: '统计已更新。',
    analyticsPrevious: '仍显示上次成功应用的日期范围和对应导出。', analyticsExporting: '正在准备 CSV…', analyticsExported: '已下载当前已应用日期范围的 CSV。',
    analyticsDefinitions: '统计口径', analyticsDefinitionsText: '页面访问按有效公开页请求计数，包含刷新，不等于独立人数或已确认扫码。每次打开页面后，每个视频版本开始播放计一次，暂停、继续、重播不额外增加。观看时长累计前台标签页中实际推进的播放时间，排除暂停、拖动跳过和缓冲。完成播放须到达结尾，且累计有效观看时长达到视频时长的 90%。完成率为当前范围的完成次数除以播放次数，无播放时显示“—”。同一视频在一次页面打开中出错最多计一次，无法开始播放也可产生错误记录。完成次数归属对应播放开始的 UTC 日期，观看时长和错误按收到时的 UTC 日期归档。',
    analyticsPrivacy: '浏览器上报可能因拦截或断网缺失，不能证明身份或真人观看。不使用跟踪 Cookie 或设备指纹；统计不保存 IP、邮箱或表单回答。播放技术明细保留 30 天，每日汇总保留 365 天，单次最多查询 90 天。私有预览及成员查看本企业内容不产生新统计。',
    analyticsDaily: '每日明细', analyticsDailyCaption: '按 UTC 日期汇总', analyticsDate: '日期',
    errorAnalyticsRange: '请选择最近 365 天内、不超过 90 天的日期范围，不能选择未来日期。', errorAnalyticsToken: '本次统计会话已过期，请刷新内容页。',
    errorAnalyticsExportLimit: '导出行数过多，请缩短日期范围或选择一项内容。', errorAnalyticsLimited: '本次会话上报过于频繁，视频仍可继续播放。'
  });
  messages['es-MX'].analyticsDayUnavailable = '{date}: aún no se registraban estadísticas';
  messages.en.analyticsDayUnavailable = '{date}: recording had not started';
  messages['zh-CN'].analyticsDayUnavailable = '{date}：尚未开始记录统计';
  Object.assign(messages['es-MX'], {
    usage: 'Uso', usageTitle: 'Uso y límites', usageIntro: 'Espacio, contenido y miembros de esta empresa.',
    usageRefresh: 'Actualizar uso', usageManage: 'Administrar', usage_original_bytes: 'Archivos originales', usage_pages: 'Páginas', usage_albums: 'Álbumes', usage_columns: 'Canales', usage_members: 'Miembros',
    usageOf: '/ {limit}', usageUnlimited: 'Sin límite', usageNoLimit: 'Sin límite configurado', usageRemaining: '{value} disponibles', usageReserved: '{value} reservados',
    usageAtLimit: 'Límite alcanzado', usageOver: 'Uso y reservas por encima del límite',
    usageStorageDetail: 'Detalle del almacenamiento', usage_current_bytes: 'Versiones actuales', usage_history_bytes: 'Versiones anteriores', usage_trash_bytes: 'Papelera', usage_derived_bytes: 'Videos, audio y portadas procesados', usage_staged_bytes: 'Fragmentos recibidos',
    usageStorageNote: 'El límite cuenta cada versión original una sola vez, incluida la papelera. Reutilizar un archivo no suma espacio. Los archivos procesados y fragmentos se muestran aparte; este límite no representa todo el disco. MB = 1,048,576 bytes.',
    usageFileLimit: 'Máximo por archivo: {value}.', usageReservations: 'Cómo se reserva la capacidad', usageReservationsNote: 'Una carga pendiente reserva su tamaño completo; al completarse se convierte en uso. Cancelarla o dejar que caduque libera la reserva. Las invitaciones vigentes reservan un lugar; el propietario también cuenta como miembro. Los borradores y el contenido archivado cuentan.',
    usageUploads: 'Tus cargas pendientes', usageUploadsNote: 'Aquí solo aparecen tus propias cargas. Puedes continuarlas desde Archivos o cancelarlas para liberar su reserva.', usageNoUploads: 'No tienes cargas pendientes.', usageUploadProgress: '{received} de {size} recibidos · Reserva hasta {date}', usageCancelUpload: 'Cancelar carga', usageUploadCancelled: 'Carga cancelada; reserva liberada.',
    usageConfigure: 'Configurar límites de esta empresa', usageStorageInput: 'Originales (MB)', usageSave: 'Guardar límites', usageSettingsNote: 'Deja un campo vacío para no limitarlo. Cero bloquea nuevas creaciones; los miembros requieren al menos un lugar. Reducir un límite no elimina contenido ni cancela reservas. Las cargas pendientes pueden requerir liberar espacio o aumentar el límite para completarse.',
    usageLocalPolicy: 'Límites locales definidos por el propietario del espacio. No son un plan de pago.', usageReadOnly: 'Todos los miembros pueden consultar el uso; solo el propietario puede cambiar los límites.', usageGuest: 'Prueba de 14 días: una página con varios archivos, hasta 100 MB por archivo. Regístrate para conservar tu contenido.', usageUpdated: 'Uso consultado a las {date}', usageSaved: 'Límites guardados.', usageLoading: 'Consultando uso…',
    errorQuotaStorage: 'No hay suficiente espacio para este original y las cargas reservadas. Revisa Uso: cancela cargas pendientes o pide al propietario que aumente el límite.',
    errorQuotaPages: 'Se alcanzó el límite de páginas. Revisa Uso y pide al propietario que ajuste el límite.', errorQuotaAlbums: 'Se alcanzó el límite de álbumes. Revisa Uso y pide al propietario que ajuste el límite.', errorQuotaColumns: 'Se alcanzó el límite de canales. Revisa Uso y pide al propietario que ajuste el límite.',
    errorQuotaMembers: 'No quedan lugares para miembros e invitaciones. Revoca una invitación pendiente o pide al propietario que aumente el límite en Uso.', errorQuotaOwner: 'Solo el propietario puede configurar los límites.', errorQuotaSettings: 'Usa límites enteros no negativos o deja el campo vacío. Miembros: mínimo 1. Cantidades: máximo 1,000,000. El tamaño debe equivaler a bytes enteros.', errorQuotaConflict: 'Los límites cambiaron en otra pestaña. Tus valores siguen aquí; consulta Actualizar uso antes de volver a guardar.', teamEvent_quotas_updated: 'Límites de la empresa actualizados'
  });
  Object.assign(messages.en, {
    usage: 'Usage', usageTitle: 'Usage and limits', usageIntro: 'Storage, content and members in this workspace.',
    usageRefresh: 'Refresh usage', usageManage: 'Manage', usage_original_bytes: 'Original files', usage_pages: 'Pages', usage_albums: 'Albums', usage_columns: 'Channels', usage_members: 'Members',
    usageOf: '/ {limit}', usageUnlimited: 'Unlimited', usageNoLimit: 'No limit configured', usageRemaining: '{value} available', usageReserved: '{value} reserved',
    usageAtLimit: 'Limit reached', usageOver: 'Usage and reservations exceed the limit',
    usageStorageDetail: 'Storage breakdown', usage_current_bytes: 'Current versions', usage_history_bytes: 'Previous versions', usage_trash_bytes: 'Trash', usage_derived_bytes: 'Processed video, audio and covers', usage_staged_bytes: 'Received upload chunks',
    usageStorageNote: 'Each original version counts once, including trash. Reusing a file adds no storage. Processed files and upload chunks are shown separately; this limit does not cover the whole disk. MB = 1,048,576 bytes.',
    usageFileLimit: 'Per-file maximum: {value}.', usageReservations: 'How capacity is reserved', usageReservationsNote: 'A pending upload reserves its full size; completing it converts the reservation to usage. Cancellation or expiry releases it. Active invitations reserve a seat; the owner counts as a member. Drafts and archived content count.',
    usageUploads: 'Your pending uploads', usageUploadsNote: 'Only your own uploads appear here. Resume them from Files, or cancel them to release their reservation.', usageNoUploads: 'You have no pending uploads.', usageUploadProgress: '{received} of {size} received · Reserved until {date}', usageCancelUpload: 'Cancel upload', usageUploadCancelled: 'Upload cancelled; reservation released.',
    usageConfigure: 'Configure workspace limits', usageStorageInput: 'Originals (MB)', usageSave: 'Save limits', usageSettingsNote: 'Leave a field blank for unlimited capacity. Zero blocks new items; members require at least one seat. Lowering a limit does not delete content or cancel reservations. Pending uploads may need space released or a higher limit before completing.',
    usageLocalPolicy: 'Local limits set by the workspace owner. These are not a paid plan.', usageReadOnly: 'All members can view usage. Only the owner can change limits.', usageGuest: '14-day trial: one page with multiple files, up to 100 MB each. Register to keep your content.', usageUpdated: 'Usage checked at {date}', usageSaved: 'Limits saved.', usageLoading: 'Checking usage…',
    errorQuotaStorage: 'Not enough space for this original and reserved uploads. Open Usage: cancel pending uploads or ask the owner to raise the limit.',
    errorQuotaPages: 'Page limit reached. Open Usage and ask the owner to adjust the limit.', errorQuotaAlbums: 'Album limit reached. Open Usage and ask the owner to adjust the limit.', errorQuotaColumns: 'Channel limit reached. Open Usage and ask the owner to adjust the limit.',
    errorQuotaMembers: 'No seats remain for members and invitations. Revoke a pending invitation or ask the owner to raise the limit in Usage.', errorQuotaOwner: 'Only the owner can configure limits.', errorQuotaSettings: 'Use non-negative whole limits or leave blank. Members: minimum 1. Counts: maximum 1,000,000. Storage must equal a whole number of bytes.', errorQuotaConflict: 'Limits changed in another tab. Your values are still here; choose Refresh usage before saving again.', teamEvent_quotas_updated: 'Workspace limits updated'
  });
  Object.assign(messages['zh-CN'], {
    usage: '用量', usageTitle: '用量与额度', usageIntro: '查看当前企业的存储、内容和成员用量。',
    usageRefresh: '刷新用量', usageManage: '管理', usage_original_bytes: '原文件存储', usage_pages: '内容页', usage_albums: '视频专辑', usage_columns: '视频栏目', usage_members: '团队成员',
    usageOf: '/ {limit}', usageUnlimited: '不设限', usageNoLimit: '尚未设置额度', usageRemaining: '剩余 {value}', usageReserved: '预占 {value}',
    usageAtLimit: '已达额度', usageOver: '已用与预占容量超过额度',
    usageStorageDetail: '存储明细', usage_current_bytes: '当前文件版本', usage_history_bytes: '历史文件版本', usage_trash_bytes: '回收站文件', usage_derived_bytes: '转码文件与封面', usage_staged_bytes: '已接收的上传分片',
    usageStorageNote: '每个原文件版本只计入一次，历史版本和回收站也计入用量，跨页面复用不重复占用。转码与暂存分片单独列出，此额度不代表整个磁盘容量。MB = 1,048,576 字节。',
    usageFileLimit: '单个文件上限：{value}。', usageReservations: '容量如何预占', usageReservationsNote: '待完成的上传按完整文件大小预占空间，完成后转为实际用量，取消或到期即释放预占。有效待接受邀请会预占成员名额，所有者也计入成员数。草稿和已归档内容均占用额度。',
    usageUploads: '我的待完成上传', usageUploadsNote: '仅列出你自己的上传。可前往文件页继续，也可取消以释放预占空间。', usageNoUploads: '你没有待完成的上传。', usageUploadProgress: '已接收 {received} / {size} · 预占至 {date}', usageCancelUpload: '取消上传', usageUploadCancelled: '上传已取消，预占空间已释放。',
    usageConfigure: '设置当前企业额度', usageStorageInput: '原文件存储（MB）', usageSave: '保存额度', usageSettingsNote: '留空表示不设限，填 0 将阻止新增，团队成员至少保留 1 个名额。降低额度不会删除内容或取消预占；待完成上传可能需要释放空间或提高额度后才能完成。',
    usageLocalPolicy: '由企业所有者设置的本地使用额度，不代表付费套餐。', usageReadOnly: '所有成员均可查看用量，只有企业所有者可以修改额度。', usageGuest: '免注册试用 14 天，可创建 1 个页面并上传多个文件，单文件最大 100 MB；注册后可保留内容。', usageUpdated: '用量查询于 {date}', usageSaved: '额度已保存。', usageLoading: '正在查询用量…',
    errorQuotaStorage: '原文件及待上传预占空间将超过额度。请打开“用量”取消待完成上传，或请所有者提高额度。',
    errorQuotaPages: '内容页数量已达额度，请打开“用量”并请所有者调整额度。', errorQuotaAlbums: '视频专辑数量已达额度，请打开“用量”并请所有者调整额度。', errorQuotaColumns: '视频栏目数量已达额度，请打开“用量”并请所有者调整额度。',
    errorQuotaMembers: '成员与待接受邀请已占满名额，请撤销待接受邀请，或请所有者在“用量”提高额度。', errorQuotaOwner: '只有企业所有者可以设置额度。', errorQuotaSettings: '请填写非负整数或留空；成员数至少为 1，数量最多为 1,000,000；存储额度必须对应整数个字节。', errorQuotaConflict: '额度已在其他标签页变更，你填写的值仍保留。请先点“刷新用量”查看最新配置，再重新保存。', teamEvent_quotas_updated: '更新了企业额度'
  });
  Object.assign(messages['es-MX'], {
    viewerAccessTitle:'Acceso al canal', viewerLogin:'Entrar como espectador', viewerRegister:'Crear cuenta de espectador', viewerMyContent:'Mis canales y solicitudes', viewerReturn:'Volver al canal', viewerOpen:'Abrir canal',
    viewerIdentityNote:'La cuenta de espectador es independiente de la cuenta de empresa. En esta versión local el correo no se verifica y no acredita tu identidad real.', viewerUnverified:'Correo sin verificar', viewerMemberPreview:'Vista del equipo de esta empresa. Para solicitar o suscribirte, usa una cuenta de espectador.',
    viewerMode_public:'Público: cualquier persona puede ver', viewerMode_registered:'Se requiere una cuenta de espectador', viewerMode_approval:'Se requiere aprobación para ver', viewerModeLabel:'Quién puede ver', viewerSettingsTitle:'Condiciones de acceso',
    viewerSettingsNote:'Guarda y publica para aplicar estas condiciones. El formulario de contacto no concede permiso para ver. Cambiar a público permite el acceso a cualquiera; las decisiones individuales solo controlan el modo con aprobación.',
    viewerSharedWarning:'Si compartes el mismo archivo en otra página pública, esa copia seguirá siendo pública. Una restricción no puede retirar archivos ya descargados.',
    viewerAllowed:'Puedes ver este contenido', viewerNeedIdentity:'Inicia sesión como espectador para continuar', viewerNoRequest:'Sin solicitud de acceso', viewerState_pending:'Pendiente de revisión', viewerState_approved:'Aprobada', viewerState_rejected:'Rechazada', viewerState_revoked:'Acceso revocado', viewerState_withdrawn:'Solicitud retirada',
    viewerApplicationMessage:'Mensaje opcional', viewerConsent:'Acepto compartir el correo de esta cuenta, las respuestas del formulario y mi mensaje con la empresa para revisar la solicitud y conservar el historial de decisiones.', viewerApply:'Solicitar acceso', viewerWithdraw:'Retirar solicitud', viewerSubscribe:'Suscribirme', viewerUnsubscribe:'Cancelar suscripción',
    viewerSubscriptionNote:'La suscripción guarda el canal en tu lista; no concede acceso ni envía correos automáticos. Las solicitudes y suscripciones se gestionan por separado.', viewerLibraryEmpty:'Aún no tienes solicitudes ni suscripciones.', viewerSaved:'Cambios guardados.',
    viewerReviewTitle:'Solicitudes de acceso', viewerReviewNote:'Solo propietarios y administradores revisan solicitudes. Los correos no están verificados. Un contacto recibido no se convierte en una autorización.', viewerAllStates:'Todos los estados', viewerRequestCount:'{count} solicitudes con este filtro', viewerNoRequests:'No hay solicitudes con este filtro.', viewerAction_approve:'Aprobar acceso', viewerAction_reject:'Rechazar solicitud', viewerAction_revoke:'Revocar acceso', viewerReviewReason:'Motivo visible para el espectador (obligatorio al rechazar o revocar)', viewerConsentAt:'Consentimiento', viewerRecentEvents:'Últimos 10 cambios', viewerActorSelf:'Espectador',
    errorViewerLogin:'Inicia sesión con una cuenta de espectador.', errorViewerAccess:'Este canal requiere una cuenta de espectador o una autorización vigente.', errorViewerUnavailable:'Este canal no está disponible.', errorViewerModeChanged:'Las condiciones del canal cambiaron. Actualiza la página.', errorViewerConsent:'Acepta compartir tus datos para solicitar acceso.', errorViewerRequestLimit:'Este canal alcanzó el límite local de solicitudes.', errorViewerReviewChanged:'La solicitud cambió. Cierra la confirmación y actualiza la lista.', errorViewerRequestMissing:'Solicitud no encontrada.', errorViewerReason:'Indica el motivo del rechazo o la revocación.'
  });
  Object.assign(messages.en, {
    viewerAccessTitle:'Channel access', viewerLogin:'Viewer sign in', viewerRegister:'Create viewer account', viewerMyContent:'My channels and requests', viewerReturn:'Back to channel', viewerOpen:'Open channel',
    viewerIdentityNote:'Viewer accounts are separate from business accounts. This local version does not verify email addresses or establish a real-world identity.', viewerUnverified:'Email not verified', viewerMemberPreview:'Preview for this business team. Use a viewer account to apply or subscribe.',
    viewerMode_public:'Public: anyone can watch', viewerMode_registered:'Viewer account required', viewerMode_approval:'Approval required to watch', viewerModeLabel:'Who can watch', viewerSettingsTitle:'Viewing conditions',
    viewerSettingsNote:'Save and publish to apply these conditions. The contact form does not grant viewing access. Switching to public allows everyone; individual decisions only control approval mode.',
    viewerSharedWarning:'If the same file appears on another public page, that copy remains public. A restriction cannot recall files that have already been downloaded.',
    viewerAllowed:'You can watch this content', viewerNeedIdentity:'Sign in as a viewer to continue', viewerNoRequest:'No access request', viewerState_pending:'Awaiting review', viewerState_approved:'Approved', viewerState_rejected:'Rejected', viewerState_revoked:'Access revoked', viewerState_withdrawn:'Request withdrawn',
    viewerApplicationMessage:'Optional message', viewerConsent:'I agree to share this account email, form answers and my message with the business to review my request and retain its decision history.', viewerApply:'Request access', viewerWithdraw:'Withdraw request', viewerSubscribe:'Subscribe', viewerUnsubscribe:'Unsubscribe',
    viewerSubscriptionNote:'Subscriptions save channels to your list. They do not grant access or send automatic emails. Requests and subscriptions are managed separately.', viewerLibraryEmpty:'You have no requests or subscriptions yet.', viewerSaved:'Changes saved.',
    viewerReviewTitle:'Access requests', viewerReviewNote:'Only owners and administrators review requests. Email addresses are not verified. A contact submission does not become a viewing authorization.', viewerAllStates:'All states', viewerRequestCount:'{count} requests match this filter', viewerNoRequests:'No requests match this filter.', viewerAction_approve:'Approve access', viewerAction_reject:'Reject request', viewerAction_revoke:'Revoke access', viewerReviewReason:'Reason visible to the viewer (required to reject or revoke)', viewerConsentAt:'Consent given', viewerRecentEvents:'Last 10 changes', viewerActorSelf:'Viewer',
    errorViewerLogin:'Sign in with a viewer account.', errorViewerAccess:'This channel requires a viewer account or a current approval.', errorViewerUnavailable:'This channel is unavailable.', errorViewerModeChanged:'The channel conditions changed. Refresh the page.', errorViewerConsent:'Agree to share your details before applying.', errorViewerRequestLimit:'This channel has reached the local request limit.', errorViewerReviewChanged:'The request changed. Close confirmation and refresh the list.', errorViewerRequestMissing:'Request not found.', errorViewerReason:'Enter a reason for rejecting or revoking access.'
  });
  Object.assign(messages['zh-CN'], {
    viewerAccessTitle:'栏目观看权限', viewerLogin:'观众登录', viewerRegister:'注册观众账号', viewerMyContent:'我的栏目与申请', viewerReturn:'返回栏目', viewerOpen:'打开栏目',
    viewerIdentityNote:'观众账号与企业工作台账号独立。本地版本尚未验证邮箱，账号不代表经过核实的真实身份。', viewerUnverified:'邮箱未验证', viewerMemberPreview:'当前为本企业成员预览；申请观看或订阅请使用观众账号。',
    viewerMode_public:'公开观看：所有人均可查看', viewerMode_registered:'观众登录后观看', viewerMode_approval:'审核通过后观看', viewerModeLabel:'谁可以观看', viewerSettingsTitle:'观看条件',
    viewerSettingsNote:'保存并发布后生效。联系表单不会授予观看资格。切换为公开模式将允许所有人观看，个人审核决定仅控制审核模式。',
    viewerSharedWarning:'同一文件若同时发布在其他公开页面，公开副本仍可访问；设置限制也无法收回已经下载的内容。',
    viewerAllowed:'你可以观看此内容', viewerNeedIdentity:'请先使用观众账号登录', viewerNoRequest:'尚未申请观看', viewerState_pending:'等待审核', viewerState_approved:'已通过', viewerState_rejected:'已拒绝', viewerState_revoked:'已撤销观看资格', viewerState_withdrawn:'申请已撤回',
    viewerApplicationMessage:'申请留言（可选）', viewerConsent:'我同意将此账号邮箱、表单回答及留言提供给企业，用于审核本次观看申请并保留审核记录。', viewerApply:'申请观看', viewerWithdraw:'撤回申请', viewerSubscribe:'订阅栏目', viewerUnsubscribe:'取消订阅',
    viewerSubscriptionNote:'订阅将栏目保存到个人列表，不授予观看资格，也不会自动发送邮件；观看申请与订阅分别管理。', viewerLibraryEmpty:'还没有观看申请或订阅的栏目。', viewerSaved:'操作已保存。',
    viewerReviewTitle:'观看申请与审核', viewerReviewNote:'仅所有者和管理员可以审核。观众邮箱尚未验证，已收到的联系信息不会自动转为观看授权。', viewerAllStates:'全部状态', viewerRequestCount:'当前筛选共 {count} 条申请', viewerNoRequests:'当前筛选下没有观看申请。', viewerAction_approve:'通过申请', viewerAction_reject:'拒绝申请', viewerAction_revoke:'撤销观看资格', viewerReviewReason:'给观众的原因（拒绝或撤销时必填）', viewerConsentAt:'同意提交时间', viewerRecentEvents:'最近 10 次状态变更', viewerActorSelf:'观众本人',
    errorViewerLogin:'请使用观众账号登录。', errorViewerAccess:'此栏目需要观众登录或有效的观看授权。', errorViewerUnavailable:'此栏目暂不可用。', errorViewerModeChanged:'栏目观看条件已变更，请刷新页面。', errorViewerConsent:'请同意将账号邮箱与留言用于观看审核。', errorViewerRequestLimit:'此栏目已达到本地观看申请数量上限。', errorViewerReviewChanged:'申请状态已变更，请关闭确认窗口并刷新申请列表。', errorViewerRequestMissing:'观看申请不存在。', errorViewerReason:'请填写拒绝或撤销观看资格的原因。'
  });
  Object.assign(messages['es-MX'], { viewerRefresh: 'Actualizar', viewerLogout: 'Cerrar sesión' });
  Object.assign(messages.en, { viewerRefresh: 'Refresh', viewerLogout: 'Sign out' });
  Object.assign(messages['zh-CN'], { viewerRefresh: '刷新', viewerLogout: '退出观众账号' });
  Object.assign(messages['es-MX'], {
    formManage:'Plantillas de formulario',formRefresh:'Actualizar plantillas',formPurpose:'Uso del formulario',formContact:'Contacto opcional',formApplication:'Solicitud de acceso',formTemplate:'Plantilla',formVersion:'Versión del formulario',formOlder:'Cargar versiones anteriores',formEnabled:'Activar esta plantilla',formApply:'Aplicar versión al borrador',formReset:'Volver al formulario estándar',formStandard:'Formulario estándar',
    formBindingHint:'Elige un uso y una versión. Aplicar cambia solo el borrador; publica para mostrarlo. Contacto no concede acceso. La solicitud personalizada se muestra en el modo con aprobación. Los textos personalizados no se traducen automáticamente.',
    formResetConfirm:'¿Restablecer el formulario del uso seleccionado en el borrador? Las respuestas anteriores y la publicación actual se conservan.',formDiscard:'¿Descartar los cambios sin guardar?',formNew:'Nueva plantilla',formName:'Nombre interno de la plantilla',formTitle:'Título para el visitante',formAddField:'Añadir campo',formSaveVersion:'Guardar nueva versión',formHistory:'Historial y vista previa',formVersionHint:'Cada guardado crea una versión. No modifica formularios ya aplicados ni respuestas anteriores. Puedes tener hasta 12 campos. La explicación de uso de datos es obligatoria.',formFieldNumber:'Campo {number}',formFieldLabel:'Etiqueta del campo',formFieldType:'Tipo de respuesta',formOptions:'Opciones: una por línea, de 2 a 20',formStart:'Completa el título, la explicación y los campos.',formVersionSaved:'Versión guardada. Aplícala a un canal para utilizarla.',formChoose:'Selecciona una opción',formType_text:'Texto corto',formType_textarea:'Texto largo',formType_email:'Correo electrónico',formType_tel:'Teléfono',formType_number:'Número',formType_select:'Lista de opciones',
    learningTitle:'Material de apoyo',learningHint:'Elige hasta 20 archivos de la biblioteca. Se fija la versión elegida; guarda y publica para mostrarlos. Los archivos siguen las mismas condiciones de acceso del canal. Una copia publicada en otro lugar sigue siendo pública.',learningEnabled:'Mostrar material de apoyo',learningPick:'Archivo de la biblioteca',learningAdd:'Añadir material',learningLabel:'Nombre para el visitante',learningEmpty:'Aún no hay material en este borrador.',learningLibrary:'Subir o administrar archivos en la biblioteca',learningLatest:'Usar la última versión del archivo',learningReload:'Recargar borrador',
    errorTemplateDefinition:'Revisa los campos, las opciones y la explicación de la plantilla.',errorTemplateMissing:'No se encontró esa plantilla o versión en esta empresa.',errorTemplateConflict:'Otra persona guardó una versión nueva. Tus cambios se conservan; vuelve a abrir la plantilla antes de guardar.',errorTemplateCapacity:'Se alcanzó el límite local de plantillas o versiones.',errorLearningConflict:'El material cambió en otra ventana. Tus cambios se conservan; recarga el borrador para revisarlo.'
  });
  Object.assign(messages.en, {
    formManage:'Form templates',formRefresh:'Refresh templates',formPurpose:'Form purpose',formContact:'Optional contact',formApplication:'Access application',formTemplate:'Template',formVersion:'Form version',formOlder:'Load older versions',formEnabled:'Enable this template',formApply:'Apply version to draft',formReset:'Restore standard form',formStandard:'Standard form',
    formBindingHint:'Choose a purpose and version. Applying changes the draft; publish to show it. Contact does not grant access. A custom application appears in approval mode. Custom text is not translated automatically.',formResetConfirm:'Restore the standard form for this purpose in the draft? Earlier answers and the current publication are retained.',formDiscard:'Discard unsaved changes?',formNew:'New template',formName:'Internal template name',formTitle:'Title for visitors',formAddField:'Add field',formSaveVersion:'Save new version',formHistory:'Version history and preview',formVersionHint:'Each save creates a version. Applied forms and earlier answers stay as they were. Use up to 12 fields; explain how submitted data will be used.',formFieldNumber:'Field {number}',formFieldLabel:'Field label',formFieldType:'Answer type',formOptions:'Options: one per line, 2 to 20',formStart:'Complete the title, data use explanation and fields.',formVersionSaved:'Version saved. Apply it to a channel to use it.',formChoose:'Choose an option',formType_text:'Short text',formType_textarea:'Long text',formType_email:'Email',formType_tel:'Phone',formType_number:'Number',formType_select:'Dropdown',
    learningTitle:'Learning materials',learningHint:'Choose up to 20 library files. Each selected file version is pinned; save and publish to show it. Materials follow the channel access rules. A copy published elsewhere remains public.',learningEnabled:'Show learning materials',learningPick:'Library file',learningAdd:'Add material',learningLabel:'Name for visitors',learningEmpty:'No materials in this draft yet.',learningLibrary:'Upload or manage files in the library',learningLatest:'Use latest file version',learningReload:'Reload draft',
    errorTemplateDefinition:'Check the template fields, options and data use explanation.',errorTemplateMissing:'This template or version was not found in your company.',errorTemplateConflict:'Someone saved a newer version. Your input is retained; reopen the template before saving.',errorTemplateCapacity:'The local template or version limit has been reached.',errorLearningConflict:'Materials changed in another window. Your input is retained; reload the draft to review it.'
  });
  Object.assign(messages['zh-CN'], {
    formManage:'表单模板',formRefresh:'刷新模板',formPurpose:'表单用途',formContact:'自愿联系表单',formApplication:'观看申请表单',formTemplate:'选择模板',formVersion:'表单版本',formOlder:'加载更早版本',formEnabled:'启用此模板',formApply:'将此版本应用到草稿',formReset:'恢复标准表单',formStandard:'标准表单',
    formBindingHint:'选择用途和版本，应用后需重新发布才对外生效。联系表单不会授予观看资格；自定义申请在审核观看模式下显示。自定义文字不会自动翻译。',formResetConfirm:'将所选用途恢复为标准表单？只修改草稿，旧回答和当前发布内容会保留。',formDiscard:'放弃尚未保存的修改？',formNew:'新建模板',formName:'模板名称（内部使用）',formTitle:'对外显示的表单标题',formAddField:'添加字段',formSaveVersion:'保存为新版本',formHistory:'版本历史与预览',formVersionHint:'每次保存都会生成新版本，不会改写已应用的表单或旧回答。最多 12 个字段，必须说明提交信息的用途。',formFieldNumber:'字段 {number}',formFieldLabel:'字段名称',formFieldType:'回答类型',formOptions:'选项：每行一项，共 2–20 项',formStart:'填写标题、信息使用说明和字段。',formVersionSaved:'新版本已保存，请应用到栏目后使用。',formChoose:'请选择',formType_text:'短文本',formType_textarea:'长文本',formType_email:'邮箱',formType_tel:'电话',formType_number:'数字',formType_select:'下拉选择',
    learningTitle:'学习资料',learningHint:'可选择最多 20 个素材库文件，固定所选文件版本，保存并重新发布后显示。资料遵守栏目的观看条件；同一文件在其他公开位置的副本仍可访问。',learningEnabled:'展示学习资料',learningPick:'选择素材库文件',learningAdd:'添加资料',learningLabel:'对外显示的资料名称',learningEmpty:'当前草稿尚未添加资料。',learningLibrary:'到素材库上传或管理文件',learningLatest:'使用文件最新版本',learningReload:'重新加载草稿',
    errorTemplateDefinition:'请检查模板字段、选项及信息使用说明。',errorTemplateMissing:'当前企业中找不到此模板或版本。',errorTemplateConflict:'其他人已保存新版本。输入已保留，请重新打开模板后核对再保存。',errorTemplateCapacity:'已达到本地模板或版本数量上限。',errorLearningConflict:'其他窗口已修改学习资料。输入已保留，请重新加载草稿后核对。'
  });
  Object.assign(messages['es-MX'], {
    audience:'Audiencia',audienceIntro:'Organiza a quienes solicitaron acceso a tus canales.',audiencePrivacy:'Solo aparecen quienes enviaron una solicitud a esta empresa. Una visita, una cuenta o una suscripción por sí solas no comparten el correo con la empresa. El correo aún no está verificado.',
    audienceDenied:'Solo los propietarios y administradores de una empresa pueden gestionar estos datos.',audienceCount:'{count} espectadores en el filtro',audienceRequests:'{count} solicitudes · {pending} pendientes',audienceNoTags:'Sin etiquetas',audienceManage:'Gestionar',audienceEmpty:'No hay espectadores que coincidan. Se añadirán cuando envíen una solicitud de acceso.',audienceTagFilter:'Etiqueta exacta',audienceActive:'Sin bloqueo',audienceBlocked:'Acceso restringido bloqueado',audienceBlock:'Bloquear acceso restringido',audienceUnblock:'Restaurar acceso',audienceReload:'Recargar ficha',
    audienceAccessHint:'El bloqueo afecta de inmediato a los canales con inicio de sesión o aprobación de esta empresa. El contenido público sigue siendo público. No elimina solicitudes ni suscripciones; al restaurar se aplican los permisos previos. Los datos ya descargados no se pueden recuperar.',audienceReason:'Motivo interno (obligatorio)',audienceTagsHint:'Separa con comas. Hasta 10 etiquetas, de 40 caracteres cada una. Guardar reemplaza las etiquetas de este espectador.',audienceSaved:'Cambios guardados.',audienceBlockConfirm:'¿Bloquear el acceso restringido de este espectador en toda esta empresa? El contenido público seguirá disponible.',audienceUnblockConfirm:'¿Restaurar el acceso según sus permisos y aprobaciones previos?',audienceApplications:'Solicitudes en esta empresa',audienceReview:'Abrir canal y revisión',audienceArchived:'Canal archivado',audienceEvents:'Historial de gestión',audienceNoEvents:'Aún no hay cambios de gestión.',audienceEvent_tags:'Etiquetas actualizadas',audienceEvent_block:'Acceso restringido bloqueado',audienceEvent_unblock:'Acceso restaurado',audienceTagChange:'Antes: {before}\nDespués: {after}',
    errorAudienceMissing:'Este espectador no está disponible en la empresa actual.',errorAudienceConflict:'Otra persona modificó esta ficha. Se conservaron tus datos; recarga y comprueba los cambios antes de guardar.',errorAudienceTags:'Usa hasta 10 etiquetas distintas, de 1 a 40 caracteres cada una.',errorAudienceReason:'Escribe un motivo de 1 a 500 caracteres.',errorAudienceBlocked:'Esta empresa ha bloqueado el acceso a su contenido restringido.',errorAudienceExportLimit:'La exportación admite hasta 5000 espectadores. Reduce el filtro.'
  });
  Object.assign(messages.en, {
    audience:'Audience',audienceIntro:'Manage people who requested access to your channels.',audiencePrivacy:'Only people who submitted an application to this business appear here. Visits, accounts and subscriptions alone do not share their email with the business. Email addresses remain unverified.',audienceDenied:'Only business owners and administrators can manage this information.',audienceCount:'{count} viewers match the filter',audienceRequests:'{count} applications · {pending} pending',audienceNoTags:'No tags',audienceManage:'Manage',audienceEmpty:'No matching viewers. Viewers appear after submitting an access application.',audienceTagFilter:'Exact tag',audienceActive:'Not blocked',audienceBlocked:'Restricted access blocked',audienceBlock:'Block restricted access',audienceUnblock:'Restore access',audienceReload:'Reload details',
    audienceAccessHint:'Blocking immediately applies to this business’s channels requiring login or approval. Public content remains public. Applications and subscriptions are kept; restoring access uses previous grants. Already downloaded data cannot be recalled.',audienceReason:'Internal reason (required)',audienceTagsHint:'Separate with commas. Up to 10 tags, 40 characters each. Saving replaces this viewer’s tags.',audienceSaved:'Changes saved.',audienceBlockConfirm:'Block this viewer’s restricted access across this business? Public content will remain accessible.',audienceUnblockConfirm:'Restore access according to previous permissions and approvals?',audienceApplications:'Applications to this business',audienceReview:'Open channel and review',audienceArchived:'Archived channel',audienceEvents:'Management history',audienceNoEvents:'No management changes yet.',audienceEvent_tags:'Tags updated',audienceEvent_block:'Restricted access blocked',audienceEvent_unblock:'Access restored',audienceTagChange:'Before: {before}\nAfter: {after}',
    errorAudienceMissing:'This viewer is unavailable in the current business.',errorAudienceConflict:'Someone else changed this record. Your input was kept; reload and review the changes before saving.',errorAudienceTags:'Use up to 10 distinct tags of 1–40 characters each.',errorAudienceReason:'Enter a reason of 1–500 characters.',errorAudienceBlocked:'This business has blocked access to its restricted content.',errorAudienceExportLimit:'Exports support up to 5000 viewers. Narrow your filters.'
  });
  Object.assign(messages['zh-CN'], {
    audience:'观众',audienceIntro:'管理主动申请观看你企业栏目的观众。',audiencePrivacy:'只展示向当前企业提交过申请的观众。仅浏览、注册账号或订阅不会将邮箱交给企业；邮箱仍未验证。',audienceDenied:'仅企业所有者和管理员可管理这些信息。',audienceCount:'当前筛选共 {count} 位观众',audienceRequests:'{count} 条申请 · {pending} 条待审核',audienceNoTags:'暂无标签',audienceManage:'管理',audienceEmpty:'没有符合条件的观众。观众提交观看申请后将出现在这里。',audienceTagFilter:'精确标签',audienceActive:'未封禁',audienceBlocked:'已封禁受限访问',audienceBlock:'封禁受限访问',audienceUnblock:'恢复访问',audienceReload:'重新加载详情',
    audienceAccessHint:'封禁立即作用于本企业要求登录或审核的栏目。公开内容仍可公开访问。申请和订阅会保留；恢复后沿用原有观看资格，已下载的数据无法收回。',audienceReason:'内部原因（必填）',audienceTagsHint:'用英文逗号分隔，最多 10 个标签，每个不超过 40 字。保存会替换该观众的标签。',audienceSaved:'修改已保存。',audienceBlockConfirm:'确认封禁这位观众在本企业的受限访问？公开内容仍可访问。',audienceUnblockConfirm:'确认按原有权限与审核资格恢复访问？',audienceApplications:'在本企业提交的申请',audienceReview:'打开栏目及审核',audienceArchived:'栏目已归档',audienceEvents:'管理记录',audienceNoEvents:'暂无管理变更。',audienceEvent_tags:'标签已更新',audienceEvent_block:'受限访问已封禁',audienceEvent_unblock:'访问已恢复',audienceTagChange:'修改前：{before}\n修改后：{after}',
    errorAudienceMissing:'当前企业下没有这位观众。',errorAudienceConflict:'其他人已修改这份资料。你的输入已保留，请重新加载并核对后再保存。',errorAudienceTags:'最多 10 个不同标签，每个 1–40 字。',errorAudienceReason:'请填写 1–500 字的原因。',errorAudienceBlocked:'该企业已封禁此账号对受限内容的访问。',errorAudienceExportLimit:'最多导出 5000 位观众，请缩小筛选范围。'
  });
  Object.assign(messages['es-MX'],{audienceRefresh:'Actualizar lista',audienceCount:'Espectadores: {count}',audienceRequests:'Solicitudes: {count} · Pendientes: {pending}'});
  Object.assign(messages.en,{audienceRefresh:'Refresh list'});
  Object.assign(messages['zh-CN'],{audienceRefresh:'刷新列表'});
  Object.assign(messages['es-MX'], {
    queuePeople:'Espectadores',queueTitle:'Solicitudes de acceso',queueIntro:'Revisa las solicitudes de todos los canales de esta empresa. Las respuestas conservan el formulario enviado; los mensajes de contacto se gestionan por separado.',
    queueColumn:'Nombre del canal',queueTemplate:'Título del formulario enviado',queueVersion:'Versión del formulario',queueCount:'Resultados: {count} · Pendientes en la empresa: {pending}',
    queueSelected:'Seleccionadas: {count} / 50',queueSelectVisible:'Seleccionar pendientes visibles',queueSelect:'Seleccionar {email} · {column}',queueNoTemplate:'Solicitud sin formulario personalizado',
    queueUnavailable:'Canal archivado, sin publicar, pausado o con otro modo de acceso. No se puede aprobar aquí.',queueDetail:'Revisar solicitud',queueEmpty:'No hay solicitudes que coincidan con estos filtros.',queueLoadHint:'Actualiza la lista para cargar las solicitudes.',
    queueAtomicNote:'Revisa los canales y las personas de esta lista antes de confirmar. Si una solicitud cambió o ya no se puede procesar, no se guardará ninguna decisión del lote.',
    queueReasonNote:'El motivo será visible para la persona solicitante. Es obligatorio para rechazar o revocar el acceso.',queueDiscardSelection:'¿Quitar la selección y actualizar los resultados?',queueSaved:'Solicitudes actualizadas: {count}.',
    errorQueueSelection:'Selecciona entre 1 y 50 solicitudes distintas y actualizadas.',errorQueueUnavailable:'El canal está archivado, pausado o sin publicar. Actualiza la lista antes de aprobar.'
  });
  Object.assign(messages.en, {
    queuePeople:'Viewers',queueTitle:'Access applications',queueIntro:'Review applications across this company’s channels. Answers keep the submitted form; contact messages are managed separately.',
    queueColumn:'Channel name',queueTemplate:'Submitted form title',queueVersion:'Form version',queueCount:'Results: {count} · Company-wide pending: {pending}',
    queueSelected:'Selected: {count} / 50',queueSelectVisible:'Select visible pending applications',queueSelect:'Select {email} · {column}',queueNoTemplate:'No custom application form',
    queueUnavailable:'Channel archived, unpublished, paused or using another access mode. Approval is unavailable.',queueDetail:'Review application',queueEmpty:'No applications match these filters.',queueLoadHint:'Refresh the list to load applications.',
    queueAtomicNote:'Check the channels and people listed before confirming. If any application changed or cannot be processed, no decisions in this batch will be saved.',
    queueReasonNote:'The applicant can see this reason. A reason is required to reject or revoke access.',queueDiscardSelection:'Clear the selection and refresh the results?',queueSaved:'Applications updated: {count}.',
    errorQueueSelection:'Select 1–50 distinct applications with their current versions.',errorQueueUnavailable:'The channel is archived, paused or unpublished. Refresh before approving.'
  });
  Object.assign(messages['zh-CN'], {
    queuePeople:'观众列表',queueTitle:'访问申请',queueIntro:'统一审核本企业各栏目的访问申请。回答保留提交时的表单版本；自愿联系留言仍单独管理。',
    queueColumn:'栏目名称',queueTemplate:'提交时的表单标题',queueVersion:'表单版本',queueCount:'筛选结果：{count} · 企业待审申请：{pending}',
    queueSelected:'已选：{count} / 50',queueSelectVisible:'选择当前已加载的待审申请',queueSelect:'选择 {email} · {column}',queueNoTemplate:'未使用自定义申请表单',
    queueUnavailable:'栏目已归档、未发布、已暂停或使用其他访问模式，当前不能批准。',queueDetail:'审核申请',queueEmpty:'没有符合筛选条件的申请。',queueLoadHint:'刷新列表以加载申请。',
    queueAtomicNote:'确认前请核对列表中的栏目和申请人。如果任何一条申请已变化或无法处理，本批次全部不保存。',
    queueReasonNote:'申请人可以看到此原因。拒绝或撤销访问时必须填写。',queueDiscardSelection:'清除当前选择并刷新结果？',queueSaved:'已更新 {count} 条申请。',
    errorQueueSelection:'请选择 1–50 条不重复的申请，并使用当前记录版本。',errorQueueUnavailable:'栏目已归档、暂停或未发布，请刷新列表后再批准。'
  });
  Object.assign(messages['es-MX'],{queueLoading:'Cargando solicitudes…',queueFilters:'Filtros',queueIntro:'Revisa el acceso a todos tus canales con las respuestas enviadas.',queueCount:'Resultados: {count} · Pendientes en la empresa: {pending}'});
  Object.assign(messages.en,{queueLoading:'Loading applications…',queueFilters:'Filters',queueIntro:'Review access across your channels with the answers originally submitted.',queueCount:'Results: {count} · Company pending: {pending}'});
  Object.assign(messages['zh-CN'],{queueLoading:'正在加载申请…',queueFilters:'筛选条件',queueIntro:'集中审核各栏目申请，保留提交时的回答。',queueCount:'筛选结果：{count} · 企业待审：{pending}'});
  Object.assign(messages['es-MX'],{queueSavedStale:'Decisiones guardadas: {count}. No se pudo cargar la lista; actualízala.'});
  Object.assign(messages.en,{queueSavedStale:'Decisions saved: {count}. The list could not be loaded; refresh it.'});
  Object.assign(messages['zh-CN'],{queueSavedStale:'已保存 {count} 条审核，但列表刷新失败，请刷新列表。'});
  Object.assign(messages['es-MX'],{queueFilterCount:'Filtros adicionales: {count}'});
  Object.assign(messages.en,{queueFilterCount:'Additional filters: {count}'});
  Object.assign(messages['zh-CN'],{queueFilterCount:'另有 {count} 项筛选'});
  Object.assign(messages['es-MX'], {
    cmTitle:'Gestión de columnas',cmIntro:'Organiza tus columnas y revisa los cambios antes de aplicarlos a varias a la vez.',cmCategory:'Categoría interna',cmVideoCategory:'Categoría del video en borrador',cmPreview:'Revisar cambios',cmCount:'{count} columnas',cmFiltered:'Filtros activos',cmEmpty:'No hay columnas con estos filtros.',cmSelect:'Seleccionar {title}',cmVideos:'{count} videos',cmUncategorized:'Sin categoría',cmAction_category:'Cambiar categoría',cmAction_publish:'Publicar borradores',cmAction_pause:'Pausar publicaciones',cmAction_resume:'Reanudar publicaciones',cmConfirmNote:'Se aplicará toda la selección o ningún cambio. Los códigos QR conservarán su dirección.',cmPublishNote:'Publicar reemplaza la versión visible por el borrador actual, incluidos los archivos y las condiciones de acceso.',cmResumeNote:'Reanudar utiliza la publicación guardada. Los cambios del borrador siguen sin publicarse.',errorColumnCategory:'Usa una categoría de hasta 60 caracteres, sin saltos de línea. Déjala vacía para quitarla.',errorColumnBatchChanged:'Una columna cambió. Cierra esta ventana, actualiza la lista y revisa de nuevo.',errorColumnBatchUnavailable:'La selección contiene una columna archivada o con un estado incompatible. Actualiza la lista.',
    tuTitle:'Uso de plantillas',tuIntro:'Consulta las columnas y las respuestas vinculadas a una plantilla y a sus versiones.',tuChoose:'Plantilla',tuAll:'Todas las plantillas',tuColumns:'Columnas vinculadas',tuRecords:'Registros de esta plantilla',tuBindingNote:'Las vinculaciones del borrador y de la publicación guardada se muestran por separado. Una columna pausada o archivada no está disponible al público.',tuRecordNote:'Las solicitudes actuales muestran el estado de acceso vigente. El historial de envíos conserva el formulario y las respuestas originales; no concede acceso.',tuContact:'Respuestas de contacto',tuAttempts:'Historial de envíos',tuAttempt:'Envío original',tuPurpose:'Tipo de registro',tuEmpty:'Aún no hay plantillas. Crea una desde el editor de una columna.',tuNoColumns:'Esta plantilla aún no tiene columnas vinculadas ni registros históricos.',tuNoRecords:'No hay registros con estos filtros.',tuArchived:'Archivada',tuEnabled:'Activo',tuDisabled:'Desactivado',tuHistorical:'Solo registros históricos; ya no está vinculada.',tu_draft_contact:'Borrador · contacto',tu_draft_application:'Borrador · solicitud de acceso',tu_published_contact:'Publicación guardada · contacto',tu_published_application:'Publicación guardada · solicitud de acceso',tuAssociationCounts:'{applications} solicitudes actuales · {contacts} contactos · {attempts} envíos históricos',tuReview:'Ver solicitudes',tuOpenContact:'Gestionar contacto',tuCount:'{count} registros'
  });
  Object.assign(messages.en, {
    cmTitle:'Column management',cmIntro:'Organize your columns and review changes before applying them to several at once.',cmCategory:'Internal category',cmVideoCategory:'Draft video category',cmPreview:'Review changes',cmCount:'{count} columns',cmFiltered:'Filters active',cmEmpty:'No columns match these filters.',cmSelect:'Select {title}',cmVideos:'{count} videos',cmUncategorized:'Uncategorized',cmAction_category:'Change category',cmAction_publish:'Publish drafts',cmAction_pause:'Pause publications',cmAction_resume:'Resume publications',cmConfirmNote:'The entire selection will succeed or no changes will be saved. QR codes keep the same address.',cmPublishNote:'Publishing replaces the visible version with the current draft, including its files and viewing conditions.',cmResumeNote:'Resuming uses the saved publication. Draft changes remain unpublished.',errorColumnCategory:'Use a category of up to 60 characters with no line breaks. Leave it blank to remove it.',errorColumnBatchChanged:'A column has changed. Close this window, refresh the list and review again.',errorColumnBatchUnavailable:'The selection includes an archived column or an incompatible state. Refresh the list.',
    tuTitle:'Template usage',tuIntro:'Find columns and responses linked to a template and its versions.',tuChoose:'Template',tuAll:'All templates',tuColumns:'Linked columns',tuRecords:'Records for this template',tuBindingNote:'Draft and saved publication bindings are listed separately. Paused and archived columns are unavailable to the public.',tuRecordNote:'Current requests show the current access decision. Submission history preserves the original form and answers; it does not grant access.',tuContact:'Contact responses',tuAttempts:'Submission history',tuAttempt:'Original submission',tuPurpose:'Record type',tuEmpty:'No templates yet. Create one from a column editor.',tuNoColumns:'This template has no linked columns or historical records yet.',tuNoRecords:'No records match these filters.',tuArchived:'Archived',tuEnabled:'Enabled',tuDisabled:'Disabled',tuHistorical:'Historical records only; no current binding.',tu_draft_contact:'Draft · contact',tu_draft_application:'Draft · access request',tu_published_contact:'Saved publication · contact',tu_published_application:'Saved publication · access request',tuAssociationCounts:'{applications} current requests · {contacts} contacts · {attempts} historical submissions',tuReview:'View requests',tuOpenContact:'Manage contact',tuCount:'{count} records'
  });
  Object.assign(messages['zh-CN'], {
    cmTitle:'栏目管理',cmIntro:'整理栏目，并在批量操作前预览每一项变化。',cmCategory:'内部分类',cmVideoCategory:'草稿视频分类',cmPreview:'预览操作',cmCount:'共 {count} 个栏目',cmFiltered:'已应用筛选',cmEmpty:'没有符合筛选条件的栏目。',cmSelect:'选择 {title}',cmVideos:'{count} 个视频',cmUncategorized:'未分类',cmAction_category:'更改分类',cmAction_publish:'发布草稿',cmAction_pause:'暂停发布',cmAction_resume:'恢复发布',cmConfirmNote:'所有选中栏目将一起成功，或全部不保存。二维码地址保持不变。',cmPublishNote:'发布会用当前草稿替换用户可见的版本，包括文件和观看条件。',cmResumeNote:'恢复使用上次保存的发布版本，草稿修改仍需另行发布。',errorColumnCategory:'分类最多 60 个字符，不能换行；留空可清除分类。',errorColumnBatchChanged:'栏目内容已变化，请关闭弹窗、刷新列表后重新预览。',errorColumnBatchUnavailable:'选中了已归档或状态不适用的栏目，请刷新列表。',
    tuTitle:'模板使用情况',tuIntro:'按模板及其版本查询关联栏目和提交记录。',tuChoose:'表单模板',tuAll:'全部模板',tuColumns:'关联栏目',tuRecords:'此模板的提交记录',tuBindingNote:'草稿和已保存的发布版本分别显示。暂停或归档的栏目无法被公众访问。',tuRecordNote:'当前申请显示现有的访问审核状态。历史提交保留当时的表单和答卷，仅供查阅，不代表当前观看权限。',tuContact:'联系表单答卷',tuAttempts:'历史提交',tuAttempt:'原始提交记录',tuPurpose:'记录类型',tuEmpty:'尚无模板，请先在栏目编辑器中创建。',tuNoColumns:'此模板尚无关联栏目或历史记录。',tuNoRecords:'没有符合筛选条件的记录。',tuArchived:'已归档',tuEnabled:'已启用',tuDisabled:'未启用',tuHistorical:'仅保留历史记录，当前已解除绑定。',tu_draft_contact:'草稿 · 联系表单',tu_draft_application:'草稿 · 观看申请',tu_published_contact:'已保存的发布版本 · 联系表单',tu_published_application:'已保存的发布版本 · 观看申请',tuAssociationCounts:'{applications} 条当前申请 · {contacts} 条联系答卷 · {attempts} 次历史提交',tuReview:'查看申请',tuOpenContact:'管理联系答卷',tuCount:'共 {count} 条记录'
  });
  Object.assign(messages['es-MX'],{cmSaved:'Columnas actualizadas: {count}.',cmSavedStale:'Columnas actualizadas: {count}. No se pudo cargar la lista; vuelve a cargarla.'});
  Object.assign(messages.en,{cmSaved:'Updated {count} columns.',cmSavedStale:'Updated {count} columns. The list could not be loaded; refresh it.'});
  Object.assign(messages['zh-CN'],{cmSaved:'已更新 {count} 个栏目。',cmSavedStale:'已更新 {count} 个栏目，但列表刷新失败，请刷新列表。'});
  Object.assign(messages['es-MX'], {navPages:'Páginas',navCreatePage:'Crear página',navManagePages:'Gestionar páginas',navVideo:'Video y QR',navManageVideos:'Gestionar videos',navBulkColumns:'Gestión de columnas en lote',navManageAudience:'Gestionar audiencia',navReviewRequests:'Revisar solicitudes',navData:'Datos',navAnalytics:'Estadísticas'});
  Object.assign(messages.en, {navPages:'Pages',navCreatePage:'Create page',navManagePages:'Manage pages',navVideo:'Video & QR',navManageVideos:'Manage videos',navBulkColumns:'Bulk column management',navManageAudience:'Manage audience',navReviewRequests:'Review requests',navData:'Data',navAnalytics:'Analytics'});
  Object.assign(messages['zh-CN'], {navPages:'聚合页',navCreatePage:'创建聚合页',navManagePages:'聚合页管理',navVideo:'视频二维码',navManageVideos:'视频管理',navBulkColumns:'栏目批量管理',navManageAudience:'观众管理',navReviewRequests:'申请审核',navData:'数据',navAnalytics:'数据统计'});
  Object.assign(messages['es-MX'], {
    aoCreate:'Añadir audiencia',aoCreateHint:'Añade un contacto a esta empresa por correo. No concede acceso ni cambia contraseñas. Si aún no tiene cuenta, podrá registrarse con este correo.',aoName:'Nombre en esta empresa',aoSelect:'Seleccionar {name}',aoSelected:'{count} seleccionados · máximo 50',aoRemove:'Quitar de esta empresa',aoRemoved:'Contacto retirado de la lista.',aoRemoveHint:'¿Quitar este contacto de la lista de esta empresa? Se conservan la cuenta, las solicitudes y el historial. El acceso no cambia; para impedir la visualización, bloquéalo primero.',aoBatchBlock:'Bloquear selección',aoBatchUnblock:'Desbloquear selección',aoBatchAdd:'Añadir etiquetas',aoBatchRemove:'Quitar etiquetas',aoAtomic:'Revisa la selección. Se aplicarán todos los cambios o ninguno. Si hay un conflicto, conserva tu texto, cierra esta ventana y actualiza la lista antes de volver a seleccionar.',aoTagManager:'Etiquetas de audiencia',aoTagHint:'Crea etiquetas para esta empresa. Cambiar un nombre actualiza sus contactos; para eliminar una etiqueta, quítala primero de todos los contactos.',aoTagName:'Nombre de etiqueta',aoTagCreate:'Crear etiqueta',aoTagRename:'Cambiar nombre',aoTagDelete:'Eliminar etiqueta',aoTagDeleteConfirm:'¿Eliminar la etiqueta «{name}»? Solo se puede eliminar si no está en uso.',aoTagCount:'{count} contactos',aoViewPeople:'Ver contactos',aoNoTags:'Aún no hay etiquetas.',aoNameChange:'Nombre: {before} → {after}',aoSavedStale:'Los cambios se guardaron. No se pudo actualizar la vista; vuelve a cargarla.',audienceEvent_create:'Contacto añadido',audienceEvent_name:'Nombre actualizado',audienceEvent_remove:'Contacto retirado',errorAudienceName:'Usa un nombre de hasta 80 caracteres, sin saltos de línea.',errorAudienceExists:'Este contacto ya pertenece a la empresa.',errorAudienceTagExists:'Ya existe una etiqueta con este nombre.',errorAudienceTagMissing:'La etiqueta ya no está disponible. Actualiza la lista.',errorAudienceTagUsed:'Esta etiqueta está en uso. Quita sus asociaciones antes de eliminarla.',errorAudienceTagLimit:'Esta empresa admite hasta 500 etiquetas.',errorAudienceBatchLimit:'Selecciona entre 1 y 50 contactos.',audiencePrivacy:'La lista incluye contactos añadidos por tu empresa y personas que enviaron una solicitud de acceso. Añadir un contacto no verifica su identidad ni concede acceso.',audienceIntro:'Organiza tus contactos, etiquetas y solicitudes de acceso.',aoSearch:'Correo o nombre'
  });
  Object.assign(messages.en, {
    aoCreate:'Add audience member',aoCreateHint:'Add an email contact to this company. This does not grant access or change passwords. Contacts without an account can register with this email.',aoName:'Name in this company',aoSelect:'Select {name}',aoSelected:'{count} selected · maximum 50',aoRemove:'Remove from company',aoRemoved:'Contact removed from the list.',aoRemoveHint:'Remove this contact from this company’s list? Their account, requests and history are kept. Viewing access stays unchanged; block the contact first to prevent viewing.',aoBatchBlock:'Block selected',aoBatchUnblock:'Unblock selected',aoBatchAdd:'Add tags',aoBatchRemove:'Remove tags',aoAtomic:'Review the selection. All changes succeed together or none are saved. After a conflict, keep your text, close this dialog and refresh the list before selecting again.',aoTagManager:'Audience tags',aoTagHint:'Create tags for this company. Renaming updates linked contacts; remove all contact associations before deleting a tag.',aoTagName:'Tag name',aoTagCreate:'Create tag',aoTagRename:'Rename',aoTagDelete:'Delete tag',aoTagDeleteConfirm:'Delete the tag “{name}”? Only unused tags can be deleted.',aoTagCount:'{count} contacts',aoViewPeople:'View contacts',aoNoTags:'No tags yet.',aoNameChange:'Name: {before} → {after}',aoSavedStale:'Changes were saved, but the view could not be refreshed. Reload it.',audienceEvent_create:'Contact added',audienceEvent_name:'Name updated',audienceEvent_remove:'Contact removed',errorAudienceName:'Use up to 80 characters with no line breaks.',errorAudienceExists:'This contact already belongs to this company.',errorAudienceTagExists:'A tag with this name already exists.',errorAudienceTagMissing:'This tag is no longer available. Refresh the list.',errorAudienceTagUsed:'This tag is in use. Remove its contact associations before deleting it.',errorAudienceTagLimit:'This company supports up to 500 tags.',errorAudienceBatchLimit:'Select between 1 and 50 contacts.',audiencePrivacy:'The list includes contacts added by your company and people who submitted access requests. Adding a contact does not verify their identity or grant access.',audienceIntro:'Organize contacts, tags and viewing requests.',aoSearch:'Email or name'
  });
  Object.assign(messages['zh-CN'], {
    aoCreate:'添加观众',aoCreateHint:'通过邮箱添加本企业联系人，不授予观看权限，也不修改已有密码。尚无账号的联系人可使用该邮箱自行注册。',aoName:'本企业显示姓名',aoSelect:'选择 {name}',aoSelected:'已选 {count} 人 · 最多 50 人',aoRemove:'移出企业名册',aoRemoved:'已从企业名册移除。',aoRemoveHint:'确认从本企业名册移除此联系人？账号、申请与管理历史会保留。观看权限不变；如需禁止观看，请先封禁。',aoBatchBlock:'批量封禁',aoBatchUnblock:'批量恢复',aoBatchAdd:'批量添加标签',aoBatchRemove:'批量移除标签',aoAtomic:'请核对选中人员。全部变更一起成功，或全部不保存。如遇版本冲突，输入会保留，请关闭弹窗、刷新列表后重新选择。',aoTagManager:'观众标签',aoTagHint:'管理本企业的独立标签。改名会同步更新关联观众；删除前请先移除所有观众关联。',aoTagName:'标签名称',aoTagCreate:'创建标签',aoTagRename:'重命名',aoTagDelete:'删除标签',aoTagDeleteConfirm:'确认删除标签“{name}”？仅未被使用的标签可以删除。',aoTagCount:'关联 {count} 人',aoViewPeople:'查看关联观众',aoNoTags:'尚无标签。',aoNameChange:'姓名：{before} → {after}',aoSavedStale:'修改已保存，但视图刷新失败，请重新加载。',audienceEvent_create:'添加联系人',audienceEvent_name:'修改姓名',audienceEvent_remove:'移出名册',errorAudienceName:'姓名最多 80 个字符，不能包含换行或控制字符。',errorAudienceExists:'此联系人已在本企业名册中。',errorAudienceTagExists:'已有同名标签。',errorAudienceTagMissing:'标签已不存在，请刷新列表。',errorAudienceTagUsed:'标签仍有关联观众，请先移除关联后再删除。',errorAudienceTagLimit:'每个企业最多创建 500 个标签。',errorAudienceBatchLimit:'请选择 1 至 50 位观众。',audiencePrivacy:'名册包含企业主动添加的联系人及提交过观看申请的观众。添加联系人不代表身份已验证，也不授予观看权限。',audienceIntro:'管理联系人、标签和观看申请。',aoSearch:'邮箱或姓名'
  });
  Object.assign(messages['es-MX'],{aoFilters:'Filtrar audiencia',aoSelectVisible:'Seleccionar contactos cargados'});
  Object.assign(messages.en,{aoFilters:'Filter audience',aoSelectVisible:'Select loaded contacts'});
  Object.assign(messages['zh-CN'],{aoFilters:'筛选观众',aoSelectVisible:'选择已加载的观众'});
  Object.assign(messages['es-MX'],{videoOptions:'Opciones de video'});
  Object.assign(messages.en,{videoOptions:'Video options'});
  Object.assign(messages['zh-CN'],{videoOptions:'视频设置'});
  const listeners = new Set();
  function t(key, args = {}) {
    const template = messages[locale][key] ?? messages['es-MX'][key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name) => String(args[name] ?? ''));
  }
  function apply() {
    document.documentElement.lang = locale;
    document.querySelectorAll('[data-i18n]').forEach(element => {
      const args = {};
      for (const [name, value] of Object.entries(element.dataset)) if (name.startsWith('i18nArg')) args[name.slice(7).toLowerCase()] = value;
      element.textContent = t(element.dataset.i18n, args);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(element => { element.placeholder = t(element.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(element => { element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel)); });
    if (document.querySelector('.shell')) document.title = t('documentTitle');
    document.querySelectorAll('[data-localized-text]').forEach(element => {
      try {
        const value = JSON.parse(element.dataset.localizedText);
        element.textContent = value[locale] || value['es-MX'] || '';
        if (element.hasAttribute('data-page-title')) document.title = `${element.textContent} · QRVidea`;
      } catch (_) { /* Keep the server-rendered Spanish text. */ }
    });
    document.querySelectorAll('[data-language-select]').forEach(element => { element.value = locale; element.setAttribute('aria-label', t('language')); });
  }
  function setLocale(value) {
    const next = normalize(value);
    if (!next) return;
    locale = next;
    try { localStorage.setItem('qrveo-language', locale); } catch (_) { /* A private browser can still switch languages. */ }
    writeSharedLanguage(locale);
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', locale);
      history.replaceState({}, '', url);
    }
    apply();
    listeners.forEach(listener => listener(locale));
  }
  function syncFromSharedLanguage() {
    const shared = normalize(readSharedLanguage());
    if (shared && shared !== locale) setLocale(shared);
  }
  window.I18n = { t, apply, setLocale, extend: bundle => { for (const [lang, values] of Object.entries(bundle)) Object.assign(messages[lang], values); apply(); }, subscribe: listener => listeners.add(listener), get locale() { return locale; } };
  document.addEventListener('change', event => { if (event.target.matches('[data-language-select]')) setLocale(event.target.value); });
  window.addEventListener('focus', syncFromSharedLanguage);
  window.addEventListener('pageshow', syncFromSharedLanguage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncFromSharedLanguage(); });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || (link.target && link.target !== '_self')) return;
    let target;
    try { target = new URL(link.href, location.href); } catch (_) { return; }
    if (target.origin !== location.origin) return;
    if (!['/login', '/register'].includes(target.pathname)) return;
    document.documentElement.classList.add('qrveo-auth-navigating');
  }, true);
  window.addEventListener('pageshow', () => document.documentElement.classList.remove('qrveo-auth-navigating'));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
