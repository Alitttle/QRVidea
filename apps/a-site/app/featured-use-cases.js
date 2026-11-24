(() => {
  const grid = document.querySelector('#featured-use-cases-grid');
  if (!grid) return;

  // Add href only after the corresponding detail page is available.
  const featuredUseCases = [
    {
      id: 'education', brand: 'POLYV', featured: true, href: null,
      detailPath: '/es/casos-de-uso/educacion-capacitacion',
      image: '/marketing-media/case-education', imagePosition: '52% 42%',
      'es-MX': { category: 'Educación y capacitación', title: 'Capacitación y recursos con un solo QR.', description: 'Accede a videos de presentación, manuales, tutoriales y recursos de capacitación desde un único código QR.', alt: 'Cabina de transmisión POLYV con un cartel QR y un teléfono que muestra videos, tutoriales y manuales.' },
      en: { category: 'Education and training', title: 'Training and resources in one QR.', description: 'Access product videos, manuals, tutorials, and training resources from a single QR code.', alt: 'POLYV streaming booth beside a QR display and a phone showing videos, tutorials, and manuals.' },
      'zh-CN': { category: '教育与培训', title: '一个二维码，连接培训与资源。', description: '通过一个二维码，查看产品介绍视频、说明书、操作教程与培训资料。', alt: '保利威直播舱、二维码展示牌及展示视频、教程与说明书的手机。' },
    },
    {
      id: 'tourism', brand: 'xuandao.la', featured: false, href: null,
      detailPath: '/es/casos-de-uso/turismo',
      image: '/marketing-media/case-tourism', imagePosition: '50% 38%',
      'es-MX': { category: 'Turismo y hospitalidad', title: 'Explora tu isla soñada.', description: 'Descubre destinos, videos, galerías, guías de viaje e itinerarios desde un solo código QR.', alt: 'Guía de Maldivas abierta con fotografías de islas y un código QR, sobre una mesa frente al mar turquesa.' },
      en: { category: 'Travel and hospitality', title: 'Explore your dream island.', description: 'Discover destinations, videos, galleries, travel guides, and itineraries with one QR code.', alt: 'Open Maldives travel booklet with island photographs and a QR code on a table overlooking turquoise water.' },
      'zh-CN': { category: '旅游与酒店', title: '探索你梦想中的海岛。', description: '通过一个二维码，探索目的地视频、相册、旅行攻略和行程安排。', alt: '马尔代夫碧海前的木桌上，摊开的旅行手册展示海岛照片和二维码。' },
    },
    {
      id: 'wedding', featured: false, href: null,
      detailPath: '/es/casos-de-uso/bodas-eventos',
      image: '/marketing-media/case-wedding', imagePosition: '52% 35%',
      'es-MX': { category: 'Bodas y celebraciones', title: 'Cada momento merece ser recordado.', description: 'Comparte fotos, videos, mensajes de audio y recuerdos especiales con familiares y amigos.', alt: 'Invitación de boda con motivos florales y código QR junto a un sobre verde con sello de lacre, bugambilias y velas.' },
      en: { category: 'Weddings and celebrations', title: 'Every moment deserves to be remembered.', description: 'Share photos, videos, audio messages, and special memories with family and friends.', alt: 'Floral wedding invitation with a QR code beside a green wax-sealed envelope, bougainvillea and candles.' },
      'zh-CN': { category: '婚礼与庆典', title: '每个珍贵时刻，都值得被记住。', description: '与亲友分享照片、视频、语音留言和特别的回忆。', alt: '带花卉图案和二维码的婚礼请柬，旁边摆放绿色火漆信封、三角梅与蜡烛。' },
    },
  ];

  I18n.extend({
    'es-MX': { casesKicker: 'CASOS DE USO', casesTitle: 'Un código QR. Infinitas posibilidades.', casesIntro: 'Descubre cómo QRVidea conecta productos, experiencias y personas a través de contenido multimedia.', casesNote: 'Demostraciones de aplicación por industria.' },
    en: { casesKicker: 'USE CASES', casesTitle: 'One QR code. Endless possibilities.', casesIntro: 'Discover how QRVidea connects products, experiences, and people through multimedia content.', casesNote: 'Illustrative applications across industries.' },
    'zh-CN': { casesKicker: '行业应用', casesTitle: '一个二维码，无限可能。', casesIntro: '看看 QRVidea 如何通过多媒体内容，连接产品、体验与人。', casesNote: '以下展示为行业应用演示。' },
  });

  function UseCaseCard(useCase) {
    const card = document.createElement(useCase.href ? 'a' : 'article');
    card.className = `use-case-card${useCase.featured ? ' use-case-card-featured' : ''}`;
    card.dataset.caseId = useCase.id;
    if (useCase.href) card.href = useCase.href;
    const picture = document.createElement('picture');
    const image = document.createElement('img');
    image.src = `${useCase.image}-1280.webp`;
    image.srcset = `${useCase.image}-640.webp 640w, ${useCase.image}-1280.webp 1280w`;
    image.sizes = useCase.featured ? '(min-width: 1024px) 680px, (min-width: 768px) 60vw, 100vw' : '(min-width: 1024px) 540px, (min-width: 768px) 40vw, 100vw';
    image.width = 1280;
    image.height = 720;
    image.loading = 'lazy';
    image.decoding = 'async';
    // Fixed, module-owned values; no user HTML is rendered here.
    image.style.objectPosition = useCase.imagePosition;
    picture.append(image);
    const content = document.createElement('div');
    content.className = 'use-case-content';
    const category = document.createElement('p');
    category.className = 'use-case-category';
    const title = document.createElement('h3');
    const description = document.createElement('p');
    description.className = 'use-case-description';
    content.append(category, title, description);
    card.append(picture, content);
    if (useCase.href) {
      const arrow = document.createElement('span');
      arrow.className = 'use-case-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗';
      card.append(arrow);
    }
    const localize = () => {
      const text = useCase[I18n.locale] || useCase['es-MX'];
      category.textContent = text.category;
      title.textContent = text.title;
      description.textContent = text.description;
      image.alt = text.alt;
    };
    localize();
    I18n.subscribe(localize);
    return card;
  }

  function FeaturedUseCases() {
    grid.replaceChildren(...featuredUseCases.map(UseCaseCard));
  }
  FeaturedUseCases();
})();
